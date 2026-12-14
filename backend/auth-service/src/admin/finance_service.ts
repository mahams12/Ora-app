import type { Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';
const RIDES = 'rides';
const USERS = 'users';
const SCAN_LIMIT = 400;
const WINDOW_DAYS = 30;

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

const isoDay = (v: unknown): string | null => {
  if (typeof v === 'string') return v.slice(0, 10);
  if (v instanceof Timestamp) return v.toDate().toISOString().slice(0, 10);
  return null;
};

/**
 * Finance — D-20 read-only aggregates computed from completed ride
 * snapshots (agreedFareMinor / driverPayoutMinor / platformFeeMinor).
 * No write endpoints exist until the payments backend ships.
 */
export class AdminFinanceService {
  constructor(private readonly db: Firestore) {}

  async overview(days: number = WINDOW_DAYS) {
    const windowDays = Math.min(Math.max(Math.floor(days) || WINDOW_DAYS, 7), 365);
    const snap = await this.db
      .collection(RIDES)
      .where('state', 'in', ['RIDE_COMPLETED', 'RIDE_CLOSED'])
      .orderBy('completedAt', 'desc')
      .limit(SCAN_LIMIT)
      .get()
      .catch(async () => {
        // completedAt may be missing on older docs — fall back to unordered.
        return this.db
          .collection(RIDES)
          .where('state', 'in', ['RIDE_COMPLETED', 'RIDE_CLOSED'])
          .limit(SCAN_LIMIT)
          .get();
      });

    const now = Date.now();
    const curStart = now - windowDays * 86400_000;
    const prevStart = now - 2 * windowDays * 86400_000;

    let totalRevenue = 0;
    let commission = 0;
    let payouts = 0;
    let curRevenue = 0;
    let prevRevenue = 0;
    let currency: string | null = null;
    const byService = new Map<string, number>();
    const byDay = new Map<string, number>();
    const payoutByDriver = new Map<string, number>();
    const txDocs: FirebaseFirestore.QueryDocumentSnapshot[] = [];

    for (const d of snap.docs) {
      const r = d.data();
      const fare = num(r.agreedFareMinor ?? r.passengerOfferMinor ?? r.recommendedFareMinor);
      const payout = num(r.driverPayoutMinor);
      const fee = num(r.platformFeeMinor);
      const ts =
        isoDay(r.completedAt) ?? isoDay(r.closedAt) ?? isoDay(r.updatedAt) ?? isoDay(r.createdAt);
      const tms = ts ? new Date(ts).getTime() : 0;

      totalRevenue += fare;
      commission += fee;
      payouts += payout;
      if (!currency && (r.agreedFareCurrency ?? r.payoutCurrency)) {
        currency = r.agreedFareCurrency ?? r.payoutCurrency;
      }
      const svc = String(r.serviceType ?? 'ride');
      byService.set(svc, (byService.get(svc) ?? 0) + fare);
      if (payout > 0 && r.assignedDriverId) {
        const k = String(r.assignedDriverId);
        payoutByDriver.set(k, (payoutByDriver.get(k) ?? 0) + payout);
      }
      if (tms >= curStart) {
        curRevenue += fare;
        if (ts) byDay.set(ts, (byDay.get(ts) ?? 0) + fare);
      } else if (tms >= prevStart) {
        prevRevenue += fare;
      }
      if (txDocs.length < 12) txDocs.push(d);
    }

    // Transactions — most recent completed rides, parties resolved.
    const uids = new Set<string>();
    for (const d of txDocs) {
      const r = d.data();
      if (r.passengerId) uids.add(String(r.passengerId));
      if (r.assignedDriverId) uids.add(String(r.assignedDriverId));
    }
    for (const k of payoutByDriver.keys()) uids.add(k);
    const userSnaps = uids.size
      ? await this.db.getAll(...[...uids].map((id) => this.db.collection(USERS).doc(id)))
      : [];
    const names = new Map<string, string>();
    for (const s of userSnaps) {
      if (!s.exists) continue;
      const u = s.data()!;
      names.set(
        s.id,
        (typeof u.displayName === 'string' && u.displayName) ||
          (typeof u.phoneNumber === 'string' && u.phoneNumber) ||
          s.id.slice(0, 10),
      );
    }

    const transactions = txDocs.map((d) => {
      const r = d.data();
      return {
        rideId: d.id,
        passenger: r.passengerId ? (names.get(String(r.passengerId)) ?? '—') : '—',
        driver: r.assignedDriverId ? (names.get(String(r.assignedDriverId)) ?? '—') : '—',
        amount: num(r.agreedFareMinor ?? r.passengerOfferMinor ?? r.recommendedFareMinor) / 100,
        payout: num(r.driverPayoutMinor) / 100,
        fee: num(r.platformFeeMinor) / 100,
        method: r.paymentMethod ?? null,
        serviceType: r.serviceType ?? 'ride',
        at: isoDay(r.completedAt) ?? isoDay(r.createdAt),
      };
    });

    const driverPayouts = [...payoutByDriver.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([uid, minor]) => ({
        driverId: uid,
        name: names.get(uid) ?? uid.slice(0, 10),
        amount: minor / 100,
      }));

    // Daily revenue series (zero-filled).
    const series: { day: string; revenue: number }[] = [];
    for (let i = windowDays - 1; i >= 0; i--) {
      const day = new Date(now - i * 86400_000).toISOString().slice(0, 10);
      series.push({ day, revenue: (byDay.get(day) ?? 0) / 100 });
    }

    const totalSvc = [...byService.values()].reduce((a, b) => a + b, 0);
    const breakdown = [...byService.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, minor]) => ({
        name,
        pct: totalSvc > 0 ? Math.round((minor / totalSvc) * 1000) / 10 : 0,
        amount: minor / 100,
      }));

    const deltaPct =
      prevRevenue > 0
        ? Math.round(((curRevenue - prevRevenue) / prevRevenue) * 1000) / 10
        : curRevenue > 0
          ? 100
          : 0;

    return {
      currency: currency ?? 'PKR',
      stats: {
        totalRevenue: totalRevenue / 100,
        platformCommission: commission / 100,
        driverPayouts: payouts / 100,
        netEarnings: commission / 100,
        revenueDeltaPct: deltaPct,
      },
      revenueSeries: series,
      breakdown,
      transactions,
      driverPayouts,
      windowDays,
      ridesInWindow: snap.size,
    };
  }
}
