import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radius } from '@/constants/theme';
import { pickEmoji } from '@/features/products/emoji';
import { OFF_IMAGE_PREFIX } from '@/features/products/openfoodfacts';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type ItemAvatarProps = {
  name: string;
  imageUrl?: string | null;
  emoji?: string | null;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/** The product's photo on a white tile, or its food emoji when there is no photo. */
export function ItemAvatar({ name, imageUrl, emoji, size = 52, style }: ItemAvatarProps) {
  const theme = useTheme();
  // The photo that wouldn't load, so a different one (after changing product) still gets a try.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = !!imageUrl && imageUrl.startsWith(OFF_IMAGE_PREFIX) && imageUrl !== failedUrl;
  const glyph = pickEmoji(name, emoji);
  const box = { width: size, height: size, borderRadius: Radius.tag };

  return (
    <View
      style={[
        styles.box,
        box,
        { backgroundColor: showImage ? '#FFFFFF' : theme.backgroundSelected },
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {showImage ? (
        <Image
          source={{ uri: imageUrl }}
          style={{ width: size - 6, height: size - 6 }}
          contentFit="contain"
          cachePolicy="memory-disk"
          transition={150}
          onError={() => setFailedUrl(imageUrl)}
        />
      ) : (
        <ThemedText style={{ fontSize: size * 0.5, lineHeight: size * 0.66 }}>{glyph}</ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
