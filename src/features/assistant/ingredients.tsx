import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Dish } from '@/components/dish';
import { AppText } from '@/components/text';
import { TickMark } from '@/components/tick-mark';
import { Size, Space } from '@/constants/theme';
import { useToday } from '@/hooks/use-today';
import { freshness } from '@/lib/freshness';

import { DayWord } from '../items/day-word';
import type { Item } from '../items/types';
import { formatAmount, type Groups, type Ingredient } from './recipe';

/** What goes in, grouped by where to get it. Ticks are for gathering, and aren't saved. */
export function Ingredients({ groups, scale }: { groups: Groups; scale: number }) {
  const [ticked, setTicked] = useState<readonly Ingredient[]>([]);
  const toggle = (ingredient: Ingredient) =>
    setTicked((old) =>
      old.includes(ingredient) ? old.filter((i) => i !== ingredient) : [...old, ingredient],
    );

  const line = (ingredient: Ingredient, item: Item | null = null) => (
    <IngredientLine
      key={ingredient.name}
      ingredient={ingredient}
      item={item}
      scale={scale}
      ticked={ticked.includes(ingredient)}
      onPress={() => toggle(ingredient)}
    />
  );
  const titled = [
    { title: 'From your kitchen', lines: groups.kitchen.map((g) => line(g.ingredient, g.item)) },
    { title: 'Basics', lines: groups.basics.map((i) => line(i)) },
    { title: 'To buy', lines: groups.buy.map((i) => line(i)) },
  ];
  return titled.map(({ title, lines }) =>
    lines.length > 0 ? (
      <View key={title}>
        <AppText variant="bodyStrong" color="textSecondary" accessibilityRole="header">
          {title}
        </AppText>
        {lines}
      </View>
    ) : null,
  );
}

function IngredientLine({
  ingredient,
  item,
  scale,
  ticked,
  onPress,
}: {
  ingredient: Ingredient;
  item: Item | null;
  scale: number;
  ticked: boolean;
  onPress: () => void;
}) {
  const today = useToday();
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const state = item && freshness(item.expires_on, today);
  const amount = formatAmount(ingredient, scale);
  const note = ingredient.note ?? (amount ? null : 'to taste');

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={[[amount, ingredient.name].filter(Boolean).join(' '), note, state?.spoken]
        .filter(Boolean)
        .join(', ')}
      accessibilityState={{ checked: ticked }}
      onPress={onPress}
      style={({ pressed }) => [styles.line, { opacity: pressed ? 0.6 : ticked ? 0.55 : 1 }]}>
      <TickMark ticked={ticked} />
      <View style={[styles.words, stacked && styles.stacked]}>
        <View style={styles.name}>
          <AppText>
            {amount ? <AppText variant="bodyStrong">{`${amount} `}</AppText> : null}
            {ingredient.name}
          </AppText>
          {note ? (
            <AppText variant="detail" color="textSecondary">
              {note}
            </AppText>
          ) : null}
        </View>
        {state ? <DayWord tone={state.tone}>{state.word}</DayWord> : null}
      </View>
      {item && state ? (
        <Dish
          name={item.name}
          imageUrl={item.image_url}
          emoji={item.emoji}
          tone={state.tone}
          size={40}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: {
    minHeight: Size.touch + Space.s,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.m,
    paddingVertical: Space.xs,
  },
  words: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.m,
  },
  stacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 0,
  },
  name: {
    flexShrink: 1,
    flexGrow: 1,
  },
});
