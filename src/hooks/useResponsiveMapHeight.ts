import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ResponsiveMapVariant = 'booking' | 'tracking';

/**
 * Computes proportional hero map height based on current viewport height and top safe-area inset.
 * - `booking`: 30% of viewport clamped to [210, 310] + insets.top
 * - `tracking`: 38% of viewport clamped to [250, 380] + insets.top
 */
export function useResponsiveMapHeight(variant: ResponsiveMapVariant): number {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  if (variant === 'tracking') {
    const base = Math.round(Math.min(380, Math.max(250, height * 0.38)));
    return base + insets.top;
  }

  const base = Math.round(Math.min(310, Math.max(210, height * 0.3)));
  return base + insets.top;
}
