import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  Avatar,
  Button,
  Card,
  ConfirmBottomSheet,
  FormBottomSheet,
  ListItem,
  SectionHeader,
  SupabaseConnectionCard,
  TextInput,
  ToastBanner,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { useFloatingTabClearance } from '@/hooks';
import { hapticSelection, hapticSuccess } from '@/utils/haptics';
import { updateProfile, validateAge, validatePhoneNumber } from '@/services/profile';

export default function SeekerProfileScreen() {
  const router = useRouter();
  const bottomClearance = useFloatingTabClearance({ hasFabOverhang: true });
  const { user, profile, signOut, refreshProfile } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  // Edit Personal Info sheet state
  const [showEditSheet, setShowEditSheet] = useState(false);
  const [fullNameInput, setFullNameInput] = useState('');
  const [ageInput, setAgeInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFormError, setProfileFormError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Info sheet state (Helpdesk / About)
  const [infoSheet, setInfoSheet] = useState<'helpdesk' | 'about' | null>(null);
  const [showDevTools, setShowDevTools] = useState(false);

  const handleOpenEditSheet = () => {
    hapticSelection();
    setFullNameInput(profile?.full_name || '');
    setAgeInput(profile?.age !== null && profile?.age !== undefined ? String(profile.age) : '');
    setPhoneInput(profile?.phone || '');
    setProfileFormError(null);
    setShowEditSheet(true);
  };

  const handleSavePersonalInfo = async () => {
    if (!user?.id || savingProfile) return;
    setProfileFormError(null);

    const payload: { full_name?: string | null; age?: number | null; phone?: string | null } = {
      full_name: fullNameInput.trim() || null,
    };

    if (ageInput.trim() !== '') {
      const ageCheck = validateAge(ageInput);
      if (!ageCheck.isValid) {
        setProfileFormError(ageCheck.error || 'Please enter a valid age.');
        return;
      }
      payload.age = ageCheck.value;
    }

    if (phoneInput.trim() !== '') {
      const phoneCheck = validatePhoneNumber(phoneInput);
      if (!phoneCheck.isValid) {
        setProfileFormError(phoneCheck.error || 'Please enter a valid mobile number.');
        return;
      }
      payload.phone = phoneCheck.normalized;
    } else {
      payload.phone = null;
    }

    setSavingProfile(true);
    try {
      const { error } = await updateProfile(user.id, payload);

      if (error) {
        setProfileFormError(error.message);
        return;
      }

      await refreshProfile();
      hapticSuccess();
      setShowEditSheet(false);
      setToastMessage('Personal information updated');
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

  const contactSummary = [profile?.phone, displayEmail].filter(Boolean).join(' • ');

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomClearance }]}
      >
        {/* Clean 3-Line Profile Header Card */}
        <Card variant="grouped" padding="lg" style={styles.profileCard}>
          <View style={styles.profileRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit personal information"
              onPress={handleOpenEditSheet}
              style={styles.avatarWrapper}
            >
              <Avatar name={displayName} size="lg" isVerified={profile?.role === 'admin'} />
              <View style={styles.editPencilBadge}>
                <Ionicons name="pencil" size={11} color={Colors.textPrimary} />
              </View>
            </Pressable>

            <View style={styles.profileInfo}>
              <Text style={styles.userName} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.userSubtitle} numberOfLines={1}>
                {usernameHandle} · {displayRole}
              </Text>
              {contactSummary ? (
                <Text style={styles.userMeta} numberOfLines={1}>
                  {contactSummary}
                </Text>
              ) : null}
            </View>
          </View>
        </Card>

        {/* Section: Account */}
        <View style={styles.sectionContainer}>
          <SectionHeader title="Account" />
          <Card variant="grouped" padding="none">
            <ListItem
              leftIcon="person-outline"
              tone="accent"
              title="Personal Information"
              subtitle={
                profile?.phone
                  ? `${displayName} • ${profile.phone}`
                  : 'Add full name, age, and mobile number'
              }
              showChevron
              isLast
              onPress={handleOpenEditSheet}
            />
          </Card>
        </View>

        {/* Section: Support & Info */}
        <View style={styles.sectionContainer}>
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
        </View>

        {/* Sign Out Action */}
        <View style={styles.signOutContainer}>
          <Button
            title={signingOut ? 'Signing Out...' : 'Sign Out'}
            variant="outline"
            size="md"
            loading={signingOut}
            onPress={() => void handleSignOut()}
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

      {/* Keyboard-Aware Personal Information Form Bottom Sheet */}
      <FormBottomSheet
        visible={showEditSheet}
        onClose={() => {
          if (!savingProfile) setShowEditSheet(false);
        }}
        title="Personal Information"
        subtitle="Keep your name and phone number up to date so assigned workers can reach you."
        primaryLabel="Save Changes"
        onPrimaryPress={() => void handleSavePersonalInfo()}
        primaryLoading={savingProfile}
        secondaryLabel="Cancel"
        onSecondaryPress={() => {
          if (!savingProfile) setShowEditSheet(false);
        }}
      >
        {profileFormError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={Colors.error} />
            <Text style={styles.errorBannerText}>{profileFormError}</Text>
          </View>
        ) : null}

        <TextInput
          label="Full Name"
          surface="subtle"
          placeholder="e.g. Juan Dela Cruz"
          value={fullNameInput}
          onChangeText={setFullNameInput}
          autoCapitalize="words"
          containerStyle={styles.inputSpacing}
        />

        <TextInput
          label="Age"
          surface="subtle"
          placeholder="e.g. 26"
          value={ageInput}
          onChangeText={(text) => setAgeInput(text.replace(/[^0-9]/g, ''))}
          keyboardType="numeric"
          maxLength={3}
          containerStyle={styles.inputSpacing}
        />

        <TextInput
          label="Contact Phone Number"
          surface="subtle"
          placeholder="e.g. 0917 123 4567"
          value={phoneInput}
          onChangeText={setPhoneInput}
          keyboardType="phone-pad"
          containerStyle={styles.lastInputSpacing}
        />
      </FormBottomSheet>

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

      <ToastBanner
        message={toastMessage}
        tone="success"
        onHide={() => setToastMessage(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.lg,
  },
  profileCard: {
    ...Shadows.subtle,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarWrapper: {
    position: 'relative',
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
    gap: 2,
  },
  userName: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  userSubtitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  userMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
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
  inputSpacing: {
    marginBottom: Spacing.md,
  },
  lastInputSpacing: {
    marginBottom: 0,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.md,
    borderCurve: 'continuous',
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
  },
});
