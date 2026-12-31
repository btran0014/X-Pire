import { StyleSheet, View } from 'react-native';

import { SheetTop } from '@/components/screen';
import { Radius, Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Empty dishes and rows in the shape of the Kitchen screen while the food loads. */
export function KitchenSkeleton() {
  const theme = useTheme();
  const bar = (width: number, color = theme.well) => (
    <View style={[styles.bar, { width, backgroundColor: color }]} />
  );
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your food"
      style={[styles.flex, { backgroundColor: theme.sheet }]}>
      <View style={[styles.rail, { backgroundColor: theme.door }]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.dish, { backgroundColor: theme.well }]} />
        ))}
      </View>
      <SheetTop>
        <View style={[styles.segments, { backgroundColor: theme.well }]} />
        {[150, 110, 170, 130].map((width) => (
          <View key={width} style={styles.row}>
            <View style={[styles.smallDish, { backgroundColor: theme.well }]} />
            <View style={styles.text}>
              {bar(width)}
              {bar(width * 0.6)}
            </View>
          </View>
        ))}
      </SheetTop>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  rail: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Space.l,
    paddingBottom: Space.xxl,
    overflow: 'hidden',
  },
  dish: {
    width: Size.dishLarge,
    height: Size.dishLarge,
    borderRadius: Radius.round,
  },
  segments: {
    height: Size.touch + Space.s,
    borderRadius: Radius.sheet,
    marginBottom: Space.s,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.l,
    paddingVertical: Space.m,
  },
  smallDish: {
    width: Size.dishRow,
    height: Size.dishRow,
    borderRadius: Radius.round,
  },
  text: {
    gap: Space.s,
  },
  bar: {
    height: 14,
    borderRadius: Radius.round,
  },
});
