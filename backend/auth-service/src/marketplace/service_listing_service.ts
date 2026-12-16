import {
  FieldValue,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import { RideDomainError } from '../rides/types.js';
import { lookupServiceSubcategory } from './catalogue/catalogue.js';
import { buildSearchTokens, queryTokens } from './search_tokens.js';
import { chargeListingFeeInsideTx } from '../wallet/wallet.js';
import { writeAdminNotification } from '../admin/notifications.js';

export const SERVICE_LISTINGS = 'serviceListings';
const PAGE_MAX = 50;
const SEARCH_FETCH_CAP = 100;

export type ServiceListingStatus =
  | 'draft'
  | 'pending_review'
  | 'active'
  | 'paused'
  | 'rejected'
  | 'suspended'
  // Vendor-initiated soft delete — the record stays for audit/history but
  // is excluded from every vendor and customer surface.
  | 'deleted';

const PRICE_UNITS = new Set(['job', 'hour', 'day', 'visit', 'month']);

export interface ServiceListing {
  listingId: string;
  vendorId: string;
  ownerUid: string;
  status: ServiceListingStatus;
  title: string;
  categoryId: string;
  subcategoryId: string;
  description: string;
  city: string;
  area: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  priceMinor: number;
  currency: string;
  priceUnit: string;
  features: string[];
  timing: string | null;
  // Firestore-native base64 data-url images — same budget model as rental.
  images: string[];
  coverThumb?: string | null;
  ratingAvg: number;
  ratingCount: number;
  // Optional availability window (YYYY-MM-DD); absent means always available.
  availableFrom?: string | null;
  availableTo?: string | null;
  contactNumber?: string | null;
  available?: boolean;
  // Moderated edit workflow — identical semantics to rental: editing a live
  // listing stages proposed content here; customers keep seeing the last
  // approved version until an admin approves.
  pendingEdit?: Record<string, unknown> | null;
  pendingEditAt?: string | null;
  editRejectionReason?: string | null;
  searchTokens: string[];
  version: number;
  rejectionReason: string | null;
  suspensionReason: string | null;
  suspensionCause: 'vendor' | 'admin' | null;
  preSuspensionStatus: ServiceListingStatus | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

interface VendorDoc {
  ownerUid: string;
  kind: string;
  status: string;
  displayName?: string;
  approvedCategories?: string[];
  publicPhoneConsent?: unknown;
}

function err(code: string, status: number, message: string): never {
  throw new RideDomainError(code, status, message);
}

function nowIso(): string {
  return new Date().toISOString();
}

function str(
  raw: unknown,
  field: string,
  opts: { min: number; max: number; required: boolean },
): string | null {
  if (raw == null || raw === '') {
    if (opts.required) err('VALIDATION_ERROR', 400, `${field} is required.`);
    return null;
  }
  if (typeof raw !== 'string') {
    err('VALIDATION_ERROR', 400, `${field} must be a string.`);
  }
  const v = (raw as string).trim();
  if (v.length < opts.min || v.length > opts.max) {
    err(
      'VALIDATION_ERROR',
      400,
      `${field} must be ${opts.min}–${opts.max} characters.`,
    );
  }
  return v;
}

function int(
  raw: unknown,
  field: string,
  opts: { min: number; max: number; required: boolean },
): number | null {
  if (raw == null) {
    if (opts.required) err('VALIDATION_ERROR', 400, `${field} is required.`);
    return null;
  }
  if (typeof raw !== 'number' || !Number.isInteger(raw)) {
    err('VALIDATION_ERROR', 400, `${field} must be an integer.`);
  }
  const v = raw as number;
  if (v < opts.min || v > opts.max) {
    err('VALIDATION_ERROR', 400, `${field} must be between ${opts.min} and ${opts.max}.`);
  }
  return v;
}

function num(
  raw: unknown,
  field: string,
  opts: { min: number; max: number },
): number | null {
  if (raw == null) return null;
  if (typeof raw !== 'number' || Number.isNaN(raw)) {
    err('VALIDATION_ERROR', 400, `${field} must be a number.`);
  }
  const v = raw as number;
  if (v < opts.min || v > opts.max) {
    err('VALIDATION_ERROR', 400, `${field} is out of range.`);
  }
  return v;
}

function strList(
  raw: unknown,
  field: string,
  opts: { maxItems: number; maxLen: number },
): string[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    err('VALIDATION_ERROR', 400, `${field} must be an array of strings.`);
  }
  const list = raw as unknown[];
  if (list.length > opts.maxItems) {
    err('VALIDATION_ERROR', 400, `${field} allows at most ${opts.maxItems} entries.`);
  }
  return list.map((v, i) => {
    if (typeof v !== 'string') {
      err('VALIDATION_ERROR', 400, `${field}[${i}] must be a string.`);
    }
    const s = (v as string).trim();
    if (s.length === 0 || s.length > opts.maxLen) {
      err('VALIDATION_ERROR', 400, `${field}[${i}] must be 1–${opts.maxLen} characters.`);
    }
    return s;
  });
}

function checkFields(body: Record<string, unknown>, allowed: string[]) {
  const extra = Object.keys(body).filter((k) => !allowed.includes(k));
  if (extra.length > 0) {
    err('VALIDATION_ERROR', 400, `Unknown or forbidden fields: ${extra.join(', ')}.`);
  }
}

// Same honest byte budget as rental — both systems share one ceiling and
// stay comfortably below Firestore's 1 MiB document limit.
export const MAX_IMAGES = 6;
export const MAX_IMAGE_TOTAL_BYTES = 600 * 1024;
export const MAX_COVER_THUMB_BYTES = 96 * 1024;
const IMAGE_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function base64DecodedBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  return Math.floor((b64.length * 3) / 4);
}

function validateImages(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    err('VALIDATION_ERROR', 400, 'images must be an array of image data URLs.');
  }
  if ((value as unknown[]).length > MAX_IMAGES) {
    err('VALIDATION_ERROR', 400, `A listing can have at most ${MAX_IMAGES} photos.`);
  }
  if ((value as unknown[]).length < 1) {
    err('VALIDATION_ERROR', 400, 'At least one photo is required.');
  }
  let total = 0;
  const out = (value as unknown[]).map((v, i) => {
    if (typeof v !== 'string' || !IMAGE_DATA_URL_RE.test(v)) {
      err('VALIDATION_ERROR', 400, `images[${i}] must be a jpeg, png or webp base64 data URL.`);
    }
    total += base64DecodedBytes(v as string);
    return v as string;
  });
  if (total > MAX_IMAGE_TOTAL_BYTES) {
    err(
      'IMAGE_BUDGET_EXCEEDED',
      400,
      `Photos total ${Math.ceil(total / 1024)}KB which exceeds the ${MAX_IMAGE_TOTAL_BYTES / 1024}KB per-listing budget. Remove a photo or use smaller images.`,
    );
  }
  return out;
}

function validateCoverThumb(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !IMAGE_DATA_URL_RE.test(value)) {
    err('VALIDATION_ERROR', 400, 'coverThumb must be a jpeg, png or webp base64 data URL.');
  }
  if (base64DecodedBytes(value as string) > MAX_COVER_THUMB_BYTES) {
    err('VALIDATION_ERROR', 400, `coverThumb must be at most ${MAX_COVER_THUMB_BYTES / 1024}KB.`);
  }
  return value as string;
}

const LISTING_FIELDS = [
  'title',
  'subcategoryId',
  'description',
  'city',
  'area',
  'address',
  'lat',
  'lng',
  'priceMinor',
  'priceUnit',
  'features',
  'timing',
  'images',
  'coverThumb',
  'availableFrom',
  'availableTo',
  'contactNumber',
];

interface ValidatedServiceInput {
  title: string;
  categoryId: string;
  subcategoryId: string;
  description: string;
  city: string;
  area: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  priceMinor: number;
  priceUnit: string;
  features: string[];
  timing: string | null;
  images: string[];
  coverThumb: string | null;
  availableFrom: string | null;
  availableTo: string | null;
  contactNumber: string;
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

function isoDateField(raw: unknown, field: string, required: boolean): string | null {
  if (raw == null || raw === '') {
    if (required) err('VALIDATION_ERROR', 400, `${field} is required (YYYY-MM-DD).`);
    return null;
  }
  if (typeof raw !== 'string' || !DATE_ONLY_RE.test(raw.trim())) {
    err('VALIDATION_ERROR', 400, `${field} must be a date (YYYY-MM-DD).`);
  }
  const v = (raw as string).trim();
  const [y, m, d] = v.split('-').map((x) => Number.parseInt(x, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    err('VALIDATION_ERROR', 400, `${field} is not a real calendar date.`);
  }
  return v;
}

function validateContactNumber(raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim() === '') {
    err('VALIDATION_ERROR', 400, 'contactNumber is required.');
  }
  let v = (raw as string).trim().replace(/[\s-]/g, '');
  if (/^\+92\d{10}$/.test(v)) {
    v = '0' + v.slice(3);
  } else if (/^92\d{10}$/.test(v)) {
    v = '0' + v.slice(2);
  }
  if (!/^03\d{9}$/.test(v)) {
    err('VALIDATION_ERROR', 400, 'contactNumber must be an 11-digit Pakistani mobile (03XXXXXXXXX).');
  }
  return v;
}

/// Optional availability window: both or neither, from strictly before to,
/// neither in the past. Services often have no fixed window — absent means
/// the provider works by arrangement.
function validateAvailability(body: Record<string, unknown>): {
  from: string | null;
  to: string | null;
} {
  const from = isoDateField(body.availableFrom, 'availableFrom', false);
  const to = isoDateField(body.availableTo, 'availableTo', false);
  if ((from == null) !== (to == null)) {
    err('VALIDATION_ERROR', 400, 'availableFrom and availableTo must be provided together.');
  }
  if (from == null || to == null) return { from: null, to: null };
  if (from >= to) {
    err('VALIDATION_ERROR', 400, 'availableFrom must be before availableTo.');
  }
  const today = new Date().toISOString().slice(0, 10);
  if (to < today) {
    err('VALIDATION_ERROR', 400, 'availableTo cannot be in the past.');
  }
  if (from < today) {
    err('VALIDATION_ERROR', 400, 'availableFrom cannot be in the past.');
  }
  return { from, to };
}

function validateInput(body: Record<string, unknown>): ValidatedServiceInput {
  checkFields(body, LISTING_FIELDS);
  const subcategoryId = str(body.subcategoryId, 'subcategoryId', {
    min: 1,
    max: 80,
    required: true,
  })!;
  const lookup = lookupServiceSubcategory(subcategoryId);
  if (!lookup) {
    err('VALIDATION_ERROR', 400, `subcategoryId '${subcategoryId}' is not a valid services subcategory.`);
  }
  const priceUnit = str(body.priceUnit, 'priceUnit', { min: 1, max: 10, required: true })!;
  if (!PRICE_UNITS.has(priceUnit)) {
    err('VALIDATION_ERROR', 400, `priceUnit must be one of: job, hour, day, visit, month.`);
  }
  const lat = num(body.lat, 'lat', { min: -90, max: 90 });
  const lng = num(body.lng, 'lng', { min: -180, max: 180 });
  if ((lat == null) !== (lng == null)) {
    err('VALIDATION_ERROR', 400, 'lat and lng must be provided together.');
  }
  const availability = validateAvailability(body);
  return {
    title: str(body.title, 'title', { min: 3, max: 120, required: true })!,
    categoryId: lookup.categoryId,
    subcategoryId,
    description: str(body.description, 'description', {
      min: 10,
      max: 4000,
      required: true,
    })!,
    city: str(body.city, 'city', { min: 2, max: 80, required: true })!,
    area: str(body.area, 'area', { min: 2, max: 80, required: false }),
    address: str(body.address, 'address', { min: 5, max: 300, required: false }),
    lat,
    lng,
    priceMinor: int(body.priceMinor, 'priceMinor', {
      min: 1,
      max: 1_000_000_000,
      required: true,
    })!,
    priceUnit,
    features: strList(body.features, 'features', { maxItems: 30, maxLen: 60 }),
    timing: str(body.timing, 'timing', { min: 2, max: 120, required: false }),
    images: validateImages(body.images),
    coverThumb: validateCoverThumb(body.coverThumb),
    availableFrom: availability.from,
    availableTo: availability.to,
    contactNumber: validateContactNumber(body.contactNumber),
  };
}

function tokensFor(input: ValidatedServiceInput): string[] {
  const lookup = lookupServiceSubcategory(input.subcategoryId);
  return buildSearchTokens({
    title: input.title,
    description: input.description,
    city: input.city,
    area: input.area ?? undefined,
    keywords: [
      ...(lookup?.sub.keywords ?? []),
      lookup?.sub.name ?? '',
      lookup?.categoryName ?? '',
    ],
  });
}

async function loadVendor(
  tx: Transaction,
  db: Firestore,
  vendorId: string,
): Promise<VendorDoc & { vendorId: string }> {
  const snap = await tx.get(db.collection('vendors').doc(vendorId));
  if (!snap.exists) err('VENDOR_NOT_FOUND', 404, 'Vendor not found.');
  return { vendorId, ...(snap.data() as VendorDoc) };
}

async function requireApprovedServiceVendor(
  tx: Transaction,
  db: Firestore,
  uid: string,
): Promise<VendorDoc & { vendorId: string }> {
  const vendorId = `${uid}_service`;
  const snap = await tx.get(db.collection('vendors').doc(vendorId));
  if (!snap.exists) {
    err('VENDOR_NOT_FOUND', 403, 'No services provider profile exists for this account.');
  }
  const vendor = snap.data() as VendorDoc;
  if (vendor.status !== 'approved') {
    err(
      'VENDOR_NOT_APPROVED',
      403,
      'Only approved services providers can manage listings.',
    );
  }
  return { vendorId, ...vendor };
}

/// Category-access enforcement: a listing may only be created/edited into a
/// category the admin has approved for this provider. Runs inside the same
/// transaction as the mutation so a category revocation mid-flight cannot
/// slip a listing through.
function assertCategoryApproved(
  vendor: VendorDoc,
  categoryId: string,
): void {
  const approved = Array.isArray(vendor.approvedCategories)
    ? vendor.approvedCategories
    : [];
  if (!approved.includes(categoryId)) {
    err(
      'CATEGORY_NOT_APPROVED',
      403,
      'This category is not approved for your provider profile. Request category access first.',
    );
  }
}

/// List-payload serializer — browse cards never carry phone numbers or the
/// full image set (identical privacy model to rental).
export function publicServiceSummary(l: ServiceListing, vendorName?: string) {
  const full = publicServiceListing(l, vendorName);
  const {
    images: _dropped,
    contactNumber: _contact,
    pendingEdit: _edit,
    address: _address,
    ...summary
  } = full;
  return { ...summary, imageCount: (l.images ?? []).length };
}

export function publicServiceListing(l: ServiceListing, vendorName?: string) {
  return {
    listingId: l.listingId,
    vendorId: l.vendorId,
    vendorDisplayName: vendorName ?? null,
    status: l.status,
    title: l.title,
    categoryId: l.categoryId,
    subcategoryId: l.subcategoryId,
    description: l.description,
    city: l.city,
    area: l.area,
    address: l.address,
    lat: l.lat,
    lng: l.lng,
    priceMinor: l.priceMinor,
    currency: l.currency,
    priceUnit: l.priceUnit,
    features: l.features,
    timing: l.timing,
    images: l.images ?? [],
    coverThumb: l.coverThumb ?? null,
    availableFrom: l.availableFrom ?? null,
    availableTo: l.availableTo ?? null,
    contactNumber: l.contactNumber ?? null,
    ratingAvg: l.ratingAvg,
    ratingCount: l.ratingCount,
    available: l.available !== false,
    pendingEdit: l.pendingEdit ?? null,
    pendingEditAt: l.pendingEditAt ?? null,
    editRejectionReason: l.editRejectionReason ?? null,
    version: l.version,
    rejectionReason: l.rejectionReason,
    suspensionReason: l.suspensionReason,
    suspensionCause: l.suspensionCause,
    preSuspensionStatus: l.preSuspensionStatus,
    submittedAt: l.submittedAt,
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
  };
}

// ── Vendor operations ──────────────────────────────────────────────────────

export async function createServiceListing(
  db: Firestore,
  uid: string,
  body: Record<string, unknown>,
): Promise<ServiceListing> {
  const input = validateInput(body);
  return db.runTransaction(async (tx) => {
    const vendor = await requireApprovedServiceVendor(tx, db, uid);
    assertCategoryApproved(vendor, input.categoryId);
    const ref = db.collection(SERVICE_LISTINGS).doc();
    const listing: ServiceListing = {
      listingId: ref.id,
      vendorId: vendor.vendorId,
      ownerUid: uid,
      status: 'draft',
      title: input.title,
      categoryId: input.categoryId,
      subcategoryId: input.subcategoryId,
      description: input.description,
      city: input.city,
      area: input.area,
      address: input.address,
      lat: input.lat,
      lng: input.lng,
      priceMinor: input.priceMinor,
      currency: 'PKR',
      priceUnit: input.priceUnit,
      features: input.features,
      timing: input.timing,
      images: input.images,
      coverThumb: input.coverThumb,
      availableFrom: input.availableFrom,
      availableTo: input.availableTo,
      contactNumber: input.contactNumber,
      ratingAvg: 0,
      ratingCount: 0,
      available: true,
      searchTokens: tokensFor(input),
      version: 1,
      rejectionReason: null,
      suspensionReason: null,
      suspensionCause: null,
      preSuspensionStatus: null,
      submittedAt: null,
      reviewedAt: null,
      reviewedBy: null,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    tx.set(ref, listing);
    return listing;
  });
}

export async function updateServiceListing(
  db: Firestore,
  uid: string,
  listingId: string,
  body: Record<string, unknown>,
  expectedVersion?: number,
): Promise<ServiceListing> {
  const { expectedVersion: _ignored, ...fields } = body;
  const input = validateInput(fields);
  return db.runTransaction(async (tx) => {
    const ref = db.collection(SERVICE_LISTINGS).doc(listingId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
    const cur = snap.data() as ServiceListing;
    if (cur.ownerUid !== uid) {
      err('FORBIDDEN', 403, 'Only the listing owner can edit it.');
    }
    if (cur.status === 'suspended') {
      err('STATE_CONFLICT', 409, 'A suspended listing cannot be edited.');
    }
    if (expectedVersion != null && expectedVersion !== cur.version) {
      err('STALE_LISTING_VERSION', 409, 'Listing was modified; refresh and retry.');
    }
    // Category access is enforced on every edit — a revoked category blocks
    // moving the listing into it even when the listing was created earlier.
    const vendor = await requireApprovedServiceVendor(tx, db, uid);
    assertCategoryApproved(vendor, input.categoryId);
    const moderated = cur.status === 'active' || cur.status === 'paused';
    const next: ServiceListing = moderated
      ? {
          ...cur,
          pendingEdit: { ...input, searchTokens: tokensFor(input) },
          pendingEditAt: nowIso(),
          editRejectionReason: null,
          version: cur.version + 1,
          updatedAt: nowIso(),
        }
      : {
          ...cur,
          ...input,
          searchTokens: tokensFor(input),
          status: cur.status,
          version: cur.version + 1,
          updatedAt: nowIso(),
        };
    // Independent services fee — atomic with the edit; insufficient balance
    // aborts everything (no listing change, no deduction).
    await chargeListingFeeInsideTx(
      db,
      tx,
      {
        uid,
        listingId,
        resultingVersion: next.version,
        operation: 'edit',
        description: `Services listing edit fee — ${input.title}`,
        feeModule: 'service',
      },
      new Date(),
    );
    tx.set(ref, next);
    return next;
  }).then(async (next) => {
    if (next.pendingEdit != null) {
      await writeAdminNotification(db, {
        type: 'service_edit_pending',
        module: 'services',
        targetId: listingId,
        title: `Services edit awaiting review — ${input.title}`,
      });
    }
    return next;
  });
}

async function ownerTransition(
  db: Firestore,
  uid: string,
  listingId: string,
  mutate: (cur: ServiceListing) => Partial<ServiceListing>,
): Promise<ServiceListing> {
  return db.runTransaction(async (tx) => {
    const ref = db.collection(SERVICE_LISTINGS).doc(listingId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
    const cur = snap.data() as ServiceListing;
    if (cur.ownerUid !== uid) {
      err('FORBIDDEN', 403, 'Only the listing owner can do this.');
    }
    const next = {
      ...cur,
      ...mutate(cur),
      version: cur.version + 1,
      updatedAt: nowIso(),
    };
    tx.set(ref, next);
    return next;
  });
}

export async function submitServiceListing(
  db: Firestore,
  uid: string,
  listingId: string,
): Promise<ServiceListing> {
  return db.runTransaction(async (tx) => {
    const ref = db.collection(SERVICE_LISTINGS).doc(listingId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
    const cur = snap.data() as ServiceListing;
    if (cur.ownerUid !== uid) {
      err('FORBIDDEN', 403, 'Only the listing owner can do this.');
    }
    if (cur.status !== 'draft' && cur.status !== 'rejected') {
      err('STATE_CONFLICT', 409, `Cannot submit a listing in '${cur.status}'.`);
    }
    const next = {
      ...cur,
      // Approve-once model: registration approval covers the provider, so a
      // submission goes live immediately — moderation happens on edits.
      status: 'active' as const,
      submittedAt: nowIso(),
      rejectionReason: null,
      version: cur.version + 1,
      updatedAt: nowIso(),
    };
    await chargeListingFeeInsideTx(
      db,
      tx,
      {
        uid,
        listingId,
        resultingVersion: next.version,
        operation: 'publish',
        description: `Services listing publish fee — ${next.title}`,
        feeModule: 'service',
      },
      new Date(),
    );
    tx.set(ref, next);
    return next;
  }).then(async (next) => {
    await writeAdminNotification(db, {
      type: 'service_listing_published',
      module: 'services',
      targetId: listingId,
      title: `New services listing live — ${next.title}`,
    });
    return next;
  });
}

export async function pauseServiceListing(
  db: Firestore,
  uid: string,
  listingId: string,
): Promise<ServiceListing> {
  return ownerTransition(db, uid, listingId, (cur) => {
    if (cur.status !== 'active') {
      err('STATE_CONFLICT', 409, `Cannot pause a listing in '${cur.status}'.`);
    }
    return { status: 'paused' };
  });
}

export async function unpauseServiceListing(
  db: Firestore,
  uid: string,
  listingId: string,
): Promise<ServiceListing> {
  return ownerTransition(db, uid, listingId, (cur) => {
    if (cur.status !== 'paused') {
      err('STATE_CONFLICT', 409, `Cannot unpause a listing in '${cur.status}'.`);
    }
    return { status: 'active' };
  });
}

export async function setServiceAvailability(
  db: Firestore,
  uid: string,
  listingId: string,
  available: boolean,
): Promise<ServiceListing> {
  return ownerTransition(db, uid, listingId, (cur) => {
    if (cur.status === 'suspended') {
      err('STATE_CONFLICT', 409, 'A suspended listing cannot change availability.');
    }
    return { available };
  });
}

export async function deleteServiceListing(
  db: Firestore,
  uid: string,
  listingId: string,
): Promise<ServiceListing> {
  return ownerTransition(db, uid, listingId, (cur) => {
    if (cur.status === 'deleted') {
      err('STATE_CONFLICT', 409, 'Listing is already deleted.');
    }
    if (cur.status === 'suspended') {
      err('STATE_CONFLICT', 409, 'A suspended listing cannot be deleted — contact support.');
    }
    return { status: 'deleted' as const };
  });
}

export async function listMineService(
  db: Firestore,
  uid: string,
  status?: ServiceListingStatus,
): Promise<ServiceListing[]> {
  const snap = await db
    .collection(SERVICE_LISTINGS)
    .where('vendorId', '==', `${uid}_service`)
    .orderBy('updatedAt', 'desc')
    .limit(PAGE_MAX)
    .get();
  let rows = snap.docs.map((d) => d.data() as ServiceListing);
  rows = rows.filter((l) => l.status !== 'deleted');
  if (status) rows = rows.filter((l) => l.status === status);
  return rows;
}

export async function getServiceListing(
  db: Firestore,
  uid: string | null,
  listingId: string,
): Promise<{
  listing: ServiceListing;
  vendorName: string | null;
  ownerPhone: string | null;
}> {
  const snap = await db.collection(SERVICE_LISTINGS).doc(listingId).get();
  if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
  const listing = snap.data() as ServiceListing;
  const isOwner = uid != null && listing.ownerUid === uid;
  if (
    listing.status === 'deleted' ||
    (listing.status !== 'active' && !isOwner)
  ) {
    err('LISTING_NOT_FOUND', 404, 'Listing not found.');
  }
  const vendor = await db.collection('vendors').doc(listing.vendorId).get();
  const vendorName = vendor.exists
    ? ((vendor.data() as VendorDoc).displayName ?? null)
    : null;
  // Same consent-gated contact model as rental: the owner's verified phone
  // is shown on detail only when the provider opted into public contact.
  const phoneConsented =
    vendor.exists &&
    (vendor.data() as VendorDoc).publicPhoneConsent !== false;
  let ownerPhone: string | null = null;
  if (phoneConsented) {
    const owner = await db.collection('users').doc(listing.ownerUid).get();
    const rawPhone = owner.exists
      ? (owner.data() as { phoneNumber?: unknown }).phoneNumber
      : null;
    ownerPhone =
      typeof rawPhone === 'string' && rawPhone.trim().length > 0
        ? rawPhone.trim()
        : null;
  }
  return { listing, vendorName, ownerPhone };
}

// ── Public browse ──────────────────────────────────────────────────────────

export interface ServiceBrowseFilters {
  city?: string;
  categoryId?: string;
  subcategoryId?: string;
  q?: string;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'rating_desc';
  limit?: number;
  cursor?: string;
}

interface Cursor {
  v: unknown;
  id: string;
}

function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify(c)).toString('base64url');
}

function decodeCursor(raw: string): Cursor {
  try {
    const c = JSON.parse(Buffer.from(raw, 'base64url').toString()) as Cursor;
    if (c.id == null) throw new Error('bad');
    return c;
  } catch {
    err('VALIDATION_ERROR', 400, 'Invalid cursor.');
  }
}

const SORTS: Record<string, { field: string; dir: 'asc' | 'desc' }> = {
  newest: { field: 'createdAt', dir: 'desc' },
  price_asc: { field: 'priceMinor', dir: 'asc' },
  price_desc: { field: 'priceMinor', dir: 'desc' },
  rating_desc: { field: 'ratingAvg', dir: 'desc' },
};

export async function browseServiceListings(
  db: Firestore,
  filters: ServiceBrowseFilters,
): Promise<{ items: ServiceListing[]; nextCursor: string | null }> {
  const sort = SORTS[filters.sort ?? 'newest']!;
  const limit = Math.min(Math.max(filters.limit ?? 20, 1), PAGE_MAX);
  const tokens = filters.q ? queryTokens(filters.q) : [];
  const [queryToken, ...restTokens] = tokens;

  let q = db.collection(SERVICE_LISTINGS).where('status', '==', 'active');
  if (filters.city) q = q.where('city', '==', filters.city.trim());
  if (filters.categoryId) q = q.where('categoryId', '==', filters.categoryId);
  if (filters.subcategoryId) q = q.where('subcategoryId', '==', filters.subcategoryId);
  if (queryToken) q = q.where('searchTokens', 'array-contains', queryToken);

  const searching = !!queryToken;
  let cursor: Cursor | null = null;
  if (filters.cursor) cursor = decodeCursor(filters.cursor);

  if (searching) {
    const snap = await q.limit(SEARCH_FETCH_CAP).get();
    let rows = snap.docs.map((d) => d.data() as ServiceListing);
    rows = rows.filter((l) =>
      restTokens.every((t) => l.searchTokens.includes(t)),
    );
    rows.sort((a, b) => compareForSort(a, b, sort));
    if (cursor) {
      const idx = rows.findIndex((l) => l.listingId === cursor!.id);
      rows = idx >= 0 ? rows.slice(idx + 1) : rows;
    }
    const page = rows.slice(0, limit);
    return {
      items: page,
      nextCursor:
        rows.length > limit && page.length > 0
          ? encodeCursor({ v: null, id: page[page.length - 1]!.listingId })
          : null,
    };
  }

  q = q.orderBy(sort.field, sort.dir);
  if (cursor) {
    q = q.startAfter(cursor.v);
  }
  const snap = await q.limit(limit + 5).get();
  let rows = snap.docs.map((d) => d.data() as ServiceListing);
  if (cursor) {
    rows = rows.filter((l) => l.listingId !== cursor!.id);
  }
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const hasMore = rows.length > limit;
  return {
    items: page,
    nextCursor:
      hasMore && last
        ? encodeCursor({
            v: (last as unknown as Record<string, unknown>)[sort.field],
            id: last.listingId,
          })
        : null,
  };
}

function compareForSort(
  a: ServiceListing,
  b: ServiceListing,
  sort: { field: string; dir: 'asc' | 'desc' },
): number {
  const av = (a as unknown as Record<string, unknown>)[sort.field];
  const bv = (b as unknown as Record<string, unknown>)[sort.field];
  if (av === bv) return a.listingId.localeCompare(b.listingId);
  const cmp = (av as number | string) < (bv as number | string) ? -1 : 1;
  return sort.dir === 'asc' ? cmp : -cmp;
}

// ── Provider profile (customer-facing) ─────────────────────────────────────

export interface ProviderProfile {
  vendorId: string;
  displayName: string | null;
  businessName: string | null;
  city: string | null;
  serviceAreas: string[];
  approvedCategories: string[];
  ratingAvg: number;
  ratingCount: number;
  completedJobs: number;
  memberSince: string | null;
}

export async function getServiceProviderProfile(
  db: Firestore,
  vendorId: string,
): Promise<{ profile: ProviderProfile; listings: ServiceListing[] }> {
  const snap = await db.collection('vendors').doc(vendorId).get();
  if (!snap.exists) err('PROVIDER_NOT_FOUND', 404, 'Provider not found.');
  const v = snap.data() as VendorDoc & {
    businessName?: string | null;
    city?: string | null;
    serviceAreas?: string[];
    ratingAvg?: number;
    ratingCount?: number;
    completedJobs?: number;
    createdAt?: string;
  };
  if (v.kind !== 'service' || v.status !== 'approved') {
    err('PROVIDER_NOT_FOUND', 404, 'Provider not found.');
  }
  const listingsSnap = await db
    .collection(SERVICE_LISTINGS)
    .where('vendorId', '==', vendorId)
    .where('status', '==', 'active')
    .orderBy('createdAt', 'desc')
    .limit(PAGE_MAX)
    .get();
  return {
    profile: {
      vendorId,
      displayName: v.displayName ?? null,
      businessName: v.businessName ?? null,
      city: v.city ?? null,
      serviceAreas: Array.isArray(v.serviceAreas) ? v.serviceAreas : [],
      approvedCategories: Array.isArray(v.approvedCategories)
        ? v.approvedCategories
        : [],
      ratingAvg: typeof v.ratingAvg === 'number' ? v.ratingAvg : 0,
      ratingCount: typeof v.ratingCount === 'number' ? v.ratingCount : 0,
      completedJobs: typeof v.completedJobs === 'number' ? v.completedJobs : 0,
      memberSince: typeof v.createdAt === 'string' ? v.createdAt : null,
    },
    listings: listingsSnap.docs.map((d) => d.data() as ServiceListing),
  };
}

// ── Admin operations ───────────────────────────────────────────────────────

export interface ServiceAdminListFilters {
  status?: string;
  vendorId?: string;
  city?: string;
  categoryId?: string;
  subcategoryId?: string;
  q?: string;
  pendingEdit?: string;
  limit?: number;
  cursor?: string;
}

export async function adminListServiceListings(
  db: Firestore,
  filters: ServiceAdminListFilters,
): Promise<{
  items: ServiceListing[];
  nextCursor: string | null;
  stats: Record<string, number>;
}> {
  const limit = Math.min(Math.max(filters.limit ?? 20, 1), PAGE_MAX);
  let q = db
    .collection(SERVICE_LISTINGS)
    .orderBy('createdAt', 'desc') as FirebaseFirestore.Query;
  if (filters.status) q = q.where('status', '==', filters.status);
  if (filters.vendorId) q = q.where('vendorId', '==', filters.vendorId);
  if (filters.categoryId) q = q.where('categoryId', '==', filters.categoryId);
  if (filters.subcategoryId) q = q.where('subcategoryId', '==', filters.subcategoryId);
  const snap = await q.limit(SEARCH_FETCH_CAP).get();
  let rows = snap.docs.map((d) => d.data() as ServiceListing);
  // City filters in memory — a Firestore exact match is case-sensitive, so
  // "lahore" silently missed every "Lahore" listing.
  if (filters.city) {
    const cityNeedle = filters.city.trim().toLowerCase();
    rows = rows.filter((l) =>
      (l.city ?? '').toLowerCase().includes(cityNeedle),
    );
  }
  if (filters.pendingEdit === 'true') {
    rows = rows.filter((l) => l.pendingEdit != null);
  }
  if (filters.q) {
    const needle = filters.q.toLowerCase();
    rows = rows.filter(
      (l) =>
        l.title.toLowerCase().includes(needle) ||
        l.listingId.toLowerCase().includes(needle),
    );
  }
  const stats: Record<string, number> = {};
  for (const l of snap.docs.map((d) => d.data() as ServiceListing)) {
    stats[l.status] = (stats[l.status] ?? 0) + 1;
  }
  let cursor: Cursor | null = null;
  if (filters.cursor) cursor = decodeCursor(filters.cursor);
  if (cursor) {
    const idx = rows.findIndex((l) => l.listingId === cursor!.id);
    rows = idx >= 0 ? rows.slice(idx + 1) : rows;
  }
  const page = rows.slice(0, limit);
  return {
    items: page,
    stats,
    nextCursor:
      rows.length > limit && page.length > 0
        ? encodeCursor({ v: null, id: page[page.length - 1]!.listingId })
        : null,
  };
}

export interface AdminReviewInput {
  expectedListingVersion: number;
  reason?: string;
}

export type AdminServiceListingAction =
  | 'approve'
  | 'reject'
  | 'suspend'
  | 'reactivate';

export async function adminModerateServiceListing(
  db: Firestore,
  adminUid: string,
  listingId: string,
  action: AdminServiceListingAction,
  input: AdminReviewInput,
): Promise<ServiceListing> {
  if (!Number.isFinite(input.expectedListingVersion)) {
    err('VALIDATION_ERROR', 400, 'expectedListingVersion is required.');
  }
  if (
    (action === 'reject' || action === 'suspend') &&
    (!input.reason || input.reason.trim().length < 3)
  ) {
    err('VALIDATION_ERROR', 400, 'A reason (3+ characters) is required.');
  }
  return db.runTransaction(async (tx) => {
    const ref = db.collection(SERVICE_LISTINGS).doc(listingId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
    const cur = snap.data() as ServiceListing;
    if (cur.version !== input.expectedListingVersion) {
      err('STALE_LISTING_VERSION', 409, 'Listing was modified; refresh and retry.');
    }
    const patch: Partial<ServiceListing> = {};
    switch (action) {
      case 'approve': {
        const vendor = await loadVendor(tx, db, cur.vendorId);
        if (vendor.status !== 'approved') {
          err('STATE_CONFLICT', 409, 'Listing cannot go active while the provider is not approved.');
        }
        if (cur.pendingEdit != null) {
          // Moderated edit approval: the proposed content becomes public;
          // the listing keeps its live status throughout.
          const edit = cur.pendingEdit as Record<string, unknown>;
          const { searchTokens: _t, ...content } = edit;
          Object.assign(patch, content);
          patch.searchTokens = edit.searchTokens as string[];
          patch.pendingEdit = null;
          patch.pendingEditAt = null;
          patch.editRejectionReason = null;
          patch.reviewedAt = nowIso();
          patch.reviewedBy = adminUid;
          break;
        }
        if (cur.status !== 'pending_review') {
          err('STATE_CONFLICT', 409, `Cannot approve a listing in '${cur.status}'.`);
        }
        patch.status = 'active';
        patch.reviewedAt = nowIso();
        patch.reviewedBy = adminUid;
        break;
      }
      case 'reject': {
        if (cur.pendingEdit != null) {
          // Edit rejection: the public version stays exactly as customers
          // see it — only the proposed content is discarded.
          patch.pendingEdit = null;
          patch.pendingEditAt = null;
          patch.editRejectionReason = input.reason!.trim();
          patch.reviewedAt = nowIso();
          patch.reviewedBy = adminUid;
          break;
        }
        if (cur.status !== 'pending_review') {
          err('STATE_CONFLICT', 409, `Cannot reject a listing in '${cur.status}'.`);
        }
        patch.status = 'rejected';
        patch.rejectionReason = input.reason!.trim();
        patch.reviewedAt = nowIso();
        patch.reviewedBy = adminUid;
        break;
      }
      case 'suspend': {
        if (!['active', 'paused', 'pending_review'].includes(cur.status)) {
          err('STATE_CONFLICT', 409, `Cannot suspend a listing in '${cur.status}'.`);
        }
        patch.preSuspensionStatus = cur.status;
        patch.suspensionCause = 'admin';
        patch.suspensionReason = input.reason!.trim();
        patch.status = 'suspended';
        break;
      }
      case 'reactivate': {
        if (cur.status !== 'suspended') {
          err('STATE_CONFLICT', 409, `Cannot reactivate a listing in '${cur.status}'.`);
        }
        const vendor = await loadVendor(tx, db, cur.vendorId);
        if (vendor.status !== 'approved') {
          err('STATE_CONFLICT', 409, 'Listing cannot be reactivated while the provider is not approved.');
        }
        patch.status = cur.preSuspensionStatus ?? 'active';
        patch.preSuspensionStatus = null;
        patch.suspensionCause = null;
        patch.suspensionReason = null;
        break;
      }
    }
    const next = {
      ...cur,
      ...patch,
      version: cur.version + 1,
      updatedAt: nowIso(),
    };
    tx.set(ref, next);
    return next;
  });
}

export async function adminGetServiceListing(
  db: Firestore,
  listingId: string,
): Promise<ServiceListing> {
  const snap = await db.collection(SERVICE_LISTINGS).doc(listingId).get();
  if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
  return snap.data() as ServiceListing;
}

// ── Vendor suspension cascade ──────────────────────────────────────────────

/**
 * Services analogue of the rental cascade — intentionally separate so a
 * rental vendor suspension never touches services listings and vice versa.
 */
export async function cascadeServiceVendorListingStatus(
  db: Firestore,
  vendorId: string,
  newVendorStatus: string,
): Promise<void> {
  if (newVendorStatus === 'suspended') {
    const snap = await db
      .collection(SERVICE_LISTINGS)
      .where('vendorId', '==', vendorId)
      .where('status', 'in', ['active', 'paused'])
      .get();
    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.update(doc.ref, {
        preSuspensionStatus: (doc.data() as ServiceListing).status,
        suspensionCause: 'vendor',
        suspensionReason: 'Provider account suspended.',
        status: 'suspended',
        updatedAt: nowIso(),
        version: FieldValue.increment(1),
      });
    }
    await batch.commit();
    return;
  }
  if (newVendorStatus === 'approved') {
    const snap = await db
      .collection(SERVICE_LISTINGS)
      .where('vendorId', '==', vendorId)
      .where('status', '==', 'suspended')
      .where('suspensionCause', '==', 'vendor')
      .get();
    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.update(doc.ref, {
        status: (doc.data() as ServiceListing).preSuspensionStatus ?? 'active',
        preSuspensionStatus: null,
        suspensionCause: null,
        suspensionReason: null,
        updatedAt: nowIso(),
        version: FieldValue.increment(1),
      });
    }
    await batch.commit();
  }
}
