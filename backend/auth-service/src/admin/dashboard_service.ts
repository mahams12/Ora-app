import type { Firestore } from 'firebase-admin/firestore';
import { logSafe } from '../http/errors';

const RIDES = 'rides';
const USERS = 'users';
const DRIVERS = 'drivers';
const GEO_DRIVERS = 'geoDrivers';
const OUTBOX = 'outbox';
const VENDORS = 'vendors';
const SERVICE_LISTINGS = 'serviceListings';
const RENTAL_LISTINGS = 'rentalListings';
const CATEGORY_REQUESTS = 'serviceCategoryRequests';
const ADMIN_METRICS = 'adminMetrics';
const METRICS_DOC = 'dashboard';

/** Upper bounds per D-22 — dashboard reads stay bounded, never full scans. */
const WEEK_RIDES_SCAN_LIMIT = 5000;
const RECENT_LIMIT = 8;
const PENDING_REVIEW_LIMIT = 12;
/**
 * D-22 — heavy stats are 15-minute aggregates persisted to
 * adminMetrics/dashboard (refreshable by the /v1/internal/admin/aggregate
 * worker or lazily on first read past TTL). Queue-depth counts and the
 * activity/review lists stay live-but-bounded per request.
 */
const METRICS_TTL_MS = 15 * 60 * 1000;
/** Review-queue semantics shared with the Drivers page (D-11 lifecycle). */
const REVIEW_QUEUE_STATUSES = ['pending', 'info_requested'];

export interface DashboardActivityItem {
  type: 'ride' | 'driver_application';
  title: string;
  detail: string;
  at: string;
}

export interface PendingDriverReview {
  driverId: string;
  fullName: string;
  vehicleLabel: string;
  homeCity: string;
  submittedAt: string | null;
}

export interface DashboardAggregates {
  totalRides: number;
  activeDrivers: number;
  onlineDrivers: number;
  totalUsers: number;
  ridesToday: number;
  ridesPerDay: { date: string; label: string; count: number }[];
}

export interface PendingReviewCounts {
  drivers: number;
  vendors: number;
  /** Service listings awaiting review, including pending edits. */
  serviceListings: number;
  /** Rental listings awaiting review, including pending edits. */
  rentalListings: number;
  categoryRequests: number;
  total: number;
}

export interface DashboardPayload {
  summary: {
    totalRides: number;
    activeDrivers: number;
    onlineDrivers: number;
    totalUsers: number;
    openReviews: number;
    ridesToday: number;
    outboxBacklog: number;
    /** When the aggregated stats were (re)computed — D-22 staleness label. */
    aggregatesComputedAt: string;
  };
  ridesPerDay: { date: string; label: string; count: number }[];
  recentActivity: DashboardActivityItem[];
  pendingDriverReviews: PendingDriverReview[];
  pendingReviews: PendingReviewCounts;
  computedAt: string;
}

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function countWhere(
  db: Firestore,
  collection: string,
  field: string,
  op: FirebaseFirestore.WhereFilterOp,
  value: unknown,
): Promise<number> {
  const snap = await db
    .collection(collection)
    .where(field, op, value)
    .count()
    .get();
  return snap.data().count;
}

export class AdminDashboardService {
  constructor(private readonly db: Firestore) {}

  async getDashboard(): Promise<DashboardPayload> {
    const now = new Date();

    const [
      { aggregates, computedAt: aggregatesComputedAt },
      openReviews,
      outboxBacklog,
      recentRidesSnap,
      recentDriversSnap,
      pendingUsersSnap,
      vendorsPending,
      servicePending,
      serviceEdits,
      rentalPending,
      rentalEdits,
      catReqPending,
    ] = await Promise.all([
      this.aggregates(now),
      countWhere(this.db, USERS, 'driverStatus', 'in', REVIEW_QUEUE_STATUSES),
      this.db
        .collection(OUTBOX)
        .where('status', '==', 'PENDING')
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db
        .collection(RIDES)
        .orderBy('createdAt', 'desc')
        .limit(RECENT_LIMIT)
        .get(),
      this.db
        .collection(DRIVERS)
        .orderBy('onboardingSubmittedAt', 'desc')
        .limit(RECENT_LIMIT)
        .get()
        .catch(() => null),
      this.db
        .collection(USERS)
        .where('driverStatus', 'in', REVIEW_QUEUE_STATUSES)
        .limit(PENDING_REVIEW_LIMIT)
        .get(),
      countWhere(this.db, VENDORS, 'status', '==', 'pending').catch(() => 0),
      countWhere(this.db, SERVICE_LISTINGS, 'status', '==', 'pending_review').catch(() => 0),
      this.db
        .collection(SERVICE_LISTINGS)
        .where('pendingEditAt', '>', '')
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      countWhere(this.db, RENTAL_LISTINGS, 'status', '==', 'pending_review').catch(() => 0),
      this.db
        .collection(RENTAL_LISTINGS)
        .where('pendingEditAt', '>', '')
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      countWhere(this.db, CATEGORY_REQUESTS, 'status', '==', 'pending').catch(() => 0),
    ]);

    const pendingReviews: PendingReviewCounts = {
      drivers: openReviews,
      vendors: vendorsPending,
      serviceListings: servicePending + serviceEdits,
      rentalListings: rentalPending + rentalEdits,
      categoryRequests: catReqPending,
      total:
        openReviews +
        vendorsPending +
        servicePending +
        serviceEdits +
        rentalPending +
        rentalEdits +
        catReqPending,
    };

    // ---- recentActivity: merge newest rides + driver applications ------
    const activity: DashboardActivityItem[] = [];
    for (const doc of recentRidesSnap.docs) {
      const d = doc.data();
      const state = typeof d.state === 'string' ? d.state : 'UNKNOWN';
      const fare =
        typeof d.agreedFareMinor === 'number'
          ? ` · ${d.agreedFareCurrency ?? 'PKR'} ${(d.agreedFareMinor / 100).toFixed(0)}`
          : '';
      activity.push({
        type: 'ride',
        title: `Ride ${doc.id.slice(0, 8)}…`,
        detail: `${state}${fare}`,
        at: typeof d.createdAt === 'string' ? d.createdAt : '',
      });
    }
    if (recentDriversSnap) {
      for (const doc of recentDriversSnap.docs) {
        const d = doc.data();
        activity.push({
          type: 'driver_application',
          title:
            typeof d.fullName === 'string' && d.fullName.trim()
              ? `${d.fullName} applied as driver`
              : `Driver application ${doc.id.slice(0, 8)}…`,
          detail: typeof d.homeCity === 'string' ? d.homeCity : '',
          at:
            typeof d.onboardingSubmittedAt === 'string'
              ? d.onboardingSubmittedAt
              : '',
        });
      }
    }
    activity.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    const recentActivity = activity.slice(0, RECENT_LIMIT);

    // ---- pendingDriverReviews: users under review → join drivers/{uid} --
    const pendingDriverReviews: PendingDriverReview[] = [];
    if (!pendingUsersSnap.empty) {
      const driverSnaps = await Promise.all(
        pendingUsersSnap.docs.map((u) =>
          this.db.collection(DRIVERS).doc(u.id).get(),
        ),
      );
      for (let i = 0; i < pendingUsersSnap.docs.length; i++) {
        const uid = pendingUsersSnap.docs[i].id;
        const dd = driverSnaps[i].exists ? driverSnaps[i].data() ?? {} : {};
        const vehicle =
          dd.vehicle && typeof dd.vehicle === 'object'
            ? [
                (dd.vehicle as Record<string, unknown>).make,
                (dd.vehicle as Record<string, unknown>).model,
              ]
                .filter((v) => typeof v === 'string' && v.trim())
                .join(' ')
            : '';
        pendingDriverReviews.push({
          driverId: uid,
          fullName:
            typeof dd.fullName === 'string' && dd.fullName.trim()
              ? dd.fullName
              : uid.slice(0, 10),
          vehicleLabel: vehicle || '—',
          homeCity: typeof dd.homeCity === 'string' ? dd.homeCity : '—',
          submittedAt:
            typeof dd.onboardingSubmittedAt === 'string'
              ? dd.onboardingSubmittedAt
              : null,
        });
      }
      pendingDriverReviews.sort((a, b) =>
        (a.submittedAt ?? '') < (b.submittedAt ?? '') ? -1 : 1,
      );
    }

    logSafe('admin_dashboard_computed', {
      totalRides: aggregates.totalRides,
      totalUsers: aggregates.totalUsers,
      openReviews,
      aggregatesComputedAt,
    });

    return {
      summary: {
        totalRides: aggregates.totalRides,
        activeDrivers: aggregates.activeDrivers,
        onlineDrivers: aggregates.onlineDrivers,
        totalUsers: aggregates.totalUsers,
        openReviews,
        ridesToday: aggregates.ridesToday,
        outboxBacklog,
        aggregatesComputedAt,
      },
      ridesPerDay: aggregates.ridesPerDay,
      recentActivity,
      pendingDriverReviews,
      pendingReviews,
      computedAt: now.toISOString(),
    };
  }

  /**
   * Reads adminMetrics/dashboard; recomputes + rewrites it when missing or
   * older than METRICS_TTL_MS. Also invoked by the internal aggregate worker.
   */
  private async aggregates(
    now: Date,
  ): Promise<{ aggregates: DashboardAggregates; computedAt: string }> {
    const snap = await this.db
      .collection(ADMIN_METRICS)
      .doc(METRICS_DOC)
      .get()
      .catch(() => null);
    if (snap?.exists) {
      const d = snap.data() ?? {};
      const computedAt = String(d.computedAt ?? '');
      const computedAtMs = Date.parse(computedAt);
      if (
        Number.isFinite(computedAtMs) &&
        now.getTime() - computedAtMs <= METRICS_TTL_MS &&
        Array.isArray(d.ridesPerDay)
      ) {
        return {
          computedAt,
          aggregates: {
            totalRides: Number(d.totalRides) || 0,
            activeDrivers: Number(d.activeDrivers) || 0,
            onlineDrivers: Number(d.onlineDrivers) || 0,
            totalUsers: Number(d.totalUsers) || 0,
            ridesToday: Number(d.ridesToday) || 0,
            ridesPerDay: d.ridesPerDay as DashboardAggregates['ridesPerDay'],
          },
        };
      }
    }
    return {
      aggregates: await this.computeAggregates(now),
      computedAt: now.toISOString(),
    };
  }

  /**
   * D-22 aggregate compute — bounded count() index scans + one bounded
   * 7-day rides scan + N3-equivalent freshness-gated online-driver count
   * (freshUntilMs twin, never a raw geoDrivers count). Persists to
   * adminMetrics/dashboard; callable directly by the internal worker.
   */
  async computeAggregates(now: Date = new Date()): Promise<DashboardAggregates> {
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const nowMs = now.getTime();

    const [
      totalRides,
      activeDrivers,
      onlineDrivers,
      totalUsers,
      ridesToday,
      weekRidesSnap,
    ] = await Promise.all([
      this.db.collection(RIDES).count().get().then((s) => s.data().count),
      countWhere(this.db, USERS, 'driverStatus', '==', 'approved'),
      // N3-equivalent freshness gate (D-22): freshUntilMs is the queryable
      // per-driver online twin written by the geo projection; docs whose
      // marker expired have the twin deleted, so this never counts stale
      // raw geoDrivers docs.
      this.db
        .collection(GEO_DRIVERS)
        .where('freshUntilMs', '>', nowMs)
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.db.collection(USERS).count().get().then((s) => s.data().count),
      countWhere(
        this.db,
        RIDES,
        'createdAt',
        '>=',
        todayStart.toISOString(),
      ),
      this.db
        .collection(RIDES)
        .where('createdAt', '>=', weekStart.toISOString())
        .orderBy('createdAt', 'desc')
        .limit(WEEK_RIDES_SCAN_LIMIT)
        .get(),
    ]);

    const perDay = new Map<string, number>();
    const series: { date: string; label: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = isoDay(d);
      perDay.set(key, 0);
      series.push({
        date: key,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        count: 0,
      });
    }
    for (const doc of weekRidesSnap.docs) {
      const createdAt = doc.get('createdAt');
      if (typeof createdAt !== 'string') continue;
      const key = createdAt.slice(0, 10);
      if (perDay.has(key)) {
        perDay.set(key, (perDay.get(key) ?? 0) + 1);
      }
    }
    for (const point of series) point.count = perDay.get(point.date) ?? 0;

    const aggregates: DashboardAggregates = {
      totalRides,
      activeDrivers,
      onlineDrivers,
      totalUsers,
      ridesToday,
      ridesPerDay: series,
    };

    const computedAt = now.toISOString();
    await this.db
      .collection(ADMIN_METRICS)
      .doc(METRICS_DOC)
      .set({ ...aggregates, computedAt }, { merge: true });

    logSafe('admin_aggregates_computed', {
      totalRides,
      totalUsers,
      onlineDrivers,
      weekDocs: weekRidesSnap.size,
      computedAt,
    });

    return aggregates;
  }
}
