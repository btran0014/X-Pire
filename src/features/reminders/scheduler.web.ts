// Web preview: local notifications aren't supported, so reminders are a no-op.
import type { Timer } from '../assistant/timers';
import type { Item } from '../items/types';
import type { ReminderSettings } from './plan';

export type PermissionState = 'granted' | 'undetermined' | 'denied';
export type CookingStep = Pick<Timer, 'recipeId' | 'step' | 'servings'>;

export const remindersSupported = false;

export async function configureNotifications(): Promise<void> {}
export async function getPermissionState(): Promise<PermissionState> {
  return 'denied';
}
export async function requestPermission(): Promise<PermissionState> {
  return 'denied';
}
export async function syncReminders(
  _items: readonly Item[],
  _settings: ReminderSettings,
): Promise<number> {
  return 0;
}
export async function countScheduled(): Promise<number> {
  return 0;
}
export async function sendTestNotification(): Promise<void> {}
export async function scheduleTimerNotification(_timer: Timer): Promise<void> {}
export async function cancelTimerNotification(_timer: CookingStep): Promise<void> {}
export function onNotificationTapped(_handler: (cooking: CookingStep | null) => void): () => void {
  return () => {};
}
