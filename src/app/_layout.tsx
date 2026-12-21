import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { LoadingIndicator } from '@/components';
import { Colors } from '@/constants/theme';

function getHomeRouteForRole(role?: string | null): '/(admin)/verifications' | '/(worker)' | '/(seeker)' {
  if (role === 'admin') return '/(admin)/verifications';
  if (role === 'worker') return '/(worker)';
  return '/(seeker)';
}

function getAllowedGroupForRole(role?: string | null): '(admin)' | '(worker)' | '(seeker)' {
  if (role === 'admin') return '(admin)';
  if (role === 'worker') return '(worker)';
  return '(seeker)';
}

function NavigationGuard() {
  const { user, profile, loading, profileLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const isCheckingAuth = loading || (Boolean(user) && profileLoading);

  useEffect(() => {
    if (isCheckingAuth) return;

    const segmentList = segments as string[];
    const firstSegment = segmentList[0];
    const secondSegment = segmentList[1];
    const inAuthGroup = firstSegment === 'auth';
    const inRoleSelect = inAuthGroup && secondSegment === 'role-select';
    const inDevDesignSystem = __DEV__ && firstSegment === 'design-system';

    // 1. Unauthenticated -> must stay in auth login/register (never role-select or app routes)
    if (!user) {
      if (!inAuthGroup || inRoleSelect) {
        router.replace('/auth/login');
      }
      return;
    }

    // 2. Authenticated but no profile row yet -> must complete Role Onboarding
    if (!profile) {
      if (!inRoleSelect) {
        router.replace('/auth/role-select');
      }
      return;
    }

    // 3. Authenticated with profile -> enforce strict DB role group
    if (inDevDesignSystem) {
      return;
    }

    const allowedGroup = getAllowedGroupForRole(profile.role);
    const homeRoute = getHomeRouteForRole(profile.role);

    if (inAuthGroup || firstSegment !== allowedGroup) {
      router.replace(homeRoute);
    }
  }, [user, profile, isCheckingAuth, segments, router]);

  if (isCheckingAuth) {
    return (
      <View style={styles.splashContainer}>
        <LoadingIndicator size="large" message="Loading FixMo..." />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: Colors.background,
        },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="auth" options={{ headerShown: false }} />
      <Stack.Screen name="(seeker)" options={{ headerShown: false }} />
      <Stack.Screen name="(worker)" options={{ headerShown: false }} />
      <Stack.Screen name="(admin)" options={{ headerShown: false }} />
      <Stack.Screen
        name="design-system"
        options={{
          headerShown: false,
          presentation: 'modal',
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <NavigationGuard />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
