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

`npx vitest run` — 1114 tests; `rides.test.ts` has known timing flakes
(socket hang up, timing 403s, concurrency counts) that pass on rerun.
Estimate rate limit: 10/min/uid.

Emulator-based security/e2e harnesses (run with the local stack up, backend
namespace `oraapp-a9be5`):
- `npx tsx scripts/_tmp_rtdb_rules_test.ts` — 25 assertions over database.rules.json
- `npx tsx scripts/_tmp_firestore_rules_test.ts` — 31 assertions over firestore.rules
- `npx tsx scripts/_tmp_chat_e2e.ts` — 16-step rental inquiry → RTDB chat flow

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

## Production reactivation (blocked on billing — do in order)

Billing is DISABLED on `ora-app-d8112` (account 01F8D7-D18C5B-52F1F4).
Cloud Run exists (`ora-auth-service` in us-central1) but serves 503 while
billing is off, and `api.ora.app` currently resolves to a Vercel A-record
that returns DEPLOYMENT_NOT_FOUND for every path.

Once billing is enabled:
1. `gcloud run services describe ora-auth-service --region us-central1 --project ora-app-d8112` — confirm healthy; redeploy via `scripts/deploy_production_cloud_run.sh` if the revision is stale.
2. `./scripts/wire_api_domain_mapping.sh` — creates the Cloud Run domain mapping and prints the exact DNS records to set at the registrar (replace the Vercel A records).
3. `PROJECT=ora-app-d8112 ./backend/auth-service/scripts/deploy_firebase_infra.sh` (or `firebase deploy --only firestore:rules,firestore:indexes,database` — `.firebaserc` pins default project) — deployed rules are STALE (Firestore = deny-all only, RTDB = missing chatInbox/chatMessages/rideChats paths, 0/140 composite indexes deployed). Index audit note: `firestore.indexes.json` now covers every composite query in `backend/auth-service/src` — including `serviceListings`, `walletLedgerEntries`, `walletTopups`, `serviceCategoryRequests`, `rides(state+completedAt)` and multi-filter rental combos that previously had NO index and would `FAILED_PRECONDITION` in prod.
4. Enable App Check enforcement (Play Integrity is already registered on `com.app.ora`; enforcement is currently UNENFORCED for all services).
5. Verify: `curl https://api.ora.app/healthz` → `{"ok":true}`.
