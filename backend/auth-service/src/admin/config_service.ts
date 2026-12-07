import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import { OperatorError } from './operators_service';

const PRICING_RULES = 'pricingRules';
const FEE_POLICIES = 'feePolicies';

const NUM_FIELDS = [
  'baseFare',
  'minFare',
  'maxFare',
  'ratePerKm',
  'ratePerMin',
  'categoryMultiplier',
  'offerMinRatio',
  'offerMaxRatio',
] as const;

export class AdminConfigService {
  constructor(private readonly db: Firestore) {}

  /** All pricing rules, ordered by id (city_category). */
  async pricingRules() {
    const snap = await this.db.collection(PRICING_RULES).get();
    const rules = snap.docs
      .map((d) => {
        const r = d.data();
        return {
          ruleId: d.id,
          city: r.city ?? null,
          category: r.category ?? null,
          active: r.active === true,
          baseFare: r.baseFare ?? null,
          minFare: r.minFare ?? null,
          maxFare: r.maxFare ?? null,
          ratePerKm: r.ratePerKm ?? null,
          ratePerMin: r.ratePerMin ?? null,
          categoryMultiplier: r.categoryMultiplier ?? null,
          offerMinRatio: r.offerMinRatio ?? null,
          offerMaxRatio: r.offerMaxRatio ?? null,
          version: r.version ?? null,
          updatedBy: r.updatedBy ?? null,
        };
      })
      .sort((a, b) => a.ruleId.localeCompare(b.ruleId));
    return { rules };
  }

  /**
   * Validated upsert (spec §6): bumps version, sets updatedBy — affects new
   * estimates only (rides already priced keep their snapshot).
   */
  async upsertPricingRule(
    city: string,
    category: string,
    actorUid: string,
    body: Record<string, unknown>,
  ) {
    if (!/^[a-z0-9_-]+$/i.test(city) || !/^[a-z0-9_-]+$/i.test(category)) {
      throw new OperatorError('VALIDATION_ERROR', 400, 'Invalid city or category.');
    }
    const patch: Record<string, unknown> = {};
    for (const f of NUM_FIELDS) {
      if (body[f] === undefined) continue;
      const v = Number(body[f]);
      if (!Number.isFinite(v) || v < 0) {
        throw new OperatorError('VALIDATION_ERROR', 400, `${f} must be a non-negative number.`);
      }
      patch[f] = v;
    }
    if (body.active !== undefined) {
      if (typeof body.active !== 'boolean') {
        throw new OperatorError('VALIDATION_ERROR', 400, 'active must be boolean.');
      }
      patch.active = body.active;
    }
    if (Object.keys(patch).length === 0) {
      throw new OperatorError('VALIDATION_ERROR', 400, 'No updatable fields supplied.');
    }
    const ratios = ['offerMinRatio', 'offerMaxRatio'] as const;
    for (const r of ratios) {
      if (patch[r] !== undefined && (patch[r] as number) <= 0) {
        throw new OperatorError('VALIDATION_ERROR', 400, `${r} must be positive.`);
      }
    }
    if (
      patch.offerMinRatio !== undefined &&
      patch.offerMaxRatio !== undefined &&
      (patch.offerMinRatio as number) >= (patch.offerMaxRatio as number)
    ) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'offerMinRatio must be less than offerMaxRatio.',
      );
    }

    const ruleId = `${city.toLowerCase()}_${category.toLowerCase()}`;
    const ref = this.db.collection(PRICING_RULES).doc(ruleId);
    const snap = await ref.get();
    const previous = snap.exists ? snap.data()! : null;

    // Cross-field check against the MERGED rule — patching one bound must
    // not be able to leave minFare > maxFare on the stored doc.
    const effMin = patch.minFare ?? previous?.minFare;
    const effMax = patch.maxFare ?? previous?.maxFare;
    if (
      typeof effMin === 'number' &&
      typeof effMax === 'number' &&
      effMin > effMax
    ) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'minFare must not exceed maxFare.',
      );
    }

    await ref.set(
      {
        ...patch,
        ruleId,
        city: city.toLowerCase(),
        category: category.toLowerCase(),
        version: `${new Date().toISOString().slice(0, 10)}:admin-${actorUid.slice(0, 6)}`,
        updatedBy: actorUid,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    const next = (await ref.get()).data()!;
    return { previous, next };
  }

  /** Fee policies (commission rules) — read-only listing. */
  async feePolicies() {
    const snap = await this.db.collection(FEE_POLICIES).get();
    return {
      policies: snap.docs.map((d) => ({ policyId: d.id, ...d.data() })),
    };
  }
}
