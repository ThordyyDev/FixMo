import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { ChatNotificationBanner } from '@/components';
import { useChatNotifications } from '@/hooks/useChatNotifications';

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
            if (Platform.OS !== 'web') {
              void Haptics.selectionAsync().catch(() => {});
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
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityLabel="Open AI Damage Scan"
                onPress={onPress}
                style={({ pressed }) => [
                  styles.centerSlot,
                  pressed && styles.centerSlotPressed,
                ]}
              >
                <View style={[styles.centerFab, isFocused && styles.centerFabActive]}>
                  <Ionicons name="camera" size={22} color={Colors.textInverse} />
                </View>
              </Pressable>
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
              <View style={styles.iconBadgeWrap}>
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
  iconBadgeWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadge: {
    position: 'absolute',
    top: -5,
    right: -10,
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
  },
  outerWrap: {
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xs,
  },
  pillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 7,
    ...Shadows.card,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  tabItemPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  tabLabel: {
    fontSize: Typography.sizes.xxs,
    lineHeight: Typography.lineHeights.xxs,
    fontWeight: Typography.weights.medium,
  },
  tabLabelActive: {
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },
  tabLabelInactive: {
    color: Colors.textSecondary,
  },
  centerSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -24,
    paddingHorizontal: Spacing.xs,
  },
  centerSlotPressed: {
    transform: [{ scale: 0.94 }],
  },
  centerFab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.accent,
    borderWidth: 4,
    borderColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.elevated,
  },
  centerFabActive: {
    backgroundColor: Colors.accentHover,
  },
});
