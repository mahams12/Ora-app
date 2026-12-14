/* ORA Admin — deployment overrides (optional).
 *
 * Copy to config.js next to index.html at deploy time. config.js is
 * git-ignored by convention — it carries environment-specific endpoints,
 * not secrets (the Firebase web API key is public by design).
 *
 * Same-origin deployment (recommended, ORA_ADMIN_WEB_DIR on the backend):
 *   apiBase: ''  → API calls resolve relative to the origin serving the page.
 *
 * Split-origin deployment:
 *   apiBase: 'https://api.example.com' → add that origin to
 *   ORA_ADMIN_CORS_ORIGINS on the backend AND to the page's CSP connect-src
 *   (deliver via the ORA_ADMIN_WEB_DIR CSP header path).
 */
window.ORA_ADMIN_CONFIG = {
  // apiBase: '',
  // authEmulatorBase: 'http://127.0.0.1:9099',
  // firebaseApiKey: 'AIza…',
};
