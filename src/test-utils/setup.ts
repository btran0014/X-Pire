// Shared setup for unit and screen tests: stand-ins for native modules that Jest can't load.
import { afterEach, jest } from '@jest/globals';

// Saved session and reminder settings.
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use import
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Local reminders. Tests can read what was scheduled from the mock's calls.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3, HIGH: 4, MAX: 5 },
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => 'notification-id'),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

// Keeping the screen on while cooking.
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

afterEach(() => {
  jest.useRealTimers();
});
