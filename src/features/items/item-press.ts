import { router } from 'expo-router';
import type { PressableProps } from 'react-native';

import { freshness, type Freshness } from '@/lib/freshness';
import type { IsoDate } from '@/lib/dates';

import { EXPIRY_SOURCE_LABELS, STORAGE_LABELS, type Item } from './types';

/** Select mode, shared by every place an item can be tapped. */
export type Selection = {
  selecting: boolean;
  isSelected: (id: string) => boolean;
  toggle: (id: string) => void;
  /** A long press starts select mode with this item ticked. */
  start: (id: string) => void;
};

/**
 * How an item behaves when tapped, whether it is a dish on the door or a row in the list:
 * opens it, or ticks it in select mode, and says all of that to screen readers.
 */
export function itemPress(
  item: Item,
  today: IsoDate,
  selection: Selection,
): { state: Freshness; press: PressableProps } {
  const state = freshness(item.expires_on, today);
  const quantity = item.quantity > 1 ? `, ${item.quantity} of them` : '';
  const kept = `${STORAGE_LABELS[item.storage]}, ${EXPIRY_SOURCE_LABELS[item.expiry_source]}`;
  const label = `${item.name}${quantity}, ${state.spoken}. ${kept}`;

  if (selection.selecting) {
    return {
      state,
      press: {
        accessibilityRole: 'checkbox',
        accessibilityState: { checked: selection.isSelected(item.id) },
        accessibilityLabel: label,
        onPress: () => selection.toggle(item.id),
      },
    };
  }
  return {
    state,
    press: {
      accessibilityRole: 'button',
      accessibilityLabel: label,
      accessibilityHint: 'Opens the item. Long press to select several items.',
      accessibilityActions: [{ name: 'longpress', label: 'Select items' }],
      onAccessibilityAction: (event) => {
        if (event.nativeEvent.actionName === 'longpress') selection.start(item.id);
      },
      onPress: () => router.push({ pathname: '/item/[id]', params: { id: item.id } }),
      onLongPress: () => selection.start(item.id),
    },
  };
}
