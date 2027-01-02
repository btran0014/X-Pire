import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as Notifications from 'expo-notifications';

import type { Item } from '../../items/types';
import { DEFAULT_REMINDER_SETTINGS } from '../plan';
import {
  countScheduled,
  onNotificationTapped,
  scheduleTimerNotification,
  syncReminders,
} from '../scheduler';

const mock = jest.mocked(Notifications);
const timer = {
  recipeId: 'r1',
  step: 2,
  servings: 4,
  recipeTitle: 'Rice',
  doneWhen: 'it is tender',
  endsAt: Date.now() + 60_000,
};
const scheduled = (...ids: string[]) =>
  mock.getAllScheduledNotificationsAsync.mockResolvedValue(
    ids.map((identifier) => ({ identifier })) as Notifications.NotificationRequest[],
  );

beforeEach(() => {
  jest.clearAllMocks();
  scheduled();
});

describe('cooking timers and expiry reminders', () => {
  it('refreshing the reminders leaves a running timer alone', async () => {
    scheduled('xpire-20270110-0900', 'timer-r1-2', 'the-test-reminder');
    await syncReminders([] as Item[], DEFAULT_REMINDER_SETTINGS);
    expect(mock.cancelScheduledNotificationAsync.mock.calls.flat()).toEqual([
      'xpire-20270110-0900',
      'the-test-reminder',
    ]);
  });

  it('does not count timers as reminders', async () => {
    scheduled('xpire-20270110-0900', 'timer-r1-2');
    expect(await countScheduled()).toBe(1);
  });

  it('replaces the timer of the same step, and carries where to go back to', async () => {
    await scheduleTimerNotification(timer);
    expect(mock.cancelScheduledNotificationAsync).toHaveBeenCalledWith('timer-r1-2');
    expect(mock.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: 'timer-r1-2',
        content: expect.objectContaining({ data: { recipeId: 'r1', step: 2, servings: 4 } }),
        trigger: expect.objectContaining({ date: timer.endsAt }),
      }),
    );
  });
});

describe('onNotificationTapped', () => {
  const response = (data: object) =>
    ({
      notification: { request: { content: { data } } },
    }) as unknown as Notifications.NotificationResponse;

  it('handles the tap that started the app, once', () => {
    mock.getLastNotificationResponse.mockReturnValueOnce(
      response({ recipeId: 'r1', step: 2, servings: 4 }),
    );
    const handler = jest.fn();
    onNotificationTapped(handler);
    expect(handler.mock.calls).toEqual([[{ recipeId: 'r1', step: 2, servings: 4 }]]);
    expect(mock.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it('tells a reminder from a timer', () => {
    const handler = jest.fn();
    onNotificationTapped(handler);
    const listener = mock.addNotificationResponseReceivedListener.mock.calls[0]![0];
    listener(response({ itemIds: ['a'] }));
    expect(handler).toHaveBeenCalledWith(null);
  });
});
