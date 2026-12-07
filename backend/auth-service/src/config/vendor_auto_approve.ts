import { isEmulatorEnv } from './driver_auto_approve';

/**
 * VENDOR_AUTO_APPROVE — defaults OFF. Partner applications (cargo / rental /
 * service) require admin approval (admin-only write on
 * users/{uid}.vendorApplications.{type}.status) unless this env var is
 * explicitly set to 'true'/'1' AND the process is running against Firebase
 * emulators. The emulator gate is what makes this strictly dev-only: setting
 * the flag on a production deploy (no emulator hosts) is ignored.
 */
export function vendorAutoApproveFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const value = env.VENDOR_AUTO_APPROVE?.trim().toLowerCase();
  return (value === 'true' || value === '1') && isEmulatorEnv(env);
}
