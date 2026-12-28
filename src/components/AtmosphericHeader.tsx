import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing, Typography, WorkerTheme } from '@/constants/theme';

export type AtmosphericHeaderTone = 'navy' | 'indigo' | 'emerald' | 'carbon';

export interface AtmosphericHeaderProps {
  /** Primary headline text */
  title?: string;
  /** Supporting subtitle or location/status line */
  subtitle?: string;
  /** Optional eyebrow badge/pill rendered above the title */
  eyebrow?: React.ReactNode;
  /** Optional right-aligned action (e.g. Avatar, Notification bell, Status pill) */
  rightAction?: React.ReactNode;
  /** Optional bottom slot inside the dark header (e.g. KPI strip, quick status pills) */
  children?: React.ReactNode;
  /**
   * Optional floating bridge slot rendered straddling the bottom edge of the atmospheric header
   * (e.g. Seeker Home Search Bar or Profile 3-Tile Stats Strip).
   */
  overlapSlot?: React.ReactNode;
  /** Color atmosphere preset (default: 'navy') */
  tone?: AtmosphericHeaderTone;
  /** Apply top safe-area inset padding automatically (default: true) */
  includeTopInset?: boolean;
  /** Round the bottom corners of the header canvas (default: true -> BorderRadius.hero) */
  roundedBottom?: boolean;
  style?: StyleProp<ViewStyle>;
}

const TONE_PALETTE: Record<
  AtmosphericHeaderTone,
  { base: string; layer: string; orbPrimary: string; orbSecondary: string }
> = {
  navy: {
    base: Colors.heroNavy,
    layer: Colors.heroIndigo,
    orbPrimary: Colors.orbCobalt,
    orbSecondary: Colors.orbSky,
  },
  indigo: {
    base: Colors.heroNavy,
    layer: Colors.heroSlate,
    orbPrimary: Colors.orbIndigo,
    orbSecondary: Colors.orbCobalt,
  },
  emerald: {
    base: Colors.heroNavy,
    layer: Colors.heroIndigo,
    orbPrimary: Colors.orbEmerald,
    orbSecondary: Colors.orbSky,
  },
  carbon: {
    base: WorkerTheme.headerBg,
    layer: WorkerTheme.headerLayer,
    orbPrimary: Colors.orbEmerald,
    orbSecondary: 'rgba(56, 189, 248, 0.12)',
  },
};

/**
 * FixMo V3 deep atmospheric header using pure RN layered Views and soft radial-style glow orbs.
 * 100% Expo Go (Android/iOS) and Expo Web safe with zero native gradient or blur dependencies.
 */
export const AtmosphericHeader: React.FC<AtmosphericHeaderProps> = ({
  title,
  subtitle,
  eyebrow,
  rightAction,
  children,
  overlapSlot,
  tone = 'navy',
  includeTopInset = true,
  roundedBottom = true,
  style,
}) => {
  const insets = useSafeAreaInsets();
  const palette = TONE_PALETTE[tone];
  const topPadding = includeTopInset ? Math.max(insets.top, Spacing.md) + Spacing.sm : Spacing.lg;
  const bottomPadding = overlapSlot ? Spacing.xxxl + Spacing.xs : Spacing.xl;

  const hasHeaderText = Boolean(eyebrow || title || subtitle || rightAction);

  return (
    <View style={styles.outerWrap}>
      <View
        style={[
          styles.canvas,
          {
            backgroundColor: palette.base,
            paddingTop: topPadding,
            paddingBottom: bottomPadding,
          },
          roundedBottom &&
            (tone === 'carbon' ? styles.roundedBottomCarbon : styles.roundedBottom),
          style,
        ]}
      >
        {/* Atmospheric depth wash band */}
        <View
          pointerEvents="none"
          style={[styles.midBand, { backgroundColor: palette.layer }]}
        />

        {/* Soft ambient glow orbs */}
        <View
          pointerEvents="none"
          style={[styles.orbTopRight, { backgroundColor: palette.orbPrimary }]}
        />
        <View
          pointerEvents="none"
          style={[styles.orbBottomLeft, { backgroundColor: palette.orbSecondary }]}
        />

        {/* Foreground content */}
        <View style={styles.content}>
          {hasHeaderText ? (
            <View style={styles.topRow}>
              <View style={styles.titleBlock}>
                {eyebrow ? <View style={styles.eyebrowWrap}>{eyebrow}</View> : null}
                {title ? (
                  <Text style={styles.title} numberOfLines={2}>
                    {title}
                  </Text>
                ) : null}
                {subtitle ? (
                  <Text style={styles.subtitle} numberOfLines={2}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              {rightAction ? <View style={styles.rightSlot}>{rightAction}</View> : null}
            </View>
          ) : null}

          {children ? <View style={styles.childrenWrap}>{children}</View> : null}
        </View>
      </View>

      {overlapSlot ? <View style={styles.overlapContainer}>{overlapSlot}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    width: '100%',
  },
  canvas: {
    position: 'relative',
    overflow: 'hidden',
    paddingHorizontal: Spacing.lg,
  },
  roundedBottom: {
    borderBottomLeftRadius: BorderRadius.hero,
    borderBottomRightRadius: BorderRadius.hero,
    borderCurve: 'continuous',
  },
  roundedBottomCarbon: {
    borderBottomLeftRadius: BorderRadius.bento,
    borderBottomRightRadius: BorderRadius.bento,
    borderCurve: 'continuous',
  },
  midBand: {
    position: 'absolute',
    top: -40,
    left: -30,
    right: -30,
    height: '72%',
    opacity: 0.65,
    borderBottomLeftRadius: 120,
    borderBottomRightRadius: 120,
  },
  orbTopRight: {
    position: 'absolute',
    top: -64,
    right: -48,
    width: 210,
    height: 210,
    borderRadius: 105,
  },
  orbBottomLeft: {
    position: 'absolute',
    bottom: -76,
    left: -52,
    width: 170,
    height: 170,
    borderRadius: 85,
  },
  content: {
    zIndex: 1,
    gap: Spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xs,
  },
  eyebrowWrap: {
    alignSelf: 'flex-start',
    marginBottom: 2,
  },
  title: {
    fontSize: Typography.sizes.xxl,
    lineHeight: Typography.lineHeights.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: Typography.sizes.sm,
    lineHeight: Typography.lineHeights.sm,
    color: Colors.heroTextMuted,
  },
  rightSlot: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  childrenWrap: {
    width: '100%',
  },
  overlapContainer: {
    marginTop: -Spacing.xxl,
    paddingHorizontal: Spacing.lg,
    zIndex: 2,
  },
});
