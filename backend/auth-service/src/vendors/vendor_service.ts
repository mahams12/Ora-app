import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import type { AuthenticatedCaller } from '../types';
import {
  parseVendorKind,
  VENDOR_RESUBMIT_REVIEW_FIELDS,
  vendorDocId,
  VendorLifecycleError,
  vendorStatusOf,
  writeVendorStatusEvent,
  type VendorApplicationStatus,
  type VendorKind,
} from './vendor_lifecycle';

const VENDORS = 'vendors';
const VENDOR_PRIVATE = 'vendorPrivate';
const USERS = 'users';

export interface VendorRoleSummary {
  vendorId: string;
  kind: VendorKind;
  status: VendorApplicationStatus;
}

interface VendorApplication {
  kind: VendorKind;
  displayName: string;
  businessName: string | null;
  city: string;
  serviceAreas: string[];
  publicContactConsent: boolean;
  legalName: string;
  cnicNumber: string;
  phone: string | null;
  email: string | null;
  businessRegNo: string | null;
}

function invalid(field: string, message: string): never {
  throw new VendorLifecycleError(
    'VALIDATION_ERROR',
    400,
    `${field} ${message}`,
  );
}

function requiredString(
  fields: Record<string, unknown>,
  field: string,
  minLength: number,
  maxLength: number,
): string {
  const value = fields[field];
  if (typeof value !== 'string') {
    return invalid(field, 'must be a string.');
  }
  const normalized = value.trim();
  if (normalized.length < minLength || normalized.length > maxLength) {
    return invalid(
      field,
      `must be between ${minLength} and ${maxLength} characters.`,
    );
  }
  return normalized;
}

function optionalString(
  fields: Record<string, unknown>,
  field: string,
  maxLength: number,
): string | null {
  const value = fields[field];
  if (value == null) return null;
  if (typeof value !== 'string') {
    return invalid(field, 'must be a string.');
  }
  const normalized = value.trim();
  if (normalized.length > maxLength) {
    return invalid(field, `must be at most ${maxLength} characters.`);
  }
  return normalized === '' ? null : normalized;
}

function parseServiceAreas(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20) {
    return invalid('serviceAreas', 'must be a list of 1–20 areas.');
  }
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') {
      return invalid('serviceAreas', 'must contain strings only.');
    }
    const v = item.trim();
    if (v.length < 2 || v.length > 64) {
      return invalid('serviceAreas', 'entries must be 2–64 characters.');
    }
    out.push(v);
  }
  return [...new Set(out)];
}

function parseApplication(body: unknown): VendorApplication {
  if (body == null || typeof body !== 'object' || Array.isArray(body)) {
    return invalid('application', 'must be an object.');
  }
  const fields = body as Record<string, unknown>;

  const kind = parseVendorKind(fields.kind);
  if (!kind) {
    return invalid('kind', 'must be one of rental, service, logistics.');
  }

  const displayName = requiredString(fields, 'displayName', 2, 64);
  const businessName = optionalString(fields, 'businessName', 80);
  const city = requiredString(fields, 'city', 2, 64);
  const serviceAreas = parseServiceAreas(fields.serviceAreas);

  if (fields.publicContactConsent !== true) {
    return invalid(
      'publicContactConsent',
      'must be true — the public display name may be shown to customers.',
    );
  }

  const priv = fields.private;
  if (priv == null || typeof priv !== 'object' || Array.isArray(priv)) {
    return invalid('private', 'must be an object.');
  }
  const p = Object.fromEntries(
    Object.entries(priv as Record<string, unknown>).map(([k, v]) => [
      `private.${k}`,
      v,
    ]),
  );
  const legalName = requiredString(p, 'private.legalName', 2, 80);

  const cnicInput = p['private.cnicNumber'];
  if (
    typeof cnicInput !== 'string' ||
    !/^\d{5}-?\d{7}-?\d$/.test(cnicInput.trim())
  ) {
    return invalid('private.cnicNumber', 'must match #####-#######-#.');
  }
  const cnicNumber = cnicInput.trim().replaceAll('-', '');

  const phone = optionalString(p, 'private.phone', 20);
  const emailRaw = optionalString(p, 'private.email', 120);
  if (emailRaw != null && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailRaw)) {
    return invalid('private.email', 'must be a valid email address.');
  }
  const businessRegNo = optionalString(p, 'private.businessRegNo', 40);

  return {
    kind,
    displayName,
    businessName,
    city,
    serviceAreas,
    publicContactConsent: true,
    legalName,
    cnicNumber,
    phone,
    email: emailRaw,
    businessRegNo,
  };
}

function nextActionFor(
  status: VendorApplicationStatus,
  canResubmit: boolean,
): string {
  switch (status) {
    case 'pending':
    case 'under_review':
      return 'wait_for_review';
    case 'info_requested':
      return 'resubmit_application';
    case 'approved':
      return 'none';
    case 'rejected':
      return canResubmit ? 'resubmit_application' : 'contact_support';
    case 'suspended':
      return 'contact_support';
  }
}

export class VendorService {
  constructor(private readonly db: Firestore) {}

  /** All vendor profiles owned by the caller (for /me + status). */
  async listForOwner(uid: string): Promise<VendorRoleSummary[]> {
    const snap = await this.db
      .collection(VENDORS)
      .where('ownerUid', '==', uid)
      .get();
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        vendorId: d.id,
        kind: (data.kind as VendorKind) ?? 'rental',
        status: vendorStatusOf(data),
      };
    });
  }

  /** Per-kind status for the signed-in vendor (D-23 analogue). */
  async applicationStatus(uid: string, kindRaw: unknown) {
    const kind = parseVendorKind(kindRaw);
    if (!kind) {
      return invalid('kind', 'must be one of rental, service, logistics.');
    }
    const snap = await this.db
      .collection(VENDORS)
      .doc(vendorDocId(uid, kind))
      .get();
    if (!snap.exists) {
      return {
        vendorId: vendorDocId(uid, kind),
        kind,
        applicationStatus: 'none',
        applicationVersion: 0,
        canResubmit: false,
        nextAction: 'submit_application',
      };
    }
    const data = snap.data()!;
    const status = vendorStatusOf(data);
    const canResubmit = data.canResubmit === true || status === 'info_requested';
    return {
      vendorId: snap.id,
      kind,
      applicationStatus: status,
      applicationVersion:
        typeof data.applicationVersion === 'number'
          ? data.applicationVersion
          : 1,
      canResubmit,
      nextAction: nextActionFor(status, canResubmit),
      ...(status === 'rejected' && typeof data.rejectionReason === 'string'
        ? { rejectionReason: data.rejectionReason }
        : {}),
      ...(status === 'info_requested' &&
      typeof data.infoRequestNote === 'string'
        ? { infoRequestNote: data.infoRequestNote }
        : {}),
      displayName:
        typeof data.displayName === 'string' ? data.displayName : null,
      // Surfaced so the vendor app can render the privacy toggle state —
  // the vendor's own consent flag, never the phone itself.
      publicPhoneConsent: data.publicPhoneConsent === true,
      city: typeof data.city === 'string' ? data.city : null,
      serviceAreas: Array.isArray(data.serviceAreas)
        ? data.serviceAreas
        : [],
    };
  }

  /**
   * Vendor onboarding submit (initial or resubmission). vendors/{uid}_{kind}
   * + vendorPrivate/{vendorId} + statusEvents written atomically.
   * users/{uid} is never touched — vendor roles are not users.role (D-02).
   */
  async submitOnboarding(input: {
    caller: AuthenticatedCaller;
    body: unknown;
    requestId?: string;
  }): Promise<{ httpStatus: number; body: { data: Record<string, unknown> } }> {
    const application = parseApplication(input.body);
    const nowIso = new Date().toISOString();
    const vendorId = vendorDocId(input.caller.uid, application.kind);
    const vRef = this.db.collection(VENDORS).doc(vendorId);
    const pRef = this.db.collection(VENDOR_PRIVATE).doc(vendorId);
    const uRef = this.db.collection(USERS).doc(input.caller.uid);

    const result = await this.db.runTransaction(async (tx) => {
      const [userSnap, vSnap] = await Promise.all([
        tx.get(uRef),
        tx.get(vRef),
      ]);

      if (!userSnap.exists) {
        throw new VendorLifecycleError(
          'FORBIDDEN',
          403,
          'User profile does not exist. Call POST /v1/auth/register.',
        );
      }
      const user = userSnap.data() ?? {};
      if (user.isActive === false || user.banned === true) {
        throw new VendorLifecycleError(
          'ACCOUNT_DISABLED',
          403,
          'This account is disabled.',
        );
      }

      const prior = vSnap.exists ? vSnap.data()! : null;
      const priorStatus = prior ? vendorStatusOf(prior) : null;
      if (priorStatus === 'approved') {
        const version =
          typeof prior!.applicationVersion === 'number'
            ? prior!.applicationVersion
            : 1;
        return {
          vendorId,
          kind: application.kind,
          applicationStatus: 'approved' as const,
          applicationVersion: version,
          unchanged: true,
          nextAction: 'none',
        };
      }
      if (priorStatus === 'suspended') {
        throw new VendorLifecycleError(
          'VENDOR_SUSPENDED',
          403,
          'This vendor account is suspended.',
        );
      }
      if (
        priorStatus != null &&
        !['rejected', 'info_requested'].includes(priorStatus) &&
        priorStatus !== 'pending' &&
        priorStatus !== 'under_review'
      ) {
        throw new VendorLifecycleError(
          'STATE_CONFLICT',
          409,
          `Cannot resubmit a vendor application in state "${priorStatus}".`,
        );
      }

      const priorVersion =
        prior && typeof prior.applicationVersion === 'number'
          ? prior.applicationVersion
          : 0;
      const version = priorVersion + 1;

      const patch: Record<string, unknown> = {
        vendorId,
        ownerUid: input.caller.uid,
        kind: application.kind,
        status: 'pending',
        displayName: application.displayName,
        businessName: application.businessName,
        city: application.city,
        serviceAreas: application.serviceAreas,
        publicContactConsent: application.publicContactConsent,
        applicationVersion: version,
        onboardingSubmittedAt: nowIso,
        updatedAt: nowIso,
        ...(prior
          ? Object.fromEntries(
              VENDOR_RESUBMIT_REVIEW_FIELDS.map((f) => [
                f,
                FieldValue.delete(),
              ]),
            )
          : {
              ratingAvg: 0,
              ratingCount: 0,
              completedJobs: 0,
              createdAt: nowIso,
            }),
      };

      const privatePatch: Record<string, unknown> = {
        vendorId,
        ownerUid: input.caller.uid,
        legalName: application.legalName,
        cnicNumber: application.cnicNumber,
        cnicLast4: application.cnicNumber.slice(-4),
        phone: application.phone ?? input.caller.phoneNumber ?? null,
        email: application.email ?? input.caller.email ?? null,
        businessRegNo: application.businessRegNo,
        updatedAt: nowIso,
        ...(prior ? {} : { createdAt: nowIso }),
      };

      if (vSnap.exists) {
        tx.update(vRef, patch);
      } else {
        tx.set(vRef, patch);
      }
      tx.set(pRef, privatePatch, { merge: true });
      writeVendorStatusEvent(this.db, tx, vendorId, {
        from: priorStatus,
        to: 'pending',
        actorUid: input.caller.uid,
        actorKind: 'vendor',
        at: nowIso,
        requestId: input.requestId,
      });

      return {
        vendorId,
        kind: application.kind,
        applicationStatus: 'pending' as const,
        applicationVersion: version,
        unchanged: false,
        nextAction: 'wait_for_review',
      };
    });

    return { httpStatus: 200, body: { data: result } };
  }

  /**
   * Vendor self-edit of the public profile (approved vendors only).
   * Identity/KYC fields are never editable here.
   */
  async updateProfile(input: {
    caller: AuthenticatedCaller;
    kindRaw: unknown;
    body: unknown;
    requestId?: string;
  }): Promise<{ httpStatus: number; body: { data: Record<string, unknown> } }> {
    const kind = parseVendorKind(input.kindRaw);
    if (!kind) {
      return invalid('kind', 'must be one of rental, service, logistics.');
    }
    const body = input.body;
    if (body == null || typeof body !== 'object' || Array.isArray(body)) {
      return invalid('body', 'must be an object.');
    }
    const fields = body as Record<string, unknown>;
    const allowed = new Set([
      'displayName',
      'businessName',
      'city',
      'serviceAreas',
      'publicPhoneConsent',
    ]);
    const extra = Object.keys(fields).filter((k) => !allowed.has(k));
    if (extra.length > 0) {
      return invalid(
        'body',
        `contains disallowed fields: ${extra.join(', ')}.`,
      );
    }
    if (Object.keys(fields).length === 0) {
      return invalid('body', 'must contain at least one editable field.');
    }

    const nowIso = new Date().toISOString();
    const vendorId = vendorDocId(input.caller.uid, kind);
    const vRef = this.db.collection(VENDORS).doc(vendorId);

    const result = await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(vRef);
      if (!snap.exists) {
        throw new VendorLifecycleError(
          'NOT_FOUND',
          404,
          'Vendor profile does not exist. Submit onboarding first.',
        );
      }
      const data = snap.data()!;
      const status = vendorStatusOf(data);
      if (status !== 'approved') {
        throw new VendorLifecycleError(
          'VENDOR_NOT_APPROVED',
          403,
          `Vendor profile is not editable in state "${status}".`,
        );
      }
      const patch: Record<string, unknown> = { updatedAt: nowIso };
      if (fields.displayName != null) {
        patch.displayName = requiredString(
          { v: fields.displayName },
          'v',
          2,
          64,
        );
      }
      if (fields.businessName !== undefined) {
        patch.businessName = optionalString(
          { v: fields.businessName },
          'v',
          80,
        );
      }
      if (fields.city != null) {
        patch.city = requiredString({ v: fields.city }, 'v', 2, 64);
      }
      if (fields.serviceAreas !== undefined) {
        patch.serviceAreas = parseServiceAreas(fields.serviceAreas);
      }
      if (fields.publicPhoneConsent !== undefined) {
        // Privacy-critical consent: customers only ever see the owner's
        // verified phone on listing detail when the vendor explicitly opts
        // in. Never defaults to true; absent means hidden.
        if (typeof fields.publicPhoneConsent !== 'boolean') {
          throw new VendorLifecycleError(
            'VALIDATION_ERROR',
            400,
            'publicPhoneConsent must be a boolean.',
          );
        }
        patch.publicPhoneConsent = fields.publicPhoneConsent;
      }
      tx.update(vRef, patch);
      return { vendorId, updated: Object.keys(patch).filter((k) => k !== 'updatedAt') };
    });

    return { httpStatus: 200, body: { data: result } };
  }
}
