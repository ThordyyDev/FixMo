import React, { useEffect, useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BorderRadius,
  Colors,
  Layout,
  Shadows,
  Spacing,
  Typography,
  WorkerTheme,
} from '@/constants/theme';
import { MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { ChatNotificationBanner } from '@/components';
import { useChatNotifications, useReducedMotion } from '@/hooks';
import { hapticSelection } from '@/utils/haptics';

const HIDDEN_TAB_BAR_ROUTES = new Set(['request-details', 'documents', 'chat', 'edit-profile']);
const VISIBLE_TABS = new Set(['index', 'requests', 'messages', 'profile']);

const TAB_META: Record<
  string,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    iconFocused: keyof typeof Ionicons.glyphMap;
  }
> = {
  index: { label: 'Dashboard', icon: 'grid-outline', iconFocused: 'grid' },
  requests: { label: 'Job Orders', icon: 'briefcase-outline', iconFocused: 'briefcase' },
  messages: {
    label: 'Messages',
    icon: 'chatbubble-ellipses-outline',
    iconFocused: 'chatbubble-ellipses',
  },
  profile: { label: 'Profile', icon: 'person-outline', iconFocused: 'person' },
};

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

interface AnimatedWorkerTabItemProps {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconFocused: keyof typeof Ionicons.glyphMap;
  isFocused: boolean;
  badgeCount?: number;
  reducedMotion: boolean;
  onPress: () => void;
}

function AnimatedWorkerTabItem({
  label,
  icon,
  iconFocused,
  isFocused,
  badgeCount = 0,
  reducedMotion,
  onPress,
}: AnimatedWorkerTabItemProps) {
  const [pressScale] = useState(() => new Animated.Value(1));
  const [activeAnim] = useState(() => new Animated.Value(isFocused ? 1 : 0));

  useEffect(() => {
    if (reducedMotion) {
      activeAnim.setValue(isFocused ? 1 : 0);
      return;
    }
    const anim = Animated.spring(activeAnim, {
      toValue: isFocused ? 1 : 0,
      useNativeDriver: USE_NATIVE_DRIVER,
      ...MotionSpring.tabIndicator,
    });
    anim.start();
    return () => {
      anim.stop();
    };
  }, [activeAnim, isFocused, reducedMotion]);

  const handlePressIn = () => {
    if (reducedMotion) return;
    Animated.spring(pressScale, {
      toValue: 0.94,
      useNativeDriver: USE_NATIVE_DRIVER,
      ...MotionSpring.press,
    }).start();
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    Animated.spring(pressScale, {
      toValue: 1,
      useNativeDriver: USE_NATIVE_DRIVER,
      ...MotionSpring.press,
    }).start();
  };

  const pillScale = activeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.84, 1],
  });

  return (
    <Animated.View
      style={[
        styles.tabItemWrap,
        !reducedMotion && { transform: [{ scale: pressScale }] },
      ]}
    >
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.tabItem}
      >
        <View style={styles.iconPill}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.iconPillActiveBg,
              {
                opacity: activeAnim,
                transform: [{ scale: pillScale }],
              },
            ]}
          />
          <Ionicons
            name={isFocused ? iconFocused : icon}
            size={20}
            color={isFocused ? WorkerTheme.accent : Colors.textSecondary}
          />
          {badgeCount > 0 ? (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>
                {badgeCount > 99 ? '99+' : badgeCount}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[
            styles.tabLabel,
            isFocused ? styles.tabLabelActive : styles.tabLabelInactive,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

function FloatingWorkerTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
  unreadMessagesCount,
}: TabBarProps & { unreadMessagesCount: number }) {
  const reducedMotion = useReducedMotion();
  const activeRoute = state.routes[state.index];

  if (activeRoute && HIDDEN_TAB_BAR_ROUTES.has(activeRoute.name)) {
    return null;
  }

  const bottomMargin = insets.bottom > 0 ? insets.bottom + 4 : Platform.OS === 'web' ? 12 : 14;
  const visibleRoutes = state.routes.filter((r) => VISIBLE_TABS.has(r.name));

  return (
    <View style={[styles.outerWrap, { paddingBottom: bottomMargin }]}>
      <View style={styles.pillBar}>
        {visibleRoutes.map((route) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;
          const isFocused = activeRoute?.key === route.key;

          const onPress = () => {
            hapticSelection();
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <AnimatedWorkerTabItem
              key={route.key}
              label={meta.label}
              icon={meta.icon}
              iconFocused={meta.iconFocused}
              isFocused={isFocused}
              badgeCount={route.name === 'messages' ? unreadMessagesCount : 0}
              reducedMotion={reducedMotion}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

export default function WorkerLayout() {
  const router = useRouter();
  const { unreadCount, notification, dismissNotification } = useChatNotifications('worker');

  return (
    <View style={styles.layoutRoot}>
      <Tabs
        backBehavior="history"
        tabBar={(props) => (
          <FloatingWorkerTabBar {...props} unreadMessagesCount={unreadCount} />
        )}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
        <Tabs.Screen name="requests" options={{ title: 'Job Orders' }} />
        <Tabs.Screen name="messages" options={{ title: 'Messages' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        <Tabs.Screen name="request-details" options={{ title: 'Job Order Details' }} />
        <Tabs.Screen name="documents" options={{ title: 'Verification Documents' }} />
        <Tabs.Screen name="chat" options={{ title: 'Chat' }} />
        <Tabs.Screen name="edit-profile" options={{ title: 'Edit Profile' }} />
      </Tabs>
      <ChatNotificationBanner
        notification={notification}
        onDismiss={dismissNotification}
        onPress={(requestId) =>
          router.push({ pathname: '/(worker)/chat', params: { requestId } })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  layoutRoot: {
    flex: 1,
  },
  outerWrap: {
    backgroundColor: WorkerTheme.canvas,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xs,
  },
  pillBar: {
    height: Layout.floatingTabBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.tabPill,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    ...Shadows.floating,
  },
  tabItemWrap: {
    flex: 1,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  iconPill: {
    position: 'relative',
    width: 44,
    height: 28,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActiveBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: BorderRadius.full,
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
  },
  tabBadge: {
    position: 'absolute',
    top: -3,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
  tabBadgeText: {
    fontSize: 9,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
  tabLabel: {
    fontSize: Typography.sizes.xxs,
    lineHeight: Typography.lineHeights.xxs,
    fontWeight: Typography.weights.medium,
  },
  tabLabelActive: {
    color: WorkerTheme.accent,
    fontWeight: Typography.weights.bold,
  },
  tabLabelInactive: {
    color: Colors.textSecondary,
  },
});
