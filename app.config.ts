import type { ConfigContext, ExpoConfig } from 'expo/config';

import { version as expoVersion } from 'expo/package.json';

/**
 * Expo Go only loads updates whose runtime is `exposdk:<SDK>.0.0`, so iPhone (Expo Go) updates use
 * that. The Android app is an EAS build; app.json gives it a fingerprint runtime, which changes only
 * when its native code does, so an installed APK never receives an update it can't run.
 */
export const EXPO_GO_RUNTIME = `exposdk:${expoVersion.split('.')[0]}.0.0`;

export default ({ config }: ConfigContext): ExpoConfig => {
  const projectId: string | undefined = config.extra?.eas?.projectId;
  return {
    ...config,
    name: config.name ?? 'X-Pire',
    slug: config.slug ?? 'x-pire',
    // CI sets APP_VERSION from the next git tag (scripts/release-version.js) when it publishes.
    version: process.env.APP_VERSION || config.version,
    ios: { ...config.ios, runtimeVersion: EXPO_GO_RUNTIME },
    ...(projectId
      ? { updates: { ...config.updates, url: `https://u.expo.dev/${projectId}` } }
      : {}),
  };
};
