import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { Icon } from '@/components/icon';
import { Notice } from '@/components/message';
import { AppText } from '@/components/text';
import { TickMark } from '@/components/tick-mark';
import { Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import type { IsoDate } from '@/lib/dates';
import { describeError } from '@/lib/errors';

import { changeText, dateNote, doneText, proposedDate, type Proposal } from './change';
import { useDecideChanges } from './hooks';

/**
 * Changes to the kitchen the assistant understood from a message. Nothing happens until they are
 * confirmed here; any of them can be unticked, and dates can be corrected.
 */
export function ProposedChanges({ proposal }: { proposal: Proposal }) {
  return proposal.decision ? (
    <Decided proposal={proposal} decision={proposal.decision} />
  ) : (
    <Undecided proposal={proposal} />
  );
}

function Undecided({ proposal: { messageId, changes } }: { proposal: Proposal }) {
  const today = useToday();
  const decide = useDecideChanges(messageId);
  const [off, setOff] = useState<readonly number[]>([]);
  const [dates, setDates] = useState<Readonly<Record<number, IsoDate>>>({});

  const chosen = changes.filter(({ index }) => !off.includes(index));
  const undated = chosen.filter(
    ({ index, change }) => !dates[index] && proposedDate(change) === null,
  );
  const toggle = (index: number) =>
    setOff((old) => (old.includes(index) ? old.filter((i) => i !== index) : [...old, index]));

  return (
    <View style={styles.proposal}>
      <AppText variant="bodyStrong" color="textSecondary" accessibilityRole="header">
        Change your kitchen?
      </AppText>
      {changes.map(({ index, change }) => {
        const ticked = !off.includes(index);
        const proposed = proposedDate(change);
        const note = dates[index] ? null : dateNote(change);
        return (
          <View key={index}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={`${change.name}: ${changeText(change)}`}
              accessibilityState={{ checked: ticked, disabled: decide.isPending }}
              disabled={decide.isPending}
              onPress={() => toggle(index)}
              style={({ pressed }) => [styles.line, { opacity: pressed ? 0.6 : 1 }]}>
              <TickMark ticked={ticked} />
              <View style={styles.words}>
                <AppText variant="bodyStrong">{change.name}</AppText>
                <AppText color="textSecondary">{changeText(change)}</AppText>
              </View>
            </Pressable>
            {ticked && proposed !== undefined ? (
              <View style={styles.date}>
                <DateField
                  label="Use by"
                  value={dates[index] ?? proposed}
                  minimumDate={today}
                  onChange={(date) => setDates((old) => ({ ...old, [index]: date }))}
                />
                {note && proposed ? (
                  <AppText variant="detail" color="textSecondary">
                    {note}
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
      {undated.length > 0 ? (
        <Notice announce={false}>
          {`Set a date for ${undated.map(({ change }) => change.name).join(' and ')}, or untick it.`}
        </Notice>
      ) : null}
      {decide.isError ? (
        <Notice tone="danger">
          {describeError(decide.error, "That wasn't saved, and nothing changed. Please try again.")}
        </Notice>
      ) : null}
      <View style={styles.buttons}>
        <Button
          label="Don't change"
          variant="secondary"
          grow
          disabled={decide.isPending}
          onPress={() => decide.mutate([])}
        />
        <Button
          label="Confirm"
          icon="check"
          grow
          loading={decide.isPending}
          disabled={chosen.length === 0 || undated.length > 0}
          onPress={() =>
            decide.mutate(chosen.map(({ index }) => ({ index, expiresOn: dates[index] })))
          }
        />
      </View>
    </View>
  );
}

function Decided({
  proposal: { changes },
  decision,
}: {
  proposal: Proposal;
  decision: NonNullable<Proposal['decision']>;
}) {
  const theme = useTheme();
  if (decision.length === 0) {
    return <AppText color="textSecondary">Your kitchen stayed as it was.</AppText>;
  }
  return (
    <View style={styles.done} accessibilityLiveRegion="polite">
      {changes.map(({ index, change }) => {
        const choice = decision.find((d) => d.index === index);
        if (!choice) return null;
        return (
          <View key={index} accessible style={styles.doneLine}>
            <Icon
              name={choice.done ? 'check' : 'alert-circle-outline'}
              size={20}
              color={theme.textSecondary}
            />
            <AppText style={styles.words}>
              <AppText variant="bodyStrong">{`${change.name}: `}</AppText>
              {choice.done
                ? doneText(change, choice.expiresOn)
                : 'not changed, as it was already different. See your Kitchen.'}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  proposal: {
    gap: Space.m,
  },
  line: {
    minHeight: Size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.m,
  },
  words: {
    flex: 1,
  },
  // Under the words, not under the tick.
  date: {
    paddingLeft: 28 + Space.m,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
  done: {
    gap: Space.s,
  },
  doneLine: {
    flexDirection: 'row',
    gap: Space.s,
  },
});
