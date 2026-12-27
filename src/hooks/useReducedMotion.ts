import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Returns true when the user has enabled Reduced Motion in OS or browser settings.
 * Safe across Android Expo Go, iOS Expo Go, and Expo Web.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        setReduced(mq.matches);
        const listener = (event: MediaQueryListEvent) => {
          if (active) setReduced(event.matches);
        };
        if (typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', listener);
          return () => {
            active = false;
            mq.removeEventListener('change', listener);
          };
        }
      }
      return () => {
        active = false;
      };
    }

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduced(Boolean(enabled));
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      if (active) setReduced(Boolean(enabled));
    });

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  return reduced;
}
