import type { VendorType } from '../types';

/** Firestore collections (already reserved in firestore.rules — server-only). */
export const WALLET_ACCOUNTS = 'walletAccounts';
export const WALLET_LEDGER = 'walletLedgerEntries';
export const WALLET_TOPUPS = 'walletTopups';
export const WALLET_CONFIG = 'walletConfig';
export const WALLET_CONFIG_DOC = 'global';

/** A partner can earn as a driver and/or any vendor type — one wallet each. */
export type PartnerRole = 'driver' | VendorType;
export const PARTNER_ROLES: readonly PartnerRole[] = [
  'driver',
  'cargo',
  'rental',
  'service',
];

export class WalletError extends Error {
  constructor(
    public readonly code: string,
    public readonly httpStatus: number,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'WalletError';
  }
}

/** walletConfig/global — every field optional; defaults apply per-key. */
export interface WalletConfig {
  /** Minor units per wallet point. Default 100 → 1 point = Rs 1. */
  minorPerPoint: number;
  /** Commission in basis points per role. Default 1000 = 10% everywhere. */
  commissionBps: Record<PartnerRole, number>;
  /** Below this balance (minor) the wallet shows a low-balance warning. */
  lowBalanceWarnMinor: number;
  /**
   * Flat fee in points charged per rental listing publish or content edit.
   * Admin-configured via PUT /v1/admin/wallet-config — 0 disables the fee.
   * Unlike commissionBps (a percentage of completed bookings), this is a
   * fixed charge enforced never-negative at publish/edit time.
   */
  rentalListingFeePoints: number;
  /**
   * Flat fee in points per services listing publish or content edit —
   * configured independently of the rental fee: the two modules never share
   * fee policy. Admin-configured via PUT /v1/admin/wallet-config.
   */
  serviceListingFeePoints: number;
  /**
   * Points granted once to every newly registered user. The credit posts in
   * the registration transaction; the user doc carries a seen flag so the
   * app can show the reward popup exactly once. 0 disables the bonus.
   */
  welcomeBonusPoints: number;
  /**
   * Minimum wallet balance (minor units) a driver or logistics partner must
   * hold to go Online and to stay Online. Checked inside the go-online
   * transaction and re-applied at every wallet decrement — crossing below
   * this flips availability to offline automatically. Admin-configured via
   * PUT /v1/admin/wallet-config. Default 50,000 = Rs 500.
   */
  minOnlineBalanceMinor: number;
}

export const DEFAULT_WALLET_CONFIG: WalletConfig = {
  minorPerPoint: 100,
  commissionBps: { driver: 1000, cargo: 1000, rental: 1000, service: 1000 },
  lowBalanceWarnMinor: 50_000,
  rentalListingFeePoints: 0,
  serviceListingFeePoints: 0,
  welcomeBonusPoints: 5_000,
  minOnlineBalanceMinor: 50_000,
};

export interface WalletAccount {
  userId: string;
  /** Signed balance in minor units (paisa). May go negative by policy. */
  balanceMinor: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type LedgerType =
  | 'TOPUP_CREDIT'
  | 'WELCOME_CREDIT'
  | 'COMMISSION_DEBIT'
  | 'WITHDRAWAL_DEBIT'
  | 'ADJUSTMENT';

export interface WalletLedgerEntry {
  entryId: string;
  accountId: string;
  userId: string;
  type: LedgerType;
  /** Signed points delta (+ top-up, − deduction). Whole points. */
  pointsDelta: number;
  /** Signed minor-unit delta backing the points movement. */
  amountMinor: number;
  sourceType?: 'ride' | 'booking' | 'listing' | 'topup' | 'withdrawal' | 'admin';
  sourceId?: string;
  role?: PartnerRole;
  /** Gross completed amount (minor) a commission was computed on. */
  grossMinor?: number;
  commissionBps?: number;
  balanceAfterMinor: number;
  paymentMethod?: string;
  reference?: string;
  description: string;
  status: 'POSTED';
  idempotencyKey: string;
  createdAt: string;
}

export type TopupStatus = 'PENDING' | 'CREDITED' | 'REJECTED';

/** Bank / wallet account a partner attaches for payouts. users/{uid}.payoutAccount */
export interface PayoutAccount {
  accountTitle: string;
  bankName: string;
  accountNumber: string;
  updatedAt: string;
}

export interface WalletTopup {
  topupId: string;
  userId: string;
  /** 'credit' adds points after verification; 'debit' is a payout request. */
  kind: 'credit' | 'debit';
  points: number;
  amountMinor: number;
  method: string;
  reference?: string;
  status: TopupStatus;
  ledgerEntryId?: string;
  idempotencyKey: string;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}
