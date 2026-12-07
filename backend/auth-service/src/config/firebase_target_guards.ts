/**
 * Fail-closed Firebase-target guard for auth-service startup.
 *
 * Local/development runs must talk to Firebase emulators and zero-cost
 * providers only. Unless ORA_ENV explicitly names a remote environment
 * (staging/production), the process refuses to start without the emulator
 * hosts — a bare `tsx src/index.ts` can never silently fall back to the
 * real Firebase project, real FCM, or paid Google Routes.
 */
function usesEmulators(env: NodeJS.ProcessEnv): boolean {
  return Boolean(
    env.FIRESTORE_EMULATOR_HOST?.trim() &&
      env.FIREBASE_AUTH_EMULATOR_HOST?.trim() &&
      env.FIREBASE_DATABASE_EMULATOR_HOST?.trim(),
  );
}

function hasRealRtdbUrl(env: NodeJS.ProcessEnv): boolean {
  const url = (env.FIREBASE_DATABASE_URL ?? '').trim();
  return url.includes('firebasedatabase.app');
}

/**
 * True when the process would talk to the real (production) Firebase
 * project: no emulator override, so Admin SDK traffic goes to Google Cloud.
 */
export function targetsRealFirebase(env: NodeJS.ProcessEnv): boolean {
  return !usesEmulators(env);
}

export function assertFirebaseTargetConfig(env: NodeJS.ProcessEnv): void {
  const oraEnv = (env.ORA_ENV ?? env.NODE_ENV ?? '').toLowerCase();
  const remoteTarget = oraEnv === 'staging' || oraEnv === 'production';

  if (remoteTarget) {
    if (env.ORA_REQUIRE_FIREBASE_EMULATOR === 'true') {
      throw new Error(
        `REFUSING_START: ORA_ENV=${oraEnv} conflicts with ` +
          'ORA_REQUIRE_FIREBASE_EMULATOR=true.',
      );
    }
    if (usesEmulators(env)) {
      return; // staging-shaped config against local emulators — zero cloud.
    }
    // Real Firebase behind a remote env name: explicit opt-in required.
    // Cloud Run deploys set ORA_ALLOW_PRODUCTION_FIREBASE=true in the deploy
    // scripts; a bare local shell that merely inherited ORA_ENV=staging can
    // never silently write to production again.
    if (env.ORA_ALLOW_PRODUCTION_FIREBASE !== 'true') {
      throw new Error(
        'REFUSING_START: real Firebase access requires explicit opt-in. ' +
          `ORA_ENV=${oraEnv} with no emulator hosts would read/write the ` +
          'PRODUCTION Firebase project. Set ORA_ALLOW_PRODUCTION_FIREBASE=true ' +
          'only for intentional cloud-connected operations ' +
          '(npm run start:production-backed), or use the emulator stack.',
      );
    }
    return;
  }

  const missing: string[] = [];
  for (const name of [
    'FIRESTORE_EMULATOR_HOST',
    'FIREBASE_AUTH_EMULATOR_HOST',
    'FIREBASE_DATABASE_EMULATOR_HOST',
  ]) {
    if (!env[name]?.trim()) missing.push(name);
  }
  if (missing.length > 0) {
    throw new Error(
      'REFUSING_START: local/development run requires Firebase emulators. ' +
        `Missing: ${missing.join(', ')}. ` +
        'Set ORA_ENV=staging|production only for real remote backends.',
    );
  }

  // Development must never carry cloud credentials — even with emulators
  // configured, a service-account key in the environment is exactly how the
  // accidental production-write incident happened.
  if (env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
    throw new Error(
      'REFUSING_START: development mode refuses cloud credentials. ' +
        'GOOGLE_APPLICATION_CREDENTIALS is set — unset it for local emulator ' +
        'work (the emulator scripts do this automatically). ' +
        'Cloud-connected runs require ORA_ENV=staging|production plus ' +
        'ORA_ALLOW_PRODUCTION_FIREBASE=true.',
    );
  }

  // A real RTDB URL in development means traffic could reach the production
  // database — the emulator-mode placeholder must be used instead.
  if (hasRealRtdbUrl(env)) {
    throw new Error(
      'REFUSING_START: development mode refuses a real RTDB URL ' +
        '(FIREBASE_DATABASE_URL points at *.firebasedatabase.app). ' +
        'Use the local-emulator placeholder — the emulator host env is what ' +
        'actually receives traffic.',
    );
  }

  const fcmSender = (env.ORA_FCM_SENDER ?? '').trim();
  if (fcmSender !== 'none') {
    throw new Error(
      'REFUSING_START: emulator mode requires ORA_FCM_SENDER=none ' +
        `(got "${fcmSender || 'unset'}") — real FCM sends are forbidden locally.`,
    );
  }

  const routingProvider = (env.ORA_ROUTING_PROVIDER ?? '').trim();
  if (routingProvider !== 'haversine') {
    throw new Error(
      'REFUSING_START: emulator mode requires ORA_ROUTING_PROVIDER=haversine ' +
        `(got "${routingProvider || 'unset'}") — paid routing is forbidden locally.`,
    );
  }
}
