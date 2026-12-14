# ORA Admin — Deployment Security Checklist

Hardening applied to the admin console (`admin-web/`) and its backend surface
(`/v1/admin` in auth-service). Follow this checklist before exposing the admin
platform to a live environment.

## What was hardened (code changes)

| Area | Change |
|---|---|
| XSS output encoding | `app.js` — all API/vendor-controlled strings now pass through `esc()` before reaching `innerHTML` (`pill`, `avatar`, `fareText`, `rentalPrice`, `kindLabel`, modal builders, detail panels). |
| Inline handlers | `avatar()` `onerror=` removed → capture-phase `error` listener (CSP-compatible). |
| CSP | `index.html` carries a meta CSP for standalone hosting; `ORA_ADMIN_WEB_DIR` serving adds a stricter header CSP (no loopback endpoints in production). |
| Security headers | Global: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`; `Strict-Transport-Security` in production only. |
| Admin CORS | Fail-closed in production — `ORA_ADMIN_CORS_ORIGINS` unset ⇒ no browser origin gets CORS. Localhost default retained for dev. |
| Config | `api.js` reads `window.ORA_ADMIN_CONFIG` (see `config.example.js`) — no code edits needed per environment. |
| Same-origin hosting | `ORA_ADMIN_WEB_DIR=<path to admin-web>` serves the console at `/admin/` from auth-service → no CORS needed at all. |

## Deploy checklist

- [ ] **Serve admin-web same-origin** — set `ORA_ADMIN_WEB_DIR` on the backend
      and drop a `config.js` with `apiBase: ''` into the deployed `admin-web/`
      directory. This is the recommended path (removes CORS entirely).
- [ ] **If split-origin instead** — host `admin-web/` behind HTTPS, set
      `apiBase: 'https://<api-origin>'` in `config.js`, add the admin origin to
      `ORA_ADMIN_CORS_ORIGINS`, and extend the CSP `connect-src` accordingly.
- [ ] **HTTPS only** — deploy behind the Cloud Run / load-balancer TLS
      endpoint; never expose plain HTTP. `ORA_ENV=production` emits HSTS.
- [ ] **`ORA_ENV=production`** — activates fail-closed CORS, HSTS, strict
      connect-src, and the existing `REQUIRE_APP_CHECK` startup guard.
- [ ] **Restrict the Firebase web API key** — in Google Cloud console, add an
      HTTP-referrer restriction for the admin origin to the key embedded in
      `api.js`/`config.js`.
- [ ] **Verify operator records** — `adminOperators/{uid}` docs carry
      `status: 'active'` + `admin.access` permission; suspended operators lose
      access immediately (middleware checks per request).
- [ ] **Step-up coverage** — destructive routes (suspend, finance mutations)
      already require `requireStepUp` (`auth_time` ≤ 5 min); confirm no new
      sensitive route was added without it.
- [ ] **Audit log** — `writeAuditLog` runs on admin mutations; confirm the
      `adminAudit` collection is included in log export/retention.
- [ ] **Rate limiting** — `/v1/admin` sits behind the shared 60 req/min
      per uid+ip limiter (in-memory; add a distributed store if you ever run
      multiple instances).
- [ ] **No emulator endpoints in prod** — production CSP drops
      `127.0.0.1:9099`; the boot guards refuse emulator-less non-production
      modes and emulator-forced production modes.
- [ ] **Smoke test** — sign in, click every module (drivers, vendors, users,
      rides, disputes, finance, reports, categories, pricing), open a detail
      panel and a modal; confirm zero CSP violations in DevTools console.

## Known residual risks (accepted)

- **Session tokens in `sessionStorage`** — an injected script could read them;
  mitigated by CSP + output encoding. A `HttpOnly` cookie session would remove
  the residual but requires a CSRF layer — defer until the console moves to a
  framework.
- **Manual escaping discipline** — new `innerHTML` templates must keep using
  `esc()`; the CSP is the second layer if a sink is missed.
- **Vanilla JS** — no framework auto-escaping. If the console grows, migrating
  to a framework with JSX-style escaping is the durable fix.
