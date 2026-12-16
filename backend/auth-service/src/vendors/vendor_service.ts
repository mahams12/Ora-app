import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import type { AuthenticatedCaller } from '../types';
import { serviceCategoryIds } from '../marketplace/catalogue/catalogue.js';
import { writeAdminNotification } from '../admin/notifications.js';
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
  /** Services module only: categories requested at registration — admin
   *  approval of the registration approves this set. */
  serviceCategories: string[] | null;
  /** Professional details the registration form collects — previously
   *  gathered on-device but silently dropped before transmission. */
  businessType: string | null;
  experience: string | null;
  businessAddress: string | null;
  /** Rental host applications: the property type selected at registration
   *  (Hotel / House / Apartment / …) — previously collected on-device but
   *  silently dropped before transmission. */
  propertyType: string | null;
  /** Free-text description — service vendors: "About your services"; rental
   *  hosts: property details. Same field, two form labels. */
  about: string | null;
  /** KYC/verification document images (data URLs) — stored in vendorPrivate,
   *  never in the public vendor doc. Optional keys; presence depends on what
   *  the client submitted. */
  documents: VendorDocuments | null;
}

export interface VendorDocuments {
  cnicFront?: string;
  cnicBack?: string;
  businessLicense?: string;
  servicePhoto?: string;
  /** Rental host applications: ownership/title/agreement document, property
   *  and host photos — same validation pipeline as the service documents. */
  ownershipDocument?: string;
  propertyPhoto?: string;
  /** Rental hosts can attach several photos of the place — array of image
   *  data URLs (max 4), same per-image validation and shared byte budget
   *  as the single-document keys. */
  propertyPhotos?: string[];
  hostPhoto?: string;
}

const DOCUMENT_KEYS = [
  'cnicFront',
  'cnicBack',
  'businessLicense',
  'servicePhoto',
  'ownershipDocument',
  'propertyPhoto',
  'hostPhoto',
] as const;
const DOCUMENT_IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const DOCUMENT_PDF_RE = /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/;
/** Compressed client images always fit the image budget. PDFs cannot be
 *  compressed client-side, so they get a larger-but-bounded cap — the
 *  combined worst case stays far under Firestore's 1 MiB document limit
 *  since documents only ever live in vendorPrivate. */
const MAX_DOCUMENT_IMAGE_BYTES = 120 * 1024;
const MAX_DOCUMENT_PDF_BYTES = 250 * 1024;
const MAX_DOCUMENT_TOTAL_BYTES = 520 * 1024;

function decodedBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  return Math.floor((b64.length * 3) / 4);
}

function parseDocuments(value: unknown): VendorDocuments | null {
  if (value == null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) {
    return invalid('documents', 'must be an object of image data URLs.');
  }
  const out: VendorDocuments = {};
  let total = 0;
  const checkOne = (key: string, raw: unknown): string | null => {
    if (raw == null) return null;
    const isImage = typeof raw === 'string' && DOCUMENT_IMAGE_RE.test(raw);
    const isPdf = typeof raw === 'string' && DOCUMENT_PDF_RE.test(raw);
    if (typeof raw !== 'string' || (!isImage && !isPdf)) {
      return invalid(
        `documents.${key}`,
        'must be a jpeg/png/webp image or pdf data URL.',
      );
    }
    const size = decodedBytes(raw);
    const cap = isPdf ? MAX_DOCUMENT_PDF_BYTES : MAX_DOCUMENT_IMAGE_BYTES;
    if (size > cap) {
      return invalid(
        `documents.${key}`,
        `exceeds the ${Math.floor(cap / 1024)}KB per-document limit.`,
      );
    }
    total += size;
    return raw;
  };
  for (const key of DOCUMENT_KEYS) {
    const checked = checkOne(key, (value as Record<string, unknown>)[key]);
    if (checked != null) out[key] = checked;
  }
  const photosRaw = (value as Record<string, unknown>).propertyPhotos;
  if (photosRaw != null) {
    if (!Array.isArray(photosRaw) || photosRaw.length > 4) {
      return invalid('documents.propertyPhotos', 'must be an array of at most 4 images.');
    }
    const photos: string[] = [];
    for (const item of photosRaw) {
      const checked = checkOne('propertyPhotos', item);
      if (checked != null) photos.push(checked);
    }
    if (photos.length > 0) out.propertyPhotos = photos;
  }
  if (total > MAX_DOCUMENT_TOTAL_BYTES) {
    return invalid(
      'documents',
      'combined document images are too large — retake or compress them.',
    );
  }
  return Object.keys(out).length > 0 ? out : null;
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

  // Services providers select one or more categories at registration —
  // the admin approves the registration and its categories together.
  let serviceCategories: string[] | null = null;
  if (kind === 'service') {
    const raw = fields.serviceCategories;
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > 11) {
      return invalid(
        'serviceCategories',
        'must be a list of 1–11 service category ids.',
      );
    }
    const valid = new Set(serviceCategoryIds());
    const out: string[] = [];
    for (const item of raw) {
      if (typeof item !== 'string' || !valid.has(item)) {
        return invalid(
          'serviceCategories',
          `contains unknown category id '${String(item)}'.`,
        );
      }
      out.push(item);
    }
    serviceCategories = [...new Set(out)];
  }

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
  const businessType = optionalString(fields, 'businessType', 40);
  const experience = optionalString(fields, 'experience', 40);
  const businessAddress = optionalString(fields, 'businessAddress', 200);
  const propertyType = optionalString(fields, 'propertyType', 60);
  const about = optionalString(fields, 'about', 1000);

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
    serviceCategories,
    businessType,
    experience,
    businessAddress,
    propertyType,
    about,
    documents: parseDocuments(fields.documents),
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
    // Resubmission prefill: the vendor reads back their own previously
    // submitted application so the form can restore every field instead of
    // forcing them to retype everything on each review round. Private KYC
    // fields are the caller's own data — this endpoint is scoped by auth to
    // the owner uid, so no cross-vendor exposure exists.
    const privSnap = await this.db
      .collection(VENDOR_PRIVATE)
      .doc(snap.id)
      .get();
    const priv = privSnap.exists ? privSnap.data()! : {};
    const priorDocs =
      priv.documents != null && typeof priv.documents === 'object'
        ? Object.keys(priv.documents as Record<string, unknown>).filter(
            (k) => {
              const v = (priv.documents as Record<string, unknown>)[k];
              // Arrays count too — propertyPhotos is a string[] so a host
              // resubmitting sees their photos are already on file.
              if (Array.isArray(v)) return v.length > 0;
              return typeof v === 'string' && v.length > 0;
            },
          )
        : [];
    const application = {
      displayName: typeof data.displayName === 'string' ? data.displayName : null,
      businessName:
        typeof data.businessName === 'string' ? data.businessName : null,
      city: typeof data.city === 'string' ? data.city : null,
      serviceAreas: Array.isArray(data.serviceAreas) ? data.serviceAreas : [],
      serviceCategories: Array.isArray(data.serviceCategories)
        ? data.serviceCategories
        : [],
      businessType:
        typeof data.businessType === 'string' ? data.businessType : null,
      experience:
        typeof data.experience === 'string' ? data.experience : null,
      businessAddress:
        typeof data.businessAddress === 'string' ? data.businessAddress : null,
      propertyType:
        typeof data.propertyType === 'string' ? data.propertyType : null,
      about: typeof data.about === 'string' ? data.about : null,
      legalName: typeof priv.legalName === 'string' ? priv.legalName : null,
      cnicNumber: typeof priv.cnicNumber === 'string' ? priv.cnicNumber : null,
      phone: typeof priv.phone === 'string' ? priv.phone : null,
      businessRegNo:
        typeof priv.businessRegNo === 'string' ? priv.businessRegNo : null,
      documentsOnFile: priorDocs,
    };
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
      serviceCategories: Array.isArray(data.serviceCategories)
        ? data.serviceCategories
        : [],
      approvedCategories: Array.isArray(data.approvedCategories)
        ? data.approvedCategories
        : [],
      application,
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
      const [userSnap, vSnap, pSnap] = await Promise.all([
        tx.get(uRef),
        tx.get(vRef),
        tx.get(pRef),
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
        ...(application.serviceCategories != null
          ? { serviceCategories: application.serviceCategories }
          : {}),
        ...(application.businessType != null
          ? { businessType: application.businessType }
          : {}),
        ...(application.experience != null
          ? { experience: application.experience }
          : {}),
        ...(application.businessAddress != null
          ? { businessAddress: application.businessAddress }
          : {}),
        ...(application.propertyType != null
          ? { propertyType: application.propertyType }
          : {}),
        ...(application.about != null ? { about: application.about } : {}),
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
        ...(application.documents != null
          ? {
              // Key-wise merge over whatever is already on file — a
              // resubmission that only re-uploads one document must not
              // wipe the others the vendor submitted previously.
              documents: {
                ...((pSnap.exists ? pSnap.data()! : {}).documents != null &&
                typeof (pSnap.data()!).documents === 'object'
                  ? ((pSnap.data()!).documents as Record<string, unknown>)
                  : {}),
                ...application.documents,
              },
            }
          : {}),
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

    // Post-commit ops notification — a lost notification must never roll
    // back a registration, so the write is fire-and-forget after commit.
    if (!result.unchanged && result.applicationStatus === 'pending') {
      await writeAdminNotification(this.db, {
        type: 'provider_registration_submitted',
        module: application.kind === 'service' ? 'services' : 'rental',
        targetId: vendorId,
        title: `New ${application.kind} provider registration — ${application.displayName}`,
      });
    }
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
