import { Dish } from '@/components/dish';
import { Row } from '@/components/row';
import { AppText } from '@/components/text';
import { TickMark } from '@/components/tick-mark';
import type { ThemeColor } from '@/constants/theme';
import { useToday } from '@/hooks/use-today';
import type { Tone } from '@/lib/freshness';

import { itemPress, type Selection } from './item-press';
import { EXPIRY_SOURCE_LABELS, STORAGE_LABELS, type Item } from './types';

const WORD_COLORS: Record<Tone, ThemeColor> = {
  expired: 'wordExpired',
  soon: 'wordSoon',
  fresh: 'wordFresh',
  none: 'textSecondary',
};

/** The day word in its state colour, for use on the sheet. */
export function DayWord({ tone, children }: { tone: Tone; children: string }) {
  return (
    <AppText variant="bodyStrong" color={WORD_COLORS[tone]}>
      {children}
    </AppText>
  );
}

/** One food in the list: its dish, name, where it is and where its date came from, days left. */
export function ItemRow({
  item,
  showStorage,
  selection,
}: {
  item: Item;
  /** Show where it is kept (when the list isn't already filtered to one place). */
  showStorage?: boolean;
  selection: Selection;
}) {
  const { state, press } = itemPress(item, useToday(), selection);
  const source = EXPIRY_SOURCE_LABELS[item.expiry_source];
  return (
    <Row
      {...press}
      title={item.name}
      titleNote={item.quantity > 1 ? `×${item.quantity}` : null}
      detail={showStorage ? `${STORAGE_LABELS[item.storage]} · ${source}` : source}
      leading={
        <>
          {selection.selecting ? <TickMark ticked={selection.isSelected(item.id)} /> : null}
          <Dish name={item.name} imageUrl={item.image_url} emoji={item.emoji} tone={state.tone} />
        </>
      }
      trailing={<DayWord tone={state.tone}>{state.word}</DayWord>}
    />
  );
}
