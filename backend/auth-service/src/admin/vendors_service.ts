import type { Firestore } from 'firebase-admin/firestore';
import { logSafe } from '../http/errors';
import { cascadeVendorListingStatus } from '../marketplace/rental_listing_service';
import { cascadeServiceVendorListingStatus } from '../marketplace/service_listing_service';
import { OperatorError } from './operators_service';
import {
  VendorLifecycleError,
  applyVendorReviewTransition,
  requireVendorExpectedVersion,
  vendorStatusOf,
  type VendorApplicationStatus,
  type VendorKind,
} from '../vendors/vendor_lifecycle';

const VENDORS = 'vendors';
const VENDOR_PRIVATE = 'vendorPrivate';
const USERS = 'users';
const NOTES = 'adminUserNotes';

const VENDOR_LIST_LIMIT = 50;
/** Bounded scan window for substring search — Firestore has no
 *  case-insensitive contains operator. */
const VENDOR_SEARCH_SCAN_CAP = 300;
const APPLICATION_QUEUE_LIMIT = 50;
const VENDOR_NOTES_LIMIT = 50;

const REVIEW_QUEUE_STATUSES: VendorApplicationStatus[] = [
  'pending',
  'under_review',
  'info_requested',
];

/** Maps shared-lifecycle errors onto the Admin layer's error type. */
function toOperatorError(err: unknown): never {
  if (err instanceof VendorLifecycleError) {
    throw new OperatorError(err.code, err.httpStatus, err.message, err.details);
  }
  throw err;
}

function maskPhone(phone: unknown, unmask: boolean): string | null {
  if (typeof phone !== 'string' || !phone) return null;
  if (unmask) return phone;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '•••';
  return `•••${digits.slice(-4)}`;
}

function maskCnic(cnic: unknown, unmask: boolean): string | null {
  if (typeof cnic !== 'string' || !cnic) return null;
  return unmask ? cnic : `•••••••••${cnic.slice(-4)}`;
}

export interface VendorDirectoryItem {
  vendorId: string;
  ownerUid: string;
  kind: VendorKind;
  displayName: string;
  businessName: string | null;
  city: string;
  status: VendorApplicationStatus;
  applicationVersion: number;
  submittedAt: string | null;
}

function directoryItem(
  doc: FirebaseFirestore.QueryDocumentSnapshot,
): VendorDirectoryItem {
  const d = doc.data();
  return {
    vendorId: doc.id,
    ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : '',
    kind: (typeof d.kind === 'string' ? d.kind : 'rental') as VendorKind,
    displayName: typeof d.displayName === 'string' ? d.displayName : '—',
    businessName:
      typeof d.businessName === 'string' ? d.businessName : null,
    city: typeof d.city === 'string' ? d.city : '—',
    status: vendorStatusOf(d),
    applicationVersion:
      typeof d.applicationVersion === 'number' ? d.applicationVersion : 1,
    submittedAt:
      typeof d.onboardingSubmittedAt === 'string'
        ? d.onboardingSubmittedAt
        : null,
  };
}

/**
 * Marketplace vendor admin service (API spec §vendors, D-02).
 * All review mutations go through the shared vendor lifecycle module —
 * Admin layer adds auth/audit only, never its own status machine.
 */
export class AdminVendorsService {
  constructor(private readonly db: Firestore) {}

  /**
   * GET /v1/admin/vendors — directory + stats.
   * Filters: kind, status, city, q (displayName prefix or vendorId).
   */
  async list(opts: {
    kind?: string;
    status?: string;
    city?: string;
    q?: string;
    limit?: number;
  }) {
    const limit = Math.min(opts.limit ?? VENDOR_LIST_LIMIT, 100);

    const [
      total,
      approved,
      pending,
      underReview,
      infoRequested,
      suspended,
      rejected,
    ] = await Promise.all([
      this.db
        .collection(VENDORS)
        .count()
        .get()
        .then((s) => s.data().count)
        .catch(() => 0),
      this.countWhere('status', 'approved'),
      this.countWhere('status', 'pending'),
      this.countWhere('status', 'under_review'),
      this.countWhere('status', 'info_requested'),
      this.countWhere('status', 'suspended'),
      this.countWhere('status', 'rejected'),
    ]);

    // kind/status always filter server-side — including when a search term
    // is present. Firestore cannot substring-match, so q is applied as a
    // case-insensitive in-memory filter over a bounded scan; the exact-id
    // shortcut keeps deep-link lookups O(1).
    const q = (opts.q ?? '').trim().toLowerCase();
    let vendors: ReturnType<typeof directoryItem>[];
    if (q) {
      const byId = await this.db.collection(VENDORS).doc(opts.q!.trim()).get();
      if (byId.exists) {
        vendors = [directoryItem(byId as FirebaseFirestore.QueryDocumentSnapshot)];
        if (!this.matchesFilters(vendors[0], opts)) vendors = [];
      } else {
        let query = this.db.collection(VENDORS) as FirebaseFirestore.Query;
        if (opts.kind && opts.kind !== 'all') {
          query = query.where('kind', '==', opts.kind);
        }
        if (opts.status && opts.status !== 'all') {
          query = query.where('status', '==', opts.status);
        }
        const scan = await query.limit(VENDOR_SEARCH_SCAN_CAP).get();
        vendors = scan.docs
          .map(directoryItem)
          .filter(
            (v) =>
              v.displayName.toLowerCase().includes(q) ||
              v.vendorId.toLowerCase().includes(q) ||
              (v.businessName ?? '').toLowerCase().includes(q),
          )
          .slice(0, limit);
      }
    } else {
      let query = this.db.collection(VENDORS) as FirebaseFirestore.Query;
      if (opts.kind && opts.kind !== 'all') {
        query = query.where('kind', '==', opts.kind);
      }
      if (opts.status && opts.status !== 'all') {
        query = query.where('status', '==', opts.status);
      }
      const snap = await query.limit(limit).get();
      vendors = snap.docs.map(directoryItem);
    }

    if (opts.city && opts.city.trim()) {
      const city = opts.city.trim().toLowerCase();
      vendors = vendors.filter((v) =>
        v.city.toLowerCase().includes(city),
      );
    }

    return {
      vendors,
      stats: {
        total,
        approved,
        underReview: pending + underReview + infoRequested,
        suspended,
        rejected,
      },
      nextCursor: null,
    };
  }

  private matchesFilters(
    v: ReturnType<typeof directoryItem>,
    opts: { kind?: string; status?: string },
  ): boolean {
    if (opts.kind && opts.kind !== 'all' && v.kind !== opts.kind) return false;
    if (opts.status && opts.status !== 'all' && v.status !== opts.status) {
      return false;
    }
    return true;
  }

  private async countWhere(field: string, value: string): Promise<number> {
    return this.db
      .collection(VENDORS)
      .where(field, '==', value)
      .count()
      .get()
      .then((s) => s.data().count)
      .catch(() => 0);
  }

  /**
   * GET /v1/admin/vendors/applications — review queue (oldest first).
   * Optional kind filter.
   */
  async applications(opts: { kind?: string } = {}) {
    let query = this.db
      .collection(VENDORS)
      .where('status', 'in', REVIEW_QUEUE_STATUSES);
    if (opts.kind && opts.kind !== 'all') {
      query = query.where('kind', '==', opts.kind);
    }
    const snap = await query.limit(APPLICATION_QUEUE_LIMIT).get();
    return snap.docs
      .map(directoryItem)
      .sort((a, b) =>
        (a.submittedAt ?? '') < (b.submittedAt ?? '') ? -1 : 1,
      );
  }

  /**
   * GET /v1/admin/vendors/applications/:vendorId — full application.
   * vendorPrivate fields masked unless caller holds vendors.review.pii.
   */
  async applicationDetail(vendorId: string, unmaskPii: boolean) {
    const [vSnap, pSnap] = await Promise.all([
      this.db.collection(VENDORS).doc(vendorId).get(),
      this.db.collection(VENDOR_PRIVATE).doc(vendorId).get(),
    ]);
    if (!vSnap.exists) {
      throw new OperatorError('NOT_FOUND', 404, 'Vendor not found.');
    }
    const v = vSnap.data()!;
    const p = pSnap.exists ? pSnap.data()! : {};
    const uSnap = await this.db
      .collection(USERS)
      .doc(typeof v.ownerUid === 'string' ? v.ownerUid : '')
      .get();
    const u = uSnap.exists ? uSnap.data()! : {};
    // Availability lives on drivers/{ownerUid} for logistics partners —
    // surface it so operators can see/enforce online state from here.
    const drvSnap = await this.db
      .collection('drivers')
      .doc(typeof v.ownerUid === 'string' ? v.ownerUid : '')
      .get();
    const drv = drvSnap.exists ? drvSnap.data()! : {};
    // Logistics partners onboard via vendorApplications.cargo on the user
    // doc — contact/documents live there, not in vendorPrivate.
    const cargoApp = (
      (u.vendorApplications as Record<string, unknown> | undefined)?.cargo as
        | Record<string, unknown>
        | undefined
    ) ?? {};
    const cargoDetails = (cargoApp.details ?? {}) as Record<string, unknown>;
    const contactPhone =
      p.phone ?? cargoDetails['contactNumber'];

    return {
      vendorId,
      ownerUid: typeof v.ownerUid === 'string' ? v.ownerUid : null,
      kind: v.kind ?? null,
      status: vendorStatusOf(v),
      availabilityState: drv.availabilityState ?? 'offline',
      availabilityRestriction:
        drv.availabilityRestriction != null &&
        typeof drv.availabilityRestriction === 'object'
          ? {
              active:
                (drv.availabilityRestriction as Record<string, unknown>)
                  .active === true,
              reason:
                (drv.availabilityRestriction as Record<string, unknown>)
                  .reason ?? null,
            }
          : null,
      applicationVersion:
        typeof v.applicationVersion === 'number' ? v.applicationVersion : 1,
      displayName: v.displayName ?? null,
      businessName: v.businessName ?? null,
      city: v.city ?? null,
      serviceAreas: Array.isArray(v.serviceAreas) ? v.serviceAreas : [],
      serviceCategories: Array.isArray(v.serviceCategories)
        ? v.serviceCategories
        : [],
      approvedCategories: Array.isArray(v.approvedCategories)
        ? v.approvedCategories
        : [],
      businessType: typeof v.businessType === 'string' ? v.businessType : null,
      experience: typeof v.experience === 'string' ? v.experience : null,
      businessAddress:
        typeof v.businessAddress === 'string' ? v.businessAddress : null,
      propertyType:
        typeof v.propertyType === 'string' ? v.propertyType : null,
      about: typeof v.about === 'string' ? v.about : null,
      publicContactConsent: v.publicContactConsent === true,
      accountPhone: maskPhone(u.phoneNumber, unmaskPii),
      private: {
        legalName: unmaskPii ? (p.legalName ?? null) : p.legalName ? '•••••' : null,
        cnicNumber: maskCnic(p.cnicNumber, unmaskPii),
        phone: maskPhone(contactPhone, unmaskPii),
        email: unmaskPii ? (p.email ?? null) : p.email ? '•••@•••' : null,
        businessRegNo: unmaskPii
          ? (p.businessRegNo ?? null)
          : p.businessRegNo
            ? '•••••'
            : null,
      },
      // KYC document images are PII-gated exactly like the CNIC number:
      // full data URLs only with vendors.review.pii; otherwise presence only.
      documents: (() => {
        const docs = {
          ...((cargoApp.documents != null &&
          typeof cargoApp.documents === 'object'
            ? cargoApp.documents
            : {}) as Record<string, unknown>),
          ...((p.documents != null && typeof p.documents === 'object'
            ? p.documents
            : {}) as Record<string, unknown>),
        };
        if (
          docs['vehiclePhoto'] === undefined &&
          typeof cargoApp['vehiclePhotoData'] === 'string'
        ) {
          docs['vehiclePhoto'] = cargoApp['vehiclePhotoData'];
        }
        const keys = ['cnicFront', 'cnicBack', 'businessLicense', 'servicePhoto', 'ownershipDocument', 'propertyPhoto', 'hostPhoto', 'registrationCertificate', 'cnicPhoto', 'businessDocument', 'vehiclePhoto'];
        const out: Record<string, unknown> = {};
        for (const key of keys) {
          const v2 = docs[key];
          if (typeof v2 !== 'string' || !v2) continue;
          out[key] = unmaskPii ? v2 : '•••••';
        }
        const photos = docs['propertyPhotos'];
        if (Array.isArray(photos) && photos.length > 0) {
          out['propertyPhotos'] = unmaskPii ? photos : photos.map(() => '•••••');
        }
        return Object.keys(out).length > 0 ? out : null;
      })(),
      review: {
        submittedAt: v.onboardingSubmittedAt ?? null,
        approvedBy: v.approvedBy ?? null,
        approvedAt: v.approvedAt ?? null,
        rejectionReason: v.rejectionReason ?? null,
        infoRequestNote: v.infoRequestNote ?? null,
        reviewedBy: v.reviewedBy ?? null,
        reviewedAt: v.reviewedAt ?? null,
        canResubmit: v.canResubmit === true,
      },
      createdAt: v.createdAt ?? null,
      updatedAt: v.updatedAt ?? null,
    };
  }

  /**
   * GET /v1/admin/vendors/:vendorId — vendor 360: application detail +
   * operational stats + internal notes.
   */
  async detail(vendorId: string, unmaskPii: boolean) {
    const [app, notesSnap] = await Promise.all([
      this.applicationDetail(vendorId, unmaskPii),
      this.db
        .collection(NOTES)
        .where('targetType', '==', 'vendor')
        .where('targetId', '==', vendorId)
        .limit(VENDOR_NOTES_LIMIT)
        .get()
        .catch(() => null),
    ]);
    const v = (
      await this.db.collection(VENDORS).doc(vendorId).get()
    ).data()!;
    return {
      ...app,
      stats: {
        ratingAvg: typeof v.ratingAvg === 'number' ? v.ratingAvg : 0,
        ratingCount: typeof v.ratingCount === 'number' ? v.ratingCount : 0,
        completedJobs:
          typeof v.completedJobs === 'number' ? v.completedJobs : 0,
      },
      suspension: {
        suspendedBy: v.suspendedBy ?? null,
        suspendedAt: v.suspendedAt ?? null,
        suspensionReason: v.suspensionReason ?? null,
      },
      notes: (notesSnap?.docs ?? [])
        .map((n) => ({
          noteId: n.id,
          body: n.data().body ?? '',
          createdBy: n.data().createdBy ?? null,
          createdAt: n.data().createdAt ?? null,
        }))
        .sort((a, b) =>
          String(b.createdAt).localeCompare(String(a.createdAt)),
        ),
    };
  }

  /**
   * Review mutations — all through the shared lifecycle (D-02/D-03):
   * expectedApplicationVersion required → STALE_APPLICATION_VERSION /
   * STATE_CONFLICT / SELF_ACTION_DENIED. vendors doc + statusEvents row
   * written atomically.
   */
  private async reviewMutation(
    action: 'approve' | 'reject' | 'request_info' | 'reopen' | 'suspend' | 'reactivate',
    actorUid: string,
    vendorId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    try {
      const expectedApplicationVersion = requireVendorExpectedVersion(body);
      const reason =
        typeof body.reason === 'string' ? body.reason.trim() : '';
      const note = typeof body.note === 'string' ? body.note.trim() : '';
      if (action === 'reject' && reason.length < 3) {
        throw new VendorLifecycleError(
          'VALIDATION_ERROR',
          400,
          'reason is required (min 3 chars).',
        );
      }
      if (action === 'request_info' && note.length < 3) {
        throw new VendorLifecycleError(
          'VALIDATION_ERROR',
          400,
          'note is required (min 3 chars).',
        );
      }
      if (action === 'suspend' && reason.length < 3) {
        throw new VendorLifecycleError(
          'VALIDATION_ERROR',
          400,
          'reason is required (min 3 chars).',
        );
      }
      await this.db.runTransaction((tx) =>
        applyVendorReviewTransition(
          this.db,
          tx,
          action,
          actorUid,
          vendorId,
          new Date().toISOString(),
          {
            expectedApplicationVersion,
            ...(reason ? { reason } : {}),
            ...(note ? { note } : {}),
            ...(typeof body.requestId === 'string'
              ? { requestId: body.requestId }
              : {}),
          },
        ),
      );
    } catch (err) {
      toOperatorError(err);
    }
  }

  async approve(
    actorUid: string,
    vendorId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('approve', actorUid, vendorId, body);
  }

  async reject(
    actorUid: string,
    vendorId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('reject', actorUid, vendorId, body);
  }

  async requestInfo(
    actorUid: string,
    vendorId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('request_info', actorUid, vendorId, body);
  }

  async reopen(
    actorUid: string,
    vendorId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('reopen', actorUid, vendorId, body);
  }

  async suspend(
    actorUid: string,
    vendorId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('suspend', actorUid, vendorId, body);
    // Best-effort cascade: pull the vendor's public listings off-market.
    try {
      // Module-isolated cascades: each is a no-op for the other kind's
      // vendor id, so a rental suspension never touches services listings.
      await cascadeVendorListingStatus(this.db, vendorId, 'suspended');
      await cascadeServiceVendorListingStatus(this.db, vendorId, 'suspended');
    } catch (err) {
      logSafe('vendor_listing_cascade_failed', {
        vendorId,
        status: 'suspended',
        errorType: err instanceof Error ? err.name : 'unknown',
      });
    }
  }

  async reactivate(
    actorUid: string,
    vendorId: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    await this.reviewMutation('reactivate', actorUid, vendorId, body);
    // Best-effort cascade: restore listings suspended only via vendor cascade.
    try {
      await cascadeVendorListingStatus(this.db, vendorId, 'approved');
      await cascadeServiceVendorListingStatus(this.db, vendorId, 'approved');
    } catch (err) {
      logSafe('vendor_listing_cascade_failed', {
        vendorId,
        status: 'approved',
        errorType: err instanceof Error ? err.name : 'unknown',
      });
    }
  }

  /**
   * PATCH /v1/admin/vendors/:vendorId — operational fields only:
   * displayName, businessName, city, serviceAreas. Identity/private/status
   * fields rejected (spec §vendors PATCH row).
   */
  async patchFields(
    actorUid: string,
    vendorId: string,
    body: Record<string, unknown>,
  ): Promise<{ changed: Record<string, unknown> }> {
    const vRef = this.db.collection(VENDORS).doc(vendorId);
    const snap = await vRef.get();
    if (!snap.exists) {
      throw new OperatorError('NOT_FOUND', 404, 'Vendor not found.');
    }

    const allowed = new Set([
      'displayName',
      'businessName',
      'city',
      'serviceAreas',
    ]);
    const extra = Object.keys(body).filter((k) => !allowed.has(k));
    if (extra.length > 0) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        `body contains disallowed fields: ${extra.join(', ')}.`,
      );
    }
    if (Object.keys(body).length === 0) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'body must contain at least one editable field.',
      );
    }

    const patch: Record<string, unknown> = {};
    const changed: Record<string, unknown> = {};
    if (body.displayName !== undefined) {
      if (
        typeof body.displayName !== 'string' ||
        body.displayName.trim().length < 2 ||
        body.displayName.trim().length > 64
      ) {
        throw new OperatorError(
          'VALIDATION_ERROR',
          400,
          'displayName must be 2–64 characters.',
        );
      }
      patch.displayName = body.displayName.trim();
      changed.displayName = patch.displayName;
    }
    if (body.businessName !== undefined) {
      if (
        body.businessName !== null &&
        (typeof body.businessName !== 'string' ||
          body.businessName.trim().length > 80)
      ) {
        throw new OperatorError(
          'VALIDATION_ERROR',
          400,
          'businessName must be a string ≤ 80 characters.',
        );
      }
      patch.businessName =
        body.businessName === null ? null : body.businessName.trim();
      changed.businessName = patch.businessName;
    }
    if (body.city !== undefined) {
      if (
        typeof body.city !== 'string' ||
        body.city.trim().length < 2 ||
        body.city.trim().length > 64
      ) {
        throw new OperatorError(
          'VALIDATION_ERROR',
          400,
          'city must be 2–64 characters.',
        );
      }
      patch.city = body.city.trim();
      changed.city = patch.city;
    }
    if (body.serviceAreas !== undefined) {
      if (
        !Array.isArray(body.serviceAreas) ||
        body.serviceAreas.length === 0 ||
        body.serviceAreas.length > 20 ||
        body.serviceAreas.some(
          (a) => typeof a !== 'string' || a.trim().length < 2,
        )
      ) {
        throw new OperatorError(
          'VALIDATION_ERROR',
          400,
          'serviceAreas must be 1–20 strings.',
        );
      }
      patch.serviceAreas = [
        ...new Set(
          (body.serviceAreas as string[]).map((a) => a.trim()),
        ),
      ];
      changed.serviceAreas = patch.serviceAreas;
    }

    patch.updatedAt = new Date().toISOString();
    patch.updatedBy = actorUid;
    await vRef.update(patch);
    return { changed };
  }

  /** GET /v1/admin/vendors/:vendorId/notes — internal notes (append-only). */
  async notes(vendorId: string) {
    const snap = await this.db
      .collection(NOTES)
      .where('targetType', '==', 'vendor')
      .where('targetId', '==', vendorId)
      .limit(VENDOR_NOTES_LIMIT)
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
        .sort((a, b) =>
          String(b.createdAt).localeCompare(String(a.createdAt)),
        ),
    };
  }

  /** POST /v1/admin/vendors/:vendorId/notes — append internal note (D-12). */
  async addNote(
    actorUid: string,
    vendorId: string,
    body: Record<string, unknown>,
  ) {
    const text =
      typeof body.body === 'string' ? body.body.trim() : '';
    if (text.length < 1 || text.length > 2000) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'body must be 1–2000 characters.',
      );
    }
    const snap = await this.db.collection(VENDORS).doc(vendorId).get();
    if (!snap.exists) {
      throw new OperatorError('NOT_FOUND', 404, 'Vendor not found.');
    }
    const note = {
      targetType: 'vendor',
      targetId: vendorId,
      body: text,
      createdBy: actorUid,
      createdAt: new Date().toISOString(),
    };
    const ref = await this.db.collection(NOTES).add(note);
    return { noteId: ref.id, ...note };
  }
}
