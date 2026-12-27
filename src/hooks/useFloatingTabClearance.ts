import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Layout, Spacing } from '@/constants/theme';

export interface FloatingTabClearanceOptions {
  /** Set true on Seeker tabbed screens that sit above the protruding center AI Scan FAB. */
  hasFabOverhang?: boolean;
  /** Set true if the floating tab bar is positioned absolutely over scroll content. */
  isAbsoluteBar?: boolean;
  /** Additional breathing room above the tab bar (defaults to Spacing.lg = 16). */
  extra?: number;
}

/**
 * Dynamically computes bottom scroll clearance for screens with a floating pill tab bar.
 * Replaces hardcoded `40px` / `104px` bottom padding values across Android, iOS, and Web.
 */
export function useFloatingTabClearance(options?: FloatingTabClearanceOptions): number {
  const insets = useSafeAreaInsets();
  const hasFabOverhang = options?.hasFabOverhang ?? false;
  const isAbsoluteBar = options?.isAbsoluteBar ?? false;
  const extra = options?.extra ?? Spacing.lg;

  const bottomMargin = insets.bottom > 0 ? insets.bottom + 4 : Platform.OS === 'web' ? 12 : 14;
  const fabOverhang = hasFabOverhang ? Layout.floatingTabFabOverhang : 0;

  if (isAbsoluteBar) {
    return Layout.floatingTabBarHeight + bottomMargin + fabOverhang + extra;
  }

  // In-flow floating pill bar: clear the center FAB protrusion + comfortable scroll breathing room
  return fabOverhang + extra + Spacing.lg;
}
