/** Minimal react-native-reanimated for Jest: the parts the app uses, with no animation. */
import type { ReactNode } from 'react';
import { FlatList, Image, ScrollView, Text, View } from 'react-native';

/** Layout animation builders (`FadeIn.duration(180).reduceMotion(...)`) chain to themselves. */
function builder(): unknown {
  const chain: Record<string, () => unknown> = {};
  for (const method of ['duration', 'delay', 'reduceMotion', 'springify', 'easing', 'damping']) {
    chain[method] = () => chain;
  }
  return chain;
}

const Animated = {
  View,
  Text,
  Image,
  ScrollView,
  FlatList,
  createAnimatedComponent: <T>(component: T) => component,
};

module.exports = {
  __esModule: true,
  default: Animated,
  ...Animated,
  LinearTransition: builder(),
  FadeIn: builder(),
  FadeOut: builder(),
  ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
  LayoutAnimationConfig: ({ children }: { children: ReactNode }) => children,
  useSharedValue: <T>(value: T) => ({ value }),
  useAnimatedStyle: (fn: () => object) => fn(),
  withTiming: <T>(value: T) => value,
  withSpring: <T>(value: T) => value,
  useReducedMotion: () => false,
};
