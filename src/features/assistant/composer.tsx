import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Input } from '@/components/field';
import { Icon } from '@/components/icon';
import { Radius, Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ASSISTANT_NAME, MAX_QUESTION_CHARS } from './types';

/** The text box and its send button. Typing is always possible; sending waits for `disabled`. */
export function Composer({
  disabled,
  onSend,
}: {
  disabled: boolean;
  onSend: (text: string) => void;
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState('');
  const text = draft.trim();
  const blocked = disabled || !text;

  const send = () => {
    if (blocked) return;
    onSend(text);
    setDraft('');
  };

  return (
    <View style={styles.row}>
      <Input
        accessibilityLabel={`Ask ${ASSISTANT_NAME}`}
        placeholder="Ask about your food"
        value={draft}
        onChangeText={setDraft}
        maxLength={MAX_QUESTION_CHARS}
        multiline
        rows={1}
        submitBehavior="submit"
        returnKeyType="send"
        onSubmitEditing={send}
        style={styles.input}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send"
        accessibilityState={{ disabled: blocked }}
        disabled={blocked}
        onPress={send}
        style={({ pressed }) => [
          styles.send,
          { backgroundColor: theme.action, opacity: blocked ? 0.45 : pressed ? 0.82 : 1 },
        ]}>
        <Icon name="arrow-up" size={26} color={theme.onAction} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Space.s,
  },
  input: {
    flex: 1,
    // Four lines, then the text scrolls inside the box.
    maxHeight: 128,
    borderRadius: Radius.sheet,
  },
  send: {
    width: Size.button,
    height: Size.button,
    borderRadius: Radius.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
