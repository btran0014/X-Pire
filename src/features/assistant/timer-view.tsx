import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/message';
import { Row } from '@/components/row';
import { AppText } from '@/components/text';
import { Space } from '@/constants/theme';
import { useAnnounce } from '@/hooks/use-announce';

import { formatMinutes } from './recipe';
import { formatClock, useNow, type Timer } from './timers';

/** The timer of the step on screen: a button to start it, then the time that is left. */
export function StepTimer({
  minutes,
  timer,
  silent,
  onStart,
  onStop,
}: {
  /** What the recipe says. */
  minutes: number;
  timer: Timer | undefined;
  /** Notifications are off, so it can't ring. */
  silent: boolean;
  onStart: (endsAt: number) => void;
  onStop: () => void;
}) {
  const now = useNow(!!timer);
  const left = timer ? timer.endsAt - now : 0;
  const over = !!timer && left <= 0;
  useAnnounce(over ? "Time's up" : null);

  if (!timer) {
    return (
      <Button
        label={`Start ${formatMinutes(minutes)} timer`}
        icon="timer-outline"
        variant="secondary"
        onPress={() => onStart(Date.now() + minutes * 60_000)}
      />
    );
  }
  return (
    <View style={styles.timer}>
      <AppText
        variant="title"
        // Read on request, not every second.
        accessibilityLabel={over ? "Time's up" : `${formatMinutes(Math.ceil(left / 60_000))} left`}
        accessibilityLiveRegion={over ? 'assertive' : 'none'}
        style={styles.clock}>
        {over ? "Time's up" : formatClock(left)}
      </AppText>
      {silent && !over ? (
        <Notice>{"Notifications are off, so this won't ring. Keep the app open."}</Notice>
      ) : null}
      <View style={styles.buttons}>
        <Button
          label="1 more minute"
          icon="plus"
          variant="secondary"
          grow
          onPress={() => onStart(Math.max(Date.now(), timer.endsAt) + 60_000)}
        />
        <Button label={over ? 'OK' : 'Stop timer'} variant="secondary" grow onPress={onStop} />
      </View>
    </View>
  );
}

/** Timers that aren't on screen, so the rice isn't forgotten while the sauce is made. */
export function OtherTimers({
  timers,
  recipeId,
  onOpen,
}: {
  timers: readonly Timer[];
  /** The recipe on screen. Timers of another one say which. */
  recipeId: string;
  onOpen: (timer: Timer) => void;
}) {
  const now = useNow(timers.length > 0);
  if (timers.length === 0) return null;
  return (
    <View>
      {timers.map((timer, i) => {
        const left = timer.endsAt - now;
        const over = left <= 0;
        return (
          <Row
            key={`${timer.recipeId} ${timer.step}`}
            icon={over ? 'timer-alert-outline' : 'timer-outline'}
            title={`Step ${timer.step + 1}: ${over ? "time's up" : formatClock(left)}`}
            accessibilityLabel={`Step ${timer.step + 1}, ${
              over ? "time's up" : `${formatMinutes(Math.ceil(left / 60_000))} left`
            }`}
            detail={timer.recipeId === recipeId ? null : timer.recipeTitle}
            danger={over}
            last={i === timers.length - 1}
            onPress={() => onOpen(timer)}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  timer: {
    gap: Space.m,
  },
  clock: {
    fontVariant: ['tabular-nums'],
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
});
