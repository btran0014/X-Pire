import type { ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { AppText } from '@/components/text';
import { Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { Proposal } from './change';
import { ProposedChanges } from './proposed-changes';
import type { SavedRecipe } from './recipe';
import { RecipeRows } from './recipe-row';

/** A question and what came back: the answer, or the children while there isn't one. */
export function TurnView({
  question,
  answer,
  live = false,
  recipes = [],
  proposal,
  children,
  onLayout,
}: {
  question: string;
  answer: string | null;
  /** The answer just arrived, so Android reads it out. */
  live?: boolean;
  recipes?: readonly SavedRecipe[];
  proposal?: Proposal | null;
  children?: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.turn} onLayout={onLayout}>
      <View
        accessible
        accessibilityLabel={`You asked: ${question}`}
        style={[styles.question, { backgroundColor: theme.well }]}>
        <AppText>{question}</AppText>
      </View>
      <View accessibilityLiveRegion={live ? 'polite' : 'none'}>
        {answer ? <Answer text={answer} /> : null}
      </View>
      {proposal ? <ProposedChanges proposal={proposal} /> : null}
      <RecipeRows recipes={recipes} />
      {children}
    </View>
  );
}

const LIST_ITEM = /^\s*(-|\d+[.)])\s+(.*)$/;

/** Plain text from the assistant, with lists lined up. */
function Answer({ text }: { text: string }) {
  return (
    <View style={styles.answer}>
      {text
        .split('\n')
        .filter((line) => line.trim())
        .map((line, i) => {
          const [, marker, rest] = LIST_ITEM.exec(line) ?? [];
          if (!marker) {
            return (
              <AppText key={i} selectable>
                {line.trim()}
              </AppText>
            );
          }
          return (
            <View key={i} accessible style={styles.listItem}>
              <AppText variant="bodyStrong" style={styles.marker}>
                {marker === '-' ? '•' : marker}
              </AppText>
              <AppText selectable style={styles.listText}>
                {rest}
              </AppText>
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  turn: {
    gap: Space.l,
  },
  question: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
    paddingHorizontal: Space.l,
    paddingVertical: Space.m,
    borderRadius: Radius.control + Space.xs,
    borderBottomRightRadius: Space.xs,
  },
  answer: {
    gap: Space.s,
  },
  listItem: {
    flexDirection: 'row',
    gap: Space.s,
  },
  marker: {
    minWidth: Space.xl,
  },
  listText: {
    flex: 1,
  },
});
