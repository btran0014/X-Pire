import { format, parseISO } from 'date-fns';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { Dish } from '@/components/dish';
import { Icon } from '@/components/icon';
import { OffCredit } from '@/components/off-credit';
import { AppText } from '@/components/text';
import { Radius, Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { expiryStatus, type IsoDate } from '@/lib/dates';
import { freshness } from '@/lib/freshness';

import { DayWord } from './day-word';
import { EXPIRY_SOURCE_LABELS, STORAGE_LABELS, type Item } from './types';

/** The "i" on every food. Must sit beside the food's own pressable, never inside it. */
export function InfoButton({
  name,
  onPress,
  onDish,
  style,
}: {
  name: string;
  onPress: () => void;
  /** Drawn as a badge on the corner of a dish instead of at the end of a row. */
  onDish?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`More about ${name}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.target,
        onDish && styles.corner,
        { opacity: pressed ? 0.55 : 1 },
        style,
      ]}>
      {onDish ? (
        <View style={[styles.badge, { backgroundColor: theme.sheet }]}>
          <Icon name="information-outline" size={26} color={theme.text} />
        </View>
      ) : (
        <Icon name="information-outline" size={24} color={theme.textSecondary} />
      )}
    </Pressable>
  );
}

const longDate = (date: IsoDate) => format(parseISO(date), 'EEE, MMM d, yyyy');

/** Everything about one food that the Kitchen screen leaves out. Open while `item` is set. */
export function ItemInfo({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const today = useToday();
  // Keeps showing the last food while the sheet fades away.
  const [shown, setShown] = useState(item);
  if (item && item !== shown) setShown(item);
  if (!shown) return null;

  const state = freshness(shown.expires_on, today);
  const facts: [string, string | null][] = [
    ['Use by', longDate(shown.expires_on)],
    ['Date from', EXPIRY_SOURCE_LABELS[shown.expiry_source]],
    ['Stored in', STORAGE_LABELS[shown.storage]],
    ['Quantity', String(shown.quantity)],
    ['Bought on', longDate(shown.purchased_on)],
    ['Brand', shown.brand],
    ['Barcode', shown.barcode],
  ];

  return (
    <BottomSheet
      open={!!item}
      onClose={onClose}
      header={
        <View style={styles.header}>
          <Dish
            name={shown.name}
            imageUrl={shown.image_url}
            emoji={shown.emoji}
            tone={state.tone}
            size={64}
          />
          <View style={styles.headerText}>
            <AppText variant="heading" accessibilityRole="header">
              {shown.name}
            </AppText>
            <DayWord tone={state.tone}>{state.word}</DayWord>
          </View>
        </View>
      }>
      {expiryStatus(shown.expires_on, today) === 'expired' ? (
        <AppText>This leaves your kitchen tomorrow, marked as thrown out.</AppText>
      ) : null}
      <View>
        {facts.map(([label, value]) =>
          value ? (
            <View key={label} accessible style={styles.fact}>
              <AppText color="textSecondary">{label}</AppText>
              <AppText variant="bodyStrong" style={styles.value}>
                {value}
              </AppText>
            </View>
          ) : null,
        )}
      </View>
      {shown.image_url ? <OffCredit label="Photo: Open Food Facts (CC BY-SA)" /> : null}
      <Button
        label="Edit item"
        icon="pencil-outline"
        onPress={() => {
          onClose();
          router.push({ pathname: '/item/[id]', params: { id: shown.id } });
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  target: {
    width: Size.touch,
    height: Size.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: Radius.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.l,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  fact: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: Space.l,
    paddingVertical: Space.s,
  },
  value: {
    flexShrink: 1,
  },
});
