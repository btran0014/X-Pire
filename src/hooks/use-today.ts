import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { todayIso, type IsoDate } from '@/lib/dates';

// One app-state listener and one midnight timer, shared by every component that shows a date.
const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

function start(): () => void {
  const notify = () => listeners.forEach((listener) => listener());
  let timer: ReturnType<typeof setTimeout>;
  const waitForMidnight = () => {
    const now = new Date();
    // A second past midnight, so the date has certainly changed.
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    timer = setTimeout(() => {
      notify();
      waitForMidnight();
    }, next.getTime() - now.getTime());
  };
  waitForMidnight();
  // Timers don't run while the app is in the background, so check again when it comes back.
  const subscription = AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    clearTimeout(timer);
    waitForMidnight();
    notify();
  });
  return () => {
    clearTimeout(timer);
    subscription.remove();
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  stop ??= start();
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    stop?.();
    stop = null;
  };
}

/**
 * Today's date, kept current: components re-render when the day changes, at midnight or when
 * the app is reopened the next day. Use it instead of calling `todayIso()` while rendering.
 */
export function useToday(): IsoDate {
  return useSyncExternalStore(
    subscribe,
    () => todayIso(),
    () => todayIso(),
  );
}
