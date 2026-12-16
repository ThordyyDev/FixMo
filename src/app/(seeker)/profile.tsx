import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  Avatar,
  Button,
  TextInput,
  SupabaseConnectionCard,
} from '@/components';
import { useRole } from '@/contexts/RoleContext';
import { useAuth } from '@/contexts/AuthContext';
import { updateProfile } from '@/services/profile';

interface MenuItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  badge?: string;
  onPress: () => void;
  showDivider?: boolean;
}

const MenuItem: React.FC<MenuItemProps> = ({
  icon,
  title,
  subtitle,
  badge,
  onPress,
  showDivider = true,
}) => (
  <>
    <Pressable
      style={({ pressed }) => [
        styles.menuItem,
        pressed && styles.menuItemPressed,
      ]}
      onPress={onPress}
    >
      <View style={styles.menuLeft}>
        <Ionicons name={icon} size={20} color={Colors.textSecondary} />
        <View style={styles.menuTextGroup}>
          <Text style={styles.menuTitle}>{title}</Text>
          {subtitle ? <Text style={styles.menuSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      <View style={styles.menuRight}>
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
      </View>
    </Pressable>
    {showDivider && <View style={styles.menuDivider} />}
  </>
);

export default function SeekerProfileScreen() {
  const router = useRouter();
  const { switchToWorker } = useRole();
  const { user, profile, signOut, refreshProfile } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  // Edit Personal Info modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [fullNameInput, setFullNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFormError, setProfileFormError] = useState<string | null>(null);
  const [profileSaveSuccess, setProfileSaveSuccess] = useState<string | null>(null);

  // Info modal state (Helpdesk / About)
  const [infoModal, setInfoModal] = useState<'helpdesk' | 'about' | null>(null);
  const [showDevTools, setShowDevTools] = useState(false);

  const handleOpenEditModal = () => {
    setFullNameInput(profile?.full_name || '');
    setPhoneInput(profile?.phone || '');
    setProfileFormError(null);
    setProfileSaveSuccess(null);
    setShowEditModal(true);
  };

  const handleSavePersonalInfo = async () => {
    if (!user?.id || savingProfile) return;
    setSavingProfile(true);
    setProfileFormError(null);
    setProfileSaveSuccess(null);

    try {
      const { error } = await updateProfile(user.id, {
        full_name: fullNameInput.trim() || null,
        phone: phoneInput.trim() || null,
      });

      if (error) {
        setProfileFormError(error.message);
        return;
      }

      await refreshProfile();
      setProfileSaveSuccess('Personal information saved.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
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

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Profile Header */}
        <View style={styles.profileSection}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit personal information"
            onPress={handleOpenEditModal}
            style={styles.avatarWrapper}
          >
            <Avatar name={displayName} size="xl" isVerified={profile?.role === 'admin'} />
            <View style={styles.editPencilBadge}>
              <Ionicons name="pencil" size={12} color={Colors.textPrimary} />
            </View>
          </Pressable>

          <View style={styles.profileInfo}>
            <Text style={styles.userName}>{displayName}</Text>
            <Text style={styles.userHandle}>{usernameHandle}</Text>
            <Text style={styles.userRole}>{displayRole} • Barangay Tinago</Text>
            {displayEmail ? <Text style={styles.userEmail}>{displayEmail}</Text> : null}
            {profile?.phone ? <Text style={styles.userEmail}>{profile.phone}</Text> : null}
          </View>
        </View>

        {/* Switch to Worker Mode Callout Card */}
        <View style={styles.switchRoleCard}>
          <View style={styles.switchRoleHeader}>
            <View style={styles.switchRoleIconBox}>
              <Ionicons name="construct" size={22} color={Colors.accent} />
            </View>
            <View style={styles.switchRoleText}>
              <Text style={styles.switchRoleTitle}>Are you a skilled worker?</Text>
              <Text style={styles.switchRoleDesc}>
                Switch to Worker Mode to receive repair job orders from Barangay Tinago residents.
              </Text>
            </View>
          </View>
          <Button
            title="Switch to Skilled Worker Mode"
            variant="primary"
            size="md"
            onPress={switchToWorker}
            leftIcon={<Ionicons name="swap-horizontal" size={18} color={Colors.textInverse} />}
          />
        </View>

        {/* Administrator Portal Card (Visible only for admins) */}
        {profile?.role === 'admin' && (
          <View style={styles.adminPortalCard}>
            <View style={styles.adminPortalHeader}>
              <View style={styles.adminIconBox}>
                <Ionicons name="shield-checkmark" size={22} color={Colors.success} />
              </View>
              <View style={styles.adminTextContainer}>
                <Text style={styles.adminPortalTitle}>Administrator Portal</Text>
                <Text style={styles.adminPortalDesc}>
                  Review worker verification applications, verify credentials, and manage approvals.
                </Text>
              </View>
            </View>
            <Button
              title="Open Worker Approvals"
              variant="outline"
              size="md"
              onPress={() => router.push('/(admin)/verifications')}
              leftIcon={<Ionicons name="shield-outline" size={18} color={Colors.textPrimary} />}
            />
          </View>
        )}

        {/* Section: Account */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionHeading}>Account</Text>
          <View style={styles.menuGroup}>
            <MenuItem
              icon="person-outline"
              title="Personal Information"
              subtitle={profile?.phone ? `${displayName} • ${profile.phone}` : 'Add full name & contact phone'}
              onPress={handleOpenEditModal}
            />
            <MenuItem
              icon="camera-outline"
              title="AI Diagnostic Scan"
              subtitle="Identify repair categories from a photo"
              showDivider={false}
              onPress={() => router.push('/(seeker)/scan')}
            />
          </View>
        </View>

        {/* Section: Support & Info */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionHeading}>Support & Info</Text>
          <View style={styles.menuGroup}>
            <MenuItem
              icon="help-circle-outline"
              title="Tinago Community Helpdesk"
              onPress={() => setInfoModal('helpdesk')}
            />
            <MenuItem
              icon="information-circle-outline"
              title="About FixMo"
              showDivider={false}
              onPress={() => setInfoModal('about')}
            />
          </View>
        </View>

        {/* Sign Out Button */}
        <View style={styles.signOutContainer}>
          <Button
            title={signingOut ? 'Signing Out...' : 'Sign Out'}
            variant="outline"
            size="md"
            loading={signingOut}
            onPress={handleSignOut}
            fullWidth
            leftIcon={<Ionicons name="log-out-outline" size={18} color={Colors.error} />}
            textStyle={{ color: Colors.error }}
            style={{ borderColor: Colors.errorBorder }}
          />
        </View>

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
      </ScrollView>

      {/* Edit Personal Information Modal */}
      <Modal
        visible={showEditModal}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => {
          if (!savingProfile) setShowEditModal(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Personal Information</Text>
              <Pressable
                onPress={() => {
                  if (!savingProfile) setShowEditModal(false);
                }}
                hitSlop={8}
              >
                <Ionicons name="close" size={22} color={Colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={styles.modalDesc}>
              Update your name and phone number so assigned skilled workers can reach you.
            </Text>

            {profileFormError ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={16} color={Colors.error} />
                <Text style={styles.errorBannerText}>{profileFormError}</Text>
              </View>
            ) : null}

            {profileSaveSuccess ? (
              <View style={styles.successBanner}>
                <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                <Text style={styles.successBannerText}>{profileSaveSuccess}</Text>
              </View>
            ) : null}

            <TextInput
              label="Full Name"
              placeholder="e.g. Juan Dela Cruz"
              value={fullNameInput}
              onChangeText={setFullNameInput}
              autoCapitalize="words"
              containerStyle={styles.inputSpacing}
            />

            <TextInput
              label="Contact Phone Number"
              placeholder="e.g. 0917 123 4567"
              value={phoneInput}
              onChangeText={setPhoneInput}
              keyboardType="phone-pad"
              containerStyle={styles.inputSpacing}
            />

            <View style={styles.modalActions}>
              <Button
                title="Close"
                variant="outline"
                size="sm"
                disabled={savingProfile}
                onPress={() => setShowEditModal(false)}
                style={styles.modalBtn}
              />
              <Button
                title="Save Changes"
                variant="primary"
                size="sm"
                loading={savingProfile}
                disabled={savingProfile}
                onPress={handleSavePersonalInfo}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Helpdesk / About Info Modal */}
      <Modal
        visible={infoModal !== null}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setInfoModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {infoModal === 'helpdesk' ? 'Tinago Community Helpdesk' : 'About FixMo'}
            </Text>
            <Text style={styles.modalDesc}>
              {infoModal === 'helpdesk'
                ? 'Barangay Tinago Hall Assistance Desk, Cebu City.\n\nHours: Monday–Saturday, 8:00 AM – 5:00 PM.\nFor urgent worker verification or service request concerns, coordinate directly with the Barangay Tinago LGU Helpdesk.'
                : 'FixMo is a mobile-based, camera-driven AI image classification and service-matching platform developed for Barangay Tinago, Cebu City (BSIT Capstone Project, Cebu Eastern College).'}
            </Text>
            <Button
              title="Close"
              variant="primary"
              size="sm"
              fullWidth
              onPress={() => setInfoModal(null)}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  scrollContent: {
    paddingBottom: Spacing.huge,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: Spacing.lg,
  },
  editPencilBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: Colors.surface,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  profileInfo: {
    flex: 1,
  },
  userName: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  userHandle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
    marginTop: 1,
  },
  userRole: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  userEmail: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  switchRoleCard: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    marginBottom: Spacing.md,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
  },
  switchRoleHeader: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  switchRoleIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRoleText: {
    flex: 1,
  },
  switchRoleTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
    marginBottom: 2,
  },
  switchRoleDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  adminPortalCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
  },
  adminPortalHeader: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  adminIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminTextContainer: {
    flex: 1,
  },
  adminPortalTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.successDark,
    marginBottom: 2,
  },
  adminPortalDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  sectionContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  sectionHeading: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  menuGroup: {
    backgroundColor: Colors.surface,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
  },
  menuItemPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  menuTextGroup: {
    flex: 1,
  },
  menuTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  menuSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  badge: {
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  badgeText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  menuDivider: {
    height: 1,
    backgroundColor: Colors.divider,
  },
  signOutContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
  },
  footer: {
    alignItems: 'center',
    paddingTop: Spacing.xl,
    paddingHorizontal: Spacing.lg,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.elevated,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  modalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  modalDesc: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
    marginBottom: Spacing.md,
  },
  inputSpacing: {
    marginBottom: Spacing.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  successBannerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.successDark,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  modalBtn: {
    flex: 1,
  },
});
