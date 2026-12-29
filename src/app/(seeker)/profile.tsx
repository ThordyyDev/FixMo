import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import {
  AtmosphericHeader,
  Avatar,
  Button,
  Card,
  ConfirmBottomSheet,
  FormBottomSheet,
  ListItem,
  ScalePressable,
  SectionHeader,
  StaggerReveal,
  SupabaseConnectionCard,
  TextInput,
  ToastBanner,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { useFloatingTabClearance } from '@/hooks';
import { hapticSelection, hapticSuccess } from '@/utils/haptics';
import {
  getSeekerServiceRequests,
  updateProfile,
  uploadProfileAvatar,
  validateAge,
  validatePhoneNumber,
} from '@/services';

export default function SeekerProfileScreen() {
  const router = useRouter();
  const bottomClearance = useFloatingTabClearance({ hasFabOverhang: true });
  const { user, profile, signOut, refreshProfile } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [showSignOutSheet, setShowSignOutSheet] = useState(false);

  // Live Resident Activity Stats
  const [requestStats, setRequestStats] = useState({
    total: 0,
    active: 0,
    completed: 0,
  });

  // Avatar Upload State
  const [showAvatarSheet, setShowAvatarSheet] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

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

  const handleOpenEditSheet = () => {
    hapticSelection();
    setFullNameInput(profile?.full_name || '');
    setAgeInput(profile?.age !== null && profile?.age !== undefined ? String(profile.age) : '');
    setPhoneInput(profile?.phone || '');
    setProfileFormError(null);
    setShowEditSheet(true);
  };

  const handleOpenAvatarSheet = () => {
    if (uploadingAvatar) return;
    hapticSelection();
    setAvatarError(null);
    setShowAvatarSheet(true);
  };

  const handlePickAvatar = async (source: 'camera' | 'gallery') => {
    if (!user?.id || uploadingAvatar) return;
    setAvatarError(null);

    try {
      if (source === 'camera' && Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setAvatarError('Camera permission is required to take a profile photo.');
          return;
        }
      } else if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setAvatarError('Photo library permission is required to choose a profile photo.');
          return;
        }
      }

      const pickerResult =
        source === 'camera' && Platform.OS !== 'web'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.8,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.8,
            });

      if (pickerResult.canceled || !pickerResult.assets?.[0]?.uri) {
        return;
      }

      setShowAvatarSheet(false);
      setUploadingAvatar(true);

      const { error } = await uploadProfileAvatar(user.id, pickerResult.assets[0].uri);
      if (!isMountedRef.current) return;
      if (error) {
        setAvatarError(error.message);
        setShowAvatarSheet(true);
        return;
      }

      await refreshProfile();
      if (!isMountedRef.current) return;
      hapticSuccess();
      setToastMessage('Profile photo updated!');
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      setAvatarError(
        err instanceof Error ? err.message : 'Unable to update profile photo right now.'
      );
      setShowAvatarSheet(true);
    } finally {
      if (isMountedRef.current) {
        setUploadingAvatar(false);
      }
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user?.id || uploadingAvatar) return;
    setShowAvatarSheet(false);
    setUploadingAvatar(true);
    try {
      const { error } = await updateProfile(user.id, { avatar_url: null });
      if (!isMountedRef.current) return;
      if (error) {
        setAvatarError(error.message);
        setShowAvatarSheet(true);
        return;
      }
      await refreshProfile();
      if (!isMountedRef.current) return;
      hapticSuccess();
      setToastMessage('Profile photo removed');
    } finally {
      if (isMountedRef.current) {
        setUploadingAvatar(false);
      }
    }
  };

  const handleSavePersonalInfo = async () => {
    if (!user?.id || savingProfile) return;
    setProfileFormError(null);

    const trimmedName = fullNameInput.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setProfileFormError('Please enter your full name (at least 2 characters).');
      return;
    }

    const trimmedPhone = phoneInput.trim();
    if (!trimmedPhone) {
      setProfileFormError(
        'Please enter a valid PH mobile number so assigned workers can reach you.'
      );
      return;
    }

    const phoneCheck = validatePhoneNumber(trimmedPhone);
    if (!phoneCheck.isValid) {
      setProfileFormError(phoneCheck.error || 'Please enter a valid mobile number.');
      return;
    }

    const payload: { full_name: string; age?: number | null; phone: string } = {
      full_name: trimmedName,
      phone: phoneCheck.normalized,
    };

    if (ageInput.trim() !== '') {
      const ageCheck = validateAge(ageInput);
      if (!ageCheck.isValid) {
        setProfileFormError(ageCheck.error || 'Please enter a valid age.');
        return;
      }
      payload.age = ageCheck.value;
    }

    setSavingProfile(true);
    try {
      const { error } = await updateProfile(user.id, payload);
      if (!isMountedRef.current) return;

      if (error) {
        setProfileFormError(error.message);
        return;
      }

      await refreshProfile();
      if (!isMountedRef.current) return;
      hapticSuccess();
      setShowEditSheet(false);
      setToastMessage('Personal information updated');
    } finally {
      if (isMountedRef.current) {
        setSavingProfile(false);
      }
    }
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
              accessibilityLabel="Update profile photo"
              onPress={handleOpenAvatarSheet}
              disabled={uploadingAvatar}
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
                {uploadingAvatar ? (
                  <View style={styles.avatarLoadingOverlay}>
                    <ActivityIndicator size="small" color={Colors.textInverse} />
                  </View>
                ) : null}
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
                  accessibilityLabel="Edit personal information"
                  onPress={handleOpenEditSheet}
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
                leftIcon="camera-outline"
                tone="accent"
                title="Profile Photo"
                subtitle={
                  profile?.avatar_url
                    ? 'Tap to change or remove your photo'
                    : 'Add a real photo so Tinago workers recognize you'
                }
                showChevron
                onPress={handleOpenAvatarSheet}
              />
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

      {/* Profile Photo Picker Bottom Sheet */}
      <FormBottomSheet
        visible={showAvatarSheet}
        onClose={() => {
          if (!uploadingAvatar) setShowAvatarSheet(false);
        }}
        title="Profile Photo"
        subtitle="Choose a clear photo so Barangay Tinago workers can easily recognize you."
        secondaryLabel={uploadingAvatar ? undefined : 'Cancel'}
        onSecondaryPress={
          uploadingAvatar
            ? undefined
            : () => {
                setShowAvatarSheet(false);
              }
        }
      >
        {avatarError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={Colors.error} />
            <Text style={styles.errorBannerText}>{avatarError}</Text>
          </View>
        ) : null}

        <View style={styles.avatarPickerOptions}>
          {Platform.OS !== 'web' ? (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Take Photo"
              pressedScale={MotionScalePress.cardPressedScale}
              haptic="selection"
              onPress={() => void handlePickAvatar('camera')}
              contentStyle={styles.avatarPickerOption}
            >
              <View style={[styles.pickerOptionIcon, { backgroundColor: Colors.accentLight }]}>
                <Ionicons name="camera" size={20} color={Colors.accent} />
              </View>
              <View style={styles.pickerOptionCopy}>
                <Text style={styles.pickerOptionTitle}>Take Photo</Text>
                <Text style={styles.pickerOptionSub}>Capture a new photo with your camera</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
            </ScalePressable>
          ) : null}

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Choose from Gallery"
            pressedScale={MotionScalePress.cardPressedScale}
            haptic="selection"
            onPress={() => void handlePickAvatar('gallery')}
            contentStyle={styles.avatarPickerOption}
          >
            <View style={[styles.pickerOptionIcon, { backgroundColor: Colors.successLight }]}>
              <Ionicons name="images" size={20} color={Colors.successDark} />
            </View>
            <View style={styles.pickerOptionCopy}>
              <Text style={styles.pickerOptionTitle}>Choose from Gallery</Text>
              <Text style={styles.pickerOptionSub}>Pick an existing photo from your device</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
          </ScalePressable>

          {profile?.avatar_url ? (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Remove Current Photo"
              pressedScale={MotionScalePress.cardPressedScale}
              haptic="selection"
              onPress={() => void handleRemoveAvatar()}
              contentStyle={[styles.avatarPickerOption, styles.avatarPickerOptionDanger]}
            >
              <View style={[styles.pickerOptionIcon, { backgroundColor: Colors.errorLight }]}>
                <Ionicons name="trash-outline" size={20} color={Colors.error} />
              </View>
              <View style={styles.pickerOptionCopy}>
                <Text style={[styles.pickerOptionTitle, { color: Colors.error }]}>
                  Remove Photo
                </Text>
                <Text style={styles.pickerOptionSub}>Revert to your monogram initials</Text>
              </View>
            </ScalePressable>
          ) : null}
        </View>
      </FormBottomSheet>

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
        secondaryLabel={savingProfile ? undefined : 'Cancel'}
        onSecondaryPress={
          savingProfile
            ? undefined
            : () => {
                setShowEditSheet(false);
              }
        }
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

      <ToastBanner
        message={toastMessage}
        tone="success"
        onHide={() => setToastMessage(null)}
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
  avatarLoadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(11, 21, 40, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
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
  avatarPickerOptions: {
    gap: Spacing.sm,
  },
  avatarPickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.bentoSubtle,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
  },
  avatarPickerOptionDanger: {
    backgroundColor: Colors.errorLight,
    borderColor: Colors.errorBorder,
  },
  pickerOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerOptionCopy: {
    flex: 1,
    minWidth: 0,
  },
  pickerOptionTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  pickerOptionSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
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
