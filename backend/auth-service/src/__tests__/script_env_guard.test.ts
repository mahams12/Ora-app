import { describe, expect, it } from 'vitest';
import { assertScriptFirebaseTarget } from '../../scripts/lib/script_env';
import { assertFirebaseTargetConfig } from '../config/firebase_target_guards';

describe('script firebase-target guard (fail-closed)', () => {
  it('refuses a bare run with no emulator hosts', () => {
    expect(() => assertScriptFirebaseTarget({})).toThrow(
      /REFUSING_START.*emulators/,
    );
  });

  it('refuses a partially-configured run', () => {
    expect(() =>
      assertScriptFirebaseTarget({
        FIRESTORE_EMULATOR_HOST: '127.0.0.1:8181',
      }),
    ).toThrow(/Missing: FIREBASE_AUTH_EMULATOR_HOST/);
  });

  it('passes with all emulator hosts set', () => {
    expect(() =>
      assertScriptFirebaseTarget({
        FIRESTORE_EMULATOR_HOST: '127.0.0.1:8181',
        FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
        FIREBASE_DATABASE_EMULATOR_HOST: '127.0.0.1:9000',
      }),
    ).not.toThrow();
  });

  it('refuses ORA_ENV=staging/production without explicit opt-in', () => {
    expect(() =>
      assertScriptFirebaseTarget({ ORA_ENV: 'staging' }),
    ).toThrow(/ORA_ALLOW_PRODUCTION_FIREBASE/);
    expect(() =>
      assertScriptFirebaseTarget({ ORA_ENV: 'production' }),
    ).toThrow(/ORA_ALLOW_PRODUCTION_FIREBASE/);
  });

  it('passes on ORA_ENV=staging/production with explicit opt-in', () => {
    expect(() =>
      assertScriptFirebaseTarget({
        ORA_ENV: 'staging',
        ORA_ALLOW_PRODUCTION_FIREBASE: 'true',
      }),
    ).not.toThrow();
    expect(() =>
      assertScriptFirebaseTarget({
        ORA_ENV: 'production',
        ORA_ALLOW_PRODUCTION_FIREBASE: 'true',
      }),
    ).not.toThrow();
  });

  it('passes on ORA_ENV=staging when emulator-backed (zero cloud)', () => {
    expect(() =>
      assertScriptFirebaseTarget({
        ORA_ENV: 'staging',
        FIRESTORE_EMULATOR_HOST: 'x',
        FIREBASE_AUTH_EMULATOR_HOST: 'x',
        FIREBASE_DATABASE_EMULATOR_HOST: 'x',
      }),
    ).not.toThrow();
  });
});

describe('backend firebase-target guard (index.ts path)', () => {
  it('refuses bare launch without emulators', () => {
    expect(() => assertFirebaseTargetConfig({})).toThrow(/REFUSING_START/);
  });

  it('refuses emulator run without ORA_FCM_SENDER=none', () => {
    expect(() =>
      assertFirebaseTargetConfig({
        FIRESTORE_EMULATOR_HOST: 'x',
        FIREBASE_AUTH_EMULATOR_HOST: 'x',
        FIREBASE_DATABASE_EMULATOR_HOST: 'x',
      }),
    ).toThrow(/ORA_FCM_SENDER=none/);
  });

  it('refuses emulator run without ORA_ROUTING_PROVIDER=haversine', () => {
    expect(() =>
      assertFirebaseTargetConfig({
        FIRESTORE_EMULATOR_HOST: 'x',
        FIREBASE_AUTH_EMULATOR_HOST: 'x',
        FIREBASE_DATABASE_EMULATOR_HOST: 'x',
        ORA_FCM_SENDER: 'none',
      }),
    ).toThrow(/ORA_ROUTING_PROVIDER=haversine/);
  });

  it('refuses ORA_ENV=staging + ORA_REQUIRE_FIREBASE_EMULATOR conflict', () => {
    expect(() =>
      assertFirebaseTargetConfig({
        ORA_ENV: 'staging',
        ORA_REQUIRE_FIREBASE_EMULATOR: 'true',
      }),
    ).toThrow(/REFUSING_START/);
  });

  it('refuses ORA_ENV=staging against real Firebase without opt-in', () => {
    expect(() =>
      assertFirebaseTargetConfig({ ORA_ENV: 'staging' }),
    ).toThrow(/ORA_ALLOW_PRODUCTION_FIREBASE/);
    expect(() =>
      assertFirebaseTargetConfig({ ORA_ENV: 'production' }),
    ).toThrow(/ORA_ALLOW_PRODUCTION_FIREBASE/);
  });

  it('passes staging/production against real Firebase with explicit opt-in', () => {
    expect(() =>
      assertFirebaseTargetConfig({
        ORA_ENV: 'staging',
        ORA_ALLOW_PRODUCTION_FIREBASE: 'true',
      }),
    ).not.toThrow();
    expect(() =>
      assertFirebaseTargetConfig({
        ORA_ENV: 'production',
        ORA_ALLOW_PRODUCTION_FIREBASE: 'true',
      }),
    ).not.toThrow();
  });

  it('refuses development mode carrying cloud credentials', () => {
    expect(() =>
      assertFirebaseTargetConfig({
        FIRESTORE_EMULATOR_HOST: 'x',
        FIREBASE_AUTH_EMULATOR_HOST: 'x',
        FIREBASE_DATABASE_EMULATOR_HOST: 'x',
        ORA_FCM_SENDER: 'none',
        ORA_ROUTING_PROVIDER: 'haversine',
        GOOGLE_APPLICATION_CREDENTIALS: './secrets/service-account.json',
      }),
    ).toThrow(/refuses cloud credentials/);
  });

  it('refuses development mode with a real RTDB URL', () => {
    expect(() =>
      assertFirebaseTargetConfig({
        FIRESTORE_EMULATOR_HOST: 'x',
        FIREBASE_AUTH_EMULATOR_HOST: 'x',
        FIREBASE_DATABASE_EMULATOR_HOST: 'x',
        ORA_FCM_SENDER: 'none',
        ORA_ROUTING_PROVIDER: 'haversine',
        FIREBASE_DATABASE_URL:
          'https://ora-app-d8112-default-rtdb.asia-southeast1.firebasedatabase.app',
      }),
    ).toThrow(/real RTDB URL/);
  });

  it('passes a well-formed emulator development run', () => {
    expect(() =>
      assertFirebaseTargetConfig({
        FIRESTORE_EMULATOR_HOST: 'x',
        FIREBASE_AUTH_EMULATOR_HOST: 'x',
        FIREBASE_DATABASE_EMULATOR_HOST: 'x',
        ORA_FCM_SENDER: 'none',
        ORA_ROUTING_PROVIDER: 'haversine',
        FIREBASE_DATABASE_URL:
          'https://ora-app-d8112-default-rtdb.local-emulator.local',
      }),
    ).not.toThrow();
  });
});
