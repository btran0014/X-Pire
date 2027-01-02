import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import {
  cancelTimerNotification,
  getPermissionState,
  requestPermission,
  scheduleTimerNotification,
} from '@/features/reminders/scheduler';

const STORAGE_KEY = 'x-pire/cooking-timers';
const timersKey = ['cooking-timers'] as const;

/** One timer per step. Several can run at once: the rice and the sauce. */
export type Timer = {
  recipeId: string;
  /** Position of the step in the recipe. */
  step: number;
  /** The number of people being cooked for, so tapping the notification shows the same amounts. */
  servings: number;
  recipeTitle: string;
  doneWhen: string | null;
  /** Milliseconds since 1970: right however long the app was closed. */
  endsAt: number;
};

export const isSameTimer = (
  a: Pick<Timer, 'recipeId' | 'step'>,
  b: Pick<Timer, 'recipeId' | 'step'>,
) => a.recipeId === b.recipeId && a.step === b.step;

/** A timer that rang this long ago was for a meal that has been eaten. */
const FORGET_AFTER_MS = 60 * 60 * 1000;

/** Saved on the phone: its notification rings even if the app was closed meanwhile. */
async function loadTimers(): Promise<Timer[]> {
  try {
    const timers = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? '[]') as Timer[];
    return timers.filter((t) => t.endsAt > Date.now() - FORGET_AFTER_MS);
  } catch {
    return [];
  }
}

export function useTimers() {
  const queryClient = useQueryClient();
  const { data: timers = [] } = useQuery({
    queryKey: timersKey,
    queryFn: loadTimers,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  /** Timers start and ring without anyone watching, so say so when no notification will come. */
  const [silent, setSilent] = useState(false);

  const save = (update: (old: Timer[]) => Timer[]) => {
    const next = update(queryClient.getQueryData<Timer[]>(timersKey) ?? []);
    queryClient.setQueryData(timersKey, next);
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => undefined);
  };

  const start = async (timer: Timer) => {
    save((old) => [...old.filter((t) => !isSameTimer(t, timer)), timer]);
    try {
      // Asked here, where it is clear what it is for.
      const permission = await getPermissionState();
      const allowed = permission === 'undetermined' ? await requestPermission() : permission;
      setSilent(allowed !== 'granted');
      // It may have been stopped while the question was on screen.
      const running = queryClient.getQueryData<Timer[]>(timersKey)?.includes(timer);
      if (allowed === 'granted' && running) await scheduleTimerNotification(timer);
    } catch {
      setSilent(true);
    }
  };

  const stop = (which: (timer: Timer) => boolean) => {
    for (const timer of timers.filter(which)) void cancelTimerNotification(timer).catch(() => {});
    save((old) => old.filter((t) => !which(t)));
  };

  return { timers, silent, start, stop };
}

/** The time, every second while something is counting. */
export function useNow(counting: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!counting) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [counting]);
  return now;
}

/** "9:05", "1:02:00". Rounded up, so it only shows 0:00 when it is over. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  return hours > 0
    ? `${hours}:${two(minutes)}:${two(total % 60)}`
    : `${minutes}:${two(total % 60)}`;
}
