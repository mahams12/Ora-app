import type { Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';
import { OperatorError } from './operators_service';

const RIDES = 'rides';
const USERS = 'users';
const SCAN_LIMIT = 400;
const REPORT_ROW_CAP = 50;

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const isoDay = (v: unknown): string | null => {
  if (typeof v === 'string') return v.slice(0, 10);
  if (v instanceof Timestamp) return v.toDate().toISOString().slice(0, 10);
  return null;
};
const toMs = (v: unknown): number => {
  const d = isoDay(v);
  if (!d) return 0;
  if (typeof v === 'string') return new Date(v).getTime() || 0;
  return new Date(d).getTime();
};

const COMPLETED = ['RIDE_COMPLETED', 'RIDE_CLOSED'];
const CANCELLED = ['CANCELLED', 'EXPIRED', 'NO_SHOW', 'RETURNED', 'DELIVERY_FAILED'];

interface RideRow {
  id: string;
  state: string;
  serviceType: string;
  city: string | null;
  fare: number;
  payout: number;
  fee: number;
  passengerId: string | null;
  driverId: string | null;
  createdMs: number;
  completedMs: number;
  cancelledBy: string | null;
}

function rowOf(d: FirebaseFirestore.QueryDocumentSnapshot): RideRow {
  const r = d.data();
  return {
    id: d.id,
    state: String(r.state ?? 'UNKNOWN'),
    serviceType: String(r.serviceType ?? 'ride'),
    city: r.city ?? null,
    fare: num(r.agreedFareMinor ?? r.passengerOfferMinor ?? r.recommendedFareMinor),
    payout: num(r.driverPayoutMinor),
    fee: num(r.platformFeeMinor),
    passengerId: r.passengerId ? String(r.passengerId) : null,
    driverId: r.assignedDriverId ? String(r.assignedDriverId) : null,
    createdMs: toMs(r.createdAt),
    completedMs: toMs(r.completedAt ?? r.closedAt ?? r.updatedAt),
    cancelledBy: r.cancelledBy ?? null,
  };
}

export class AdminReportsService {
  constructor(private readonly db: Firestore) {}

  private async scan(): Promise<RideRow[]> {
    const snap = await this.db
      .collection(RIDES)
      .orderBy('createdAt', 'desc')
      .limit(SCAN_LIMIT)
      .get();
    return snap.docs.map(rowOf);
  }

  /** Overview aggregates for the Reports screen. */
  async overview(days = 30) {
    const windowDays = Math.min(Math.max(Math.floor(days) || 30, 7), 365);
    const now = Date.now();
    const windowMs = windowDays * 86400_000;
    const curStart = now - windowMs;

    const [rows, activeUsers, totalUsers] = await Promise.all([
      this.scan(),
      this.db.collection(USERS).where('isActive', '==', true).count().get().then((s) => s.data().count).catch(() => 0),
      this.db.collection(USERS).count().get().then((s) => s.data().count).catch(() => 0),
    ]);

    const inWindow = rows.filter((r) => r.createdMs >= curStart);
    const prevWindow = rows.filter(
      (r) => r.createdMs >= curStart - windowMs && r.createdMs < curStart,
    );

    const revenue = (list: RideRow[]) =>
      list.filter((r) => COMPLETED.includes(r.state)).reduce((a, r) => a + r.fare, 0);
    const curRev = revenue(inWindow);
    const prevRev = revenue(prevWindow);

    const completed = inWindow.filter((r) => COMPLETED.includes(r.state));
    const commission = completed.reduce((a, r) => a + r.fee, 0);
    const completionRate =
      inWindow.length > 0 ? Math.round((completed.length / inWindow.length) * 1000) / 10 : 0;
    const cancelRate =
      inWindow.length > 0
        ? Math.round(
            (inWindow.filter((r) => CANCELLED.includes(r.state)).length / inWindow.length) * 1000,
          ) / 10
        : 0;

    // Daily series (window).
    const bookingsByDay = new Map<string, number>();
    const revenueByDay = new Map<string, number>();
    for (const r of inWindow) {
      const day = new Date(r.createdMs).toISOString().slice(0, 10);
      bookingsByDay.set(day, (bookingsByDay.get(day) ?? 0) + 1);
    }
    for (const r of completed) {
      const day = new Date(r.completedMs || r.createdMs).toISOString().slice(0, 10);
      revenueByDay.set(day, (revenueByDay.get(day) ?? 0) + r.fare);
    }
    const bookingsSeries: { day: string; count: number }[] = [];
    const revenueSeries: { day: string; revenue: number }[] = [];
    for (let i = windowDays - 1; i >= 0; i--) {
      const day = new Date(now - i * 86400_000).toISOString().slice(0, 10);
      bookingsSeries.push({ day, count: bookingsByDay.get(day) ?? 0 });
      revenueSeries.push({ day, revenue: (revenueByDay.get(day) ?? 0) / 100 });
    }

    const byService = new Map<string, number>();
    for (const r of inWindow) byService.set(r.serviceType, (byService.get(r.serviceType) ?? 0) + 1);
    const totalSvc = inWindow.length || 1;
    const serviceBreakdown = [...byService.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count, pct: Math.round((count / totalSvc) * 1000) / 10 }));

    const topService = serviceBreakdown[0] ?? null;
    const revenueDelta =
      prevRev > 0
        ? Math.round(((curRev - prevRev) / prevRev) * 1000) / 10
        : curRev > 0
          ? 100
          : 0;

    return {
      stats: {
        totalBookings: inWindow.length,
        totalBookingsAll: rows.length,
        activeUsers,
        totalUsers,
        totalRevenue: curRev / 100,
        platformCommission: commission / 100,
        completionRate,
        cancelRate,
        revenueDeltaPct: revenueDelta,
      },
      bookingsSeries,
      revenueSeries,
      serviceBreakdown,
      insights: [
        {
          tone: revenueDelta >= 0 ? 'up' : 'down',
          text: `Revenue ${revenueDelta >= 0 ? 'increased' : 'decreased'} by ${Math.abs(revenueDelta)}%`,
          sub: `vs. previous ${windowDays} days`,
        },
        {
          tone: 'info',
          text: `${completionRate}% of bookings completed`,
          sub: `${completed.length} of ${inWindow.length} in the window`,
        },
        topService
          ? {
              tone: 'info',
              text: `${topService.name} is the top service`,
              sub: `${topService.pct}% of bookings`,
            }
          : null,
        {
          tone: 'info',
          text: `${cancelRate}% cancellation rate`,
          sub: 'cancelled, expired, no-show and failed',
        },
      ].filter(Boolean),
      reports: [
        'driver-performance',
        'city-activity',
        'cancellation-analysis',
      ],
      windowDays,
    };
  }

  /** Spec'd bounded reports: driver-performance | city-activity | cancellation-analysis. */
  async named(name: string, from?: string, to?: string) {
    const fromMs = from ? new Date(from).getTime() : Date.now() - 30 * 86400_000;
    const toMs_ = to ? new Date(to).getTime() : Date.now();
    if (!Number.isFinite(fromMs) || !Number.isFinite(toMs_)) {
      throw new OperatorError('VALIDATION_ERROR', 400, 'Invalid date range (use ISO dates).');
    }
    const rows = (await this.scan()).filter((r) => r.createdMs >= fromMs && r.createdMs <= toMs_);

    if (name === 'driver-performance') {
      const byDriver = new Map<string, { rides: number; completed: number; cancelled: number; revenue: number; payout: number }>();
      for (const r of rows) {
        if (!r.driverId) continue;
        const d = byDriver.get(r.driverId) ?? { rides: 0, completed: 0, cancelled: 0, revenue: 0, payout: 0 };
        d.rides += 1;
        if (COMPLETED.includes(r.state)) { d.completed += 1; d.revenue += r.fare; d.payout += r.payout; }
        if (CANCELLED.includes(r.state)) d.cancelled += 1;
        byDriver.set(r.driverId, d);
      }
      const uids = [...byDriver.keys()];
      const snaps = uids.length ? await this.db.getAll(...uids.map((id) => this.db.collection(USERS).doc(id))) : [];
      const names = new Map(snaps.filter((s) => s.exists).map((s) => {
        const u = s.data()!;
        return [s.id, (typeof u.displayName === 'string' && u.displayName) || (typeof u.phoneNumber === 'string' && u.phoneNumber) || s.id.slice(0, 10)] as const;
      }));
      return {
        report: name,
        from: new Date(fromMs).toISOString().slice(0, 10),
        to: new Date(toMs_).toISOString().slice(0, 10),
        rows: [...byDriver.entries()]
          .sort((a, b) => b[1].revenue - a[1].revenue)
          .slice(0, REPORT_ROW_CAP)
          .map(([uid, d]) => ({
            driverId: uid,
            name: names.get(uid) ?? uid.slice(0, 10),
            rides: d.rides,
            completed: d.completed,
            cancelled: d.cancelled,
            revenue: d.revenue / 100,
            payout: d.payout / 100,
          })),
      };
    }

    if (name === 'city-activity') {
      const byCity = new Map<string, { rides: number; completed: number; cancelled: number; revenue: number }>();
      for (const r of rows) {
        const k = r.city ?? 'unknown';
        const c = byCity.get(k) ?? { rides: 0, completed: 0, cancelled: 0, revenue: 0 };
        c.rides += 1;
        if (COMPLETED.includes(r.state)) { c.completed += 1; c.revenue += r.fare; }
        if (CANCELLED.includes(r.state)) c.cancelled += 1;
        byCity.set(k, c);
      }
      return {
        report: name,
        from: new Date(fromMs).toISOString().slice(0, 10),
        to: new Date(toMs_).toISOString().slice(0, 10),
        rows: [...byCity.entries()]
          .sort((a, b) => b[1].rides - a[1].rides)
          .slice(0, REPORT_ROW_CAP)
          .map(([city, c]) => ({ city, ...c, revenue: c.revenue / 100 })),
      };
    }

    if (name === 'cancellation-analysis') {
      const cancelled = rows.filter((r) => CANCELLED.includes(r.state));
      const byActor = new Map<string, number>();
      const byState = new Map<string, number>();
      for (const r of cancelled) {
        byActor.set(r.cancelledBy ?? 'system', (byActor.get(r.cancelledBy ?? 'system') ?? 0) + 1);
        byState.set(r.state, (byState.get(r.state) ?? 0) + 1);
      }
      return {
        report: name,
        from: new Date(fromMs).toISOString().slice(0, 10),
        to: new Date(toMs_).toISOString().slice(0, 10),
        totalCancelled: cancelled.length,
        byCancelledBy: [...byActor.entries()].map(([k, v]) => ({ actor: k, count: v })),
        byTerminalState: [...byState.entries()].map(([k, v]) => ({ state: k, count: v })),
      };
    }

    throw new OperatorError('NOT_FOUND', 404, `Unknown report '${name}'.`);
  }
}
