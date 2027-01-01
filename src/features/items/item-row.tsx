import { Dish } from '@/components/dish';
import { Row } from '@/components/row';
import { TickMark } from '@/components/tick-mark';
import { useToday } from '@/hooks/use-today';

import { DayWord } from './day-word';
import { InfoButton } from './item-info';
import { itemPress, type Selection } from './item-press';
import type { Item } from './types';

type ItemRowProps = { item: Item; selection: Selection; onInfo: (id: string) => void };

/** One food in the list: its dish, its name and the days left. The rest is behind the "i". */
export function ItemRow({ item, selection, onInfo }: ItemRowProps) {
  const { state, press } = itemPress(item, useToday(), selection);
  return (
    <Row
      {...press}
      title={item.name}
      leading={
        <>
          {selection.selecting ? <TickMark ticked={selection.isSelected(item.id)} /> : null}
          <Dish name={item.name} imageUrl={item.image_url} emoji={item.emoji} tone={state.tone} />
        </>
      }
      trailing={<DayWord tone={state.tone}>{state.word}</DayWord>}
      aside={
        selection.selecting ? null : <InfoButton name={item.name} onPress={() => onInfo(item.id)} />
      }
    />
  );
}
