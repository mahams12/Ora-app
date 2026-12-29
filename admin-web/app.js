/* ORA Admin — static UI matching approved design mocks. All data is live from the admin API. */

const I = {
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.9 5.9A10.6 10.6 0 0 1 12 5.5c6.5 0 10 6.5 10 6.5a17.4 17.4 0 0 1-2.4 3.4M6.1 6.6C3.6 8.4 2 12 2 12s3.5 6.5 10 6.5c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/></svg>',
  car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l1.5-4.5A2 2 0 0 1 8.4 6h7.2a2 2 0 0 1 1.9 1.5L19 12"/><path d="M4 12h16a1 1 0 0 1 1 1v4h-2.5"/><path d="M3 13v4h2.5"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/><path d="M9.3 17.5h5.4"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.6-5 6.5-5s5.7 1.5 6.5 5"/><circle cx="17" cy="9" r="2.8"/><path d="M18.5 15.5c1.9.6 2.9 2 3 4.5"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></svg>',
  building: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16"/><path d="M14 9h5a1 1 0 0 1 1 1v11"/><path d="M2 21h20"/><path d="M7 8h4M7 12h4M7 16h4"/></svg>',
  wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-2-2z"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2H3v9l9.5 9.5a2 2 0 0 0 2.8 0l6.2-6.2a2 2 0 0 0 0-2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-3"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v17"/><path d="M4 5c4-2.5 8 2.5 12 0v8c-4 2.5-8-2.5-12 0"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h6"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2.2 2.2M16.8 16.8 19 19M19 5l-2.2 2.2M7.2 16.8 5 19"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
  chevD: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  chevR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>',
  filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16l-6.5 7.5V19l-3 1.5v-8z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5 10-11"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".8" fill="currentColor"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h4l1.5 4.5L9 9.5a11 11 0 0 0 5.5 5.5l2-2.5L21 14v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7.5l9 6 9-6"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-5.5-6.5-10a6.5 6.5 0 0 1 13 0c0 4.5-6.5 10-6.5 10z"/><circle cx="12" cy="11" r="2.3"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 18l9 5 9-5"/></svg>',
  idcard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.6-1.6 1.7-2.5 3-2.5s2.4.9 3 2.5"/><path d="M14 9.5h5M14 13h5"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.9z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.5 2"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4"/><path d="M8 9h8M8 13h5"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4.5"/><path d="M11.5 11.5 20 3M16 7l3 3"/></svg>',
  ban: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M5.5 5.5l13 13"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9v6M14.5 9v6"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5h6v2M6.5 7l1 13h9l1-13"/><path d="M10 11v6M14 11v6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 4.5v11L12 22l-8-4.5v-11z"/><path d="M4 6.5l8 4.5 8-4.5"/><path d="M12 11v11"/></svg>',
  home2: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-7h5v7"/></svg>',
  bike: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17 9.5 9h4L16 13"/><path d="M13.5 6h2.5l2 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  percent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/></svg>',
  auto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15v-6a3 3 0 0 1 3-3h6l4 4v5"/><path d="M4 15h16"/><circle cx="8" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M13 6v4h4"/></svg>',
  package: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 4.5v11L12 22l-8-4.5v-11z"/><path d="M4 6.5l8 4.5 8-4.5"/><path d="M12 11v11"/><path d="M8 4l8 4.5"/></svg>',
  coins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="6.5" rx="7" ry="3"/><path d="M5 6.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/><path d="M5 11.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg>',
  headset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="13" width="4" height="6" rx="2"/><rect x="17" y="13" width="4" height="6" rx="2"/><path d="M20 19a3 3 0 0 1-3 3h-4"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3 10 14"/><path d="M21 3l-7 19-4-8-8-4z"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M6 11l6 6 6-6"/><path d="M4 20h16"/></svg>',
  trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  login: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h5v16h-5"/><path d="M4 12h11"/><path d="M11 8l4 4-4 4"/></svg>',
  activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
  doc2: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h4"/></svg>',
};

const STATUS_LABEL = { pending: 'Pending', info: 'Info Requested', approved: 'Approved', rejected: 'Rejected', suspended: 'Suspended', active: 'Active', restricted: 'Restricted', 'in-progress': 'In Progress', 'in-transit': 'In Transit', delivered: 'Delivered', completed: 'Completed', cancelled: 'Cancelled', inactive: 'Inactive', open: 'Open', resolved: 'Resolved', refunded: 'Refunded' };
const AVATAR_COLORS = ['#f97316', '#e07b39', '#c96a4b', '#b98a5e', '#8f6f52', '#d97706'];

/* ---------- Helpers ---------- */
const avatarCache = {};
function avatar(person, cls = 'avatar') {
  const seed = encodeURIComponent(person.name || person.id);
  const color = AVATAR_COLORS[(person.id || 'x').charCodeAt(1) % AVATAR_COLORS.length];
  const initials = (person.name || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const n = (person.avatar || 3) % 70;
  return `<div class="${esc(cls)}-wrap" style="position:relative;display:inline-flex">
    <img class="av-img ${esc(cls)}" src="https://i.pravatar.cc/72?img=${n}" alt="">
    <div class="${esc(cls)} avatar-fallback" style="display:none;background:${esc(color)}">${esc(initials)}</div>
  </div>`;
}
/* Avatar fallback without inline handlers (CSP-safe): error events don't
 * bubble, so a single capture-phase listener swaps in the initials tile. */
document.addEventListener('error', (e) => {
  const t = e.target;
  if (t && t.classList && t.classList.contains('av-img')) {
    t.style.display = 'none';
    if (t.nextElementSibling) t.nextElementSibling.style.display = 'grid';
  }
}, true);
function pill(status, text) { return `<span class="pill ${esc(status)}">${esc(text || STATUS_LABEL[status] || status)}</span>`; }
function chev() { return `<svg viewBox="0 0 24 24" class="chev-right" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>`; }

/* Real-data helpers — everything from the API is escaped before innerHTML. */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtNum(n) { return Number(n || 0).toLocaleString('en-US'); }
function timeAgo(iso) {
  if (!iso) return '—';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/* ---------- Hero photos ---------- */
function heroPhoto(img) { return `<div class="hero-photo" style="background-image:url('assets/${img}?v=4')"></div>`; }

/* ---------- UI states ---------- */
function loadingBlock() {
  return `<div class="page-load"><div><div class="spinner"></div><div class="muted" style="margin-top:12px;font-size:13px">Loading…</div></div></div>`;
}
function emptyBlock(msg = 'No records found', sub = 'Try adjusting your search or filters.') {
  return `<div class="state-block" style="padding:46px 20px"><div class="sb-icon">${I.search}</div><h3>${msg}</h3><p class="muted">${sub}</p></div>`;
}

/* Row-driven detail panels — each list view registers a lookup + builder. */
let DETAIL = null;
function openDetail(id) {
  if (!DETAIL) return;
  const rec = DETAIL.find(id);
  const panel = document.querySelector('.detail-panel');
  if (rec && panel) { panel.innerHTML = DETAIL.build(rec); panel.classList.remove('hidden'); }
}

function statCard(icon, iconClass, label, value, delta) {
  return `<div class="stat-card">
    <div class="icon-wrap ${iconClass}">${icon}</div>
    <div class="stat-body"><div class="stat-label">${label}</div><div class="stat-value">${value}</div>
    ${delta ? `<div class="stat-delta up">↑ ${delta}</div>` : ''}</div>
  </div>`;
}

/* ---------- Sidebar / shell ---------- */
const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: I.home },
  { id: 'rides', label: 'Rides', icon: I.car },
  { id: 'drivers', label: 'Drivers', icon: I.user },
  { id: 'vendors', label: 'Vendors', icon: I.box },
  { id: 'logistics', label: 'Logistics', icon: I.truck },
  { id: 'rental', label: 'Rental', icon: I.building },
  { id: 'services', label: 'Services', icon: I.wrench },
  { id: 'pricing', label: 'Pricing & Fees', icon: I.tag },
  { id: 'revenue', label: 'Revenue', icon: I.chart },
  { id: 'settings', label: 'Settings', icon: I.gear },
];

function shell(pageTitle, subtitle, activeId, bodyHtml) {
  const op = window.OraApi?.operator?.() || null;
  const opName = op?.displayName || op?.email || 'Admin';
  const opRole = op && ROLES_META
    ? roleDisplay(op)
    : (op?.role || 'operator').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  // Sidebar mirrors effective page access — a page only appears when the
  // operator's grant set covers every permission its endpoints require.
  // Settings stays visible for everyone (it holds self-service Security).
  const opPerms = new Set(op?.permissions || []);
  const navItems = NAV.filter(n =>
    n.id === 'settings' || (PAGE_BUNDLE[n.id] || []).every(p => opPerms.has(p)));
  document.getElementById('app').innerHTML = `
    <aside class="sidebar">
      <div class="brand"><img class="brand-logo" src="assets/ora-logo.png?v=4" alt="ORA"><span class="brand-sub">Admin</span></div>
      <nav class="nav">
        ${navItems.map(n => `<button class="nav-item ${n.id === activeId ? 'active' : ''}" data-nav="${n.id}">${n.icon}<span>${n.label}</span></button>`).join('')}
      </nav>
      <button class="nav-item logout-item" data-nav="logout">${I.login}<span>Logout</span></button>
      <div class="sidebar-art"><img src="assets/sidebar-art.png?v=4" alt=""></div>
    </aside>
    <main class="main">
      <div class="topbar">
        <div class="topbar-left">${pageTitle}</div>
        <div class="topbar-right">
          <button class="bell-btn">${I.bell}<span class="bell-badge" style="display:none">0</span></button>
          <button class="profile-chip"><div class="profile-avatar">${esc((opName || 'A')[0].toUpperCase())}</div><div><div class="profile-name">${esc(opName)}</div><div class="profile-role">${esc(opRole)}</div></div>${I.chevD.replace('<svg', '<svg class="chev"')}</button>
        </div>
      </div>
      ${bodyHtml}
    </main>`;
  window.scrollTo(0, 0);
  refreshNotifBadge();
  startNotifPolling();
}

/* ---------- ADMIN NOTIFICATIONS ---------- */
let NOTIF_OPEN = false;

function closeNotifPanel() {
  NOTIF_OPEN = false;
  document.getElementById('notif-panel')?.remove();
}

/** Canonical notification deep-link mapping — shared by the bell panel and
 * the Settings → Notifications stream. */
function notifNavFor(n) {
  if (!n || !n.targetId) return '';
  if (n.module === 'services') {
    if (n.type === 'service_category_access_requested') return 'services';
    if (n.type === 'provider_registration_submitted') return 'vendors/' + n.targetId;
    return 'services/' + n.targetId;
  }
  if (n.type === 'provider_registration_submitted') return 'vendors/' + n.targetId;
  return 'rental/' + n.targetId;
}

async function refreshNotifBadge() {
  try {
    const res = await OraApi.apiFetch('/v1/admin/notifications?limit=1');
    const badge = document.querySelector('.bell-badge');
    if (badge) {
      const n = res.data?.unreadCount ?? 0;
      badge.textContent = n > 99 ? '99+' : String(n);
      badge.style.display = n > 0 ? '' : 'none';
    }
  } catch { /* badge stays stale — never block the shell */ }
}

// Poll the badge every 30s so new reviews/registrations surface without a
// page action. Self-clears when the session ends (logout / expired token).
let notifPollTimer = null;
function startNotifPolling() {
  if (notifPollTimer) return;
  notifPollTimer = setInterval(() => {
    if (!OraApi.hasSession()) {
      clearInterval(notifPollTimer);
      notifPollTimer = null;
      return;
    }
    refreshNotifBadge();
  }, 30000);
}

async function toggleNotifPanel() {
  if (NOTIF_OPEN) { closeNotifPanel(); return; }
  NOTIF_OPEN = true;
  const existing = document.getElementById('notif-panel');
  if (existing) existing.remove();
  const panel = document.createElement('div');
  panel.id = 'notif-panel';
  panel.style.cssText = 'position:absolute;top:56px;right:24px;width:380px;max-height:480px;overflow-y:auto;background:#fffdf9;border:1.5px solid #f0dcc8;border-radius:14px;box-shadow:0 12px 40px rgba(90,60,20,.18);z-index:60;padding:10px';
  panel.innerHTML = '<div class="page-load" style="min-height:80px"><div class="spinner"></div></div>';
  document.querySelector('.topbar-right')?.appendChild(panel);
  try {
    const res = await OraApi.apiFetch('/v1/admin/notifications?limit=50');
    const items = res.data?.items ?? [];
    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:4px 8px 10px">
        <b style="font-size:13.5px">Notifications</b>
        <span class="muted" style="font-size:11.5px">${res.data?.unreadCount ?? 0} unread</span>
      </div>
      ${items.length === 0 ? '<div class="muted" style="padding:18px 10px;font-size:13px">No notifications yet — new listings, pending edits and registrations appear here.</div>' : ''}
      ${items.map(n => `
        <div data-notif-nav="${esc(navFor(n))}" style="cursor:pointer;padding:10px;border-radius:10px;margin-bottom:4px;background:${n.read ? 'transparent' : '#fff7ed'};border:1px solid ${n.read ? '#f6ece1' : '#f0dcc8'}">
          <div style="font-size:12.8px;font-weight:${n.read ? '500' : '700'};color:#3d2c1e">${esc(n.title)}</div>
          <div class="muted" style="font-size:11px;margin-top:3px">${esc(n.module)} · ${timeAgo(n.createdAt)}${n.read ? '' : ' · <span style="color:#f97316;font-weight:700">new</span>'}</div>
        </div>`).join('')}`;
    // Mark everything read once seen — the badge clears on next render.
    OraApi.apiFetch('/v1/admin/notifications/read', { method: 'POST', body: '{}' })
      .then(() => refreshNotifBadge())
      .catch(() => {});
  } catch (err) {
    panel.innerHTML = `<div class="muted" style="padding:18px 10px;font-size:13px">${esc(err?.message || 'Could not load notifications.')}</div>`;
  }
}

/* ---------- VIEWS ---------- */
/** Daily series → SVG points + axis labels (560-wide canvas). */
function mkChartPts(series, key, h = 140) {
  const maxV = Math.max(...series.map(p => p[key]), 1);
  return {
    pts: series.map((p, i) => [42 + i * ((560 - 60) / Math.max(series.length - 1, 1)), Math.round(h - (p[key] / maxV) * (h - 30))]),
    yLabels: [maxV, Math.ceil(maxV * 0.75), Math.ceil(maxV / 2), Math.ceil(maxV * 0.25), 0].map(v => v >= 1000 ? `${(v / 1000).toFixed(1)}K` : String(v)),
    labels: series.filter((_, i) => i % Math.max(1, Math.floor(series.length / 8)) === 0).map(p => p.day.slice(5)),
  };
}

function vDashboard(data, fin, rep, days = 30) {
  const s = data.summary;
  const cur = fin?.currency || 'Rs';
  const money = v => `${cur} ${fmtNum(Math.round(v))}`;
  const pr = data.pendingReviews || {};
  const rs = rep?.stats;

  const stats = `
    <div class="stats s6">
      ${statCard(I.coins, 'iw-orange', 'Total Revenue', fin ? money(fin.stats.totalRevenue) : '—')}
      ${statCard(I.users, 'iw-orange', 'Total Users', fmtNum(s.totalUsers))}
      ${statCard(I.car, 'iw-orange', 'Total Bookings', rs ? fmtNum(rs.totalBookings) : fmtNum(s.totalRides))}
      ${statCard(I.user, 'iw-orange', 'Active Drivers', fmtNum(s.activeDrivers))}
      ${statCard(I.check, 'iw-green', 'Completion', rs ? `${rs.completionRate}%` : '—')}
      ${statCard(I.note, 'iw-orange', 'Pending Reviews', fmtNum(pr.total ?? s.openReviews))}
    </div>
    <div class="muted" style="font-size:12px;margin:-6px 0 16px">${fmtNum(s.onlineDrivers)} drivers online · ${fmtNum(s.ridesToday)} rides today · outbox backlog ${fmtNum(s.outboxBacklog)} · updated ${timeAgo(data.computedAt)}</div>`;

  const periodTabs = `<div class="tabs" style="margin-bottom:0">${[[7, '7 Days'], [30, '30 Days'], [90, '90 Days']].map(([v, l]) => `<button class="tab ${days === v ? 'active' : ''}" data-dash-days="${v}">${l}</button>`).join('')}</div>`;

  const revSeries = fin?.revenueSeries || [];
  const bkSeries = rep?.bookingsSeries || [];
  const rv = mkChartPts(revSeries, 'revenue');
  const bk = mkChartPts(bkSeries, 'count');
  const charts = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">
      <div class="act-title" style="font-size:15px">Platform Activity — last ${days} days</div>${periodTabs}
    </div>
    <div class="grid-2-equal">
      <div class="card">
        <div class="card-head"><h3>Revenue Trend</h3>${fin ? `<span class="stat-delta ${fin.stats.revenueDeltaPct >= 0 ? 'up' : 'down'}">${fin.stats.revenueDeltaPct >= 0 ? '▲' : '▼'} ${Math.abs(fin.stats.revenueDeltaPct)}%</span>` : ''}</div>
        <div class="chart-body">${revSeries.length ? areaChart({ id: 'drev', pts: rv.pts, labels: rv.labels, yLabels: rv.yLabels, width: 560, height: 180 }) : '<div class="muted" style="padding:20px">No revenue data yet</div>'}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Bookings Trend</h3>${rs ? `<span class="muted" style="font-size:12px">${fmtNum(rs.totalBookings)} in window</span>` : ''}</div>
        <div class="chart-body">${bkSeries.length ? areaChart({ id: 'dbk', pts: bk.pts, labels: bk.labels, yLabels: bk.yLabels, width: 560, height: 180, color: '#16a34a' }) : '<div class="muted" style="padding:20px">No bookings data yet</div>'}</div>
      </div>
    </div>`;

  const PENDING_ROWS = [
    ['Driver applications', I.user, pr.drivers ?? 0, 'drivers'],
    ['Vendor applications', I.box, pr.vendors ?? 0, 'vendors'],
    ['Service listings & edits', I.wrench, pr.serviceListings ?? 0, 'services'],
    ['Rental listings & edits', I.building, pr.rentalListings ?? 0, 'rental'],
    ['Category access requests', I.layers, pr.categoryRequests ?? 0, 'services'],
  ];
  const pending = `
    <div class="card">
      <div class="card-head"><h3>Pending Reviews</h3><span class="muted" style="font-size:12px">${fmtNum(pr.total ?? 0)} waiting</span></div>
      <div class="qa-list">
        ${PENDING_ROWS.map(([l, ic, n, nav]) => `
          <div class="qa-row" data-nav="${nav}" style="cursor:pointer"><div class="qr-ic">${ic}</div><div style="flex:1"><div class="cell-name" style="font-size:12.5px">${l}</div></div><span class="pill ${n > 0 ? 'pending' : 'approved'}" style="margin-right:6px">${n}</span>${I.chevR.replace('<svg', '<svg class="chev-right"')}</div>`).join('')}
      </div>
    </div>`;

  const quick = `
    <div class="card">
      <div class="card-head"><h3>Quick Actions</h3></div>
      <div class="qa-grid">
        ${[['Review Drivers', I.user, 'drivers'], ['Update Pricing', I.tag, 'pricing']].map(([l, ic, nav]) => `
          <div class="qa-card" data-nav="${nav}"><div class="qa-icon">${ic}</div><div class="qa-label">${l}</div><div class="qa-go">${I.chevR}</div></div>`).join('')}
      </div>
    </div>`;

  const ACT_ICON = { ride: ['o', I.car], driver_application: ['g', I.check] };
  const activity = `
    <div class="card">
      <div class="card-head"><h3>Recent Activity</h3></div>
      <div class="activity-list">
        ${data.recentActivity.length === 0
          ? emptyBlock('No recent activity', 'Platform events will appear here as they happen.')
          : data.recentActivity.map(a => {
              const [c, ic] = ACT_ICON[a.type] || ['o', I.note];
              return `<div class="activity-item"><div class="act-icon ${c}">${ic}</div><div><div class="act-title">${esc(a.title)}</div><div class="act-sub">${esc(a.detail)} · ${timeAgo(a.at)}</div></div></div>`;
            }).join('')}
      </div>
    </div>`;

  const pendingDrivers = `
    <div class="card">
      <div class="card-head"><h3>Pending Driver Reviews</h3><button class="view-all" data-nav="drivers">View All</button></div>
      ${data.pendingDriverReviews.length === 0
        ? emptyBlock('No pending reviews', 'Driver applications awaiting review will appear here.')
        : `<table>
        <thead><tr><th>Driver</th><th>Vehicle</th><th>Submitted</th><th>Action</th></tr></thead>
        <tbody>
          ${data.pendingDriverReviews.map(d => `<tr>
            <td><div><div class="cell-name">${esc(d.fullName)}</div><div class="cell-id">${esc(d.homeCity)}</div></div></td>
            <td class="muted">${esc(d.vehicleLabel)}</td>
            <td class="muted">${d.submittedAt ? timeAgo(d.submittedAt) : '—'}</td>
            <td><button class="btn btn-review" data-review="${esc(d.driverId)}">Review ${I.chevR.replace('<svg', '<svg style="width:12px;height:12px"')}</button></td>
          </tr>`).join('')}
        </tbody>
      </table>`}
    </div>`;

  shell('<h1>Dashboard</h1><p>Live platform overview</p>', '', 'dashboard',
    heroPhoto('hero.png') +
    stats +
    charts +
    `<div class="grid-2-equal">${activity}${pending}</div>` +
    `<div class="grid-2" style="margin-top:16px">${pendingDrivers}${quick}</div>`);
}

const DRIVER_TABS = [['all', 'All Drivers'], ['pending', 'Pending Review'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['suspended', 'Suspended']];
const DRIVER_CATEGORIES = [
  ['zip', 'Bike'],
  ['trio', 'Rickshaw'],
  ['easy', 'Mini'],
  ['breeze', 'AC'],
  ['premium', 'Premium'],
  ['executive', 'Business class'],
  ['six_seater', '6-Seater'],
  ['seven_seater', '7-Seater'],
  ['van', 'Van'],
  ['bus', 'Bus'],
];
const LOGISTICS_CATEGORIES = [
  ['bikes', 'Bikes & Two-Wheelers'],
  ['three_wheeler', 'Three-Wheeler'],
  ['pickups', 'Pickups & Light Commercial'],
  ['vans', 'Vans & Mini Trucks'],
  ['trucks', 'Medium & Heavy Trucks'],
  ['trailers', 'Trailers & Container Transport'],
  ['specialized', 'Specialized Vehicles & Machinery'],
  ['freight', 'Air Rail & Sea Freight'],
];
function driverCategoryOptions(role, selected) {
  const opt = (v, l) => `<option value="${v}" ${selected === v ? 'selected' : ''}>${l}</option>`;
  let out = opt('', 'Any category');
  if (role === 'driver') {
    out += DRIVER_CATEGORIES.map(([v, l]) => opt(v, l)).join('');
  } else if (role === 'logistics') {
    out += LOGISTICS_CATEGORIES.map(([v, l]) => opt(v, l)).join('');
  } else {
    out += `<optgroup label="Ride categories">${DRIVER_CATEGORIES.map(([v, l]) => opt(v, l)).join('')}</optgroup>`;
    out += `<optgroup label="Logistics tiles">${LOGISTICS_CATEGORIES.map(([v, l]) => opt(v, l)).join('')}</optgroup>`;
  }
  return out;
}
const DRIVER_STATUS_PILL = {
  pending: ['pending', 'Pending Review'],
  under_review: ['pending', 'Under Review'],
  info_requested: ['info', 'Info Requested'],
  approved: ['approved'],
  rejected: ['rejected'],
  suspended: ['suspended'],
  none: ['inactive', 'No Application'],
};
function driverPill(s) {
  const m = DRIVER_STATUS_PILL[s] || ['pending', s];
  return pill(m[0], m[1]);
}

function vDrivers(data) {
  const s = data.stats;
  const stats = `
    <div class="stats">
      ${statCard(I.users, 'iw-orange', 'Total Drivers', fmtNum(s.total))}
      ${statCard(I.check, 'iw-green', 'Approved', fmtNum(s.approved))}
      ${statCard(I.clock, 'iw-clock', 'Under Review', fmtNum(s.underReview))}
      ${statCard(I.ban, 'iw-red', 'Suspended', fmtNum(s.suspended))}
    </div>`;

  const tabs = `<div class="tabs">${DRIVER_TABS.map(([v, l]) => `<button class="tab ${data.filter === v ? 'active' : ''}" data-driver-filter="${v}">${l}</button>`).join('')}</div>`;

  const search = `
    <form class="search-row" id="driver-search">
      <div class="search-box">${I.search}<input id="driver-q" placeholder="Search driver by name or ID..." value="${esc(data.q || '')}"></div>
      <select id="driver-role" class="filter-btn" style="padding:10px 12px;min-width:150px">
        <option value="">All types</option>
        <option value="driver" ${data.role === 'driver' ? 'selected' : ''}>Ride Drivers</option>
        <option value="logistics" ${data.role === 'logistics' ? 'selected' : ''}>Logistics Partners</option>
      </select>
      <select id="driver-cat" class="filter-btn" style="padding:10px 12px;min-width:170px">
        ${driverCategoryOptions(data.role || '', data.cat || '')}
      </select>
    </form>`;

  const rows = data.drivers.map(d => {
    const ini = (d.fullName || '?').trim()[0]?.toUpperCase() || '?';
    const isLog = d.role === 'logistics';
    const reviewAttr = isLog ? `data-vvendor="${esc(d.vendorId)}"` : `data-review="${esc(d.driverId)}"`;
    const MOVE_CLASS_TILES = {
      move_loader: 'Bikes & Three-Wheeler',
      move_pickup: 'Pickups & Light Commercial',
      move_van: 'Vans & Mini Trucks',
      move_truck: 'Trucks, Trailers, Specialized & Freight',
    };
    const catLabel = isLog
      ? (MOVE_CLASS_TILES[d.category] || d.category)
      : d.category;
    return `<tr ${reviewAttr} style="cursor:pointer">
      <td><div class="user-cell"><div class="avatar-fallback" style="background:linear-gradient(135deg,#fb8c3c,#f97316);width:34px;height:34px;font-size:12px">${esc(ini)}</div><div><div class="cell-name">${esc(d.fullName)}</div><div class="cell-id">${esc((isLog ? d.vendorId : d.driverId).slice(0, 12))}…</div></div></div></td>
      <td><span class="type-cell">${isLog ? I.truck : I.car}${isLog ? 'Logistics' : 'Ride'}${catLabel ? ` <span class="muted" style="font-size:11px">· ${esc(catLabel)}</span>` : ''}</span></td>
      <td class="muted">${esc(d.phone || '—')}</td>
      <td class="muted">${d.submittedAt ? timeAgo(d.submittedAt) : '—'}</td>
      <td>${driverPill(d.status)}</td>
      <td><button class="btn btn-review" ${reviewAttr}>Review ${I.chevR.replace('<svg', '<svg style="width:12px;height:12px"')}</button></td>
    </tr>`;
  }).join('');

  const table = `
    <div class="card">
      ${data.drivers.length === 0
        ? emptyBlock(data.filter === 'pending' ? 'No pending reviews' : 'No drivers found', data.filter === 'pending' ? 'Driver applications awaiting review will appear here.' : 'Try a different filter or search.')
        : `<table>
        <thead><tr><th>Driver</th><th>Type</th><th>Phone</th><th>Submitted</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`}
    </div>`;

  shell('<h1>Drivers</h1><p>Review, approve and manage drivers</p>', '', 'drivers',
    heroPhoto('hero-drivers.png') +
    stats + tabs + search + table);
}

function vDriverReview(id, d) {
  const ini = (d.fullName || '?').trim()[0]?.toUpperCase() || '?';
  const v = d.vehicle || {};
  const onPlatform = d.review?.submittedAt ? Math.max(0, Math.floor((Date.now() - new Date(d.review.submittedAt).getTime()) / 86400000)) + ' d' : '—';

  const profile = `
    <div class="card profile-card">
      <div class="big-avatar" style="background:linear-gradient(135deg,#fb8c3c,#f97316);color:#fff;display:grid;place-items:center;font-size:28px;font-weight:800">${esc(ini)}</div>
      <h3>${esc(d.fullName)}</h3>
      <div class="pid">ID: ${esc(id.slice(0, 14))}…</div>
      ${driverPill(d.status)}
      <div class="profile-lines">
        ${d.phone ? `<div class="p-line">${I.phone}<span>${esc(d.phone)}</span></div>` : ''}
        ${d.email ? `<div class="p-line">${I.mail}<span>${esc(d.email)}</span></div>` : ''}
        <div class="p-line">${I.pin}<span>${esc(d.homeCity)}</span></div>
        <div class="p-line">${I.cal}<span>Applied: ${d.review?.submittedAt ? timeAgo(d.review.submittedAt) : '—'}</span></div>
        <div class="p-line">${I.layers}<span>Application Version: ${esc(d.applicationVersion)}</span></div>
        <div class="p-line">${I.activity}<span>Availability: ${esc(d.availabilityState)}${d.activeRideId ? ' · active ride' : ''}</span></div>
        ${d.availabilityRestriction?.active ? `<div class="p-line">${I.ban}<span style="color:#B33B36;font-weight:600">Restricted — cannot go online${d.availabilityRestriction.reason ? `: ${esc(d.availabilityRestriction.reason)}` : ''}</span></div>` : ''}
        ${d.activeRideId ? `<div class="p-line">${I.car}<span>Active Ride: ${esc(d.activeRideId.slice(0, 8))}…</span></div>` : ''}
        ${(d.preferredCategories || []).length ? `<div class="p-line">${I.layers}<span>Categories: ${esc(d.preferredCategories.join(', '))}</span></div>` : ''}
        ${d.womenOnly ? `<div class="p-line">${I.shield}<span>Women-only driver — serves women-only requests</span></div>` : ''}
      </div>
      <div class="profile-metrics">
        <div class="pm">${I.car}<div class="pmv">${fmtNum(d.totalRides)}</div><div class="pml">Total Rides</div></div>
        <div class="pm">${I.star}<div class="pmv">${d.rating != null ? d.rating.toFixed(1) : '—'}</div><div class="pml">Rating</div></div>
        <div class="pm">${I.clock}<div class="pmv">${onPlatform}</div><div class="pml">On Platform</div></div>
      </div>
    </div>`;

  const vehicle = `
    <div class="card section-card"><h4>Vehicle Details</h4>
      <div class="vehicle-grid"${d.vehiclePhotoUrl ? '' : ' style="grid-template-columns:1fr"'}>
        ${d.vehiclePhotoUrl
          ? `<img src="${esc(d.vehiclePhotoUrl)}" alt="Vehicle photo" style="width:130px;max-height:96px;object-fit:contain;border-radius:10px;display:block">`
          : ''}
        <div class="vehicle-fields">
          <div class="vf"><div class="vfl">Make & Model</div><div class="vfv">${esc([v.make, v.model].filter(Boolean).join(' ') || '—')}</div></div>
          <div class="vf"><div class="vfl">Model Year</div><div class="vfv">${esc(v.year ?? '—')}</div></div>
          <div class="vf"><div class="vfl">Plate Number</div><div class="vfv">${esc(v.plateNumber ?? '—')}</div></div>
          <div class="vf"><div class="vfl">Color / Category</div><div class="vfv">${esc([v.color, v.category].filter(Boolean).join(' · ') || '—')}</div></div>
        </div>
      </div>
    </div>`;

  const infoItem = (icon, label, value) => `
    <div class="info-item"><div class="ii-ic">${icon}</div><div><div class="ii-label">${label}</div><div class="ii-value">${value}</div></div></div>`;

  const info = `
    <div class="card section-card"><h4>Driver Information</h4>
      <div class="info-grid">
        ${infoItem(I.user, 'Full Name', esc(d.fullName))}
        ${infoItem(I.idcard, 'CNIC Number', esc(d.documents?.cnicNumber || '—'))}
        ${infoItem(I.idcard, 'Driving Licence', esc(d.documents?.licenseNumber || '—'))}
        ${infoItem(I.cal, 'Licence Expiry', esc(d.documents?.licenseExpiry || '—'))}
        ${infoItem(I.pin, 'Home City', esc(d.homeCity))}
      </div>
    </div>`;

  const note = (d.review?.infoRequestNote || d.review?.rejectionReason || d.review?.suspensionReason) ? `
    <div class="card section-card"><h4>Application Note</h4>
      <div class="note-box">
        <div class="note-head"><div class="nh-left">${I.note} ${d.review?.rejectionReason ? 'Rejection Reason' : d.review?.suspensionReason ? 'Suspension Reason' : 'Info Requested'}</div><div class="nh-time">${d.review?.reviewedAt ? timeAgo(d.review.reviewedAt) : ''}</div></div>
        <div class="note-text">${esc(d.review?.rejectionReason || d.review?.suspensionReason || d.review?.infoRequestNote)}</div>
      </div>
    </div>` : '';

  const extras = `
    <div class="card section-card"><h4>Ride History</h4><div id="driver-rides"><div class="muted" style="padding:14px">Loading…</div></div></div>
    <div class="card section-card"><h4>Ratings Received</h4><div id="driver-ratings"><div class="muted" style="padding:14px">Loading…</div></div></div>`;

  let actions = '';
  if (d.status === 'pending' || d.status === 'under_review' || d.status === 'info_requested') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline-danger" data-daction="reject" data-did="${esc(id)}">${I.x} Reject</button>
        <button class="btn btn-outline" data-daction="request-info" data-did="${esc(id)}">${I.info} Request Info</button>
        <button class="btn btn-outline" data-daction="reopen" data-did="${esc(id)}">${I.refresh} Reopen</button>
        <button class="btn btn-primary" data-daction="approve" data-did="${esc(id)}">${I.check} Approve</button>
      </div>`;
  } else if (d.status === 'approved') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline" data-daction="force-offline" data-did="${esc(id)}">${I.info} Force Offline</button>
        ${d.availabilityRestriction?.active ? `<button class="btn btn-outline" data-daction="unrestrict" data-did="${esc(id)}">${I.check} Remove Restriction</button>` : ''}
        <button class="btn btn-outline" data-dedit="${esc(id)}">${I.note} Edit Details</button>
        <button class="btn btn-outline-danger" data-daction="suspend" data-did="${esc(id)}">${I.ban} Suspend Driver</button>
      </div>`;
  } else if (d.status === 'suspended') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-primary" data-daction="reactivate" data-did="${esc(id)}">${I.check} Reactivate Driver</button>
      </div>`;
  } else if (d.status === 'rejected') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline" data-daction="reopen" data-did="${esc(id)}">${I.refresh} Reopen Application</button>
      </div>`;
  }

  shell(
    `<div style="display:flex;align-items:center"><button class="back-btn" data-nav="drivers">${I.back}</button><div><h1>Driver Review</h1><p>Review application, verify details and take action</p></div></div>`, '',
    'drivers',
    `<div class="review-grid">${profile}<div>${vehicle}${info}${note}${extras}${actions}</div></div>`);
}

const USER_TABS = [
  ['all', 'All Users'],
  ['passenger', 'Customers'],
  ['driver', 'Drivers'],
  ['restricted', 'Restricted'],
];
const USER_STATUS_PILL = {
  active: ['approved', 'Active'],
  suspended: ['pending', 'Suspended'],
  banned: ['rejected', 'Banned'],
  deactivated: ['inactive', 'Deactivated'],
};
function userPill(s) {
  const m = USER_STATUS_PILL[s] || ['pending', s];
  return pill(m[0], m[1]);
}

function vUsers(data) {
  const s = data.stats;
  const stats = `
    <div class="stats">
      ${statCard(I.users, 'iw-orange', 'Total Users', fmtNum(s.total))}
      ${statCard(I.check, 'iw-green', 'Active', fmtNum(s.active))}
      ${statCard(I.ban, 'iw-red', 'Restricted', fmtNum(s.restricted))}
      ${statCard(I.user, 'iw-orange', 'New (This Week)', fmtNum(s.newThisWeek))}
    </div>`;

  const tabs = `<div class="tabs">${USER_TABS.map(([v, l]) => `<button class="tab ${data.tab === v ? 'active' : ''}" data-user-tab="${v}">${l}</button>`).join('')}</div>`;
  const search = `
    <form class="search-row" id="user-search">
      <div class="search-box">${I.search}<input id="user-q" placeholder="Search by name, phone or user ID..." value="${esc(data.q || '')}"></div>
    </form>`;

  const rows = data.items.map(u => {
    const ini = (u.displayName || '?').trim()[0]?.toUpperCase() || '?';
    return `<tr data-uview="${esc(u.uid)}" style="cursor:pointer">
      <td><div class="user-cell"><div class="avatar-fallback" style="background:linear-gradient(135deg,#fb8c3c,#f97316);width:34px;height:34px;font-size:12px">${esc(ini)}</div><div><div class="cell-name">${esc(u.displayName)}</div><div class="cell-id">ID: ${esc(u.uid.slice(0, 12))}…</div></div></div></td>
      <td>${pill('role', u.role)}</td>
      <td class="muted">${u.joinedAt ? timeAgo(u.joinedAt) : '—'}</td>
      <td>${userPill(u.status)}</td>
      <td><button class="btn btn-view" data-uview="${esc(u.uid)}">View ${I.chevR.replace('<svg', '<svg style="width:12px;height:12px"')}</button></td>
    </tr>`;
  }).join('');

  const table = `
    <div>
      ${tabs}${search}
      <div class="card">
        ${data.items.length ? `<table>
          <thead><tr><th>User</th><th>Role</th><th>Joined</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>` : emptyBlock('No users found', 'Try a different filter or search.')}
      </div>
    </div>`;

  shell('<h1>Users</h1><p>Manage all customers and vendors</p>', '', 'users',
    heroPhoto('hero-users.png') +
    stats +
    `<div class="list-detail">${table}<div class="card detail-panel" id="user-detail"><div class="muted" style="padding:20px;text-align:center">Select a user to view details</div></div></div>`);
}

function uActionsFor(status) {
  if (status === 'banned') return [['unban', 'Unban', 'btn-outline'], ['deactivate', 'Deactivate', 'btn-outline-danger']];
  if (status === 'suspended') return [['reactivate', 'Reactivate', 'btn-outline'], ['ban', 'Restrict', 'btn-outline-danger'], ['deactivate', 'Deactivate', 'btn-outline-danger']];
  if (status === 'deactivated') return [['reactivate', 'Reactivate', 'btn-outline'], ['ban', 'Restrict', 'btn-outline-danger']];
  return [['suspend', 'Suspend', 'btn-outline'], ['ban', 'Restrict', 'btn-outline-danger'], ['reset', 'Reset Access', 'btn-outline'], ['deactivate', 'Deactivate', 'btn-outline-danger']];
}

function userDetailPanel(d) {
  const ini = (d.displayName || '?').trim()[0]?.toUpperCase() || '?';
  const f = d.flags || {};
  const flagLines = [
    f.bannedReason ? `<div class="dp-line">${I.ban}<span>Ban reason: ${esc(f.bannedReason)}</span></div>` : '',
    f.suspensionReason ? `<div class="dp-line">${I.pause}<span>Suspended: ${esc(f.suspensionReason)}</span></div>` : '',
    f.suspendedUntil ? `<div class="dp-line">${I.clock}<span>Until: ${esc(f.suspendedUntil.slice(0, 10))}</span></div>` : '',
    f.deactivationReason ? `<div class="dp-line">${I.trash}<span>Deactivated: ${esc(f.deactivationReason)}</span></div>` : '',
    d.authDisabled ? `<div class="dp-line">${I.lock || I.key}<span>Sign-in disabled</span></div>` : '',
  ].join('');
  const driverLine = d.driver
    ? `<div class="dp-line">${I.car}<span>Driver: ${esc(d.driver.driverStatus)}${d.driver.vehicleLabel ? ' · ' + esc(d.driver.vehicleLabel) : ''}</span></div>`
    : '';
  return `
    <button class="dp-close" data-nav-hide="dp">${I.x}</button>
    <div class="dp-head"><div class="avatar-fallback" style="background:linear-gradient(135deg,#fb8c3c,#f97316);width:44px;height:44px;font-size:16px">${esc(ini)}</div><div><div class="cell-name">${esc(d.displayName)}</div><div class="cell-id">ID: ${esc(d.uid.slice(0, 14))}…</div></div></div>
    ${userPill(d.status)}
    <div style="height:12px"></div>
    <div class="dp-lines">
      <div class="dp-line">${I.phone}<span>${esc(d.phone || '—')}</span></div>
      <div class="dp-line">${I.mail}<span>${esc(d.email || '—')}</span></div>
      <div class="dp-line">${I.cal}<span>Joined: ${d.joinedAt ? esc(d.joinedAt.slice(0, 10)) : '—'}</span></div>
      <div class="dp-line">${I.user}<span>Role: ${esc(d.role)}${d.activeMode ? ' · mode: ' + esc(d.activeMode) : ''}</span></div>
      <div class="dp-line">${I.doc2}<span>Rides taken: ${esc(d.counts.ridesAsPassenger)}</span></div>
      ${driverLine}${flagLines}
    </div>
    <div class="act-title" style="margin-bottom:10px">Quick Actions</div>
    <div class="dp-actions">
      ${uActionsFor(d.status).map(([a, l, c]) => `<button class="btn ${c}" data-uaction="${a}" data-uid="${esc(d.uid)}">${l}</button>`).join('')}
    </div>
    <div class="act-title" style="margin:14px 0 8px">Recent Rides</div>
    <div id="user-rides"><div class="muted" style="font-size:12px">Loading…</div></div>
    `;
}

/** User panel extras — ride history (spec §users /:uid/rides). */
async function loadUserExtras(uid) {
  const res = await OraApi.apiFetch(`/v1/admin/users/${uid}/rides?limit=8`).catch(() => null);
  const el = document.getElementById('user-rides');
  if (!el || !res) return;
  const rs = res.data?.rides ?? [];
  el.innerHTML = rs.length === 0
    ? '<div class="muted" style="font-size:12px">No rides yet.</div>'
    : rs.map(r => `<div class="p-line" style="font-size:12px">${I.car}<span>${esc((r.state || '—').replace(/_/g, ' '))} · ${r.fareMinor != null ? `${r.currency || 'Rs'} ${(r.fareMinor / 100).toFixed(0)}` : '—'} · ${r.createdAt ? timeAgo(r.createdAt) : '—'}</span></div>`).join('');
}

/* ---------- Vendors (marketplace §vendors, D-02) ---------- */
const VENDOR_TABS = [['all', 'All Vendors'], ['pending', 'Pending Review'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['suspended', 'Suspended']];
const VENDOR_KINDS = ['rental', 'service', 'logistics'];
const VENDOR_KIND_LABEL = { rental: 'Rental Host', service: 'Service Provider', logistics: 'Logistics Vendor' };
function vendorPill(s) { return driverPill(s); }
function kindLabel(k) { return esc(VENDOR_KIND_LABEL[k] || k || '—'); }

function vVendors(data) {
  const s = data.stats;
  const stats = `
    <div class="stats">
      ${statCard(I.box, 'iw-orange', 'Total Vendors', fmtNum(s.total))}
      ${statCard(I.check, 'iw-green', 'Approved', fmtNum(s.approved))}
      ${statCard(I.clock, 'iw-clock', 'Under Review', fmtNum(s.underReview))}
      ${statCard(I.ban, 'iw-red', 'Suspended', fmtNum(s.suspended))}
    </div>`;

  const tabs = `<div class="tabs">${VENDOR_TABS.map(([v, l]) => `<button class="tab ${data.filter === v ? 'active' : ''}" data-vendor-filter="${v}">${l}</button>`).join('')}</div>`;

  const search = `
    <form class="search-row" id="vendor-search">
      <div class="search-box">${I.search}<input id="vendor-q" placeholder="Search vendor by name or ID..." value="${esc(data.q || '')}"></div>
      <select id="vendor-kind" class="filter-btn" style="padding:10px 12px;min-width:130px">
        <option value="">Any kind</option>
        ${VENDOR_KINDS.map(k => `<option value="${k}" ${data.kind === k ? 'selected' : ''}>${kindLabel(k)}</option>`).join('')}
      </select>
    </form>`;

  const rows = data.vendors.map(v => {
    const name = (v.displayName && v.displayName !== '—' ? v.displayName : v.businessName) || '—';
    const ini = (name || '?').trim()[0]?.toUpperCase() || '?';
    return `<tr data-vvendor="${esc(v.vendorId)}" style="cursor:pointer">
      <td><div class="user-cell"><div class="avatar-fallback" style="background:linear-gradient(135deg,#fb8c3c,#f97316);width:34px;height:34px;font-size:12px">${esc(ini)}</div><div><div class="cell-name">${esc(name)}</div><div class="cell-id">${esc(v.vendorId.slice(0, 16))}…</div></div></div></td>
      <td class="muted">${esc(kindLabel(v.kind))}</td>
      <td class="muted">${esc(v.city || '—')}</td>
      <td class="muted">${v.submittedAt ? timeAgo(v.submittedAt) : '—'}</td>
      <td>${vendorPill(v.status)}</td>
      <td><button class="btn btn-review" data-vvendor="${esc(v.vendorId)}">Review ${I.chevR.replace('<svg', '<svg style="width:12px;height:12px"')}</button></td>
    </tr>`;
  }).join('');

  const table = `
    <div class="card">
      ${data.vendors.length === 0
        ? emptyBlock(data.filter === 'pending' ? 'No pending vendor applications' : 'No vendors found', data.filter === 'pending' ? 'Vendor applications awaiting review will appear here.' : 'Try a different filter or search.')
        : `<table>
        <thead><tr><th>Vendor</th><th>Kind</th><th>City</th><th>Submitted</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`}
    </div>`;

  shell('<h1>Vendors</h1><p>Review, approve and manage marketplace vendors</p>', '', 'vendors',
    heroPhoto('hero.png') +
    stats + tabs + search + table);
}

function vVendorDetail(id, d) {
  const ini = (d.displayName || '?').trim()[0]?.toUpperCase() || '?';
  const priv = d.private || {};
  const rev = d.review || {};

  const profile = `
    <div class="card profile-card">
      <div class="big-avatar" style="background:linear-gradient(135deg,#fb8c3c,#f97316);color:#fff;display:grid;place-items:center;font-size:28px;font-weight:800">${esc(ini)}</div>
      <h3>${esc(d.displayName)}</h3>
      <div class="pid">ID: ${esc(id.slice(0, 20))}${id.length > 20 ? '…' : ''}</div>
      ${vendorPill(d.status)}
      <div class="profile-lines">
        <div class="p-line">${I.box}<span>${esc(kindLabel(d.kind))}</span></div>
        ${d.businessName ? `<div class="p-line">${I.building}<span>${esc(d.businessName)}</span></div>` : ''}
        <div class="p-line">${I.pin}<span>${esc(d.city)}</span></div>
        <div class="p-line">${I.cal}<span>Applied: ${rev.submittedAt ? timeAgo(rev.submittedAt) : '—'}</span></div>
        <div class="p-line">${I.layers}<span>Application Version: ${esc(d.applicationVersion)}</span></div>
        ${(d.serviceAreas || []).length ? `<div class="p-line">${I.pin}<span>Areas: ${esc(d.serviceAreas.join(', '))}</span></div>` : ''}
        ${d.accountPhone ? `<div class="p-line">${I.phone}<span>Account phone: ${esc(d.accountPhone)}</span></div>` : ''}
      </div>
      <div class="profile-metrics">
        <div class="pm">${I.star}<div class="pmv">${d.stats?.ratingAvg ? d.stats.ratingAvg.toFixed(1) : '—'}</div><div class="pml">Rating</div></div>
        <div class="pm">${I.check}<div class="pmv">${fmtNum(d.stats?.completedJobs ?? 0)}</div><div class="pml">Jobs</div></div>
        <div class="pm">${I.note}<div class="pmv">${fmtNum(d.stats?.ratingCount ?? 0)}</div><div class="pml">Reviews</div></div>
      </div>
    </div>`;

  const infoItem = (icon, label, value) => `
    <div class="info-item"><div class="ii-ic">${icon}</div><div><div class="ii-label">${label}</div><div class="ii-value">${value}</div></div></div>`;

  const application = `
    <div class="card section-card"><h4>Application</h4>
      <div class="info-grid">
        ${infoItem(I.user, 'Display Name', esc(d.displayName || '—'))}
        ${infoItem(I.building, 'Business Name', esc(d.businessName || '—'))}
        ${infoItem(I.pin, 'City', esc(d.city || '—'))}
        ${infoItem(I.layers, 'Service Areas', esc((d.serviceAreas || []).join(', ') || '—'))}
        ${infoItem(I.briefcase || I.building, 'Business Type', esc(d.businessType || '—'))}
        ${infoItem(I.star || I.check, 'Experience', esc(d.experience || '—'))}
        ${infoItem(I.pin, 'Business Address', esc(d.businessAddress || '—'))}
        ${d.propertyType ? infoItem(I.building, 'Property Type', esc(d.propertyType)) : ''}
        ${d.about ? infoItem(I.info, d.kind === 'rental' ? 'Property Details' : 'About', esc(d.about)) : ''}
        ${infoItem(I.check, 'Public Contact Consent', d.publicContactConsent ? 'Yes' : 'No')}
        ${d.kind === 'logistics' ? infoItem(I.activity, 'Availability', `${esc(d.availabilityState || 'offline')}${d.availabilityRestriction?.active ? ' · <span style="color:#B33B36;font-weight:600">Restricted</span>' : ''}`) : ''}
      </div>
    </div>`;

  // Services module: one registration carries multiple requested categories;
  // approvedCategories is the operative permission set — it grows only via
  // admin-approved category-access requests, never by vendor edit.
  const categories = (d.kind === 'service' || (d.serviceCategories || []).length || (d.approvedCategories || []).length) ? `
    <div class="card section-card"><h4>Service Categories</h4>
      <div style="padding:4px 4px 10px">
        <div class="ii-label" style="margin-bottom:6px">Requested in registration</div>
        ${(d.serviceCategories || []).length
          ? d.serviceCategories.map(c => `<span class="pill info" style="margin:0 6px 6px 0">${esc(svcCatLabel(c))}</span>`).join('')
          : '<span class="muted" style="font-size:12.5px">—</span>'}
        <div class="ii-label" style="margin:10px 0 6px">Approved (listing permission)</div>
        ${(d.approvedCategories || []).length
          ? d.approvedCategories.map(c => `<span class="pill approved" style="margin:0 6px 6px 0">${esc(svcCatLabel(c))}</span>`).join('')
          : '<span class="muted" style="font-size:12.5px">None approved — provider cannot publish listings</span>'}
        ${(d.approvedCategories || []).length && (d.serviceCategories || []).some(c => !(d.approvedCategories || []).includes(c))
          ? '<div class="muted" style="font-size:12px;margin-top:4px">Some requested categories are not approved — the provider can only publish in the approved set.</div>'
          : ''}
      </div>
    </div>` : '';

  const docLabels = { cnicFront: 'CNIC Front', cnicBack: 'CNIC Back', servicePhoto: 'Service Photo', businessLicense: 'Business License', ownershipDocument: 'Ownership Document', propertyPhoto: 'Property Photo', hostPhoto: 'Host Photo', registrationCertificate: 'Registration Certificate', cnicPhoto: 'CNIC Photo', businessDocument: 'Business Document', vehiclePhoto: 'Vehicle Photo' };
  const docKeys = Object.keys(docLabels).filter(k => d.documents && d.documents[k]);
  const extraPhotos = Array.isArray(d.documents?.propertyPhotos)
    ? d.documents.propertyPhotos.filter(v => typeof v === 'string' && v.startsWith('data:image'))
    : [];
  const docsHtml = (docKeys.length || extraPhotos.length)
    ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
        ${extraPhotos.map((val, i) => `<div style="text-align:center">
          <img src="${val}" alt="Property photo ${i + 1}" data-docimg="propertyPhotos${i}" style="width:150px;height:100px;object-fit:cover;border-radius:10px;border:1.5px solid #f0dcc8;cursor:zoom-in">
          <div class="muted" style="font-size:11px;margin-top:4px">Property Photo ${extraPhotos.length > 1 ? i + 1 : ''}</div>
        </div>`).join('')}
        ${docKeys.map(k => {
          const val = d.documents[k];
          const isImage = typeof val === 'string' && val.startsWith('data:image');
          const isPdf = typeof val === 'string' && val.startsWith('data:application/pdf');
          return `<div style="text-align:center">
            ${isImage
              ? `<img src="${val}" alt="${docLabels[k]}" data-docimg="${k}" style="width:150px;height:100px;object-fit:cover;border-radius:10px;border:1.5px solid #f0dcc8;cursor:zoom-in">`
              : isPdf
                ? `<div data-docpdf="${k}" data-pdfsrc="${val}" style="width:150px;height:100px;border-radius:10px;border:1.5px solid #f0dcc8;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#f97316;font-size:11px;cursor:pointer;background:#fff7ed"><span style="font-size:24px;font-weight:700">PDF</span><span style="color:#b3a596">tap to open</span></div>`
                : `<div style="width:150px;height:100px;border-radius:10px;border:1.5px dashed #e6d5c3;display:flex;align-items:center;justify-content:center;color:#b3a596;font-size:11px;padding:8px">Submitted — masked without vendors.review.pii</div>`}
            <div class="muted" style="font-size:11px;margin-top:4px">${docLabels[k]}</div>
          </div>`;
        }).join('')}
      </div>`
    : '<div class="muted" style="font-size:12.5px;margin-top:10px">No documents submitted with this application.</div>';
  const kyc = `
    <div class="card section-card"><h4>Private / KYC <span class="muted" style="font-weight:400;font-size:11px">— masked without vendors.review.pii</span></h4>
      <div class="info-grid">
        ${infoItem(I.user, 'Legal Name', esc(priv.legalName || '—'))}
        ${infoItem(I.idcard, 'CNIC Number', esc(priv.cnicNumber || '—'))}
        ${infoItem(I.phone, 'Contact Phone', esc(priv.phone || '—'))}
        ${priv.email ? infoItem(I.mail, 'Email', esc(priv.email)) : ''}
        ${priv.businessRegNo ? infoItem(I.idcard, 'Business Reg. No', esc(priv.businessRegNo)) : ''}
      </div>
      <h4 style="margin-top:14px">Documents</h4>
      ${docsHtml}
    </div>`;

  const note = (rev.infoRequestNote || rev.rejectionReason || d.suspension?.suspensionReason) ? `
    <div class="card section-card"><h4>Application Note</h4>
      <div class="note-box">
        <div class="note-head"><div class="nh-left">${I.note} ${rev.rejectionReason ? 'Rejection Reason' : d.suspension?.suspensionReason ? 'Suspension Reason' : 'Info Requested'}</div><div class="nh-time">${rev.reviewedAt ? timeAgo(rev.reviewedAt) : ''}</div></div>
        <div class="note-text">${esc(rev.rejectionReason || d.suspension?.suspensionReason || rev.infoRequestNote)}</div>
      </div>
    </div>` : '';

  const extras = '';

  let actions = '';
  if (d.status === 'pending' || d.status === 'under_review' || d.status === 'info_requested') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline-danger" data-vaction="reject" data-vid="${esc(id)}">${I.x} Reject</button>
        <button class="btn btn-outline" data-vaction="request-info" data-vid="${esc(id)}">${I.info} Request Info</button>
        <button class="btn btn-primary" data-vaction="approve" data-vid="${esc(id)}">${I.check} Approve</button>
      </div>`;
  } else if (d.status === 'approved') {
    actions = `
      <div class="review-actions">
        ${d.kind === 'logistics' ? `<button class="btn btn-outline" data-vaction="force-offline" data-vid="${esc(id)}">${I.info} Force Offline</button>` : ''}
        ${d.kind === 'logistics' && d.availabilityRestriction?.active ? `<button class="btn btn-outline" data-vaction="unrestrict" data-vid="${esc(id)}">${I.check} Remove Restriction</button>` : ''}
        <button class="btn btn-outline" data-vedit="${esc(id)}">${I.note} Edit Details</button>
        <button class="btn btn-outline-danger" data-vaction="suspend" data-vid="${esc(id)}">${I.ban} Suspend Vendor</button>
      </div>`;
  } else if (d.status === 'suspended') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-primary" data-vaction="reactivate" data-vid="${esc(id)}">${I.check} Reactivate Vendor</button>
      </div>`;
  } else if (d.status === 'rejected') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline" data-vaction="reopen" data-vid="${esc(id)}">${I.refresh} Reopen Application</button>
      </div>`;
  }

  shell(
    `<div style="display:flex;align-items:center"><button class="back-btn" data-nav="vendors">${I.back}</button><div><h1>Vendor Review</h1><p>Review application, verify details and take action</p></div></div>`, '',
    'vendors',
    `<div class="review-grid">${profile}<div>${application}${categories}${kyc}${note}${extras}${actions}</div></div>`);
}

const VACTION_META = {
  approve: { title: 'Approve Vendor', verb: 'Approve', cls: 'btn-primary', text: 'Approve this application? The vendor will be able to list offerings on the marketplace.', needsText: false, endpoint: 'applications' },
  reject: { title: 'Reject Application', verb: 'Reject', cls: 'btn-danger', text: 'Rejecting lets the vendor resubmit after fixing issues.', needsText: 'Rejection reason (shown to vendor)', endpoint: 'applications' },
  'request-info': { title: 'Request More Info', verb: 'Send Request', cls: 'btn-primary', text: 'Tell the vendor what to fix or provide.', needsText: 'Note for the vendor (what to fix)', endpoint: 'applications' },
  reopen: { title: 'Reopen Application', verb: 'Reopen', cls: 'btn-primary', text: 'Move this application back to the pending queue.', needsText: false, endpoint: 'applications' },
  suspend: { title: 'Suspend Vendor', verb: 'Suspend', cls: 'btn-danger', text: 'The vendor is suspended immediately — requires a recent sign-in (step-up).', needsText: 'Suspension reason (required)', endpoint: 'vendors' },
  'force-offline': { title: 'Force Partner Offline', verb: 'Force Offline', cls: 'btn-danger', text: 'Take this partner offline immediately and restrict them — they cannot go online again until an operator removes the restriction.', needsText: 'Restriction reason (shown to partner)', endpoint: 'vendors' },
  unrestrict: { title: 'Remove Availability Restriction', verb: 'Remove Restriction', cls: 'btn-primary', text: 'Lift the force-offline restriction. The partner stays offline and must go online manually (balance rules still apply).', needsText: false, endpoint: 'vendors' },
  reactivate: { title: 'Reactivate Vendor', verb: 'Reactivate', cls: 'btn-primary', text: 'Restore the vendor to approved status.', needsText: false, endpoint: 'vendors' },
};

function vActionModal(id, action, errMsg) {
  const m = VACTION_META[action];
  const ver = CURRENT_VENDOR?.applicationVersion ?? 1;
  return `
    <div class="modal-head"><h3>${esc(m.title)}</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">${esc(m.text)}</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="vaction-form" data-vid="${esc(id)}" data-action="${esc(action)}" data-ver="${esc(ver)}">
      ${m.needsText ? `<div class="form-field" style="margin-bottom:14px"><label>${esc(m.needsText)} <span class="req">*</span></label><textarea id="vaction-text" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn ${esc(m.cls)}">${esc(m.verb)}</button>
      </div>
    </form>`;
}

function vEditModal(d, errMsg) {
  return `
    <div class="modal-head"><h3>Edit Vendor Details</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">Operational fields only — identity and KYC fields are not editable here.</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="vedit-form" data-vid="${esc(d.vendorId)}">
      <div class="form-field" style="margin-bottom:12px"><label>Display Name</label><input id="vedit-name" value="${esc(d.displayName === '—' ? '' : d.displayName)}" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></div>
      <div class="form-field" style="margin-bottom:12px"><label>Business Name</label><input id="vedit-biz" value="${esc(d.businessName || '')}" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></div>
      <div class="form-field" style="margin-bottom:12px"><label>City</label><input id="vedit-city" value="${esc(d.city === '—' ? '' : d.city)}" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></div>
      <div class="form-field" style="margin-bottom:14px"><label>Service Areas (comma-separated)</label><input id="vedit-areas" value="${esc((d.serviceAreas || []).join(', '))}" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></div>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-primary">Save Changes</button>
      </div>
    </form>`;
}

const RIDE_TABS = [['all', 'All Rides'], ['completed', 'Completed'], ['in_progress', 'In Progress'], ['cancelled', 'Cancelled']];
const RIDE_STATE_PILL = {
  completed: ['approved', 'Completed'],
  in_progress: ['pending', 'In Progress'],
  searching: ['info', 'Searching'],
  cancelled: ['rejected', 'Cancelled'],
};
function ridePill(bucket, state) {
  const m = RIDE_STATE_PILL[bucket] || ['pending', bucket];
  return pill(m[0], bucket === 'cancelled' && state !== 'CANCELLED' ? state.replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase()) : m[1]);
}
function fareText(amount, currency) {
  if (amount == null) return '—';
  return `${esc(currency || 'Rs')} ${fmtNum(amount)}`;
}
function serviceTypeLabel(t) {
  return { ride: 'Ride', intercity: 'Intercity', move: 'Cargo / Move', courier: 'Courier', buy_deliver: 'Buy & Deliver' }[t] || t || '—';
}

/* ---------- BOOKING RECORD EXPORT (PDF) ---------- */
const RIDE_SEL = new Set();
const LOG_SEL = new Set();
async function exportRidesPdf(ids) {
  const list = [...ids].filter(Boolean);
  if (!list.length) return;
  const qs = list.map(encodeURIComponent).join(',');
  const blob = await OraApi.apiFetchBlob(`/v1/admin/rides/export?ids=${qs}`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ora-bookings-${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function exportBar(sel, exportId) {
  return `<button class="btn btn-ghost" id="${exportId}" ${sel.size ? '' : 'disabled'} style="font-size:12px;padding:8px 14px;display:inline-flex;align-items:center;gap:6px">${I.download} Export selected${sel.size ? ` (${sel.size})` : ''}</button>`;
}
function rideCheckCell(id, sel, attr = 'data-ride-check') {
  return `<td style="width:30px" data-nodetail><input type="checkbox" ${attr}="${esc(id)}" ${sel.has(id) ? 'checked' : ''}></td>`;
}
function rideExportCell(id) {
  return `<td style="width:34px" data-nodetail><button class="icon-btn" data-ride-export="${esc(id)}" title="Download PDF record" style="border:none;background:none;cursor:pointer;color:#c2600e">${I.download}</button></td>`;
}

function vRides(data) {
  const s = data.stats;
  const stats = `
    <div class="stats">
      ${statCard(I.car, 'iw-orange', 'Total Rides', fmtNum(s.total))}
      ${statCard(I.check, 'iw-green', 'Completed', fmtNum(s.completed))}
      ${statCard(I.x, 'iw-red', 'Cancelled', fmtNum(s.cancelled))}
      ${statCard(I.clock, 'iw-clock', 'In Progress', fmtNum(s.inProgress))}
    </div>`;

  const tabs = `<div class="tabs" style="margin-bottom:0">${RIDE_TABS.map(([v, l]) => `<button class="tab ${data.tab === v ? 'active' : ''}" data-ride-tab="${v}">${l}</button>`).join('')}</div>`;
  const search = `
    <form class="search-row" id="ride-search">
      <div class="search-box">${I.search}<input id="ride-q" placeholder="Search by ride ID, passenger or driver ID..." value="${esc(data.q || '')}"></div>
    </form>`;

  const rows = data.items.map(r => `
    <tr data-rview="${esc(r.rideId)}" style="cursor:pointer">
      ${rideCheckCell(r.rideId, RIDE_SEL)}
      <td><b title="${esc(r.rideId)}">${esc(r.rideId.slice(0, 8))}…</b></td>
      <td><span class="cell-name" style="font-size:12.5px">${esc(r.passenger)}</span></td>
      <td>${r.driver ? `<span class="cell-name" style="font-size:12.5px">${esc(r.driver)}</span>` : '<span class="muted">—</span>'}</td>
      <td class="muted">${esc(serviceTypeLabel(r.serviceType))}${r.category ? ' · ' + esc(r.category) : ''}</td>
      <td class="muted" style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(r.pickupAddress || '')} → ${esc(r.destinationAddress || '')}">${esc(r.pickupAddress || '—')} → ${esc(r.destinationAddress || '—')}</td>
      <td><b>${fareText(r.fareAmount, r.fareCurrency)}</b></td>
      <td>${ridePill(r.bucket, r.state)}</td>
      ${rideExportCell(r.rideId)}
      <td style="color:#cbb8a5">${chev()}</td>
    </tr>`).join('');

  const table = `
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">${tabs}${exportBar(RIDE_SEL, 'rides-export-sel')}</div>
      ${search}
      <div class="card">
        ${data.items.length ? `<table>
          <thead><tr><th><input type="checkbox" id="rides-check-all" title="Select all"></th><th>Ride ID</th><th>User</th><th>Driver</th><th>Type</th><th>Route</th><th>Fare</th><th>Status</th><th></th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>` : emptyBlock('No rides found', 'Try a different filter or search.')}
      </div>
    </div>`;

  shell('<h1>Rides</h1><p>Monitor and manage all ride requests</p>', '', 'rides',
    heroPhoto('hero-rides.png') +
    stats +
    table);
}

function rideDetailPanel(d) {
  const person = (p, label, icon) => p
    ? `<div class="dp-line dp-pair"><span style="display:flex;align-items:center;gap:11px">${icon}<span class="lbl" style="width:auto">${label}</span></span><span class="pair-person"><b>${esc(p.name)}</b><span class="cell-id">${esc(p.uid.slice(0, 10))}…</span></span></div>`
    : `<div class="dp-line dp-pair"><span style="display:flex;align-items:center;gap:11px">${icon}<span class="lbl" style="width:auto">${label}</span></span><span class="muted">Unassigned</span></div>`;
  return `
    <button class="dp-close" data-modal-close>${I.x}</button>
    <div class="act-title" style="font-size:16px;margin-bottom:8px">Ride ${esc(d.rideId.slice(0, 8))}…</div>
    ${ridePill(d.bucket, d.state)}
    ${d.adminIntervention ? '<div class="cell-id" style="margin-top:6px">Admin intervention recorded</div>' : ''}
    <div style="height:14px"></div>
    <div class="dp-route">
      <div class="route-pt"><div class="rl">Pickup</div><div class="rv">${esc(d.pickup || '—')}</div></div>
      <div class="route-pt drop"><div class="rl">Dropoff</div><div class="rv">${esc(d.destination || '—')}</div></div>
    </div>
    <div class="dp-lines">
      ${person(d.passenger, 'User', I.user)}
      ${person(d.driver, 'Driver', I.car)}
      <div class="dp-line">${I.car}<span class="lbl">Type</span><span>${esc(serviceTypeLabel(d.serviceType))}${d.category ? ' · ' + esc(d.category) : ''}</span></div>
      <div class="dp-line">${I.tag}<span class="lbl">Fare</span><span><b>${fareText(d.fareAmount, d.fareCurrency)}</b>${d.paymentMethod ? ' · ' + esc(d.paymentMethod) : ''}</span></div>
      <div class="dp-line">${I.pin}<span class="lbl">Distance</span><span>${d.distanceKm != null ? esc(String(d.distanceKm.toFixed(1))) + ' km' : '—'}${d.estimatedDurationMin != null ? ' · ~' + esc(String(d.estimatedDurationMin)) + ' min' : ''}</span></div>
      ${d.cancelledBy ? `<div class="dp-line">${I.x}<span>Cancelled by: ${esc(d.cancelledBy)}${d.cancellationReason ? ' — ' + esc(d.cancellationReason) : ''}${d.cancellationFeeMinor != null ? ' · fee ' + fareText(d.cancellationFeeMinor / 100, d.fareCurrency) : ''}</span></div>` : ''}
      <div class="dp-line">${I.pin}<span class="lbl">City</span><span>${esc(d.city || '—')}</span></div>
      ${(d.offers || []).length ? `<div class="dp-line">${I.layers}<span class="lbl">Offers</span><span>${d.offers.length} (${esc([...new Set(d.offers.map(o => o.status))].join(', '))})</span></div>` : ''}
      ${(d.dispatchWaves || []).length ? `<div class="dp-line">${I.activity}<span class="lbl">Dispatch</span><span>${d.dispatchWaves.length} wave(s), ${d.dispatchWaves.reduce((s, w) => s + (w.driverCount || 0), 0)} drivers</span></div>` : ''}
      ${(d.disputes || []).length ? `<div class="dp-line">${I.ban}<span class="lbl">Disputes</span><span>${d.disputes.map(x => esc(x.status || '?')).join(', ')}</span></div>` : ''}
    </div>
    <div class="act-title" style="margin:14px 0 8px">Lifecycle</div>
    ${[
      ['Requested', d.createdAt],
      ['Driver assigned', d.assignedAt],
      ['Driver reached pickup', d.arrivedAt],
      ['Trip started', d.startedAt],
      ['Completed', d.completedAt],
      ['Cancelled', d.cancelledAt],
      ['Closed', d.closedAt],
    ].map(([label, at]) => `
      <div class="p-line" style="font-size:12px;${at ? '' : 'opacity:.45'}">${I.clock}<span><b style="font-weight:600">${label}</b> · ${at ? timeAgo(at) : '—'}</span></div>`).join('')}
    ${(d.events || []).length ? `
      <div class="act-title" style="margin:14px 0 8px">Event Log</div>
      ${d.events.map(e => `<div class="p-line" style="font-size:12px">${I.clock}<span>${esc(e.eventType || '?')} · ${e.occurredAt ? timeAgo(e.occurredAt) : '—'}</span></div>`).join('')}` : ''}
    <div class="dp-actions">
      <button class="btn btn-ghost" data-ride-export="${esc(d.rideId)}" style="font-size:12px">${I.download} Download PDF record</button>
    </div>`;
}

/* ---------- LOGISTICS ---------- */
/* Service types that make up "logistics": Ora Move (cargo) + courier/
   buy & deliver (parcel). All pricing/dispatch lives in the rides store. */
const LOGISTICS_SERVICE_TYPES = 'move,courier,buy_deliver';
const LOG_TABS = [
  ['all', 'All Bookings'],
  ['cargo', 'Cargo'],
  ['parcel', 'Parcel'],
  ['in_transit', 'In Transit'],
  ['delivered', 'Delivered'],
  ['cancelled', 'Cancelled'],
];
let LOG_TAB = 'all';
let LOG_QUERY = '';
let LOG_DATA = null;

function logTypeLabel(r) {
  return r.serviceType === 'move' ? 'Cargo' : 'Parcel';
}
function logCategoryLabel(cat) {
  if (!cat) return '';
  const known = (typeof LOGISTICS_TILES !== 'undefined' ? LOGISTICS_TILES : [])
    .concat(typeof RIDE_TILES !== 'undefined' ? RIDE_TILES : [])
    .find(t => t.id === cat);
  return known ? known.name : String(cat).replace(/_/g, ' ');
}
function logTabFilter(r, tab) {
  if (tab === 'cargo') return r.serviceType === 'move';
  if (tab === 'parcel') return r.serviceType === 'courier' || r.serviceType === 'buy_deliver';
  if (tab === 'in_transit') return r.bucket === 'in_progress' || r.bucket === 'searching';
  if (tab === 'delivered') return r.bucket === 'completed';
  if (tab === 'cancelled') return r.bucket === 'cancelled';
  return true;
}

function vLogistics(data) {
  LOG_DATA = data;
  const s = data.stats || {};
  const stats = `<div class="stats">
    ${statCard(I.package, 'iw-orange', 'Total Bookings', fmtNum(s.total ?? 0))}
    ${statCard(I.check, 'iw-green', 'Delivered', fmtNum(s.completed ?? 0))}
    ${statCard(I.clock, 'iw-clock', 'In Transit', fmtNum(s.inProgress ?? 0))}
    ${statCard(I.x, 'iw-red', 'Cancelled', fmtNum(s.cancelled ?? 0))}
  </div>`;

  const items = (data.items || []).filter(r => logTabFilter(r, data.tab));

  const rows = items.map(r => `
    <tr data-rview="${esc(r.rideId)}" style="cursor:pointer">
      ${rideCheckCell(r.rideId, LOG_SEL, 'data-log-check')}
      <td><b title="${esc(r.rideId)}">${esc(r.rideId.slice(0, 8))}…</b></td>
      <td><span class="type-cell">${r.serviceType === 'move' ? I.truck : I.box}${esc(logTypeLabel(r))}${r.category ? ` <span class="muted" style="font-size:11px">· ${esc(logCategoryLabel(r.category))}</span>` : ''}</span></td>
      <td><span class="cell-name" style="font-size:12.5px">${esc(r.passenger)}</span></td>
      <td>${r.driver ? `<span class="cell-name" style="font-size:12.5px">${esc(r.driver)}</span>` : '<span class="muted">—</span>'}</td>
      <td class="muted" style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(r.pickupAddress || '')} → ${esc(r.destinationAddress || '')}">${esc(r.pickupAddress || '—')} → ${esc(r.destinationAddress || '—')}</td>
      <td><b>${fareText(r.fareAmount, r.fareCurrency)}</b></td>
      <td>${ridePill(r.bucket, r.state)}</td>
      ${rideExportCell(r.rideId)}
      <td style="color:#cbb8a5">${chev()}</td>
    </tr>`).join('');

  const table = `<div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">
      <div class="tabs" style="margin-bottom:0">${LOG_TABS.map(([v, l]) => `<button class="tab ${data.tab === v ? 'active' : ''}" data-log-tab="${v}">${l}</button>`).join('')}</div>
      ${exportBar(LOG_SEL, 'log-export-sel')}
    </div>
    <form class="search-row" id="log-search">
      <div class="search-box">${I.search}<input id="log-q" placeholder="Search by booking ID, customer or courier ID..." value="${esc(data.q || '')}"></div>
    </form>
    <div class="card">
      ${items.length ? `<table>
        <thead><tr><th><input type="checkbox" id="log-check-all" title="Select all"></th><th>Booking ID</th><th>Type</th><th>User</th><th>Courier</th><th>Route</th><th>Fare</th><th>Status</th><th></th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>` : emptyBlock('No bookings found', 'Try a different filter or search.')}
    </div>
  </div>`;

  shell('<h1>Logistics</h1><p>Manage parcels, cargo and delivery bookings</p>', '', 'logistics',
    heroPhoto('hero-logistics.png') + stats + table);
}

async function loadLogistics(tab = LOG_TAB, q = LOG_QUERY) {
  LOG_TAB = tab;
  LOG_QUERY = q;
  LOG_SEL.clear();
  try {
    const params = new URLSearchParams();
    params.set('serviceType', LOGISTICS_SERVICE_TYPES);
    if (q) params.set('q', q);
    params.set('limit', '100');
    const res = await OraApi.apiFetch(`/v1/admin/rides?${params}`);
    vLogistics({ ...res.data, tab, q });
  } catch (err) {
    vError('logistics', err?.message);
  }
}

/* ---------- RENTAL ---------- */
const RENTAL_TABS = [['all', 'All'], ['pending_edit', 'Pending Edits'], ['active', 'Live'], ['paused', 'Paused'], ['draft', 'Draft'], ['rejected', 'Rejected'], ['suspended', 'Suspended']];
const RENTAL_PILL = {
  pending_review: ['pending', 'Pending Review'],
  active: ['approved', 'Live'],
  paused: ['info', 'Paused'],
  draft: ['pending', 'Draft'],
  rejected: ['rejected', 'Rejected'],
  suspended: ['rejected', 'Suspended'],
};
function rentalPill(s) { const m = RENTAL_PILL[s] || ['pending', s]; return pill(m[0], m[1]); }
function rentalPrice(l) {
  return `${esc(l.currency || 'Rs')} ${fmtNum(Math.round((l.priceMinor || 0) / 100))} / ${esc(l.priceUnit || '—')}`;
}

function vRentalListings(data) {
  const st = data.stats || {};
  const total = Object.values(st).reduce((a, b) => a + b, 0);
  const stats = `
    <div class="stats">
      ${statCard(I.building, 'iw-orange', 'Total Listings', fmtNum(total))}
      ${statCard(I.clock, 'iw-clock', 'Pending Review', fmtNum(st.pending_review))}
      ${statCard(I.check, 'iw-green', 'Live', fmtNum(st.active))}
      ${statCard(I.ban, 'iw-red', 'Suspended', fmtNum(st.suspended))}
    </div>`;

  const tabs = `<div class="tabs">${RENTAL_TABS.map(([v, l]) => `<button class="tab ${data.filter === v ? 'active' : ''}" data-rental-filter="${v}">${l}</button>`).join('')}</div>`;

  const search = `
    <form class="search-row" id="rental-search">
      <div class="search-box">${I.search}<input id="rental-q" placeholder="Search by title or listing ID..." value="${esc(data.q || '')}"></div>
    </form>`;

  const rows = data.items.map(l => `
    <tr data-rlisting="${esc(l.listingId)}" style="cursor:pointer">
      <td><div><div class="cell-name">${esc(l.title)}${l.pendingEdit ? ' <span class="pill pending" style="font-size:10.5px">edit pending</span>' : ''}</div><div class="cell-id">${esc(l.listingId.slice(0, 16))}…</div></div></td>
      <td class="muted">${esc(l.vendorDisplayName || (l.vendorId || '').slice(0, 14) + '…')}</td>
      <td class="muted">${esc(l.propertyType || '—')}</td>
      <td class="muted">${esc([l.area, l.city].filter(Boolean).join(', ') || '—')}</td>
      <td><b>${rentalPrice(l)}</b></td>
      <td>${rentalPill(l.status)}</td>
      <td><button class="btn btn-review" data-rlisting="${esc(l.listingId)}">Review ${I.chevR.replace('<svg', '<svg style="width:12px;height:12px"')}</button></td>
    </tr>`).join('');

  const table = `
    <div class="card">
      ${data.items.length === 0
        ? emptyBlock(data.filter === 'pending_review' ? 'No listings awaiting review' : 'No listings found', data.filter === 'pending_review' ? 'Approved vendors publish directly — listings no longer require per-listing review.' : 'Try a different filter or search.')
        : `<table>
        <thead><tr><th>Listing</th><th>Vendor</th><th>Type</th><th>Location</th><th>Price</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`}
    </div>`;

  shell('<h1>Rental</h1><p>Monitor live rental listings — approved vendors publish directly; admins moderate by suspension</p>', '', 'rental',
    heroPhoto('hero-rental.png') +
    stats + tabs + search + table);
}

function vRentalListingDetail(id, d) {
  const loc = [d.area, d.city].filter(Boolean).join(', ');
  const profile = `
    <div class="card profile-card">
      <div class="big-avatar" style="background:linear-gradient(135deg,#fb8c3c,#f97316);color:#fff;display:grid;place-items:center">${I.home2.replace('<svg', '<svg style="width:34px;height:34px"')}</div>
      <h3>${esc(d.title)}</h3>
      <div class="pid">ID: ${esc(id.slice(0, 20))}${id.length > 20 ? '…' : ''}</div>
      ${rentalPill(d.status)}
      <div class="profile-lines">
        <div class="p-line">${I.coins}<span>${esc(rentalPrice(d))}</span></div>
        <div class="p-line">${I.pin}<span>${esc(loc || '—')}</span></div>
        <div class="p-line">${I.layers}<span>${esc(d.categoryId || '—')} · ${esc(d.propertyType || '—')}</span></div>
        <div class="p-line">${I.cal}<span>Submitted: ${d.submittedAt ? timeAgo(d.submittedAt) : '—'}</span></div>
        <div class="p-line">${I.note}<span>Version: ${esc(d.version)}</span></div>
        ${d.vendorId ? `<div class="p-line" style="cursor:pointer" data-nav="vendors/${esc(d.vendorId)}">${I.user}<span style="color:#f97316">Vendor: ${esc(d.vendorDisplayName || d.vendorId)} →</span></div>` : ''}
      </div>
      <div class="profile-metrics">
        <div class="pm">${I.star}<div class="pmv">${d.ratingAvg ? d.ratingAvg.toFixed(1) : '—'}</div><div class="pml">Rating</div></div>
        <div class="pm">${I.note}<div class="pmv">${fmtNum(d.ratingCount ?? 0)}</div><div class="pml">Reviews</div></div>
        <div class="pm">${I.users}<div class="pmv">${d.maxGuests ?? '—'}</div><div class="pml">Guests</div></div>
      </div>
    </div>`;

  const infoItem = (icon, label, value) => `
    <div class="info-item"><div class="ii-ic">${icon}</div><div><div class="ii-label">${label}</div><div class="ii-value">${value}</div></div></div>`;

  const details = `
    <div class="card section-card"><h4>Listing</h4>
      <div class="info-grid">
        ${infoItem(I.layers, 'Category', esc(d.categoryId || '—'))}
        ${infoItem(I.home2, 'Property Type', esc(d.propertyType || '—'))}
        ${infoItem(I.pin, 'Area', esc(d.area || '—'))}
        ${infoItem(I.pin, 'City', esc(d.city || '—'))}
        ${infoItem(I.pin, 'Address', esc(d.address || '—'))}
        ${infoItem(I.users, 'Max Guests', d.maxGuests ?? '—')}
        ${infoItem(I.building, 'Bedrooms', d.bedrooms ?? '—')}
        ${infoItem(I.cal, 'Created', d.createdAt ? timeAgo(d.createdAt) : '—')}
      </div>
      <div style="padding:6px 4px 0;font-size:13.5px;color:#5c4a38;line-height:1.55">${esc(d.description || '—')}</div>
      ${(d.amenities || []).length ? `<div style="padding:10px 4px 0"><div class="ii-label" style="margin-bottom:6px">Amenities</div>${d.amenities.map(a => `<span class="pill info" style="margin:0 6px 6px 0">${esc(a)}</span>`).join('')}</div>` : ''}
      ${(d.rules || []).length ? `<div style="padding:10px 4px 0"><div class="ii-label" style="margin-bottom:6px">House Rules</div>${d.rules.map(r => `<div class="p-line">${I.note}<span>${esc(r)}</span></div>`).join('')}</div>` : ''}
    </div>`;

  // Re-approval diff: when a vendor edits a previously approved listing,
  // the backend snapshots the pre-edit content — show before → after so the
  // reviewer can verify exactly what changed.
  const DIFF_FIELDS = [
    ['title', 'Title'], ['propertyType', 'Property Type'],
    ['priceMinor', 'Price'], ['priceUnit', 'Price Unit'],
    ['city', 'City'], ['area', 'Area'], ['address', 'Address'],
    ['maxGuests', 'Max Guests'], ['bedrooms', 'Bedrooms'],
    ['amenities', 'Amenities'], ['rules', 'House Rules'],
    ['description', 'Description'],
  ];
  const diffVal = (k, v) => {
    if (v == null || v === '') return '—';
    if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
    if (k === 'priceMinor') return 'Rs ' + fmtNum(Math.round(v / 100));
    return String(v);
  };
  // Moderated-edit diff (current model): the proposed content waits in
  // pendingEdit while customers keep seeing the live version — the reviewer
  // compares exactly these two columns.
  let editDiff = '';
  if (d.pendingEdit && typeof d.pendingEdit === 'object') {
    const pe = d.pendingEdit;
    const rows = DIFF_FIELDS.map(([k, label]) => {
      const before = diffVal(k, d[k]);
      const after = diffVal(k, pe[k]);
      const changed = before !== after;
      return `<tr${changed ? ' style="background:#fff7ed"' : ''}>
        <td style="font-weight:600">${esc(label)}</td>
        <td style="${changed ? 'color:#b91c1c;text-decoration:line-through' : ''}">${esc(before)}</td>
        <td style="${changed ? 'color:#15803d;font-weight:700' : ''}">${esc(after)}</td>
      </tr>`;
    }).join('');
    editDiff = `
    <div class="card section-card"><h4>Pending Edit — Live Version → Proposed</h4>
      <div class="muted" style="font-size:12.5px;padding:0 4px 8px">Customers still see the live version. Approving replaces it with the proposal; rejecting discards it. Submitted ${d.pendingEditAt ? timeAgo(d.pendingEditAt) : '—'}.</div>
      <table class="data-table"><thead><tr><th>Field</th><th>Live now</th><th>Proposed</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
  }
  const snap = d.preEditSnapshot;
  if (!editDiff && snap && typeof snap === 'object') {
    const rows = DIFF_FIELDS.map(([k, label]) => {
      const before = diffVal(k, snap[k]);
      const after = diffVal(k, d[k]);
      const changed = before !== after;
      return `<tr${changed ? ' style="background:#fff7ed"' : ''}>
        <td style="font-weight:600">${esc(label)}</td>
        <td style="${changed ? 'color:#b91c1c;text-decoration:line-through' : ''}">${esc(before)}</td>
        <td style="${changed ? 'color:#15803d;font-weight:700' : ''}">${esc(after)}</td>
      </tr>`;
    }).join('');
    const anyChange = DIFF_FIELDS.some(([k]) => diffVal(k, snap[k]) !== diffVal(k, d[k]));
    editDiff = `
    <div class="card section-card"><h4>Edited Since Approval — Before → After</h4>
      ${anyChange ? `<div class="muted" style="font-size:12.5px;padding:0 4px 8px">This listing was live before — the vendor edited it, so it needs re-approval. Struck-through red is the previously approved content; green is the new submission.</div>` : `<div class="muted" style="font-size:12.5px;padding:0 4px 8px">Resubmitted after edit — no content differences detected.</div>`}
      <table class="data-table"><thead><tr><th>Field</th><th>Before</th><th>Now</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
  }

  const note = (d.rejectionReason || d.suspensionReason || d.editRejectionReason) ? `
    <div class="card section-card"><h4>Moderation Note</h4>
      <div class="note-box">
        <div class="note-head"><div class="nh-left">${I.note} ${d.suspensionReason ? 'Suspension Reason' : 'Rejection Reason'}</div><div class="nh-time">${d.updatedAt ? timeAgo(d.updatedAt) : ''}</div></div>
        <div class="note-text">${esc(d.suspensionReason || d.editRejectionReason || d.rejectionReason)}</div>
      </div>
    </div>` : '';

  let actions = '';
  if (d.pendingEdit) {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline-danger" data-rlaction="reject" data-lid="${esc(id)}">${I.x} Reject Edit</button>
        <button class="btn btn-primary" data-rlaction="approve" data-lid="${esc(id)}">${I.check} Approve Edit</button>
      </div>
      ${d.status === 'active' || d.status === 'paused' ? `<div class="review-actions" style="margin-top:8px"><button class="btn btn-outline-danger" data-rlaction="suspend" data-lid="${esc(id)}">${I.ban} Suspend Listing</button></div>` : ''}`;
  } else if (d.status === 'pending_review') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline-danger" data-rlaction="reject" data-lid="${esc(id)}">${I.x} Reject</button>
        <button class="btn btn-primary" data-rlaction="approve" data-lid="${esc(id)}">${I.check} Approve</button>
      </div>`;
  } else if (d.status === 'active' || d.status === 'paused') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline-danger" data-rlaction="suspend" data-lid="${esc(id)}">${I.ban} Suspend Listing</button>
      </div>`;
  } else if (d.status === 'suspended') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-primary" data-rlaction="reactivate" data-lid="${esc(id)}">${I.check} Reactivate Listing</button>
      </div>`;
  } else {
    actions = `<div class="muted" style="padding:10px 4px;font-size:13px">${d.status === 'draft' ? 'Vendor hasn’t published this listing yet — it goes live directly on publish (no admin approval needed).' : 'No moderation actions available for this status.'}</div>`;
  }

  shell(
    `<div style="display:flex;align-items:center"><button class="back-btn" data-nav="rental">${I.back}</button><div><h1>Listing Review</h1><p>Inspect the listing and take moderation action</p></div></div>`, '',
    'rental',
    `<div class="review-grid">${profile}<div>${editDiff}${details}${note}${actions}</div></div>`);
}

const RLACTION_META = {
  approve: { title: 'Approve', verb: 'Approve', cls: 'btn-primary', text: 'For a pending edit the proposed content replaces the live version customers see; for a listing in review it goes live immediately.', needsText: false },
  reject: { title: 'Reject', verb: 'Reject', cls: 'btn-danger', text: 'For a pending edit the proposal is discarded and customers keep the current live version — your reason is shown to the vendor.', needsText: 'Rejection reason (shown to vendor)' },
  suspend: { title: 'Suspend Listing', verb: 'Suspend', cls: 'btn-danger', text: 'The listing is pulled from public browse immediately.', needsText: 'Suspension reason (required)' },
  reactivate: { title: 'Reactivate Listing', verb: 'Reactivate', cls: 'btn-primary', text: 'Restore the listing to its pre-suspension status.', needsText: false },
};

/* ---------- RENTAL BOOKINGS (read-only, STEP 6) ---------- */
const RBOOKING_TABS = [['all', 'All'], ['requested', 'Requested'], ['accepted', 'Accepted'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['cancelled', 'Cancelled'], ['declined', 'Declined']];
const RBOOKING_PILL = {
  requested: ['pending', 'Requested'],
  accepted: ['info', 'Accepted'],
  confirmed: ['approved', 'Confirmed'],
  completed: ['pending', 'Completed'],
  cancelled: ['rejected', 'Cancelled'],
  declined: ['rejected', 'Declined'],
};
function rbookingPill(s) { const m = RBOOKING_PILL[s] || ['pending', s]; return pill(m[0], m[1]); }
function rbookingTotal(b) {
  const ps = b.priceSnapshot || {};
  return `${ps.currency || 'Rs'} ${fmtNum(Math.round((ps.totalMinor || 0) / 100))}`;
}
function rbookingRate(b) {
  const ps = b.priceSnapshot || {};
  return `${ps.currency || 'Rs'} ${fmtNum(Math.round((ps.priceMinor || 0) / 100))} / ${ps.priceUnit || '—'} × ${ps.units ?? '—'}`;
}

function vRentalBookings(data) {
  const st = data.stats || {};
  const total = Object.values(st).reduce((a, b) => a + b, 0);
  const stats = `
    <div class="stats">
      ${statCard(I.building, 'iw-orange', 'Total Bookings', fmtNum(total))}
      ${statCard(I.clock, 'iw-clock', 'Requested', fmtNum(st.requested))}
      ${statCard(I.check, 'iw-green', 'Confirmed', fmtNum(st.confirmed))}
      ${statCard(I.ban, 'iw-red', 'Cancelled', fmtNum(st.cancelled))}
    </div>`;

  const tabs = `<div class="tabs">${RBOOKING_TABS.map(([v, l]) => `<button class="tab ${data.filter === v ? 'active' : ''}" data-rb-filter="${v}">${l}</button>`).join('')}</div>`;

  const search = `
    <form class="search-row" id="rbooking-search">
      <div class="search-box">${I.search}<input id="rbooking-q" placeholder="Search by listing title or booking ID..." value="${esc(data.q || '')}"></div>
      <button class="filter-btn" type="button" data-nav="rental">Listings →</button>
    </form>`;

  const rows = data.items.map(b => `
    <tr data-rbooking="${esc(b.bookingId)}" style="cursor:pointer">
      <td><div><div class="cell-name">${esc(b.listingTitle || '—')}</div><div class="cell-id">${esc(b.bookingId.slice(0, 18))}…</div></div></td>
      <td class="muted">${esc(b.guestName || '—')}</td>
      <td class="muted">${esc((b.vendorId || '').slice(0, 16))}${(b.vendorId || '').length > 16 ? '…' : ''}</td>
      <td class="muted">${esc(b.checkIn)} → ${esc(b.checkOut)}<div class="cell-id">${esc(b.nights)}n · ${esc(b.guests)}g</div></td>
      <td><b>${rbookingTotal(b)}</b><div class="cell-id">${esc((b.priceSnapshot || {}).priceUnit || '')}</div></td>
      <td>${rbookingPill(b.status)}</td>
      <td><button class="btn btn-review" data-rbooking="${esc(b.bookingId)}">View ${I.chevR.replace('<svg', '<svg style="width:12px;height:12px"')}</button></td>
    </tr>`).join('');

  const table = `
    <div class="card">
      ${data.items.length === 0
        ? emptyBlock('No bookings found', 'Rental booking requests appear here in real time — read-only.')
        : `<table>
        <thead><tr><th>Booking</th><th>Guest</th><th>Vendor</th><th>Stay</th><th>Total</th><th>Status</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`}
      ${data.nextCursor ? `<div style="padding:12px"><button class="btn" data-rb-cursor="${esc(data.nextCursor)}">Next page →</button></div>` : ''}
    </div>`;

  shell('<h1>Rental Bookings</h1><p>Read-only observability — customer requests, vendor actions and stay history</p>', '', 'rental',
    stats + tabs + search + table);
}

function vRentalBookingDetail(id, d) {
  const ps = d.priceSnapshot || {};
  const profile = `
    <div class="card profile-card">
      <div class="big-avatar" style="background:linear-gradient(135deg,#fb8c3c,#f97316);color:#fff;display:grid;place-items:center">${I.cal.replace('<svg', '<svg style="width:34px;height:34px"')}</div>
      <h3>${esc(d.listingTitle || 'Booking')}</h3>
      <div class="pid">ID: ${esc(id.slice(0, 24))}${id.length > 24 ? '…' : ''}</div>
      ${rbookingPill(d.status)}
      <div class="profile-lines">
        <div class="p-line">${I.cal}<span>${esc(d.checkIn)} → ${esc(d.checkOut)} · ${d.nights} nights</span></div>
        <div class="p-line">${I.users}<span>${esc(d.guests)} guest${d.guests === 1 ? '' : 's'}</span></div>
        <div class="p-line">${I.coins}<span>${esc(rbookingTotal(d))} (${esc(rbookingRate(d))})</span></div>
        <div class="p-line">${I.pin}<span>${esc(d.city || '—')} · ${esc(d.propertyType || '—')}</span></div>
        <div class="p-line">${I.clock}<span>Expires: ${d.expiresAt ? timeAgo(d.expiresAt) : '—'}</span></div>
        <div class="p-line">${I.note}<span>Version: ${esc(d.version)}</span></div>
      </div>
    </div>`;

  const infoItem = (icon, label, value) => `
    <div class="info-item"><div class="ii-ic">${icon}</div><div><div class="ii-label">${label}</div><div class="ii-value">${value}</div></div></div>`;

  const parties = `
    <div class="card section-card"><h4>Parties</h4>
      <div class="info-grid">
        ${infoItem(I.user, 'Guest', `${esc(d.guestName || '—')}<div class="cell-id">${esc(d.guestUid || '—')}</div>`)}
        ${infoItem(I.building, 'Vendor', `${esc((d.vendorId || '—'))}`)}
        ${infoItem(I.home2, 'Listing', `<span style="color:#f97316;cursor:pointer" data-nav="rental/${esc(d.listingId)}">${esc(d.listingTitle || d.listingId)} →</span>`)}
        ${d.guestNote ? infoItem(I.note, 'Guest note', esc(d.guestNote)) : ''}
      </div>
    </div>`;

  const timeline = `
    <div class="card section-card"><h4>Timeline</h4>
      ${(d.statusHistory || []).map(e => `
        <div class="p-line">${I.clock}<span><b>${esc(e.status)}</b>${e.note ? ` — ${esc(e.note)}` : ''} · ${e.at ? timeAgo(e.at) : '—'}</span></div>`).join('') || '<div class="muted">No history.</div>'}
    </div>`;

  const ro = `<div class="muted" style="padding:10px 4px;font-size:13px">Read-only — booking lifecycle is owned by the guest and the listing vendor. Opening this record is audited.</div>`;

  shell(
    `<div style="display:flex;align-items:center"><button class="back-btn" data-nav="rental-bookings">${I.back}</button><div><h1>Booking Detail</h1><p>Customer ↔ vendor stay record (read-only)</p></div></div>`, '',
    'rental',
    `<div class="review-grid">${profile}<div>${parties}${timeline}${ro}</div></div>`);
}

function rlActionModal(id, action, errMsg) {
  const m = RLACTION_META[action];
  const ver = CURRENT_RENTAL?.version ?? 1;
  return `
    <div class="modal-head"><h3>${esc(m.title)}</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">${esc(m.text)}</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="rlaction-form" data-lid="${esc(id)}" data-action="${esc(action)}" data-ver="${ver}">
      ${m.needsText ? `<div class="form-field" style="margin-bottom:14px"><label>${esc(m.needsText)} <span class="req">*</span></label><textarea id="rlaction-text" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn ${esc(m.cls)}">${esc(m.verb)}</button>
      </div>
    </form>`;
}

/* ---------- SERVICES ---------- */
const SERVICE_TABS = [['all', 'All'], ['pending_edit', 'Pending Edits'], ['active', 'Live'], ['paused', 'Paused'], ['draft', 'Draft'], ['rejected', 'Rejected'], ['suspended', 'Suspended']];
const SERVICE_PILL = {
  pending_review: ['pending', 'Pending Review'],
  active: ['approved', 'Live'],
  paused: ['info', 'Paused'],
  draft: ['pending', 'Draft'],
  rejected: ['rejected', 'Rejected'],
  suspended: ['rejected', 'Suspended'],
};
function servicePill(s) { const m = SERVICE_PILL[s] || ['pending', s]; return pill(m[0], m[1]); }
function servicePrice(l) {
  return `${esc(l.currency || 'Rs')} ${fmtNum(Math.round((l.priceMinor || 0) / 100))} / ${esc(l.priceUnit || '—')}`;
}

function vServices(data, catRequests, pendingProviders) {
  DETAIL = null;
  const st = data.stats || {};
  const total = Object.values(st).reduce((a, b) => a + b, 0);
  const pendingEdits = data.items.filter(l => l.pendingEdit).length;

  // Service-provider registrations surface here too (they natively live on
  // the Vendors page) — operators moderating services should not miss them.
  const regs = (pendingProviders || []);
  const regBanner = regs.length === 0 ? '' : `
    <div class="card" data-nav="vendors/pending" style="border-left:4px solid #f59e0b;margin-bottom:16px;cursor:pointer;padding:14px 18px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
        <div style="font-size:13.5px"><b>${regs.length} provider registration${regs.length === 1 ? '' : 's'} awaiting review</b> <span class="muted">— newest: ${esc(regs[0].displayName || regs[0].businessName || '')}, ${regs[0].submittedAt ? timeAgo(regs[0].submittedAt) : ''}</span></div>
        <span style="color:#f97316;font-size:13px;font-weight:600;white-space:nowrap">Review on Vendors page →</span>
      </div>
    </div>`;

  const stats = `
    <div class="stats">
      ${statCard(I.building, 'iw-orange', 'Total Listings', fmtNum(total))}
      ${statCard(I.clock, 'iw-clock', 'Pending Edits', fmtNum(pendingEdits))}
      ${statCard(I.check, 'iw-green', 'Live', fmtNum(st.active))}
      ${statCard(I.ban, 'iw-red', 'Suspended', fmtNum(st.suspended))}
    </div>`;

  const tabs = `<div class="tabs">${SERVICE_TABS.map(([v, l]) => `<button class="tab ${data.filter === v ? 'active' : ''}" data-service-filter="${v}">${l}</button>`).join('')}</div>`;

  const search = `
    <form class="search-row" id="service-search">
      <div class="search-box">${I.search}<input id="service-q" placeholder="Search by title or listing ID..." value="${esc(data.q || '')}"></div>
    </form>`;

  const rows = data.items.map(l => `
    <tr data-slisting="${esc(l.listingId)}" style="cursor:pointer">
      <td><div><div class="cell-name">${esc(l.title)}${l.pendingEdit ? ' <span class="pill pending" style="font-size:10.5px">edit pending</span>' : ''}</div><div class="cell-id">${esc(l.listingId.slice(0, 16))}…</div></div></td>
      <td class="muted">${esc(l.vendorDisplayName || (l.vendorId || '').slice(0, 14) + '…')}</td>
      <td class="muted">${esc(svcCatLabel(l.categoryId))}${l.subcategoryId ? ' · ' + esc(svcSubcatLabel(l.categoryId, l.subcategoryId)) : ''}</td>
      <td class="muted">${esc([l.area, l.city].filter(Boolean).join(', ') || '—')}</td>
      <td><b>${servicePrice(l)}</b></td>
      <td>${servicePill(l.status)}</td>
      <td><button class="btn btn-review" data-slisting="${esc(l.listingId)}">Review ${I.chevR.replace('<svg', '<svg style="width:12px;height:12px"')}</button></td>
    </tr>`).join('');

  const table = `
    <div class="card">
      ${data.items.length === 0
        ? emptyBlock(data.filter === 'pending_edit' ? 'No edits awaiting review' : 'No listings found', data.filter === 'pending_edit' ? 'Edits to live services listings appear here for approval.' : 'Try a different filter or search.')
        : `<table>
        <thead><tr><th>Listing</th><th>Provider</th><th>Category</th><th>Location</th><th>Price</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`}
    </div>`;

  // Category access requests — providers asking to expand into new categories.
  const catRows = (catRequests || []).map(r => `
    <tr>
      <td><div class="cell-name" style="cursor:pointer" data-nav="vendors/${esc(r.vendorId)}">${esc(r.vendorDisplayName || r.vendorBusinessName || 'Unknown provider')}</div><div class="cell-id">${esc(r.vendorId.slice(0, 16))}…</div></td>
      <td>${r.categoryIds.map(c => `<span class="pill info" style="margin:0 4px 4px 0">${esc(svcCatLabel(c))}</span>`).join('')}</td>
      <td>${pill(r.status === 'approved' ? 'approved' : r.status === 'rejected' ? 'rejected' : 'pending', r.status)}</td>
      <td class="muted">${r.createdAt ? timeAgo(r.createdAt) : '—'}</td>
      <td>${r.status === 'pending'
        ? `<div style="display:flex;gap:6px">
            <button class="btn btn-primary" style="padding:7px 12px;font-size:12px" data-catreq-approve="${esc(r.requestId)}" data-ver="${r.version}">${I.check} Approve</button>
            <button class="btn btn-outline-danger" style="padding:7px 12px;font-size:12px" data-catreq-reject="${esc(r.requestId)}" data-ver="${r.version}">${I.x} Reject</button>
          </div>`
        : `<span class="muted" style="font-size:12px">${esc(r.rejectionReason || '—')}</span>`}</td>
    </tr>`).join('');
  const catCard = `
    <div class="card" style="margin-top:18px">
      <div class="card-head"><h3>Category Access Requests</h3><span class="muted" style="font-size:12px">${(catRequests || []).filter(r => r.status === 'pending').length} pending</span></div>
      ${(catRequests || []).length === 0
        ? '<div class="muted" style="padding:18px 4px;font-size:13px">No category access requests.</div>'
        : `<table><thead><tr><th>Provider</th><th>Categories</th><th>Status</th><th>Filed</th><th>Action</th></tr></thead><tbody>${catRows}</tbody></table>`}
    </div>`;

  shell('<h1>Services</h1><p>Moderate service listings, pending edits and provider category access</p>', '', 'services',
    heroPhoto('hero-services.png') +
    regBanner + stats + tabs + search + table + catCard);
}

function vServiceListingDetail(id, d, auditItems) {
  const loc = [d.area, d.city].filter(Boolean).join(', ');
  // Photo evidence — services listings carry images[] exactly like rental;
  // the reviewer inspects what customers will see.
  const imgs = Array.isArray(d.images) ? d.images.filter(x => typeof x === 'string' && x.length) : [];
  const gallery = imgs.length ? `
    <div class="card section-card"><h4>Photos <span class="muted" style="font-weight:400;font-size:11px">${imgs.length} image${imgs.length === 1 ? '' : 's'}</span></h4>
      <div style="display:flex;gap:10px;flex-wrap:wrap;padding:4px">
        ${imgs.map(src => `<a href="${esc(src)}" target="_blank" rel="noopener" style="display:block;width:150px;height:110px;border-radius:10px;overflow:hidden;border:1.5px solid #f0dcc8;background:#faf3ea"><img src="${esc(src)}" alt="listing photo" style="width:100%;height:100%;object-fit:cover" loading="lazy"></a>`).join('')}
      </div>
    </div>` : '';
  const profile = `
    <div class="card profile-card">
      <div class="big-avatar" style="background:linear-gradient(135deg,#fb8c3c,#f97316);color:#fff;display:grid;place-items:center">${I.wrench.replace('<svg', '<svg style="width:34px;height:34px"')}</div>
      <h3>${esc(d.title)}</h3>
      <div class="pid">ID: ${esc(id.slice(0, 20))}${id.length > 20 ? '…' : ''}</div>
      ${servicePill(d.status)}${d.pendingEdit ? ' <span class="pill pending">edit pending review</span>' : ''}
      <div class="profile-lines">
        <div class="p-line">${I.coins}<span>${esc(servicePrice(d))}</span></div>
        <div class="p-line">${I.pin}<span>${esc(loc || '—')}</span></div>
        <div class="p-line">${I.layers}<span>${esc(svcCatLabel(d.categoryId))}${d.subcategoryId ? ' · ' + esc(svcSubcatLabel(d.categoryId, d.subcategoryId)) : ''}</span></div>
        <div class="p-line">${I.cal}<span>Published: ${d.submittedAt ? timeAgo(d.submittedAt) : '—'}</span></div>
        <div class="p-line">${I.note}<span>Version: ${esc(d.version)}</span></div>
        ${d.vendorId ? `<div class="p-line" style="cursor:pointer" data-nav="vendors/${esc(d.vendorId)}">${I.user}<span style="color:#f97316">Provider: ${esc(d.vendorDisplayName || d.vendorId)} →</span></div>` : ''}
      </div>
      <div class="profile-metrics">
        <div class="pm">${I.star}<div class="pmv">${d.ratingAvg ? d.ratingAvg.toFixed(1) : '—'}</div><div class="pml">Rating</div></div>
        <div class="pm">${I.note}<div class="pmv">${fmtNum(d.ratingCount ?? 0)}</div><div class="pml">Reviews</div></div>
      </div>
    </div>`;

  const infoItem = (icon, label, value) => `
    <div class="info-item"><div class="ii-ic">${icon}</div><div><div class="ii-label">${label}</div><div class="ii-value">${value}</div></div></div>`;

  const details = `
    <div class="card section-card"><h4>Listing</h4>
      <div class="info-grid">
        ${infoItem(I.layers, 'Category', esc(d.categoryId || '—'))}
        ${infoItem(I.wrench, 'Subcategory', esc(d.subcategoryId || '—'))}
        ${infoItem(I.pin, 'Area', esc(d.area || '—'))}
        ${infoItem(I.pin, 'City', esc(d.city || '—'))}
        ${infoItem(I.pin, 'Address', esc(d.address || '—'))}
        ${infoItem(I.clock, 'Timing', esc(d.timing || '—'))}
        ${infoItem(I.cal, 'Created', d.createdAt ? timeAgo(d.createdAt) : '—')}
      </div>
      <div style="padding:6px 4px 0;font-size:13.5px;color:#5c4a38;line-height:1.55">${esc(d.description || '—')}</div>
      ${(d.features || []).length ? `<div style="padding:10px 4px 0"><div class="ii-label" style="margin-bottom:6px">Features</div>${d.features.map(a => `<span class="pill info" style="margin:0 6px 6px 0">${esc(a)}</span>`).join('')}</div>` : ''}
    </div>`;

  // Moderated-edit diff: the proposed content in pendingEdit vs the live
  // public version — the reviewer approves or discards exactly this delta.
  const DIFF_FIELDS = [
    ['title', 'Title'], ['subcategoryId', 'Subcategory'],
    ['priceMinor', 'Price'], ['priceUnit', 'Price Unit'],
    ['city', 'City'], ['area', 'Area'], ['address', 'Address'],
    ['timing', 'Timing'], ['features', 'Features'],
    ['description', 'Description'],
  ];
  const diffVal = (k, v) => {
    if (v == null || v === '') return '—';
    if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
    if (k === 'priceMinor') return 'Rs ' + fmtNum(Math.round(v / 100));
    return String(v);
  };
  let editDiff = '';
  if (d.pendingEdit && typeof d.pendingEdit === 'object') {
    const pe = d.pendingEdit;
    const rows = DIFF_FIELDS.map(([k, label]) => {
      const before = diffVal(k, d[k]);
      const after = diffVal(k, pe[k]);
      const changed = before !== after;
      return `<tr${changed ? ' style="background:#fff7ed"' : ''}>
        <td style="font-weight:600">${esc(label)}</td>
        <td style="${changed ? 'color:#b91c1c;text-decoration:line-through' : ''}">${esc(before)}</td>
        <td style="${changed ? 'color:#15803d;font-weight:700' : ''}">${esc(after)}</td>
      </tr>`;
    }).join('');
    editDiff = `
    <div class="card section-card"><h4>Pending Edit — Live Version → Proposed</h4>
      <div class="muted" style="font-size:12.5px;padding:0 4px 8px">Customers still see the live version. Approving replaces it with the proposed content; rejecting discards the proposal. Submitted ${d.pendingEditAt ? timeAgo(d.pendingEditAt) : '—'}.</div>
      <table class="data-table"><thead><tr><th>Field</th><th>Live now</th><th>Proposed</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
  }

  const note = (d.rejectionReason || d.suspensionReason || d.editRejectionReason) ? `
    <div class="card section-card"><h4>Moderation Note</h4>
      <div class="note-box">
        <div class="note-head"><div class="nh-left">${I.note} ${d.suspensionReason ? 'Suspension Reason' : d.editRejectionReason ? 'Edit Rejection Reason' : 'Rejection Reason'}</div><div class="nh-time">${d.updatedAt ? timeAgo(d.updatedAt) : ''}</div></div>
        <div class="note-text">${esc(d.suspensionReason || d.editRejectionReason || d.rejectionReason)}</div>
      </div>
    </div>` : '';

  // Ratings split — Daraz-style: listing-level reviews never merge into the
  // provider-level record. Both are shown as separate moderation evidence.
  const rv = d.reviews || { listing: [], provider: [] };
  const starRow = n => {
    const full = Math.round(Number(n) || 0);
    return `<span style="color:#f59e0b;letter-spacing:1px">${'★'.repeat(full)}${'☆'.repeat(Math.max(0, 5 - full))}</span>`;
  };
  const reviewCard = (r, scope) => `
    <div class="note-box" style="margin-bottom:8px">
      <div class="note-head"><div class="nh-left">${starRow(r.rating)} <b style="margin-left:6px">${esc(r.customerName || 'Customer')}</b> <span class="pill ${scope === 'listing' ? 'info' : 'approved'}" style="font-size:10px;margin-left:6px">${scope === 'listing' ? 'listing' : 'provider'}</span></div><div class="nh-time">${r.createdAt ? timeAgo(r.createdAt) : ''}</div></div>
      <div class="note-text">${esc(r.text || '—')}</div>
    </div>`;
  const reviewsCard = `
    <div class="card section-card"><h4>Ratings &amp; Reviews</h4>
      <div class="muted" style="font-size:12px;padding:0 4px 8px">Listing-level reviews apply only to this listing; provider-level reviews apply to the seller profile — the two never transfer.</div>
      <div class="ii-label" style="padding:0 4px 6px">This listing (${rv.listing.length})</div>
      ${rv.listing.length ? rv.listing.map(r => reviewCard(r, 'listing')).join('') : '<div class="muted" style="padding:0 4px 10px;font-size:12.5px">No listing reviews yet.</div>'}
      <div class="ii-label" style="padding:8px 4px 6px">Provider overall (${rv.provider.length})</div>
      ${rv.provider.length ? rv.provider.map(r => reviewCard(r, 'provider')).join('') : '<div class="muted" style="padding:0 4px 10px;font-size:12.5px">No provider reviews yet.</div>'}
    </div>`;

  // Moderation history — append-only admin audit entries for exactly this
  // listing (approve/reject/suspend/reactivate), newest first.
  const auditRows = (auditItems || []).map(a => `
    <div class="note-box" style="margin-bottom:8px">
      <div class="note-head"><div class="nh-left">${I.note} <b>${esc(a.action || '')}</b> <span class="muted" style="font-size:11px">by ${esc((a.adminUid || '').slice(0, 10))}…</span></div><div class="nh-time">${a.createdAt ? timeAgo(a.createdAt) : ''}</div></div>
      ${a.reason ? `<div class="note-text">${esc(a.reason)}</div>` : ''}
    </div>`).join('');
  const historyCard = `
    <div class="card section-card"><h4>Moderation History</h4>
      ${(auditItems || []).length === 0
        ? '<div class="muted" style="padding:10px 4px;font-size:12.5px">No admin actions recorded for this listing yet.</div>'
        : auditRows}
    </div>`;

  let actions = '';
  if (d.pendingEdit) {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline-danger" data-slaction="reject" data-lid="${esc(id)}">${I.x} Reject Edit</button>
        <button class="btn btn-primary" data-slaction="approve" data-lid="${esc(id)}">${I.check} Approve Edit</button>
      </div>
      ${d.status === 'active' || d.status === 'paused' ? `<div class="review-actions" style="margin-top:8px"><button class="btn btn-outline-danger" data-slaction="suspend" data-lid="${esc(id)}">${I.ban} Suspend Listing</button></div>` : ''}`;
  } else if (d.status === 'active' || d.status === 'paused') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline-danger" data-slaction="suspend" data-lid="${esc(id)}">${I.ban} Suspend Listing</button>
      </div>`;
  } else if (d.status === 'suspended') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-primary" data-slaction="reactivate" data-lid="${esc(id)}">${I.check} Restore Listing</button>
      </div>`;
  } else {
    actions = `<div class="muted" style="padding:10px 4px;font-size:13px">${d.status === 'draft' ? 'Provider hasn’t published this listing yet — it goes live directly on publish.' : 'No moderation actions available for this status.'}</div>`;
  }

  shell(
    `<div style="display:flex;align-items:center"><button class="back-btn" data-nav="services">${I.back}</button><div><h1>Service Listing Review</h1><p>Inspect the listing and take moderation action</p></div></div>`, '',
    'services',
    `<div class="review-grid">${profile}<div>${editDiff}${gallery}${details}${reviewsCard}${note}${historyCard}${actions}</div></div>`);
}

const SLACTION_META = {
  approve: { title: 'Approve Edit', verb: 'Approve', cls: 'btn-primary', text: 'The proposed content replaces the live version customers see.', needsText: false },
  reject: { title: 'Reject Edit', verb: 'Reject', cls: 'btn-danger', text: 'The proposed edit is discarded — customers keep seeing the current live version. Your reason is shown to the provider.', needsText: 'Rejection reason (shown to provider)' },
  suspend: { title: 'Suspend Listing', verb: 'Suspend', cls: 'btn-danger', text: 'The listing is pulled from public browse immediately.', needsText: 'Suspension reason (required)' },
  reactivate: { title: 'Restore Listing', verb: 'Restore', cls: 'btn-primary', text: 'Restore the listing to its pre-suspension status.', needsText: false },
};

function slActionModal(id, action, errMsg) {
  const m = SLACTION_META[action];
  const ver = (typeof CURRENT_SERVICE_LISTING !== 'undefined' && CURRENT_SERVICE_LISTING?.version) || 0;
  return `
    <div class="modal-head"><h3>${esc(m.title)}</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">${esc(m.text)}</p>
    ${errMsg ? `<div class="form-err" style="margin-bottom:12px">${esc(errMsg)}</div>` : ''}
    <form id="slaction-form" data-lid="${esc(id)}" data-action="${esc(action)}" data-ver="${ver}">
      ${m.needsText ? `<div class="form-field" style="margin-bottom:14px"><label>${esc(m.needsText)} <span class="req">*</span></label><textarea id="slaction-text" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn ${esc(m.cls)}">${esc(m.verb)}</button>
      </div>
    </form>`;
}

function catReqRejectModal(requestId, version, errMsg) {
  return `
    <div class="modal-head"><h3>Reject Category Request</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">The provider is informed of your reason; their approved categories stay unchanged.</p>
    ${errMsg ? `<div class="form-err" style="margin-bottom:12px">${esc(errMsg)}</div>` : ''}
    <form id="catreq-reject-form" data-rid="${esc(requestId)}" data-ver="${version}">
      <div class="form-field" style="margin-bottom:14px"><label>Rejection reason <span class="req">*</span></label><textarea id="catreq-reject-text" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-danger">Reject</button>
      </div>
    </form>`;
}


/* ---------- PRICING & FEES ---------- */
function vPricing(data) {
  const rules = data.rules;
  const active = rules.filter(r => r.active).length;
  const cities = new Set(rules.map(r => r.city).filter(Boolean)).size;
  const stats = `<div class="stats">
    ${statCard(I.layers, 'iw-orange', 'Pricing Rules', fmtNum(rules.length))}
    ${statCard(I.check, 'iw-green', 'Active', fmtNum(active))}
    ${statCard(I.pause, 'iw-clock', 'Inactive', fmtNum(rules.length - active))}
    ${statCard(I.pin, 'iw-orange', 'Cities', fmtNum(cities))}
  </div>`;

  // Full pricing taxonomy — mirrors the customer app's tile grid EXACTLY
  // (same names, blurbs and images as the marketplace hub). A category
  // with NO rule cannot be booked at all (estimates fail closed), so the
  // matrix lists every priced tile for every city, including unconfigured
  // ones ("No rule" rows). Tile ids ARE the backend `category` values —
  // whatever vehicle falls in a tile gets that tile's pricing.
  const IMG = id => `assets/categories/${id}.webp`;
  const RIDE_TILES = [
    { cat: 'zip', name: 'Bike', blurb: 'Quick city rides', img: 'bike' },
    { cat: 'trio', name: 'Rickshaw', blurb: 'Three wheels for everyday journeys', img: 'rickshaw' },
    { cat: 'easy', name: 'Mini', blurb: 'Compact city travel', img: 'city_rides' },
    { cat: 'breeze', name: 'AC', blurb: 'Comfortable rides', img: 'ac' },
    { cat: 'premium', name: 'Premium', blurb: 'A refined ride experience', img: 'premium' },
    { cat: 'executive', name: 'Business class', blurb: 'Extra room for the ride', img: 'business_class' },
    { cat: 'six_seater', name: '6-Seater', blurb: 'Group travel option', img: 'six_seater' },
    { cat: 'seven_seater', name: '7-Seater', blurb: 'Room for a larger group', img: 'seven_seater' },
    { cat: 'van', name: 'Van', blurb: 'Space for a group', img: 'van' },
    { cat: 'bus', name: 'Bus', blurb: 'Group transport option', img: 'bus' },
    { cat: 'courier', name: 'Courier', blurb: 'Send a parcel across the city — covers parcels & Buy / Deliver', img: 'courier' },
  ];
  const LOGISTICS_TILES = [
    { cat: 'bikes', name: 'Bikes & Two-Wheelers', blurb: 'Documents & small parcels', img: 'bikes' },
    { cat: 'three_wheeler', name: 'Three-Wheeler', blurb: 'Loaders for local goods', img: 'three_wheeler' },
    { cat: 'pickups', name: 'Pickups & Light Commercial', blurb: 'Furniture, appliances, shop stock', img: 'pickups' },
    { cat: 'vans', name: 'Vans & Mini Trucks', blurb: 'Covered and temperature-controlled', img: 'vans' },
    { cat: 'trucks', name: 'Medium & Heavy Trucks', blurb: 'Bulk goods and long hauls', img: 'trucks' },
    { cat: 'trailers', name: 'Trailers & Container Transport', blurb: 'Containers, port and industrial cargo', img: 'trailers' },
    { cat: 'specialized', name: 'Specialized Vehicles & Machinery', blurb: 'Construction, towing and special cargo', img: 'specialized' },
    { cat: 'freight', name: 'Air, Rail & Sea Freight', blurb: 'National and international freight', img: 'freight' },
    { cat: 'freight_air', name: 'Air Freight', blurb: 'Airport-to-airport cargo', img: 'freight' },
    { cat: 'freight_rail', name: 'Rail Freight', blurb: 'Cargo train consignments', img: 'freight' },
    { cat: 'freight_sea', name: 'Sea Freight', blurb: 'Port-to-port shipments', img: 'freight' },
  ];
  const PRICE_GROUPS = [
    { label: 'Rides', cats: RIDE_TILES.map(t => [t.cat, t.name, t.blurb]) },
    { label: 'Logistics', cats: LOGISTICS_TILES.map(t => [t.cat, t.name, t.blurb]) },
  ];
  const catMeta = {};
  for (const t of [...RIDE_TILES, ...LOGISTICS_TILES]) catMeta[t.cat] = t;
  const ruleCities = [...new Set(rules.map(r => r.city))].sort();
  const ruleAt = (city, cat) =>
    rules.find(r => r.city === city && r.category === cat);

  const detailPanel = r => `
    <button class="dp-close" data-nav-hide="dp">${I.x}</button>
    <div class="act-title" style="font-size:15px;margin-bottom:10px">${r._create ? 'New Pricing Rule' : r._missing ? 'Create Pricing Rule' : 'Edit Pricing Rule'}</div>
    ${r._create ? `<div class="form-grid" style="margin-bottom:4px">
      <div class="form-row">
        <div class="form-field"><label>City <span class="req">*</span></label><input name="_city" type="text" required placeholder="lahore" style="width:100%;padding:8px 10px;border:1px solid #eadfd2;border-radius:9px"></div>
        <div class="form-field"><label>Category <span class="req">*</span></label><select name="_cat" style="width:100%;padding:8px 10px;border:1px solid #eadfd2;border-radius:9px">
          ${PRICE_GROUPS.map(g => `<optgroup label="${esc(g.label)}">${g.cats.map(c => `<option value="${c[0]}">${esc(c[1])} (${c[0]})</option>`).join('')}</optgroup>`).join('')}
        </select>
        </div>
      </div>
    </div>` : `
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:8px">
      ${catMeta[r.category]
        ? `<img src="${IMG(catMeta[r.category].img)}" alt="" style="width:52px;height:52px;border-radius:11px;object-fit:cover;background:#f6eee4">`
        : `<div class="cat-icon">${I.car}</div>`}
      <div><div class="cell-name">${esc(catMeta[r.category]?.name || r.category)}${catMeta[r.category] ? ` <span class="cell-id" style="display:inline">· ${esc(r.category)}</span>` : ''}</div><div class="cell-id">${esc(r.city)} — ${esc(r.ruleId)}</div></div>
    </div>
    ${r._missing ? '<span class="pill pending">no rule — category cannot be booked yet</span>' : pill(r.active ? 'active' : 'inactive')}
    ${r._missing ? '' : `<div class="cell-id" style="margin-top:6px">version ${esc(r.version || '—')}</div>`}`}
    <div style="height:14px"></div>
    <form id="prule-form" data-rule="${esc(r.ruleId)}" data-city="${esc(r.city)}" data-cat="${esc(r.category)}" data-create="${r._create ? '1' : ''}">
      <div class="form-grid">
        <div class="form-row">
          <div class="form-field"><label>Base Fare <span class="req">*</span></label><input name="baseFare" type="number" step="any" min="0" value="${r.baseFare ?? ''}"></div>
          <div class="form-field"><label>Per KM Rate <span class="req">*</span></label><input name="ratePerKm" type="number" step="any" min="0" value="${r.ratePerKm ?? ''}"></div>
        </div>
        <div class="form-row">
          <div class="form-field"><label>Per Min Rate <span class="req">*</span></label><input name="ratePerMin" type="number" step="any" min="0" value="${r.ratePerMin ?? ''}"></div>
          <div class="form-field"><label>Category Multiplier</label><input name="categoryMultiplier" type="number" step="any" min="0" value="${r.categoryMultiplier ?? ''}"></div>
        </div>
        <div class="form-row">
          <div class="form-field"><label>Min Fare</label><input name="minFare" type="number" step="any" min="0" value="${r.minFare ?? ''}"></div>
          <div class="form-field"><label>Max Fare</label><input name="maxFare" type="number" step="any" min="0" value="${r.maxFare ?? ''}"></div>
        </div>
        <div class="form-field"><label>Offer Ratio (Min – Max)</label>
          <div class="range-row"><input name="offerMinRatio" type="number" step="any" min="0" value="${r.offerMinRatio ?? ''}"><span class="dash">–</span><input name="offerMaxRatio" type="number" step="any" min="0" value="${r.offerMaxRatio ?? ''}"></div>
        </div>
      </div>
      <div style="height:14px"></div>
      <div class="dp-actions">
        ${(r._missing || r._create) ? '' : (r.active
          ? `<button type="button" class="btn btn-outline-danger" data-prule-off="${esc(r.city)}/${esc(r.category)}">${I.trash} Deactivate</button>`
          : `<button type="button" class="btn btn-outline" data-prule-on="${esc(r.city)}/${esc(r.category)}">${I.check} Activate</button>`)}
        <button type="submit" class="btn btn-primary">${I.check} ${r._missing || r._create ? 'Create Rule' : 'Update Rule'}</button>
      </div>
    </form>`;

  // Category filter — segmented Rides / Logistics control. Only the exact
  // app tiles exist as pricing keys; nothing outside the taxonomy is shown.
  const tab = _pricingTab === 'logistics' ? 'logistics' : 'rides';
  const tabCats = tab === 'rides' ? RIDE_TILES : LOGISTICS_TILES;
  const segBtn = (id, label) =>
    `<button type="button" data-ptab="${id}" style="padding:8px 22px;border:0;border-radius:9px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;transition:all .15s;${tab === id ? 'background:#ff6a00;color:#fff;box-shadow:0 2px 8px rgba(255,106,0,.3)' : 'background:transparent;color:#8a7a68'}">${label}</button>`;
  const segControl = `<div style="display:inline-flex;background:#f6eee4;border-radius:11px;padding:4px;gap:2px">${segBtn('rides', 'Rides')}${segBtn('logistics', 'Logistics')}</div>`;

  // Matrix = every priced tile of the active tab per city (synthetic rows
  // for tiles with no rule yet — they cannot be booked until created).
  const matrix = [];
  for (const city of ruleCities) {
    for (const t of tabCats) {
      const live = ruleAt(city, t.cat);
      matrix.push(live ?? {
        ruleId: `${city}_${t.cat}`, city, category: t.cat,
        groupLabel: city, catName: t.name, catBlurb: t.blurb, catImg: t.img,
        _missing: true, active: false,
      });
    }
  }
  // Sentinel record for the "+ New Rule" create panel (arbitrary city).
  matrix.push({ ruleId: '__new__', city: '', category: '', _create: true, groupLabel: null, active: false });
  DETAIL = { find: id => matrix.find(r => r.ruleId === id), build: detailPanel };

  const tileCell = (img, name, sub, idTxt) =>
    `<div class="svc-cell"><img src="${IMG(img || idTxt)}" alt="" style="height:52px;width:64px;object-fit:contain"><div><div class="cell-name">${esc(name)}</div><div class="cell-id">${esc(sub)}</div></div></div>`;

  let lastGroup = null;
  const rows = matrix.filter(x => !x._create).map(x => {
    const group = x.groupLabel ?? x.city;
    const head = group !== lastGroup
      ? `<tr class="grp-head"><td colspan="8" style="padding:14px 12px 6px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#a8957f">${esc(group)} city</td></tr>`
      : '';
    lastGroup = group;
    const meta = catMeta[x.category];
    const name = x.catName ?? (meta ? meta.name : x.category);
    const blurb = x.catBlurb ?? (meta ? meta.blurb : x.category);
    const img = x.catImg ?? (meta ? meta.img : null);
    return head + `<tr data-detail="${esc(x.ruleId)}" style="cursor:pointer">
      <td>${img ? tileCell(img, name, blurb, x.category) : `<div class="svc-cell"><div class="cat-icon" style="width:44px;height:44px;border-radius:10px">${I.car}</div><div><div class="cell-name">${esc(name)}</div><div class="cell-id">${esc(blurb)}</div></div></div>`}</td>
      <td><span class="vtype">${esc(x.category)}</span></td>
      <td><b>${x._missing ? '—' : esc(x.baseFare ?? '—')}</b></td><td><b>${x._missing ? '—' : esc(x.ratePerKm ?? '—')}</b></td><td><b>${x._missing ? '—' : esc(x.ratePerMin ?? '—')}</b></td>
      <td class="muted">${x._missing ? '—' : `${esc(x.offerMinRatio ?? '—')}x – ${esc(x.offerMaxRatio ?? '—')}x`}</td>
      <td>${x._missing ? '<span class="pill" style="background:#f6eee4;color:#a8957f">no rule</span>' : pill(x.active ? 'active' : 'inactive')}</td>
      <td class="more-dots">⋮</td>
    </tr>`;
  }).join('');

  const table = `<div>
    <div class="card" style="padding-bottom:8px">
      <div class="card-head"><div><h3>Fare Pricing Rules — full category matrix</h3>
        <div class="small muted" style="margin-top:4px">The exact categories shown in the app — whatever vehicle falls in a tile gets that tile's pricing. Intercity fares use the ride category the customer selects. Categories with no rule cannot be booked until a rule is created.</div></div>
        <div style="display:flex;gap:14px;align-items:center">
          ${segControl}
          <button class="btn btn-primary" data-detail="__new__">${I.plus || '+'} New Rule</button>
        </div></div>
      <table>
        <thead><tr><th>Category</th><th>Pricing key</th><th>Base Fare</th><th>Per KM</th><th>Per Min</th><th>Offer Range</th><th>Status</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;

  // Listing publish/edit fees — flat points charges from the shared
  // partner wallet config, independent per module. 0 disables a fee.
  const w = data.wallet;
  const rsPerPoint = w ? (w.minorPerPoint || 100) / 100 : 1;
  const listingFeeCard = (title, desc, key) => `<div class="card" style="margin-bottom:16px">
    <div class="card-head"><div><h3>${title}</h3>
      <div class="small muted" style="margin-top:4px">${desc}</div></div></div>
    ${w ? `<form class="walletfee-form" data-fee-key="${key}" style="display:flex;gap:14px;align-items:flex-end;flex-wrap:wrap;padding:4px 0 8px">
      <div>
        <label class="small muted" for="walletfee-${key}">Fee per publish / edit (points)</label><br>
        <input id="walletfee-${key}" name="${key}" type="number" min="0" max="1000000" step="1" required
          value="${w[key] ?? 0}" style="width:140px;padding:8px 10px;border:1px solid #eadfd2;border-radius:9px;font-size:14px">
      </div>
      <div class="small" style="padding-bottom:8px">
        = <b>Rs ${fmtNum(Math.round((w[key] ?? 0) * rsPerPoint))}</b> per operation
        <span class="muted">(1 point = Rs ${rsPerPoint})</span>
      </div>
      <button type="submit" class="btn btn-primary">${I.check} Update Fee</button>
      ${(w[key] ?? 0) === 0 ? '<span class="small muted" style="padding-bottom:8px">Fee currently disabled — publishing is free.</span>' : ''}
    </form>` : `<div class="muted" style="padding:10px 0">Wallet configuration unavailable — requires the config.read permission.</div>`}
  </div>`;

  const feeCards =
    listingFeeCard('Rental Listing Commission',
      'Flat wallet-points fee deducted when a rental vendor publishes a listing or saves an edit — applies to every subsequent operation. Never charged on failed or rejected operations.',
      'rentalListingFeePoints') +
    listingFeeCard('Services Listing Commission',
      'Flat wallet-points fee deducted when a services vendor publishes a listing or saves an edit — configured independently of the rental fee.',
      'serviceListingFeePoints');

  // Per-role commission rates — percentage charged on COMPLETED rides and
  // deliveries only. Rental & services partners are charged the flat
  // per-listing fee above instead — they hold no completion commission, so
  // this card deliberately covers the two order-based roles.
  const roleLabels = { driver: 'Drivers', cargo: 'Logistics / Cargo' };
  const bps = (w && w.commissionBps) || {};
  const commissionCard = `<div class="card" style="margin-bottom:16px">
    <div class="card-head"><div><h3>Ride &amp; Delivery Commissions</h3>
      <div class="small muted" style="margin-top:4px">Percentage commission deducted from the partner wallet when a ride or delivery completes — applies to every category (go, courier, move, etc.). If the balance can't cover it the debit still applies and the wallet goes negative — the partner must top up before accepting more work. Rental &amp; services vendors are charged the per-listing fee instead.</div></div></div>
    ${w ? `<form id="commissionbps-form" style="display:flex;gap:18px;align-items:flex-end;flex-wrap:wrap;padding:4px 0 8px">
      ${Object.entries(roleLabels).map(([role, label]) => `
        <div>
          <label class="small muted" for="bps-${role}">${label} (%)</label><br>
          <input id="bps-${role}" name="${role}" type="number" min="0" max="100" step="0.01" required
            value="${(bps[role] ?? 1000) / 100}" style="width:110px;padding:8px 10px;border:1px solid #eadfd2;border-radius:9px;font-size:14px">
        </div>`).join('')}
      <button type="submit" class="btn btn-primary">${I.check} Update Commissions</button>
    </form>` : `<div class="muted" style="padding:10px 0">Wallet configuration unavailable — requires the config.read permission.</div>`}
  </div>`;

  // Minimum online balance — drivers/logistics partners must hold at
  // least this wallet balance (paisa) to go or stay online. Raising it
  // takes currently-online accounts below the new floor offline
  // immediately; the backend reports how many were swept.
  const minBalRs = ((w && w.minOnlineBalanceMinor) ?? 50000) / 100;
  const minBalanceCard = `<div class="card" style="margin-bottom:16px">
    <div class="card-head"><div><h3>Minimum Balance to Go Online</h3>
      <div class="small muted" style="margin-top:4px">Drivers and logistics partners need at least this wallet balance to go Online and are switched Offline automatically when they fall below it. Applies to both roles. Raising it offlines sub-minimum accounts immediately — active jobs are never interrupted.</div></div></div>
    ${w ? `<form id="minonlinebal-form" style="display:flex;gap:14px;align-items:flex-end;flex-wrap:wrap;padding:4px 0 8px">
      <div>
        <label class="small muted" for="minonlinebal">Minimum balance (Rs)</label><br>
        <input id="minonlinebal" name="minOnlineBalanceRs" type="number" min="0" max="1000000" step="1" required
          value="${minBalRs}" style="width:140px;padding:8px 10px;border:1px solid #eadfd2;border-radius:9px;font-size:14px">
      </div>
      <div class="small" style="padding-bottom:8px">
        = <b>${fmtNum(Math.round(minBalRs * 100))}</b> paisa stored server-side
      </div>
      <button type="submit" class="btn btn-primary">${I.check} Update Minimum</button>
    </form>` : `<div class="muted" style="padding:10px 0">Wallet configuration unavailable — requires the config.read permission.</div>`}
  </div>`;

  shell('<h1>Pricing & Fees</h1><p>Configure fares, commissions, service fees and platform charges</p>', '', 'pricing',
    heroPhoto('hero-pricing.png') + stats + feeCards + commissionCard + minBalanceCard +
    `<div class="list-detail">${table}<div class="card detail-panel"><div class="muted" style="padding:20px;text-align:center">Select a rule to edit</div></div></div>`);
}

/* ---------- Chart helpers ---------- */
function areaChart({ id, pts, labels, yLabels, color = '#f97316', width = 560, height = 180 }) {
  if (!pts.length) {
    return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" style="height:${height}px"><text x="${width / 2}" y="${height / 2}" font-size="12" fill="#b3a596" text-anchor="middle">No data in this window</text></svg>`;
  }
  const ys = pts.map(p => p[1]);
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ');
  const area = line + ` L${pts[pts.length-1][0]},${height-14} L${pts[0][0]},${height-14} Z`;
  const gid = 'g' + id;
  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="height:${height}px">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${yLabels.map((t, i) => { const y = 12 + i * ((height - 32) / (yLabels.length - 1)); return `<line x1="42" y1="${y}" x2="${width}" y2="${y}" stroke="#f3e6d8" stroke-width="1"/><text x="6" y="${y+3}" font-size="9" fill="#b3a596">${t}</text>`; }).join('')}
    <path d="${area}" fill="url(#${gid})"/>
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
    ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#fff" stroke="${color}" stroke-width="2.4"/>`).join('')}
    ${labels.map((d, i) => { const x = 42 + i * ((width - 60) / (labels.length - 1)); return `<text x="${x-9}" y="${height}" font-size="9" fill="#b3a596">${d}</text>`; }).join('')}
  </svg>`;
}

function donut(segments, centerValue, centerLabel) {
  // segments: [{color, pct}] — draws ring segments on r=54 circumference=339.3
  const C = 2 * Math.PI * 54;
  let acc = 0;
  const rings = segments.map(s => {
    const len = (s.pct / 100) * C;
    const d = `<circle cx="65" cy="65" r="54" fill="none" stroke="${s.color}" stroke-width="20"
      stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-acc}" transform="rotate(-90 65 65)" stroke-linecap="butt"/>`;
    acc += len;
    return d;
  }).join('');
  return `<svg class="donut-svg" viewBox="0 0 130 130">
    <circle cx="65" cy="65" r="54" fill="none" stroke="#f5ede3" stroke-width="20"/>
    ${rings}
    <text x="65" y="61" class="donut-center" font-size="14" font-weight="800" fill="#1e2430">${centerValue}</text>
    <text x="65" y="76" class="donut-center" font-size="9" fill="#9a8f82">${centerLabel}</text>
  </svg>`;
}

const BREAKDOWN = [
  { name: 'Rides', pct: 54.4, color: '#f97316' },
  { name: 'Logistics', pct: 17.2, color: '#fb923c' },
  { name: 'Rental', pct: 19.8, color: '#fdba74' },
  { name: 'Services', pct: 8.6, color: '#ffedd5' },
];

/* ---------- REVENUE (merged Finance + Reports) ---------- */
function vRevenue(fin, rep) {
  const cur = fin.currency || 'Rs';
  const money = v => `${cur} ${fmtNum(Math.round(v))}`;
  const moneyCard = (icon, ic, value, label, delta) => `
    <div class="stat-card money">
      <div class="icon-wrap ${ic}">${icon}</div>
      <div class="stat-body">
        <div class="stat-value">${value}</div>
        <div class="label-row"><span class="stat-label">${label}</span>${delta !== null ? `<span class="stat-delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}%</span>` : ''}</div>
      </div>
    </div>`;

  const s = fin.stats;
  const rs = rep?.stats;
  const stats = `<div class="stats s6">
    ${moneyCard(I.coins, 'iw-orange', money(s.totalRevenue), 'Total Revenue', s.revenueDeltaPct)}
    ${moneyCard(I.percent, 'iw-orange', money(s.platformCommission), 'Commission', null)}
    ${moneyCard(I.bike, 'iw-orange', money(s.driverPayouts), 'Driver Payouts', null)}
    ${moneyCard(I.file, 'iw-orange', money(s.netEarnings), 'Net Earnings', null)}
    ${statCard(I.car, 'iw-orange', 'Total Bookings', rs ? fmtNum(rs.totalBookings) : '—')}
    ${statCard(I.check, 'iw-green', 'Completion', rs ? `${rs.completionRate}%` : '—')}
  </div>`;

  const rv = mkChartPts(fin.revenueSeries || [], 'revenue', 140);
  const revenueChart = `
    <div class="card">
      <div class="card-head"><h3>Revenue Overview</h3></div>
      <div style="padding:0 20px"><span style="font-size:22px;font-weight:800">${money(s.totalRevenue)}</span>
        <span class="stat-delta ${s.revenueDeltaPct >= 0 ? 'up' : 'down'}" style="margin-left:10px">${s.revenueDeltaPct >= 0 ? '▲' : '▼'} ${Math.abs(s.revenueDeltaPct)}% <span class="muted" style="font-weight:500">vs. previous ${fin.windowDays} days</span></span></div>
      <div class="chart-body">${areaChart({ id: 'rev', pts: rv.pts, labels: rv.labels, yLabels: rv.yLabels })}</div>
      <div style="padding:0 20px 14px"><span class="muted" style="font-size:11.5px">${fin.ridesInWindow} completed rides in dataset</span></div>
    </div>`;

  const bk = rep ? mkChartPts(rep.bookingsSeries || [], 'count', 140) : null;
  const bookingsChart = bk ? `
    <div class="card" style="margin-top:16px">
      <div class="card-head"><h3>Bookings Trend</h3></div>
      <div class="chart-body">${areaChart({ id: 'bk', pts: bk.pts, labels: bk.labels, yLabels: bk.yLabels, width: 560, height: 180, color: '#16a34a' })}</div>
    </div>` : '';

  const DONUT_COLORS = ['#f97316', '#fb923c', '#fdba74', '#ffedd5', '#9a8f82'];
  const bSegs = (fin.breakdown || []).map((b, i) => ({ name: b.name, pct: b.pct, color: DONUT_COLORS[i % DONUT_COLORS.length] }));
  const side = `
    <div class="card mb">
      <div class="card-head"><h3>Revenue by Vertical</h3></div>
      <div class="donut-wrap">
        ${bSegs.length ? donut(bSegs, money(s.totalRevenue), 'Total') : '<div class="muted" style="padding:20px">No revenue yet</div>'}
        <div class="legend">${bSegs.map(x => `<div class="legend-item"><span class="legend-dot" style="background:${x.color}"></span>${esc(x.name)}<span class="lv">${x.pct}%</span></div>`).join('')}
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Driver Payouts</h3></div>
      <div class="payout-list">
        ${fin.driverPayouts.length ? fin.driverPayouts.map(p => `
          <div class="qa-row"><div class="qr-ic">${I.bike}</div><div style="flex:1"><div class="cell-name" style="font-size:12.5px">${esc(p.name)}</div><div class="cell-id">${esc(p.driverId.slice(0, 12))}…</div></div><b style="font-size:12.5px">${money(p.amount)}</b></div>`).join('')
        : '<div class="muted" style="padding:12px">No payouts recorded yet</div>'}
      </div>
    </div>`;

  const txnRows = fin.transactions.map(t => `
    <tr>
      <td><b title="${esc(t.rideId)}">${esc(t.rideId.slice(0, 8))}…</b></td>
      <td><span class="type-cell">${t.serviceType === 'courier' ? I.box : I.car}${esc(t.serviceType)}</span></td>
      <td><span class="cell-name" style="font-size:12.5px">${esc(t.passenger)}</span></td>
      <td><span class="cell-name" style="font-size:12.5px">${esc(t.driver)}</span></td>
      <td><b>${money(t.amount)}</b></td><td class="muted">${money(t.fee)}</td><td><b>${money(t.payout)}</b></td>
      <td class="muted" style="font-size:11.5px">${esc(t.method || '—')}</td><td class="muted" style="font-size:11.5px">${esc(t.at || '—')}</td>
    </tr>`).join('');

  const txnTable = `
    <div class="card" style="margin-top:16px">
      <div class="card-head"><h3>Recent Transactions</h3><span class="muted" style="font-size:11.5px">completed rides</span></div>
      ${fin.transactions.length ? `<table>
        <thead><tr><th>Ride ID</th><th>Type</th><th>Passenger</th><th>Driver</th><th>Amount</th><th>Fee</th><th>Payout</th><th>Method</th><th>Date</th></tr></thead>
        <tbody>${txnRows}</tbody>
      </table>` : emptyBlock('No transactions yet', 'Completed rides with fares will appear here.')}
    </div>`;

  shell('<h1>Revenue</h1><p>Revenue across all verticals — rides, logistics, rentals and services</p>', '', 'revenue',
    heroPhoto('hero-finance.png') + stats +
    `<div class="grid-2" style="grid-template-columns:1.7fr 1fr"><div>${revenueChart}${bookingsChart}${txnTable}</div><div>${side}</div></div>`);
}
/* ---------- SETTINGS ---------- */
const ROLE_LABEL = {
  super_admin: ['Super Admin', 'role-super'],
  ops_admin: ['Ops Admin', 'role-admin'],
  verification_admin: ['Verification', 'info'],
  support_admin: ['Moderator', 'role-mod'],
  finance_admin: ['Finance', 't-rental'],
  analyst: ['Analyst', 'pending'],
};
function rolePill(role) {
  const [label, cls] = ROLE_LABEL[role] || [role, 'role'];
  return `<span class="pill ${cls}">${esc(label)}</span>`;
}
function fmtTs(ts) {
  if (!ts) return 'Never';
  const d = new Date(ts);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ', ' +
    d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

/* ---------- Modal infra ---------- */
function openModal(html, wide) {
  closeModal();
  const div = document.createElement('div');
  div.className = 'modal-overlay';
  div.id = 'modal';
  div.innerHTML = `<div class="modal-card${wide ? ' wide' : ''}">${html}</div>`;
  document.body.appendChild(div);
}
function closeModal() { document.getElementById('modal')?.remove(); }

let OPERATORS = [];
let ROLES_META = null;

/* Page-access model — the admin UI exposes friendly page names; each maps
 * to the permission bundle its admin endpoints actually enforce. */
const PAGE_ACCESS = [
  ['dashboard', 'Dashboard', ['dashboard.read']],
  ['rides', 'Rides', ['rides.read', 'rides.read_pii', 'rides.cancel']],
  ['drivers', 'Drivers', ['drivers.read', 'drivers.review.read', 'drivers.review.pii', 'drivers.approve', 'drivers.reject', 'drivers.review', 'drivers.suspend', 'drivers.write']],
  ['vendors', 'Vendors', ['vendors.read', 'vendors.review.read', 'vendors.review.pii', 'vendors.approve', 'vendors.reject', 'vendors.review', 'vendors.suspend', 'vendors.write']],
  ['logistics', 'Logistics', ['rides.read', 'rides.cancel']],
  ['rental', 'Rental', ['vendors.read', 'vendors.review', 'vendors.suspend']],
  ['services', 'Services', ['vendors.read', 'vendors.review', 'vendors.suspend']],
  ['pricing', 'Pricing & Fees', ['config.read', 'config.write']],
  ['revenue', 'Revenue', ['finance.read', 'dashboard.read_financial']],
  ['settings', 'Settings', ['operators.read', 'operators.write']],
];
const PAGE_BUNDLE = Object.fromEntries(PAGE_ACCESS.map(([id, , b]) => [id, b]));
function permsForPages(pageIds) {
  const set = new Set(['admin.access']);
  pageIds.forEach(id => (PAGE_BUNDLE[id] || []).forEach(p => set.add(p)));
  return [...set];
}
function pagesForPerms(perms) {
  const set = new Set(perms || []);
  return new Set(PAGE_ACCESS.filter(([, , b]) => b.every(p => set.has(p))).map(([id]) => id));
}
function roleDisplay(op) {
  const set = new Set(op.permissions || []);
  const superSet = (ROLES_META || []).find(r => r.role === 'super_admin')?.defaultPermissions || [];
  if (superSet.length && superSet.every(p => set.has(p))) return 'Super Admin';
  const n = pagesForPerms(op.permissions).size;
  return n ? `Custom — ${n} page${n === 1 ? '' : 's'}` : 'Custom';
}

function opModal(op, errMsg, notice) {
  const isEdit = Boolean(op);
  const checked = isEdit ? pagesForPerms(op.permissions) : new Set(['dashboard']);
  const pagePicker = `
      <div class="form-field" style="margin-bottom:12px"><label>Page access <span class="req">*</span></label>
        <div class="muted" style="font-size:11.5px;margin:2px 0 8px">Tick the admin pages this account can open — everything else is blocked.</div>
        <div style="border:1px solid #f0e6da;border-radius:12px;padding:6px 14px;background:#fffdfb;display:grid;grid-template-columns:1fr 1fr">
          ${PAGE_ACCESS.map(([id, label]) => `
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;padding:8px 0;cursor:pointer;width:auto;justify-self:start">
              <input type="checkbox" class="op-page" value="${id}" ${checked.has(id) ? 'checked' : ''} style="accent-color:var(--orange);margin:0;flex-shrink:0"><span style="white-space:nowrap">${esc(label)}</span>
            </label>`).join('')}
        </div>
      </div>`;
  return `
    <div class="modal-head"><h3>${isEdit ? 'Edit Admin' : 'Add Admin'}</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    ${notice ? `<div class="login-note" style="color:var(--green);font-weight:600">${esc(notice)}</div>` : ''}
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="${isEdit ? 'op-edit-form' : 'op-create-form'}" ${isEdit ? `data-uid="${esc(op.uid)}"` : ''}>
      ${!isEdit ? `
      <div class="form-field" style="margin-bottom:12px"><label>Username (email) <span class="req">*</span></label><input id="op-email" type="email" required placeholder="admin@ora.dev" autocomplete="off"></div>
      <div class="form-field" style="margin-bottom:12px"><label>Display Name</label><input id="op-name" placeholder="e.g. Sara Khan" autocomplete="off"></div>
      <div class="form-field" style="margin-bottom:12px"><label>Password <span class="req">*</span></label>
        <div style="position:relative"><input id="op-password" type="password" minlength="8" required autocomplete="new-password" placeholder="At least 8 characters" style="padding-right:44px;width:100%">
        <button type="button" class="pw-eye" data-pw-toggle="op-password" aria-label="Show password" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:#b09a82">${I.eye.replace('<svg', '<svg style="width:18px;height:18px"')}</button></div>
      </div>` : `
      <div class="form-field" style="margin-bottom:12px"><label>Admin</label><input value="${esc(op.displayName || op.email || op.uid)}" disabled></div>
      <div class="form-field" style="margin-bottom:12px"><label>Status</label>
        <div class="select-wrap"><select id="op-status">
          <option value="active" ${op.status === 'active' ? 'selected' : ''}>Active — can sign in</option>
          <option value="suspended" ${op.status !== 'active' ? 'selected' : ''}>Inactive — access blocked</option>
        </select></div></div>`}
      ${pagePicker}
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Admin'}</button>
      </div>
    </form>`;
}

/** Settings sections (D-settings redesign): General → Team & Access →
 * Security → Activity. Legacy tab names map here for backward compat. */
const SETTINGS_SECTION_MAP = {
  home: ['home', null],
  general: ['general', null],
  admins: ['team', 'admins'],
  permissions: ['team', 'admins'],
  logs: ['activity', 'notifications'],
  notifications: ['activity', 'notifications'],
  security: ['security', null],
  team: ['team', 'admins'],
  activity: ['activity', 'notifications'],
};

function vSettings(ops, tab = 'general', data = {}) {
  const me = OraApi.operator();
  const meOp = (ops || []).find(o => o.uid === me?.uid);
  const myPermsList = me?.permissions || [];
  const canReadOps = myPermsList.includes('operators.read');
  const canWriteOps = myPermsList.includes('operators.write');
  const mapped = SETTINGS_SECTION_MAP[tab] || ['home', null];
  const section = mapped[0];

  /* ---- Landing: 4 section cards, mirroring the reference design. ---- */
  if (section === 'home') {
    const secIcon = ic => ic.replace('<svg', '<svg style="width:22px;height:22px"');
    const cards = [
      ['general', I.gear, 'General', 'Your account overview and sign-in details.'],
      ['team', I.users, 'Team & Access', 'Admin users, roles and permissions.'],
      ['security', I.shield, 'Security', 'Password, active sessions and security controls.'],
      ['activity', I.activity, 'Activity', 'Your notification feed.'],
    ];
    shell('<h1>Settings &amp; Administration</h1><p>Manage platform access, security and administrative activity</p>', '', 'settings',
      `<div class="settings-cards">
        ${cards.map(([sec, icon, title, desc]) => `
          <div class="card" data-nav="settings/${sec}" style="cursor:pointer;display:flex;align-items:center;gap:16px;padding:24px 26px;margin:0">
            <div style="width:46px;height:46px;border-radius:12px;background:#fff1e6;color:var(--orange);display:grid;place-items:center;flex-shrink:0">${secIcon(icon)}</div>
            <div style="flex:1;min-width:0"><div style="font-weight:800;font-size:15.5px">${esc(title)}</div>
              <div class="muted" style="font-size:12.5px;margin-top:3px">${esc(desc)}</div></div>
            <span style="color:#c8b8a8;font-size:20px;font-weight:300">›</span>
          </div>`).join('')}
      </div>`);
    return;
  }

  const SECTION_TITLE = {
    general: ['General', 'Your account overview and sign-in details'],
    team: ['Team & Access', 'Manage admin users, roles and their permissions'],
    security: ['Security', 'Manage your account security and sessions'],
    activity: ['Activity', 'New listings, pending edits and review events'],
  };
  const [secName, secSub] = SECTION_TITLE[section] || ['Settings', ''];
  const breadcrumb = `<h1><a data-nav="settings" style="cursor:pointer;color:inherit;text-decoration:none">Settings</a> <span class="muted" style="font-weight:400">›</span> ${esc(secName)}</h1><p>${esc(secSub)}</p>`;
  /* ---- General: account overview only — no backend URLs, project ids,
   * auth internals or environment details are exposed in this UI. ---- */
  const general = `
    <div class="card mb">
      <div class="card-head"><div><h3>Account Overview</h3><div class="small muted" style="margin-top:4px">Your signed-in admin identity — platform internals are intentionally not shown</div></div></div>
      <div class="profile-lines" style="padding:6px 20px 16px">
        <div class="p-line">${I.user}<span class="lbl" style="min-width:170px">Signed in as</span><span>${esc(me?.displayName || me?.email || me?.uid || '—')}</span></div>
        <div class="p-line">${I.bell}<span class="lbl" style="min-width:170px">Email</span><span>${esc(me?.email || '—')}</span></div>
        <div class="p-line">${I.shield}<span class="lbl" style="min-width:170px">Role</span><span>${rolePill(me?.role)}</span></div>
        <div class="p-line">${I.key}<span class="lbl" style="min-width:170px">Permissions</span><span>${myPermsList.length} granted</span></div>
        <div class="p-line">${I.check}<span class="lbl" style="min-width:170px">Account status</span><span>${pill(meOp?.status === 'suspended' ? 'suspended' : meOp?.status === 'disabled' ? 'inactive' : 'active')}</span></div>
        <div class="p-line">${I.clock}<span class="lbl" style="min-width:170px">Last sign-in</span><span>${esc(meOp?.lastSignInAt ? fmtTs(meOp.lastSignInAt) : '—')}</span></div>
      </div>
    </div>`;

  /* ---- Team & Access → Admins: the real operators table. ---- */
  /* Permission-aware rendering — backend still enforces every gate; the UI
   * simply doesn't offer actions the caller can't perform. */
  const opRows = (ops || []).map(o => {
    const isSelf = me && o.uid === me.uid;
    const ini = (o.displayName || o.email || 'A').trim()[0].toUpperCase();
    return `<tr>
      <td><div class="user-cell"><div class="avatar-fallback" style="background:linear-gradient(135deg,#fb8c3c,#f97316);width:34px;height:34px;font-size:12px">${esc(ini)}</div><div><div class="cell-name">${esc(o.displayName || o.email || o.uid.slice(0, 8))}</div>${isSelf ? '<div class="cell-id">You</div>' : ''}</div></div></td>
      <td class="muted" style="font-size:12.5px">${esc(o.email || '—')}</td>
      <td>${roleDisplay(o) === 'Super Admin' ? rolePill('super_admin') : `<span class="pill">${esc(roleDisplay(o))}</span>`}</td>
      <td>${pill(o.status === 'active' ? 'active' : 'inactive')}</td>
      <td class="muted" style="font-size:11.5px">${esc(fmtTs(o.lastSignInAt))}</td>
      <td>${isSelf || !canWriteOps ? '<span class="muted" style="font-size:11px">—</span>' : `<button class="icon-btn edit" data-op-edit="${esc(o.uid)}">${I.edit}</button><button class="icon-btn danger" data-op-disable="${esc(o.uid)}">${I.trash}</button>`}</td>
    </tr>`;
  }).join('');
  const admins = !canReadOps
    ? `<div class="card"><div class="card-head"><h3>Admin Users</h3></div><div class="muted" style="padding:14px 20px 18px;font-size:13px">Your role does not include <code>operators.read</code> — admin account management is restricted to Super Admins.</div></div>`
    : `
    <div class="card">
      <div class="card-head"><div><h3>Admin Users</h3><div class="small muted" style="margin-top:4px">Manage admin operators and their roles — every mutation is audited</div></div>${canWriteOps ? `<button class="btn btn-add" data-op-add style="background:transparent;color:var(--orange);border:1.5px solid #f0c9a6;box-shadow:none">${I.plus} Add Admin</button>` : ''}</div>
      ${(ops || []).length === 0
        ? emptyBlock('No admin operators', 'Add the first operator to grant admin access.')
        : `<table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th><th>Action</th></tr></thead>
        <tbody>${opRows}</tbody>
      </table>`}
    </div>`;

  /* ---- Activity → Audit Logs: append-only trail with 4 filters. ---- */
  /* ---- Security: password change with current-password verification +
   * session card sourced from the real token store (no token values). ---- */
  const sess = OraApi.sessionInfo ? OraApi.sessionInfo() : null;
  const expMin = sess?.expiresAt ? Math.max(0, Math.round((sess.expiresAt - Date.now()) / 60000)) : null;
  const pwField = (id, label, ph, ac, minlen) => `
    <div class="form-field" style="margin-bottom:12px"><label>${label} <span class="req">*</span></label>
      <div style="position:relative"><input id="${id}" type="password" minlength="${minlen}" required autocomplete="${ac}" placeholder="${esc(ph)}" style="padding-right:44px;width:100%">
      <button type="button" class="pw-eye" data-pw-toggle="${id}" aria-label="Show password" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:#b09a82">${I.eye.replace('<svg', '<svg style="width:18px;height:18px"')}</button></div>
    </div>`;
  const security = `
    <div class="grid-2-equal" style="align-items:start">
    <div class="card mb">
      <div class="card-head"><div><h3>Change Password</h3><div class="small muted" style="margin-top:4px">Your current password is verified against Firebase before the new one is set</div></div></div>
      <form id="pw-change-form" style="padding:8px 20px 18px;max-width:420px">
        ${pwField('pw-current', 'Current password', 'Verify your current password', 'current-password', 1)}
        ${pwField('pw-new', 'New password', 'At least 8 characters', 'new-password', 8)}
        ${pwField('pw-confirm', 'Confirm new password', 'Repeat the new password', 'new-password', 8)}
        <div id="pw-msg"></div>
        <button class="btn btn-primary" type="submit">${I.check} Update Password</button>
      </form>
    </div>
    <div class="card mb">
      <div class="card-head"><div><h3>Active Session</h3><div class="small muted" style="margin-top:4px">Your current admin session — token values are never displayed</div></div></div>
      <div class="profile-lines" style="padding:6px 20px 16px">
        <div class="p-line">${I.user}<span class="lbl" style="min-width:170px">Current Session</span><span>${esc(me?.email || '—')} <span class="pill active" style="font-size:10px">Active</span></span></div>
        <div class="p-line">${I.shield}<span class="lbl" style="min-width:170px">Role</span><span>${esc(ROLE_LABEL[me?.role]?.[0] || me?.role || '—')} (${(me?.permissions || []).length} permissions)</span></div>
        <div class="p-line">${I.clock}<span class="lbl" style="min-width:170px">Last sign-in</span><span>${esc(meOp?.lastSignInAt ? fmtTs(meOp.lastSignInAt) : '—')}</span></div>
        <div class="p-line">${I.key}<span class="lbl" style="min-width:170px">Token expiry</span><span>${expMin != null ? `Expires in ${expMin} min — refreshes automatically` : '—'}</span></div>
        <div class="p-line">${I.gear}<span class="lbl" style="min-width:170px">Auth mode</span><span>${esc(sess?.authMode === 'emulator' ? 'Firebase emulator' : sess?.authMode === 'prod' ? 'Firebase production' : '—')}</span></div>
      </div>
    </div>
    </div>`;

  /* ---- Activity → Notifications: unread only — marking read removes the
   * item from the view (records persist server-side; nothing is deleted). ---- */
  const notifs = data.notifications;
  const unread = (notifs || []).filter(n => !n.read);
  const unreadCount = data.unreadCount ?? unread.length;
  const notifRows = unread.map(n => `
    <tr style="background:#fff7ed">
      <td style="font-size:12.5px"><b>${esc(n.title || n.type || '')}</b> <span class="pill pending" style="font-size:10px">new</span></td>
      <td class="muted" style="font-size:12px">${esc(n.module || '—')}</td>
      <td>${notifNavFor(n) ? `<button class="btn btn-review" data-notif-nav="${esc(notifNavFor(n))}">Open</button>` : '<span class="muted" style="font-size:12px">—</span>'}</td>
      <td><button class="view-all" data-notif-read="${esc(n.id)}">Mark read</button></td>
      <td class="muted" style="font-size:12px">${n.createdAt ? timeAgo(n.createdAt) : '—'}</td>
    </tr>`).join('');
  const notifications = `
    <div class="card">
      <div class="card-head"><div><h3>Notifications</h3><div class="small muted" style="margin-top:4px">New listings, pending edits and review events — ${unreadCount} unread</div></div>${unread.length ? '<button class="view-all" data-notif-readall>Mark all read</button>' : ''}</div>
      ${data.notifError
        ? `<div class="muted" style="padding:14px 20px;font-size:13px">${esc(data.notifError)}</div>`
        : notifs == null
        ? '<div class="muted" style="padding:14px 4px;font-size:13px">Loading…</div>'
        : unread.length === 0
          ? emptyBlock('All caught up', 'No unread notifications — new listings and pending edits will appear here.')
          : `<div style="overflow-x:auto"><table><thead><tr><th>Event</th><th>Module</th><th>Open</th><th>Action</th><th>When</th></tr></thead><tbody>${notifRows}</tbody></table></div>`}
    </div>`;

  const body = section === 'team'
    ? admins
    : section === 'activity'
      ? notifications
      : { general, security }[section] || general;
  shell(breadcrumb, '', 'settings', body);
}

/* ---------- LOGIN (D-24 email/password — UI only, not connected) ---------- */
function vLogin(errMsg) {
  document.getElementById('app').innerHTML = `
    <div class="login-wrap">
      <form class="login-card" id="login-form">
        <img class="login-logo" src="assets/ora-logo.png?v=5" alt="ORA">
        <div class="login-brand-sub">Admin</div>
        <h2>Admin Login</h2>
        <p class="muted" style="font-size:13px;margin-bottom:22px">Sign in with your admin account to continue</p>
        <div class="form-field" style="text-align:left;margin-bottom:14px"><label>Email <span class="req">*</span></label><input id="login-email" type="email" required autocomplete="username" placeholder="admin@ora.dev"></div>
        <div class="form-field" style="text-align:left;margin-bottom:20px"><label>Password <span class="req">*</span></label>
          <div style="position:relative">
            <input id="login-password" type="password" required autocomplete="current-password" placeholder="••••••••" style="padding-right:44px">
            <button type="button" data-pw-toggle="login-password" aria-label="Show password" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;color:#b3a596;cursor:pointer;padding:6px;display:grid;place-items:center">${I.eye.replace('<svg', '<svg style="width:18px;height:18px"')}</button>
          </div>
        </div>
        ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
        <button class="btn btn-primary" type="submit" style="width:100%;justify-content:center">${I.login} Sign In</button>
        <div class="login-note">Secured by Firebase email/password auth.</div>
      </form>
    </div>`;
  document.getElementById('login-email')?.focus();
  window.scrollTo(0, 0);
}

async function doLogin() {
  const email = document.getElementById('login-email')?.value.trim();
  const password = document.getElementById('login-password')?.value ?? '';
  const btn = document.querySelector('#login-form .btn-primary');
  if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
  try {
    await OraApi.signIn(email, password);
    const me = await OraApi.apiFetch('/v1/admin/me');
    OraApi.setOperator(me.data);
    location.hash = '#/dashboard';
  } catch (err) {
    OraApi.signOut();
    vLogin(err?.message || 'Sign-in failed.');
  }
}

function vError(id, msg) {
  const n = NAV.find(x => x.id === id);
  shell(`<h1>${n ? n.label : 'Page'}</h1><p>Something went wrong</p>`, '', id,
    `<div class="state-block">
      <div class="sb-icon sb-err">${I.x}</div>
      <h3>Failed to load ${n ? n.label : 'this page'}</h3>
      <p class="muted">${esc(msg || 'The page could not be loaded. Check your connection and try again.')}</p>
      <div style="height:18px"></div>
      <button class="btn btn-primary" data-nav="${id}">${I.refresh} Retry</button>
    </div>`);
}

/* ---------- Router ---------- */
function route(navId) { location.hash = '#/' + navId; }

let loadTimer = null;
let pollTimer = null;
function render() {
  const h = location.hash || '#/login';
  const parts = h.slice(2).split('/');
  const [page, query] = parts[0].split('?');
  clearTimeout(loadTimer);
  clearInterval(pollTimer);
  if (page === 'login') {
    DETAIL = null;
    if (OraApi.hasSession()) { location.hash = '#/dashboard'; return; }
    vLogin();
    return;
  }
  if (!OraApi.hasSession()) { location.hash = '#/login'; return; }
  document.getElementById('app').innerHTML = loadingBlock();
  loadTimer = setTimeout(() => {
    DETAIL = null;
    if (query === 'err=1') return vError(page);
    // Page-access guard — sidebar hides forbidden pages, but direct URLs
    // must redirect too; backend still rejects the API calls either way.
    const opPerms = new Set(OraApi.operator()?.permissions || []);
    const allowed = id => id === 'settings' || !PAGE_BUNDLE[id] || PAGE_BUNDLE[id].every(p => opPerms.has(p));
    const eff = page || 'dashboard';
    if (!allowed(eff)) {
      const first = NAV.find(n => allowed(n.id));
      location.hash = '#/' + (first ? first.id : 'settings');
      return;
    }
    if (eff === 'dashboard') return loadDashboard();
    else if (page === 'drivers' && parts[1]) return loadDriverReview(parts[1]);
    else if (page === 'drivers') return loadDrivers();
    else if (page === 'vendors' && parts[1] === 'pending') return loadVendors('pending');
    else if (page === 'vendors' && parts[1]) return loadVendorDetail(parts[1]);
    else if (page === 'vendors') return loadVendors();
    else if (page === 'rides') return loadRides();
    else if (page === 'logistics') return loadLogistics();
    else if (page === 'rental' && parts[1]) return loadRentalListingDetail(parts[1]);
    else if (page === 'rental') return loadRentalListings();
    // rental-bookings routes intentionally hidden — contact-only marketplace.
    // Historical booking records and backend endpoints are preserved; the
    // loaders below remain for potential re-enablement.
    else if (page === 'services' && parts[1]) return loadServiceListingDetail(parts[1]);
    else if (page === 'services') return loadServiceListings();
    else if (page === 'pricing') return loadPricing();
    else if (page === 'revenue') return loadRevenue();
    else if (page === 'settings') return loadSettings(parts[1] || 'home', parts[2]);
    else return loadDashboard();
  }, 280);
}

/** Drivers — real directory + review lifecycle. */
let DRIVER_FILTER = 'all';
let DRIVER_QUERY = '';
let CURRENT_DRIVER = null;

let DRIVER_ROLE = '', DRIVER_CAT = '';

async function loadDrivers(filter = DRIVER_FILTER, q = DRIVER_QUERY, role = DRIVER_ROLE, cat = DRIVER_CAT) {
  DRIVER_FILTER = filter; DRIVER_QUERY = q;
  DRIVER_ROLE = role; DRIVER_CAT = cat;
  try {
    const params = new URLSearchParams();
    if (filter && filter !== 'all') params.set('status', filter);
    if (q) params.set('q', q);
    if (role) params.set('role', role);
    if (cat) params.set('category', cat);
    params.set('limit', '100');
    const res = await OraApi.apiFetch(`/v1/admin/drivers?${params}`);
    vDrivers({ ...res.data, filter, q, role, cat });
  } catch (err) {
    vError('drivers', err?.message);
  }
}

async function loadDriverReview(id) {
  try {
    const res = await OraApi.apiFetch(`/v1/admin/drivers/${id}`);
    CURRENT_DRIVER = res.data;
    vDriverReview(id, res.data);
    loadDriverExtras(id);
  } catch (err) {
    vError('drivers', err?.message);
  }
}

/** Async extras for the review page — ride history + ratings (spec §3.3). */
async function loadDriverExtras(id) {
  const [ridesRes, ratingsRes] = await Promise.all([
    OraApi.apiFetch(`/v1/admin/drivers/${id}/rides`).catch(() => null),
    OraApi.apiFetch(`/v1/admin/drivers/${id}/ratings`).catch(() => null),
  ]);
  const ridesEl = document.getElementById('driver-rides');
  if (ridesEl && ridesRes) {
    const rs = ridesRes.data?.rides ?? [];
    ridesEl.innerHTML = rs.length === 0
      ? '<div class="muted" style="padding:14px">No rides yet.</div>'
      : `<table><thead><tr><th>Ride</th><th>Type</th><th>State</th><th>Fare</th><th>Date</th></tr></thead><tbody>${rs.map(r => `
          <tr><td class="cell-id">${esc(r.rideId.slice(0, 12))}…</td><td>${esc(r.serviceType === 'move' ? 'Cargo' : (r.serviceType === 'courier' || r.serviceType === 'buy_deliver') ? 'Parcel' : 'Ride')}${r.category ? ` <span class="muted" style="font-size:11px">· ${esc(r.category)}</span>` : ''}</td><td>${esc(r.state || '—')}</td><td>${r.fareMinor != null ? `${r.currency} ${(r.fareMinor / 100).toFixed(0)}` : '—'}</td><td class="muted">${r.createdAt ? timeAgo(r.createdAt) : '—'}</td></tr>`).join('')}</tbody></table>`;
  }
  const ratingsEl = document.getElementById('driver-ratings');
  if (ratingsEl && ratingsRes) {
    const d = ratingsRes.data ?? {};
    const rs = d.ratings ?? [];
    ratingsEl.innerHTML = rs.length === 0
      ? '<div class="muted" style="padding:14px">No ratings received yet.</div>'
      : `<div style="padding:6px 0 10px;font-size:13px">Average: <strong>${esc(d.averageStars ?? '—')} ★</strong> across ${rs.length} rating${rs.length === 1 ? '' : 's'}</div>` +
        rs.map(r => `<div class="p-line">${I.star}<span>${r.stars ?? '—'} ★ · ride ${esc((r.rideId || '').slice(0, 8))}… · ${r.createdAt ? timeAgo(r.createdAt) : '—'}</span></div>`).join('');
  }
}

const DACTION_META = {
  approve: { title: 'Approve Driver', verb: 'Approve', cls: 'btn-primary', text: 'Approve this application? The driver will be able to go online and take rides.', needsText: false },
  reject: { title: 'Reject Application', verb: 'Reject', cls: 'btn-danger', text: 'Rejecting lets the driver resubmit after fixing issues.', needsText: 'Rejection reason (shown to driver)' },
  'request-info': { title: 'Request More Info', verb: 'Send Request', cls: 'btn-primary', text: 'Tell the driver what to fix or provide.', needsText: 'Note for the driver (what to fix)' },
  reopen: { title: 'Reopen Application', verb: 'Reopen', cls: 'btn-primary', text: 'Move this application back to the pending queue.', needsText: false },
  suspend: { title: 'Suspend Driver', verb: 'Suspend', cls: 'btn-danger', text: 'The driver goes offline immediately and cannot take rides.', needsText: 'Suspension reason (required)' },
  reactivate: { title: 'Reactivate Driver', verb: 'Reactivate', cls: 'btn-primary', text: 'Restore the driver to approved status. They can go online manually.', needsText: false },
  'force-offline': { title: 'Force Driver Offline', verb: 'Force Offline', cls: 'btn-danger', text: 'Take this driver offline immediately and restrict them — they cannot go online again until an operator removes the restriction.', needsText: 'Restriction reason (shown to driver)' },
  unrestrict: { title: 'Remove Availability Restriction', verb: 'Remove Restriction', cls: 'btn-primary', text: 'Lift the force-offline restriction. The driver stays offline and must go online manually (balance rules still apply).', needsText: false },
};

function dEditModal(d, errMsg) {
  return `
    <div class="modal-head"><h3>Edit Driver Details</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">Operational fields only — home city and ride categories.</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="dedit-form" data-did="${esc(d.driverId)}">
      <div class="form-field" style="margin-bottom:12px"><label>Home City</label><input id="dedit-city" value="${esc(d.homeCity === '—' ? '' : d.homeCity)}" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></div>
      <div class="form-field" style="margin-bottom:12px"><label>Vehicle Category</label>
        <select id="dedit-cat" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9">
          ${DRIVER_CATEGORIES.map(c => `<option value="${c}" ${d.vehicle?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select></div>
      <div class="form-field" style="margin-bottom:14px"><label>Preferred Categories (comma-separated)</label><input id="dedit-prefcats" value="${esc((d.preferredCategories || []).join(', '))}" placeholder="easy, breeze" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></div>
      <label style="display:flex;align-items:center;gap:9px;font-size:13.5px;margin-bottom:14px;cursor:pointer"><input type="checkbox" id="dedit-womenonly" ${d.womenOnly ? 'checked' : ''} style="width:16px;height:16px;accent-color:#e8622a"> Women-only driver — can serve women-only ride requests</label>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-primary">Save Changes</button>
      </div>
    </form>`;
}

function dActionModal(id, action, errMsg) {
  const m = DACTION_META[action];
  const ver = CURRENT_DRIVER?.applicationVersion ?? 1;
  return `
    <div class="modal-head"><h3>${esc(m.title)}</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">${esc(m.text)}</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="daction-form" data-did="${esc(id)}" data-action="${esc(action)}" data-ver="${ver}">
      ${m.needsText ? `<div class="form-field" style="margin-bottom:14px"><label>${esc(m.needsText)} <span class="req">*</span></label><textarea id="daction-text" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn ${esc(m.cls)}">${esc(m.verb)}</button>
      </div>
    </form>`;
}

async function submitDriverAction(id, action, expectedVersion, text) {
  const body = { expectedApplicationVersion: expectedVersion };
  if (action === 'reject') body.reason = text;
  if (action === 'request-info') body.note = text;
  if (action === 'suspend') body.reason = text;
  if (action === 'force-offline') body.reason = text;
  if (action === 'force-offline' || action === 'unrestrict') delete body.expectedApplicationVersion;
  await OraApi.apiFetch(`/v1/admin/drivers/${id}/${action}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/** Vendors — real directory + review lifecycle (spec §vendors, D-02). */
let VENDOR_FILTER = 'all';
let VENDOR_QUERY = '';
let VENDOR_KIND = '';
let CURRENT_VENDOR = null;

async function loadVendors(filter = VENDOR_FILTER, q = VENDOR_QUERY, kind = VENDOR_KIND) {
  VENDOR_FILTER = filter; VENDOR_QUERY = q; VENDOR_KIND = kind;
  try {
    const params = new URLSearchParams();
    if (filter && filter !== 'all') params.set('status', filter);
    if (kind) params.set('kind', kind);
    if (q) params.set('q', q);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/vendors?${params}`);
    vVendors({ ...res.data, filter, q, kind });
  } catch (err) {
    vError('vendors', err?.message);
  }
}

async function loadVendorDetail(id) {
  try {
    await ensureServicesCatalogue();
    const res = await OraApi.apiFetch(`/v1/admin/vendors/${id}`);
    CURRENT_VENDOR = res.data;
    vVendorDetail(id, res.data);
  } catch (err) {
    vError('vendors', err?.message);
  }
}

async function submitVendorAction(id, action, expectedVersion, text) {
  const m = VACTION_META[action];
  const body = { expectedApplicationVersion: expectedVersion };
  if (action === 'reject') body.reason = text;
  if (action === 'request-info') body.note = text;
  if (action === 'suspend') body.reason = text;
  if (action === 'force-offline') body.reason = text;
  if (action === 'force-offline' || action === 'unrestrict') delete body.expectedApplicationVersion;
  const base = m.endpoint === 'applications' ? 'applications' : '';
  const path = base
    ? `/v1/admin/vendors/applications/${id}/${action}`
    : `/v1/admin/vendors/${id}/${action}`;
  await OraApi.apiFetch(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/** Rental listings — real moderation queue (D-02 marketplace). */
let RENTAL_FILTER = 'all';
let RENTAL_QUERY = '';
let CURRENT_RENTAL = null;

async function loadRentalListings(filter = RENTAL_FILTER, q = RENTAL_QUERY) {
  RENTAL_FILTER = filter; RENTAL_QUERY = q;
  try {
    const params = new URLSearchParams();
    if (filter === 'pending_edit') params.set('pendingEdit', 'true');
    else if (filter && filter !== 'all') params.set('status', filter);
    if (q) params.set('q', q);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/rental/listings?${params}`);
    vRentalListings({ ...res.data, filter, q });
  } catch (err) {
    vError('rental', err?.message);
  }
}

async function loadRentalListingDetail(id) {
  try {
    const res = await OraApi.apiFetch(`/v1/admin/rental/listings/${id}`);
    CURRENT_RENTAL = res.data;
    vRentalListingDetail(id, res.data);
  } catch (err) {
    vError('rental', err?.message);
  }
}

async function submitRentalAction(id, action, expectedVersion, text) {
  const body = { expectedListingVersion: expectedVersion };
  if (action === 'reject' || action === 'suspend') body.reason = text;
  await OraApi.apiFetch(`/v1/admin/rental/listings/${id}/${action}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/** Rental bookings — read-only observability (STEP 6). */
let RBOOKING_FILTER = 'all';
let RBOOKING_QUERY = '';

async function loadRentalBookings(filter = RBOOKING_FILTER, q = RBOOKING_QUERY, cursor = '') {
  RBOOKING_FILTER = filter; RBOOKING_QUERY = q;
  try {
    const params = new URLSearchParams();
    if (filter && filter !== 'all') params.set('status', filter);
    if (q) params.set('q', q);
    if (cursor) params.set('cursor', cursor);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/rental/bookings?${params}`);
    vRentalBookings({ ...res.data, filter, q });
  } catch (err) {
    vError('rental', err?.message);
  }
}

async function loadRentalBookingDetail(id) {
  try {
    const res = await OraApi.apiFetch(`/v1/admin/rental/bookings/${id}`);
    vRentalBookingDetail(id, res.data);
  } catch (err) {
    vError('rental', err?.message);
  }
}

/** Services — listings moderation + category access. */
let SERVICE_FILTER = 'all';
let SERVICE_QUERY = '';
let SERVICES_CATALOGUE = null;
let CURRENT_SERVICE_LISTING = null;

/** Readable category/subcategory labels — raw ids like 'pest_control' are
 *  meaningless in review tables; the catalogue is already cached
 *  module-level by loadServiceListings. */
async function ensureServicesCatalogue() {
  if (SERVICES_CATALOGUE) return;
  SERVICES_CATALOGUE = await OraApi.apiFetch('/v1/marketplace/services/catalogue')
    .then(r => r.data?.categories ?? [])
    .catch(() => []);
}

function svcCatLabel(id) {
  if (!id) return '—';
  const c = (SERVICES_CATALOGUE || []).find(x => x.id === id);
  return c?.name || id;
}
function svcSubcatLabel(catId, subId) {
  if (!subId) return '';
  const c = (SERVICES_CATALOGUE || []).find(x => x.id === catId);
  const subs = c?.types || c?.subcategories || [];
  return subs.find(t => t.id === subId)?.name || subId;
}

async function loadServiceListings(filter = SERVICE_FILTER, q = SERVICE_QUERY) {
  SERVICE_FILTER = filter; SERVICE_QUERY = q;
  try {
    const params = new URLSearchParams();
    if (filter === 'pending_edit') params.set('pendingEdit', 'true');
    else if (filter && filter !== 'all') params.set('status', filter);
    if (q) params.set('q', q);
    params.set('limit', '50');
    const [listRes, catRes, regRes] = await Promise.all([
      OraApi.apiFetch(`/v1/admin/services/listings?${params}`),
      OraApi.apiFetch('/v1/admin/services/category-requests').catch(() => null),
      OraApi.apiFetch('/v1/admin/vendors?kind=service&status=pending&limit=20').catch(() => null),
    ]);
    await ensureServicesCatalogue();
    vServices({ ...listRes.data, filter, q }, catRes?.data?.items ?? [], regRes?.data?.vendors ?? []);
  } catch (err) {
    vError('services', err?.message);
  }
}

async function loadServiceListingDetail(id) {
  try {
    await ensureServicesCatalogue();
    const [res, auditRes] = await Promise.all([
      OraApi.apiFetch(`/v1/admin/services/listings/${id}`),
      OraApi.apiFetch(`/v1/admin/audit?targetType=service_listing&targetId=${encodeURIComponent(id)}`).catch(() => null),
    ]);
    CURRENT_SERVICE_LISTING = res.data;
    vServiceListingDetail(id, res.data, auditRes?.data?.items ?? []);
  } catch (err) {
    vError('services', err?.message);
  }
}

async function submitServiceAction(id, action, expectedVersion, text) {
  const body = { expectedListingVersion: expectedVersion };
  if (action === 'reject' || action === 'suspend') body.reason = text;
  await OraApi.apiFetch(`/v1/admin/services/listings/${id}/${action}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

async function submitCatReqAction(requestId, action, version, reason) {
  const body = { expectedVersion: version };
  if (reason) body.reason = reason;
  await OraApi.apiFetch(`/v1/admin/services/category-requests/${requestId}/${action}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/** Users — real directory + lifecycle actions. */
let USER_TAB = 'all';
let USER_QUERY = '';
let CURRENT_USER = null;

async function loadUsers(tab = USER_TAB, q = USER_QUERY) {
  USER_TAB = tab;
  USER_QUERY = q;
  try {
    const params = new URLSearchParams();
    if (tab === 'restricted') params.set('status', 'restricted');
    else if (tab !== 'all') params.set('role', tab);
    if (q) params.set('q', q);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/users?${params}`);
    vUsers({ ...res.data, tab, q });
  } catch (err) {
    vError('users', err?.message);
  }
}

async function loadUserDetail(uid) {
  const panel = document.getElementById('user-detail');
  if (panel) {
    panel.classList.remove('hidden');
    panel.innerHTML = '<div class="page-load" style="min-height:120px"><div class="spinner"></div></div>';
  }
  try {
    const res = await OraApi.apiFetch(`/v1/admin/users/${uid}`);
    CURRENT_USER = res.data;
    const p = document.getElementById('user-detail');
    if (p) { p.classList.remove('hidden'); p.innerHTML = userDetailPanel(res.data); }
    loadUserExtras(uid);
  } catch (err) {
    if (panel) panel.innerHTML = `<div class="muted" style="padding:20px">${esc(err?.message || 'Failed to load user.')}</div>`;
  }
}

const UACTION_META = {
  suspend: { title: 'Suspend User', verb: 'Suspend', cls: 'btn-primary', text: 'User cannot use the app while suspended. Sign-in is disabled.', needsText: 'Suspension reason', days: true },
  reactivate: { title: 'Reactivate User', verb: 'Reactivate', cls: 'btn-primary', text: 'Restore full access — clears suspension/deactivation and re-enables sign-in.', needsText: false },
  ban: { title: 'Restrict (Ban) User', verb: 'Ban User', cls: 'btn-danger', text: 'Banning disables sign-in immediately and marks the account banned.', needsText: 'Ban reason (min 10 characters)' },
  unban: { title: 'Unban User', verb: 'Unban', cls: 'btn-primary', text: 'Remove the ban and re-enable sign-in.', needsText: false },
  deactivate: { title: 'Deactivate User', verb: 'Deactivate', cls: 'btn-danger', text: 'Soft-deactivate the account — never hard-deleted (D-10). Sign-in is disabled.', needsText: 'Deactivation reason' },
  reset: { title: 'Reset Access', verb: 'Send Reset Email', cls: 'btn-primary', text: 'Send a password-reset email. Phone-only accounts have no email and cannot be reset.', needsText: false },
};
const UACTION_ENDPOINT = { suspend: 'suspend', reactivate: 'reactivate', ban: 'ban', unban: 'unban', deactivate: 'deactivate', reset: 'reset-access' };

function uActionModal(uid, action, errMsg) {
  const m = UACTION_META[action];
  return `
    <div class="modal-head"><h3>${esc(m.title)}</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">${esc(m.text)}</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="uaction-form" data-uid="${esc(uid)}" data-action="${esc(action)}">
      ${m.needsText ? `<div class="form-field" style="margin-bottom:12px"><label>${esc(m.needsText)} <span class="req">*</span></label><textarea id="uaction-text" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>` : ''}
      ${m.days ? `<div class="form-field" style="margin-bottom:14px"><label>Duration (days — blank = indefinite)</label><input id="uaction-days" type="number" min="1" placeholder="e.g. 7" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></div>` : ''}
      ${action === 'suspend' && CURRENT_USER?.driver ? `<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-bottom:14px"><input type="checkbox" id="uaction-alsodriver"> Also suspend their driver account</label>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn ${esc(m.cls)}">${esc(m.verb)}</button>
      </div>
    </form>`;
}

async function submitUserAction(uid, action, reason, days, alsoDriver) {
  const body = {};
  if (reason) body.reason = reason;
  if (days) body.days = days;
  if (alsoDriver) body.alsoDriver = true;
  return OraApi.apiFetch(`/v1/admin/users/${uid}/${UACTION_ENDPOINT[action]}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/** Rides — real list + detail + force-cancel. */
let RIDE_TAB = 'all';
let RIDE_QUERY = '';

async function loadRides(tab = RIDE_TAB, q = RIDE_QUERY) {
  RIDE_TAB = tab;
  RIDE_QUERY = q;
  RIDE_SEL.clear();
  try {
    const params = new URLSearchParams();
    if (tab !== 'all') params.set('state', tab);
    if (q) params.set('q', q);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/rides?${params}`);
    vRides({ ...res.data, tab, q });
  } catch (err) {
    vError('rides', err?.message);
  }
}

async function loadRideDetail(rideId) {
  openModal('<div class="page-load" style="min-height:120px"><div class="spinner"></div></div>');
  try {
    const res = await OraApi.apiFetch(`/v1/admin/rides/${rideId}`);
    openModal(`<div class="ride-modal">${rideDetailPanel(res.data)}</div>`);
  } catch (err) {
    openModal(`<div class="modal-head"><h3>Booking record</h3><button class="modal-x" data-modal-close>${I.x}</button></div><div class="login-error">${esc(err?.message || 'Failed to load ride.')}</div>`);
  }
}

/** Pricing — real pricingRules + validated upsert. */
let PRICING_RULES_LIVE = [];
let _pricingTab = 'rides';   // category matrix tab — persists across reloads
let _pricingData = null;     // last fetched payload for tab re-renders
async function loadPricing() {
  try {
    const res = await OraApi.apiFetch('/v1/admin/pricing-rules');
    PRICING_RULES_LIVE = res.data.rules;
    let wallet = null;
    try {
      wallet = (await OraApi.apiFetch('/v1/admin/wallet-config')).data;
    } catch (_) { wallet = null; }
    _pricingData = { rules: res.data.rules, wallet };
    vPricing(_pricingData);
  } catch (err) {
    vError('pricing', err?.message);
  }
}

async function submitPricingRule(city, category, body) {
  return OraApi.apiFetch(`/v1/admin/pricing-rules/${city}/${category}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

/** Revenue — merged finance aggregates + bookings trend. */
async function loadRevenue() {
  try {
    const [finRes, repRes] = await Promise.all([
      OraApi.apiFetch('/v1/admin/finance'),
      OraApi.apiFetch('/v1/admin/reports/overview').catch(() => null),
    ]);
    vRevenue(finRes.data, repRes?.data || null);
  } catch (err) {
    vError('revenue', err?.message);
  }
}

/** Settings — real operator list + role catalog + per-section data. */
async function loadSettings(tab = 'general', sub = null, extra = {}) {
  try {
    if (!ROLES_META) {
      const meta = await OraApi.apiFetch('/v1/admin/meta');
      ROLES_META = meta.data.roles;
    }
    const mapped = SETTINGS_SECTION_MAP[tab] || ['general', null];
    const section = mapped[0];
    const subTab = sub || mapped[1];
    const data = { rolesMeta: ROLES_META, ...extra };
    if (section === 'home') {
      vSettings(OPERATORS, 'home', data);
      return;
    }
    if (section === 'activity' && subTab === 'notifications') {
      try {
        const n = await OraApi.apiFetch('/v1/admin/notifications?limit=100&unread=true');
        data.notifications = n.data?.items || n.data?.notifications || [];
        data.unreadCount = n.data?.unreadCount;
      } catch (e) { data.notifications = []; data.notifError = e?.message || 'Failed to load.'; }
    }
    if (subTab) data._sub = subTab;
    // Operators list is only needed for the Team table + own-identity lines —
    // a sub-admin without operators.read must still see their other sections.
    try {
      const res = await OraApi.apiFetch('/v1/admin/operators');
      OPERATORS = res.data.operators;
    } catch { OPERATORS = []; }
    vSettings(OPERATORS, section, data);
  } catch (err) {
    vError('settings', err?.message);
  }
}

function refreshOps() {
  return OraApi.apiFetch('/v1/admin/operators').then(r => { OPERATORS = r.data.operators; vSettings(OPERATORS, 'team'); });
}

/** Password change — real Firebase credential mutation. Success is only
 * shown after the identity backend confirms; failures surface verbatim. */
async function submitPasswordChange(btn) {
  const msg = document.getElementById('pw-msg');
  const current = document.getElementById('pw-current')?.value || '';
  const pw = document.getElementById('pw-new')?.value || '';
  const confirm = document.getElementById('pw-confirm')?.value || '';
  const fail = (t) => { if (msg) msg.innerHTML = `<div class="small" style="color:#b91c1c;margin-bottom:10px">${esc(t)}</div>`; };
  if (!current) { fail('Enter your current password first.'); return; }
  if (pw.length < 8) { fail('Password must be at least 8 characters.'); return; }
  if (pw !== confirm) { fail('Passwords do not match.'); return; }
  const me = OraApi.operator();
  if (!me?.email) { fail('No signed-in admin session.'); return; }
  btn.disabled = true;
  if (msg) msg.innerHTML = '<div class="small muted" style="margin-bottom:10px">Verifying current password…</div>';
  try {
    // Re-authenticate: a wrong current password fails here and the new one
    // is never submitted — the credential is verified, not just provided.
    const re = await OraApi.verifyPassword(me.email, current);
    if (re.idToken) {
      // Fresh sign-in also refreshes auth_time — keeps step-up routes usable.
      sessionStorage.setItem('ora.admin.tokens', JSON.stringify({
        idToken: re.idToken,
        refreshToken: re.refreshToken,
        expiresAt: Date.now() + (Number(re.expiresIn || '3600') - 30) * 1000,
      }));
    }
  } catch {
    fail('Current password is incorrect.');
    btn.disabled = false;
    return;
  }
  if (msg) msg.innerHTML = '<div class="small muted" style="margin-bottom:10px">Updating…</div>';
  try {
    await OraApi.changePassword(pw);
    if (msg) msg.innerHTML = '<div class="small" style="color:#15803d;margin-bottom:10px">Password updated — your session continues with the new credential.</div>';
    document.getElementById('pw-current').value = '';
    document.getElementById('pw-new').value = '';
    document.getElementById('pw-confirm').value = '';
  } catch (err) {
    const detail = err?.message || err?.error?.message || 'Password update failed.';
    fail(String(detail));
  } finally {
    btn.disabled = false;
  }
}

function opPagesChecked() {
  return [...document.querySelectorAll('.op-page:checked')].map(c => c.value);
}
function opRoleForPerms(perms) {
  const set = new Set(perms);
  const superSet = (ROLES_META || []).find(r => r.role === 'super_admin')?.defaultPermissions || [];
  return superSet.length && superSet.every(p => set.has(p)) ? 'super_admin' : 'analyst';
}

async function submitOpCreate(btn) {
  btn.disabled = true;
  try {
    const permissions = permsForPages(opPagesChecked());
    const res = await OraApi.apiFetch('/v1/admin/operators', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('op-email').value.trim(),
        displayName: document.getElementById('op-name').value.trim() || undefined,
        password: document.getElementById('op-password').value,
        role: opRoleForPerms(permissions),
        permissions,
      }),
    });
    await refreshOps();
    openModal(opModal(null, null,
      res.data.authUserCreated
        ? `Admin created — ${res.data.operator.email} can sign in with the password you set.`
        : 'Existing account granted admin access.'), true);
    setTimeout(closeModal, 2600);
  } catch (err) {
    openModal(opModal(null, err?.message), true);
  }
}

async function submitOpEdit(uid, btn) {
  btn.disabled = true;
  try {
    await OraApi.apiFetch(`/v1/admin/operators/${uid}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: document.getElementById('op-status').value,
        permissions: permsForPages(opPagesChecked()),
      }),
    });
    closeModal();
    await refreshOps();
  } catch (err) {
    openModal(opModal(OPERATORS.find(o => o.uid === uid), err?.message), true);
  }
}

function confirmOpDelete(op) {
  openModal(`
    <div class="modal-head"><h3>Delete Admin</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin:6px 0 18px">Permanently delete <b>${esc(op.displayName || op.email || op.uid)}</b>? Their login credentials and admin access are removed immediately — this cannot be undone.</p>
    <div id="op-del-msg"></div>
    <div style="display:flex;gap:10px;justify-content:flex-end">
      <button type="button" class="btn" data-modal-close>Cancel</button>
      <button type="button" class="btn btn-primary" style="background:#b91c1c" data-op-del-confirm="${esc(op.uid)}">Delete permanently</button>
    </div>`);
}

async function submitOpDelete(uid, btn) {
  btn.disabled = true;
  try {
    await OraApi.apiFetch(`/v1/admin/operators/${uid}`, { method: 'DELETE' });
    closeModal();
    await refreshOps();
  } catch (err) {
    const el = document.getElementById('op-del-msg');
    if (el) el.innerHTML = `<div class="login-error">${esc(err?.message || 'Failed to delete.')}</div>`;
    btn.disabled = false;
  }
}

/** Dashboard — real data from /v1/admin/dashboard + finance/reports, refreshed every 30s. */
let DASH_DAYS = 30;
async function loadDashboard(days = DASH_DAYS) {
  DASH_DAYS = days;
  try {
    const [dashRes, finRes, repRes] = await Promise.all([
      OraApi.apiFetch('/v1/admin/dashboard'),
      OraApi.apiFetch(`/v1/admin/finance?days=${DASH_DAYS}`).catch(() => null),
      OraApi.apiFetch(`/v1/admin/reports/overview?days=${DASH_DAYS}`).catch(() => null),
    ]);
    if (location.hash.slice(2).split('?')[0] !== 'dashboard' && location.hash && location.hash !== '#/') return;
    const fin = finRes?.data || null;
    const rep = repRes?.data || null;
    vDashboard(dashRes.data, fin, rep, DASH_DAYS);
    pollTimer = setInterval(async () => {
      try {
        // Refresh the whole surface each tick — stats, finance and reports —
        // so no block sits stale while the vendor keeps the page open.
        const [freshDash, freshFin, freshRep] = await Promise.all([
          OraApi.apiFetch('/v1/admin/dashboard'),
          OraApi.apiFetch(`/v1/admin/finance?days=${DASH_DAYS}`).catch(() => null),
          OraApi.apiFetch(`/v1/admin/reports/overview?days=${DASH_DAYS}`).catch(() => null),
        ]);
        vDashboard(freshDash.data, freshFin?.data || fin, freshRep?.data || rep, DASH_DAYS);
      } catch { /* keep last good render; next tick retries */ }
    }, 30000);
  } catch (err) {
    vError('dashboard', err?.message);
  }
}

/* Single delegated click handler — survives innerHTML re-renders. */
document.addEventListener('click', e => {
  const docPdf = e.target.closest('[data-docpdf]');
  if (docPdf) {
    const srcPdf = docPdf.getAttribute('data-pdfsrc') || '';
    openModal(`<div class="modal-head"><h3>Document (PDF)</h3><button class="modal-x" data-modal-close>${I.x}</button></div><embed src="${srcPdf}" type="application/pdf" style="width:100%;height:70vh;border-radius:10px;background:#fff">`);
    return;
  }
  const docImg = e.target.closest('[data-docimg]');
  if (docImg) {
    openModal(`<div class="modal-head"><h3>${esc(docImg.getAttribute('alt') || 'Document')}</h3><button class="modal-x" data-modal-close>${I.x}</button></div><img src="${docImg.getAttribute('src')}" style="max-width:100%;border-radius:10px;display:block">`);
    return;
  }
  const notifNav = e.target.closest('[data-notif-nav]');
  if (notifNav) {
    const target = notifNav.dataset.notifNav;
    closeNotifPanel();
    location.hash = '#/' + target;
    return;
  }
  if (!e.target.closest('#notif-panel') && !e.target.closest('.bell-btn') && NOTIF_OPEN) {
    closeNotifPanel();
  }
  const hide = e.target.closest('[data-nav-hide]');
  if (hide) { const p = hide.closest('.detail-panel'); if (p) p.classList.add('hidden'); return; }
  const det = e.target.closest('[data-detail]');
  if (det) { openDetail(det.dataset.detail); return; }
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    if (nav.dataset.nav === 'logout') { OraApi.signOut(); route('login'); return; }
    route(nav.dataset.nav);
    return;
  }
  const rev = e.target.closest('[data-review]');
  if (rev) { location.hash = '#/drivers/' + rev.dataset.review; return; }
  const dDays = e.target.closest('[data-dash-days]');
  if (dDays) { loadDashboard(+dDays.dataset.dashDays); return; }
  const pTab = e.target.closest('[data-ptab]');
  if (pTab) {
    _pricingTab = pTab.dataset.ptab;
    if (_pricingData) vPricing(_pricingData);
    return;
  }
  if (e.target.closest('[data-modal-close]')) { closeModal(); return; }
  if (e.target.classList && e.target.classList.contains('modal-overlay')) { closeModal(); return; }
  const pwTog = e.target.closest('[data-pw-toggle]');
  if (pwTog) {
    const input = document.getElementById(pwTog.dataset.pwToggle);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    pwTog.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    pwTog.innerHTML = (show ? I.eyeOff : I.eye).replace('<svg', '<svg style="width:18px;height:18px"');
    input.focus();
    return;
  }
  const opAdd = e.target.closest('[data-op-add]');
  if (opAdd) { openModal(opModal(null), true); return; }
  const opEdit = e.target.closest('[data-op-edit]');
  if (opEdit) { openModal(opModal(OPERATORS.find(o => o.uid === opEdit.dataset.opEdit)), true); return; }
  const opDis = e.target.closest('[data-op-disable]');
  if (opDis) { confirmOpDelete(OPERATORS.find(o => o.uid === opDis.dataset.opDisable) || { uid: opDis.dataset.opDisable }); return; }
  const opConf = e.target.closest('[data-op-del-confirm]');
  if (opConf) { submitOpDelete(opConf.dataset.opDelConfirm, opConf); return; }

  const notifRead = e.target.closest('[data-notif-read]');
  if (notifRead) {
    notifRead.disabled = true;
    OraApi.apiFetch('/v1/admin/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ ids: [notifRead.dataset.notifRead] }),
    }).then(() => { refreshNotifBadge(); loadSettings('activity', 'notifications'); })
      .catch(() => loadSettings('activity', 'notifications'));
    return;
  }
  const notifReadAll = e.target.closest('[data-notif-readall]');
  if (notifReadAll) {
    notifReadAll.disabled = true;
    OraApi.apiFetch('/v1/admin/notifications/read', { method: 'POST', body: '{}' })
      .then(() => { refreshNotifBadge(); loadSettings('activity', 'notifications'); })
      .catch(() => loadSettings('activity', 'notifications'));
    return;
  }
  const dFilter = e.target.closest('[data-driver-filter]');
  if (dFilter) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadDrivers(dFilter.dataset.driverFilter, DRIVER_QUERY);
    return;
  }
  const dAct = e.target.closest('[data-daction]');
  if (dAct) { openModal(dActionModal(dAct.dataset.did, dAct.dataset.daction)); return; }
  const dEdit = e.target.closest('[data-dedit]');
  if (dEdit) { openModal(dEditModal(CURRENT_DRIVER || {})); return; }
  const vFilter = e.target.closest('[data-vendor-filter]');
  if (vFilter) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadVendors(vFilter.dataset.vendorFilter, VENDOR_QUERY, VENDOR_KIND);
    return;
  }
  const vView = e.target.closest('[data-vvendor]');
  if (vView) { location.hash = '#/vendors/' + vView.dataset.vvendor; return; }
  const vAct = e.target.closest('[data-vaction]');
  if (vAct) { openModal(vActionModal(vAct.dataset.vid, vAct.dataset.vaction)); return; }
  const vEdit = e.target.closest('[data-vedit]');
  if (vEdit) { openModal(vEditModal(CURRENT_VENDOR || {})); return; }
  const rlFilter = e.target.closest('[data-rental-filter]');
  if (rlFilter) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadRentalListings(rlFilter.dataset.rentalFilter, RENTAL_QUERY);
    return;
  }
  const rlView = e.target.closest('[data-rlisting]');
  if (rlView) { location.hash = '#/rental/' + rlView.dataset.rlisting; return; }
  const rlAct = e.target.closest('[data-rlaction]');
  if (rlAct) { openModal(rlActionModal(rlAct.dataset.lid, rlAct.dataset.rlaction)); return; }
  const slFilter = e.target.closest('[data-service-filter]');
  if (slFilter) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadServiceListings(slFilter.dataset.serviceFilter, SERVICE_QUERY);
    return;
  }
  const slView = e.target.closest('[data-slisting]');
  if (slView) { location.hash = '#/services/' + slView.dataset.slisting; return; }
  const slAct = e.target.closest('[data-slaction]');
  if (slAct) { openModal(slActionModal(slAct.dataset.lid, slAct.dataset.slaction)); return; }
  const crApprove = e.target.closest('[data-catreq-approve]');
  if (crApprove) {
    crApprove.disabled = true;
    submitCatReqAction(crApprove.dataset.catreqApprove, 'approve', Number(crApprove.dataset.ver))
      .then(() => loadServiceListings())
      .catch(err => { alert(err?.message); crApprove.disabled = false; });
    return;
  }
  const crReject = e.target.closest('[data-catreq-reject]');
  if (crReject) { openModal(catReqRejectModal(crReject.dataset.catreqReject, Number(crReject.dataset.ver))); return; }
  const bell = e.target.closest('.bell-btn');
  if (bell) { toggleNotifPanel(); return; }
  const rbFilter = e.target.closest('[data-rb-filter]');
  if (rbFilter) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadRentalBookings(rbFilter.dataset.rbFilter, RBOOKING_QUERY);
    return;
  }
  const rbView = e.target.closest('[data-rbooking]');
  if (rbView) { location.hash = '#/rental-bookings/' + rbView.dataset.rbooking; return; }
  const rbCursor = e.target.closest('[data-rb-cursor]');
  if (rbCursor) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadRentalBookings(RBOOKING_FILTER, RBOOKING_QUERY, rbCursor.dataset.rbCursor);
    return;
  }
  const uTab = e.target.closest('[data-user-tab]');
  if (uTab) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadUsers(uTab.dataset.userTab, USER_QUERY);
    return;
  }
  const uView = e.target.closest('[data-uview]');
  if (uView) { loadUserDetail(uView.dataset.uview); return; }
  const uAct = e.target.closest('[data-uaction]');
  if (uAct) { openModal(uActionModal(uAct.dataset.uid, uAct.dataset.uaction)); return; }
  const rTab = e.target.closest('[data-ride-tab]');
  if (rTab) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadRides(rTab.dataset.rideTab, RIDE_QUERY);
    return;
  }
  const lTab = e.target.closest('[data-log-tab]');
  if (lTab && LOG_DATA) { vLogistics({ ...LOG_DATA, tab: lTab.dataset.logTab }); LOG_TAB = lTab.dataset.logTab; return; }
  if (lTab) { loadLogistics(lTab.dataset.logTab, LOG_QUERY); return; }
  const rExport = e.target.closest('[data-ride-export]');
  if (rExport) {
    e.preventDefault();
    exportRidesPdf([rExport.dataset.rideExport]).catch(err => alert(err?.message || 'Export failed'));
    return;
  }
  if (e.target.closest('#rides-export-sel')) {
    exportRidesPdf([...RIDE_SEL]).catch(err => alert(err?.message || 'Export failed'));
    return;
  }
  if (e.target.closest('#log-export-sel')) {
    exportRidesPdf([...LOG_SEL]).catch(err => alert(err?.message || 'Export failed'));
    return;
  }
  const rView = e.target.closest('[data-rview]');
  if (rView && !e.target.closest('[data-nodetail]')) { loadRideDetail(rView.dataset.rview); return; }
  const pOff = e.target.closest('[data-prule-off]');
  if (pOff) {
    const [city, cat] = pOff.dataset.pruleOff.split('/');
    submitPricingRule(city, cat, { active: false }).then(loadPricing).catch(err => alert(err?.message));
    return;
  }
  const pOn = e.target.closest('[data-prule-on]');
  if (pOn) {
    const [city, cat] = pOn.dataset.pruleOn.split('/');
    submitPricingRule(city, cat, { active: true }).then(loadPricing).catch(err => alert(err?.message));
    return;
  }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'login-form') { e.preventDefault(); doLogin(); }
  if (e.target.id === 'pw-change-form') {
    e.preventDefault();
    submitPasswordChange(e.target.querySelector('[type=submit]'));
    return;
  }
  if (e.target.id === 'op-create-form') { e.preventDefault(); submitOpCreate(e.target.querySelector('[type=submit]')); }
  if (e.target.id === 'op-edit-form') { e.preventDefault(); submitOpEdit(e.target.dataset.uid, e.target.querySelector('[type=submit]')); }
  if (e.target.id === 'driver-search') {
    e.preventDefault();
    loadDrivers(DRIVER_FILTER, document.getElementById('driver-q').value.trim(),
      document.getElementById('driver-role')?.value || '',
      document.getElementById('driver-cat')?.value || '');
  }
  if (e.target.id === 'dedit-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const prefCats = document.getElementById('dedit-prefcats').value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    OraApi.apiFetch(`/v1/admin/drivers/${f.dataset.did}`, {
      method: 'PATCH',
      body: JSON.stringify({
        homeCity: document.getElementById('dedit-city').value.trim() || undefined,
        vehicleCategory: document.getElementById('dedit-cat').value,
        preferredCategories: prefCats.length ? prefCats : undefined,
        womenOnly: document.getElementById('dedit-womenonly').checked,
      }),
    }).then(() => { closeModal(); loadDriverReview(f.dataset.did); })
      .catch(err => { openModal(dEditModal({ ...CURRENT_DRIVER, driverId: f.dataset.did }, err?.message)); });
  }
  if (e.target.id === 'daction-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    submitDriverAction(f.dataset.did, f.dataset.action, Number(f.dataset.ver), document.getElementById('daction-text')?.value.trim())
      .then(() => { closeModal(); loadDriverReview(f.dataset.did); })
      .catch(err => { openModal(dActionModal(f.dataset.did, f.dataset.action, err?.message)); });
  }
  if (e.target.id === 'vendor-search') {
    e.preventDefault();
    loadVendors(VENDOR_FILTER, document.getElementById('vendor-q').value.trim(),
      document.getElementById('vendor-kind')?.value || '');
  }
  if (e.target.id === 'vaction-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    submitVendorAction(f.dataset.vid, f.dataset.action, Number(f.dataset.ver), document.getElementById('vaction-text')?.value.trim())
      .then(() => { closeModal(); loadVendorDetail(f.dataset.vid); })
      .catch(err => { openModal(vActionModal(f.dataset.vid, f.dataset.action, err?.message)); });
  }
  if (e.target.id === 'vedit-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const areas = document.getElementById('vedit-areas').value.split(',').map(s => s.trim()).filter(Boolean);
    const body = {};
    const name = document.getElementById('vedit-name').value.trim();
    const biz = document.getElementById('vedit-biz').value.trim();
    const city = document.getElementById('vedit-city').value.trim();
    if (name) body.displayName = name;
    if (biz !== (CURRENT_VENDOR?.businessName || '')) body.businessName = biz || null;
    if (city) body.city = city;
    if (areas.length) body.serviceAreas = areas;
    OraApi.apiFetch(`/v1/admin/vendors/${f.dataset.vid}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }).then(() => { closeModal(); loadVendorDetail(f.dataset.vid); })
      .catch(err => { openModal(vEditModal({ ...CURRENT_VENDOR, vendorId: f.dataset.vid }, err?.message)); });
  }
  if (e.target.id === 'slaction-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    submitServiceAction(f.dataset.lid, f.dataset.action, Number(f.dataset.ver), document.getElementById('slaction-text')?.value.trim())
      .then(() => { closeModal(); loadServiceListingDetail(f.dataset.lid); })
      .catch(err => { openModal(slActionModal(f.dataset.lid, f.dataset.action, err?.message)); });
  }
  if (e.target.id === 'catreq-reject-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    submitCatReqAction(f.dataset.rid, 'reject', Number(f.dataset.ver), document.getElementById('catreq-reject-text').value.trim())
      .then(() => { closeModal(); loadServiceListings(); })
      .catch(err => { openModal(catReqRejectModal(f.dataset.rid, Number(f.dataset.ver), err?.message)); });
  }
  if (e.target.id === 'service-search') {
    e.preventDefault();
    loadServiceListings(SERVICE_FILTER, document.getElementById('service-q').value.trim());
  }
  if (e.target.id === 'rental-search') {
    e.preventDefault();
    loadRentalListings(RENTAL_FILTER, document.getElementById('rental-q').value.trim());
  }
  if (e.target.id === 'rbooking-search') {
    e.preventDefault();
    loadRentalBookings(RBOOKING_FILTER, document.getElementById('rbooking-q').value.trim());
  }
  if (e.target.id === 'rlaction-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    submitRentalAction(f.dataset.lid, f.dataset.action, Number(f.dataset.ver), document.getElementById('rlaction-text')?.value.trim())
      .then(() => { closeModal(); loadRentalListingDetail(f.dataset.lid); })
      .catch(err => { openModal(rlActionModal(f.dataset.lid, f.dataset.action, err?.message)); });
  }
  if (e.target.id === 'user-search') {
    e.preventDefault();
    loadUsers(USER_TAB, document.getElementById('user-q').value.trim());
  }
  if (e.target.id === 'uaction-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const days = document.getElementById('uaction-days')?.value;
    submitUserAction(f.dataset.uid, f.dataset.action, document.getElementById('uaction-text')?.value.trim(), days ? Number(days) : undefined, document.getElementById('uaction-alsodriver')?.checked === true)
      .then(async () => { closeModal(); await loadUsers(USER_TAB, USER_QUERY); loadUserDetail(f.dataset.uid); })
      .catch(err => { openModal(uActionModal(f.dataset.uid, f.dataset.action, err?.message)); });
  }
  if (e.target.id === 'ride-search') {
    e.preventDefault();
    loadRides(RIDE_TAB, document.getElementById('ride-q').value.trim());
  }
  if (e.target.id === 'log-search') {
    e.preventDefault();
    loadLogistics(LOG_TAB, document.getElementById('log-q').value.trim());
  }
  if (e.target.id === 'ride-cancel-form') {
    // Cancel affordance removed — rides/logistics pages are records, not ops.
    // The backend force-cancel endpoint remains for emergency API use.
    e.preventDefault();
  }
  if (e.target.classList && e.target.classList.contains('walletfee-form')) {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const key = f.dataset.feeKey;
    const points = Number(new FormData(f).get(key));
    OraApi.apiFetch('/v1/admin/wallet-config', {
      method: 'PUT',
      body: JSON.stringify({ [key]: points }),
    })
      .then(() => loadPricing())
      .catch(err => { alert(err?.message || 'Failed to update the listing fee.'); btn.disabled = false; });
  }
  if (e.target.id === 'commissionbps-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const fd = new FormData(f);
    const commissionBps = {};
    for (const role of ['driver', 'cargo']) {
      commissionBps[role] = Math.round(Number(fd.get(role)) * 100);
    }
    OraApi.apiFetch('/v1/admin/wallet-config', {
      method: 'PUT',
      body: JSON.stringify({ commissionBps }),
    })
      .then(() => loadPricing())
      .catch(err => { alert(err?.message || 'Failed to update commissions.'); btn.disabled = false; });
  }
  if (e.target.id === 'minonlinebal-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const rs = Number(new FormData(f).get('minOnlineBalanceRs'));
    OraApi.apiFetch('/v1/admin/wallet-config', {
      method: 'PUT',
      body: JSON.stringify({ minOnlineBalanceMinor: Math.round(rs * 100) }),
    })
      .then(r => {
        const swept = r?.data?.sweptOfflineDrivers ?? 0;
        if (swept > 0) {
          alert(`${swept} driver/partner account(s) below the new minimum were taken offline.`);
        }
        loadPricing();
      })
      .catch(err => { alert(err?.message || 'Failed to update the minimum online balance.'); btn.disabled = false; });
  }
  if (e.target.id === 'prule-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    const fd = new FormData(f);
    // Create mode resolves city/category from inputs; edit mode from the row.
    const city = (f.dataset.create ? String(fd.get('_city') || '').trim() : f.dataset.city).toLowerCase();
    const cat = (f.dataset.create
      ? String(fd.get('_cat') || '').trim()
      : f.dataset.cat).toLowerCase();
    if (!city || !cat) { alert('City and category are required.'); return; }
    btn.disabled = true;
    const body = {};
    for (const [k, v] of fd.entries()) {
      if (k.startsWith('_') || v === '') continue;
      body[k] = Number(v);
    }
    submitPricingRule(city, cat, body)
      .then(() => loadPricing())
      .catch(err => alert(err?.message || 'Failed to save rule.'))
      .finally(() => { btn.disabled = false; });
  }
});

window.addEventListener('hashchange', render);
// Filters auto-apply: dropdowns fire immediately on change; text inputs
// (search + city) apply after a short debounce so typing isn't interrupted
// by a re-render per keystroke. Because the re-render rebuilds the DOM, the
// focused element is recreated — focus and caret are restored via a
// one-shot mutation observer armed before the submit.
function armFocusRestore(inputId, caret) {
  const app = document.getElementById('app');
  if (!app) return;
  const obs = new MutationObserver(() => {
    const el = document.getElementById(inputId);
    if (el) {
      obs.disconnect();
      el.focus();
      try { el.setSelectionRange(caret, caret); } catch (_) {}
    }
  });
  obs.observe(app, { childList: true, subtree: true });
  setTimeout(() => obs.disconnect(), 5000);
}

let _searchDebounceTimer = null;
document.addEventListener('input', e => {
  // Selects fire input AND change — the change listener handles them, so
  // they must not also arm the debounce (would double-submit).
  if (e.target.tagName === 'SELECT') return;
  const form = e.target.closest?.('form.search-row');
  if (!form) return;
  clearTimeout(_searchDebounceTimer);
  const inputId = e.target.id;
  const caret = e.target.selectionStart ?? 0;
  _searchDebounceTimer = setTimeout(() => {
    armFocusRestore(inputId, caret);
    form.requestSubmit();
  }, 500);
});

document.addEventListener('change', e => {
  // Booking-record selection checkboxes — update the export bar count.
  const rc = e.target.closest?.('[data-ride-check]');
  if (rc) {
    rc.checked ? RIDE_SEL.add(rc.dataset.rideCheck) : RIDE_SEL.delete(rc.dataset.rideCheck);
    const bar = document.getElementById('rides-export-sel');
    if (bar) {
      bar.disabled = !RIDE_SEL.size;
      bar.innerHTML = `${I.download} Export selected${RIDE_SEL.size ? ` (${RIDE_SEL.size})` : ''}`;
    }
    return;
  }
  const lc = e.target.closest?.('[data-log-check]');
  if (lc) {
    lc.checked ? LOG_SEL.add(lc.dataset.logCheck) : LOG_SEL.delete(lc.dataset.logCheck);
    const bar = document.getElementById('log-export-sel');
    if (bar) {
      bar.disabled = !LOG_SEL.size;
      bar.innerHTML = `${I.download} Export selected${LOG_SEL.size ? ` (${LOG_SEL.size})` : ''}`;
    }
    return;
  }
  if (e.target.id === 'rides-check-all') {
    document.querySelectorAll('[data-ride-check]').forEach(cb => {
      cb.checked = e.target.checked;
      e.target.checked ? RIDE_SEL.add(cb.dataset.rideCheck) : RIDE_SEL.delete(cb.dataset.rideCheck);
    });
    const bar = document.getElementById('rides-export-sel');
    if (bar) {
      bar.disabled = !RIDE_SEL.size;
      bar.innerHTML = `${I.download} Export selected${RIDE_SEL.size ? ` (${RIDE_SEL.size})` : ''}`;
    }
    return;
  }
  if (e.target.id === 'log-check-all') {
    document.querySelectorAll('[data-log-check]').forEach(cb => {
      cb.checked = e.target.checked;
      e.target.checked ? LOG_SEL.add(cb.dataset.logCheck) : LOG_SEL.delete(cb.dataset.logCheck);
    });
    const bar = document.getElementById('log-export-sel');
    if (bar) {
      bar.disabled = !LOG_SEL.size;
      bar.innerHTML = `${I.download} Export selected${LOG_SEL.size ? ` (${LOG_SEL.size})` : ''}`;
    }
    return;
  }
  // Any <select> inside a search-row applies its filter immediately —
  // waiting for an explicit submit made dropdowns feel dead.
  if (e.target.tagName === 'SELECT' && e.target.closest?.('form.search-row')) {
    if (e.target.id === 'driver-role') {
      // Category options depend on driver type — a ride category must not
      // linger into a logistics filter (and vice versa).
      const cat = document.getElementById('driver-cat');
      if (cat) cat.value = '';
    }
    e.target.closest('form.search-row').requestSubmit();
    return;
  }
});
render();
