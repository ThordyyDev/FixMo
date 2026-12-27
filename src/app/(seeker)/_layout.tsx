import React, { useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BorderRadius, Colors, Layout, Shadows, Spacing, Typography } from '@/constants/theme';
import { MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { ChatNotificationBanner } from '@/components';
import { useChatNotifications, useReducedMotion } from '@/hooks';
import { hapticLight, hapticSelection } from '@/utils/haptics';

const HIDDEN_TAB_BAR_ROUTES = new Set(['request', 'request-details', 'scan', 'chat', 'worker-profile']);
const VISIBLE_TABS = new Set(['index', 'requests', 'scan', 'messages', 'profile']);

const TAB_META: Record<
  string,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    iconFocused: keyof typeof Ionicons.glyphMap;
    isCenter?: boolean;
  }
> = {
  index: { label: 'Home', icon: 'home-outline', iconFocused: 'home' },
  requests: { label: 'Requests', icon: 'receipt-outline', iconFocused: 'receipt' },
  scan: { label: 'AI Scan', icon: 'camera', iconFocused: 'camera', isCenter: true },
  messages: {
    label: 'Messages',
    icon: 'chatbubble-ellipses-outline',
    iconFocused: 'chatbubble-ellipses',
  },
  profile: { label: 'Profile', icon: 'person-outline', iconFocused: 'person' },
};

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

function FloatingSeekerTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
  unreadMessagesCount,
}: TabBarProps & { unreadMessagesCount: number }) {
  const reducedMotion = useReducedMotion();
  const [fabScale] = useState(() => new Animated.Value(1));
  const activeRoute = state.routes[state.index];

  if (activeRoute && HIDDEN_TAB_BAR_ROUTES.has(activeRoute.name)) {
    return null;
  }

  const bottomMargin = insets.bottom > 0 ? insets.bottom + 4 : Platform.OS === 'web' ? 12 : 14;
  const visibleRoutes = state.routes.filter((r) => VISIBLE_TABS.has(r.name));

  const handleFabPressIn = () => {
    if (reducedMotion) return;
    Animated.spring(fabScale, {
      toValue: 0.93,
      useNativeDriver: USE_NATIVE_DRIVER,
      ...MotionSpring.press,
    }).start();
  };

  const handleFabPressOut = () => {
    if (reducedMotion) return;
    Animated.spring(fabScale, {
      toValue: 1,
      useNativeDriver: USE_NATIVE_DRIVER,
      ...MotionSpring.press,
    }).start();
  };

  return (
    <View style={[styles.outerWrap, { paddingBottom: bottomMargin }]}>
      <View style={styles.pillBar}>
        {visibleRoutes.map((route) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;
          const isFocused = activeRoute?.key === route.key;

          const onPress = () => {
            if (meta.isCenter) {
              hapticLight();
            } else {
              hapticSelection();
            }
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          if (meta.isCenter) {
            return (
              <Animated.View
                key={route.key}
                style={[styles.centerSlot, !reducedMotion && { transform: [{ scale: fabScale }] }]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open AI Damage Scan"
                  onPress={onPress}
                  onPressIn={handleFabPressIn}
                  onPressOut={handleFabPressOut}
                  style={[styles.centerFab, isFocused && styles.centerFabActive]}
                >
                  <Ionicons name="camera" size={23} color={Colors.textInverse} />
                </Pressable>
              </Animated.View>
            );
          }

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              onPress={onPress}
              style={({ pressed }) => [styles.tabItem, pressed && styles.tabItemPressed]}
            >
              <View style={[styles.iconPill, isFocused && styles.iconPillActive]}>
                <Ionicons
                  name={isFocused ? meta.iconFocused : meta.icon}
                  size={20}
                  color={isFocused ? Colors.accent : Colors.textSecondary}
                />
                {route.name === 'messages' && unreadMessagesCount > 0 ? (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>
                      {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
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
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function SeekerLayout() {
  const router = useRouter();
  const { unreadCount, notification, dismissNotification } = useChatNotifications('seeker');

  return (
    <View style={styles.layoutRoot}>
      <Tabs
        backBehavior="history"
        tabBar={(props) => (
          <FloatingSeekerTabBar {...props} unreadMessagesCount={unreadCount} />
        )}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="requests" options={{ title: 'Requests' }} />
        <Tabs.Screen name="scan" options={{ title: 'AI Scan' }} />
        <Tabs.Screen name="messages" options={{ title: 'Messages' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        <Tabs.Screen name="search" options={{ title: 'Find a Worker' }} />
        <Tabs.Screen name="request" options={{ title: 'Request Service' }} />
        <Tabs.Screen name="request-details" options={{ title: 'Request Details' }} />
        <Tabs.Screen name="chat" options={{ title: 'Chat' }} />
        <Tabs.Screen name="worker-profile" options={{ title: 'Worker Profile' }} />
      </Tabs>
      <ChatNotificationBanner
        notification={notification}
        onDismiss={dismissNotification}
        onPress={(requestId) =>
          router.push({ pathname: '/(seeker)/chat', params: { requestId } })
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
    backgroundColor: Colors.background,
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
    paddingHorizontal: Spacing.sm,
    ...Shadows.floating,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  tabItemPressed: {
    opacity: 0.78,
  },
  iconPill: {
    position: 'relative',
    width: 44,
    height: 28,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: Colors.accentLight,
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
    color: Colors.accent,
    fontWeight: Typography.weights.bold,
  },
  tabLabelInactive: {
    color: Colors.textSecondary,
  },
  centerSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -Layout.floatingTabFabOverhang,
    paddingHorizontal: Spacing.xs,
  },
  centerFab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.accent,
    borderWidth: 4,
    borderColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.floating,
  },
  centerFabActive: {
    backgroundColor: Colors.accentHover,
  },
});
