import { useEffect, useEffectEvent, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Input } from '@/components/field';
import { AppText } from '@/components/text';
import { TextButton } from '@/components/text-button';
import { TickMark } from '@/components/tick-mark';
import { Size, Space } from '@/constants/theme';

import { addTyped, toggleEntry } from './logic';

/** Ticks for the common answers, and a text box for anything else. */
export function PickMany({
  common,
  value,
  onChange,
  typeLabel,
  placeholder,
}: {
  common: readonly string[];
  value: readonly string[];
  /** Takes the newest list, so quick taps build on each other. */
  onChange: (update: (old: readonly string[]) => string[]) => void;
  /** What the text box adds, for its label: "Another allergy". */
  typeLabel: string;
  placeholder: string;
}) {
  const [typed, setTyped] = useState('');
  const oneColumn = useWindowDimensions().fontScale >= 1.35;
  const has = (entry: string) => value.some((v) => v.toLowerCase() === entry.toLowerCase());
  const own = value.filter((v) => !common.some((c) => c.toLowerCase() === v.toLowerCase()));

  const add = () => {
    if (!typed.trim()) return;
    onChange((old) => addTyped(old, typed, common));
    setTyped('');
  };
  // Also when the screen is left without pressing Add, so a typed allergy is never lost.
  const addBeforeLeaving = useEffectEvent(add);
  useEffect(() => () => addBeforeLeaving(), []);

  return (
    <View style={styles.group}>
      <View style={styles.ticks}>
        {[...common, ...own].map((entry) => (
          <Pressable
            key={entry}
            accessibilityRole="checkbox"
            accessibilityLabel={entry}
            accessibilityState={{ checked: has(entry) }}
            onPress={() => onChange((old) => toggleEntry(old, entry))}
            style={({ pressed }) => [
              styles.tick,
              oneColumn && styles.wide,
              { opacity: pressed ? 0.6 : 1 },
            ]}>
            <TickMark ticked={has(entry)} />
            <AppText style={styles.label}>{entry}</AppText>
          </Pressable>
        ))}
      </View>
      <View style={styles.typed}>
        <Input
          accessibilityLabel={typeLabel}
          placeholder={placeholder}
          value={typed}
          onChangeText={setTyped}
          onSubmitEditing={add}
          onBlur={add}
          returnKeyType="done"
          maxLength={100}
          autoCorrect={false}
          style={styles.input}
        />
        {typed.trim() ? <TextButton label="Add" onPress={add} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Space.m,
  },
  ticks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tick: {
    width: '50%',
    minHeight: Size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.m,
    paddingRight: Space.s,
  },
  wide: {
    width: '100%',
  },
  label: {
    flex: 1,
  },
  typed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s,
  },
  input: {
    flex: 1,
  },
});
