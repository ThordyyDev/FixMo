import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Shadows,
  Spacing,
  WorkerTheme,
} from '@/constants/theme';
import { MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { hapticSelection } from '@/utils/haptics';

export type MapSheetSnap = 'collapsed' | 'mid' | 'expanded';

export interface DraggableMapSheetProps {
  mapContent: React.ReactNode;
  topOverlay?: React.ReactNode;
  headerContent: React.ReactNode;
  children: React.ReactNode;
  footerContent?: React.ReactNode;
  initialSnap?: MapSheetSnap;
  variant?: 'seeker' | 'worker';
  onSnapChange?: (snap: MapSheetSnap) => void;
}

const SNAP_ORDER: MapSheetSnap[] = ['expanded', 'mid', 'collapsed'];
const FLING_VELOCITY_THRESHOLD = 0.45;
const FOOTER_CLEARANCE = 96;

/**
 * FixMo V3.5 — 3-Detent Draggable Map Bottom Sheet
 *
 * Non-modal, undimmed map sheet (Grab / MoveIt / Uber pattern) using pure RN
 * Animated + PanResponder with USE_NATIVE_DRIVER. Supports both touch-drag
 * velocity snapping and 1-tap toggle pills for Expo Web & accessibility.
 */
export const DraggableMapSheet: React.FC<DraggableMapSheetProps> = ({
  mapContent,
  topOverlay,
  headerContent,
  children,
  footerContent,
  initialSnap = 'mid',
  variant = 'seeker',
  onSnapChange,
}) => {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [grabHeight, setGrabHeight] = useState(94);

  const screenHeight = Math.max(windowHeight, 320);
  const expandedHeight = Math.round(screenHeight * 0.84);
  const midVisibleHeight = Math.min(
    expandedHeight - 60,
    Math.max(Math.round(screenHeight * 0.56), Math.min(370, screenHeight - 220))
  );
  const collapsedVisibleHeight = Math.min(
    grabHeight + insets.bottom + 8,
    expandedHeight - 40
  );

  const snapOffsets = useMemo<Record<MapSheetSnap, number>>(
    () => ({
      expanded: 0,
      mid: Math.max(0, expandedHeight - midVisibleHeight),
      collapsed: Math.max(0, expandedHeight - collapsedVisibleHeight),
    }),
    [collapsedVisibleHeight, expandedHeight, midVisibleHeight]
  );

  const [snap, setSnap] = useState<MapSheetSnap>(initialSnap);
  const [translateY] = useState(() => new Animated.Value(snapOffsets[initialSnap]));

  // Synced in effect and read only inside the resize effect below
  const snapRef = useRef<MapSheetSnap>(initialSnap);
  useEffect(() => {
    snapRef.current = snap;
  }, [snap]);

  // Keep translateY aligned on viewport resize / orientation changes
  useEffect(() => {
    translateY.setValue(snapOffsets[snapRef.current]);
  }, [snapOffsets, translateY]);

  const animateToSnap = useCallback(
    (target: MapSheetSnap, triggerHaptic = true) => {
      const targetY = snapOffsets[target];
      const changed = snap !== target;
      setSnap(target);

      if (changed) {
        if (triggerHaptic) {
          hapticSelection();
        }
        onSnapChange?.(target);
      }

      if (reducedMotion) {
        translateY.setValue(targetY);
        return;
      }

      Animated.spring(translateY, {
        toValue: targetY,
        useNativeDriver: USE_NATIVE_DRIVER,
        ...MotionSpring.sheet,
      }).start();
    },
    [onSnapChange, reducedMotion, snap, snapOffsets, translateY]
  );

  const panResponder = useMemo(() => {
    let dragStartY = snapOffsets[snap];

    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderGrant: () => {
        translateY.stopAnimation((stoppedValue) => {
          dragStartY = stoppedValue;
        });
      },
      onPanResponderMove: (_, gesture) => {
        const maxY = snapOffsets.collapsed;
        const rawY = dragStartY + gesture.dy;

        let clampedY = rawY;
        if (rawY < 0) {
          clampedY = rawY * 0.2;
        } else if (rawY > maxY) {
          clampedY = maxY + (rawY - maxY) * 0.2;
        }
        translateY.setValue(clampedY);
      },
      onPanResponderRelease: (_, gesture) => {
        const releaseY = dragStartY + gesture.dy;
        const currentIdx = SNAP_ORDER.indexOf(snap);

        let targetSnap: MapSheetSnap = snap;

        if (Math.abs(gesture.vy) > FLING_VELOCITY_THRESHOLD) {
          const nextIdx =
            gesture.vy > 0
              ? Math.min(SNAP_ORDER.length - 1, currentIdx + 1)
              : Math.max(0, currentIdx - 1);
          targetSnap = SNAP_ORDER[nextIdx];
        } else {
          let nearest: MapSheetSnap = 'mid';
          let minDist = Number.POSITIVE_INFINITY;
          for (const candidate of SNAP_ORDER) {
            const dist = Math.abs(releaseY - snapOffsets[candidate]);
            if (dist < minDist) {
              minDist = dist;
              nearest = candidate;
            }
          }
          targetSnap = nearest;
        }

        animateToSnap(targetSnap);
      },
      onPanResponderTerminate: () => {
        animateToSnap(snap, false);
      },
    });
  }, [animateToSnap, snap, snapOffsets, translateY]);

  const handleTogglePill = () => {
    if (snap === 'collapsed') {
      animateToSnap('mid');
    } else {
      animateToSnap('collapsed');
    }
  };

  const handleCycleDetent = () => {
    const next: MapSheetSnap =
      snap === 'collapsed' ? 'mid' : snap === 'mid' ? 'expanded' : 'collapsed';
    animateToSnap(next);
  };

  const isWorker = variant === 'worker';
  const isCollapsed = snap === 'collapsed';
  const extraScrollPadding =
    (snap === 'mid' ? snapOffsets.mid : 0) +
    (footerContent ? FOOTER_CLEARANCE + insets.bottom : insets.bottom + Spacing.xl);

  // Smoothly fade & slide footer dock away as user drags from mid -> collapsed
  const footerFadeStart = snapOffsets.mid;
  const footerFadeEnd = Math.max(footerFadeStart + 1, snapOffsets.collapsed - 20);
  const footerOpacity = translateY.interpolate({
    inputRange: [footerFadeStart, footerFadeEnd],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const footerTranslateY = translateY.interpolate({
    inputRange: [footerFadeStart, footerFadeEnd],
    outputRange: [0, 72],
    extrapolate: 'clamp',
  });

  // Fade scroll body out as sheet nears collapsed so zero card sliver is sliced off
  const bodyFadeStart = Math.max(0, snapOffsets.collapsed - 72);
  const bodyFadeEnd = Math.max(bodyFadeStart + 1, snapOffsets.collapsed - 4);
  const bodyOpacity = translateY.interpolate({
    inputRange: [bodyFadeStart, bodyFadeEnd],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.root}>
      {/* Full-bleed interactive map with zero dimming scrim */}
      <View style={StyleSheet.absoluteFill}>{mapContent}</View>

      {/* Floating top overlay chrome (back button, status pill, etc.) */}
      {topOverlay ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.topOverlay,
            {
              top: insets.top + Spacing.sm,
            },
          ]}
        >
          {topOverlay}
        </View>
      ) : null}

      {/* Floating circular map toggle anchored 12px above top-right of the sheet */}
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.mapToggleAnchor,
          {
            bottom: expandedHeight + 12,
            transform: [{ translateY }],
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isCollapsed ? 'Show job details' : 'Expand full map'}
          onPress={handleTogglePill}
          hitSlop={8}
          style={({ pressed }) => [
            styles.mapToggleBtn,
            isWorker ? styles.mapToggleBtnWorker : styles.mapToggleBtnSeeker,
            pressed && styles.mapToggleBtnPressed,
          ]}
        >
          <Ionicons
            name={isCollapsed ? 'contract-outline' : 'expand-outline'}
            size={19}
            color={isWorker ? WorkerTheme.dockActiveTint : Colors.textPrimary}
          />
        </Pressable>
      </Animated.View>

      {/* 3-Detent Draggable Bottom Sheet */}
      <Animated.View
        style={[
          styles.sheet,
          isWorker ? styles.sheetWorker : styles.sheetSeeker,
          {
            height: expandedHeight,
            transform: [{ translateY }],
          },
        ]}
      >
        {/* Dedicated PanResponder grab zone: Centered Handle + Header */}
        <View
          {...panResponder.panHandlers}
          style={styles.grabZone}
          onLayout={(e) => {
            const nextHeight = Math.round(e.nativeEvent.layout.height);
            if (nextHeight > 40 && Math.abs(nextHeight - grabHeight) > 1) {
              setGrabHeight(nextHeight);
            }
          }}
        >
          <View style={styles.handleBarRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isCollapsed
                  ? 'Job details sheet collapsed. Tap to expand.'
                  : snap === 'mid'
                  ? 'Job details sheet half expanded. Tap to expand fully.'
                  : 'Job details sheet fully expanded. Tap to show full map.'
              }
              onPress={handleCycleDetent}
              hitSlop={14}
              style={styles.handleTouchTarget}
            >
              <View
                style={[
                  styles.handleBar,
                  isWorker ? styles.handleBarWorker : styles.handleBarSeeker,
                ]}
              />
            </Pressable>
          </View>

          <Pressable
            disabled={!isCollapsed}
            accessibilityRole={isCollapsed ? 'button' : undefined}
            accessibilityLabel={isCollapsed ? 'Tap to expand sheet' : undefined}
            onPress={() => {
              if (isCollapsed) {
                animateToSnap('mid');
              }
            }}
            style={({ pressed }) => [
              styles.headerSlot,
              isCollapsed && pressed && { opacity: 0.84 },
            ]}
          >
            {headerContent}
          </Pressable>
        </View>

        <Animated.View
          pointerEvents={isCollapsed ? 'none' : 'auto'}
          style={[styles.bodyFadeWrap, { opacity: bodyOpacity }]}
        >
          <View
            style={[
              styles.headerDivider,
              isWorker ? styles.headerDividerWorker : styles.headerDividerSeeker,
            ]}
          />

          {/* Independent inner ScrollView — zero gesture conflict with grab zone */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: extraScrollPadding },
            ]}
            scrollEnabled={!isCollapsed}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </Animated.View>
      </Animated.View>

      {/* Sticky Footer Action Dock (smoothly slides/fades away as sheet drags toward collapsed) */}
      {footerContent ? (
        <Animated.View
          pointerEvents={isCollapsed ? 'none' : 'auto'}
          style={[
            styles.footerDock,
            isWorker ? styles.footerDockWorker : styles.footerDockSeeker,
            {
              paddingBottom: Math.max(insets.bottom, Spacing.md),
              opacity: footerOpacity,
              transform: [{ translateY: footerTranslateY }],
            },
          ]}
        >
          {footerContent}
        </Animated.View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceMuted,
  },
  topOverlay: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    zIndex: 10,
  },
  mapToggleAnchor: {
    position: 'absolute',
    right: Spacing.lg,
    zIndex: 25,
  },
  mapToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  bodyFadeWrap: {
    flex: 1,
  },
  mapToggleBtnSeeker: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
  },
  mapToggleBtnWorker: {
    backgroundColor: WorkerTheme.dockBg,
    borderColor: WorkerTheme.dockBorder,
  },
  mapToggleBtnPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.95 }],
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderCurve: 'continuous',
    zIndex: 20,
    ...Shadows.sheet,
  },
  sheetSeeker: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopColor: Colors.bentoBorder,
  },
  sheetWorker: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopColor: WorkerTheme.border,
  },
  grabZone: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  handleBarRow: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 28,
    marginBottom: Spacing.xs,
  },
  handleTouchTarget: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: {
    width: 40,
    height: 4.5,
    borderRadius: 999,
  },
  handleBarSeeker: {
    backgroundColor: Colors.borderStrong,
  },
  handleBarWorker: {
    backgroundColor: WorkerTheme.accentBright,
    opacity: 0.65,
  },
  headerSlot: {
    width: '100%',
  },
  headerDivider: {
    height: 1,
    width: '100%',
  },
  headerDividerSeeker: {
    backgroundColor: Colors.divider,
  },
  headerDividerWorker: {
    backgroundColor: WorkerTheme.border,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  footerDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm + 2,
    zIndex: 30,
    ...Shadows.elevated,
  },
  footerDockSeeker: {
    borderTopColor: Colors.bentoBorder,
  },
  footerDockWorker: {
    borderTopColor: WorkerTheme.border,
  },
});
