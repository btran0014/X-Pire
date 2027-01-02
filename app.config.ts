import type { ConfigContext, ExpoConfig } from 'expo/config';
import { AndroidConfig, withAndroidManifest, type ConfigPlugin } from 'expo/config-plugins';

import { version as expoVersion } from 'expo/package.json';

/**
 * Expo Go only loads updates whose runtime is `exposdk:<SDK>.0.0`, so iPhone (Expo Go) updates use
 * that. The Android app is an EAS build; app.json gives it a fingerprint runtime, which changes only
 * when its native code does, so an installed APK never receives an update it can't run.
 */
export const EXPO_GO_RUNTIME = `exposdk:${expoVersion.split('.')[0]}.0.0`;

/**
 * E2E=1 builds the Android app for the end-to-end tests (.github/workflows/e2e.yml): it talks to
 * a local Supabase over plain HTTP and never downloads EAS Updates, so the tests run the code
 * in the pull request. Never set it for a real build.
 */
const isE2E = process.env.E2E === '1';

const withCleartextForE2E: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application?.[0];
    if (app) app.$['android:usesCleartextTraffic'] = 'true';
    return mod;
  });

/**
 * Turns off GWP-ASan, a memory checker that Android 14 and newer switches on for about 1% of app
 * starts (https://developer.android.com/ndk/guides/gwp-asan). To note where memory is freed it
 * walks the stack, and it crashed doing that inside Hermes, which uses a stack of its own: the app
 * closed right after opening. Takes effect with a new build; the runtime fingerprint stays the
 * same, so apps built before this keep getting updates.
 */
const withoutGwpAsan: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    Object.assign(app.$, { 'android:gwpAsanMode': 'never' });
    return mod;
  });

export default ({ config }: ConfigContext): ExpoConfig => {
  const projectId: string | undefined = config.extra?.eas?.projectId;
  const appConfig = withoutGwpAsan({
    ...config,
    name: config.name ?? 'X-Pire',
    slug: config.slug ?? 'x-pire',
    // CI sets APP_VERSION from the next git tag (scripts/release-version.js) when it publishes.
    version: process.env.APP_VERSION || config.version,
    ios: { ...config.ios, runtimeVersion: EXPO_GO_RUNTIME },
    ...(projectId
      ? { updates: { ...config.updates, url: `https://u.expo.dev/${projectId}` } }
      : {}),
  });
  if (!isE2E) return appConfig;
  return withCleartextForE2E({ ...appConfig, updates: { ...appConfig.updates, enabled: false } });
};
