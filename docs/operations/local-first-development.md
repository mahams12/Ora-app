# Local-first development & testing — the single approved workflow

**Rule: routine development and physical-device testing must NEVER contact
production Firebase.** Everything runs on the Mac against the Firebase
emulator suite at $0 cloud cost. The safeguards below make accidental
production access a startup error, not a silent write.

## The one approved workflow

```bash
# terminal 1 — emulators + backend + ticks (tears down together on Ctrl-C)
cd backend/auth-service
./scripts/dev_local_stack.sh            # add ORA_SEED=1 to seed base accounts

# terminal 2 — OPTIONAL legacy auth proxy. Current auth emulators implement
# the full native phone flow (sendVerificationCode + signInWithPhoneNumber),
# so physical phones OTP directly against the emulator. The proxy is only
# needed for old emulator builds that lack signInWithPhoneNumber.
# node scripts/ora_auth_emulator_proxy.js

# terminal 3 — repeatable marketplace/rental fixtures (emulator-local only)
cd backend/auth-service
npx tsx scripts/seed_marketplace_emulator_fixtures.ts
```

Fixture world: vendor `+923005550001` (rental) / `+923005550002` (services),
3 rentalListings (multi-photo / single-photo / no-photo), 2 services listings.

## Connecting phones

### USB (API over adb reverse)

```bash
cd backend/auth-service && ./scripts/dev_adb_reverse.sh
# maps device 127.0.0.1:8081→Mac:8080 (API)
ORA_DEVICE_NET=usb ./mobile/scripts/build_local_device_apk.sh
# install build/app/outputs/flutter-apk/app-debug.apk
```

IMPORTANT: Firebase Auth/RTDB cannot use 127.0.0.1 on physical devices —
the FlutterFire Android plugin force-remaps 127.0.0.1 → 10.0.2.2 (an alias
that only exists inside Android emulators). Physical devices therefore always
use the Mac's LAN IP for the emulators, in BOTH usb and wifi modes; adb
reverse carries the plain HTTP API only. Verified on-device 2026-12-04.

### Same Wi-Fi (LAN)

```bash
# Mac and phone on the same network. Emulators already bind 0.0.0.0.
# OTP: after requesting a code on the phone, fetch the real code from the
# emulator and type it in (no SMS exists locally):
#   curl -s http://127.0.0.1:9099/emulator/v1/projects/<project-id>/verificationCodes
cd mobile && ./scripts/build_local_device_apk.sh    # auto-detects Mac LAN IP (en0)
# APK targets http://<mac-lan-ip>:8080/v1 + emulators at <mac-lan-ip>:9099/9000
# override detection: ORA_EMULATOR_LAN_HOST=192.168.x.x ./scripts/build_local_device_apk.sh
```

## Safeguards against production writes (enforced, not advisory)

| Layer | Mechanism |
|---|---|
| `.env` | Emulator-safe defaults only — no cloud credentials, no paid keys. Production values live in `.env.production`, which nothing auto-loads |
| Boot guard (`assertFirebaseTargetConfig`) | **development mode refuses cloud credentials** (`GOOGLE_APPLICATION_CREDENTIALS` present → startup abort) and refuses real RTDB URLs. Remote envs (`staging`/`production`) against real Firebase require **`ORA_ALLOW_PRODUCTION_FIREBASE=true`** — a bare shell that inherits `ORA_ENV=staging` can never silently write to production again |
| Script guard (`assertScriptFirebaseTarget`) | same opt-in requirement for standalone scripts using application-default credentials |
| Boot banner | every boot prints `[SAFETY] EMULATOR MODE — zero-cloud` or `[SAFETY] ⚠ REAL FIREBASE MODE` — never secrets |
| Emulator scripts | strip `GOOGLE_APPLICATION_CREDENTIALS`/paid keys, force `ORA_FCM_SENDER=none` + `ORA_ROUTING_PROVIDER=haversine` |
| Seed/fixture scripts | force emulator hosts to loopback and delete cloud credentials — cannot touch cloud by construction |
| Local-device APK builds | never receive the billable Places key — the free device-geocoder fallback is the tested local path |

## Intentional cloud-connected operations (rare, explicit)

```bash
cd backend/auth-service
npm run start:production-backed     # or dev:production-backed
```

This is the ONLY sanctioned path: it loads `.env.production` and sets the
opt-in flag in one deliberately-named command. Deploy scripts pass the same
flag to Cloud Run (they are approval-gated and never run in routine dev).

## Feature coverage in the local workflow

| Feature | Local status |
|---|---|
| Auth (phone OTP) | ✅ emulator direct (native flow); real code from emulator `verificationCodes` endpoint |
| Rental / Services marketplace incl. images | ✅ emulator Firestore, fixtures seeded |
| Chat / inquiries / bookings | ✅ emulator Firestore |
| Rides, dispatch, wallet, geo | ✅ emulator Firestore + RTDB, haversine routing |
| Location naming | ✅ free on-device geocoder (no key, no billing) |
| Push notifications (FCM) | ❌ intentionally disabled (`ORA_FCM_SENDER=none`) — FCM has no emulator; polling remains authoritative. Test push only in the intentional cloud lane |
| Google Places autocomplete | ❌ billable, excluded from local builds — device geocoder is the local path |
| Maps tiles | MapTiler key optional; OpenFreeMap fallback is $0 |

## Cost guarantee

The emulator path contains **no cloud credentials at all** — scripts strip
them and development mode refuses to boot with them. Zero cost is enforced
by the absence of any payment path, not by policy. Firebase emulators,
haversine routing, device geocoder and bore.pub/OpenFreeMap relays are all
free.
