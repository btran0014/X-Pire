import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
} from 'react-native';

import { Radius, Size, Space, Type } from '@/constants/theme';
import { useAnnounce } from '@/hooks/use-announce';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { AppText } from './text';

/** A form field: label, control, then a hint or an error under it. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label?: string;
  hint?: string | null;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      {label ? <AppText variant="detailStrong">{label}</AppText> : null}
      {children}
      {error ? <FieldError>{error}</FieldError> : null}
      {hint ? (
        <AppText variant="detail" color="textSecondary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

export function FieldError({ children }: { children: string }) {
  useAnnounce(children);
  return (
    <AppText variant="detailStrong" color="danger" accessibilityLiveRegion="polite">
      {children}
    </AppText>
  );
}

/** Label on the left, a small control on the right (dates, quantity, switches). */
export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <AppText variant="bodyStrong" style={styles.rowLabel}>
        {label}
      </AppText>
      {children}
    </View>
  );
}

/** The app's text box. Give it an accessibilityLabel that matches its visible label. */
export function Input({
  style,
  invalid,
  ...rest
}: Omit<TextInputProps, 'style'> & {
  style?: StyleProp<TextStyle>;
  invalid?: boolean;
}) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      selectionColor={theme.rimFresh}
      style={[
        Type.body,
        styles.input,
        {
          backgroundColor: theme.well,
          borderColor: invalid ? theme.danger : theme.outline,
          color: theme.text,
        },
        style,
      ]}
      {...rest}
    />
  );
}

/** A value you tap to change (dates and times on Android). */
export function ValueButton({
  icon,
  text,
  accessibilityLabel,
  onPress,
}: {
  icon?: IconName;
  text: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.value,
        { backgroundColor: theme.well, opacity: pressed ? 0.7 : 1 },
      ]}>
      {icon ? <Icon name={icon} size={20} color={theme.text} /> : null}
      <AppText variant="bodyStrong" style={styles.shrink}>
        {text}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Space.s,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Space.l,
    rowGap: Space.xs,
    minHeight: Size.touch,
  },
  rowLabel: {
    flexShrink: 1,
  },
  input: {
    minHeight: Size.button,
    borderRadius: Radius.control,
    borderWidth: 1.5,
    paddingHorizontal: Space.l,
    paddingVertical: Space.m,
  },
  value: {
    minHeight: Size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s,
    paddingHorizontal: Space.l,
    borderRadius: Radius.round,
  },
  shrink: {
    flexShrink: 1,
  },
});
