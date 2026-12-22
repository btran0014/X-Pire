import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ItemAvatar } from '@/components/item-avatar';
import { ShelfTag } from '@/components/shelf-tag';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { tagFace } from '@/lib/tag-face';

import { EXPIRY_SOURCE_LABELS, STORAGE_LABELS, type Item } from './types';

type ItemRowProps = {
  item: Item;
  /** Show where it is kept (on the All aisle, where it isn't obvious). */
  showStorage?: boolean;
  /** Select mode: a tap ticks the row instead of opening it. */
  selecting?: boolean;
  selected?: boolean;
  onToggle?: (id: string) => void;
  /** A long press starts select mode with this row ticked. */
  onStartSelecting?: (id: string) => void;
};

/** One shelf label: the product, where its date came from, and the days-left tag. */
export function ItemRow({
  item,
  showStorage,
  selecting,
  selected,
  onToggle,
  onStartSelecting,
}: ItemRowProps) {
  const theme = useTheme();
  const today = useToday();
  const meta = [
    EXPIRY_SOURCE_LABELS[item.expiry_source],
    showStorage ? STORAGE_LABELS[item.storage] : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const label = `${item.name}${item.quantity > 1 ? `, ${item.quantity} of them` : ''}, ${tagFace(item.expires_on, today).spoken}. ${meta}`;

  return (
    <Pressable
      onPress={() =>
        selecting
          ? onToggle?.(item.id)
          : router.push({ pathname: '/item/[id]', params: { id: item.id } })
      }
      onLongPress={selecting || !onStartSelecting ? undefined : () => onStartSelecting(item.id)}
      accessibilityRole={selecting ? 'checkbox' : 'button'}
      accessibilityState={selecting ? { checked: !!selected } : undefined}
      accessibilityLabel={label}
      accessibilityHint={
        selecting ? undefined : 'Opens the item. Long press to select several items.'
      }
      accessibilityActions={
        !selecting && onStartSelecting ? [{ name: 'longpress', label: 'Select items' }] : undefined
      }
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onStartSelecting?.(item.id);
      }}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: selected
            ? theme.tintSoft
            : pressed
              ? theme.backgroundSelected
              : theme.backgroundElement,
          borderColor: selected ? theme.tint : theme.line,
        },
        selected && styles.selectedRow,
      ]}>
      {selecting ? (
        <View style={styles.check} accessibilityElementsHidden importantForAccessibility="no">
          <Icon
            name={selected ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
            size={26}
            color={selected ? theme.tint : theme.textSecondary}
          />
        </View>
      ) : null}
      <ItemAvatar
        name={item.name}
        imageUrl={item.image_url}
        emoji={item.emoji}
        size={64}
        style={styles.photo}
      />
      <View style={styles.info}>
        <ThemedText type="default" style={styles.name} numberOfLines={2}>
          {item.name}
          {item.quantity > 1 ? (
            <ThemedText
              type="default"
              themeColor="textSecondary">{`  ×${item.quantity}`}</ThemedText>
          ) : null}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {meta}
        </ThemedText>
      </View>
      <ShelfTag expiresOn={item.expires_on} notchColor={theme.backgroundElement} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  check: {
    justifyContent: 'center',
    paddingLeft: Spacing.three,
    paddingRight: Spacing.one,
  },
  selectedRow: {
    borderWidth: 1.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 72,
    borderRadius: Radius.label,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  photo: {
    height: 'auto',
    alignSelf: 'stretch',
    borderRadius: 0,
  },
  info: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
    paddingVertical: Spacing.two + 4,
    paddingHorizontal: Spacing.three,
  },
  name: {
    fontWeight: '700',
  },
});
