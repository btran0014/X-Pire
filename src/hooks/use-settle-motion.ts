import { FadeIn, LinearTransition, useReducedMotion } from 'react-native-reanimated';

import { Motion } from '@/constants/theme';

const moving = {
  layout: LinearTransition.duration(Motion.settle),
  entering: FadeIn.duration(Motion.enter),
};
const still = { layout: undefined, entering: undefined };

export type SettleMotion = typeof moving | typeof still;

/**
 * The app's one motion: food settles into place as things are used up or added.
 * Food that leaves is gone at once. Fading it out would leave its name under the neighbour that
 * slides into its place.
 * Reduce Motion (Android: "Remove animations") turns it off by not passing it at all:
 * with ReduceMotion.System instead, a newly added row stayed invisible on Android.
 */
export function useSettleMotion(): SettleMotion {
  return useReducedMotion() ? still : moving;
}
