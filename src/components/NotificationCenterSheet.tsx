import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  FlatList,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Shadows, Spacing, Typography, WorkerTheme } from '@/constants/theme';
import { MotionDuration, MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { hapticSelection } from '@/utils/haptics';
import { AppNotification } from '@/types';

export interface NotificationCenterSheetProps {
  visible: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onPressNotification: (notification: AppNotification) => void;
  onMarkAllRead: () => void;
  accentScheme?: 'seeker' | 'worker';
}

const formatRelativeTime = (iso: string): string => {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    return `${days}d`;
  } catch {
    return '';
  }
};

const getNotifMeta = (
  item: AppNotification,
  isWorker = false
): { name: keyof typeof Ionicons.glyphMap; bg: string; fg: string } => {
  const titleLower = (item.title || '').toLowerCase();
  const accentBg = isWorker ? WorkerTheme.accentLight : Colors.accentLight;
  const accentFg = isWorker ? WorkerTheme.accent : Colors.accent;

  if (item.type === 'review_received' || titleLower.includes('review')) {
    return { name: 'star', bg: Colors.warningLight, fg: Colors.warning };
  }
  if (item.type === 'verification_update' || titleLower.includes('verif')) {
    return { name: 'shield-checkmark', bg: Colors.successLight, fg: Colors.success };
  }
  if (titleLower.includes('completed') || titleLower.includes('rate')) {
    return { name: 'checkmark-circle', bg: Colors.successLight, fg: Colors.success };
  }
  if (titleLower.includes('started') || titleLower.includes('in service')) {
    return { name: 'construct', bg: accentBg, fg: accentFg };
  }
  if (titleLower.includes('arrived') || titleLower.includes('on the way')) {
    return { name: 'navigate', bg: Colors.skyLight, fg: Colors.sky };
  }
  if (titleLower.includes('accepted')) {
    return { name: 'thumbs-up', bg: Colors.successLight, fg: Colors.success };
  }
  if (titleLower.includes('declined') || titleLower.includes('cancel')) {
    return { name: 'close-circle', bg: Colors.errorLight, fg: Colors.error };
  }
  if (item.type === 'request_created') {
    return { name: 'briefcase', bg: accentBg, fg: accentFg };
  }
  return { name: 'notifications', bg: accentBg, fg: accentFg };
};

export const NotificationCenterSheet: React.FC<NotificationCenterSheetProps> = ({
  visible,
  onClose,
  notifications,
  onPressNotification,
  onMarkAllRead,
  accentScheme = 'seeker',
}) => {
  const isWorker = accentScheme === 'worker';
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [prevVisible, setPrevVisible] = useState(visible);
  const [translateY] = useState(() => new Animated.Value(420));
  const [backdropOpacity] = useState(() => new Animated.Value(0));
  const [closingLock] = useState(() => new Set<number>());

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setFilter('all');
    }
  }

  useEffect(() => {
    if (!visible) {
      closingLock.clear();
      return;
    }
    closingLock.clear();

    if (reducedMotion) {
      translateY.setValue(0);
      backdropOpacity.setValue(0);
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 100,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
      return;
    }

    translateY.setValue(420);
    backdropOpacity.setValue(0);

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: USE_NATIVE_DRIVER,
        ...MotionSpring.sheet,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: MotionDuration.normal,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [visible, reducedMotion, translateY, backdropOpacity, closingLock]);

  const handleAnimatedClose = useCallback(() => {
    if (closingLock.size > 0) return;
    closingLock.add(1);
    if (reducedMotion) {
      onClose();
      return;
    }
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 440,
        duration: MotionDuration.fast,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: MotionDuration.fast,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start(() => {
      onClose();
    });
  }, [closingLock, reducedMotion, translateY, backdropOpacity, onClose]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          gesture.dy > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_evt, gesture) => {
          if (gesture.dy > 0) {
            translateY.setValue(gesture.dy);
          }
        },
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dy > 96 || gesture.vy > 0.65) {
            handleAnimatedClose();
            return;
          }
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: USE_NATIVE_DRIVER,
            ...MotionSpring.sheet,
          }).start();
        },
      }),
    [translateY, handleAnimatedClose]
  );

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const visibleItems =
    filter === 'unread' ? notifications.filter((n) => !n.read_at) : notifications;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleAnimatedClose}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close notifications"
            style={StyleSheet.absoluteFill}
            onPress={handleAnimatedClose}
          />
        </Animated.View>

        <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
          {/* 48dp Swipeable & Tappable Drag Handle Zone */}
          <View {...panResponder.panHandlers} style={styles.handleWrap}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss notifications"
              onPress={handleAnimatedClose}
              style={({ pressed }) => [
                styles.handleTapArea,
                pressed && { opacity: 0.6 },
              ]}
            >
              <View style={styles.dragHandle} />
            </Pressable>
          </View>

          {/* Clean Compact Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <Text style={styles.title}>Notifications</Text>
              {unreadCount > 0 ? (
                <View
                  style={[
                    styles.unreadCountPill,
                    isWorker && styles.unreadCountPillWorker,
                  ]}
                >
                  <Text
                    style={[
                      styles.unreadCountPillText,
                      isWorker && styles.unreadCountPillTextWorker,
                    ]}
                  >
                    {unreadCount}
                  </Text>
                </View>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close notifications"
              onPress={handleAnimatedClose}
              style={styles.closeBtn}
              hitSlop={8}
            >
              <Ionicons name="close" size={18} color={Colors.textSecondary} />
            </Pressable>
          </View>

          {/* Filter Pills + Mark All Read */}
          <View style={styles.controlsRow}>
            <View style={styles.filterRow}>
              <Pressable
                onPress={() => {
                  hapticSelection();
                  setFilter('all');
                }}
                style={[styles.filterPill, filter === 'all' && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
                  All
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  hapticSelection();
                  setFilter('unread');
                }}
                style={[styles.filterPill, filter === 'unread' && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, filter === 'unread' && styles.filterTextActive]}>
                  Unread{unreadCount > 0 ? ` (${unreadCount})` : ''}
                </Text>
              </Pressable>
            </View>

            {unreadCount > 0 ? (
              <Pressable
                onPress={() => {
                  hapticSelection();
                  onMarkAllRead();
                }}
                hitSlop={8}
              >
                <Text
                  style={[styles.markAllText, isWorker && styles.markAllTextWorker]}
                >
                  Mark all read
                </Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.headerDivider} />

          {/* Clean Flat Hairline-Separated Notification Feed */}
          {visibleItems.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { paddingBottom: Math.max(insets.bottom + Spacing.xxxl, Spacing.huge) },
              ]}
            >
              <View style={styles.emptyIconCircle}>
                <Ionicons name="checkmark-done" size={26} color={Colors.success} />
              </View>
              <Text style={styles.emptyTitle}>All Caught Up</Text>
              <Text style={styles.emptyDesc}>
                Job status updates, reviews, and Barangay Tinago alerts will appear here.
              </Text>
            </View>
          ) : (
            <FlatList
              data={visibleItems}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              ItemSeparatorComponent={() => <View style={styles.rowDivider} />}
              contentContainerStyle={{
                paddingBottom: Math.max(insets.bottom + Spacing.lg, Spacing.xxl),
              }}
              renderItem={({ item }) => {
                const isUnread = !item.read_at;
                const icon = getNotifMeta(item, isWorker);

                return (
                  <Pressable
                    onPress={() => onPressNotification(item)}
                    style={({ pressed }) => [
                      styles.row,
                      isUnread && (isWorker ? styles.rowUnreadWorker : styles.rowUnread),
                      pressed && styles.rowPressed,
                    ]}
                  >
                    <View style={[styles.iconBox, { backgroundColor: icon.bg }]}>
                      <Ionicons name={icon.name} size={18} color={icon.fg} />
                    </View>

                    <View style={styles.rowContent}>
                      <View style={styles.rowTopLine}>
                        <Text
                          style={[styles.rowTitle, isUnread && styles.rowTitleUnread]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.rowTime}>{formatRelativeTime(item.created_at)}</Text>
                      </View>
                      <Text style={styles.rowBody} numberOfLines={2}>
                        {item.body}
                      </Text>
                    </View>

                    {isUnread ? (
                      <View
                        style={[styles.unreadDot, isWorker && styles.unreadDotWorker]}
                      />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: Colors.scrim,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    borderCurve: 'continuous',
    maxHeight: '84%',
    minHeight: '45%',
    ...Shadows.sheet,
  },
  handleWrap: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleTapArea: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  unreadCountPill: {
    backgroundColor: Colors.accentLight,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  unreadCountPillWorker: {
    backgroundColor: WorkerTheme.accentLight,
  },
  unreadCountPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
    fontVariant: ['tabular-nums'],
  },
  unreadCountPillTextWorker: {
    color: WorkerTheme.accent,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  filterPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceSecondary,
  },
  filterPillActive: {
    backgroundColor: Colors.heroDark,
  },
  filterText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  filterTextActive: {
    color: Colors.textInverse,
  },
  markAllText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  markAllTextWorker: {
    color: WorkerTheme.accent,
  },
  headerDivider: {
    height: 1,
    backgroundColor: Colors.divider,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
  },
  rowUnread: {
    backgroundColor: '#F4F8FF',
  },
  rowUnreadWorker: {
    backgroundColor: WorkerTheme.accentLight,
  },
  rowPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  rowDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginLeft: Spacing.xl + 40 + Spacing.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  rowContent: {
    flex: 1,
  },
  rowTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  rowTitle: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  rowTitleUnread: {
    fontWeight: Typography.weights.bold,
  },
  rowTime: {
    fontSize: 11,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
    fontVariant: ['tabular-nums'],
  },
  rowBody: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.accent,
    marginTop: 6,
  },
  unreadDotWorker: {
    backgroundColor: WorkerTheme.accent,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.xs,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.successLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  emptyTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  emptyDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 260,
  },
});
