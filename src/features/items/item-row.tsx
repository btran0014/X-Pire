import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ItemAvatar } from '@/components/item-avatar';
import { ShelfTag } from '@/components/shelf-tag';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tagFace } from '@/lib/tag-face';

import { EXPIRY_SOURCE_LABELS, STORAGE_LABELS, type Item } from './types';

type ItemRowProps = {
  item: Item;
  /** Show where it is kept (on the All aisle, where it isn't obvious). */
  showStorage?: boolean;
};

/** One shelf label: the product, where its date came from, and the days-left tag. */
export function ItemRow({ item, showStorage }: ItemRowProps) {
  const theme = useTheme();
  const meta = [
    EXPIRY_SOURCE_LABELS[item.expiry_source],
    showStorage ? STORAGE_LABELS[item.storage] : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}${item.quantity > 1 ? `, ${item.quantity} of them` : ''}, ${tagFace(item.expires_on).spoken}. ${meta}`}
      accessibilityHint="Opens the item to edit it or mark it used"
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: theme.line,
        },
      ]}>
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
