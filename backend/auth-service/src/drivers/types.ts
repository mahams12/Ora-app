export type AvailabilityState = 'offline' | 'online';

export class DriverDomainError extends Error {
  constructor(
    public readonly code: string,
    public readonly httpStatus: number,
    message: string,
  ) {
    super(message);
    this.name = 'DriverDomainError';
  }
}

export interface DriverAvailabilitySnapshot {
  driverId: string;
  availabilityState: AvailabilityState;
  /** Admin force-offline restriction — when active the driver cannot
   * switch themselves back online until an admin clears it. */
  restricted?: boolean;
  restrictionReason?: string | null;
  /** Current wallet balance + the configured minimum needed to go online —
   * surfaced so the app can explain an INSUFFICIENT_ONLINE_BALANCE block
   * without trusting client-side numbers. */
  balanceMinor?: number | null;
  minOnlineBalanceMinor?: number | null;
  currency?: string | null;
}
