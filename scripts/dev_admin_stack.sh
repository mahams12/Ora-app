#!/usr/bin/env bash
# One-shot local admin stack for ORA.
#
#   bash scripts/dev_admin_stack.sh
#
# Starts (or reuses) Firebase emulators with persisted data, the auth-service
# backend on :8080, and admin-web on :8100 — then re-seeds the admin account
# if it was wiped and verifies login end-to-end.
#
# Login: admin@ora.dev / ora-admin-123   →   http://localhost:8100
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT=ora-app-d8112
EXPORT_DIR=emulator-data
API_KEY=AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ
ADMIN_EMAIL=admin@ora.dev
ADMIN_PASS=ora-admin-123
AUTH_EMU=http://127.0.0.1:9099
FS_EMU=http://127.0.0.1:8181

say() { printf '\033[1;36m==>\033[0m %s\n' "$*"; }
ok()  { printf '\033[1;32m  ✓\033[0m %s\n' "$*"; }
warn(){ printf '\033[1;33m  !\033[0m %s\n' "$*"; }

port_up() { nc -z 127.0.0.1 "$1" 2>/dev/null; }
wait_port() { # port, name, tries
  for _ in $(seq 1 "${3:-40}"); do port_up "$1" && return 0; sleep 0.5; done
  echo "Timed out waiting for $2 on :$1" >&2; return 1
}

signin() {
  curl -s -X POST "$AUTH_EMU/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$API_KEY" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASS\",\"returnSecureToken\":true}"
}

# Emulator project namespace can drift (whoever started the suite chose it).
# A minted token's `aud` reveals the real project — detect it after sign-in.
token_aud() {
  python3 - "$1" <<'EOF'
import sys, json, base64
try:
    p = sys.argv[1].split('.')[1]
    p += '=' * (-len(p) % 4)
    print(json.loads(base64.b64decode(p)).get('aud', ''))
except Exception:
    print('')
EOF
}

# ── 1. Firebase emulators ────────────────────────────────────────────────────
if port_up 9099 && port_up 8181 && port_up 9000; then
  ok "emulators already running (auth:9099 firestore:8181 rtdb:9000)"
else
  say "starting emulators (--import=$EXPORT_DIR --export-on-exit)"
  mkdir -p "$EXPORT_DIR"
  nohup firebase emulators:start --project "$PROJECT" \
    --import="$EXPORT_DIR" --export-on-exit \
    > /tmp/ora-emulators.log 2>&1 &
  wait_port 9099 "auth emulator" 90
  wait_port 8181 "firestore emulator" 30
  wait_port 9000 "rtdb emulator" 30
  ok "emulators up — data persists to $EXPORT_DIR on clean exit"
fi

# Detect the running emulators' real project (only possible once an account
# exists — refined again after the admin account check below).
P_AUD=$(token_aud "$(signin | python3 -c 'import sys,json;print(json.load(sys.stdin).get("idToken",""))' 2>/dev/null || true)")
[ -n "$P_AUD" ] && { PROJECT="$P_AUD"; ok "emulator project detected: $PROJECT"; }

# ── 2. Backend :8080 ─────────────────────────────────────────────────────────
if port_up 8080; then
  ok "backend already on :8080"
else
  say "starting auth-service :8080 (emulator mode, project $PROJECT)"
  (cd backend/auth-service && \
    FIREBASE_PROJECT_ID=$PROJECT \
    ORA_ADMIN_CORS_ORIGINS='http://localhost:8100,http://127.0.0.1:8100,http://[::]:8100,http://[::1]:8100' \
    nohup bash scripts/dev_emulator_backend.sh > /tmp/ora-backend.log 2>&1 &)
  wait_port 8080 "auth-service"
  ok "backend up"
fi

# ── 3. admin-web :8100 ───────────────────────────────────────────────────────
if port_up 8100; then
  ok "admin-web already on :8100"
else
  say "starting admin-web :8100"
  (cd admin-web && nohup python3 -m http.server 8100 > /tmp/ora-adminweb.log 2>&1 &)
  wait_port 8100 "admin-web"
  ok "admin-web up"
fi

# ── 4. Ensure admin account + operator doc ───────────────────────────────────
say "checking admin account"
S=$(signin)
ERR=$(printf '%s' "$S" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("error",{}).get("message",""))' 2>/dev/null || true)

if [ "$ERR" = "EMAIL_NOT_FOUND" ] || [ "$ERR" = "INVALID_PASSWORD" ]; then
  if [ "$ERR" = "INVALID_PASSWORD" ]; then
    # Account exists with a different password (stale import) — delete just it.
    warn "$ADMIN_EMAIL exists with wrong password — recreating"
    LUID=$(curl -s "$AUTH_EMU/emulator/v1/projects/$PROJECT/accounts" \
      | python3 -c 'import sys,json
accts=json.load(sys.stdin).get("userInfo",[])
m=[u["localId"] for u in accts if u.get("email")=="'"$ADMIN_EMAIL"'"]
print(m[0] if m else "")')
    if [ -n "$LUID" ]; then
      curl -s -X POST "$AUTH_EMU/identitytoolkit.googleapis.com/v1/projects/$PROJECT/accounts:batchDelete" \
        -H 'Content-Type: application/json' -d "{\"localIds\":[\"$LUID\"],\"force\":true}" > /dev/null
    fi
  else
    warn "$ADMIN_EMAIL missing — creating"
  fi
  S=$(curl -s -X POST "$AUTH_EMU/identitytoolkit.googleapis.com/v1/accounts:signUp?key=$API_KEY" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASS\",\"returnSecureToken\":true}")
  ERR=$(printf '%s' "$S" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("error",{}).get("message",""))' 2>/dev/null || true)
fi
[ -n "$ERR" ] && { echo "admin sign-in failed: $ERR" >&2; exit 1; }

UIDX=$(printf '%s' "$S" | python3 -c 'import sys,json;print(json.load(sys.stdin)["localId"])')
TOKEN=$(printf '%s' "$S" | python3 -c 'import sys,json;print(json.load(sys.stdin)["idToken"])')

# Firestore namespace = the auth emulator's project, not a guess.
AUD=$(token_aud "$TOKEN"); [ -n "$AUD" ] && PROJECT="$AUD"

# Backend must run with the same project or token verify fails.
BPID=$(lsof -ti tcp:8080 | head -1 || true)
if [ -n "$BPID" ]; then
  BPROJ=$(ps eww "$BPID" 2>/dev/null | tr ' ' '\n' | grep '^FIREBASE_PROJECT_ID=' | cut -d= -f2 || true)
  if [ -n "$BPROJ" ] && [ "$BPROJ" != "$PROJECT" ]; then
    warn "backend on :8080 runs project '$BPROJ' but emulators use '$PROJECT' — restarting backend"
    kill "$BPID" 2>/dev/null || true
    sleep 1
    (cd backend/auth-service && \
      FIREBASE_PROJECT_ID=$PROJECT \
      ORA_ADMIN_CORS_ORIGINS='http://localhost:8100,http://127.0.0.1:8100,http://[::]:8100,http://[::1]:8100' \
      nohup bash scripts/dev_emulator_backend.sh > /tmp/ora-backend.log 2>&1 &)
    wait_port 8080 "auth-service"
  fi
fi

# Operator doc — write unconditionally (idempotent; fixes missing/perms drift).
curl -s -X PATCH "$FS_EMU/v1/projects/$PROJECT/databases/(default)/documents/adminOperators/$UIDX" \
  -H 'Content-Type: application/json' -H 'Authorization: Bearer owner' \
  -d '{"fields":{"uid":{"stringValue":"'$UIDX'"},"email":{"stringValue":"'$ADMIN_EMAIL'"},"role":{"stringValue":"super_admin"},"status":{"stringValue":"active"},"permissions":{"arrayValue":{"values":[{"stringValue":"admin.access"},{"stringValue":"operators.read"},{"stringValue":"operators.write"},{"stringValue":"audit.read"},{"stringValue":"users.read"},{"stringValue":"users.read_pii"},{"stringValue":"users.write"},{"stringValue":"users.suspend"},{"stringValue":"users.ban"},{"stringValue":"users.deactivate"},{"stringValue":"drivers.read"},{"stringValue":"drivers.review.read"},{"stringValue":"drivers.review.pii"},{"stringValue":"drivers.approve"},{"stringValue":"drivers.reject"},{"stringValue":"drivers.review"},{"stringValue":"drivers.suspend"},{"stringValue":"drivers.write"},{"stringValue":"rides.read"},{"stringValue":"rides.read_pii"},{"stringValue":"rides.cancel"},{"stringValue":"disputes.read"},{"stringValue":"disputes.write"},{"stringValue":"vendors.read"},{"stringValue":"vendors.review.read"},{"stringValue":"vendors.review.pii"},{"stringValue":"vendors.approve"},{"stringValue":"vendors.reject"},{"stringValue":"vendors.review"},{"stringValue":"vendors.suspend"},{"stringValue":"vendors.write"},{"stringValue":"reports.read"},{"stringValue":"reports.write"},{"stringValue":"moderation.write"},{"stringValue":"config.read"},{"stringValue":"config.write"},{"stringValue":"finance.read"},{"stringValue":"finance.write"},{"stringValue":"notifications.read"},{"stringValue":"notifications.write"},{"stringValue":"dashboard.read"},{"stringValue":"dashboard.read_financial"}]}},"createdAt":{"timestampValue":"2026-01-01T00:00:00Z"},"updatedAt":{"timestampValue":"2026-01-01T00:00:00Z"}}}' \
  -o /dev/null -w "operator doc: %{http_code}\n"

# ── 5. Verify end-to-end ─────────────────────────────────────────────────────
say "verifying /v1/admin/me"
curl -sf "http://127.0.0.1:8080/v1/admin/me" -H "Authorization: Bearer $TOKEN" \
  | python3 -c 'import sys,json;d=json.load(sys.stdin)["data"];print("  ✓", d["email"], "|", d["role"], "|", d["status"])' \
  && { echo; say "READY → http://localhost:8100  ($ADMIN_EMAIL / $ADMIN_PASS)"; }
