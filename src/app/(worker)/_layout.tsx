import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BorderRadius, Colors, Layout, Shadows, Spacing, Typography } from '@/constants/theme';
import { ChatNotificationBanner } from '@/components';
import { useChatNotifications } from '@/hooks/useChatNotifications';
import { hapticSelection } from '@/utils/haptics';

const HIDDEN_TAB_BAR_ROUTES = new Set(['request-details', 'documents', 'chat']);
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

function FloatingWorkerTabBar({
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
    paddingHorizontal: Spacing.md,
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
});
