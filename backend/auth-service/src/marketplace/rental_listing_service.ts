import {
  FieldValue,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import { createHash } from 'node:crypto';
import { RideDomainError } from '../rides/types.js';
import { lookupRentalSubcategory } from './catalogue/catalogue.js';
import { buildSearchTokens, queryTokens } from './search_tokens.js';
import { chargeListingFeeInsideTx } from '../wallet/wallet.js';
import { writeAdminNotification } from '../admin/notifications.js';

export const LISTINGS = 'rentalListings';
const PAGE_MAX = 50;
const SEARCH_FETCH_CAP = 100;

export type ListingStatus =
  | 'draft'
  | 'pending_review'
  | 'active'
  | 'paused'
  | 'rejected'
  | 'suspended'
  // Vendor-initiated soft delete — the record stays for audit/history but
  // is excluded from every vendor and customer surface.
  | 'deleted';

const PRICE_UNITS = new Set(['night', 'day', 'month']);

export interface RentalListing {
  listingId: string;
  vendorId: string;
  ownerUid: string;
  status: ListingStatus;
  title: string;
  categoryId: string;
  propertyType: string;
  description: string;
  city: string;
  area: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  priceMinor: number;
  currency: string;
  priceUnit: string;
  maxGuests: number | null;
  bedrooms: number | null;
  amenities: string[];
  rules: string[];
  // Firestore-native images: base64 data URLs (same format as the legacy
  // marketplaceListings.photos pipeline). Bounded by MAX_IMAGES /
  // MAX_IMAGE_TOTAL_BYTES — never object-storage paths.
  images: string[];
  // Small denormalized cover thumbnail data URL for browse/card payloads —
  // keeps list responses light while detail carries the full set.
  coverThumb?: string | null;
  ratingAvg: number;
  ratingCount: number;
  // Availability window (required since the direct-contact model launch):
  // YYYY-MM-DD — from is strictly before to, neither may be in the past.
  availableFrom?: string | null;
  availableTo?: string | null;
  // Vendor contact in local 03XXXXXXXXX form (11 digits, server-validated).
  contactNumber?: string | null;
  // Vendor-controlled availability (contact-only marketplace): false means
  // the listing stays public but is honestly marked unavailable so customers
  // do not waste a call. Undefined on pre-existing docs means available.
  available?: boolean;
  // Content snapshot captured when a reviewed (live) listing is edited —
  // lets the admin review queue show before/after for the re-approval.
  // Cleared when the edit is approved or rejected.
  preEditSnapshot?: Record<string, unknown> | null;
  // Moderated edit workflow: editing a live (active/paused) listing writes
  // the proposed content here instead of the public fields — customers keep
  // seeing the last approved version until an admin approves the edit.
  // Cleared on approve (content applied) or reject (content discarded).
  pendingEdit?: Record<string, unknown> | null;
  pendingEditAt?: string | null;
  editRejectionReason?: string | null;
  searchTokens: string[];
  version: number;
  rejectionReason: string | null;
  suspensionReason: string | null;
  suspensionCause: 'vendor' | 'admin' | null;
  preSuspensionStatus: ListingStatus | null;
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

/** Stable short content hash for image diffing — not a security primitive. */
function imageHash(dataUrl: string): string {
  return createHash('sha256').update(dataUrl).digest('hex').slice(0, 16);
}

// Base64 image budget — deliberately identical to the legacy marketplace
// pipeline (src/marketplace/listings.ts) so both systems share one honest
// ceiling. Worst-case document: 600KB images + 32KB cover thumb + ~5KB of
// fields ≈ 637KB, comfortably below Firestore's 1 MiB document limit with
// ~400KB headroom. Do not raise these without re-checking that math.
export const MAX_IMAGES = 6;
export const MAX_IMAGE_TOTAL_BYTES = 600 * 1024;
export const MAX_COVER_THUMB_BYTES = 96 * 1024;
const IMAGE_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function base64DecodedBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  // Conservative upper bound — padding only ever makes the real value smaller.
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
  'propertyType',
  'description',
  'city',
  'area',
  'address',
  'lat',
  'lng',
  'priceMinor',
  'priceUnit',
  'maxGuests',
  'bedrooms',
  'amenities',
  'rules',
  'images',
  'coverThumb',
  'availableFrom',
  'availableTo',
  'contactNumber',
];

interface ValidatedListingInput {
  title: string;
  categoryId: string;
  propertyType: string;
  description: string;
  city: string;
  area: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  priceMinor: number;
  priceUnit: string;
  maxGuests: number | null;
  bedrooms: number | null;
  amenities: string[];
  rules: string[];
  images: string[];
  coverThumb: string | null;
  availableFrom: string;
  availableTo: string;
  contactNumber: string;
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

/// YYYY-MM-DD validation against real calendar dates.
function isoDateField(raw: unknown, field: string): string {
  if (typeof raw !== 'string' || !DATE_ONLY_RE.test(raw.trim())) {
    err('VALIDATION_ERROR', 400, `${field} is required (YYYY-MM-DD).`);
  }
  const v = (raw as string).trim();
  const [y, m, d] = v.split('-').map((x) => Number.parseInt(x, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    err('VALIDATION_ERROR', 400, `${field} is not a real calendar date.`);
  }
  return v;
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/// Pakistani mobile contact: 11 digits in local 03XXXXXXXXX form. A +92
/// international variant is accepted and normalized to the local form.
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

function validateAvailability(body: Record<string, unknown>): { from: string; to: string } {
  const from = isoDateField(body.availableFrom, 'availableFrom');
  const to = isoDateField(body.availableTo, 'availableTo');
  if (from >= to) {
    err('VALIDATION_ERROR', 400, 'availableFrom must be before availableTo.');
  }
  const today = todayUtc();
  if (to < today) {
    err('VALIDATION_ERROR', 400, 'availableTo cannot be in the past.');
  }
  if (from < today) {
    err('VALIDATION_ERROR', 400, 'availableFrom cannot be in the past.');
  }
  return { from, to };
}

function validateInput(body: Record<string, unknown>): ValidatedListingInput {
  checkFields(body, LISTING_FIELDS);
  const propertyType = str(body.propertyType, 'propertyType', {
    min: 1,
    max: 80,
    required: true,
  })!;
  const lookup = lookupRentalSubcategory(propertyType);
  if (!lookup) {
    err('VALIDATION_ERROR', 400, `propertyType '${propertyType}' is not a valid rental subcategory.`);
  }
  const priceUnit = str(body.priceUnit, 'priceUnit', { min: 1, max: 10, required: true })!;
  if (!PRICE_UNITS.has(priceUnit)) {
    err('VALIDATION_ERROR', 400, `priceUnit must be one of: night, day, month.`);
  }
  const lat = num(body.lat, 'lat', { min: -90, max: 90 });
  const lng = num(body.lng, 'lng', { min: -180, max: 180 });
  if ((lat == null) !== (lng == null)) {
    err('VALIDATION_ERROR', 400, 'lat and lng must be provided together.');
  }
  return {
    title: str(body.title, 'title', { min: 3, max: 120, required: true })!,
    categoryId: lookup.categoryId,
    propertyType,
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
    maxGuests: int(body.maxGuests, 'maxGuests', { min: 1, max: 200, required: false }),
    bedrooms: int(body.bedrooms, 'bedrooms', { min: 0, max: 50, required: false }),
    amenities: strList(body.amenities, 'amenities', { maxItems: 30, maxLen: 60 }),
    rules: strList(body.rules, 'rules', { maxItems: 30, maxLen: 200 }),
    images: validateImages(body.images),
    coverThumb: validateCoverThumb(body.coverThumb),
    availableFrom: validateAvailability(body).from,
    availableTo: validateAvailability(body).to,
    contactNumber: validateContactNumber(body.contactNumber),
  };
}

function tokensFor(input: ValidatedListingInput): string[] {
  const lookup = lookupRentalSubcategory(input.propertyType);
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

async function requireApprovedRentalVendor(
  tx: Transaction,
  db: Firestore,
  uid: string,
): Promise<VendorDoc & { vendorId: string }> {
  const vendorId = `${uid}_rental`;
  const snap = await tx.get(db.collection('vendors').doc(vendorId));
  if (!snap.exists) {
    err('VENDOR_NOT_FOUND', 403, 'No rental vendor profile exists for this account.');
  }
  const vendor = snap.data() as VendorDoc;
  if (vendor.status !== 'approved') {
    err(
      'VENDOR_NOT_APPROVED',
      403,
      'Only approved rental vendors can manage listings.',
    );
  }
  return { vendorId, ...vendor };
}

/// List-payload serializer — identical to publicListing minus the full
/// base64 image set. Browse/mine responses must never carry up to 600KB of
/// inline photos per item; cards render coverThumb instead and the detail
/// endpoint provides the full gallery. Contact details are also detail-only:
/// browse cards never carry phone numbers (same privacy model as ownerPhone).
export function publicListingSummary(l: RentalListing, vendorName?: string) {
  const full = publicListing(l, vendorName);
  const {
    images: _dropped,
    contactNumber: _contact,
    pendingEdit: _edit,
    ...summary
  } = full;
  return { ...summary, imageCount: (l.images ?? []).length };
}

export function publicListing(l: RentalListing, vendorName?: string) {
  return {
    listingId: l.listingId,
    vendorId: l.vendorId,
    vendorDisplayName: vendorName ?? null,
    status: l.status,
    title: l.title,
    categoryId: l.categoryId,
    propertyType: l.propertyType,
    description: l.description,
    city: l.city,
    area: l.area,
    address: l.address,
    lat: l.lat,
    lng: l.lng,
    priceMinor: l.priceMinor,
    currency: l.currency,
    priceUnit: l.priceUnit,
    maxGuests: l.maxGuests,
    bedrooms: l.bedrooms,
    amenities: l.amenities,
    rules: l.rules,
    images: l.images ?? [],
    coverThumb: l.coverThumb ?? null,
    availableFrom: l.availableFrom ?? null,
    availableTo: l.availableTo ?? null,
    contactNumber: l.contactNumber ?? null,
    ratingAvg: l.ratingAvg,
    ratingCount: l.ratingCount,
    available: l.available !== false,
    preEditSnapshot: l.preEditSnapshot ?? null,
    // Moderated-edit state — owner/admin surfaces only. Customer-facing
    // detail strips pendingEdit in the route; the browse summary never
    // carries it (see publicListingSummary).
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

export async function createListing(
  db: Firestore,
  uid: string,
  body: Record<string, unknown>,
): Promise<RentalListing> {
  const input = validateInput(body);
  return db.runTransaction(async (tx) => {
    const vendor = await requireApprovedRentalVendor(tx, db, uid);
    const ref = db.collection(LISTINGS).doc();
    const listing: RentalListing = {
      listingId: ref.id,
      vendorId: vendor.vendorId,
      ownerUid: uid,
      status: 'draft',
      title: input.title,
      categoryId: input.categoryId,
      propertyType: input.propertyType,
      description: input.description,
      city: input.city,
      area: input.area,
      address: input.address,
      lat: input.lat,
      lng: input.lng,
      priceMinor: input.priceMinor,
      currency: 'PKR',
      priceUnit: input.priceUnit,
      maxGuests: input.maxGuests,
      bedrooms: input.bedrooms,
      amenities: input.amenities,
      rules: input.rules,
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

export async function updateListing(
  db: Firestore,
  uid: string,
  listingId: string,
  body: Record<string, unknown>,
  expectedVersion?: number,
): Promise<RentalListing> {
  const { expectedVersion: _ignored, ...fields } = body;
  const input = validateInput(fields);
  return db.runTransaction(async (tx) => {
    const ref = db.collection(LISTINGS).doc(listingId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
    const cur = snap.data() as RentalListing;
    if (cur.ownerUid !== uid) {
      err('FORBIDDEN', 403, 'Only the listing owner can edit it.');
    }
    if (cur.status === 'suspended') {
      err('STATE_CONFLICT', 409, 'A suspended listing cannot be edited.');
    }
    if (expectedVersion != null && expectedVersion !== cur.version) {
      err('STALE_LISTING_VERSION', 409, 'Listing was modified; refresh and retry.');
    }
    // Live listings (active/paused) are customer-visible, so their edits go
    // through moderation: the proposed content is stored in pendingEdit and
    // the public fields stay frozen at the last approved version until an
    // admin approves. Draft/rejected listings are not public — edits apply
    // directly.
    const moderated = cur.status === 'active' || cur.status === 'paused';
    const next: RentalListing = moderated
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
          preEditSnapshot: cur.preEditSnapshot ?? null,
          version: cur.version + 1,
          updatedAt: nowIso(),
        };
    // Listing fee — charged inside the same transaction so an insufficient
    // balance aborts the edit atomically (no listing change, no deduction).
    await chargeListingFeeInsideTx(
      db,
      tx,
      {
        uid,
        listingId,
        resultingVersion: next.version,
        operation: 'edit',
        description: `Rental listing edit fee — ${input.title}`,
      },
      new Date(),
    );
    tx.set(ref, next);
    return next;
  }).then(async (next) => {
    if (next.pendingEdit != null) {
      await writeAdminNotification(db, {
        type: 'rental_edit_pending',
        module: 'rental',
        targetId: listingId,
        title: `Rental edit awaiting review — ${input.title}`,
      });
    }
    return next;
  });
}

async function ownerTransition(
  db: Firestore,
  uid: string,
  listingId: string,
  mutate: (cur: RentalListing) => Partial<RentalListing>,
): Promise<RentalListing> {
  return db.runTransaction(async (tx) => {
    const ref = db.collection(LISTINGS).doc(listingId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
    const cur = snap.data() as RentalListing;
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

export async function submitListing(
  db: Firestore,
  uid: string,
  listingId: string,
): Promise<RentalListing> {
  return db.runTransaction(async (tx) => {
    const ref = db.collection(LISTINGS).doc(listingId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
    const cur = snap.data() as RentalListing;
    if (cur.ownerUid !== uid) {
      err('FORBIDDEN', 403, 'Only the listing owner can do this.');
    }
    if (cur.status !== 'draft' && cur.status !== 'rejected') {
      err('STATE_CONFLICT', 409, `Cannot submit a listing in '${cur.status}'.`);
    }
    const next = {
      ...cur,
      // Approve-once model: vendor approval happens once at onboarding, so a
      // submission goes live immediately — no per-listing admin approval.
      status: 'active' as const,
      submittedAt: nowIso(),
      rejectionReason: null,
      version: cur.version + 1,
      updatedAt: nowIso(),
    };
    // Listing fee — atomic with publication: insufficient balance aborts the
    // publish entirely. The state-machine guard above makes a retried submit
    // exactly-once (a second submit 409s before reaching the charge).
    await chargeListingFeeInsideTx(
      db,
      tx,
      {
        uid,
        listingId,
        resultingVersion: next.version,
        operation: 'publish',
        description: `Rental listing publish fee — ${next.title}`,
      },
      new Date(),
    );
    tx.set(ref, next);
    return next;
  }).then(async (next) => {
    await writeAdminNotification(db, {
      type: 'rental_listing_published',
      module: 'rental',
      targetId: listingId,
      title: `New rental listing live — ${next.title}`,
    });
    return next;
  });
}

export async function pauseListing(
  db: Firestore,
  uid: string,
  listingId: string,
): Promise<RentalListing> {
  return ownerTransition(db, uid, listingId, (cur) => {
    if (cur.status !== 'active') {
      err('STATE_CONFLICT', 409, `Cannot pause a listing in '${cur.status}'.`);
    }
    return { status: 'paused' };
  });
}

export async function unpauseListing(
  db: Firestore,
  uid: string,
  listingId: string,
): Promise<RentalListing> {
  return ownerTransition(db, uid, listingId, (cur) => {
    if (cur.status !== 'paused') {
      err('STATE_CONFLICT', 409, `Cannot unpause a listing in '${cur.status}'.`);
    }
    return { status: 'active' };
  });
}

export async function setAvailability(
  db: Firestore,
  uid: string,
  listingId: string,
  available: boolean,
): Promise<RentalListing> {
  return ownerTransition(db, uid, listingId, (cur) => {
    if (cur.status === 'suspended') {
      err('STATE_CONFLICT', 409, 'A suspended listing cannot change availability.');
    }
    return { available };
  });
}

export async function deleteListing(
  db: Firestore,
  uid: string,
  listingId: string,
): Promise<RentalListing> {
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

export async function listMine(
  db: Firestore,
  uid: string,
  status?: ListingStatus,
): Promise<RentalListing[]> {
  const snap = await db
    .collection(LISTINGS)
    .where('vendorId', '==', `${uid}_rental`)
    .orderBy('updatedAt', 'desc')
    .limit(PAGE_MAX)
    .get();
  let rows = snap.docs.map((d) => d.data() as RentalListing);
  rows = rows.filter((l) => l.status !== 'deleted');
  if (status) rows = rows.filter((l) => l.status === status);
  return rows;
}

export async function getListing(
  db: Firestore,
  uid: string | null,
  listingId: string,
): Promise<{
  listing: RentalListing;
  vendorName: string | null;
  ownerPhone: string | null;
}> {
  const snap = await db.collection(LISTINGS).doc(listingId).get();
  if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
  const listing = snap.data() as RentalListing;
  const isOwner = uid != null && listing.ownerUid === uid;
  // Deleted listings are invisible to everyone — owner included.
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
  // Contact-only marketplace: the owner's verified account phone is the
  // public contact channel for active listings (OLX-style direct contact).
  // Vendors consent to public contact at onboarding; the number is shown
  // unless the vendor explicitly opts out via publicPhoneConsent === false.
  const phoneConsented =
    vendor.exists &&
    (vendor.data() as VendorDoc & { publicPhoneConsent?: unknown })
      .publicPhoneConsent !== false;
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

export interface BrowseFilters {
  city?: string;
  categoryId?: string;
  propertyType?: string;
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

export async function browseListings(
  db: Firestore,
  filters: BrowseFilters,
): Promise<{ items: RentalListing[]; nextCursor: string | null }> {
  const sort = SORTS[filters.sort ?? 'newest']!;
  const limit = Math.min(Math.max(filters.limit ?? 20, 1), PAGE_MAX);
  const tokens = filters.q ? queryTokens(filters.q) : [];
  // Multi-word queries: all words must be tokens. Firestore supports a single
  // array-contains per query — filter the remaining tokens in memory.
  const [queryToken, ...restTokens] = tokens;

  let q = db.collection(LISTINGS).where('status', '==', 'active');
  if (filters.city) q = q.where('city', '==', filters.city.trim());
  if (filters.categoryId) q = q.where('categoryId', '==', filters.categoryId);
  if (filters.propertyType) q = q.where('propertyType', '==', filters.propertyType);
  if (queryToken) q = q.where('searchTokens', 'array-contains', queryToken);

  const searching = !!queryToken;
  let cursor: Cursor | null = null;
  if (filters.cursor) cursor = decodeCursor(filters.cursor);

  if (searching) {
    // Token search: fetch a bounded window, sort + paginate in memory.
    const fetchLimit = SEARCH_FETCH_CAP;
    const snap = await q.limit(fetchLimit).get();
    let rows = snap.docs.map((d) => d.data() as RentalListing);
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
  let rows = snap.docs.map((d) => d.data() as RentalListing);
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
  a: RentalListing,
  b: RentalListing,
  sort: { field: string; dir: 'asc' | 'desc' },
): number {
  const av = (a as unknown as Record<string, unknown>)[sort.field];
  const bv = (b as unknown as Record<string, unknown>)[sort.field];
  if (av === bv) return a.listingId.localeCompare(b.listingId);
  const cmp = (av as number | string) < (bv as number | string) ? -1 : 1;
  return sort.dir === 'asc' ? cmp : -cmp;
}

// ── Admin operations ───────────────────────────────────────────────────────

export interface AdminListFilters {
  status?: string;
  vendorId?: string;
  city?: string;
  propertyType?: string;
  q?: string;
  /** 'true' — only listings with a moderated edit awaiting review. */
  pendingEdit?: string;
  limit?: number;
  cursor?: string;
}

export async function adminListListings(
  db: Firestore,
  filters: AdminListFilters,
): Promise<{ items: RentalListing[]; nextCursor: string | null; stats: Record<string, number> }> {
  const limit = Math.min(Math.max(filters.limit ?? 20, 1), PAGE_MAX);
  let q = db.collection(LISTINGS).orderBy('createdAt', 'desc') as FirebaseFirestore.Query;
  if (filters.status) q = q.where('status', '==', filters.status);
  if (filters.vendorId) q = q.where('vendorId', '==', filters.vendorId);
  if (filters.propertyType) q = q.where('propertyType', '==', filters.propertyType);
  const snap = await q.limit(SEARCH_FETCH_CAP).get();
  let rows = snap.docs.map((d) => d.data() as RentalListing);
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
  for (const l of snap.docs.map((d) => d.data() as RentalListing)) {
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

export type AdminListingAction =
  | 'approve'
  | 'reject'
  | 'suspend'
  | 'reactivate';

export async function adminModerateListing(
  db: Firestore,
  adminUid: string,
  listingId: string,
  action: AdminListingAction,
  input: AdminReviewInput,
): Promise<RentalListing> {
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
    const ref = db.collection(LISTINGS).doc(listingId);
    const snap = await tx.get(ref);
    if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
    const cur = snap.data() as RentalListing;
    if (cur.version !== input.expectedListingVersion) {
      err('STALE_LISTING_VERSION', 409, 'Listing was modified; refresh and retry.');
    }
    const patch: Partial<RentalListing> = {};
    switch (action) {
      case 'approve': {
        const vendor = await loadVendor(tx, db, cur.vendorId);
        if (vendor.status !== 'approved') {
          err('STATE_CONFLICT', 409, 'Listing cannot go active while the vendor is not approved.');
        }
        if (cur.pendingEdit != null) {
          // Moderated edit approval: the proposed content becomes the public
          // version; the listing keeps its live status throughout.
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
        patch.preEditSnapshot = null;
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
        patch.preEditSnapshot = null;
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
          err('STATE_CONFLICT', 409, 'Listing cannot be reactivated while the vendor is not approved.');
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

export async function adminGetListing(
  db: Firestore,
  listingId: string,
): Promise<RentalListing> {
  const snap = await db.collection(LISTINGS).doc(listingId).get();
  if (!snap.exists) err('LISTING_NOT_FOUND', 404, 'Listing not found.');
  return snap.data() as RentalListing;
}

// ── Vendor suspension cascade ──────────────────────────────────────────────

/**
 * When a vendor is suspended their public listings go with them; when the
 * vendor is reactivated, listings suspended only because of the vendor
 * cascade are restored to their prior status. Called best-effort after a
 * vendor status transition commits (Firestore batch cap: 500 writes — fine
 * at expected scale; documented limitation).
 */
export async function cascadeVendorListingStatus(
  db: Firestore,
  vendorId: string,
  newVendorStatus: string,
): Promise<void> {
  if (newVendorStatus === 'suspended') {
    const snap = await db
      .collection(LISTINGS)
      .where('vendorId', '==', vendorId)
      .where('status', 'in', ['active', 'paused'])
      .get();
    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.update(doc.ref, {
        preSuspensionStatus: (doc.data() as RentalListing).status,
        suspensionCause: 'vendor',
        suspensionReason: 'Vendor account suspended.',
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
      .collection(LISTINGS)
      .where('vendorId', '==', vendorId)
      .where('status', '==', 'suspended')
      .where('suspensionCause', '==', 'vendor')
      .get();
    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.update(doc.ref, {
        status: (doc.data() as RentalListing).preSuspensionStatus ?? 'active',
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
