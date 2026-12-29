import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  AtmosphericHeader,
  Avatar,
  Button,
  Card,
  ConfirmBottomSheet,
  ListItem,
  SectionHeader,
  StaggerReveal,
  SupabaseConnectionCard,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { useFloatingTabClearance } from '@/hooks';
import { hapticSelection } from '@/utils/haptics';
import { getSeekerServiceRequests } from '@/services';

export default function SeekerProfileScreen() {
  const router = useRouter();
  const bottomClearance = useFloatingTabClearance({ hasFabOverhang: true });
  const { user, profile, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [showSignOutSheet, setShowSignOutSheet] = useState(false);

  // Live Resident Activity Stats
  const [requestStats, setRequestStats] = useState({
    total: 0,
    active: 0,
    completed: 0,
  });

  // Info sheet state (Helpdesk / About)
  const [infoSheet, setInfoSheet] = useState<'helpdesk' | 'about' | null>(null);
  const [showDevTools, setShowDevTools] = useState(false);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadRequestStats = useCallback(async () => {
    const { data } = await getSeekerServiceRequests();
    if (!isMountedRef.current || !data) return;
    const total = data.length;
    const completed = data.filter((r) => r.status === 'completed').length;
    const active = data.filter(
      (r) =>
        r.status !== 'completed' &&
        r.status !== 'cancelled' &&
        r.status !== 'rejected'
    ).length;
    setRequestStats({ total, active, completed });
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRequestStats();
    }, [loadRequestStats])
  );

  const handleOpenEditProfile = () => {
    hapticSelection();
    router.push('/(seeker)/edit-profile');
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      setShowSignOutSheet(false);
      await signOut();
    } finally {
      if (isMountedRef.current) {
        setSigningOut(false);
      }
    }
  };

  const usernameHandle = profile?.username
    ? `@${profile.username}`
    : user?.user_metadata?.username
    ? `@${user.user_metadata.username}`
    : '@seeker';

  const displayName =
    profile?.full_name ||
    profile?.username ||
    user?.user_metadata?.username ||
    (user?.email ? user.email.split('@')[0] : 'Resident');

  const displayEmail = user?.email || '';
  const displayRole = profile?.role
    ? profile.role === 'seeker'
      ? 'Service Seeker'
      : profile.role === 'worker'
      ? 'Skilled Worker'
      : profile.role === 'admin'
      ? 'Administrator'
      : profile.role
    : 'Service Seeker';

  const contactSummary = [profile?.phone, displayEmail].filter(Boolean).join(' • ');

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: bottomClearance },
        ]}
      >
        {/* Atmospheric Indigo Profile Header + 3-Tile Resident Activity Strip */}
        <AtmosphericHeader
          tone="indigo"
          overlapSlot={
            <View style={styles.statsStrip}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Total requests: ${requestStats.total}. Open requests`}
                onPress={() => {
                  hapticSelection();
                  router.push('/(seeker)/requests');
                }}
                style={({ pressed }) => [styles.statTile, pressed && styles.pressedFade]}
              >
                <Text style={styles.statValue}>{requestStats.total}</Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  Total
                </Text>
              </Pressable>
              <View style={styles.statDivider} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Active requests: ${requestStats.active}. Open active requests`}
                onPress={() => {
                  hapticSelection();
                  router.push({
                    pathname: '/(seeker)/requests',
                    params: { tab: 'active' },
                  });
                }}
                style={({ pressed }) => [styles.statTile, pressed && styles.pressedFade]}
              >
                <Text style={[styles.statValue, { color: Colors.accent }]}>
                  {requestStats.active}
                </Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  Active
                </Text>
              </Pressable>
              <View style={styles.statDivider} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Completed requests: ${requestStats.completed}. Open completed requests`}
                onPress={() => {
                  hapticSelection();
                  router.push({
                    pathname: '/(seeker)/requests',
                    params: { tab: 'completed' },
                  });
                }}
                style={({ pressed }) => [styles.statTile, pressed && styles.pressedFade]}
              >
                <Text style={[styles.statValue, { color: Colors.successDark }]}>
                  {requestStats.completed}
                </Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  Completed
                </Text>
              </Pressable>
            </View>
          }
        >
          <View style={styles.heroIdentityRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit profile photo and details"
              onPress={handleOpenEditProfile}
              style={({ pressed }) => [
                styles.avatarWrapper,
                pressed && styles.pressedFade,
              ]}
            >
              <View style={styles.avatarRing}>
                <Avatar
                  name={displayName}
                  size="xl"
                  source={profile?.avatar_url ? { uri: profile.avatar_url } : undefined}
                  isVerified={profile?.role === 'admin'}
                />
              </View>

              <View style={styles.cameraEditBadge}>
                <Ionicons name="camera" size={13} color={Colors.textInverse} />
              </View>
            </Pressable>

            <View style={styles.heroInfo}>
              <Text style={styles.heroUserName} numberOfLines={1}>
                {displayName}
              </Text>
              <View style={styles.heroRolePill}>
                <Text style={styles.heroRoleText} numberOfLines={1}>
                  {usernameHandle} · {displayRole}
                </Text>
              </View>
              {contactSummary ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit profile"
                  onPress={handleOpenEditProfile}
                  hitSlop={6}
                  style={({ pressed }) => pressed && styles.pressedFade}
                >
                  <Text style={styles.heroContactMeta} numberOfLines={1}>
                    {contactSummary}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </AtmosphericHeader>

        {/* Body Content */}
        <View style={styles.bodyContent}>
          {/* Section: Account */}
          <StaggerReveal index={0} style={styles.sectionContainer}>
            <SectionHeader title="Account" />
            <Card variant="grouped" padding="none">
              <ListItem
                leftIcon="person-outline"
                tone="accent"
                title="Edit Profile"
                subtitle="Photo, name, age & phone number"
                showChevron
                isLast
                onPress={handleOpenEditProfile}
              />
            </Card>
          </StaggerReveal>

          {/* Section: Support & Info */}
          <StaggerReveal index={1} style={styles.sectionContainer}>
            <SectionHeader title="Support & Info" />
            <Card variant="grouped" padding="none">
              <ListItem
                leftIcon="help-circle-outline"
                tone="success"
                title="Tinago Community Helpdesk"
                subtitle="Barangay Tinago Hall assistance & verification"
                showChevron
                onPress={() => {
                  hapticSelection();
                  setInfoSheet('helpdesk');
                }}
              />
              <ListItem
                leftIcon="information-circle-outline"
                title="About FixMo"
                subtitle="Barangay Tinago Skilled Trades Platform"
                showChevron
                isLast
                onPress={() => {
                  hapticSelection();
                  setInfoSheet('about');
                }}
              />
            </Card>
          </StaggerReveal>

          {/* Sign Out Action */}
          <StaggerReveal index={2} style={styles.signOutContainer}>
            <Button
              title={signingOut ? 'Signing Out...' : 'Sign Out'}
              variant="outline"
              size="md"
              loading={signingOut}
              onPress={() => {
                hapticSelection();
                setShowSignOutSheet(true);
              }}
              fullWidth
              leftIcon={<Ionicons name="log-out-outline" size={18} color={Colors.error} />}
              textStyle={{ color: Colors.error }}
              style={{ borderColor: Colors.errorBorder }}
            />
          </StaggerReveal>

          {/* Footer + Collapsible Dev Tools (only in __DEV__) */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>FixMo • Service Seeker</Text>
            <Text style={styles.footerSubtext}>Barangay Tinago, Cebu City</Text>

            {__DEV__ ? (
              <View style={styles.devToolsWrap}>
                <Pressable
                  onPress={() => setShowDevTools((prev) => !prev)}
                  style={styles.devToggleBtn}
                >
                  <Text style={styles.devToggleText}>
                    {showDevTools ? 'Hide Developer Tools' : 'Developer Tools'}
                  </Text>
                </Pressable>

                {showDevTools ? (
                  <View style={styles.devToolsPanel}>
                    <SupabaseConnectionCard />
                    <Button
                      title="Open Design System Showcase"
                      variant="secondary"
                      size="sm"
                      fullWidth
                      onPress={() => router.push('/design-system')}
                      style={{ marginTop: Spacing.sm }}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>

      {/* Sign Out Confirmation Sheet */}
      <ConfirmBottomSheet
        visible={showSignOutSheet}
        onClose={() => {
          if (!signingOut) setShowSignOutSheet(false);
        }}
        title="Sign Out of FixMo?"
        subtitle="You can sign back in anytime to track your Barangay Tinago service requests."
        iconName="log-out-outline"
        iconTone="error"
        confirmLabel="Sign Out"
        confirmVariant="danger"
        confirmLoading={signingOut}
        onConfirm={() => void handleSignOut()}
        cancelLabel="Stay Signed In"
      />

      {/* Helpdesk / About Info Bottom Sheet */}
      <ConfirmBottomSheet
        visible={infoSheet !== null}
        onClose={() => setInfoSheet(null)}
        title={infoSheet === 'helpdesk' ? 'Tinago Community Helpdesk' : 'About FixMo'}
        subtitle={
          infoSheet === 'helpdesk'
            ? 'Barangay Tinago Hall Assistance Desk, Cebu City.\n\nHours: Monday–Saturday, 8:00 AM – 5:00 PM.\nFor urgent worker verification or service request concerns, coordinate directly with the Barangay Tinago LGU Helpdesk.'
            : 'FixMo is a mobile-based, camera-driven AI image classification and service-matching platform developed for Barangay Tinago, Cebu City (BSIT Capstone Project, Cebu Eastern College).'
        }
        iconName={infoSheet === 'helpdesk' ? 'shield-checkmark' : 'information-circle'}
        iconTone={infoSheet === 'helpdesk' ? 'success' : 'accent'}
        cancelLabel="Got It"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatarRing: {
    padding: 3,
    borderRadius: BorderRadius.full,
    borderWidth: 2,
    borderColor: Colors.heroBorder,
    backgroundColor: Colors.heroSurface,
    position: 'relative',
    overflow: 'hidden',
  },
  cameraEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: Colors.accent,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.heroNavy,
    ...Shadows.card,
  },
  pressedFade: {
    opacity: 0.85,
  },
  heroInfo: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  heroUserName: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    letterSpacing: -0.2,
  },
  heroRolePill: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
    maxWidth: '100%',
  },
  heroRoleText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextSubtle,
  },
  heroContactMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.heroTextMuted,
    marginTop: 2,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    ...Shadows.floating,
  },
  statTile: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: Colors.divider,
  },
  bodyContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.lg,
  },
  sectionContainer: {
    gap: Spacing.xs,
  },
  signOutContainer: {
    paddingTop: Spacing.xs,
  },
  footer: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
  },
  footerText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  footerSubtext: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  devToolsWrap: {
    width: '100%',
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  devToggleBtn: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
  },
  devToggleText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    textDecorationLine: 'underline',
  },
  devToolsPanel: {
    width: '100%',
    marginTop: Spacing.sm,
  },
});
