import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';

const HIDDEN_TAB_BAR_ROUTES = new Set(['request-details']);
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

function FloatingWorkerTabBar({ state, emitter, navigateToTab, insets }: TabBarProps) {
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
              <Ionicons
                name={isFocused ? meta.iconFocused : meta.icon}
                size={20}
                color={isFocused ? Colors.accent : Colors.textSecondary}
              />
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
  return (
    <Tabs
      tabBar={(props) => <FloatingWorkerTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
      <Tabs.Screen name="requests" options={{ title: 'Job Orders' }} />
      <Tabs.Screen name="messages" options={{ title: 'Messages' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      <Tabs.Screen name="request-details" options={{ title: 'Job Order Details' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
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
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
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
});
