import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import { OperatorError } from './operators_service';
import {
  DriverLifecycleError,
  applyReviewTransition,
  requireExpectedApplicationVersion,
} from '../drivers/driver_lifecycle';
import type { GeoProjectionService } from '../geo/geo_projection';
import { DRIVER_VEHICLE_CATEGORIES } from '../drivers/driver_onboarding_service';
import {
  cargoPartnerMoveVehicle,
  moveVehicleClass,
} from '../rides/types';

const USERS = 'users';
const DRIVERS = 'drivers';
const RIDES = 'rides';
const RATINGS = 'ratings';
const NOTES = 'adminUserNotes';
const CATEGORIES = 'categories';
const VENDORS = 'vendors';

const DRIVER_LIST_LIMIT = 50;
const APPLICATION_QUEUE_LIMIT = 50;
const DRIVER_RIDES_LIMIT = 25;
const DRIVER_RATINGS_LIMIT = 25;
const DRIVER_NOTES_LIMIT = 50;

/** Active (non-terminal) ride states for activeRideId lookup (rides state machine). */
const ACTIVE_RIDE_STATES = [
  'SEARCHING',
  'OFFERS_AVAILABLE',
  'DRIVER_ASSIGNED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
  'RIDE_STARTED',
  'RETURNING',
];

/** Maps shared-lifecycle errors onto the Admin layer's error type. */
function toOperatorError(err: unknown): never {
  if (err instanceof DriverLifecycleError) {
    throw new OperatorError(err.code, err.httpStatus, err.message);
  }
  throw err;
}

/**
 * Review lifecycle lives on drivers.driverStatus (authoritative for admin
 * queues) — but that field is NEW: docs written before the admin module only
 * carry users.driverStatus. effectiveStatus() falls back so pre-existing
 * drivers render correctly; every admin mutation writes BOTH fields
 * atomically going forward (transition table, data model §2.2).
 */
type EffectiveStatus =
  | 'pending'
  | 'under_review'
  | 'info_requested'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'none';

function effectiveStatus(
  driver: FirebaseFirestore.DocumentData | undefined,
  user: FirebaseFirestore.DocumentData | undefined,
): EffectiveStatus {
  const d = typeof driver?.driverStatus === 'string' ? driver.driverStatus : null;
  if (d) return d as EffectiveStatus;
  const u = typeof user?.driverStatus === 'string' ? user.driverStatus : null;
  if (u === 'approved' || u === 'pending' || u === 'suspended') return u;
  return 'none';
}

function maskPhone(phone: unknown, unmask: boolean): string | null {
  if (typeof phone !== 'string' || !phone) return null;
  if (unmask) return phone;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '•••';
  return `•••${digits.slice(-4)}`;
}

export interface DriverDirectoryItem {
  driverId: string;
  fullName: string;
  phone: string | null;
  homeCity: string;
  vehicleLabel: string;
  status: EffectiveStatus;
  availabilityState: string;
  rating: number | null;
  submittedAt: string | null;
  /** 'driver' = ride onboarding; 'logistics' = cargo vendor partner. */
  role?: 'driver' | 'logistics';
  /** vendors/{vendorId} for logistics partners — links to vendor review. */
  vendorId?: string;
  /** Resolved category: vehicle.category for drivers, move class for partners. */
  category?: string | null;
  /** Women-Only rides — admin-flagged women driver (drivers/{uid}.womenOnly). */
  womenOnly?: boolean;
}

export interface DriverDirectoryResult {
  drivers: DriverDirectoryItem[];
  stats: {
    total: number;
    approved: number;
    underReview: number;
    suspended: number;
  };
  nextCursor: string | null;
}

function vehicleLabel(d: FirebaseFirestore.DocumentData | undefined): string {
  const v = d?.vehicle;
  if (!v || typeof v !== 'object') return '—';
  const parts = [v.make, v.model, v.year].filter(
    (x) => typeof x === 'string' || typeof x === 'number',
  );
  return parts.length ? parts.join(' ') : '—';
}

/** Bounded scan window for substring search — Firestore has no
 *  case-insensitive contains operator. */
const DRIVER_SEARCH_SCAN_CAP = 300;

export class AdminDriversService {
  constructor(
    private readonly db: Firestore,
    private readonly geo: GeoProjectionService | null = null,
  ) {}

  private async usersFor(ids: string[]) {
    const map = new Map<string, FirebaseFirestore.DocumentData>();
    if (ids.length === 0) return map;
    const refs = ids.map((id) => this.db.collection(USERS).doc(id));
    const snaps = await this.db.getAll(...refs);
    for (const s of snaps) if (s.exists) map.set(s.id, s.data()!);
    return map;
  }

  /**
   * Directory + stats. Filters (spec §3.1): driverStatus, availabilityState,
   * homeCity, category (vehicle.category), q (fullName prefix or uid).
   * Non-status filters apply post-fetch on the bounded result set — they are
   * drivers-doc fields and avoid composite-index requirements.
   */
  async list(opts: {
    status?: string;
    q?: string;
    availabilityState?: string;
    homeCity?: string;
    category?: string;
    /** 'driver' | 'logistics' | unset (both populations merged). */
    role?: string;
    limit?: number;
  }): Promise<DriverDirectoryResult> {
    const limit = Math.min(opts.limit ?? DRIVER_LIST_LIMIT, 100);
    const role = (opts.role ?? 'all').trim();
    const zero = { total: 0, approved: 0, underReview: 0, suspended: 0 };
    const parts: DriverDirectoryResult[] = [];
    if (role !== 'logistics') parts.push(await this.driverEntries(opts));
    if (role !== 'driver') parts.push(await this.logisticsEntries(opts));
    const stats = parts.reduce(
      (acc, p) => ({
        total: acc.total + p.stats.total,
        approved: acc.approved + p.stats.approved,
        underReview: acc.underReview + p.stats.underReview,
        suspended: acc.suspended + p.stats.suspended,
      }),
      zero,
    );
    const drivers = parts
      .flatMap((p) => p.drivers)
      .sort((a, b) =>
        String(b.submittedAt ?? '').localeCompare(String(a.submittedAt ?? '')),
      )
      .slice(0, limit);
    return { drivers, stats, nextCursor: null };
  }

  /**
   * Logistics (cargo) partners never live in the drivers collection — their
   * application lands on users/{uid}.vendorApplications.cargo (the field
   * dispatch + eligibility read). vendors/{uid}_logistics docs mirror them
   * for the review pipeline (dual-written at submit); both sources are
   * scanned and merged by owner uid so pre-dual-write applications still
   * list. Category filters resolve through the move vehicle class (a
   * "Trailers" filter matches every partner whose truck class serves it).
   */
  private async logisticsEntries(opts: {
    status?: string;
    q?: string;
    category?: string;
    limit?: number;
  }): Promise<DriverDirectoryResult> {
    const limit = Math.min(opts.limit ?? DRIVER_LIST_LIMIT, 100);
    const CARGO_APP_STATUSES: EffectiveStatus[] = [
      'pending',
      'under_review',
      'info_requested',
      'approved',
      'rejected',
      'suspended',
    ];
    const [appSnap, vendorSnap] = await Promise.all([
      this.db
        .collection(USERS)
        .where(
          'vendorApplications.cargo.status',
          'in',
          CARGO_APP_STATUSES as string[],
        )
        .limit(DRIVER_SEARCH_SCAN_CAP)
        .get(),
      this.db
        .collection(VENDORS)
        .where('kind', '==', 'logistics')
        .limit(DRIVER_SEARCH_SCAN_CAP)
        .get(),
    ]);

    const vendorByOwner = new Map<
      string,
      FirebaseFirestore.QueryDocumentSnapshot
    >();
    for (const doc of vendorSnap.docs) {
      const owner = doc.data().ownerUid;
      if (typeof owner === 'string' && owner) vendorByOwner.set(owner, doc);
    }

    // Owner population = cargo applicants ∪ vendors-doc owners; fetch user
    // docs for owners that only exist on the vendors side.
    const appUsers = new Map(appSnap.docs.map((s) => [s.id, s.data()!]));
    const missingOwners = [...vendorByOwner.keys()].filter(
      (id) => !appUsers.has(id),
    );
    if (missingOwners.length) {
      const extra = await this.db.getAll(
        ...missingOwners.map((id) => this.db.collection(USERS).doc(id)),
      );
      for (const s of extra) if (s.exists) appUsers.set(s.id, s.data()!);
    }
    const ownerIds = [...new Set([...appUsers.keys(), ...vendorByOwner.keys()])];

    const q = (opts.q ?? '').trim().toLowerCase();
    const wantClass = opts.category ? moveVehicleClass(opts.category) : undefined;
    const items: DriverDirectoryItem[] = [];
    const stats = { total: 0, approved: 0, underReview: 0, suspended: 0 };
    for (const uid of ownerIds) {
      const u = appUsers.get(uid);
      const vDoc = vendorByOwner.get(uid);
      const v = vDoc?.data();
      const cargoApp = (
        (u?.vendorApplications as Record<string, unknown> | undefined)?.cargo as
          | Record<string, unknown>
          | undefined
      );
      const status = (
        typeof v?.status === 'string'
          ? v.status
          : typeof cargoApp?.status === 'string'
            ? cargoApp.status
            : 'pending'
      ) as EffectiveStatus;
      stats.total += 1;
      if (status === 'approved') stats.approved += 1;
      if (
        status === 'pending' ||
        status === 'under_review' ||
        status === 'info_requested'
      ) {
        stats.underReview += 1;
      }
      if (status === 'suspended') stats.suspended += 1;
      if (opts.status && opts.status !== 'all' && status !== opts.status) {
        continue;
      }
      const moveClass = cargoPartnerMoveVehicle(u ?? null);
      if (wantClass !== undefined) {
        // A ride-category filter can never match a logistics partner.
        if (wantClass === null || moveClass !== wantClass) continue;
      }
      const details = cargoApp?.details as
        | Record<string, unknown>
        | undefined;
      const businessName =
        (typeof v?.businessName === 'string' && v.businessName) ||
        (typeof details?.businessName === 'string' && details.businessName) ||
        '';
      const fullName =
        (typeof v?.displayName === 'string' && v.displayName !== '—' && v.displayName) ||
        (u?.displayName as string | undefined) ||
        businessName ||
        '—';
      if (
        q &&
        !fullName.toLowerCase().includes(q) &&
        !businessName.toLowerCase().includes(q) &&
        !uid.toLowerCase().includes(q) &&
        !(vDoc?.id.toLowerCase().includes(q) ?? false)
      ) {
        continue;
      }
      items.push({
        driverId: uid,
        vendorId: vDoc?.id ?? `${uid}_logistics`,
        role: 'logistics',
        fullName,
        phone: maskPhone(u?.phoneNumber, false),
        homeCity: typeof v?.city === 'string' ? v.city : '—',
        vehicleLabel:
          (typeof details?.vehicleType === 'string' && details.vehicleType) ||
          (typeof details?.vehicleMake === 'string' && details.vehicleMake) ||
          '—',
        status,
        availabilityState: 'offline',
        rating: null,
        submittedAt:
          typeof v?.onboardingSubmittedAt === 'string'
            ? v.onboardingSubmittedAt
            : typeof cargoApp?.submittedAt === 'string'
              ? cargoApp.submittedAt
              : null,
        category: moveClass,
      });
      if (items.length >= limit) break;
    }
    items.sort((a, b) =>
      String(b.submittedAt ?? '').localeCompare(String(a.submittedAt ?? '')),
    );
    return { drivers: items, stats, nextCursor: null };
  }

  private async driverEntries(opts: {
    status?: string;
    q?: string;
    availabilityState?: string;
    homeCity?: string;
    category?: string;
    limit?: number;
  }): Promise<DriverDirectoryResult> {
    const limit = Math.min(opts.limit ?? DRIVER_LIST_LIMIT, 100);
    const unmask = false; // callers pass unmask only for PII paths

    const [driversCount, usersWithStatus, approved, pending, infoReq, suspended] = await Promise.all([
      this.db.collection(DRIVERS).count().get().then((s) => s.data().count),
      this.db
        .collection(USERS)
        .where('driverStatus', 'in', ['approved', 'pending', 'suspended', 'rejected'])
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db
        .collection(USERS)
        .where('driverStatus', '==', 'approved')
        .count()
        .get()
        .then((s) => s.data().count),
      this.db
        .collection(USERS)
        .where('driverStatus', '==', 'pending')
        .count()
        .get()
        .then((s) => s.data().count),
      this.db
        .collection(DRIVERS)
        .where('driverStatus', '==', 'info_requested')
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db
        .collection(USERS)
        .where('driverStatus', '==', 'suspended')
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
    ]);

    // Directory lists drivers-docs ∪ users-with-status, so total must cover both sides.
    const total = Math.max(driversCount, usersWithStatus);

    let snap: FirebaseFirestore.QuerySnapshot;
    if (opts.q && opts.q.trim()) {
      const q = opts.q.trim().toLowerCase();
      // exact uid match first
      const byId = await this.db.collection(DRIVERS).doc(opts.q!.trim()).get();
      if (byId.exists) {
        snap = { docs: [byId], size: 1 } as unknown as FirebaseFirestore.QuerySnapshot;
      } else {
        // Firestore cannot substring-match — scan a bounded window and
        // filter case-insensitively in memory so partial names/ids match
        // no matter the casing. The status filter is applied post-mapping
        // below (effectiveStatus needs the joined user docs).
        const scan = await this.db
          .collection(DRIVERS)
          .limit(DRIVER_SEARCH_SCAN_CAP)
          .get();
        const docs = scan.docs.filter((d) => {
          const name = typeof d.data().fullName === 'string'
            ? (d.data().fullName as string).toLowerCase()
            : '';
          return name.includes(q) || d.id.toLowerCase().includes(q);
        });
        snap = { docs, size: docs.length } as unknown as FirebaseFirestore.QuerySnapshot;
      }
    } else if (opts.status && opts.status !== 'all') {
      // Prefer authoritative drivers.driverStatus; pending also matches
      // users.driverStatus for pre-migration docs.
      if (opts.status === 'pending') {
        snap = await this.db
          .collection(USERS)
          .where('driverStatus', '==', 'pending')
          .limit(limit)
          .get();
        // docs here are users — map through driver docs below
        const ids = snap.docs.map((d) => d.id);
        const userMap = new Map<string, FirebaseFirestore.DocumentData>(
          snap.docs.map((d) => [d.id, d.data()]),
        );
        const driverRefs = ids.map((id) => this.db.collection(DRIVERS).doc(id));
        const driverSnaps = ids.length ? await this.db.getAll(...driverRefs) : [];
        const drivers: DriverDirectoryItem[] = driverSnaps
          .filter((s) => s.exists)
          .map((s) => {
            const d = s.data()!;
            const u = userMap.get(s.id);
            return {
              driverId: s.id,
              fullName: d.fullName ?? u?.displayName ?? '—',
              phone: maskPhone(u?.phoneNumber, unmask),
              homeCity: d.homeCity ?? '—',
              vehicleLabel: vehicleLabel(d),
              status: effectiveStatus(d, u),
              availabilityState: d.availabilityState ?? 'offline',
              rating: typeof d.rating === 'number' ? d.rating : null,
              submittedAt: d.onboardingSubmittedAt ?? u?.createdAt ?? null,
              role: 'driver' as const,
              category:
                (d.vehicle as Record<string, unknown> | undefined)?.category as
                  | string
                  | null ?? null,
              womenOnly: d.womenOnly === true,
            };
          });
        return {
          drivers,
          stats: {
            total,
            approved,
            underReview: pending + infoReq,
            suspended,
          },
          nextCursor: null,
        };
      }
      snap = await this.db
        .collection(DRIVERS)
        .where('driverStatus', '==', opts.status)
        .limit(limit)
        .get()
        .catch(() => ({ docs: [], size: 0 } as unknown as FirebaseFirestore.QuerySnapshot));
      // Fallback: statuses living only on users (approved/suspended pre-migration)
      if (
        snap.size === 0 &&
        (opts.status === 'approved' || opts.status === 'suspended')
      ) {
        const userSnap = await this.db
          .collection(USERS)
          .where('driverStatus', '==', opts.status)
          .where('role', '==', 'driver')
          .limit(limit)
          .get();
        const ids = userSnap.docs.map((d) => d.id);
        const userMap = new Map(
          userSnap.docs.map((d) => [d.id, d.data()]),
        );
        const driverSnaps = ids.length
          ? await this.db.getAll(...ids.map((id) => this.db.collection(DRIVERS).doc(id)))
          : [];
        const drivers = driverSnaps
          .filter((s) => s.exists)
          .map((s) => {
            const d = s.data()!;
            const u = userMap.get(s.id);
            return {
              driverId: s.id,
              fullName: d.fullName ?? u?.displayName ?? '—',
              phone: maskPhone(u?.phoneNumber, unmask),
              homeCity: d.homeCity ?? '—',
              vehicleLabel: vehicleLabel(d),
              status: effectiveStatus(d, u),
              availabilityState: d.availabilityState ?? 'offline',
              rating: typeof d.rating === 'number' ? d.rating : null,
              submittedAt: d.onboardingSubmittedAt ?? u?.createdAt ?? null,
              role: 'driver' as const,
              category:
                (d.vehicle as Record<string, unknown> | undefined)?.category as
                  | string
                  | null ?? null,
              womenOnly: d.womenOnly === true,
            };
          });
        return {
          drivers,
          stats: { total, approved, underReview: pending + infoReq, suspended },
          nextCursor: null,
        };
      }
    } else {
      snap = await this.db
        .collection(DRIVERS)
        .limit(limit)
        .get();
    }

    const ids = snap.docs.map((d) => d.id);
    const userMap = await this.usersFor(ids);
    const drivers: DriverDirectoryItem[] = snap.docs.map((doc) => {
      const d = doc.data();
      const u = userMap.get(doc.id);
      return {
        driverId: doc.id,
        fullName: typeof d.fullName === 'string' ? d.fullName : (u?.displayName ?? '—'),
        phone: maskPhone(u?.phoneNumber, unmask),
        homeCity: d.homeCity ?? '—',
        vehicleLabel: vehicleLabel(d),
        status: effectiveStatus(d, u),
        availabilityState: d.availabilityState ?? 'offline',
        rating: typeof d.rating === 'number' ? d.rating : null,
        submittedAt: d.onboardingSubmittedAt ?? u?.createdAt ?? null,
        role: 'driver' as const,
        category:
          (d.vehicle as Record<string, unknown> | undefined)?.category as
            | string
            | null ?? null,
        womenOnly: d.womenOnly === true,
      };
    });

    return {
      drivers: (() => {
        let filtered = this.applyDirectoryFilters(drivers, opts, snap.docs);
        if (opts.q && opts.status && opts.status !== 'all') {
          filtered = filtered.filter((d) => d.status === opts.status);
        }
        if (opts.q) filtered = filtered.slice(0, limit);
        return filtered;
      })(),
      stats: { total, approved, underReview: pending + infoReq, suspended },
      nextCursor: null,
    };
  }

  /** Post-fetch directory filters — availability/city/category (drivers-doc fields). */
  private applyDirectoryFilters(
    drivers: DriverDirectoryItem[],
    opts: { availabilityState?: string; homeCity?: string; category?: string },
    rawDocs: FirebaseFirestore.QueryDocumentSnapshot[],
  ): DriverDirectoryItem[] {
    if (!opts.availabilityState && !opts.homeCity && !opts.category) return drivers;
    const vehicleById = new Map(
      rawDocs.map((d) => [
        d.id,
        (d.data().vehicle as Record<string, unknown> | undefined)?.category,
      ]),
    );
    return drivers.filter((d) => {
      if (opts.availabilityState && d.availabilityState !== opts.availabilityState)
        return false;
      if (
        opts.homeCity &&
        String(d.homeCity).toLowerCase() !== opts.homeCity.trim().toLowerCase()
      )
        return false;
      if (
        opts.category &&
        String(vehicleById.get(d.driverId) ?? '').toLowerCase() !==
          opts.category.trim().toLowerCase()
      )
        return false;
      return true;
    });
  }

  /** Review queue: applications awaiting a decision, oldest first. */
  async applications(): Promise<DriverDirectoryItem[]> {
    const queued = new Map<string, FirebaseFirestore.DocumentData>();
    const userMap = new Map<string, FirebaseFirestore.DocumentData>();

    // New-field queue (authoritative)
    const dSnap = await this.db
      .collection(DRIVERS)
      .where('driverStatus', 'in', ['pending', 'under_review', 'info_requested'])
      .limit(APPLICATION_QUEUE_LIMIT)
      .get()
      .catch(() => null);
    const dIds: string[] = [];
    if (dSnap) {
      for (const doc of dSnap.docs) {
        queued.set(doc.id, doc.data());
        dIds.push(doc.id);
      }
    }

    // Pre-migration queue: users.pending whose drivers doc lacks the field
    const uSnap = await this.db
      .collection(USERS)
      .where('driverStatus', '==', 'pending')
      .limit(APPLICATION_QUEUE_LIMIT)
      .get();
    const extraIds = uSnap.docs.map((d) => d.id).filter((id) => !queued.has(id));
    if (extraIds.length) {
      const snaps = await this.db.getAll(
        ...extraIds.map((id) => this.db.collection(DRIVERS).doc(id)),
      );
      for (const s of snaps) {
        if (s.exists) queued.set(s.id, s.data()!);
        userMap.set(s.id, uSnap.docs.find((d) => d.id === s.id)?.data() ?? {});
      }
    }
    for (const d of uSnap.docs) {
      if (!userMap.has(d.id)) userMap.set(d.id, d.data());
    }
    if (dIds.length) {
      const uSnaps = await this.db.getAll(
        ...dIds.map((id) => this.db.collection(USERS).doc(id)),
      );
      for (const s of uSnaps) if (s.exists) userMap.set(s.id, s.data()!);
    }

    const items = [...queued.entries()].map(([id, d]) => ({
      driverId: id,
      fullName:
        typeof d.fullName === 'string'
          ? d.fullName
          : (userMap.get(id)?.displayName ?? '—'),
      phone: maskPhone(userMap.get(id)?.phoneNumber, false),
      homeCity: d.homeCity ?? '—',
      vehicleLabel: vehicleLabel(d),
      status: effectiveStatus(d, userMap.get(id)),
      availabilityState: d.availabilityState ?? 'offline',
      rating: typeof d.rating === 'number' ? d.rating : null,
      submittedAt: d.onboardingSubmittedAt ?? userMap.get(id)?.createdAt ?? null,
    }));
    items.sort((a, b) =>
      (a.submittedAt ?? '') < (b.submittedAt ?? '') ? -1 : 1,
    );
    return items.slice(0, APPLICATION_QUEUE_LIMIT);
  }

  /** Driver detail (360): profile + status + availability + vehicle + stats +
   *  activeRideId + review/suspension metadata + notes (spec §3.1). */
  async detail(driverId: string, unmaskPii: boolean) {
    const [dSnap, uSnap, ridesCount, completedCount, activeRideSnap, notesSnap] =
      await Promise.all([
        this.db.collection(DRIVERS).doc(driverId).get(),
        this.db.collection(USERS).doc(driverId).get(),
        this.db
          .collection(RIDES)
          .where('assignedDriverId', '==', driverId)
          .count()
          .get()
          .then((s) => s.data().count)
          .catch(() => 0),
        this.db
          .collection(RIDES)
          .where('assignedDriverId', '==', driverId)
          .where('state', 'in', ['RIDE_COMPLETED', 'RIDE_CLOSED'])
          .count()
          .get()
          .then((s) => s.data().count)
          .catch(() => 0),
        this.db
          .collection(RIDES)
          .where('assignedDriverId', '==', driverId)
          .where('state', 'in', ACTIVE_RIDE_STATES)
          .limit(1)
          .get()
          .catch(() => null),
        this.db
          .collection(NOTES)
          .where('targetType', '==', 'driver')
          .where('targetId', '==', driverId)
          .limit(DRIVER_NOTES_LIMIT)
          .get()
          .catch(() => null),
      ]);
    if (!dSnap.exists && !uSnap.exists) {
      throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    }
    const d = dSnap.exists ? dSnap.data()! : {};
    const u = uSnap.exists ? uSnap.data()! : {};
    const docs = (d.documents ?? {}) as Record<string, unknown>;
    return {
      driverId,
      fullName: d.fullName ?? u.displayName ?? '—',
      phone: maskPhone(u.phoneNumber, unmaskPii),
      email: unmaskPii && typeof u.email === 'string' ? u.email : null,
      homeCity: d.homeCity ?? '—',
      status: effectiveStatus(d, u),
      availabilityState: d.availabilityState ?? 'offline',
      availabilityRestriction:
        d.availabilityRestriction != null &&
        typeof d.availabilityRestriction === 'object'
          ? {
              active:
                (d.availabilityRestriction as Record<string, unknown>)
                  .active === true,
              reason:
                (d.availabilityRestriction as Record<string, unknown>)
                  .reason ?? null,
              by:
                (d.availabilityRestriction as Record<string, unknown>).by ??
                null,
              at:
                (d.availabilityRestriction as Record<string, unknown>).at ??
                null,
            }
          : null,
      activeRideId: activeRideSnap?.docs[0]?.id ?? null,
      preferredCategories: Array.isArray(d.preferredCategories)
        ? d.preferredCategories
        : [],
      womenOnly: d.womenOnly === true,
      rating: typeof d.rating === 'number' ? d.rating : null,
      totalRides: ridesCount,
      completedRides: completedCount,
      applicationVersion:
        typeof d.applicationVersion === 'number' ? d.applicationVersion : 1,
      vehicle: d.vehicle ?? null,
      // Same precedence as the ride-driver snapshot: onboarding photo on the
      // driver doc first, then the cargo vendor application's photo.
      vehiclePhotoUrl:
        (typeof d.vehiclePhotoUrl === 'string' && d.vehiclePhotoUrl) ||
        (typeof (u.vendorApplications as Record<string, unknown> | undefined)
          ?.cargo === 'object' &&
        u.vendorApplications?.cargo !== null
          ? ((u.vendorApplications.cargo as Record<string, unknown>)
              .vehiclePhotoData as string | undefined) ?? null
          : null),
      documents: unmaskPii
        ? {
            cnicNumber: docs.cnicNumber ?? null,
            licenseNumber: docs.licenseNumber ?? null,
            licenseExpiry: docs.licenseExpiry ?? null,
          }
        : {
            cnicNumber: docs.cnicNumber ? '•••••' : null,
            licenseNumber: docs.licenseNumber ? '•••••' : null,
            licenseExpiry: docs.licenseExpiry ?? null,
          },
      review: {
        submittedAt: d.onboardingSubmittedAt ?? u?.createdAt ?? null,
        approvedBy: d.approvedBy ?? null,
        approvedAt: d.approvedAt ?? null,
        rejectionReason: d.rejectionReason ?? null,
        infoRequestNote: d.infoRequestNote ?? null,
        reviewedBy: d.reviewedBy ?? null,
        reviewedAt: d.reviewedAt ?? null,
        suspensionReason: d.suspensionReason ?? null,
        suspendedAt: d.suspendedAt ?? null,
      },
      notes: (notesSnap?.docs ?? [])
        .map((n) => ({
          noteId: n.id,
          body: n.data().body ?? '',
          createdBy: n.data().createdBy ?? null,
          createdAt: n.data().createdAt ?? null,
        }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
      createdAt: d.createdAt ?? null,
      updatedAt: d.updatedAt ?? null,
    };
  }

  /** Removes the driver's online marker via the shared availability path (geo cleanup). */
  private async geoOffline(driverId: string, homeCity: unknown): Promise<void> {
    if (!this.geo) return;
    await this.geo
      .removeDriverOnOffline({ driverId, homeCity })
      .catch(() => undefined);
  }

  /**
   * Review mutations — all through the shared lifecycle module (D-03):
   * required expectedApplicationVersion → STALE_APPLICATION_VERSION /
   * STATE_CONFLICT / SELF_ACTION_DENIED; drivers+users patched atomically.
   */
  private async reviewMutation(
    action: 'approve' | 'reject' | 'request_info' | 'reopen',
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    try {
      const expectedApplicationVersion = requireExpectedApplicationVersion(body);
      const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
      const note = typeof body.note === 'string' ? body.note.trim() : '';
      if (action === 'reject' && reason.length < 3) {
        throw new DriverLifecycleError(
          'VALIDATION_ERROR',
          400,
          'reason is required (min 3 chars).',
        );
      }
      if (action === 'request_info' && note.length < 3) {
        throw new DriverLifecycleError(
          'VALIDATION_ERROR',
          400,
          'note is required (min 3 chars).',
        );
      }
      await this.db.runTransaction((tx) =>
        applyReviewTransition(this.db, tx, action, actorUid, driverId, new Date().toISOString(), {
          expectedApplicationVersion,
          ...(reason ? { reason } : {}),
          ...(note ? { note } : {}),
        }),
      );
    } catch (err) {
      toOperatorError(err);
    }
  }

  async approve(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('approve', actorUid, driverId, body);
  }

  async reject(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('reject', actorUid, driverId, body);
  }

  async requestInfo(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('request_info', actorUid, driverId, body);
  }

  async reopen(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('reopen', actorUid, driverId, body);
  }

  async suspend(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    const reason =
      typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length < 3) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'reason is required (min 3 chars).',
      );
    }
    const suspendedUntil =
      typeof body.suspendedUntil === 'string' && body.suspendedUntil.trim()
        ? body.suspendedUntil.trim()
        : null;
    const nowIso = new Date().toISOString();
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const uRef = this.db.collection(USERS).doc(driverId);
    const dSnap = await dRef.get();
    await this.db.runTransaction(async (tx) => {
      const patch: Record<string, unknown> = {
        driverStatus: 'suspended',
        suspensionReason: reason.slice(0, 500),
        suspendedBy: actorUid,
        suspendedAt: nowIso,
        ...(suspendedUntil ? { suspendedUntil } : { suspendedUntil: FieldValue.delete() }),
        availabilityState: 'offline',
        updatedAt: nowIso,
      };
      if (dSnap.exists) tx.update(dRef, patch);
      else tx.set(dRef, patch);
      tx.set(uRef, { driverStatus: 'suspended', updatedAt: nowIso }, { merge: true });
    });
    await this.geoOffline(driverId, dSnap.data()?.homeCity);
  }

  async reactivate(actorUid: string, driverId: string): Promise<void> {
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const snap = await dRef.get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    const nowIso = new Date().toISOString();
    const uRef = this.db.collection(USERS).doc(driverId);
    await this.db.runTransaction(async (tx) => {
      tx.update(dRef, {
        driverStatus: 'approved',
        reactivatedBy: actorUid,
        reactivatedAt: nowIso,
        suspensionReason: FieldValue.delete(),
        suspendedBy: FieldValue.delete(),
        suspendedAt: FieldValue.delete(),
        suspendedUntil: FieldValue.delete(),
        updatedAt: nowIso,
      });
      tx.set(uRef, { driverStatus: 'approved', updatedAt: nowIso }, { merge: true });
    });
  }

  /**
   * POST /force-offline — forces the driver/partner offline AND sets an
   * explicit admin restriction flag (`availabilityRestriction.active`).
   * While restricted the user cannot switch themselves online; an admin
   * must call `clearAvailabilityRestriction`. Reason is required by the
   * route layer and stored for audit + in-app explanation.
   */
  async forceOffline(
    actorUid: string,
    driverId: string,
    body?: Record<string, unknown>,
  ): Promise<void> {
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const snap = await dRef.get();
    const nowIso = new Date().toISOString();
    const reason =
      body && typeof body.reason === 'string' ? body.reason.trim() : '';
    const homeCity = snap.exists ? snap.data()!.homeCity : undefined;
    // Upsert: a partner who never toggled online has no drivers doc yet —
    // the restriction must still be recorded so their first go-online is
    // blocked.
    await dRef.set(
      {
        driverId,
        userId: driverId,
        availabilityState: 'offline',
        forcedOfflineBy: actorUid,
        forcedOfflineAt: nowIso,
        availabilityRestriction: {
          active: true,
          ...(reason ? { reason } : {}),
          by: actorUid,
          at: nowIso,
        },
        updatedAt: nowIso,
        ...(snap.exists ? {} : { createdAt: nowIso }),
      },
      { merge: true },
    );
    await this.geoOffline(driverId, homeCity);
  }

  /**
   * POST /unrestrict — clears the admin restriction flag so the user may
   * go online again manually. Does NOT flip them online — the normal
   * go-online gate (approval + min balance) still applies.
   */
  async clearAvailabilityRestriction(
    actorUid: string,
    driverId: string,
  ): Promise<void> {
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const snap = await dRef.get();
    if (!snap.exists)
      throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    const nowIso = new Date().toISOString();
    await dRef.update({
      availabilityRestriction: {
        active: false,
        clearedBy: actorUid,
        clearedAt: nowIso,
      },
      updatedAt: nowIso,
    });
  }

  /**
   * PATCH /:driverId — operational fields only (§3.3): homeCity,
   * vehicle.category, preferredCategories. Identity/document fields rejected.
   */
  async patchFields(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<{ changed: Record<string, unknown> }> {
    const dRef = this.db.collection(DRIVERS).doc(driverId);
    const snap = await dRef.get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Driver not found.');
    const d = snap.data()!;

    const validCategories = await this.validCategories();
    const patch: Record<string, unknown> = {};
    const changed: Record<string, unknown> = {};

    if (body.homeCity !== undefined) {
      if (typeof body.homeCity !== 'string' || !body.homeCity.trim()) {
        throw new OperatorError('VALIDATION_ERROR', 400, 'homeCity must be a non-empty string.');
      }
      patch.homeCity = body.homeCity.trim();
      changed.homeCity = patch.homeCity;
    }
    if (body.vehicleCategory !== undefined) {
      const cat = String(body.vehicleCategory).trim().toLowerCase();
      if (!validCategories.includes(cat)) {
        throw new OperatorError(
          'VALIDATION_ERROR',
          400,
          `vehicleCategory must be one of ${validCategories.join(', ')}.`,
        );
      }
      patch['vehicle.category'] = cat;
      changed.vehicleCategory = cat;
    }
    if (body.preferredCategories !== undefined) {
      if (!Array.isArray(body.preferredCategories)) {
        throw new OperatorError('VALIDATION_ERROR', 400, 'preferredCategories must be an array.');
      }
      const cats = body.preferredCategories.map((c) =>
        String(c).trim().toLowerCase(),
      );
      for (const c of cats) {
        if (!validCategories.includes(c)) {
          throw new OperatorError(
            'VALIDATION_ERROR',
            400,
            `Invalid category in preferredCategories: ${c}.`,
          );
        }
      }
      patch.preferredCategories = cats;
      changed.preferredCategories = cats;
    }
    // Women-Only — admin verification flag: flagged drivers may discover,
    // be invited to, offer on and be assigned women-only ride requests.
    if (body.womenOnly !== undefined) {
      if (typeof body.womenOnly !== 'boolean') {
        throw new OperatorError('VALIDATION_ERROR', 400, 'womenOnly must be a boolean.');
      }
      patch.womenOnly = body.womenOnly;
      changed.womenOnly = body.womenOnly;
    }
    if (Object.keys(patch).length === 0) {
      throw new OperatorError('VALIDATION_ERROR', 400, 'No updatable fields supplied.');
    }
    patch.updatedAt = new Date().toISOString();
    patch.updatedBy = actorUid;
    await dRef.update(patch);
    return { changed };
  }

  /** Categories catalog with const fallback while `categories` seeds (D-19). */
  private async validCategories(): Promise<string[]> {
    const snap = await this.db
      .collection(CATEGORIES)
      .where('active', '==', true)
      .get()
      .catch(() => null);
    if (snap && !snap.empty) {
      return snap.docs.map((d) => d.id.toLowerCase());
    }
    return [...DRIVER_VEHICLE_CATEGORIES];
  }

  /** GET /:driverId/rides — ride history, createdAt-desc cursor (§3.3). */
  async driverRides(driverId: string, cursor?: string) {
    let q = this.db
      .collection(RIDES)
      .where('assignedDriverId', '==', driverId)
      .orderBy('createdAt', 'desc')
      .orderBy('rideId', 'desc')
      .limit(DRIVER_RIDES_LIMIT);
    if (cursor) {
      // cursor encodes "createdAt|rideId" — matches the deployed composite index ordering.
      const [cat, rid] = cursor.split('|');
      if (cat && rid) q = q.startAfter(cat, rid);
    }
    const snap = await q.get();
    const rides = snap.docs.map((d) => {
      const r = d.data();
      return {
        rideId: d.id,
        state: r.state ?? null,
        serviceType: r.serviceType ?? null,
        category: r.category ?? null,
        city: r.city ?? null,
        fareMinor: r.agreedFareMinor ?? r.passengerOfferMinor ?? null,
        currency: r.agreedFareCurrency ?? 'PKR',
        passengerId: r.passengerId ?? null,
        createdAt: r.createdAt ?? null,
        completedAt: r.completedAt ?? null,
      };
    });
    return {
      rides,
      nextCursor:
        snap.size === DRIVER_RIDES_LIMIT
          ? `${rides[rides.length - 1]?.createdAt}|${rides[rides.length - 1]?.rideId}`
          : null,
    };
  }

  /** GET /:driverId/ratings — ratings received (ratedId + passenger_rates_driver). */
  async driverRatings(driverId: string) {
    const snap = await this.db
      .collection(RATINGS)
      .where('ratedId', '==', driverId)
      .where('ratingType', '==', 'passenger_rates_driver')
      .limit(DRIVER_RATINGS_LIMIT)
      .get()
      .catch(() => null);
    const ratings = (snap?.docs ?? [])
      .map((d) => {
        const r = d.data();
        return {
          ratingId: d.id,
          rideId: r.rideId ?? null,
          stars: typeof r.stars === 'number' ? r.stars : null,
          raterId: r.raterId ?? null,
          createdAt: r.createdAt ?? null,
        };
      })
      .sort((a, b) =>
        String(b.createdAt).localeCompare(String(a.createdAt)),
      );
    const stars = ratings
      .map((r) => r.stars)
      .filter((s): s is number => typeof s === 'number');
    return {
      ratings,
      averageStars:
        stars.length > 0
          ? Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10
          : null,
    };
  }

  /** GET /:driverId/notes — adminUserNotes (targetType driver). */
  async notes(driverId: string) {
    const snap = await this.db
      .collection(NOTES)
      .where('targetType', '==', 'driver')
      .where('targetId', '==', driverId)
      .limit(DRIVER_NOTES_LIMIT)
      .get()
      .catch(() => null);
    return {
      notes: (snap?.docs ?? [])
        .map((n) => ({
          noteId: n.id,
          body: n.data().body ?? '',
          createdBy: n.data().createdBy ?? null,
          createdAt: n.data().createdAt ?? null,
        }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    };
  }

  /** POST /:driverId/notes — append-only note (D-12). */
  async addNote(
    actorUid: string,
    driverId: string,
    body: Record<string, unknown>,
  ): Promise<{ noteId: string }> {
    const text = typeof body.body === 'string' ? body.body.trim() : '';
    if (text.length < 1 || text.length > 2000) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'body is required (1–2000 chars).',
      );
    }
    const ref = await this.db.collection(NOTES).add({
      targetType: 'driver',
      targetId: driverId,
      body: text,
      createdBy: actorUid,
      createdAt: new Date().toISOString(),
    });
    return { noteId: ref.id };
  }
}
