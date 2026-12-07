import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { randomUUID } from 'node:crypto';
import { OperatorError } from './operators_service';

const DISPUTES = 'disputes';
const USERS = 'users';
const RIDES = 'rides';
const OUTBOX = 'outboxEvents';
const DISPUTE_LIST_LIMIT = 50;

const iso = (v: unknown) =>
  typeof v === 'string'
    ? v
    : v instanceof Timestamp
      ? v.toDate().toISOString()
      : null;

export class AdminDisputesService {
  constructor(private readonly db: Firestore) {}

  private async namesFor(uids: (string | null | undefined)[]) {
    const ids = [...new Set(uids.filter(Boolean).map(String))];
    const snaps = ids.length
      ? await this.db.getAll(...ids.map((id) => this.db.collection(USERS).doc(id)))
      : [];
    const names = new Map<string, string>();
    for (const s of snaps) {
      if (!s.exists) continue;
      const u = s.data()!;
      names.set(
        s.id,
        (typeof u.displayName === 'string' && u.displayName) ||
          (typeof u.phoneNumber === 'string' && u.phoneNumber) ||
          s.id.slice(0, 10),
      );
    }
    return names;
  }

  async list(opts: { status?: string; category?: string; q?: string; limit?: number }) {
    const limit = Math.min(opts.limit ?? DISPUTE_LIST_LIMIT, 100);
    const snap = await this.db
      .collection(DISPUTES)
      .orderBy('createdAt', 'desc')
      .limit(200)
      .get()
      .catch(() => null);
    const docs = snap?.docs ?? [];

    const [open, resolved, dismissed] = await Promise.all([
      this.db.collection(DISPUTES).where('status', '==', 'OPEN').count().get().then((s) => s.data().count).catch(() => 0),
      this.db.collection(DISPUTES).where('status', '==', 'RESOLVED').count().get().then((s) => s.data().count).catch(() => 0),
      this.db.collection(DISPUTES).where('status', '==', 'DISMISSED').count().get().then((s) => s.data().count).catch(() => 0),
    ]);

    let filtered = docs;
    const wantStatus = opts.status && opts.status !== 'all' ? opts.status.toUpperCase() : null;
    if (wantStatus) {
      filtered = filtered.filter((d) => String(d.data().status ?? '').toUpperCase() === wantStatus);
    }
    if (opts.category) {
      filtered = filtered.filter((d) => d.data().category === opts.category);
    }
    const q = (opts.q ?? '').trim().toLowerCase();
    if (q) {
      filtered = filtered.filter(
        (d) =>
          d.id.toLowerCase().startsWith(q) ||
          String(d.data().rideId ?? '').toLowerCase().startsWith(q) ||
          String(d.data().reporterId ?? '').toLowerCase().startsWith(q),
      );
    }
    filtered = filtered.slice(0, limit);

    const names = await this.namesFor(
      filtered.flatMap((d) => [d.data().reporterId, d.data().againstId]),
    );
    const items = filtered.map((d) => {
      const x = d.data();
      return {
        disputeId: d.id,
        status: String(x.status ?? 'OPEN').toUpperCase(),
        category: x.category ?? null,
        subject: x.subject ?? x.reason ?? null,
        rideId: x.rideId ?? null,
        reporter: x.reporterId ? (names.get(String(x.reporterId)) ?? '—') : '—',
        reporterId: x.reporterId ?? null,
        against: x.againstId ? (names.get(String(x.againstId)) ?? '—') : null,
        createdAt: iso(x.createdAt),
      };
    });
    return { items, stats: { open, resolved, dismissed, total: open + resolved + dismissed } };
  }

  async detail(disputeId: string) {
    const snap = await this.db.collection(DISPUTES).doc(disputeId).get();
    if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Dispute not found.');
    const x = snap.data()!;
    const names = await this.namesFor([x.reporterId, x.againstId]);

    let ride: Record<string, unknown> | null = null;
    if (x.rideId) {
      const rs = await this.db.collection(RIDES).doc(String(x.rideId)).get();
      if (rs.exists) {
        const r = rs.data()!;
        ride = {
          rideId: rs.id,
          state: r.state ?? null,
          pickup: r.pickup?.address ?? null,
          destination: r.destination?.address ?? null,
        };
      }
    }

    return {
      disputeId,
      status: String(x.status ?? 'OPEN').toUpperCase(),
      category: x.category ?? null,
      subject: x.subject ?? null,
      description: x.description ?? x.reason ?? null,
      rideId: x.rideId ?? null,
      reporter: x.reporterId ? { uid: String(x.reporterId), name: names.get(String(x.reporterId)) ?? '—' } : null,
      against: x.againstId ? { uid: String(x.againstId), name: names.get(String(x.againstId)) ?? '—' } : null,
      ride,
      resolution: x.resolution ?? null,
      resolutionNote: x.resolutionNote ?? null,
      resolvedBy: x.resolvedBy ?? null,
      resolvedAt: iso(x.resolvedAt),
      createdAt: iso(x.createdAt),
    };
  }

  /**
   * Resolve/dismiss (spec §7): OPEN only → status + resolvedBy/At +
   * resolutionNote + outbox notify event.
   */
  async resolve(
    disputeId: string,
    actorUid: string,
    body: { resolution?: unknown; note?: unknown; actionTaken?: unknown },
  ) {
    const resolution = String(body.resolution ?? '').toLowerCase();
    if (resolution !== 'resolved' && resolution !== 'dismissed') {
      throw new OperatorError('VALIDATION_ERROR', 400, "resolution must be 'resolved' or 'dismissed'.");
    }
    const note = typeof body.note === 'string' ? body.note.trim() : '';
    if (!note) throw new OperatorError('VALIDATION_ERROR', 400, 'Resolution note is required.');

    const ref = this.db.collection(DISPUTES).doc(disputeId);
    const status = resolution.toUpperCase();
    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new OperatorError('NOT_FOUND', 404, 'Dispute not found.');
      const x = snap.data()!;
      if (String(x.status ?? 'OPEN').toUpperCase() !== 'OPEN') {
        throw new OperatorError('STATE_CONFLICT', 409, 'Dispute is already resolved or dismissed.');
      }
      tx.update(ref, {
        status,
        resolution,
        resolutionNote: note.slice(0, 2000),
        actionTaken: typeof body.actionTaken === 'string' ? body.actionTaken.slice(0, 500) : null,
        resolvedBy: actorUid,
        resolvedAt: FieldValue.serverTimestamp(),
      });
      const eventId = randomUUID();
      tx.set(this.db.collection(OUTBOX).doc(eventId), {
        eventId,
        eventType: 'dispute.resolved',
        aggregateType: 'dispute',
        aggregateId: disputeId,
        schemaVersion: 1,
        occurredAt: new Date().toISOString(),
        payload: {
          disputeId,
          resolution,
          resolvedBy: actorUid,
          reporterId: x.reporterId ?? null,
          againstId: x.againstId ?? null,
          rideId: x.rideId ?? null,
        },
        publishState: 'PENDING',
        attemptCount: 0,
        nextAttemptAt: new Date().toISOString(),
      });
    });
    return this.detail(disputeId);
  }
}
