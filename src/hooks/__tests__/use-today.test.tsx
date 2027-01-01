import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, screen } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { freshness } from '@/lib/freshness';

import { useToday } from '../use-today';

let changeAppState: (state: AppStateStatus) => void;
const removed = jest.fn();

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 21, 22, 0) });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    changeAppState = listener as typeof changeAppState;
    return { remove: removed } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  removed.mockClear();
});

function Today() {
  return <Text>{useToday()}</Text>;
}

function DaysLeft({ expiresOn }: { expiresOn: string }) {
  return <Text>{freshness(expiresOn, useToday()).spoken}</Text>;
}

describe('useToday', () => {
  it('moves on at midnight while the app is open', async () => {
    await render(<Today />);
    expect(screen.getByText('2026-12-21')).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(2 * 60 * 60 * 1000 + 2000));
    expect(screen.getByText('2026-12-22')).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(24 * 60 * 60 * 1000));
    expect(screen.getByText('2026-12-23')).toBeTruthy();
  });

  it('updates the days left when the app is reopened the next day', async () => {
    await render(<DaysLeft expiresOn="2026-12-22" />);
    expect(screen.getByText('Use soon, 1 day left')).toBeTruthy();
    jest.setSystemTime(new Date(2026, 11, 22, 8, 0)); // timers were frozen in the background
    await act(async () => changeAppState('active'));
    expect(screen.getByText('Use today')).toBeTruthy();
  });

  it('stops listening once nothing shows a date', async () => {
    const { unmount } = await render(<Today />);
    await unmount();
    expect(removed).toHaveBeenCalledTimes(1);
  });
});
