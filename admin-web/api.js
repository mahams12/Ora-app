/* ORA Admin — backend client.
 * Real Firebase email/password sign-in (Identity Toolkit REST) → ID token →
 * Authorization: Bearer calls against the local auth-service /v1/admin API.
 * No Firebase web SDK needed (no web app registered in the project yet).
 */
(function () {
  // Deployment overrides via config.js (see config.example.js). apiBase: ''
  // means same-origin — used when the backend serves admin-web itself
  // (ORA_ADMIN_WEB_DIR), which removes the CORS surface entirely.
  const CFG = window.ORA_ADMIN_CONFIG || {};
  const API_BASE = CFG.apiBase !== undefined ? CFG.apiBase : 'http://127.0.0.1:8080';
  const AUTH_EMU = CFG.authEmulatorBase !== undefined ? CFG.authEmulatorBase : 'http://127.0.0.1:9099';
  const AUTH_PROD = 'https://identitytoolkit.googleapis.com';
  const TOKEN_PROD = 'https://securetoken.googleapis.com';
  const API_KEY = CFG.firebaseApiKey !== undefined
    ? CFG.firebaseApiKey
    : 'AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ';
  // 'auto' tries the auth emulator first, falls back to real Identity Toolkit —
  // matches whatever mode the :8080 backend was launched in.
  let authMode = 'auto';
  const TOKEN_KEY = 'ora.admin.tokens';
  const OPERATOR_KEY = 'ora.admin.operator';

  function readTokens() {
    try { return JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null'); }
    catch { return null; }
  }
  function writeTokens(t) {
    if (!t) sessionStorage.removeItem(TOKEN_KEY);
    else sessionStorage.setItem(TOKEN_KEY, JSON.stringify(t));
  }
  function writeOperator(op) {
    if (!op) sessionStorage.removeItem(OPERATOR_KEY);
    else sessionStorage.setItem(OPERATOR_KEY, JSON.stringify(op));
  }

  function storeAuth(res) {
    const expiresIn = Number(res.expiresIn || '3600');
    writeTokens({
      idToken: res.idToken,
      refreshToken: res.refreshToken,
      expiresAt: Date.now() + (expiresIn - 30) * 1000,
    });
  }

  function mapAuthError(message) {
    switch (message) {
      case 'EMAIL_NOT_FOUND':
      case 'INVALID_LOGIN_CREDENTIALS':
      case 'INVALID_PASSWORD':
        return 'Invalid email or password.';
      case 'USER_DISABLED':
        return 'This account has been disabled.';
      case 'TOO_MANY_ATTEMPTS_TRY_LATER':
        return 'Too many attempts. Try again later.';
      case 'OPERATION_NOT_ALLOWED':
        return 'Email/password sign-in is not enabled for this project.';
      default:
        return message || 'Sign-in failed.';
    }
  }

  async function postJson(url, body) {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (e) {
      const err = { code: 'NETWORK', message: 'Cannot reach the server. Is the backend running on :8080?', cause: e };
      throw err;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json?.error?.message || `HTTP ${res.status}`;
      throw { code: 'AUTH', message: mapAuthError(msg) };
    }
    return json;
  }

  function tokenBase() {
    if (authMode === 'prod') return TOKEN_PROD;
    return AUTH_EMU;
  }

  // Probe the backend with a fresh token — only the backend knows whether it
  // trusts production or emulator tokens, so sign-in mode is decided by what
  // it accepts, never by which auth endpoint happened to answer.
  async function probeBackend(idTok) {
    try {
      const res = await fetch(`${API_BASE}/v1/admin/me`, {
        headers: { Authorization: `Bearer ${idTok}` },
      });
      return res.status !== 401;
    } catch {
      return false;
    }
  }

  async function signIn(email, password) {
    const url = (base) =>
      base === AUTH_PROD
        ? `${base}/v1/accounts:signInWithPassword?key=${API_KEY}`
        : `${base}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`;
    const attempt = async (base, mode) => {
      const res = await postJson(url(base), { email, password, returnSecureToken: true });
      if (await probeBackend(res.idToken)) {
        authMode = mode;
        return res;
      }
      return null;
    };
    // Real mode first — when the backend is real, emulator tokens always fail;
    // an emu-only account just produces an AUTH error and we fall through.
    let authErr = null;
    let probed = false;
    try {
      const res = await attempt(AUTH_PROD, 'prod');
      if (res) { storeAuth(res); return res; }
      probed = true; // token issued but backend rejected it → wrong mode
    } catch (err) {
      authErr = err; // prod unreachable or account not on prod — try emulator
    }
    try {
      const res = await attempt(AUTH_EMU, 'emulator');
      if (res) { storeAuth(res); return res; }
      probed = true;
    } catch (err) {
      authErr = authErr || err;
    }
    // A token was issued but the backend rejected it → auth works, wrong
    // backend mode. Only when no token was ever issued is it a credential
    // problem — surface that error as-is.
    if (probed) throw { code: 'AUTH', message: 'Signed in, but the backend rejected the session — check backend mode (real vs emulator).' };
    throw authErr || { code: 'AUTH', message: 'Sign-in failed — check your credentials and backend mode.' };
  }

  async function refreshSession() {
    const t = readTokens();
    if (!t?.refreshToken) throw { code: 'AUTH', message: 'Signed out.' };
    const res = await postJson(
      `${tokenBase()}/v1/token?key=${API_KEY}`,
      { grant_type: 'refresh_token', refresh_token: t.refreshToken },
    );
    storeAuth({
      idToken: res.id_token,
      refreshToken: res.refresh_token,
      expiresIn: res.expires_in,
    });
  }

  async function idToken() {
    const t = readTokens();
    if (!t) return null;
    if (Date.now() >= t.expiresAt) {
      try { await refreshSession(); }
      catch { writeTokens(null); writeOperator(null); return null; }
      return readTokens()?.idToken ?? null;
    }
    return t.idToken;
  }

  async function apiFetch(path, options = {}) {
    const token = await idToken();
    if (!token) {
      signOut();
      location.hash = '#/login';
      throw { code: 'UNAUTHENTICATED', message: 'Session expired — sign in again.' };
    }
    let res;
    try {
      res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(options.headers || {}),
        },
      });
    } catch {
      throw { code: 'NETWORK', message: 'Cannot reach the server. Is the backend running on :8080?' };
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) {
        signOut();
        location.hash = '#/login';
      }
      throw {
        code: json?.error?.code || `HTTP_${res.status}`,
        message: json?.error?.message || `Request failed (${res.status})`,
      };
    }
    return json;
  }

  /** Binary download (PDF exports) — same auth flow, returns a Blob. */
  async function apiFetchBlob(path, options = {}) {
    const token = await idToken();
    if (!token) {
      signOut();
      location.hash = '#/login';
      throw { code: 'UNAUTHENTICATED', message: 'Session expired — sign in again.' };
    }
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
    });
    if (!res.ok) {
      if (res.status === 401) { signOut(); location.hash = '#/login'; }
      throw { code: `HTTP_${res.status}`, message: `Download failed (${res.status})` };
    }
    return res.blob();
  }

  function hasSession() { return Boolean(readTokens()); }
  /** Session expiry info for the Security page — timestamps only, never
   * the token values themselves. */
  function sessionInfo() {
    const t = readTokens();
    if (!t) return null;
    return { expiresAt: t.expiresAt || null, authMode };
  }
  function operator() {
    try { return JSON.parse(sessionStorage.getItem(OPERATOR_KEY) || 'null'); }
    catch { return null; }
  }
  function setOperator(op) { writeOperator(op); }
  function signOut() { writeTokens(null); writeOperator(null); }

  /** Re-authenticate with the current password — verifies the credential
   * before allowing sensitive changes. Mode-agnostic like signIn: tries the
   * backend the session came from, falls back to the other. */
  async function verifyPassword(email, password) {
    const url = (base) =>
      base === AUTH_PROD
        ? `${base}/v1/accounts:signInWithPassword?key=${API_KEY}`
        : `${base}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`;
    const preferred = authMode === 'emulator' ? AUTH_EMU : AUTH_PROD;
    const fallback = preferred === AUTH_EMU ? AUTH_PROD : AUTH_EMU;
    let lastErr = null;
    for (const base of [preferred, fallback]) {
      try {
        const res = await postJson(url(base), { email, password, returnSecureToken: true });
        // A token the backend doesn't accept is the wrong realm — keep
        // trying; a token it does accept confirms the credential.
        if (await probeBackend(res.idToken)) {
          authMode = base === AUTH_EMU ? 'emulator' : 'prod';
          return res;
        }
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || { code: 'AUTH', message: 'Could not verify password.' };
  }

  /** Identity Toolkit password change — real credential mutation against
   * whichever auth backend the session came from. Returns fresh tokens. */
  async function changePassword(newPassword) {
    const token = await idToken();
    if (!token) throw { code: 'AUTH', message: 'Session expired — sign in again.' };
    const base = authMode === 'emulator' ? AUTH_EMU : AUTH_PROD;
    const url = base === AUTH_PROD
      ? `${base}/v1/accounts:update?key=${API_KEY}`
      : `${base}/identitytoolkit.googleapis.com/v1/accounts:update?key=${API_KEY}`;
    const res = await postJson(url, {
      idToken: token,
      password: newPassword,
      returnSecureToken: true,
    });
    // Password change invalidates the old token server-side — persist the
    // fresh pair so the session survives.
    if (res.idToken) {
      storeAuth({
        idToken: res.idToken,
        refreshToken: res.refreshToken,
        expiresIn: res.expiresIn,
      });
    }
    return res;
  }

  window.OraApi = { signIn, apiFetch, apiFetchBlob, idToken, hasSession, operator, setOperator, signOut, changePassword, sessionInfo, verifyPassword };
})();
