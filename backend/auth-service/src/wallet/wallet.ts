import { randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthenticatedCaller, VendorType } from '../types';
import {
  DEFAULT_WALLET_CONFIG,
  PARTNER_ROLES,
  WALLET_ACCOUNTS,
  WALLET_CONFIG,
  WALLET_CONFIG_DOC,
  WALLET_LEDGER,
  WALLET_TOPUPS,
  WalletError,
  type LedgerType,
  type PartnerRole,
  type PayoutAccount,
  type TopupStatus,
  type WalletAccount,
  type WalletConfig,
  type WalletLedgerEntry,
  type WalletTopup,
} from './types';

const USERS = 'users';
const DRIVERS = 'drivers';
const MAX_TOPUP_POINTS = 500_000;
const MIN_TOPUP_POINTS = 50;
const LIST_LIMIT = 100;
const TOPUP_METHODS = new Set([
  'easypaisa',
  'jazzcash',
  'bank_transfer',
  'other',
]);

function err(code: string, httpStatus: number, message: string): never {
  throw new WalletError(code, httpStatus, message);
}

function isObj(v: unknown): v is Record<string, unknown> {
  return v != null && typeof v === 'object' && !Array.isArray(v);
}

// ---------------------------------------------------------------------------
// Config — walletConfig/global overrides defaults key-by-key; a missing or
// malformed doc always resolves to the launch defaults (10% / 1pt = Rs 1).
// ---------------------------------------------------------------------------

function validBps(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10_000;
}

export function parseWalletConfig(raw: unknown): WalletConfig {
  const cfg = DEFAULT_WALLET_CONFIG;
  if (!isObj(raw)) return cfg;
  const minorPerPoint =
    typeof raw.minorPerPoint === 'number' &&
    Number.isInteger(raw.minorPerPoint) &&
    raw.minorPerPoint >= 1 &&
    raw.minorPerPoint <= 100_000
      ? raw.minorPerPoint
      : cfg.minorPerPoint;
  const bps = { ...cfg.commissionBps };
  if (isObj(raw.commissionBps)) {
    for (const role of PARTNER_ROLES) {
      const v = raw.commissionBps[role];
      if (validBps(v)) bps[role] = v;
    }
  }
  const lowBalanceWarnMinor =
    typeof raw.lowBalanceWarnMinor === 'number' &&
    Number.isInteger(raw.lowBalanceWarnMinor) &&
    raw.lowBalanceWarnMinor >= 0
      ? raw.lowBalanceWarnMinor
      : cfg.lowBalanceWarnMinor;
  const rentalListingFeePoints =
    typeof raw.rentalListingFeePoints === 'number' &&
    Number.isInteger(raw.rentalListingFeePoints) &&
    raw.rentalListingFeePoints >= 0 &&
    raw.rentalListingFeePoints <= 1_000_000
      ? raw.rentalListingFeePoints
      : cfg.rentalListingFeePoints;
  const serviceListingFeePoints =
    typeof raw.serviceListingFeePoints === 'number' &&
    Number.isInteger(raw.serviceListingFeePoints) &&
    raw.serviceListingFeePoints >= 0 &&
    raw.serviceListingFeePoints <= 1_000_000
      ? raw.serviceListingFeePoints
      : cfg.serviceListingFeePoints;
  const welcomeBonusPoints =
    typeof raw.welcomeBonusPoints === 'number' &&
    Number.isInteger(raw.welcomeBonusPoints) &&
    raw.welcomeBonusPoints >= 0 &&
    raw.welcomeBonusPoints <= 1_000_000
      ? raw.welcomeBonusPoints
      : cfg.welcomeBonusPoints;
  const minOnlineBalanceMinor =
    typeof raw.minOnlineBalanceMinor === 'number' &&
    Number.isInteger(raw.minOnlineBalanceMinor) &&
    raw.minOnlineBalanceMinor >= 0 &&
    raw.minOnlineBalanceMinor <= 100_000_000
      ? raw.minOnlineBalanceMinor
      : cfg.minOnlineBalanceMinor;
  return {
    minorPerPoint,
    commissionBps: bps,
    lowBalanceWarnMinor,
    rentalListingFeePoints,
    serviceListingFeePoints,
    welcomeBonusPoints,
    minOnlineBalanceMinor,
  };
}

/** Resolved wallet config — for admin display and vendor fee previews.
 * Pass `tx` to read inside a transaction's read phase. */
export async function loadWalletConfig(
  db: Firestore,
  tx?: FirebaseFirestore.Transaction,
): Promise<WalletConfig> {
  return loadConfig(db, tx);
}

/**
 * Automatic-offline enforcement (N-availability). Every transaction that
 * debits a partner wallet calls `readDriverAvailabilityInsideTx` during its
 * READ phase, then `applyLowBalanceOfflineInsideTx` once the post-mutation
 * balance is known — the debit and the offline transition commit atomically,
 * so a sub-minimum account can never be observed online.
 */
export interface DriverAvailabilityRead {
  ref: FirebaseFirestore.DocumentReference;
  snap: FirebaseFirestore.DocumentSnapshot;
}

export async function readDriverAvailabilityInsideTx(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  uid: string,
): Promise<DriverAvailabilityRead> {
  const ref = db.collection(DRIVERS).doc(uid);
  return { ref, snap: await tx.get(ref) };
}

/** Returns true when the driver was taken offline by this call. */
export function applyLowBalanceOfflineInsideTx(
  tx: FirebaseFirestore.Transaction,
  driver: DriverAvailabilityRead,
  balanceAfterMinor: number,
  config: WalletConfig,
  nowIso: string,
): boolean {
  const state = driver.snap.exists
    ? (driver.snap.data() as Record<string, unknown>).availabilityState
    : null;
  if (
    state === 'online' &&
    balanceAfterMinor < config.minOnlineBalanceMinor
  ) {
    tx.update(driver.ref, {
      availabilityState: 'offline',
      offlineReason: 'low_balance',
      updatedAt: nowIso,
    });
    return true;
  }
  return false;
}

/**
 * Applies a newly configured `minOnlineBalanceMinor` to accounts already
 * online — the config write alone would leave sub-minimum drivers online
 * until their next debit. Each driver flips inside its own transaction:
 * the state and balance are re-read there so a concurrent go-online or
 * debit can't race the sweep. Restricted/offline docs are untouched;
 * active jobs are never modified. Returns the count taken offline.
 */
export async function offlineDriversBelowMinimum(
  db: Firestore,
  minOnlineBalanceMinor: number,
): Promise<number> {
  const nowIso = new Date().toISOString();
  const snap = await db
    .collection(DRIVERS)
    .where('availabilityState', '==', 'online')
    .get();
  let swept = 0;
  for (const doc of snap.docs) {
    const flipped = await db.runTransaction(async (tx) => {
      const dSnap = await tx.get(doc.ref);
      if (!dSnap.exists) return false;
      const d = dSnap.data() as Record<string, unknown>;
      if (d.availabilityState !== 'online') return false;
      const accSnap = await tx.get(
        db.collection(WALLET_ACCOUNTS).doc(doc.id),
      );
      const balanceMinor = accSnap.exists
        ? Number((accSnap.data() ?? {}).balanceMinor ?? 0)
        : 0;
      if (balanceMinor >= minOnlineBalanceMinor) return false;
      tx.update(doc.ref, {
        availabilityState: 'offline',
        offlineReason: 'low_balance',
        updatedAt: nowIso,
      });
      return true;
    });
    if (flipped) swept += 1;
  }
  return swept;
}

/**
 * Reads the configured commission bps for `role` inside a transaction.
 * Used by ride assignment to enforce fee-policy/commission mutual
 * exclusion (SUPERSEDED_BY_COMMISSION) — a driver must never be charged by
 * both mechanisms.
 */
export async function walletCommissionBpsInsideTx(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  role: PartnerRole,
): Promise<number> {
  return (await loadConfig(db, tx)).commissionBps[role];
}

async function loadConfig(
  db: Firestore,
  tx?: FirebaseFirestore.Transaction,
): Promise<WalletConfig> {
  const ref = db.collection(WALLET_CONFIG).doc(WALLET_CONFIG_DOC);
  const snap = tx ? await tx.get(ref) : await ref.get();
  return parseWalletConfig(snap.exists ? snap.data() : null);
}

// ---------------------------------------------------------------------------
// Partner gate — one wallet per UID, shared by every approved partner role.
// ---------------------------------------------------------------------------

/** Returns the caller's approved partner roles; 403 when they hold none. */
export async function approvedPartnerRoles(
  db: Firestore,
  caller: AuthenticatedCaller,
): Promise<PartnerRole[]> {
  const snap = await db.collection(USERS).doc(caller.uid).get();
  if (!snap.exists) {
    err('USER_NOT_FOUND', 404, 'User profile does not exist.');
  }
  const data = snap.data() ?? {};
  if (data.isActive === false || data.banned === true) {
    err('ACCOUNT_DISABLED', 403, 'This account is disabled.');
  }
  const roles: PartnerRole[] = [];
  if (data.driverStatus === 'approved') roles.push('driver');
  const apps = (data.vendorApplications ?? {}) as Record<
    string,
    { status?: unknown }
  >;
  for (const type of ['cargo', 'rental', 'service'] as VendorType[]) {
    if (apps[type]?.status === 'approved') roles.push(type);
  }
  // New vendor model: approval lives on vendors/{uid}_{kind} and never
  // touches users/{uid} (D-02) — recognise it so approved marketplace
  // vendors can hold a partner wallet.
  const vendorsCol = db.collection('vendors');
  for (const type of ['cargo', 'rental', 'service'] as VendorType[]) {
    if (roles.includes(type)) continue;
    const vSnap = await vendorsCol.doc(`${caller.uid}_${type}`).get();
    if (vSnap.exists && vSnap.data()?.status === 'approved') {
      roles.push(type);
    }
  }
  if (roles.length === 0) {
    err(
      'NOT_A_PARTNER',
      403,
      'The partner wallet is only available to approved ORA partners.',
    );
  }
  return roles;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

function toAccount(uid: string, data: Record<string, unknown>): WalletAccount {
  return {
    userId: String(data.userId ?? uid),
    balanceMinor: Number(data.balanceMinor ?? 0),
    currency: String(data.currency ?? 'PKR'),
    createdAt: String(data.createdAt ?? ''),
    updatedAt: String(data.updatedAt ?? ''),
    version: Number(data.version ?? 0),
  };
}

function toLedger(id: string, data: Record<string, unknown>): WalletLedgerEntry {
  return {
    entryId: String(data.entryId ?? id),
    accountId: String(data.accountId ?? ''),
    userId: String(data.userId ?? ''),
    type: data.type as LedgerType,
    pointsDelta: Number(data.pointsDelta ?? 0),
    amountMinor: Number(data.amountMinor ?? 0),
    ...(typeof data.sourceType === 'string'
      ? { sourceType: data.sourceType as WalletLedgerEntry['sourceType'] }
      : {}),
    ...(typeof data.sourceId === 'string' ? { sourceId: data.sourceId } : {}),
    ...(typeof data.role === 'string'
      ? { role: data.role as PartnerRole }
      : {}),
    ...(typeof data.grossMinor === 'number'
      ? { grossMinor: data.grossMinor }
      : {}),
    ...(typeof data.commissionBps === 'number'
      ? { commissionBps: data.commissionBps }
      : {}),
    balanceAfterMinor: Number(data.balanceAfterMinor ?? 0),
    ...(typeof data.paymentMethod === 'string'
      ? { paymentMethod: data.paymentMethod }
      : {}),
    ...(typeof data.reference === 'string' ? { reference: data.reference } : {}),
    description: String(data.description ?? ''),
    status: 'POSTED',
    idempotencyKey: String(data.idempotencyKey ?? ''),
    createdAt: String(data.createdAt ?? ''),
  };
}

function toTopup(id: string, data: Record<string, unknown>): WalletTopup {
  return {
    topupId: String(data.topupId ?? id),
    userId: String(data.userId ?? ''),
    kind: data.kind === 'debit' ? 'debit' : 'credit',
    points: Number(data.points ?? 0),
    amountMinor: Number(data.amountMinor ?? 0),
    method: String(data.method ?? ''),
    ...(typeof data.reference === 'string' ? { reference: data.reference } : {}),
    status: data.status as TopupStatus,
    ...(typeof data.ledgerEntryId === 'string'
      ? { ledgerEntryId: data.ledgerEntryId }
      : {}),
    idempotencyKey: String(data.idempotencyKey ?? ''),
    createdAt: String(data.createdAt ?? ''),
    ...(typeof data.resolvedAt === 'string'
      ? { resolvedAt: data.resolvedAt }
      : {}),
    ...(typeof data.resolvedBy === 'string'
      ? { resolvedBy: data.resolvedBy }
      : {}),
  };
}

export interface WelcomeBonusReward {
  points: number;
  /** False until the app acknowledges the congratulations popup. */
  seen: boolean;
}

export interface WalletSnapshot {
  account: WalletAccount;
  points: number;
  config: WalletConfig;
  roles: PartnerRole[];
  lowBalance: boolean;
  /** True while balance < 0 — partner cannot accept new work until topped up. */
  acceptBlocked: boolean;
  welcomeBonus: WelcomeBonusReward | null;
  /** Bank/wallet account the partner attached for payouts, if any. */
  payoutAccount: PayoutAccount | null;
}

function toPayoutAccount(raw: unknown): PayoutAccount | null {
  if (!isObj(raw)) return null;
  const accountTitle = String(raw.accountTitle ?? '').trim();
  const bankName = String(raw.bankName ?? '').trim();
  const accountNumber = String(raw.accountNumber ?? '').trim();
  if (!accountTitle || !bankName || !accountNumber) return null;
  return {
    accountTitle,
    bankName,
    accountNumber,
    updatedAt: String(raw.updatedAt ?? ''),
  };
}

function toWelcomeBonus(raw: unknown): WelcomeBonusReward | null {
  if (!isObj(raw)) return null;
  const points = Number(raw.points ?? 0);
  if (!Number.isInteger(points) || points <= 0) return null;
  return { points, seen: typeof raw.seenAt === 'string' && raw.seenAt.length > 0 };
}

/** Lazily creates the wallet on first read — balance starts at zero. */
export async function getWallet(
  db: Firestore,
  caller: AuthenticatedCaller,
  now: Date,
): Promise<WalletSnapshot> {
  const roles = await approvedPartnerRoles(db, caller);
  const config = await loadConfig(db);
  const userSnap = await db.collection(USERS).doc(caller.uid).get();
  const userData = userSnap.data() ?? {};
  const ref = db.collection(WALLET_ACCOUNTS).doc(caller.uid);
  const account = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      const nowIso = now.toISOString();
      const fresh: WalletAccount = {
        userId: caller.uid,
        balanceMinor: 0,
        currency: 'PKR',
        createdAt: nowIso,
        updatedAt: nowIso,
        version: 1,
      };
      tx.set(ref, fresh as unknown as Record<string, unknown>);
      return fresh;
    }
    return toAccount(caller.uid, snap.data() ?? {});
  });
  return {
    account,
    points: Math.floor(account.balanceMinor / config.minorPerPoint),
    config,
    roles,
    lowBalance:
      account.balanceMinor < config.lowBalanceWarnMinor &&
      account.balanceMinor >= 0,
    acceptBlocked: account.balanceMinor < 0,
    welcomeBonus: toWelcomeBonus(
      isObj(userData.rewards) ? userData.rewards.welcomeBonus : null,
    ),
    payoutAccount: toPayoutAccount(userData.payoutAccount),
  };
}

// ---------------------------------------------------------------------------
// Welcome bonus — granted once per user inside the registration transaction.
// The deterministic ledger id `welcome-{uid}` makes retries/backfills
// idempotent by construction. Performs its own transaction reads FIRST
// (config, ledger, account) so callers must invoke it before any tx writes.
// ---------------------------------------------------------------------------

/**
 * Grants the configured welcome bonus inside `tx` when the user has not
 * already received it. Returns the points granted (0 when disabled or
 * already granted — safe to call from backfills).
 */
export async function grantWelcomeBonusInsideTx(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  uid: string,
  now: Date,
): Promise<number> {
  const config = await loadConfig(db, tx);
  const points = config.welcomeBonusPoints;
  if (points <= 0) return 0;
  const ledgerRef = db.collection(WALLET_LEDGER).doc(`welcome-${uid}`);
  const ledgerSnap = await tx.get(ledgerRef);
  if (ledgerSnap.exists) return 0;
  const accountRef = db.collection(WALLET_ACCOUNTS).doc(uid);
  const accountSnap = await tx.get(accountRef);
  const nowIso = now.toISOString();
  const account = accountSnap.exists
    ? toAccount(uid, accountSnap.data() ?? {})
    : ({
        userId: uid,
        balanceMinor: 0,
        currency: 'PKR',
        createdAt: nowIso,
        updatedAt: nowIso,
        version: 0,
      } satisfies WalletAccount);
  const amountMinor = points * config.minorPerPoint;
  const balanceAfterMinor = account.balanceMinor + amountMinor;
  const entry: WalletLedgerEntry = {
    entryId: `welcome-${uid}`,
    accountId: uid,
    userId: uid,
    type: 'WELCOME_CREDIT',
    pointsDelta: points,
    amountMinor,
    sourceType: 'admin',
    balanceAfterMinor,
    description: `Welcome bonus — ${points} ORA points`,
    status: 'POSTED',
    idempotencyKey: `welcome-${uid}`,
    createdAt: nowIso,
  };
  tx.set(ledgerRef, entry as unknown as Record<string, unknown>);
  tx.set(accountRef, {
    userId: uid,
    balanceMinor: balanceAfterMinor,
    currency: 'PKR',
    createdAt: account.createdAt || nowIso,
    updatedAt: nowIso,
    version: account.version + 1,
  });
  return points;
}

/** Marks the welcome bonus popup as shown — the app calls this once. */
export async function ackWelcomeBonus(
  db: Firestore,
  caller: AuthenticatedCaller,
  now: Date,
): Promise<void> {
  const ref = db.collection(USERS).doc(caller.uid);
  const snap = await ref.get();
  if (!snap.exists) {
    err('USER_NOT_FOUND', 404, 'User profile does not exist.');
  }
  const rewards = (snap.data()?.rewards ?? {}) as Record<string, unknown>;
  if (!isObj(rewards.welcomeBonus)) return;
  if (typeof rewards.welcomeBonus.seenAt === 'string') return;
  await ref.update({
    'rewards.welcomeBonus.seenAt': now.toISOString(),
    updatedAt: now.toISOString(),
  });
}

/** Saves the partner's payout bank/wallet account on their user doc. */
export async function setPayoutAccount(
  db: Firestore,
  caller: AuthenticatedCaller,
  payload: unknown,
  now: Date,
): Promise<PayoutAccount> {
  await approvedPartnerRoles(db, caller);
  if (!isObj(payload)) {
    err('VALIDATION_ERROR', 400, 'Body must be an object.');
  }
  const field = (name: string, max: number): string => {
    const v = payload[name];
    if (
      typeof v !== 'string' ||
      v.trim().length === 0 ||
      v.trim().length > max
    ) {
      err('VALIDATION_ERROR', 400, `${name} must be 1–${max} characters.`);
    }
    return v.trim();
  };
  const account: PayoutAccount = {
    accountTitle: field('accountTitle', 80),
    bankName: field('bankName', 80),
    accountNumber: field('accountNumber', 40),
    updatedAt: now.toISOString(),
  };
  const ref = db.collection(USERS).doc(caller.uid);
  const snap = await ref.get();
  if (!snap.exists) {
    err('USER_NOT_FOUND', 404, 'User profile does not exist.');
  }
  await ref.update({
    payoutAccount: account,
    updatedAt: now.toISOString(),
  });
  return account;
}

export async function listLedger(
  db: Firestore,
  caller: AuthenticatedCaller,
  opts: { limit?: number },
): Promise<WalletLedgerEntry[]> {
  await approvedPartnerRoles(db, caller);
  const snap = await db
    .collection(WALLET_LEDGER)
    .where('accountId', '==', caller.uid)
    .orderBy('createdAt', 'desc')
    .limit(Math.min(opts.limit ?? 50, LIST_LIMIT))
    .get();
  return snap.docs.map((d) => toLedger(d.id, d.data()));
}

export async function listTopups(
  db: Firestore,
  caller: AuthenticatedCaller,
  opts: { limit?: number },
): Promise<WalletTopup[]> {
  await approvedPartnerRoles(db, caller);
  const snap = await db
    .collection(WALLET_TOPUPS)
    .where('userId', '==', caller.uid)
    .orderBy('createdAt', 'desc')
    .limit(Math.min(opts.limit ?? 50, LIST_LIMIT))
    .get();
  return snap.docs.map((d) => toTopup(d.id, d.data()));
}

// ---------------------------------------------------------------------------
// Top-ups. Credit requests credit points instantly (self-service — the
// partner already holds the wallet); debit/withdrawal requests stay PENDING
// for server-side resolution since payouts must be verified.
// Idempotent per (uid, idempotencyKey).
// ---------------------------------------------------------------------------

export async function createTopup(
  db: Firestore,
  caller: AuthenticatedCaller,
  payload: unknown,
  idempotencyKey: string,
  now: Date,
): Promise<WalletTopup> {
  await approvedPartnerRoles(db, caller);
  if (!isObj(payload)) {
    err('VALIDATION_ERROR', 400, 'Body must be an object.');
  }
  const points = payload.points;
  if (
    typeof points !== 'number' ||
    !Number.isInteger(points) ||
    points < MIN_TOPUP_POINTS ||
    points > MAX_TOPUP_POINTS
  ) {
    err(
      'VALIDATION_ERROR',
      400,
      `points must be an integer ${MIN_TOPUP_POINTS}–${MAX_TOPUP_POINTS}.`,
    );
  }
  const method = payload.method;
  if (
    typeof method !== 'string' ||
    !TOPUP_METHODS.has(method.trim().toLowerCase())
  ) {
    err(
      'VALIDATION_ERROR',
      400,
      `method must be one of: ${[...TOPUP_METHODS].join(', ')}.`,
    );
  }
  const kind = payload.kind === 'debit' ? 'debit' : 'credit';
  const reference =
    typeof payload.reference === 'string' &&
    payload.reference.trim().length > 0 &&
    payload.reference.trim().length <= 120
      ? payload.reference.trim()
      : undefined;

  const config = await loadConfig(db);
  const amountMinor = points * config.minorPerPoint;
  const nowIso = now.toISOString();

  return await db.runTransaction(async (tx) => {
    // Idempotency: same key returns the original pending/credited request.
    const existing = await tx.get(
      db
        .collection(WALLET_TOPUPS)
        .where('userId', '==', caller.uid)
        .where('idempotencyKey', '==', idempotencyKey)
        .limit(1),
    );
    if (!existing.empty) {
      const doc = existing.docs[0];
      return toTopup(doc.id, doc.data());
    }
    // Withdrawals are validated against the live balance at request time —
    // otherwise an account could queue debits it can never cover. Read
    // inside the tx so a concurrent deduction can't slip the request in.
    if (kind === 'debit') {
      const accountSnap = await tx.get(
        db.collection(WALLET_ACCOUNTS).doc(caller.uid),
      );
      const balanceMinor = accountSnap.exists
        ? Number((accountSnap.data() ?? {}).balanceMinor ?? 0)
        : 0;
      if (balanceMinor < amountMinor) {
        err(
          'INSUFFICIENT_BALANCE',
          409,
          'Wallet balance cannot cover this withdrawal.',
        );
      }
    }
    const id = `topup-${randomUUID()}`;
    const topup: WalletTopup = {
      topupId: id,
      userId: caller.uid,
      kind,
      points,
      amountMinor,
      method: method.trim().toLowerCase(),
      ...(reference ? { reference } : {}),
      status: 'PENDING',
      idempotencyKey,
      createdAt: nowIso,
    };
    tx.set(
      db.collection(WALLET_TOPUPS).doc(id),
      topup as unknown as Record<string, unknown>,
    );
    return topup;
  }).then((created) => {
    if (created.kind !== 'credit' || created.status !== 'PENDING') {
      return created;
    }
    // Instant credit — resolveTopup posts the ledger entry and moves the
    // balance atomically; its idempotency makes a retried resolve a no-op.
    return resolveTopup(db, created.topupId, 'approve', caller.uid, now);
  });
}

/** Internal/admin resolution — the only path that moves points for a top-up. */
export async function resolveTopup(
  db: Firestore,
  topupId: string,
  action: 'approve' | 'reject',
  resolvedBy: string,
  now: Date,
): Promise<WalletTopup> {
  const topupRef = db.collection(WALLET_TOPUPS).doc(topupId);
  return await db.runTransaction(async (tx) => {
    const snap = await tx.get(topupRef);
    if (!snap.exists) {
      err('TOPUP_NOT_FOUND', 404, 'Top-up request not found.');
    }
    const topup = toTopup(snap.id, snap.data() ?? {});
    if (topup.status !== 'PENDING') {
      // Already resolved — idempotent replay returns the same record.
      return topup;
    }
    const nowIso = now.toISOString();
    if (action === 'reject') {
      const rejected = {
        ...topup,
        status: 'REJECTED' as TopupStatus,
        resolvedAt: nowIso,
        resolvedBy,
      };
      tx.update(topupRef, {
        status: 'REJECTED',
        resolvedAt: nowIso,
        resolvedBy,
      });
      return rejected;
    }
    // Approve — post the ledger entry and move the balance atomically.
    const onlineCfg = await loadConfig(db, tx);
    const accountRef = db.collection(WALLET_ACCOUNTS).doc(topup.userId);
    const accountSnap = await tx.get(accountRef);
    const driverAvail = await readDriverAvailabilityInsideTx(
      db,
      tx,
      topup.userId,
    );
    const account = accountSnap.exists
      ? toAccount(topup.userId, accountSnap.data() ?? {})
      : ({
          userId: topup.userId,
          balanceMinor: 0,
          currency: 'PKR',
          createdAt: nowIso,
          updatedAt: nowIso,
          version: 0,
        } satisfies WalletAccount);

    const isDebit = topup.kind === 'debit';
    if (isDebit && account.balanceMinor < topup.amountMinor) {
      err(
        'INSUFFICIENT_BALANCE',
        409,
        'Wallet balance cannot cover this withdrawal.',
      );
    }
    const deltaMinor = isDebit ? -topup.amountMinor : topup.amountMinor;
    const deltaPoints = isDebit ? -topup.points : topup.points;
    const balanceAfterMinor = account.balanceMinor + deltaMinor;
    const entryId = isDebit ? `withdrawal-${topup.topupId}` : `topup-${topup.topupId}`;
    const entry: WalletLedgerEntry = {
      entryId,
      accountId: topup.userId,
      userId: topup.userId,
      type: isDebit ? 'WITHDRAWAL_DEBIT' : 'TOPUP_CREDIT',
      pointsDelta: deltaPoints,
      amountMinor: deltaMinor,
      sourceType: isDebit ? 'withdrawal' : 'topup',
      sourceId: topup.topupId,
      balanceAfterMinor,
      paymentMethod: topup.method,
      ...(topup.reference ? { reference: topup.reference } : {}),
      description: isDebit
        ? `Withdrawal ${topup.points} points via ${topup.method}`
        : `Top-up ${topup.points} points via ${topup.method}`,
      status: 'POSTED',
      idempotencyKey: topup.idempotencyKey,
      createdAt: nowIso,
    };
    tx.set(
      db.collection(WALLET_LEDGER).doc(entryId),
      entry as unknown as Record<string, unknown>,
    );
    tx.set(accountRef, {
      userId: topup.userId,
      balanceMinor: balanceAfterMinor,
      currency: 'PKR',
      createdAt: account.createdAt || nowIso,
      updatedAt: nowIso,
      version: account.version + 1,
    });
    if (isDebit) {
      applyLowBalanceOfflineInsideTx(
        tx,
        driverAvail,
        balanceAfterMinor,
        onlineCfg,
        nowIso,
      );
    }
    tx.update(topupRef, {
      status: 'CREDITED',
      ledgerEntryId: entryId,
      resolvedAt: nowIso,
      resolvedBy,
    });
    return {
      ...topup,
      status: 'CREDITED' as TopupStatus,
      ledgerEntryId: entryId,
      resolvedAt: nowIso,
      resolvedBy,
    };
  });
}

// ---------------------------------------------------------------------------
// Commission — charged inside the completion transaction of a ride or
// marketplace booking, so settlement is atomic with the status change.
// The ledger doc id is deterministic (`commission-{type}-{id}`) making a
// retried completion write the same entry — exactly-once by construction.
// ---------------------------------------------------------------------------

export interface CommissionCharge {
  entryId: string;
  commissionPoints: number;
  commissionMinor: number;
  grossMinor: number;
  bps: number;
  balanceAfterMinor: number;
}

/**
 * Reads walletConfig + walletAccount inside `tx` FIRST (Firestore requires
 * reads before writes), then writes the ledger entry + updated balance.
 * Floor rounding per approved policy: commission points =
 * floor(grossMinor × bps / 10000 / minorPerPoint). Negative balances are
 * allowed — settlement never blocks a completion.
 */
export async function chargeCommissionInsideTx(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  input: {
    uid: string;
    role: PartnerRole;
    sourceType: 'ride' | 'booking';
    sourceId: string;
    /** Gross completed amount in minor units (paisa). */
    grossMinor: number;
    description: string;
  },
  now: Date,
): Promise<CommissionCharge | null> {
  if (
    typeof input.grossMinor !== 'number' ||
    !Number.isInteger(input.grossMinor) ||
    input.grossMinor <= 0
  ) {
    return null; // Nothing completed/charged — no commission.
  }
  const config = await loadConfig(db, tx);
  const bps = config.commissionBps[input.role];
  if (bps <= 0) return null;
  const commissionMinorRaw = Math.floor(
    (input.grossMinor * bps) / 10_000,
  );
  const commissionPoints = Math.floor(
    commissionMinorRaw / config.minorPerPoint,
  );
  if (commissionPoints <= 0) return null;
  const commissionMinor = commissionPoints * config.minorPerPoint;

  const accountRef = db.collection(WALLET_ACCOUNTS).doc(input.uid);
  const accountSnap = await tx.get(accountRef);
  const driverAvail = await readDriverAvailabilityInsideTx(
    db,
    tx,
    input.uid,
  );
  const nowIso = now.toISOString();
  const account = accountSnap.exists
    ? toAccount(input.uid, accountSnap.data() ?? {})
    : ({
        userId: input.uid,
        balanceMinor: 0,
        currency: 'PKR',
        createdAt: nowIso,
        updatedAt: nowIso,
        version: 0,
      } satisfies WalletAccount);
  const balanceAfterMinor = account.balanceMinor - commissionMinor;
  const entryId = `commission-${input.sourceType}-${input.sourceId}`;
  const entry: WalletLedgerEntry = {
    entryId,
    accountId: input.uid,
    userId: input.uid,
    type: 'COMMISSION_DEBIT',
    pointsDelta: -commissionPoints,
    amountMinor: -commissionMinor,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    role: input.role,
    grossMinor: input.grossMinor,
    commissionBps: bps,
    balanceAfterMinor,
    description: input.description,
    status: 'POSTED',
    idempotencyKey: entryId,
    createdAt: nowIso,
  };
  tx.set(
    db.collection(WALLET_LEDGER).doc(entryId),
    entry as unknown as Record<string, unknown>,
  );
  tx.set(accountRef, {
    userId: input.uid,
    balanceMinor: balanceAfterMinor,
    currency: 'PKR',
    createdAt: account.createdAt || nowIso,
    updatedAt: nowIso,
    version: account.version + 1,
  });
  applyLowBalanceOfflineInsideTx(
    tx,
    driverAvail,
    balanceAfterMinor,
    config,
    nowIso,
  );
  return {
    entryId,
    commissionPoints,
    commissionMinor,
    grossMinor: input.grossMinor,
    bps,
    balanceAfterMinor,
  };
}

/**
 * Flat per-operation listing fee for rental publish/edit. Unlike ride/booking
 * settlement commission, this charge is NEVER allowed to take the balance
 * negative — insufficient funds reject the whole operation (the caller runs
 * inside the listing mutation's transaction, so the throw aborts the publish
 * or edit atomically and no listing state changes).
 *
 * Exactly-once: the ledger entry id is deterministic per (listing, resulting
 * version) supplied by the caller — a Firestore transaction retry reuses the
 * same id, and a resubmitted publish hits the listing state machine guard
 * before reaching here. Reads config + account FIRST (Firestore requires
 * reads before writes).
 *
 * Fee of 0 (the launch default until an admin configures one) is a no-op:
 * publish/edit proceed free of charge and nothing is written.
 */
export async function chargeListingFeeInsideTx(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  input: {
    uid: string;
    listingId: string;
    /** Listing version resulting from this operation — makes the ledger
     *  entry id deterministic per operation. */
    resultingVersion: number;
    operation: 'publish' | 'edit';
    description: string;
    /** Which module's configured fee applies — rental and services fees are
     *  independent config keys; defaults to rental for existing callers. */
    feeModule?: 'rental' | 'service';
  },
  now: Date,
): Promise<{ entryId: string; feePoints: number; balanceAfterMinor: number } | null> {
  const config = await loadConfig(db, tx);
  const feePoints =
    input.feeModule === 'service'
      ? config.serviceListingFeePoints
      : config.rentalListingFeePoints;
  if (feePoints <= 0) return null; // Fee disabled — never block publishing.
  const feeMinor = feePoints * config.minorPerPoint;

  const accountRef = db.collection(WALLET_ACCOUNTS).doc(input.uid);
  const accountSnap = await tx.get(accountRef);
  const driverAvail = await readDriverAvailabilityInsideTx(
    db,
    tx,
    input.uid,
  );
  const nowIso = now.toISOString();
  const account = accountSnap.exists
    ? toAccount(input.uid, accountSnap.data() ?? {})
    : ({
        userId: input.uid,
        balanceMinor: 0,
        currency: 'PKR',
        createdAt: nowIso,
        updatedAt: nowIso,
        version: 0,
      } satisfies WalletAccount);

  if (account.balanceMinor < feeMinor) {
    throw new WalletError(
      'INSUFFICIENT_BALANCE',
      402,
      "Sorry! You don't have enough balance in your wallet to publish this listing. Please add points to your wallet and try again.",
      {
        requiredFeePoints: feePoints,
        requiredFeeMinor: feeMinor,
        balancePoints: Math.floor(account.balanceMinor / config.minorPerPoint),
        balanceMinor: account.balanceMinor,
        minorPerPoint: config.minorPerPoint,
        operation: input.operation,
      },
    );
  }

  const balanceAfterMinor = account.balanceMinor - feeMinor;
  const entryId = `listing-fee-${input.listingId}-v${input.resultingVersion}`;
  const entry: WalletLedgerEntry = {
    entryId,
    accountId: input.uid,
    userId: input.uid,
    type: 'COMMISSION_DEBIT',
    pointsDelta: -feePoints,
    amountMinor: -feeMinor,
    sourceType: 'listing',
    sourceId: input.listingId,
    role: 'rental',
    balanceAfterMinor,
    description: input.description,
    status: 'POSTED',
    idempotencyKey: entryId,
    createdAt: nowIso,
  };
  tx.set(
    db.collection(WALLET_LEDGER).doc(entryId),
    entry as unknown as Record<string, unknown>,
  );
  tx.set(accountRef, {
    userId: input.uid,
    balanceMinor: balanceAfterMinor,
    currency: 'PKR',
    createdAt: account.createdAt || nowIso,
    updatedAt: nowIso,
    version: account.version + 1,
  });
  applyLowBalanceOfflineInsideTx(
    tx,
    driverAvail,
    balanceAfterMinor,
    config,
    nowIso,
  );
  return { entryId, feePoints, balanceAfterMinor };
}

/**
 * Eligibility gate for accepting new work. A negative balance blocks the
 * accept — the partner must recharge first (inDrive-style). Reading inside
 * `tx` keeps the check atomic with the booking/ride state change.
 */
export async function assertWalletEligibleInsideTx(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  uid: string,
): Promise<void> {
  const snap = await tx.get(db.collection(WALLET_ACCOUNTS).doc(uid));
  if (!snap.exists) return; // No wallet yet → zero balance → eligible.
  const balance = Number(snap.data()?.balanceMinor ?? 0);
  if (balance < 0) {
    err(
      'WALLET_BALANCE_LOW',
      402,
      'Your partner wallet balance is negative — top up points to keep accepting work.',
    );
  }
}
