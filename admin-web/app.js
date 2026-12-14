/* ORA Admin — static UI matching approved design mocks. Demo data only. */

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
    ${I.chevR.replace('width="2.4"', 'width="2"').replace('<svg', '<svg class="chev-right"')}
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
  const opRole = (op?.role || 'operator').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  document.getElementById('app').innerHTML = `
    <aside class="sidebar">
      <div class="brand"><img class="brand-logo" src="assets/ora-logo.png?v=4" alt="ORA"><span class="brand-sub">Admin</span></div>
      <nav class="nav">
        ${NAV.map(n => `<button class="nav-item ${n.id === activeId ? 'active' : ''}" data-nav="${n.id}">${n.icon}<span>${n.label}</span></button>`).join('')}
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
const DRIVER_CATEGORIES = ['zip', 'trio', 'easy', 'breeze', 'premium', 'executive'];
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
      <select id="driver-avail" class="filter-btn" style="padding:10px 12px;min-width:140px">
        <option value="">Any availability</option>
        <option value="online" ${data.avail === 'online' ? 'selected' : ''}>Online</option>
        <option value="offline" ${data.avail === 'offline' ? 'selected' : ''}>Offline</option>
      </select>
      <select id="driver-cat" class="filter-btn" style="padding:10px 12px;min-width:130px">
        <option value="">Any category</option>
        ${DRIVER_CATEGORIES.map(c => `<option value="${c}" ${data.cat === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
      <input id="driver-city" class="filter-btn" style="padding:10px 12px;min-width:110px" placeholder="City" value="${esc(data.city || '')}">
    </form>`;

  const rows = data.drivers.map(d => {
    const ini = (d.fullName || '?').trim()[0]?.toUpperCase() || '?';
    return `<tr data-review="${esc(d.driverId)}" style="cursor:pointer">
      <td><div class="user-cell"><div class="avatar-fallback" style="background:linear-gradient(135deg,#fb8c3c,#f97316);width:34px;height:34px;font-size:12px">${esc(ini)}</div><div><div class="cell-name">${esc(d.fullName)}</div><div class="cell-id">${esc(d.driverId.slice(0, 12))}…</div></div></div></td>
      <td class="muted">${esc(d.phone || '—')}</td>
      <td class="muted">${d.submittedAt ? timeAgo(d.submittedAt) : '—'}</td>
      <td>${driverPill(d.status)}</td>
      <td><button class="btn btn-review" data-review="${esc(d.driverId)}">Review ${I.chevR.replace('<svg', '<svg style="width:12px;height:12px"')}</button></td>
    </tr>`;
  }).join('');

  const table = `
    <div class="card">
      ${data.drivers.length === 0
        ? emptyBlock(data.filter === 'pending' ? 'No pending reviews' : 'No drivers found', data.filter === 'pending' ? 'Driver applications awaiting review will appear here.' : 'Try a different filter or search.')
        : `<table>
        <thead><tr><th>Driver</th><th>Phone</th><th>Submitted</th><th>Status</th><th>Action</th></tr></thead>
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
        ${d.activeRideId ? `<div class="p-line">${I.car}<span>Active Ride: ${esc(d.activeRideId.slice(0, 8))}…</span></div>` : ''}
        ${(d.preferredCategories || []).length ? `<div class="p-line">${I.layers}<span>Categories: ${esc(d.preferredCategories.join(', '))}</span></div>` : ''}
      </div>
      <div class="profile-metrics">
        <div class="pm">${I.car}<div class="pmv">${fmtNum(d.totalRides)}</div><div class="pml">Total Rides</div></div>
        <div class="pm">${I.star}<div class="pmv">${d.rating != null ? d.rating.toFixed(1) : '—'}</div><div class="pml">Rating</div></div>
        <div class="pm">${I.clock}<div class="pmv">${onPlatform}</div><div class="pml">On Platform</div></div>
      </div>
    </div>`;

  const vehicle = `
    <div class="card section-card"><h4>Vehicle Details</h4>
      <div class="vehicle-grid">
        <svg class="vehicle-img" viewBox="0 0 130 74" preserveAspectRatio="xMidYMid slice">
          <rect width="130" height="74" fill="#eee4d9"/>
          <path d="M18 52c5-11 12-17 24-19l34-7c10-2 18 2 23 11l6 12 12 2c5 1 8 4 8 9v3H14v-4c0-3 2-6 4-7z" fill="#fff"/>
          <circle cx="42" cy="61" r="8" fill="#3a2c22"/><circle cx="42" cy="61" r="3.5" fill="#94837a"/>
          <circle cx="94" cy="61" r="8" fill="#3a2c22"/><circle cx="94" cy="61" r="3.5" fill="#94837a"/>
        </svg>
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
    <div class="card section-card"><h4>Ratings Received</h4><div id="driver-ratings"><div class="muted" style="padding:14px">Loading…</div></div></div>
    <div class="card section-card"><h4>Internal Notes</h4>
      ${(d.notes || []).length === 0 ? '<div class="muted" style="padding:10px 0">No notes yet.</div>' : ''}
      ${(d.notes || []).map(n => `<div class="note-box" style="margin-bottom:8px"><div class="note-head"><div class="nh-left">${I.note} ${esc((n.createdBy || '').slice(0, 8))}…</div><div class="nh-time">${n.createdAt ? timeAgo(n.createdAt) : ''}</div></div><div class="note-text">${esc(n.body)}</div></div>`).join('')}
      <form id="driver-note-form" data-did="${esc(id)}" style="margin-top:10px;display:flex;gap:8px">
        <input id="driver-note-text" placeholder="Add an internal note…" maxlength="2000" required style="flex:1;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9">
        <button class="btn btn-primary" type="submit">Add Note</button>
      </form>
    </div>`;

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
        ${d.availabilityState === 'online' ? `<button class="btn btn-outline" data-daction="force-offline" data-did="${esc(id)}">${I.info} Force Offline</button>` : ''}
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
      <input id="vendor-city" class="filter-btn" style="padding:10px 12px;min-width:110px" placeholder="City" value="${esc(data.city || '')}">
    </form>`;

  const rows = data.vendors.map(v => {
    const ini = (v.displayName || '?').trim()[0]?.toUpperCase() || '?';
    return `<tr data-vvendor="${esc(v.vendorId)}" style="cursor:pointer">
      <td><div class="user-cell"><div class="avatar-fallback" style="background:linear-gradient(135deg,#fb8c3c,#f97316);width:34px;height:34px;font-size:12px">${esc(ini)}</div><div><div class="cell-name">${esc(v.displayName)}</div><div class="cell-id">${esc(v.vendorId.slice(0, 16))}…</div></div></div></td>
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

  const docLabels = { cnicFront: 'CNIC Front', cnicBack: 'CNIC Back', servicePhoto: 'Service Photo', businessLicense: 'Business License', ownershipDocument: 'Ownership Document', propertyPhoto: 'Property Photo', hostPhoto: 'Host Photo' };
  const docKeys = Object.keys(docLabels).filter(k => d.documents && d.documents[k]);
  const docsHtml = docKeys.length
    ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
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
      <td><b title="${esc(r.rideId)}">${esc(r.rideId.slice(0, 8))}…</b></td>
      <td><span class="cell-name" style="font-size:12.5px">${esc(r.passenger)}</span></td>
      <td>${r.driver ? `<span class="cell-name" style="font-size:12.5px">${esc(r.driver)}</span>` : '<span class="muted">—</span>'}</td>
      <td class="muted">${esc(r.serviceType)}${r.category ? ' · ' + esc(r.category) : ''}</td>
      <td><b>${fareText(r.fareAmount, r.fareCurrency)}</b></td>
      <td>${ridePill(r.bucket, r.state)}</td>
      <td style="color:#cbb8a5">${chev()}</td>
    </tr>`).join('');

  const table = `
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">${tabs}</div>
      ${search}
      <div class="card">
        ${data.items.length ? `<table>
          <thead><tr><th>Ride ID</th><th>User</th><th>Driver</th><th>Type</th><th>Fare</th><th>Status</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>` : emptyBlock('No rides found', 'Try a different filter or search.')}
      </div>
    </div>`;

  shell('<h1>Rides</h1><p>Monitor and manage all ride requests</p>', '', 'rides',
    heroPhoto('hero-rides.png') +
    stats +
    `<div class="list-detail">${table}<div class="card detail-panel" id="ride-detail"><div class="muted" style="padding:20px;text-align:center">Select a ride to view details</div></div></div>`);
}

function rideDetailPanel(d) {
  const person = (p, label, icon) => p
    ? `<div class="dp-line dp-pair"><span style="display:flex;align-items:center;gap:11px">${icon}<span class="lbl" style="width:auto">${label}</span></span><span class="pair-person"><b>${esc(p.name)}</b><span class="cell-id">${esc(p.uid.slice(0, 10))}…</span></span></div>`
    : `<div class="dp-line dp-pair"><span style="display:flex;align-items:center;gap:11px">${icon}<span class="lbl" style="width:auto">${label}</span></span><span class="muted">Unassigned</span></div>`;
  return `
    <button class="dp-close" data-nav-hide="dp">${I.x}</button>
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
      <div class="dp-line">${I.car}<span class="lbl">Type</span><span>${esc(d.serviceType)}${d.category ? ' · ' + esc(d.category) : ''}</span></div>
      <div class="dp-line">${I.tag}<span class="lbl">Fare</span><span><b>${fareText(d.fareAmount, d.fareCurrency)}</b>${d.paymentMethod ? ' · ' + esc(d.paymentMethod) : ''}</span></div>
      <div class="dp-line">${I.cal}<span class="lbl">Requested</span><span>${d.createdAt ? timeAgo(d.createdAt) : '—'}</span></div>
      <div class="dp-line">${I.pin}<span class="lbl">Distance</span><span>${d.distanceKm != null ? esc(String(d.distanceKm.toFixed(1))) + ' km' : '—'}</span></div>
      ${d.cancelledBy ? `<div class="dp-line">${I.x}<span>Cancelled by: ${esc(d.cancelledBy)}${d.cancellationReason ? ' — ' + esc(d.cancellationReason) : ''}</span></div>` : ''}
      <div class="dp-line">${I.pin}<span class="lbl">City</span><span>${esc(d.city || '—')}</span></div>
      ${(d.offers || []).length ? `<div class="dp-line">${I.layers}<span class="lbl">Offers</span><span>${d.offers.length} (${esc([...new Set(d.offers.map(o => o.status))].join(', '))})</span></div>` : ''}
      ${(d.dispatchWaves || []).length ? `<div class="dp-line">${I.activity}<span class="lbl">Dispatch</span><span>${d.dispatchWaves.length} wave(s), ${d.dispatchWaves.reduce((s, w) => s + (w.driverCount || 0), 0)} drivers</span></div>` : ''}
      ${(d.disputes || []).length ? `<div class="dp-line">${I.ban}<span class="lbl">Disputes</span><span>${d.disputes.map(x => esc(x.status || '?')).join(', ')}</span></div>` : ''}
    </div>
    ${(d.events || []).length ? `
      <div class="act-title" style="margin:14px 0 8px">Timeline</div>
      ${d.events.map(e => `<div class="p-line" style="font-size:12px">${I.clock}<span>${esc(e.eventType || '?')} · ${e.occurredAt ? timeAgo(e.occurredAt) : '—'}</span></div>`).join('')}` : ''}
    <div class="dp-actions">
      ${d.cancellable ? `<button class="btn btn-outline-danger" data-ride-cancel="${esc(d.rideId)}">${I.x} Cancel Ride</button>` : ''}
    </div>`;
}

/* ---------- LOGISTICS ---------- */
const BOOKINGS = [
  { id: '#LG56231', type: 'Parcel', user: { name: 'Ali Raza', avatar: 12 }, courier: { name: 'Bilal Ahmed', avatar: 53 }, fare: 'Rs 320', status: 'in-transit', pickup: 'Gulberg III, Lahore', drop: 'DHA Phase 6, Lahore', btype: 'Parcel (Same Day)', booked: 'Today, 10:24 AM', eta: 'Today, 02:30 PM' },
  { id: '#LG56230', type: 'Cargo', user: { name: 'Sara Khan', avatar: 20 }, courier: { name: 'Asad Khan', avatar: 33 }, fare: 'Rs 2,800', status: 'delivered', pickup: 'Model Town, Lahore', drop: 'Faisalabad', btype: 'Cargo (Next Day)', booked: 'Yesterday, 05:15 PM', eta: 'Today, 09:00 AM' },
  { id: '#LG56229', type: 'Parcel', user: { name: 'Hamza Tariq', avatar: 59 }, courier: { name: 'Usman Ali', avatar: 11 }, fare: 'Rs 450', status: 'pending', pickup: 'F-11, Islamabad', drop: 'Blue Area, Islamabad', btype: 'Parcel (Same Day)', booked: 'Today, 11:02 AM', eta: 'Today, 04:00 PM' },
  { id: '#LG56228', type: 'Cargo', user: { name: 'Aiman Ali', avatar: 47 }, courier: null, fare: 'Rs 5,200', status: 'cancelled', pickup: 'Cantt, Lahore', drop: 'Multan', btype: 'Cargo (2-Day)', booked: 'Yesterday, 01:40 PM', eta: '—' },
  { id: '#LG56227', type: 'Parcel', user: { name: 'Fatima Noor', avatar: 45 }, courier: { name: 'Bilal Ahmed', avatar: 53 }, fare: 'Rs 280', status: 'delivered', pickup: 'Gulberg III, Lahore', drop: 'DHA Phase 6, Lahore', btype: 'Parcel (Same Day)', booked: 'Yesterday, 10:05 AM', eta: 'Yesterday, 02:10 PM' },
];

function vLogistics() {
  const stats = `<div class="stats">
    ${statCard(I.package, 'iw-orange', 'Total Bookings', '4,820')}
    ${statCard(I.check, 'iw-green', 'Delivered', '4,120')}
    ${statCard(I.clock, 'iw-clock', 'In Transit', '320')}
    ${statCard(I.x, 'iw-red', 'Cancelled', '260')}
  </div>`;

  const detailPanel = b => `
    <button class="dp-close" data-nav-hide="dp">${I.x}</button>
    <div class="act-title" style="font-size:16px;margin-bottom:8px">Booking ${esc(b.id)}</div>
    ${pill(b.status)}
    <div style="height:14px"></div>
    <div class="dp-route">
      <div class="route-pt"><div class="rl">Pickup</div><div class="rv">${esc(b.pickup)}</div></div>
      <div class="route-pt drop"><div class="rl">Delivery</div><div class="rv">${esc(b.drop)}</div></div>
    </div>
    <div class="dp-lines">
      <div class="dp-line dp-pair"><span style="display:flex;align-items:center;gap:11px">${I.user}<span class="lbl" style="width:auto">Customer</span></span><span class="pair-person">${avatar(b.user)}<b>${esc(b.user.name)}</b></span></div>
      <div class="dp-line dp-pair"><span style="display:flex;align-items:center;gap:11px">${I.bike}<span class="lbl" style="width:auto">Courier</span></span><span class="pair-person">${b.courier ? `${avatar(b.courier)}<b>${esc(b.courier.name)}</b>` : '<span class="muted">Unassigned</span>'}</span></div>
      <div class="dp-line">${I.box}<span class="lbl">Type</span><span>${esc(b.btype)}</span></div>
      <div class="dp-line">${I.tag}<span class="lbl">Fare</span><span><b>${esc(b.fare)}</b></span></div>
      <div class="dp-line">${I.cal}<span class="lbl">Booked</span><span>${esc(b.booked)}</span></div>
      <div class="dp-line">${I.clock}<span class="lbl">Est. Delivery</span><span>${esc(b.eta)}</span></div>
    </div>
    <div class="dp-actions">
      <button class="btn btn-outline-danger">${I.x} Cancel Booking</button>
      <button class="btn btn-primary">Track Delivery ${I.chevR.replace('<svg','<svg style="width:12px;height:12px"')}</button>
    </div>`;
  DETAIL = { find: id => BOOKINGS.find(b => b.id === id), build: detailPanel };

  const table = `<div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">
      <div class="tabs" style="margin-bottom:0">${['All Bookings','Cargo','Parcel','In Transit','Delivered','Cancelled'].map((t,i)=>`<button class="tab ${i===0?'active':''}">${t}</button>`).join('')}</div>
      <button class="dropdown-btn">${I.cal.replace('<svg','<svg style="width:14px;height:14px"')} This Week ${I.chevD.replace('<svg','<svg style="width:13px;height:13px"')}</button>
    </div>
    <div class="search-row">
      <div class="search-box">${I.search}<input placeholder="Search by booking ID, user, driver or tracking no..."></div>
      <button class="filter-btn">${I.filter}</button>
    </div>
    <div class="card">
      ${BOOKINGS.length ? `<table>
        <thead><tr><th>Booking ID</th><th>Type</th><th>User</th><th>Courier</th><th>Fare</th><th>Status</th><th></th></tr></thead>
        <tbody>
          ${BOOKINGS.map(x => `<tr data-detail="${esc(x.id)}">
            <td><b>${esc(x.id)}</b></td>
            <td><span class="type-cell">${x.type === 'Cargo' ? I.truck : I.box}${esc(x.type)}</span></td>
            <td><div class="user-cell">${avatar(x.user)}<span class="cell-name" style="font-size:12.5px">${esc(x.user.name)}</span></div></td>
            <td>${x.courier ? `<div class="user-cell">${avatar(x.courier)}<span class="cell-name" style="font-size:12.5px">${esc(x.courier.name)}</span></div>` : '<span class="muted">—</span>'}</td>
            <td><b>${esc(x.fare)}</b></td>
            <td>${pill(x.status, STATUS_LABEL[x.status] || x.status)}</td>
            <td style="color:#cbb8a5">${chev()}</td>
          </tr>`).join('')}
        </tbody>
      </table>` : emptyBlock('No bookings found')}
    </div>
  </div>`;

  shell('<h1>Logistics</h1><p>Manage parcels, cargo and delivery bookings</p>', '', 'logistics',
    heroPhoto('hero-logistics.png') + stats +
    `<div class="list-detail">${table}<div class="card detail-panel">${detailPanel(BOOKINGS[0])}</div></div>`);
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
      <input id="rental-city" class="filter-btn" style="padding:10px 12px;min-width:110px" placeholder="City" value="${esc(data.city || '')}">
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
      <input id="rbooking-city" class="filter-btn" style="padding:10px 12px;min-width:110px" placeholder="City" value="${esc(data.city || '')}">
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

function vServices(data, catRequests, catalogue, pendingProviders) {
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

  const cats = Array.isArray(catalogue) ? catalogue : [];
  const selCat = cats.find(c => c.id === data.cat);
  const subcats = selCat?.types || selCat?.subcategories || [];
  const catSelect = `
      <select id="service-cat" class="filter-btn" style="padding:10px 12px">
        <option value="">All categories</option>
        ${cats.map(c => `<option value="${esc(c.id)}" ${data.cat === c.id ? 'selected' : ''}>${esc(c.name || c.id)}</option>`).join('')}
      </select>
      <select id="service-subcat" class="filter-btn" style="padding:10px 12px">
        <option value="">All subcategories</option>
        ${subcats.map(t => `<option value="${esc(t.id)}" ${data.subcat === t.id ? 'selected' : ''}>${esc((t.name || t.id).length > 42 ? (t.name || t.id).slice(0, 42) + '…' : (t.name || t.id))}</option>`).join('')}
      </select>`;
  const search = `
    <form class="search-row" id="service-search">
      <div class="search-box">${I.search}<input id="service-q" placeholder="Search by title or listing ID..." value="${esc(data.q || '')}"></div>
      ${catSelect}
      <input id="service-city" class="filter-btn" style="padding:10px 12px;min-width:110px" placeholder="City" value="${esc(data.city || '')}">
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

  const detailPanel = r => `
    <button class="dp-close" data-nav-hide="dp">${I.x}</button>
    <div class="act-title" style="font-size:15px;margin-bottom:10px">Edit Pricing Rule</div>
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:8px">
      <div class="cat-icon">${I.car}</div>
      <div><div class="cell-name">${esc(r.city)} · ${esc(r.category)}</div><div class="cell-id">${esc(r.ruleId)}</div></div>
    </div>
    ${pill(r.active ? 'active' : 'inactive')}
    <div class="cell-id" style="margin-top:6px">version ${esc(r.version || '—')}</div>
    <div style="height:14px"></div>
    <form id="prule-form" data-rule="${esc(r.ruleId)}" data-city="${esc(r.city)}" data-cat="${esc(r.category)}">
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
        ${r.active
          ? `<button type="button" class="btn btn-outline-danger" data-prule-off="${esc(r.city)}/${esc(r.category)}">${I.trash} Deactivate</button>`
          : `<button type="button" class="btn btn-outline" data-prule-on="${esc(r.city)}/${esc(r.category)}">${I.check} Activate</button>`}
        <button type="submit" class="btn btn-primary">${I.check} Update Rule</button>
      </div>
    </form>`;
  DETAIL = { find: id => rules.find(r => r.ruleId === id), build: detailPanel };

  const table = `<div>
    <div class="card" style="padding-bottom:8px">
      <div class="card-head"><div><h3>Ride Pricing Rules</h3><div class="small muted" style="margin-top:4px">Real rules from the pricing engine — changes apply to new fare estimates only</div></div></div>
      ${rules.length ? `<table>
        <thead><tr><th>Rule</th><th>Category</th><th>Base Fare</th><th>Per KM</th><th>Per Min</th><th>Offer Range</th><th>Status</th><th></th></tr></thead>
        <tbody>
          ${rules.map(x => `<tr data-detail="${esc(x.ruleId)}" style="cursor:pointer">
            <td><div class="svc-cell"><div class="cat-icon" style="width:34px;height:34px;border-radius:9px">${I.car}</div><div><div class="cell-name">${esc(x.city)} · ${esc(x.category)}</div><div class="cell-id">${esc(x.ruleId)}</div></div></div></td>
            <td><span class="vtype">${esc(x.category)}</span></td>
            <td><b>${esc(x.baseFare ?? '—')}</b></td><td><b>${esc(x.ratePerKm ?? '—')}</b></td><td><b>${esc(x.ratePerMin ?? '—')}</b></td>
            <td class="muted">${esc(x.offerMinRatio ?? '—')}x – ${esc(x.offerMaxRatio ?? '—')}x</td>
            <td>${pill(x.active ? 'active' : 'inactive')}</td>
            <td class="more-dots">⋮</td>
          </tr>`).join('')}
        </tbody>
      </table>` : emptyBlock('No pricing rules found')}
    </div>
  </div>`;

  // Rental listing publish/edit fee — flat points charge from the shared
  // partner wallet config. 0 disables the fee (publishing stays free).
  const w = data.wallet;
  const rsPerPoint = w ? (w.minorPerPoint || 100) / 100 : 1;
  const feeCard = `<div class="card" style="margin-bottom:16px">
    <div class="card-head"><div><h3>Rental Listing Commission</h3>
      <div class="small muted" style="margin-top:4px">Flat wallet-points fee deducted when a rental vendor publishes a listing or saves an edit — applies to every subsequent operation. Never charged on failed or rejected operations.</div></div></div>
    ${w ? `<form id="walletfee-form" style="display:flex;gap:14px;align-items:flex-end;flex-wrap:wrap;padding:4px 0 8px">
      <div>
        <label class="small muted" for="walletfee-points">Fee per publish / edit (points)</label><br>
        <input id="walletfee-points" name="rentalListingFeePoints" type="number" min="0" max="1000000" step="1" required
          value="${w.rentalListingFeePoints ?? 0}" style="width:140px;padding:8px 10px;border:1px solid #eadfd2;border-radius:9px;font-size:14px">
      </div>
      <div class="small" style="padding-bottom:8px">
        = <b>Rs ${fmtNum(Math.round((w.rentalListingFeePoints ?? 0) * rsPerPoint))}</b> per operation
        <span class="muted">(1 point = Rs ${rsPerPoint})</span>
      </div>
      <button type="submit" class="btn btn-primary">${I.check} Update Fee</button>
      ${(w.rentalListingFeePoints ?? 0) === 0 ? '<span class="small muted" style="padding-bottom:8px">Fee currently disabled — publishing is free.</span>' : ''}
    </form>` : `<div class="muted" style="padding:10px 0">Wallet configuration unavailable — requires the config.read permission.</div>`}
  </div>`;

  shell('<h1>Pricing & Fees</h1><p>Configure fares, commissions, service fees and platform charges</p>', '', 'pricing',
    heroPhoto('hero-pricing.png') + stats + feeCard +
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
function openModal(html) {
  closeModal();
  const div = document.createElement('div');
  div.className = 'modal-overlay';
  div.id = 'modal';
  div.innerHTML = `<div class="modal-card">${html}</div>`;
  document.body.appendChild(div);
}
function closeModal() { document.getElementById('modal')?.remove(); }

let OPERATORS = [];
let ROLES_META = null;

function opModal(op, errMsg, notice) {
  const isEdit = Boolean(op);
  return `
    <div class="modal-head"><h3>${isEdit ? 'Edit Admin' : 'Add Admin'}</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    ${!isEdit ? '<p class="muted" style="font-size:12.5px;margin-bottom:16px">New admins receive an email to set their own password.</p>' : ''}
    ${notice ? `<div class="login-note" style="color:var(--green);font-weight:600">${esc(notice)}</div>` : ''}
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="${isEdit ? 'op-edit-form' : 'op-create-form'}" ${isEdit ? `data-uid="${esc(op.uid)}"` : ''}>
      ${!isEdit ? `
      <div class="form-field" style="margin-bottom:12px"><label>Email <span class="req">*</span></label><input id="op-email" type="email" required placeholder="admin@ora.app"></div>
      <div class="form-field" style="margin-bottom:12px"><label>Display Name</label><input id="op-name" placeholder="e.g. Sara Khan"></div>` : `
      <div class="form-field" style="margin-bottom:12px"><label>Admin</label><input value="${esc(op.displayName || op.email || op.uid)}" disabled></div>`}
      <div class="form-field" style="margin-bottom:12px"><label>Role <span class="req">*</span></label>
        <div class="select-wrap"><select id="op-role" required>
          ${(ROLES_META || []).map(r => `<option value="${r.role}" ${isEdit && op.role === r.role ? 'selected' : ''}>${esc(ROLE_LABEL[r.role]?.[0] || r.role)} — ${r.defaultPermissions.length} permissions</option>`).join('')}
        </select></div>
      </div>
      ${isEdit ? `<div class="form-field" style="margin-bottom:12px"><label>Status</label>
        <div class="select-wrap"><select id="op-status">
          ${['active', 'suspended', 'disabled'].map(s => `<option value="${s}" ${op.status === s ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}
        </select></div></div>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Send Invite'}</button>
      </div>
    </form>`;
}

function vSettings(ops, tab = 'general', data = {}) {
  const me = OraApi.operator();
  const TABS = [
    ['general', 'General'],
    ['admins', 'Admins & Roles'],
    ['permissions', 'Permissions'],
    ['logs', 'Access Logs'],
    ['security', 'Security'],
    ['notifications', 'Notifications'],
  ];
  const tabs = `<div class="stab-bar">${TABS.map(([v, l]) => `<button class="tab ${tab === v ? 'active' : ''}" data-nav="settings/${v}">${l}</button>`).join('')}</div>`;

  /* ---- General: real platform configuration, honestly sourced. ---- */
  const wc = data.walletConfig || null;
  const feeRow = (label, pts) => `
    <div class="p-line">${I.coins}<span class="lbl" style="min-width:170px">${esc(label)}</span><span><b>${pts == null ? '—' : esc(pts) + ' pts'}</b></span></div>`;
  const general = `
    <div class="card mb">
      <div class="card-head"><div><h3>Platform Configuration</h3><div class="small muted" style="margin-top:4px">Live values loaded from the backend — edit fees in Pricing &amp; Fees</div></div></div>
      <div class="info-grid" style="padding:10px 20px 4px">
        <div class="info-item"><div class="ii-ic">${I.gear}</div><div><div class="ii-label">Backend</div><div class="ii-value">${esc((window.ORA_ADMIN_CONFIG && window.ORA_ADMIN_CONFIG.apiBase) || 'http://127.0.0.1:8080')}</div></div></div>
        <div class="info-item"><div class="ii-ic">${I.shield}</div><div><div class="ii-label">Auth mode</div><div class="ii-value">Firebase (local emulator suite)</div></div></div>
        <div class="info-item"><div class="ii-ic">${I.users}</div><div><div class="ii-label">Signed in as</div><div class="ii-value">${esc(me?.email || me?.uid || '—')} (${esc(me?.role || '—')})</div></div></div>
      </div>
    </div>
    <div class="card mb">
      <div class="card-head"><div><h3>Marketplace Fees</h3><div class="small muted" style="margin-top:4px">Current wallet fee configuration — charged on listing publish and edit</div></div><button class="view-all" data-nav="pricing">Edit in Pricing &amp; Fees</button></div>
      <div class="profile-lines" style="padding:6px 20px 16px">
        ${wc == null
          ? '<div class="muted" style="padding:8px 0;font-size:13px">Wallet configuration could not be loaded.</div>'
          : feeRow('Rental listing publish/edit fee', wc.rentalListingFeePoints) +
            feeRow('Services listing publish/edit fee', wc.serviceListingFeePoints) +
            `<div class="p-line">${I.coins}<span class="lbl" style="min-width:170px">Point value</span><span><b>${wc.minorPerPoint == null ? '—' : 'Rs ' + (wc.minorPerPoint / 100)}</b></span></div>` +
            `<div class="muted" style="font-size:12px;padding-top:6px">Rental and Services fees are independent module configuration — changing one never affects the other.</div>`}
      </div>
    </div>`;

  /* ---- Admins & Roles: the real operators management (unchanged behavior). ---- */
  const opRows = (ops || []).map(o => {
    const isSelf = me && o.uid === me.uid;
    const ini = (o.displayName || o.email || 'A').trim()[0].toUpperCase();
    return `<tr>
      <td><div class="user-cell"><div class="avatar-fallback" style="background:linear-gradient(135deg,#fb8c3c,#f97316);width:34px;height:34px;font-size:12px">${esc(ini)}</div><div><div class="cell-name">${esc(o.displayName || o.email || o.uid.slice(0, 8))}</div>${isSelf ? '<div class="cell-id">You</div>' : ''}</div></div></td>
      <td class="muted" style="font-size:12.5px">${esc(o.email || '—')}</td>
      <td>${rolePill(o.role)}</td>
      <td>${pill(o.status === 'active' ? 'active' : o.status === 'suspended' ? 'suspended' : 'inactive')}</td>
      <td class="muted" style="font-size:11.5px">${esc(fmtTs(o.lastSignInAt))}</td>
      <td>${isSelf ? '<span class="muted" style="font-size:11px">—</span>' : `<button class="icon-btn edit" data-op-edit="${esc(o.uid)}">${I.edit}</button><button class="icon-btn danger" data-op-disable="${esc(o.uid)}">${I.trash}</button>`}</td>
    </tr>`;
  }).join('');
  const admins = `
    <div class="card">
      <div class="card-head"><div><h3>Admin Users</h3><div class="small muted" style="margin-top:4px">Manage admin operators and their roles — every mutation is audited</div></div><button class="btn btn-add" data-op-add style="background:transparent;color:var(--orange);border:1.5px solid #f0c9a6;box-shadow:none">${I.plus} Add Admin</button></div>
      ${(ops || []).length === 0
        ? emptyBlock('No admin operators', 'Add the first operator to grant admin access.')
        : `<table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th><th>Action</th></tr></thead>
        <tbody>${opRows}</tbody>
      </table>`}
    </div>`;

  /* ---- Permissions: real RBAC matrix from /v1/admin/meta. ---- */
  const rolesMeta = data.rolesMeta || [];
  const allPerms = [...new Set(rolesMeta.flatMap(r => r.defaultPermissions))].sort();
  const myPerms = new Set(me?.permissions || []);
  const permMatrix = rolesMeta.length === 0
    ? '<div class="muted" style="padding:14px 4px;font-size:13px">Role metadata could not be loaded.</div>'
    : `<div style="overflow-x:auto"><table>
        <thead><tr><th>Permission</th>${rolesMeta.map(r => `<th style="text-align:center">${esc(r.role)}</th>`).join('')}<th style="text-align:center">You</th></tr></thead>
        <tbody>${allPerms.map(perm => `<tr>
          <td style="font-size:12.5px"><code>${esc(perm)}</code></td>
          ${rolesMeta.map(r => `<td style="text-align:center">${r.defaultPermissions.includes(perm) ? '<span style="color:#15803d">✓</span>' : '<span class="muted">—</span>'}</td>`).join('')}
          <td style="text-align:center">${myPerms.has(perm) ? '<span style="color:#15803d;font-weight:700">✓</span>' : '<span class="muted">—</span>'}</td>
        </tr>`).join('')}</tbody>
      </table></div>`;
  const permissions = `
    <div class="card">
      <div class="card-head"><div><h3>Roles &amp; Permissions</h3><div class="small muted" style="margin-top:4px">Enforced server-side on every admin endpoint — read-only reference</div></div></div>
      ${permMatrix}
    </div>`;

  /* ---- Access Logs: the real audit trail. ---- */
  const auditItems = data.auditItems;
  const logsInner = auditItems == null
    ? `<form class="search-row" id="audit-filter" style="padding:0 20px 12px">
        <div class="search-box">${I.search}<input id="audit-target" placeholder="Filter by target ID (listing, vendor, user…)"></div>
          <button class="filter-btn" type="button" data-audit-load>${I.refresh || ''} Load recent</button>
      </form>
      <div class="muted" style="padding:6px 20px 16px;font-size:13px">Load the append-only admin action log — every approval, suspension, config change and operator mutation, with actor and reason.</div>`
    : auditItems.length === 0
      ? `<form class="search-row" id="audit-filter" style="padding:0 20px 12px">
        <div class="search-box">${I.search}<input id="audit-target" placeholder="Filter by target ID (listing, vendor, user…)" value="${esc(data.auditTarget || '')}"></div>
        </form>` + emptyBlock('No audit entries', 'Admin actions appear here as they happen.')
      : `<form class="search-row" id="audit-filter" style="padding:0 20px 12px">
        <div class="search-box">${I.search}<input id="audit-target" placeholder="Filter by target ID (listing, vendor, user…)" value="${esc(data.auditTarget || '')}"></div>
        </form>
      <table><thead><tr><th>Action</th><th>Target</th><th>Actor</th><th>Reason</th><th>When</th></tr></thead>
      <tbody>${auditItems.map(a => `<tr>
        <td style="font-size:12.5px"><code>${esc(a.action || '')}</code></td>
        <td class="muted" style="font-size:12px">${esc(a.targetType || '')}<br><span style="font-size:11px">${esc((a.targetId || '').slice(0, 20))}${(a.targetId || '').length > 20 ? '…' : ''}</span></td>
        <td class="muted" style="font-size:12px">${esc((a.adminUid || '').slice(0, 10))}…<br><span style="font-size:11px">${esc(a.adminRole || '')}</span></td>
        <td class="muted" style="font-size:12px;max-width:220px">${esc(a.reason || '—')}</td>
        <td class="muted" style="font-size:12px">${a.createdAt ? timeAgo(a.createdAt) : '—'}</td>
      </tr>`).join('')}</tbody></table>`;
  const logs = `
    <div class="card">
      <div class="card-head"><div><h3>Access Logs</h3><div class="small muted" style="margin-top:4px">Append-only audit trail — entries cannot be edited or deleted</div></div></div>
      ${logsInner}
    </div>`;

  /* ---- Security: real password change + session info. ---- */
  const security = `
    <div class="card mb">
      <div class="card-head"><div><h3>Change Password</h3><div class="small muted" style="margin-top:4px">Updates your Firebase admin credential immediately</div></div></div>
      <form id="pw-change-form" style="padding:8px 20px 18px;max-width:420px">
        <div class="form-field" style="margin-bottom:12px"><label>New password <span class="req">*</span></label><input id="pw-new" type="password" minlength="8" required autocomplete="new-password" placeholder="At least 8 characters"></div>
        <div class="form-field" style="margin-bottom:14px"><label>Confirm new password <span class="req">*</span></label><input id="pw-confirm" type="password" minlength="8" required autocomplete="new-password"></div>
        <div id="pw-msg"></div>
        <button class="btn btn-primary" type="submit">${I.check} Update Password</button>
      </form>
    </div>
    <div class="card">
      <div class="card-head"><h3>Session</h3></div>
      <div class="profile-lines" style="padding:6px 20px 16px">
        <div class="p-line">${I.user}<span>${esc(me?.email || '—')}</span></div>
        <div class="p-line">${I.shield}<span>${esc(me?.role || '—')} — ${(me?.permissions || []).length} permissions</span></div>
        <div class="p-line">${I.clock}<span>Session tokens expire hourly and refresh automatically while signed in</span></div>
      </div>
    </div>`;

  /* ---- Notifications: full-page real notification stream. ---- */
  const notifs = data.notifications;
  const notifRows = (notifs || []).map(n => `
    <tr${n.read ? '' : ' style="background:#fff7ed"'}>
      <td style="font-size:12.5px"><b>${esc(n.title || n.type || '')}</b>${n.read ? '' : ' <span class="pill pending" style="font-size:10px">new</span>'}</td>
      <td class="muted" style="font-size:12px">${esc(n.module || '—')}</td>
      <td>${notifNavFor(n) ? `<button class="btn btn-review" data-notif-nav="${esc(notifNavFor(n))}">Open</button>` : '<span class="muted" style="font-size:12px">—</span>'}</td>
      <td class="muted" style="font-size:12px">${n.createdAt ? timeAgo(n.createdAt) : '—'}</td>
    </tr>`).join('');
  const notifications = `
    <div class="card">
      <div class="card-head"><div><h3>Notifications</h3><div class="small muted" style="margin-top:4px">New listings, pending edits and review events across modules</div></div><button class="view-all" data-notif-readall>Mark all read</button></div>
      ${notifs == null
        ? '<div class="muted" style="padding:14px 4px;font-size:13px">Loading…</div>'
        : notifs.length === 0
          ? emptyBlock('No notifications', 'New listings and pending edits notify here.')
          : `<table><thead><tr><th>Event</th><th>Module</th><th>Open</th><th>When</th></tr></thead><tbody>${notifRows}</tbody></table>`}
    </div>`;

  const body = { general, admins, permissions, logs, security, notifications }[tab] || general;
  shell('<h1>Settings &amp; Admin Management</h1><p>Platform configuration, admin users, permissions, audit trail and security</p>', '', 'settings',
    heroPhoto('hero-settings.png') + tabs + body);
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
        <div class="form-field" style="text-align:left;margin-bottom:14px"><label>Email <span class="req">*</span></label><input id="login-email" type="email" required autocomplete="username" placeholder="admin@ora.app"></div>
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
    if (page === 'dashboard' || !page) return loadDashboard();
    else if (page === 'drivers' && parts[1]) return loadDriverReview(parts[1]);
    else if (page === 'drivers') return loadDrivers();
    else if (page === 'vendors' && parts[1] === 'pending') return loadVendors('pending');
    else if (page === 'vendors' && parts[1]) return loadVendorDetail(parts[1]);
    else if (page === 'vendors') return loadVendors();
    else if (page === 'rides') return loadRides();
    else if (page === 'logistics') vLogistics();
    else if (page === 'rental' && parts[1]) return loadRentalListingDetail(parts[1]);
    else if (page === 'rental') return loadRentalListings();
    // rental-bookings routes intentionally hidden — contact-only marketplace.
    // Historical booking records and backend endpoints are preserved; the
    // loaders below remain for potential re-enablement.
    else if (page === 'services' && parts[1]) return loadServiceListingDetail(parts[1]);
    else if (page === 'services') return loadServiceListings();
    else if (page === 'pricing') return loadPricing();
    else if (page === 'revenue') return loadRevenue();
    else if (page === 'settings') return loadSettings(parts[1] || 'general');
    else return loadDashboard();
  }, 280);
}

/** Drivers — real directory + review lifecycle. */
let DRIVER_FILTER = 'all';
let DRIVER_QUERY = '';
let CURRENT_DRIVER = null;

let DRIVER_AVAIL = '', DRIVER_CAT = '', DRIVER_CITY = '';

async function loadDrivers(filter = DRIVER_FILTER, q = DRIVER_QUERY, avail = DRIVER_AVAIL, cat = DRIVER_CAT, city = DRIVER_CITY) {
  DRIVER_FILTER = filter; DRIVER_QUERY = q;
  DRIVER_AVAIL = avail; DRIVER_CAT = cat; DRIVER_CITY = city;
  try {
    const params = new URLSearchParams();
    if (filter && filter !== 'all') params.set('status', filter);
    if (q) params.set('q', q);
    if (avail) params.set('availabilityState', avail);
    if (cat) params.set('category', cat);
    if (city) params.set('homeCity', city);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/drivers?${params}`);
    vDrivers({ ...res.data, filter, q, avail, cat, city });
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
      : `<table><thead><tr><th>Ride</th><th>State</th><th>Fare</th><th>Date</th></tr></thead><tbody>${rs.map(r => `
          <tr><td class="cell-id">${esc(r.rideId.slice(0, 12))}…</td><td>${esc(r.state || '—')}</td><td>${r.fareMinor != null ? `${r.currency} ${(r.fareMinor / 100).toFixed(0)}` : '—'}</td><td class="muted">${r.createdAt ? timeAgo(r.createdAt) : '—'}</td></tr>`).join('')}</tbody></table>`;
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
  'force-offline': { title: 'Force Driver Offline', verb: 'Force Offline', cls: 'btn-danger', text: 'Take this driver offline immediately without changing their status. Their geo presence is cleared.', needsText: false },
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
  if (action === 'force-offline') delete body.expectedApplicationVersion;
  await OraApi.apiFetch(`/v1/admin/drivers/${id}/${action}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/** Vendors — real directory + review lifecycle (spec §vendors, D-02). */
let VENDOR_FILTER = 'all';
let VENDOR_QUERY = '';
let VENDOR_KIND = '';
let VENDOR_CITY = '';
let CURRENT_VENDOR = null;

async function loadVendors(filter = VENDOR_FILTER, q = VENDOR_QUERY, kind = VENDOR_KIND, city = VENDOR_CITY) {
  VENDOR_FILTER = filter; VENDOR_QUERY = q; VENDOR_KIND = kind; VENDOR_CITY = city;
  try {
    const params = new URLSearchParams();
    if (filter && filter !== 'all') params.set('status', filter);
    if (kind) params.set('kind', kind);
    if (city) params.set('city', city);
    if (q) params.set('q', q);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/vendors?${params}`);
    vVendors({ ...res.data, filter, q, kind, city });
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
let RENTAL_CITY = '';
let CURRENT_RENTAL = null;

async function loadRentalListings(filter = RENTAL_FILTER, q = RENTAL_QUERY, city = RENTAL_CITY) {
  RENTAL_FILTER = filter; RENTAL_QUERY = q; RENTAL_CITY = city;
  try {
    const params = new URLSearchParams();
    if (filter === 'pending_edit') params.set('pendingEdit', 'true');
    else if (filter && filter !== 'all') params.set('status', filter);
    if (city) params.set('city', city);
    if (q) params.set('q', q);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/rental/listings?${params}`);
    vRentalListings({ ...res.data, filter, q, city });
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
let RBOOKING_CITY = '';

async function loadRentalBookings(filter = RBOOKING_FILTER, q = RBOOKING_QUERY, city = RBOOKING_CITY, cursor = '') {
  RBOOKING_FILTER = filter; RBOOKING_QUERY = q; RBOOKING_CITY = city;
  try {
    const params = new URLSearchParams();
    if (filter && filter !== 'all') params.set('status', filter);
    if (city) params.set('city', city);
    if (q) params.set('q', q);
    if (cursor) params.set('cursor', cursor);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/rental/bookings?${params}`);
    vRentalBookings({ ...res.data, filter, q, city });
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
let SERVICE_CITY = '';
let SERVICE_CAT = '';
let SERVICE_SUBCAT = '';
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

async function loadServiceListings(filter = SERVICE_FILTER, q = SERVICE_QUERY, city = SERVICE_CITY, cat = SERVICE_CAT, subcat = SERVICE_SUBCAT) {
  SERVICE_FILTER = filter; SERVICE_QUERY = q; SERVICE_CITY = city; SERVICE_CAT = cat; SERVICE_SUBCAT = subcat;
  try {
    const params = new URLSearchParams();
    if (filter === 'pending_edit') params.set('pendingEdit', 'true');
    else if (filter && filter !== 'all') params.set('status', filter);
    if (q) params.set('q', q);
    if (city) params.set('city', city);
    if (cat) params.set('categoryId', cat);
    if (subcat) params.set('subcategoryId', subcat);
    params.set('limit', '50');
    const [listRes, catRes, regRes] = await Promise.all([
      OraApi.apiFetch(`/v1/admin/services/listings?${params}`),
      OraApi.apiFetch('/v1/admin/services/category-requests').catch(() => null),
      OraApi.apiFetch('/v1/admin/vendors?kind=service&status=pending&limit=20').catch(() => null),
    ]);
    await ensureServicesCatalogue();
    vServices({ ...listRes.data, filter, q, city, cat, subcat }, catRes?.data?.items ?? [], SERVICES_CATALOGUE, regRes?.data?.vendors ?? []);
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
  const panel = document.getElementById('ride-detail');
  if (panel) {
    panel.classList.remove('hidden');
    panel.innerHTML = '<div class="page-load" style="min-height:120px"><div class="spinner"></div></div>';
  }
  try {
    const res = await OraApi.apiFetch(`/v1/admin/rides/${rideId}`);
    const p = document.getElementById('ride-detail');
    if (p) { p.classList.remove('hidden'); p.innerHTML = rideDetailPanel(res.data); }
  } catch (err) {
    if (panel) panel.innerHTML = `<div class="muted" style="padding:20px">${esc(err?.message || 'Failed to load ride.')}</div>`;
  }
}

function rideCancelModal(rideId, errMsg) {
  return `
    <div class="modal-head"><h3>Force-Cancel Ride</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">This cancels the ride as an admin intervention — both parties are notified via the normal cancel flow.</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="ride-cancel-form" data-rid="${esc(rideId)}">
      <div class="form-field" style="margin-bottom:14px"><label>Cancellation reason <span class="req">*</span></label><textarea id="ride-cancel-reason" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-danger">Force-Cancel Ride</button>
      </div>
    </form>`;
}

/** Pricing — real pricingRules + validated upsert. */
let PRICING_RULES_LIVE = [];
async function loadPricing() {
  try {
    const res = await OraApi.apiFetch('/v1/admin/pricing-rules');
    PRICING_RULES_LIVE = res.data.rules;
    let wallet = null;
    try {
      wallet = (await OraApi.apiFetch('/v1/admin/wallet-config')).data;
    } catch (_) { wallet = null; }
    vPricing({ rules: res.data.rules, wallet });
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

/** Settings — real operator list + role catalog. */
async function loadSettings(tab = 'general', extra = {}) {
  try {
    if (!ROLES_META) {
      const meta = await OraApi.apiFetch('/v1/admin/meta');
      ROLES_META = meta.data.roles;
    }
    const data = { rolesMeta: ROLES_META, ...extra };
    if (tab === 'general') {
      try {
        const wc = await OraApi.apiFetch('/v1/admin/wallet-config');
        data.walletConfig = wc.data?.config || wc.data || null;
      } catch { data.walletConfig = null; }
    }
    if (tab === 'notifications') {
      try {
        const n = await OraApi.apiFetch('/v1/admin/notifications?limit=100');
        data.notifications = n.data?.items || n.data?.notifications || [];
      } catch { data.notifications = []; }
    }
    const res = await OraApi.apiFetch('/v1/admin/operators');
    OPERATORS = res.data.operators;
    vSettings(OPERATORS, tab, data);
  } catch (err) {
    vError('settings', err?.message);
  }
}

/** Load the audit log view inside Settings → Access Logs. */
async function loadAuditLog(targetId) {
  try {
    const params = new URLSearchParams();
    params.set('limit', '100');
    if (targetId) params.set('targetId', targetId);
    const res = await OraApi.apiFetch(`/v1/admin/audit?${params}`);
    const items = res.data?.items || res.data?.entries || [];
    vSettings(OPERATORS, 'logs', { rolesMeta: ROLES_META, auditItems: items, auditTarget: targetId || '' });
  } catch (err) {
    openModal(`<h3 style="margin:0 0 10px">Access Logs</h3><div class="small" style="color:#b91c1c">${esc(err?.message || 'Failed to load audit log.')}</div><div class="actions"><button class="btn btn-outline" data-close-modal>Close</button></div>`);
  }
}

function refreshOps() {
  return OraApi.apiFetch('/v1/admin/operators').then(r => { OPERATORS = r.data.operators; vSettings(OPERATORS); });
}

/** Password change — real Firebase credential mutation. Success is only
 * shown after the identity backend confirms; failures surface verbatim. */
async function submitPasswordChange(btn) {
  const msg = document.getElementById('pw-msg');
  const pw = document.getElementById('pw-new')?.value || '';
  const confirm = document.getElementById('pw-confirm')?.value || '';
  if (pw.length < 8) {
    if (msg) msg.innerHTML = '<div class="small" style="color:#b91c1c;margin-bottom:10px">Password must be at least 8 characters.</div>';
    return;
  }
  if (pw !== confirm) {
    if (msg) msg.innerHTML = '<div class="small" style="color:#b91c1c;margin-bottom:10px">Passwords do not match.</div>';
    return;
  }
  btn.disabled = true;
  if (msg) msg.innerHTML = '<div class="small muted" style="margin-bottom:10px">Updating…</div>';
  try {
    await OraApi.changePassword(pw);
    if (msg) msg.innerHTML = '<div class="small" style="color:#15803d;margin-bottom:10px">Password updated — your session continues with the new credential.</div>';
    document.getElementById('pw-new').value = '';
    document.getElementById('pw-confirm').value = '';
  } catch (err) {
    const detail = err?.message || err?.error?.message || 'Password update failed.';
    if (msg) msg.innerHTML = `<div class="small" style="color:#b91c1c;margin-bottom:10px">${esc(String(detail))}</div>`;
  } finally {
    btn.disabled = false;
  }
}

async function submitOpCreate(btn) {
  btn.disabled = true;
  try {
    const res = await OraApi.apiFetch('/v1/admin/operators', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('op-email').value.trim(),
        displayName: document.getElementById('op-name').value.trim() || undefined,
        role: document.getElementById('op-role').value,
      }),
    });
    await refreshOps();
    openModal(opModal(null, null,
      res.data.authUserCreated && res.data.emailSent
        ? `Invite sent — ${res.data.operator.email} will set their own password.`
        : res.data.authUserCreated
          ? 'Account created (invite email could not be sent — share a password reset link manually).'
          : 'Existing account granted admin access.'));
    setTimeout(closeModal, 2600);
  } catch (err) {
    openModal(opModal(null, err?.message));
  }
}

async function submitOpEdit(uid, btn) {
  btn.disabled = true;
  try {
    await OraApi.apiFetch(`/v1/admin/operators/${uid}`, {
      method: 'PATCH',
      body: JSON.stringify({
        role: document.getElementById('op-role').value,
        status: document.getElementById('op-status').value,
      }),
    });
    closeModal();
    await refreshOps();
  } catch (err) {
    openModal(opModal(OPERATORS.find(o => o.uid === uid), err?.message));
  }
}

async function submitOpDisable(uid) {
  try {
    await OraApi.apiFetch(`/v1/admin/operators/${uid}/disable`, { method: 'POST' });
    closeModal();
    await refreshOps();
  } catch (err) {
    closeModal();
    alert(err?.message || 'Failed to disable operator.');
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
        const fresh = await OraApi.apiFetch('/v1/admin/dashboard');
        vDashboard(fresh.data, fin, rep, DASH_DAYS);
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
  if (opAdd) { openModal(opModal(null)); return; }
  const opEdit = e.target.closest('[data-op-edit]');
  if (opEdit) { openModal(opModal(OPERATORS.find(o => o.uid === opEdit.dataset.opEdit))); return; }
  const opDis = e.target.closest('[data-op-disable]');
  if (opDis) {
    const op = OPERATORS.find(o => o.uid === opDis.dataset.opDisable);
    openModal(`
      <div class="modal-head"><h3>Disable Admin</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
      <p style="font-size:13.5px;margin-bottom:16px">Revoke admin access for <strong>${esc(op?.displayName || op?.email || opDis.dataset.opDisable)}</strong>? Their operator record is kept for audit.</p>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button class="btn" data-modal-close>Cancel</button>
        <button class="btn btn-danger" data-op-confirm="${esc(opDis.dataset.opDisable)}">Disable</button>
      </div>`);
    return;
  }
  const opConf = e.target.closest('[data-op-confirm]');
  if (opConf) { submitOpDisable(opConf.dataset.opConfirm); return; }
  const auditLoad = e.target.closest('[data-audit-load]');
  if (auditLoad) { loadAuditLog(document.getElementById('audit-target')?.value.trim()); return; }
  const notifReadAll = e.target.closest('[data-notif-readall]');
  if (notifReadAll) {
    notifReadAll.disabled = true;
    OraApi.apiFetch('/v1/admin/notifications/read', { method: 'POST', body: '{}' })
      .then(() => { refreshNotifBadge(); loadSettings('notifications'); })
      .catch(() => loadSettings('notifications'));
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
    loadVendors(vFilter.dataset.vendorFilter, VENDOR_QUERY, VENDOR_KIND, VENDOR_CITY);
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
    loadRentalListings(rlFilter.dataset.rentalFilter, RENTAL_QUERY, RENTAL_CITY);
    return;
  }
  const rlView = e.target.closest('[data-rlisting]');
  if (rlView) { location.hash = '#/rental/' + rlView.dataset.rlisting; return; }
  const rlAct = e.target.closest('[data-rlaction]');
  if (rlAct) { openModal(rlActionModal(rlAct.dataset.lid, rlAct.dataset.rlaction)); return; }
  const slFilter = e.target.closest('[data-service-filter]');
  if (slFilter) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadServiceListings(slFilter.dataset.serviceFilter, SERVICE_QUERY, SERVICE_CITY, SERVICE_CAT, SERVICE_SUBCAT);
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
    loadRentalBookings(rbFilter.dataset.rbFilter, RBOOKING_QUERY, RBOOKING_CITY);
    return;
  }
  const rbView = e.target.closest('[data-rbooking]');
  if (rbView) { location.hash = '#/rental-bookings/' + rbView.dataset.rbooking; return; }
  const rbCursor = e.target.closest('[data-rb-cursor]');
  if (rbCursor) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadRentalBookings(RBOOKING_FILTER, RBOOKING_QUERY, RBOOKING_CITY, rbCursor.dataset.rbCursor);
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
  const rView = e.target.closest('[data-rview]');
  if (rView) { loadRideDetail(rView.dataset.rview); return; }
  const rCancel = e.target.closest('[data-ride-cancel]');
  if (rCancel) { openModal(rideCancelModal(rCancel.dataset.rideCancel)); return; }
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
  if (e.target.id === 'audit-filter') {
    e.preventDefault();
    loadAuditLog(document.getElementById('audit-target')?.value.trim());
    return;
  }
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
      document.getElementById('driver-avail')?.value || '',
      document.getElementById('driver-cat')?.value || '',
      document.getElementById('driver-city')?.value.trim() || '');
  }
  if (e.target.id === 'driver-note-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    OraApi.apiFetch(`/v1/admin/drivers/${f.dataset.did}/notes`, {
      method: 'POST',
      body: JSON.stringify({ body: document.getElementById('driver-note-text').value.trim() }),
    }).then(() => loadDriverReview(f.dataset.did)).catch(err => { alert(err?.message); btn.disabled = false; });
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
      document.getElementById('vendor-kind')?.value || '',
      document.getElementById('vendor-city')?.value.trim() || '');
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
    const catVal = document.getElementById('service-cat')?.value || '';
    loadServiceListings(SERVICE_FILTER, document.getElementById('service-q').value.trim(), document.getElementById('service-city').value.trim(),
      catVal, document.getElementById('service-subcat')?.value || '');
  }
  if (e.target.id === 'rental-search') {
    e.preventDefault();
    loadRentalListings(RENTAL_FILTER, document.getElementById('rental-q').value.trim(),
      document.getElementById('rental-city')?.value.trim() || '');
  }
  if (e.target.id === 'rbooking-search') {
    e.preventDefault();
    loadRentalBookings(RBOOKING_FILTER, document.getElementById('rbooking-q').value.trim(),
      document.getElementById('rbooking-city')?.value.trim() || '');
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
  if (e.target.id === 'ride-cancel-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    OraApi.apiFetch(`/v1/admin/rides/${f.dataset.rid}/force-cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: document.getElementById('ride-cancel-reason').value.trim() }),
    })
      .then(async () => { closeModal(); await loadRides(RIDE_TAB, RIDE_QUERY); loadRideDetail(f.dataset.rid); })
      .catch(err => { openModal(rideCancelModal(f.dataset.rid, err?.message)); });
  }
  if (e.target.id === 'walletfee-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const points = Number(new FormData(f).get('rentalListingFeePoints'));
    OraApi.apiFetch('/v1/admin/wallet-config', {
      method: 'PUT',
      body: JSON.stringify({ rentalListingFeePoints: points }),
    })
      .then(() => loadPricing())
      .catch(err => { alert(err?.message || 'Failed to update the listing fee.'); btn.disabled = false; });
  }
  if (e.target.id === 'prule-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const body = {};
    for (const [k, v] of new FormData(f).entries()) { if (v !== '') body[k] = Number(v); }
    submitPricingRule(f.dataset.city, f.dataset.cat, body)
      .then(() => loadPricing())
      .catch(err => alert(err?.message || 'Failed to update rule.'))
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
  // Any <select> inside a search-row applies its filter immediately —
  // waiting for an explicit submit made dropdowns feel dead.
  if (e.target.tagName === 'SELECT' && e.target.closest?.('form.search-row')) {
    if (e.target.id === 'service-cat') {
      // Subcategory options depend on the chosen category — reset it so a
      // stale subcategory can never silently filter results.
      const sub = document.getElementById('service-subcat');
      if (sub) sub.value = '';
    }
    e.target.closest('form.search-row').requestSubmit();
    return;
  }
});
render();
