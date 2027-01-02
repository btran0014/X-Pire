import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Timer } from '../assistant/timers';
import type { Item } from '../items/types';
import { planReminders, type ReminderSettings } from './plan';

export type PermissionState = 'granted' | 'undetermined' | 'denied';
/** Where a cooking timer was started. */
export type CookingStep = Pick<Timer, 'recipeId' | 'step' | 'servings'>;

const CHANNEL_ID = 'expiry';
const TIMER_CHANNEL_ID = 'cooking-timers';
/** Cooking timers are scheduled next to the reminders, and told apart by their id. */
const TIMER_PREFIX = 'timer-';
let configured = false;

/** Call once at startup: show notifications even while the app is open; Android channel. */
export async function configureNotifications(): Promise<void> {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Expiry reminders',
      // Re-exported via `export *`, which eslint-plugin-import can't follow; verified at runtime.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
    });
    await Notifications.setNotificationChannelAsync(TIMER_CHANNEL_ID, {
      name: 'Cooking timers',
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.MAX,
    });
  }
}

export async function getPermissionState(): Promise<PermissionState> {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return 'granted';
  return status === 'undetermined' || canAskAgain ? 'undetermined' : 'denied';
}

export async function requestPermission(): Promise<PermissionState> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted' ? 'granted' : await getPermissionState();
}

// Serialize syncs so the cancelling in one run can't wipe another run's schedule.
let queue: Promise<unknown> = Promise.resolve();

/**
 * Replaces all scheduled reminders with a fresh plan. Returns how many were scheduled.
 * Without permission it just clears everything.
 */
export function syncReminders(items: readonly Item[], settings: ReminderSettings): Promise<number> {
  const run = queue.then(async () => {
    // Not "cancel all": a cooking timer may be running.
    for (const { identifier } of await scheduledReminders()) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
    if ((await getPermissionState()) !== 'granted') return 0;
    const plan = planReminders(items, settings);
    for (const reminder of plan) {
      await Notifications.scheduleNotificationAsync({
        identifier: reminder.id,
        content: {
          title: reminder.title,
          body: reminder.body,
          data: { itemIds: reminder.itemIds },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminder.fireAt,
          channelId: CHANNEL_ID,
        },
      });
    }
    return plan.length;
  });
  queue = run.catch(() => undefined);
  return run;
}

const scheduledReminders = async () =>
  (await Notifications.getAllScheduledNotificationsAsync()).filter(
    (n) => !n.identifier.startsWith(TIMER_PREFIX),
  );

export async function countScheduled(): Promise<number> {
  return (await scheduledReminders()).length;
}

const timerId = (timer: Pick<Timer, 'recipeId' | 'step'>) =>
  `${TIMER_PREFIX}${timer.recipeId}-${timer.step}`;

/** Rings when a cooking timer ends, also with the app closed. Replaces an earlier one. */
export async function scheduleTimerNotification(timer: Timer): Promise<void> {
  await configureNotifications();
  await cancelTimerNotification(timer);
  await Notifications.scheduleNotificationAsync({
    identifier: timerId(timer),
    content: {
      title: `Time's up: step ${timer.step + 1}`,
      body: timer.doneWhen
        ? `${timer.recipeTitle}. Done when ${timer.doneWhen}`
        : timer.recipeTitle,
      data: { recipeId: timer.recipeId, step: timer.step, servings: timer.servings },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: timer.endsAt,
      channelId: TIMER_CHANNEL_ID,
      // On time even when Android is saving battery, where the phone allows it.
      delivery: 'alarmClock',
    },
  });
}

export async function cancelTimerNotification(
  timer: Pick<Timer, 'recipeId' | 'step'>,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(timerId(timer));
}

/** Fires a sample reminder in 10 seconds so the user can check notifications work. */
export async function sendTestNotification(): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Milk expires tomorrow',
      body: 'This is a test reminder from X-Pire.',
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 10,
      channelId: CHANNEL_ID,
    },
  });
}

/**
 * Says when a notification is tapped, also the one that started the app. `cooking` is set for a
 * timer. Returns an unsubscribe function.
 */
export function onNotificationTapped(handler: (cooking: CookingStep | null) => void): () => void {
  const tapped = (response: Notifications.NotificationResponse) => {
    const { recipeId, step, servings } = response.notification.request.content.data ?? {};
    handler(
      typeof recipeId === 'string'
        ? { recipeId, step: Number(step) || 0, servings: Number(servings) || 0 }
        : null,
    );
    // Or the next start of the app would open it again.
    Notifications.clearLastNotificationResponse();
  };
  const first = Notifications.getLastNotificationResponse();
  if (first) tapped(first);
  const subscription = Notifications.addNotificationResponseReceivedListener(tapped);
  return () => subscription.remove();
}

export const remindersSupported = true;
