/**
 * DRIVER_AUTO_APPROVE — defaults OFF. Driver applications require admin
 * approval (POST /v1/internal/drivers/:uid/status) unless this env var is
 * explicitly set to 'true'/'1' AND the process is running against Firebase
 * emulators. The emulator gate is what makes this strictly dev-only: setting
 * the flag on a production deploy (no emulator hosts) is ignored.
 */
export function driverAutoApproveFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const value = env.DRIVER_AUTO_APPROVE?.trim().toLowerCase();
  return (value === 'true' || value === '1') && isEmulatorEnv(env);
}

/**
 * True only when the process targets a local Firebase emulator suite.
 * Mirrors assertFirebaseTargetConfig: an explicit staging/production
 * ORA_ENV is a remote target — auto-approve is always off there.
 */
export function isEmulatorEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  const oraEnv = (env.ORA_ENV ?? env.NODE_ENV ?? '').toLowerCase();
  if (oraEnv === 'staging' || oraEnv === 'production') return false;
  return Boolean(
    env.FIRESTORE_EMULATOR_HOST?.trim() ||
      env.FIREBASE_AUTH_EMULATOR_HOST?.trim() ||
      env.FIREBASE_DATABASE_EMULATOR_HOST?.trim() ||
      env.FUNCTIONS_EMULATOR?.trim() === 'true' ||
      env.ORA_REQUIRE_FIREBASE_EMULATOR?.trim() === 'true',
  );
}
