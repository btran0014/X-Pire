import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Size, type Theme } from '@/constants/theme';
import { pickEmoji } from '@/features/products/emoji';
import { OFF_IMAGE_PREFIX } from '@/features/products/openfoodfacts';
import { useTheme } from '@/hooks/use-theme';
import type { Tone } from '@/lib/freshness';

type DishProps = {
  name: string;
  imageUrl?: string | null;
  emoji?: string | null;
  /** Rim colour. Always show the matching words nearby: the rim is never the only sign. */
  tone?: Tone;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

const RIMS: Record<Tone, keyof Theme> = {
  expired: 'rimExpired',
  soon: 'rimSoon',
  fresh: 'rimFresh',
  none: 'rimNone',
};

/** A food in its enamel dish: the product photo, or its food emoji when there is no photo. */
export function Dish({
  name,
  imageUrl,
  emoji,
  tone = 'none',
  size = Size.dishRow,
  style,
}: DishProps) {
  const theme = useTheme();
  // The photo that wouldn't load, so a different one (after changing product) still gets a try.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = !!imageUrl && imageUrl.startsWith(OFF_IMAGE_PREFIX) && imageUrl !== failedUrl;
  // The largest square that fits inside the round dish.
  const photo = Math.floor(size * 0.6);

  return (
    <View
      style={[
        styles.dish,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: Math.round(size * 0.083),
          borderColor: theme[RIMS[tone]],
          backgroundColor: theme.dish,
        },
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {showImage ? (
        <Image
          source={{ uri: imageUrl }}
          style={{ width: photo, height: photo }}
          contentFit="contain"
          cachePolicy="memory-disk"
          transition={150}
          onError={() => setFailedUrl(imageUrl)}
        />
      ) : (
        <Text
          // The dish has a fixed size, so its picture does too. The name beside it scales.
          allowFontScaling={false}
          style={{ fontSize: size * 0.42, lineHeight: size * 0.56, color: theme.onDish }}>
          {pickEmoji(name, emoji)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dish: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
