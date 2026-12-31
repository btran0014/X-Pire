import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Dish } from '@/components/dish';
import { AppText } from '@/components/text';
import { TickMark } from '@/components/tick-mark';
import { Size, Space } from '@/constants/theme';
import type { SettleMotion } from '@/hooks/use-settle-motion';
import { useToday } from '@/hooks/use-today';

import { itemPress, type Selection } from './item-press';
import { EXPIRY_SOURCE_LABELS, type Item } from './types';

type EatFirstProps = { items: readonly Item[]; selection: Selection; motion: SettleMotion };

/** The row of big dishes on the door: everything expired or expiring soon, soonest first. */
export function EatFirst({ items, selection, motion }: EatFirstProps) {
  const { width, fontScale } = useWindowDimensions();
  const itemWidth = dishColumn(Math.min(width, Size.maxContent) - Space.l, fontScale);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.rail}>
      {items.map((item) => (
        <Animated.View key={item.id} {...motion} style={{ width: itemWidth }}>
          <EatFirstDish item={item} selection={selection} />
        </Animated.View>
      ))}
    </ScrollView>
  );
}

/** Column width that always leaves part of the next dish in view, so the row looks scrollable. */
function dishColumn(available: number, fontScale: number): number {
  const PEEK = 0.35;
  const smallest = 104 * Math.min(Math.max(fontScale, 1), 1.6);
  const whole = Math.max(1, Math.floor(available / smallest - PEEK));
  return Math.floor(Math.min(available / (whole + PEEK), smallest * 1.2));
}

function EatFirstDish({ item, selection }: { item: Item; selection: Selection }) {
  const { state, press } = itemPress(item, useToday(), selection);
  return (
    <Pressable {...press} style={({ pressed }) => [styles.item, { opacity: pressed ? 0.7 : 1 }]}>
      <View>
        <Dish
          name={item.name}
          imageUrl={item.image_url}
          emoji={item.emoji}
          tone={state.tone}
          size={Size.dishLarge - Space.xs}
        />
        {selection.selecting ? (
          <TickMark ticked={selection.isSelected(item.id)} style={styles.tick} />
        ) : null}
      </View>
      <View style={styles.words}>
        <AppText variant="dayWord" color="onDoor" center numberOfLines={1} adjustsFontSizeToFit>
          {state.word}
        </AppText>
        <AppText variant="detailStrong" color="onDoor" center numberOfLines={2}>
          {item.name}
          {item.quantity > 1 ? ` ×${item.quantity}` : ''}
        </AppText>
        {item.expiry_source === 'manual' ? null : (
          <AppText variant="detail" color="onDoor" center>
            {EXPIRY_SOURCE_LABELS[item.expiry_source]}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: {
    paddingHorizontal: Space.l,
  },
  item: {
    alignItems: 'center',
    gap: Space.s,
  },
  words: {
    alignSelf: 'stretch',
  },
  tick: {
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
