# ORA — Local Emulator Setup

Local run: backend `tsx src/index.ts` on :8080 (restart after every backend
edit — plain tsx, not watch), auth emulator :9099, RTDB emulator :9000,
Firestore emulator, admin web on :8100. All data lives in emulators —
"EMULATOR MODE" banner on backend startup confirms zero-cloud.

## Mobile APK builds — REQUIRED flags

`flutter build apk --debug` defaults to `https://api-dev.ora.app/v1` (cloud).
A bare build cannot reach the local backend and produces "An unexpected
error occurred" + wipes the stored session (token refresh fails). Always:

```sh
cd mobile && flutter build apk --debug \
  --dart-define=ORA_API_BASE_URL=http://<mac-lan-ip>:8080/v1 \
  --dart-define=ORA_ALLOW_HTTP_API=true \
  --dart-define=ORA_FIREBASE_EMULATOR_HOST=<mac-lan-ip>
```

`<mac-lan-ip>` = `ipconfig getifaddr en0` (currently 192.168.18.250).
Emulators listen on all interfaces, so a phone on the same Wi-Fi reaches
them by LAN IP. Install: `adb -s <serial> install -r build/app/outputs/flutter-apk/app-debug.apk`.

## Admin panel

- `admin-web/` is vanilla JS; bump `?v=N` in `index.html` after edits.
- Admin login: devin-admin@ora.local / QaTest#1234 (uid
  MCZwHZEBqFDLFAUgEiFX9aKHCeqt); `scripts/_admin_dev_token.ts <uid>` mints
  tokens for API checks.
- Playwright QA scripts live in /tmp/pwqa/*.mjs (chromium installed there).

## Backend tests

`npx vitest run` — 1049 tests; `rides.test.ts` has known timing flakes
(socket hang up, timing 403s, concurrency counts) that pass on rerun.
Estimate rate limit: 10/min/uid.

## Data model gotchas

- Cargo/logistics partners apply via POST /v1/auth/vendor-application →
  `users/{uid}.vendorApplications.cargo` (dispatch + eligibility read THIS).
  A dual-write also creates `vendors/{uid}_logistics` +
  `vendorPrivate/{uid}_logistics` so admin review works; review transitions
  sync status/operatingRole back to the user doc.
- Driver ↔ logistics-partner roles are mutually exclusive (enforced at
  submit and at admin approval).
- `GET /v1/wallet` config whitelists fields manually — new config keys must
  be added there explicitly or the app reads them as absent.
- Welcome bonus: `walletConfig.welcomeBonusPoints` (default 5000) granted
  inside `registerUser`'s tx via `grantWelcomeBonusInsideTx`
  (ledger `welcome-{uid}` = idempotent; `users/{uid}.rewards.welcomeBonus`
  drives the one-time popup, POST /v1/wallet/rewards/ack marks seen).
  Existing users: `npx tsx scripts/backfill_welcome_bonus.ts`.
- `POST /v1/wallet/topups` credits `kind:'credit'` instantly (self-service);
  `kind:'debit'` withdrawals stay PENDING until internal/admin resolve.
  Payout account: PATCH /v1/wallet/payout-account → `users/{uid}.payoutAccount`.
