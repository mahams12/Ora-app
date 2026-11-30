/* ORA Admin — backend client.
 * Real Firebase email/password sign-in (Identity Toolkit REST) → ID token →
 * Authorization: Bearer calls against the local auth-service /v1/admin API.
 * No Firebase web SDK needed (no web app registered in the project yet).
 */
(function () {
  const API_BASE = 'http://127.0.0.1:8080';
  const AUTH_EMU = 'http://127.0.0.1:9099';
  const API_KEY = 'AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ';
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
    } catch {
      throw { code: 'NETWORK', message: 'Cannot reach the server. Is the backend running on :8080?' };
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json?.error?.message || `HTTP ${res.status}`;
      throw { code: 'AUTH', message: mapAuthError(msg) };
    }
    return json;
  }

  async function signIn(email, password) {
    const res = await postJson(
      `${AUTH_EMU}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
      { email, password, returnSecureToken: true },
    );
    storeAuth(res);
    return res;
  }

  async function refreshSession() {
    const t = readTokens();
    if (!t?.refreshToken) throw { code: 'AUTH', message: 'Signed out.' };
    const res = await postJson(
      `${AUTH_EMU}/securetoken.googleapis.com/v1/token?key=${API_KEY}`,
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

  function hasSession() { return Boolean(readTokens()); }
  function operator() {
    try { return JSON.parse(sessionStorage.getItem(OPERATOR_KEY) || 'null'); }
    catch { return null; }
  }
  function setOperator(op) { writeOperator(op); }
  function signOut() { writeTokens(null); writeOperator(null); }

  window.OraApi = { signIn, apiFetch, idToken, hasSession, operator, setOperator, signOut };
})();
