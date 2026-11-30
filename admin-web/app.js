/* ORA Admin — static UI matching approved design mocks. Demo data only. */

const I = {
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

/* ---------- Demo data ---------- */
const DRIVERS = [
  { id: 'D88421', name: 'Usman Ali', phone: '+92 300 1234567', email: 'usman.ali@gmail.com', city: 'Lahore, PK', submitted: 'Today, 10:24 AM', status: 'pending', ver: 'v2', avatar: 11, make: 'Toyota Corolla', year: 2022, plate: 'LEA-1234', color: 'White', cnic: '35202-1234567-8', lic: 'L-1234567', dob: 'Mar 14, 1996', addr: 'Gulberg III, Lahore' },
  { id: 'D88419', name: 'Ayesha Khan', phone: '+92 301 9876543', email: 'ayesha.k@gmail.com', city: 'Lahore, PK', submitted: 'Today, 09:11 AM', status: 'info', ver: 'v1', avatar: 47, make: 'Honda City', year: 2021, plate: 'LEB-9876', color: 'Black', cnic: '35202-7654321-2', lic: 'L-7654321', dob: 'Jun 02, 1998', addr: 'DHA Phase 5, Lahore' },
  { id: 'D88416', name: 'Bilal Ahmed', phone: '+92 301 9876543', email: 'bilal.a@gmail.com', city: 'Karachi, PK', submitted: 'Yesterday, 06:40 PM', status: 'pending', ver: 'v1', avatar: 53, make: 'Suzuki Cultus', year: 2020, plate: 'KHI-2211', color: 'Silver', cnic: '42101-3344556-1', lic: 'K-334455', dob: 'Aug 21, 1994', addr: 'Clifton, Karachi' },
  { id: 'D77320', name: 'Ali Raza', phone: '+92 302 4567890', email: 'ali.raza@gmail.com', city: 'Lahore, PK', submitted: 'Yesterday, 04:18 PM', status: 'pending', ver: 'v1', avatar: 12, make: 'Honda Civic', year: 2023, plate: 'LEA-5566', color: 'Grey', cnic: '35202-9988776-3', lic: 'L-998877', dob: 'Dec 10, 1992', addr: 'Model Town, Lahore' },
  { id: 'D77102', name: 'Hamza Tariq', phone: '+92 300 7654321', email: 'hamza.t@gmail.com', city: 'Islamabad, PK', submitted: 'Jan 20, 2026, 11:03 AM', status: 'info', ver: 'v2', avatar: 59, make: 'Toyota Yaris', year: 2022, plate: 'ISB-8890', color: 'Red', cnic: '61101-1122334-5', lic: 'I-112233', dob: 'Feb 14, 1997', addr: 'F-11, Islamabad' },
];

const USERS = [
  { id: 'U28491', name: 'Ali Raza', role: 'Customer', joined: 'Jan 12, 2026', status: 'active', avatar: 12, phone: '+92 300 1234567', email: 'ali.raza@gmail.com', city: 'Lahore, PK' },
  { id: 'U28472', name: 'Fatima Noor', role: 'Vendor', joined: 'Jan 10, 2026', status: 'active', avatar: 45, phone: '+92 321 9988776', email: 'fatima.n@gmail.com', city: 'Karachi, PK' },
  { id: 'U28463', name: 'Omer Sheikh', role: 'Customer', joined: 'Jan 08, 2026', status: 'restricted', avatar: 33, phone: '+92 333 1122334', email: 'omer.s@gmail.com', city: 'Lahore, PK' },
  { id: 'U28450', name: 'Sara Malik', role: 'Vendor', joined: 'Jan 07, 2026', status: 'active', avatar: 20, phone: '+92 342 6655443', email: 'sara.m@gmail.com', city: 'Islamabad, PK' },
  { id: 'U28398', name: 'Hamza Tariq', role: 'Customer', joined: 'Jan 05, 2026', status: 'active', avatar: 59, phone: '+92 300 7654321', email: 'hamza.t@gmail.com', city: 'Islamabad, PK' },
];

const RIDES = [
  { id: '#R90231', user: { name: 'Ali Raza', avatar: 12 }, driver: { name: 'Usman Ali', avatar: 11 }, type: 'Ride', fare: 'Rs 540', status: 'in-progress', pickup: 'Gulberg III, Lahore', dropoff: 'DHA Phase 6, Lahore', dist: '12.4 KM', req: 'Today, 04:18 PM' },
  { id: '#R90230', user: { name: 'Sara Khan', avatar: 20 }, driver: { name: 'Bilal Ahmed', avatar: 53 }, type: 'Courier', fare: 'Rs 320', status: 'completed', pickup: 'Model Town, Lahore', dropoff: 'Johar Town, Lahore', dist: '8.1 KM', req: 'Today, 02:44 PM' },
  { id: '#R90229', user: { name: 'Hamza Tariq', avatar: 59 }, driver: null, type: 'Logistics', fare: 'Rs 1,800', status: 'cancelled', pickup: 'F-11, Islamabad', dropoff: 'Blue Area, Islamabad', dist: '9.6 KM', req: 'Today, 01:12 PM' },
  { id: '#R90228', user: { name: 'Aiman Ali', avatar: 47 }, driver: { name: 'Asad Khan', avatar: 33 }, type: 'Ride', fare: 'Rs 620', status: 'completed', pickup: 'Cantt, Lahore', dropoff: 'Allama Iqbal Town', dist: '14.2 KM', req: 'Today, 11:36 AM' },
  { id: '#R90227', user: { name: 'Fatima Noor', avatar: 45 }, driver: { name: 'Usman Ali', avatar: 11 }, type: 'Ride', fare: 'Rs 540', status: 'completed', pickup: 'Gulberg III, Lahore', dropoff: 'DHA Phase 6, Lahore', dist: '12.4 KM', req: 'Today, 09:52 AM' },
];

const STATUS_LABEL = { pending: 'Pending', info: 'Info Requested', approved: 'Approved', rejected: 'Rejected', suspended: 'Suspended', active: 'Active', restricted: 'Restricted', 'in-progress': 'In Progress', 'in-transit': 'In Transit', delivered: 'Delivered', completed: 'Completed', cancelled: 'Cancelled', inactive: 'Inactive', open: 'Open', resolved: 'Resolved', refunded: 'Refunded' };
const AVATAR_COLORS = ['#f97316', '#e07b39', '#c96a4b', '#b98a5e', '#8f6f52', '#d97706'];

/* ---------- Helpers ---------- */
const avatarCache = {};
function avatar(person, cls = 'avatar') {
  const seed = encodeURIComponent(person.name || person.id);
  const color = AVATAR_COLORS[(person.id || 'x').charCodeAt(1) % AVATAR_COLORS.length];
  const initials = (person.name || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const n = (person.avatar || 3) % 70;
  return `<div class="${cls}-wrap" style="position:relative;display:inline-flex">
    <img class="${cls}" src="https://i.pravatar.cc/72?img=${n}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">
    <div class="${cls} avatar-fallback" style="display:none;background:${color}">${initials}</div>
  </div>`;
}
function pill(status, text) { return `<span class="pill ${status}">${text || STATUS_LABEL[status] || status}</span>`; }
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
  { id: 'users', label: 'Users', icon: I.users },
  { id: 'logistics', label: 'Logistics', icon: I.truck },
  { id: 'rental', label: 'Rental', icon: I.building },
  { id: 'services', label: 'Services', icon: I.wrench },
  { id: 'categories', label: 'Categories', icon: I.grid },
  { id: 'pricing', label: 'Pricing & Fees', icon: I.tag },
  { id: 'finance', label: 'Finance', icon: I.chart },
  { id: 'disputes', label: 'Disputes', icon: I.shield },
  { id: 'reports', label: 'Reports', icon: I.flag },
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
          <button class="bell-btn">${I.bell}<span class="bell-badge">5</span></button>
          <button class="profile-chip"><div class="profile-avatar">${esc((opName || 'A')[0].toUpperCase())}</div><div><div class="profile-name">${esc(opName)}</div><div class="profile-role">${esc(opRole)}</div></div>${I.chevD.replace('<svg', '<svg class="chev"')}</button>
        </div>
      </div>
      ${bodyHtml}
    </main>`;
  window.scrollTo(0, 0);
}

/* ---------- VIEWS ---------- */
function vDashboard(data) {
  const s = data.summary;
  const stats = `
    <div class="stats">
      ${statCard(I.car, 'iw-orange', 'Total Rides', fmtNum(s.totalRides))}
      ${statCard(I.user, 'iw-orange', 'Active Drivers', fmtNum(s.activeDrivers))}
      ${statCard(I.users, 'iw-orange', 'Total Users', fmtNum(s.totalUsers))}
      ${statCard(I.note, 'iw-orange', 'Open Reviews', fmtNum(s.openReviews))}
    </div>
    <div class="muted" style="font-size:12px;margin:-6px 0 16px">${fmtNum(s.onlineDrivers)} drivers online · ${fmtNum(s.ridesToday)} rides today · outbox backlog ${fmtNum(s.outboxBacklog)} · updated ${timeAgo(data.computedAt)}</div>`;

  const dayMax = Math.max(1, ...data.ridesPerDay.map(p => p.count));
  const chartPts = data.ridesPerDay.map((p, i) => [40 + i * 70, 170 - (p.count / dayMax) * 140]);
  const line = chartPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ');
  const area = line + ` L${chartPts[chartPts.length - 1][0]},170 L40,170 Z`;
  const yTicks = [4, 3, 2, 1, 0].map(i => Math.round((dayMax * i) / 4));
  const chart = `
    <div class="card">
      <div class="card-head"><h3>Rides Overview</h3><span class="muted" style="font-size:12px">Last 7 days</span></div>
      <div class="chart-body">
        <svg class="chart-svg" viewBox="0 0 500 180" preserveAspectRatio="none">
          <defs><linearGradient id="af" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f97316" stop-opacity=".22"/><stop offset="1" stop-color="#f97316" stop-opacity="0"/></linearGradient></defs>
          ${[30, 65, 100, 135, 170].map(y => `<line x1="40" y1="${y}" x2="500" y2="${y}" stroke="#f3e6d8" stroke-width="1"/>`).join('')}
          ${yTicks.map((t, i) => `<text x="8" y="${33 + i * 35}" font-size="9" fill="#b3a596">${fmtNum(t)}</text>`).join('')}
          <path d="${area}" fill="url(#af)"/>
          <path d="${line}" fill="none" stroke="#f97316" stroke-width="2.5" stroke-linecap="round"/>
          ${chartPts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#fff" stroke="#f97316" stroke-width="2.5"/>`).join('')}
          ${data.ridesPerDay.map((p, i) => `<text x="${chartPts[i][0] - 10}" y="180" font-size="9" fill="#b3a596">${esc(p.label)}</text>`).join('')}
        </svg>
      </div>
    </div>`;

  const quick = `
    <div class="card">
      <div class="card-head"><h3>Quick Actions</h3></div>
      <div class="qa-grid">
        ${[['Review Drivers', I.user, 'drivers'], ['Update Pricing', I.tag, 'pricing'], ['Manage Categories', I.layers, 'categories']].map(([l, ic, nav]) => `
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

  const pending = `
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
    `<div class="grid-2">${chart}${quick}</div>` +
    `<div class="grid-2-equal">${activity}${pending}</div>`);
}

const DRIVER_TABS = [['all', 'All Drivers'], ['pending', 'Pending Review'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['suspended', 'Suspended']];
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
      <button class="filter-btn" type="submit">${I.search}</button>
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
        <div class="p-line">${I.layers}<span>Application Version: ${d.applicationVersion}</span></div>
        <div class="p-line">${I.activity}<span>Availability: ${esc(d.availabilityState)}</span></div>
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

  let actions = '';
  if (d.status === 'pending' || d.status === 'under_review' || d.status === 'info_requested') {
    actions = `
      <div class="review-actions">
        <button class="btn btn-outline-danger" data-daction="reject" data-did="${esc(id)}">${I.x} Reject</button>
        <button class="btn btn-outline" data-daction="request-info" data-did="${esc(id)}">${I.info} Request Info</button>
        <button class="btn btn-primary" data-daction="approve" data-did="${esc(id)}">${I.check} Approve</button>
      </div>`;
  } else if (d.status === 'approved') {
    actions = `
      <div class="review-actions">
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
    `<div class="review-grid">${profile}<div>${vehicle}${info}${note}${actions}</div></div>`);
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
      <button class="filter-btn" type="submit">${I.search}</button>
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
      <div class="dp-line">${I.doc2}<span>Rides taken: ${d.counts.ridesAsPassenger}</span></div>
      ${driverLine}${flagLines}
    </div>
    <div class="act-title" style="margin-bottom:10px">Quick Actions</div>
    <div class="dp-actions">
      ${uActionsFor(d.status).map(([a, l, c]) => `<button class="btn ${c}" data-uaction="${a}" data-uid="${esc(d.uid)}">${l}</button>`).join('')}
    </div>`;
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
  return `${currency || 'Rs'} ${fmtNum(amount)}`;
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
      <button class="filter-btn" type="submit">${I.search}</button>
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
    </div>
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
    <div class="act-title" style="font-size:16px;margin-bottom:8px">Booking ${b.id}</div>
    ${pill(b.status)}
    <div style="height:14px"></div>
    <div class="dp-route">
      <div class="route-pt"><div class="rl">Pickup</div><div class="rv">${b.pickup}</div></div>
      <div class="route-pt drop"><div class="rl">Delivery</div><div class="rv">${b.drop}</div></div>
    </div>
    <div class="dp-lines">
      <div class="dp-line dp-pair"><span style="display:flex;align-items:center;gap:11px">${I.user}<span class="lbl" style="width:auto">Customer</span></span><span class="pair-person">${avatar(b.user)}<b>${b.user.name}</b></span></div>
      <div class="dp-line dp-pair"><span style="display:flex;align-items:center;gap:11px">${I.bike}<span class="lbl" style="width:auto">Courier</span></span><span class="pair-person">${b.courier ? `${avatar(b.courier)}<b>${b.courier.name}</b>` : '<span class="muted">Unassigned</span>'}</span></div>
      <div class="dp-line">${I.box}<span class="lbl">Type</span><span>${b.btype}</span></div>
      <div class="dp-line">${I.tag}<span class="lbl">Fare</span><span><b>${b.fare}</b></span></div>
      <div class="dp-line">${I.cal}<span class="lbl">Booked</span><span>${b.booked}</span></div>
      <div class="dp-line">${I.clock}<span class="lbl">Est. Delivery</span><span>${b.eta}</span></div>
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
          ${BOOKINGS.map(x => `<tr data-detail="${x.id}">
            <td><b>${x.id}</b></td>
            <td><span class="type-cell">${x.type === 'Cargo' ? I.truck : I.box}${x.type}</span></td>
            <td><div class="user-cell">${avatar(x.user)}<span class="cell-name" style="font-size:12.5px">${x.user.name}</span></div></td>
            <td>${x.courier ? `<div class="user-cell">${avatar(x.courier)}<span class="cell-name" style="font-size:12.5px">${x.courier.name}</span></div>` : '<span class="muted">—</span>'}</td>
            <td><b>${x.fare}</b></td>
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
const RENTALS = [
  { id: '#RT5631', title: 'DHA Garden Apartment', loc: 'DHA Phase 6, Lahore', vendor: { name: 'Usman Ali', avatar: 11 }, price: 'Rs 55,000', unit: '/ month', status: 'active', img: 'house1', specs: 'Apartment · 3 Beds · 2 Baths · 1,450 sq.ft' },
  { id: '#RT5630', title: 'Gulberg Luxury Flat', loc: 'Gulberg III, Lahore', vendor: { name: 'Sara Khan', avatar: 20 }, price: 'Rs 75,000', unit: '/ month', status: 'active', img: 'house2', specs: 'Apartment · 2 Beds · 2 Baths · 1,100 sq.ft' },
  { id: '#RT5629', title: 'Bahria Town House', loc: 'Bahria Town, Lahore', vendor: { name: 'Bilal Ahmed', avatar: 53 }, price: 'Rs 120,000', unit: '/ month', status: 'pending', img: 'house3', specs: 'House · 5 Beds · 4 Baths · 2,800 sq.ft' },
  { id: '#RT5628', title: 'Pearl Continental Stay', loc: 'Mall Road, Lahore', vendor: { name: 'Hamza Tariq', avatar: 59 }, price: 'Rs 18,000', unit: '/ night', status: 'rejected', img: 'house4', specs: 'Stay · Suite · 1 Bath · 620 sq.ft' },
  { id: '#RT5627', title: 'Office Space – MM Alam', loc: 'MM Alam Road, Lahore', vendor: { name: 'Fatima Noor', avatar: 45 }, price: 'Rs 250,000', unit: '/ month', status: 'active', img: 'house5', specs: 'Commercial · 3,200 sq.ft' },
];

function propImg(seed, cls = 'thumb') {
  return `<img class="${cls}" src="https://picsum.photos/seed/${seed}/120/90" onerror="this.style.display='none'">`;
}

function vRental() {
  const stats = `<div class="stats">
    ${statCard(I.home2, 'iw-orange', 'Total Listings', '2,460')}
    ${statCard(I.check, 'iw-green', 'Active', '1,980')}
    ${statCard(I.clock, 'iw-clock', 'Under Review', '320')}
    ${statCard(I.x, 'iw-red', 'Rejected', '160')}
  </div>`;

  const detailPanel = r => `
    <button class="dp-close" data-nav-hide="dp">${I.x}</button>
    <div class="act-title" style="font-size:15px;margin-bottom:8px">Listing ${r.id}</div>
    ${pill(r.status, r.status === 'pending' ? 'Under Review' : null)}
    <div style="height:12px"></div>
    <div class="gallery">
      ${propImg(r.img, 'gallery-img')}
      <div class="gallery-count">1 / 5</div>
    </div>
    <div class="gallery-thumbs">
      ${[r.img,'house6','house7','house8'].map((s,i)=>propImg(s, 'thumb' + (i===0?' sel':''))).join('')}
    </div>
    <div class="dp-lines">
      <div class="dp-line">${I.home2}<span>${r.title}</span></div>
      <div class="dp-line">${I.pin}<span>${r.loc}</span></div>
      <div class="dp-line">${I.building}<span>${r.specs}</span></div>
      <div class="dp-line">${I.tag}<span><b>${r.price} ${r.unit}</b></span></div>
      <div class="dp-line">${I.user}<span>Vendor: ${r.vendor.name}</span></div>
    </div>
    <div class="dp-actions">
      <button class="btn btn-outline-danger">${I.x} Reject</button>
      <button class="btn btn-primary">${I.check} Approve</button>
    </div>`;
  DETAIL = { find: id => RENTALS.find(r => r.id === id), build: detailPanel };

  const table = `<div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">
      <div class="tabs" style="margin-bottom:0">${['All Listings','Houses','Apartments','Commercial','Stays'].map((t,i)=>`<button class="tab ${i===0?'active':''}">${t}</button>`).join('')}</div>
      <button class="dropdown-btn">${I.cal.replace('<svg','<svg style="width:14px;height:14px"')} This Week ${I.chevD.replace('<svg','<svg style="width:13px;height:13px"')}</button>
    </div>
    <div class="search-row">
      <div class="search-box">${I.search}<input placeholder="Search by listing ID, title, vendor or location..."></div>
      <button class="filter-btn">${I.filter}</button>
    </div>
    <div class="card">
      ${RENTALS.length ? `<table>
        <thead><tr><th>Listing ID</th><th>Property</th><th>Vendor</th><th>Price</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          ${RENTALS.map(x => `<tr data-detail="${x.id}">
            <td><b>${x.id}</b></td>
            <td><div class="svc-cell">${propImg(x.img, 'thumb-sm')}<div><div class="cell-name">${x.title}</div><div class="cell-id">${x.loc}</div></div></div></td>
            <td><div class="user-cell">${avatar(x.vendor)}<span class="cell-name" style="font-size:12.5px">${x.vendor.name}</span></div></td>
            <td><b>${x.price}</b><div class="sub-cell">${x.unit}</div></td>
            <td>${pill(x.status === 'pending' ? 'pending' : x.status, x.status === 'pending' ? 'Under Review' : STATUS_LABEL[x.status])}</td>
            <td><button class="btn btn-view" data-detail="${x.id}">View ${I.chevR.replace('<svg','<svg style="width:12px;height:12px"')}</button></td>
          </tr>`).join('')}
        </tbody>
      </table>` : emptyBlock('No listings found')}
    </div>
  </div>`;

  shell('<h1>Rental</h1><p>Manage property listings, bookings and vendors</p>', '', 'rental',
    heroPhoto('hero-rental.png') + stats +
    `<div class="list-detail">${table}<div class="card detail-panel">${detailPanel(RENTALS[0])}</div></div>`);
}

/* ---------- SERVICES ---------- */
const SERVICES = [
  { id: 'SV78321', title: 'Plumbing Service', provider: { name: 'Usman Ali', avatar: 11 }, rating: '4.8 (320)', cat: 'Home Repair', price: 'Rs 1,500', unit: 'onwards', status: 'active', img: 'plumbing', areas: 'Lahore, DHA, Gulberg', desc: 'Professional plumbing services including leak repair, fittings, and installation.' },
  { id: 'SV78320', title: 'AC Repair & Service', provider: { name: 'Sara Khan', avatar: 20 }, rating: '4.9 (410)', cat: 'Home Repair', price: 'Rs 2,500', unit: 'onwards', status: 'active', img: 'acrepair', areas: 'Lahore', desc: 'AC installation, gas refill and servicing.' },
  { id: 'SV78319', title: 'Home Cleaning', provider: { name: 'Bilal Ahmed', avatar: 53 }, rating: '4.7 (290)', cat: 'Cleaning', price: 'Rs 2,000', unit: 'onwards', status: 'pending', img: 'cleaning', areas: 'DHA, Model Town', desc: 'Deep cleaning for homes and offices.' },
  { id: 'SV78318', title: 'Painting Service', provider: { name: 'Hamza Tariq', avatar: 59 }, rating: '4.8 (260)', cat: 'Home Repair', price: 'Rs 1,800', unit: 'onwards', status: 'active', img: 'painting', areas: 'Lahore', desc: 'Interior & exterior painting.' },
  { id: 'SV78317', title: 'House Moving', provider: { name: 'Fatima Noor', avatar: 45 }, rating: '4.9 (190)', cat: 'Moving', price: 'Rs 8,000', unit: 'onwards', status: 'rejected', img: 'moving', areas: 'All Lahore', desc: 'Complete house shifting service.' },
];

function vServices() {
  const stats = `<div class="stats">
    ${statCard(I.layers, 'iw-orange', 'Total Services', '3,860')}
    ${statCard(I.check, 'iw-green', 'Active', '3,420')}
    ${statCard(I.clock, 'iw-clock', 'Pending Review', '280')}
    ${statCard(I.x, 'iw-red', 'Rejected', '160')}
  </div>`;

  const detailPanel = s => `
    <button class="dp-close" data-nav-hide="dp">${I.x}</button>
    <div class="act-title" style="font-size:15px;margin-bottom:10px">Service Details</div>
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:8px">
      ${propImg(s.img, 'thumb')}
      <div><div class="cell-name">${s.title}</div><div class="cell-id">ID: ${s.id}</div></div>
    </div>
    ${pill(s.status, s.status === 'pending' ? 'Pending Review' : null)}
    <div style="height:12px"></div>
    <div class="dp-lines">
      <div class="dp-line">${I.user}<span class="lbl">Provider</span><span>${s.provider.name}</span></div>
      <div class="dp-line">${I.star}<span class="lbl">Rating</span><span>${s.rating} reviews</span></div>
      <div class="dp-line">${I.grid}<span class="lbl">Category</span><span>${s.cat}</span></div>
      <div class="dp-line">${I.tag}<span class="lbl">Starting Price</span><span><b>${s.price}</b></span></div>
      <div class="dp-line">${I.pin}<span class="lbl">Service Areas</span><span>${s.areas}</span></div>
    </div>
    <div class="desc-block"><b style="font-size:12px;color:#8a7a68">Description</b><br>${s.desc}</div>
    <div style="height:12px"></div>
    <div class="dp-actions">
      <button class="btn btn-outline-danger">${I.x} Unlist</button>
      <button class="btn btn-primary">${I.edit} Edit Listing</button>
    </div>`;
  DETAIL = { find: id => SERVICES.find(s => s.id === id), build: detailPanel };

  const catClass = c => c === 'Cleaning' ? 't-cleaning' : c === 'Moving' ? 't-moving' : 't-home';
  const table = `<div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">
      <div class="tabs" style="margin-bottom:0">${['All Services','Home Repair','Cleaning','Moving','Beauty & Wellness','More ▾'].map((t,i)=>`<button class="tab ${i===0?'active':''}">${t}</button>`).join('')}</div>
      <button class="dropdown-btn">${I.cal.replace('<svg','<svg style="width:14px;height:14px"')} This Week ${I.chevD.replace('<svg','<svg style="width:13px;height:13px"')}</button>
    </div>
    <div class="search-row">
      <div class="search-box">${I.search}<input placeholder="Search by service, provider, location or ID..."></div>
      <button class="filter-btn">${I.filter}</button>
    </div>
    <div class="card">
      ${SERVICES.length ? `<table>
        <thead><tr><th>Service</th><th>Provider</th><th>Category</th><th>Price</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          ${SERVICES.map(x => `<tr data-detail="${x.id}">
            <td><div class="svc-cell">${propImg(x.img, 'thumb-sm')}<div class="svc-info"><div class="cell-name">${x.title}</div><div class="cell-id">ID: ${x.id}</div></div></div></td>
            <td><div class="user-cell">${avatar(x.provider)}<div><div class="cell-name" style="font-size:12.5px">${x.provider.name}</div><div class="rating-sub">${I.star} ${x.rating}</div></div></div></td>
            <td>${pill(catClass(x.cat), x.cat)}</td>
            <td><b>${x.price}</b><div class="sub-cell">${x.unit}</div></td>
            <td>${pill(x.status === 'pending' ? 'pending' : x.status)}</td>
            <td><button class="btn btn-view" data-detail="${x.id}">View ${I.chevR.replace('<svg','<svg style="width:12px;height:12px"')}</button></td>
          </tr>`).join('')}
        </tbody>
      </table>` : emptyBlock('No services found')}
    </div>
  </div>`;

  shell('<h1>Services</h1><p>Manage service providers, listings and categories</p>', '', 'services',
    heroPhoto('hero-services.png') + stats +
    `<div class="list-detail">${table}<div class="card detail-panel">${detailPanel(SERVICES[0])}</div></div>`);
}

/* ---------- CATEGORIES ---------- */
const CATEGORIES = [
  { name: 'Ride (City)', desc: 'On-demand city rides', type: 'Rides', tClass: 't-rides', icon: I.car, items: 3, status: 'active', created: 'Jan 10, 2026', updated: 'Nov 20, 2026' },
  { name: 'Parcel Delivery', desc: 'Small packages & parcels', type: 'Logistics', tClass: 't-logistics', icon: I.box, items: 2, status: 'active', created: 'Jan 10, 2026', updated: 'Nov 18, 2026' },
  { name: 'Apartments', desc: 'Residential rental listings', type: 'Rental', tClass: 't-rental', icon: I.home2, items: 5, status: 'active', created: 'Jan 10, 2026', updated: 'Nov 15, 2026' },
  { name: 'Home Repair', desc: 'Plumbing, electrical, general repair', type: 'Services', tClass: 't-services', icon: I.wrench, items: 8, status: 'active', created: 'Jan 10, 2026', updated: 'Nov 12, 2026' },
  { name: 'Ride (Premium)', desc: 'Comfort & premium vehicles', type: 'Rides', tClass: 't-rides', icon: I.car, items: 2, status: 'inactive', created: 'Jan 10, 2026', updated: 'Nov 08, 2026' },
  { name: 'Cleaning', desc: 'Home & office cleaning services', type: 'Services', tClass: 't-services', icon: I.wrench, items: 4, status: 'active', created: 'Jan 10, 2026', updated: 'Nov 05, 2026' },
];

function vCategories() {
  const stats = `<div class="stats">
    ${statCard(I.layers, 'iw-orange', 'Total Categories', '24')}
    ${statCard(I.check, 'iw-green', 'Active', '20')}
    ${statCard(I.clock, 'iw-clock', 'Inactive', '3')}
    ${statCard(I.x, 'iw-red', 'Archived', '1')}
  </div>`;

  const detailPanel = c => `
    <button class="dp-close" data-nav-hide="dp">${I.x}</button>
    <div class="act-title" style="font-size:15px;margin-bottom:10px">Category Details</div>
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:8px">
      <div class="cat-icon">${c.icon}</div>
      <div><div class="cell-name">${c.name}</div></div>
    </div>
    ${pill(c.status)}
    <div style="height:12px"></div>
    <div class="dp-lines">
      <div class="dp-line">${I.user}<span class="lbl">Type</span><span>${c.type}</span></div>
      <div class="dp-line">${I.grid}<span class="lbl">Total Items</span><span>${c.items}</span></div>
      <div class="dp-line" style="align-items:flex-start"><span class="lbl" style="display:flex;align-items:center;gap:0">${I.layers}</span><span class="desc-block" style="flex:1">${c.desc} within supported locations.</span></div>
      <div class="dp-line">${I.cal}<span class="lbl">Created</span><span>${c.created}</span></div>
      <div class="dp-line">${I.clock}<span class="lbl">Last Updated</span><span>${c.updated}</span></div>
    </div>
    <div class="dp-actions">
      <button class="btn btn-outline-danger">${I.trash} Deactivate</button>
      <button class="btn btn-primary">${I.edit} Edit Category</button>
    </div>`;
  DETAIL = { find: id => CATEGORIES[+id], build: detailPanel };

  const table = `<div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">
      <div class="tabs" style="margin-bottom:0">${['All Categories','Rides','Logistics','Rental','Services'].map((t,i)=>`<button class="tab ${i===0?'active':''}">${t}</button>`).join('')}</div>
      <button class="btn btn-add">${I.plus} Add Category</button>
    </div>
    <div class="search-row">
      <div class="search-box">${I.search}<input placeholder="Search by category name..."></div>
      <button class="filter-btn">${I.filter}</button>
    </div>
    <div class="card">
      ${CATEGORIES.length ? `<table>
        <thead><tr><th>Category</th><th>Type</th><th>Items</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          ${CATEGORIES.map((x,i) => `<tr data-detail="${i}">
            <td><div class="svc-cell"><div class="cat-icon" style="width:36px;height:36px;border-radius:9px">${x.icon}</div><div><div class="cell-name">${x.name}</div><div class="cell-id">${x.desc}</div></div></div></td>
            <td>${pill(x.tClass, x.type)}</td>
            <td>${x.items}</td>
            <td>${pill(x.status)}</td>
            <td><button class="icon-btn edit">${I.edit}</button><button class="icon-btn danger">${I.trash}</button></td>
          </tr>`).join('')}
        </tbody>
      </table>` : emptyBlock('No categories found')}
    </div>
  </div>`;

  shell('<h1>Categories</h1><p>Create, manage and organize all platform categories</p>', '', 'categories',
    heroPhoto('hero-categories.png') + stats +
    `<div class="list-detail">${table}<div class="card detail-panel">${detailPanel(CATEGORIES[0])}</div></div>`);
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
            <td><b>${x.baseFare ?? '—'}</b></td><td><b>${x.ratePerKm ?? '—'}</b></td><td><b>${x.ratePerMin ?? '—'}</b></td>
            <td class="muted">${x.offerMinRatio ?? '—'}x – ${x.offerMaxRatio ?? '—'}x</td>
            <td>${pill(x.active ? 'active' : 'inactive')}</td>
            <td class="more-dots">⋮</td>
          </tr>`).join('')}
        </tbody>
      </table>` : emptyBlock('No pricing rules found')}
    </div>
  </div>`;

  shell('<h1>Pricing & Fees</h1><p>Configure fares, commissions, service fees and platform charges</p>', '', 'pricing',
    heroPhoto('hero-pricing.png') + stats +
    `<div class="list-detail">${table}<div class="card detail-panel"><div class="muted" style="padding:20px;text-align:center">Select a rule to edit</div></div></div>`);
}

/* ---------- Chart helpers ---------- */
function areaChart({ id, pts, labels, yLabels, color = '#f97316', width = 560, height = 180 }) {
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

/* ---------- FINANCE ---------- */
function vFinance(data) {
  const cur = data.currency || 'Rs';
  const money = v => `${cur} ${fmtNum(Math.round(v))}`;
  const moneyCard = (icon, ic, value, label, delta) => `
    <div class="stat-card money">
      <div class="icon-wrap ${ic}">${icon}</div>
      <div class="stat-body">
        <div class="stat-value">${value}</div>
        <div class="label-row"><span class="stat-label">${label}</span>${delta !== null ? `<span class="stat-delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}%</span>` : ''}</div>
      </div>
    </div>`;

  const s = data.stats;
  const stats = `<div class="stats">
    ${moneyCard(I.coins, 'iw-orange', money(s.totalRevenue), 'Total Revenue', s.revenueDeltaPct)}
    ${moneyCard(I.percent, 'iw-orange', money(s.platformCommission), 'Platform Commission', null)}
    ${moneyCard(I.bike, 'iw-orange', money(s.driverPayouts), 'Driver Payouts', null)}
    ${moneyCard(I.file, 'iw-orange', money(s.netEarnings), 'Net Earnings', null)}
  </div>`;

  // 30-day revenue series → SVG points
  const series = data.revenueSeries || [];
  const maxV = Math.max(...series.map(p => p.revenue), 1);
  const pts = series.map((p, i) => {
    const x = 42 + i * ((560 - 60) / Math.max(series.length - 1, 1));
    const y = 140 - (p.revenue / maxV) * 110;
    return [x, Math.round(y)];
  });
  const step = Math.max(1, Math.floor(series.length / 8));
  const labels = series.filter((_, i) => i % step === 0).map(p => p.day.slice(5));
  const yMax = maxV >= 1000 ? `${(maxV / 1000).toFixed(1)}K` : String(Math.ceil(maxV));
  const yLabels = [yMax, Math.ceil(maxV * 0.75), Math.ceil(maxV / 2), Math.ceil(maxV * 0.25), '0'].map(String);
  const revenueChart = `
    <div class="card">
      <div class="card-head"><h3>Revenue Overview</h3></div>
      <div style="padding:0 20px"><span style="font-size:22px;font-weight:800">${money(s.totalRevenue)}</span>
        <span class="stat-delta ${s.revenueDeltaPct >= 0 ? 'up' : 'down'}" style="margin-left:10px">${s.revenueDeltaPct >= 0 ? '▲' : '▼'} ${Math.abs(s.revenueDeltaPct)}% <span class="muted" style="font-weight:500">vs. previous ${data.windowDays} days</span></span></div>
      <div class="chart-body">${areaChart({ id: 'rev', pts, labels, yLabels })}</div>
      <div style="padding:0 20px 14px"><span class="muted" style="font-size:11.5px">${data.ridesInWindow} completed rides in dataset</span></div>
    </div>`;

  const DONUT_COLORS = ['#f97316', '#fb923c', '#fdba74', '#ffedd5', '#9a8f82'];
  const bSegs = (data.breakdown || []).map((b, i) => ({ name: b.name, pct: b.pct, color: DONUT_COLORS[i % DONUT_COLORS.length] }));
  const breakdown = `
    <div class="card mb">
      <div class="card-head"><h3>Revenue Breakdown</h3></div>
      <div class="donut-wrap">
        ${bSegs.length ? donut(bSegs, money(s.totalRevenue), 'Total') : '<div class="muted" style="padding:20px">No revenue yet</div>'}
        <div class="legend">${bSegs.map(x => `<div class="legend-item"><span class="legend-dot" style="background:${x.color}"></span>${esc(x.name)}<span class="lv">${x.pct}%</span></div>`).join('')}</div>
      </div>
    </div>
    <div class="card mb">
      <div class="card-head"><h3>Driver Payouts</h3></div>
      <div class="payout-list">
        ${data.driverPayouts.length ? data.driverPayouts.map(p => `
          <div class="qa-row"><div class="qr-ic">${I.bike}</div><div style="flex:1"><div class="cell-name" style="font-size:12.5px">${esc(p.name)}</div><div class="cell-id">${esc(p.driverId.slice(0, 12))}…</div></div><b style="font-size:12.5px">${money(p.amount)}</b></div>`).join('')
        : '<div class="muted" style="padding:12px">No payouts recorded yet</div>'}
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Note</h3></div>
      <div class="desc-block" style="margin:0 20px 16px">Financial metrics are read-only (D-20) and computed live from completed ride snapshots. Marketplace revenue lines appear once those services launch.</div>
    </div>`;

  const txnRows = data.transactions.map(t => `
    <tr>
      <td><b title="${esc(t.rideId)}">${esc(t.rideId.slice(0, 8))}…</b></td>
      <td><span class="type-cell">${t.serviceType === 'courier' ? I.box : I.car}${esc(t.serviceType)}</span></td>
      <td><span class="cell-name" style="font-size:12.5px">${esc(t.passenger)}</span></td>
      <td><span class="cell-name" style="font-size:12.5px">${esc(t.driver)}</span></td>
      <td><b>${money(t.amount)}</b></td><td class="muted">${money(t.fee)}</td><td><b>${money(t.payout)}</b></td>
      <td class="muted" style="font-size:11.5px">${esc(t.method || '—')}</td><td class="muted" style="font-size:11.5px">${esc(t.at || '—')}</td>
    </tr>`).join('');

  const txnTable = `
    <div class="card">
      <div class="card-head"><h3>Recent Transactions</h3><span class="muted" style="font-size:11.5px">completed rides</span></div>
      ${data.transactions.length ? `<table>
        <thead><tr><th>Ride ID</th><th>Type</th><th>Passenger</th><th>Driver</th><th>Amount</th><th>Fee</th><th>Payout</th><th>Method</th><th>Date</th></tr></thead>
        <tbody>${txnRows}</tbody>
      </table>` : emptyBlock('No transactions yet', 'Completed rides with fares will appear here.')}
    </div>`;

  shell('<h1>Finance Management</h1><p>Track revenue, commissions, transactions and payouts</p>', '', 'finance',
    heroPhoto('hero-finance.png') + stats +
    `<div class="grid-2" style="grid-template-columns:1.7fr 1fr"><div>${revenueChart}${txnTable}</div><div>${breakdown}</div></div>`);
}

/* ---------- DISPUTES ---------- */
const DISPUTE_TABS = [['all', 'All'], ['OPEN', 'Open'], ['RESOLVED', 'Resolved'], ['DISMISSED', 'Dismissed']];
const DISPUTE_PILL = { OPEN: 'open', RESOLVED: 'resolved', DISMISSED: 'inactive' };

function vDisputes(data) {
  const s = data.stats;
  const stats = `<div class="stats">
    ${statCard(I.headset, 'iw-orange', 'Total Disputes', fmtNum(s.total))}
    ${statCard(I.flag, 'iw-orange', 'Open', fmtNum(s.open))}
    ${statCard(I.check, 'iw-green', 'Resolved', fmtNum(s.resolved))}
    ${statCard(I.x, 'iw-red', 'Dismissed', fmtNum(s.dismissed))}
  </div>`;

  const tabs = `<div class="tabs" style="margin-bottom:0">${DISPUTE_TABS.map(([v, l]) => `<button class="tab ${data.tab === v ? 'active' : ''}" data-dispute-tab="${v}">${l}</button>`).join('')}</div>`;
  const search = `
    <form class="search-row" id="dispute-search">
      <div class="search-box">${I.search}<input id="dispute-q" placeholder="Search by dispute ID, ride ID or reporter..." value="${esc(data.q || '')}"></div>
      <button class="filter-btn" type="submit">${I.search}</button>
    </form>`;

  const rows = data.items.map(d => `
    <tr data-disp="${esc(d.disputeId)}" style="cursor:pointer">
      <td><b title="${esc(d.disputeId)}">${esc(d.disputeId.slice(0, 12))}${d.disputeId.length > 12 ? '…' : ''}</b></td>
      <td><div class="cell-name" style="font-size:12.5px;max-width:220px">${esc(d.subject || '—')}</div></td>
      <td><span class="cell-name" style="font-size:12.5px">${esc(d.reporter)}</span></td>
      <td class="muted">${esc(d.category || '—')}</td>
      <td class="muted" style="font-size:12px">${d.rideId ? esc(d.rideId.slice(0, 8)) + '…' : '—'}</td>
      <td>${pill(DISPUTE_PILL[d.status] || 'open', d.status)}</td>
      <td class="muted" style="font-size:11.5px">${d.createdAt ? timeAgo(d.createdAt) : '—'}</td>
    </tr>`).join('');

  const table = `<div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">${tabs}</div>
    ${search}
    <div class="card">
      ${data.items.length ? `<table>
        <thead><tr><th>Dispute ID</th><th>Subject</th><th>Reporter</th><th>Category</th><th>Ride</th><th>Status</th><th>Filed</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>` : emptyBlock('No disputes found', data.tab === 'OPEN' || data.tab === 'all' ? 'The open queue is empty — new disputes filed from the app will appear here.' : 'Try a different filter.')}
    </div>
  </div>`;

  shell('<h1>Disputes & Support Management</h1><p>Handle user disputes, complaints and support requests</p>', '', 'disputes',
    heroPhoto('hero-disputes.png') + stats +
    `<div class="list-detail">${table}<div class="card detail-panel" id="dispute-detail"><div class="muted" style="padding:20px;text-align:center">Select a dispute to review</div></div></div>`);
}

function disputeDetailPanel(d) {
  const p = (x, label, icon) => x
    ? `<div class="tmeta-row">${icon}<span>${label}: <b>${esc(x.name)}</b> <span class="cell-id">${esc(x.uid.slice(0, 10))}…</span></span></div>`
    : '';
  return `
    <button class="dp-close" data-nav-hide="dp">${I.x}</button>
    <div class="act-title" style="font-size:15px;margin-bottom:8px">Dispute Details</div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
      <b>${esc(d.disputeId.slice(0, 14))}${d.disputeId.length > 14 ? '…' : ''}</b>${pill(DISPUTE_PILL[d.status] || 'open', d.status)}
    </div>
    <div class="tmeta">
      ${p(d.reporter, 'Reporter', I.user)}
      ${p(d.against, 'Against', I.car)}
      <div class="tmeta-row">${I.flag}<span>Category: <b>${esc(d.category || '—')}</b></span></div>
      ${d.ride ? `<div class="tmeta-row">${I.car}<span>Ride: <b>${esc(String(d.ride.rideId).slice(0, 8))}…</b> (${esc(String(d.ride.state))})</span></div>` : ''}
      <div class="tmeta-row">${I.cal}<span>Filed: <b>${d.createdAt ? timeAgo(d.createdAt) : '—'}</b></span></div>
    </div>
    <div class="ii-label" style="margin-bottom:4px">Subject</div>
    <div style="font-size:13px;font-weight:700;margin-bottom:10px">${esc(d.subject || '—')}</div>
    <div class="ii-label" style="margin-bottom:4px">Description</div>
    <div class="desc-block" style="margin-bottom:12px">${esc(d.description || 'No description provided.')}</div>
    ${d.resolution ? `
      <div class="ii-label" style="margin-bottom:4px">Resolution</div>
      <div class="desc-block" style="margin-bottom:12px">${esc(d.resolutionNote || '')}<div class="cell-id" style="margin-top:6px">${esc(d.resolution)} · ${d.resolvedAt ? timeAgo(d.resolvedAt) : ''}</div></div>` : ''}
    <div style="height:14px"></div>
    ${d.status === 'OPEN' ? `
    <div class="dp-actions">
      <button class="btn btn-outline" data-dresolve="${esc(d.disputeId)}" data-res="dismissed">Dismiss</button>
      <button class="btn btn-primary" data-dresolve="${esc(d.disputeId)}" data-res="resolved">${I.check} Resolve</button>
    </div>` : ''}`;
}

/* ---------- REPORTS ---------- */
function vReports(data) {
  const s = data.stats;
  const stats = `<div class="stats s5">
    ${statCard(I.car, 'iw-orange', 'Total Bookings', fmtNum(s.totalBookings), `${s.revenueDeltaPct >= 0 ? '+' : ''}${s.revenueDeltaPct}%`)}
    ${statCard(I.user, 'iw-orange', 'Active Users', fmtNum(s.activeUsers))}
    ${statCard(I.coins, 'iw-orange', 'Total Revenue', `Rs ${fmtNum(Math.round(s.totalRevenue))}`)}
    ${statCard(I.percent, 'iw-orange', 'Platform Commission', `Rs ${fmtNum(Math.round(s.platformCommission))}`)}
    ${statCard(I.check, 'iw-green', 'Completion Rate', `${s.completionRate}%`)}
  </div>`;

  const mkPts = (series, key) => {
    const maxV = Math.max(...series.map(p => p[key]), 1);
    return {
      pts: series.map((p, i) => [42 + i * ((560 - 60) / Math.max(series.length - 1, 1)), Math.round(140 - (p[key] / maxV) * 110)]),
      yLabels: [maxV, Math.ceil(maxV * 0.75), Math.ceil(maxV / 2), Math.ceil(maxV * 0.25), 0].map(v => v >= 1000 ? `${(v / 1000).toFixed(1)}K` : String(v)),
      labels: series.filter((_, i) => i % 4 === 0).map(p => p.day.slice(5)),
    };
  };
  const bk = mkPts(data.bookingsSeries, 'count');
  const rv = mkPts(data.revenueSeries, 'revenue');

  const left = `
    <div class="card mb">
      <div class="card-head"><h3>Bookings Trend</h3></div>
      <div class="chart-body">${areaChart({ id: 'bk', pts: bk.pts, labels: bk.labels, yLabels: bk.yLabels, width: 560, height: 170 })}</div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Revenue Trend</h3></div>
      <div class="chart-body">${areaChart({ id: 'rv', pts: rv.pts, labels: rv.labels, yLabels: rv.yLabels, width: 560, height: 170, color: '#16a34a' })}</div>
    </div>`;

  const DONUT_COLORS = ['#f97316', '#fb923c', '#fdba74', '#ffedd5', '#9a8f82'];
  const bSegs = (data.serviceBreakdown || []).map((b, i) => ({ name: b.name, pct: b.pct, color: DONUT_COLORS[i % DONUT_COLORS.length] }));
  const mid = `
    <div class="card mb">
      <div class="card-head"><h3>Bookings by Service</h3></div>
      <div class="donut-wrap">
        ${bSegs.length ? donut(bSegs, fmtNum(s.totalBookings), 'Total') : '<div class="muted" style="padding:20px">No bookings in window</div>'}
        <div class="legend">${bSegs.map(x => `<div class="legend-item"><span class="legend-dot" style="background:${x.color}"></span>${esc(x.name)}<span class="lv">${x.pct}%</span></div>`).join('')}</div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Key Insights</h3></div>
      <div style="padding:4px 20px 18px">
        ${(data.insights || []).map(x => `
          <div class="insight-row"><div class="insight-ic" style="background:var(--orange-light);color:var(--orange)">${x.tone === 'down' ? I.x : I.trend}</div><div><div class="insight-txt">${esc(x.text)}</div><div class="insight-sub">${esc(x.sub || '')}</div></div></div>`).join('')}
      </div>
    </div>`;

  const REPORT_LABELS = {
    'driver-performance': 'Driver Performance',
    'city-activity': 'City Activity',
    'cancellation-analysis': 'Cancellation Report',
  };
  const right = `
    <div class="card">
      <div class="card-head"><h3>Quick Reports</h3></div>
      <div class="qa-list">
        ${(data.reports || []).map(r => `
          <div class="qa-row" data-report="${esc(r)}" style="cursor:pointer"><div class="qr-ic">${I.doc2}</div>${REPORT_LABELS[r] || esc(r)}${I.download.replace('<svg', '<svg class="chev-right"')}</div>`).join('')}
      </div>
      <div class="desc-block" style="margin:0 20px 16px">Downloads the report as JSON for the last 30 days.</div>
    </div>`;

  shell('<h1>Reports & Analytics</h1><p>Business insights, performance reports and platform analytics</p>', '', 'reports',
    heroPhoto('hero-reports.png') + stats +
    `<div style="display:grid;grid-template-columns:1.5fr 1fr 0.9fr;gap:16px;align-items:start"><div>${left}</div><div>${mid}</div><div>${right}</div></div>`);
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

function vSettings(ops) {
  const me = OraApi.operator();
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
  const left = `
    <div class="card mb">
      <div class="card-head"><div><h3>General Settings</h3><div class="small muted" style="margin-top:4px">Basic platform configuration and information</div></div><button class="btn btn-primary">${I.check} Save Changes</button></div>
      <div class="form-grid" style="padding:6px 20px 20px">
        <div class="form-row" style="grid-template-columns:1fr 1fr 1fr">
          <div class="form-field"><label>Platform Name <span class="req">*</span></label><input value="ORA"></div>
          <div class="form-field"><label>Support Email <span class="req">*</span></label><input value="support@ora.com"></div>
          <div class="form-field"><label>Support Phone</label><input value="+92 300 1234567"></div>
        </div>
        <div class="form-row" style="grid-template-columns:1fr 1fr 1fr">
          <div class="form-field"><label>Default Currency</label><div class="select-wrap"><select><option>PKR (Rs)</option></select></div></div>
          <div class="form-field"><label>Timezone</label><div class="select-wrap"><select><option>Asia/Karachi (GMT+5)</option></select></div></div>
          <div class="form-field"><label>Platform Status</label><div class="toggle-row" style="padding-top:8px"><div class="toggle"></div><span class="toggle-label" style="color:var(--green)">Live</span></div></div>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><div><h3>Admin Users</h3><div class="small muted" style="margin-top:4px">Manage admin operators and their roles</div></div><button class="btn btn-add" data-op-add style="background:transparent;color:var(--orange);border:1.5px solid #f0c9a6;box-shadow:none">${I.plus} Add Admin</button></div>
      ${(ops || []).length === 0
        ? emptyBlock('No admin operators', 'Add the first operator to grant admin access.')
        : `<table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th><th>Action</th></tr></thead>
        <tbody>${opRows}</tbody>
      </table>`}
    </div>`;

  const right = `
    <div class="card mb">
      <div class="card-head"><div><h3>Platform Status</h3><div class="small muted" style="margin-top:4px">Control overall platform availability</div></div></div>
      <div style="display:flex;align-items:center;gap:12px;padding:6px 20px 18px;flex-wrap:wrap">
        <span class="live-pill">${I.check} Platform is Live<br><span style="font-size:10.5px;font-weight:500">All services are operational</span></span>
        <button class="maint-btn">${I.pause} Maintenance Mode</button>
      </div>
    </div>
    <div class="card mb">
      <div class="card-head"><h3>Quick Configuration</h3></div>
      <div style="padding:4px 20px 14px">
        ${[[I.car,'Rides',true],[I.box,'Logistics',true],[I.home2,'Rental',true],[I.wrench,'Services',true],[I.coins,'Payments (V1: Read-Only)',false]].map(([ic,n,on]) => `
          <div class="feature-row"><span class="fl-name">${ic}${n}</span><div class="toggle ${on?'':'off'}"></div><span class="feature-state ${on?'':'off'}">${on?'Enabled':'Disabled'}</span>${!on ? I.info.replace('<svg','<svg style="width:13px;height:13px;color:#b3a596"') : ''}</div>`).join('')}
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Security & Access</h3></div>
      <div class="qa-list">
        <div class="qa-row"><div class="qr-ic">${I.lock}</div>Change Password${I.chevR.replace('<svg','<svg class="chev-right"')}</div>
        <div class="qa-row"><div class="qr-ic">${I.shield}</div>Two-Factor Authentication (2FA)<span class="feature-state" style="margin-left:auto">${pill('active','Enabled')}</span></div>
        <div class="qa-row"><div class="qr-ic">${I.users}</div>Login Activity & Sessions${I.chevR.replace('<svg','<svg class="chev-right"')}</div>
        <div class="qa-row"><div class="qr-ic">${I.activity}</div>Access Logs (Admin Actions)${I.chevR.replace('<svg','<svg class="chev-right"')}</div>
      </div>
    </div>`;

  const tabs = `<div class="stab-bar">${['General','Admins & Roles','Permissions','Platform Config','Notifications','Security','Integrations'].map((t,i)=>`<button class="tab ${i===0?'active':''}">${t}</button>`).join('')}</div>`;

  shell('<h1>Settings & Admin Management</h1><p>Manage platform settings, admin users, roles, permissions and security</p>', '', 'settings',
    heroPhoto('hero-settings.png') + tabs +
    `<div class="settings-grid"><div>${left}</div><div>${right}</div></div>`);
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
        <div class="form-field" style="text-align:left;margin-bottom:20px"><label>Password <span class="req">*</span></label><input id="login-password" type="password" required autocomplete="current-password" placeholder="••••••••"></div>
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
    else if (page === 'users') return loadUsers();
    else if (page === 'rides') return loadRides();
    else if (page === 'logistics') vLogistics();
    else if (page === 'rental') vRental();
    else if (page === 'services') vServices();
    else if (page === 'categories') vCategories();
    else if (page === 'pricing') return loadPricing();
    else if (page === 'finance') return loadFinance();
    else if (page === 'disputes') return loadDisputes();
    else if (page === 'reports') return loadReports();
    else if (page === 'settings') return loadSettings();
    else return loadDashboard();
  }, 280);
}

/** Drivers — real directory + review lifecycle. */
let DRIVER_FILTER = 'all';
let DRIVER_QUERY = '';
let CURRENT_DRIVER = null;

async function loadDrivers(filter = DRIVER_FILTER, q = DRIVER_QUERY) {
  DRIVER_FILTER = filter;
  DRIVER_QUERY = q;
  try {
    const params = new URLSearchParams();
    if (filter && filter !== 'all') params.set('status', filter);
    if (q) params.set('q', q);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/drivers?${params}`);
    vDrivers({ ...res.data, filter, q });
  } catch (err) {
    vError('drivers', err?.message);
  }
}

async function loadDriverReview(id) {
  try {
    const res = await OraApi.apiFetch(`/v1/admin/drivers/${id}`);
    CURRENT_DRIVER = res.data;
    vDriverReview(id, res.data);
  } catch (err) {
    vError('drivers', err?.message);
  }
}

const DACTION_META = {
  approve: { title: 'Approve Driver', verb: 'Approve', cls: 'btn-primary', text: 'Approve this application? The driver will be able to go online and take rides.', needsText: false },
  reject: { title: 'Reject Application', verb: 'Reject', cls: 'btn-danger', text: 'Rejecting lets the driver resubmit after fixing issues.', needsText: 'Rejection reason (shown to driver)' },
  'request-info': { title: 'Request More Info', verb: 'Send Request', cls: 'btn-primary', text: 'Tell the driver what to fix or provide.', needsText: 'Note for the driver (what to fix)' },
  reopen: { title: 'Reopen Application', verb: 'Reopen', cls: 'btn-primary', text: 'Move this application back to the pending queue.', needsText: false },
  suspend: { title: 'Suspend Driver', verb: 'Suspend', cls: 'btn-danger', text: 'The driver goes offline immediately and cannot take rides.', needsText: 'Suspension reason (required)' },
  reactivate: { title: 'Reactivate Driver', verb: 'Reactivate', cls: 'btn-primary', text: 'Restore the driver to approved status. They can go online manually.', needsText: false },
};

function dActionModal(id, action, errMsg) {
  const m = DACTION_META[action];
  const ver = CURRENT_DRIVER?.applicationVersion ?? 1;
  return `
    <div class="modal-head"><h3>${m.title}</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">${esc(m.text)}</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="daction-form" data-did="${esc(id)}" data-action="${esc(action)}" data-ver="${ver}">
      ${m.needsText ? `<div class="form-field" style="margin-bottom:14px"><label>${esc(m.needsText)} <span class="req">*</span></label><textarea id="daction-text" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn ${m.cls}">${m.verb}</button>
      </div>
    </form>`;
}

async function submitDriverAction(id, action, expectedVersion, text) {
  const body = { expectedApplicationVersion: expectedVersion };
  if (action === 'reject') body.reason = text;
  if (action === 'request-info') body.note = text;
  if (action === 'suspend') body.reason = text;
  await OraApi.apiFetch(`/v1/admin/drivers/${id}/${action}`, {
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
    <div class="modal-head"><h3>${m.title}</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">${esc(m.text)}</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="uaction-form" data-uid="${esc(uid)}" data-action="${esc(action)}">
      ${m.needsText ? `<div class="form-field" style="margin-bottom:12px"><label>${esc(m.needsText)} <span class="req">*</span></label><textarea id="uaction-text" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>` : ''}
      ${m.days ? `<div class="form-field" style="margin-bottom:14px"><label>Duration (days — blank = indefinite)</label><input id="uaction-days" type="number" min="1" placeholder="e.g. 7" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></div>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn ${m.cls}">${m.verb}</button>
      </div>
    </form>`;
}

async function submitUserAction(uid, action, reason, days) {
  const body = {};
  if (reason) body.reason = reason;
  if (days) body.days = days;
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
    vPricing({ rules: res.data.rules });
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

/** Disputes — real queue + resolve. */
let DISPUTE_TAB = 'all';
let DISPUTE_QUERY = '';
async function loadDisputes(tab = DISPUTE_TAB, q = DISPUTE_QUERY) {
  DISPUTE_TAB = tab;
  DISPUTE_QUERY = q;
  try {
    const params = new URLSearchParams();
    if (tab !== 'all') params.set('status', tab);
    if (q) params.set('q', q);
    params.set('limit', '50');
    const res = await OraApi.apiFetch(`/v1/admin/disputes?${params}`);
    vDisputes({ ...res.data, tab, q });
  } catch (err) {
    vError('disputes', err?.message);
  }
}

async function loadDisputeDetail(id) {
  const panel = document.getElementById('dispute-detail');
  if (panel) {
    panel.classList.remove('hidden');
    panel.innerHTML = '<div class="page-load" style="min-height:120px"><div class="spinner"></div></div>';
  }
  try {
    const res = await OraApi.apiFetch(`/v1/admin/disputes/${id}`);
    const p = document.getElementById('dispute-detail');
    if (p) { p.classList.remove('hidden'); p.innerHTML = disputeDetailPanel(res.data); }
  } catch (err) {
    if (panel) panel.innerHTML = `<div class="muted" style="padding:20px">${esc(err?.message || 'Failed to load dispute.')}</div>`;
  }
}

function disputeResolveModal(id, resolution, errMsg) {
  const verb = resolution === 'resolved' ? 'Resolve' : 'Dismiss';
  return `
    <div class="modal-head"><h3>${verb} Dispute</h3><button class="modal-x" data-modal-close>${I.x}</button></div>
    <p style="font-size:13.5px;margin-bottom:14px">${resolution === 'resolved' ? 'Mark this dispute resolved — the outcome is recorded and parties are notified.' : 'Dismiss without action — the dispute closes as dismissed.'}</p>
    ${errMsg ? `<div class="login-error">${esc(errMsg)}</div>` : ''}
    <form id="dresolve-form" data-did="${esc(id)}" data-res="${esc(resolution)}">
      <div class="form-field" style="margin-bottom:12px"><label>Resolution note <span class="req">*</span></label><textarea id="dresolve-note" rows="3" required style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></textarea></div>
      <div class="form-field" style="margin-bottom:14px"><label>Action taken (optional)</label><input id="dresolve-action" placeholder="e.g. refund, warning issued" style="width:100%;font:inherit;font-size:13px;padding:9px 12px;border:1.5px solid #f0dcc8;border-radius:10px;background:#fffdf9"></div>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" data-modal-close>Cancel</button>
        <button type="submit" class="btn ${resolution === 'resolved' ? 'btn-primary' : 'btn-danger'}">${verb}</button>
      </div>
    </form>`;
}

/** Finance — read-only aggregates (D-20). */
async function loadFinance() {
  try {
    const res = await OraApi.apiFetch('/v1/admin/finance');
    vFinance(res.data);
  } catch (err) {
    vError('finance', err?.message);
  }
}

/** Reports — real aggregates + downloadable named reports. */
async function loadReports() {
  try {
    const res = await OraApi.apiFetch('/v1/admin/reports/overview');
    vReports(res.data);
  } catch (err) {
    vError('reports', err?.message);
  }
}

async function downloadReport(name) {
  try {
    const res = await OraApi.apiFetch(`/v1/admin/reports/${name}`);
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ora-${name}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (err) {
    alert(err?.message || 'Failed to download report.');
  }
}

/** Settings — real operator list + role catalog. */
async function loadSettings() {
  try {
    if (!ROLES_META) {
      const meta = await OraApi.apiFetch('/v1/admin/meta');
      ROLES_META = meta.data.roles;
    }
    const res = await OraApi.apiFetch('/v1/admin/operators');
    OPERATORS = res.data.operators;
    vSettings(OPERATORS);
  } catch (err) {
    vError('settings', err?.message);
  }
}

function refreshOps() {
  return OraApi.apiFetch('/v1/admin/operators').then(r => { OPERATORS = r.data.operators; vSettings(OPERATORS); });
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

/** Dashboard — real data from /v1/admin/dashboard, refreshed every 30s. */
async function loadDashboard() {
  try {
    const res = await OraApi.apiFetch('/v1/admin/dashboard');
    if (location.hash.slice(2).split('?')[0] !== 'dashboard' && location.hash && location.hash !== '#/') return;
    vDashboard(res.data);
    pollTimer = setInterval(async () => {
      try {
        const fresh = await OraApi.apiFetch('/v1/admin/dashboard');
        vDashboard(fresh.data);
      } catch { /* keep last good render; next tick retries */ }
    }, 30000);
  } catch (err) {
    vError('dashboard', err?.message);
  }
}

/* Single delegated click handler — survives innerHTML re-renders. */
document.addEventListener('click', e => {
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
  if (e.target.closest('[data-modal-close]')) { closeModal(); return; }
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
  const dFilter = e.target.closest('[data-driver-filter]');
  if (dFilter) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadDrivers(dFilter.dataset.driverFilter, DRIVER_QUERY);
    return;
  }
  const dAct = e.target.closest('[data-daction]');
  if (dAct) { openModal(dActionModal(dAct.dataset.did, dAct.dataset.daction)); return; }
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
  const dTab = e.target.closest('[data-dispute-tab]');
  if (dTab) {
    document.getElementById('app').innerHTML = loadingBlock();
    loadDisputes(dTab.dataset.disputeTab, DISPUTE_QUERY);
    return;
  }
  const dView = e.target.closest('[data-disp]');
  if (dView) { loadDisputeDetail(dView.dataset.disp); return; }
  const dRes = e.target.closest('[data-dresolve]');
  if (dRes) { openModal(disputeResolveModal(dRes.dataset.dresolve, dRes.dataset.res)); return; }
  const rep = e.target.closest('[data-report]');
  if (rep) { downloadReport(rep.dataset.report); return; }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'login-form') { e.preventDefault(); doLogin(); }
  if (e.target.id === 'op-create-form') { e.preventDefault(); submitOpCreate(e.target.querySelector('[type=submit]')); }
  if (e.target.id === 'op-edit-form') { e.preventDefault(); submitOpEdit(e.target.dataset.uid, e.target.querySelector('[type=submit]')); }
  if (e.target.id === 'driver-search') {
    e.preventDefault();
    document.getElementById('app').innerHTML = loadingBlock();
    loadDrivers(DRIVER_FILTER, document.getElementById('driver-q').value.trim());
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
  if (e.target.id === 'user-search') {
    e.preventDefault();
    document.getElementById('app').innerHTML = loadingBlock();
    loadUsers(USER_TAB, document.getElementById('user-q').value.trim());
  }
  if (e.target.id === 'uaction-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const days = document.getElementById('uaction-days')?.value;
    submitUserAction(f.dataset.uid, f.dataset.action, document.getElementById('uaction-text')?.value.trim(), days ? Number(days) : undefined)
      .then(async () => { closeModal(); await loadUsers(USER_TAB, USER_QUERY); loadUserDetail(f.dataset.uid); })
      .catch(err => { openModal(uActionModal(f.dataset.uid, f.dataset.action, err?.message)); });
  }
  if (e.target.id === 'ride-search') {
    e.preventDefault();
    document.getElementById('app').innerHTML = loadingBlock();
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
  if (e.target.id === 'dispute-search') {
    e.preventDefault();
    document.getElementById('app').innerHTML = loadingBlock();
    loadDisputes(DISPUTE_TAB, document.getElementById('dispute-q').value.trim());
  }
  if (e.target.id === 'dresolve-form') {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    OraApi.apiFetch(`/v1/admin/disputes/${f.dataset.did}/resolve`, {
      method: 'POST',
      body: JSON.stringify({
        resolution: f.dataset.res,
        note: document.getElementById('dresolve-note').value.trim(),
        actionTaken: document.getElementById('dresolve-action').value.trim() || undefined,
      }),
    })
      .then(async () => { closeModal(); await loadDisputes(DISPUTE_TAB, DISPUTE_QUERY); loadDisputeDetail(f.dataset.did); })
      .catch(err => { openModal(disputeResolveModal(f.dataset.did, f.dataset.res, err?.message)); });
  }
});

window.addEventListener('hashchange', render);
render();
