import { Linking, Pressable, StyleSheet } from 'react-native';

import { Size } from '@/constants/theme';

import { AppText } from './text';

/** Attribution Open Food Facts asks for wherever its data or photos are shown. */
export function OffCredit({
  label = 'Product data and photos: Open Food Facts (ODbL / CC BY-SA)',
}) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL('https://world.openfoodfacts.org')}
      style={styles.link}>
      <AppText variant="detail" color="textSecondary" style={styles.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    minHeight: Size.touch,
    justifyContent: 'center',
  },
  text: {
    textDecorationLine: 'underline',
  },
});
