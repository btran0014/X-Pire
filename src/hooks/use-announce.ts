import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Has VoiceOver read a message out when it appears or changes. Android does this by itself for
 * views with accessibilityLiveRegion, which iPhones ignore.
 */
export function useAnnounce(message: string | null) {
  useEffect(() => {
    if (Platform.OS === 'ios' && message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
