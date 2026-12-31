import { FadeIn, FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated';

import { Motion } from '@/constants/theme';

const moving = {
  // Waits for whatever left to fade first, so moving food never slides over it.
  layout: LinearTransition.duration(Motion.settle).delay(Motion.exit),
  entering: FadeIn.duration(Motion.enter),
  exiting: FadeOut.duration(Motion.exit),
};
const still = { layout: undefined, entering: undefined, exiting: undefined };

export type SettleMotion = typeof moving | typeof still;

/**
 * The app's one motion: food settles into place as things are used up or added.
 * Reduce Motion (Android: "Remove animations") turns it off by not passing it at all:
 * with ReduceMotion.System instead, a newly added row stayed invisible on Android.
 */
export function useSettleMotion(): SettleMotion {
  return useReducedMotion() ? still : moving;
}
