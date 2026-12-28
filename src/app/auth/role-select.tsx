import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  BorderRadius,
  Colors,
  Shadows,
  Spacing,
  Typography,
  WorkerTheme,
} from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import {
  AtmosphericHeader,
  LoadingIndicator,
  PulseBeacon,
  ScalePressable,
  StaggerReveal,
  TextInput,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import {
  getCategoryIconName,
  getServiceCategories,
  validateAge,
  validateExperienceYears,
  validatePhoneNumber,
  validateUsername,
} from '@/services';
import { ServiceCategory } from '@/types';

type OnboardingRole = 'seeker' | 'worker';

function suggestUsername(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/^_+/, '')
    .replace(/_+/g, '_')
    .slice(0, 20);
  if (cleaned.length >= 3 && /^[a-z0-9]/.test(cleaned)) {
    return cleaned;
  }
  return '';
}

export default function RoleSelectOnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { user, completeRoleOnboarding, signOut } = useAuth();

  const initialFullName = useMemo(() => {
    const metaName =
      (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
      (typeof user?.user_metadata?.name === 'string' && user.user_metadata.name) ||
      '';
    return metaName.trim();
  }, [user]);

  const initialUsername = useMemo(() => {
    const metaUsername =
      typeof user?.user_metadata?.username === 'string' ? user.user_metadata.username : '';
    if (metaUsername.trim()) return suggestUsername(metaUsername);
    if (user?.email) return suggestUsername(user.email.split('@')[0] || '');
    return '';
  }, [user]);

  const [selectedRole, setSelectedRole] = useState<OnboardingRole>('seeker');
  const [fullName, setFullName] = useState(initialFullName);
  const [age, setAge] = useState('');
  const [username, setUsername] = useState(initialUsername);
  const [phone, setPhone] = useState('');

  // Worker-specific onboarding fields
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [experienceYears, setExperienceYears] = useState('');
  const [serviceArea, setServiceArea] = useState('Barangay Tinago, Cebu City');
  const [bio, setBio] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getServiceCategories().then(({ data }) => {
      if (!active) return;
      setCategories(data);
      setLoadingCategories(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId]
    );
    setErrorMessage(null);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setErrorMessage(null);

    if (fullName.trim().length < 2) {
      setErrorMessage('Please enter your legal / full name.');
      return;
    }

    const ageCheck = validateAge(age);
    if (!ageCheck.isValid || ageCheck.value === null) {
      setErrorMessage(ageCheck.error || 'Please enter a valid age.');
      return;
    }

    const usernameCheck = validateUsername(username);
    if (!usernameCheck.isValid) {
      setErrorMessage(usernameCheck.error || 'Please enter a valid username.');
      return;
    }

    const phoneCheck = validatePhoneNumber(phone);
    if (!phoneCheck.isValid) {
      setErrorMessage(phoneCheck.error || 'Please enter a valid mobile number.');
      return;
    }

    let parsedExp: number | null = null;
    if (selectedRole === 'worker') {
      if (selectedCategoryIds.length === 0) {
        setErrorMessage('Please select at least one trade or specialty you offer.');
        return;
      }

      const expCheck = validateExperienceYears(experienceYears);
      if (!expCheck.isValid) {
        setErrorMessage(expCheck.error || 'Please enter valid years of experience.');
        return;
      }
      parsedExp = expCheck.value;
    }

    setSubmitting(true);
    try {
      const { error } = await completeRoleOnboarding({
        role: selectedRole,
        fullName: fullName.trim(),
        age: ageCheck.value,
        username: username.trim(),
        phone: phoneCheck.normalized,
        categoryIds: selectedRole === 'worker' ? selectedCategoryIds : undefined,
        experienceYears: selectedRole === 'worker' ? parsedExp : undefined,
        serviceArea: selectedRole === 'worker' ? serviceArea.trim() : undefined,
        bio: selectedRole === 'worker' ? bio.trim() : undefined,
      });

      if (error) {
        setErrorMessage(error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const isWorker = selectedRole === 'worker';

  return (
    <KeyboardAvoidingView
      style={[styles.screen, isWorker && styles.screenWorker]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, Spacing.xl) + Spacing.lg },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Dynamic Role-Reactive Atmospheric Header */}
        <AtmosphericHeader
          tone={isWorker ? 'carbon' : 'navy'}
          eyebrow={
            <View
              style={[
                styles.personaEyebrow,
                isWorker ? styles.personaEyebrowWorker : styles.personaEyebrowSeeker,
              ]}
            >
              <PulseBeacon tone={isWorker ? 'success' : 'accent'} size={7} />
              <Text style={styles.personaEyebrowText}>
                {isWorker ? 'FIELD DISPATCH CONSOLE' : 'WARM CIVIC MARKETPLACE'}
              </Text>
            </View>
          }
          title="Complete Your Account"
          subtitle="Choose how you will use FixMo in Barangay Tinago and complete your required profile details."
          rightAction={
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Sign Out"
              haptic="selection"
              disabled={signingOut}
              onPress={handleSignOut}
              contentStyle={styles.signOutPill}
            >
              <Text style={styles.signOutText}>
                {signingOut ? 'Signing out...' : 'Sign Out'}
              </Text>
            </ScalePressable>
          }
        >
          {user?.email ? (
            <View style={styles.signedInPill}>
              <Ionicons name="mail-outline" size={13} color={Colors.heroTextSubtle} />
              <Text style={styles.signedInText} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          ) : null}
        </AtmosphericHeader>

        <View style={styles.body}>
          {/* Error Banner */}
          {errorMessage ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={Colors.error} />
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* 1. Dynamic Seeker vs Worker Role Preview Cards */}
          <StaggerReveal index={0} style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>1. Select Your Role</Text>
            <Text style={styles.sectionSubtext}>
              Your role is fixed to your account for community safety and Barangay accountability.
            </Text>

            <View style={styles.roleStack}>
              {/* Resident / Seeker — Cobalt Marketplace Preview Card */}
              <ScalePressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectedRole === 'seeker' }}
                haptic="selection"
                pressedScale={MotionScalePress.cardPressedScale}
                onPress={() => {
                  setSelectedRole('seeker');
                  setErrorMessage(null);
                }}
                contentStyle={[
                  styles.roleCardSeeker,
                  selectedRole === 'seeker' && styles.roleCardSeekerActive,
                ]}
              >
                <View style={styles.roleCardTopRow}>
                  <View
                    style={[
                      styles.roleIconBox,
                      selectedRole === 'seeker'
                        ? styles.roleIconSeekerActive
                        : styles.roleIconSeekerIdle,
                    ]}
                  >
                    <Ionicons
                      name="home-outline"
                      size={21}
                      color={selectedRole === 'seeker' ? Colors.textInverse : Colors.accent}
                    />
                  </View>

                  <View style={styles.roleTitleCol}>
                    <Text style={styles.roleTitleSeeker}>Resident / Service Seeker</Text>
                    <Text style={styles.roleDescSeeker}>
                      Book barangay-verified workers for home repairs across Tinago.
                    </Text>
                  </View>

                  {selectedRole === 'seeker' ? (
                    <View style={styles.selectedBadgeSeeker}>
                      <Ionicons name="checkmark" size={14} color={Colors.textInverse} />
                    </View>
                  ) : (
                    <View style={styles.unselectedRadio} />
                  )}
                </View>

                <View style={styles.previewChipsRow}>
                  <View
                    style={[
                      styles.seekerPreviewChip,
                      selectedRole !== 'seeker' && styles.previewChipIdle,
                    ]}
                  >
                    <Ionicons
                      name="scan-outline"
                      size={12}
                      color={selectedRole === 'seeker' ? Colors.accent : Colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.seekerPreviewChipText,
                        selectedRole !== 'seeker' && styles.previewChipIdleText,
                      ]}
                    >
                      AI Scan
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.seekerPreviewChip,
                      selectedRole !== 'seeker' && styles.previewChipIdle,
                    ]}
                  >
                    <Ionicons
                      name="map-outline"
                      size={12}
                      color={selectedRole === 'seeker' ? Colors.accent : Colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.seekerPreviewChipText,
                        selectedRole !== 'seeker' && styles.previewChipIdleText,
                      ]}
                    >
                      Live Map
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.seekerPreviewChip,
                      selectedRole !== 'seeker' && styles.previewChipIdle,
                    ]}
                  >
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={12}
                      color={selectedRole === 'seeker' ? Colors.accent : Colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.seekerPreviewChipText,
                        selectedRole !== 'seeker' && styles.previewChipIdleText,
                      ]}
                    >
                      Verified Workers
                    </Text>
                  </View>
                </View>
              </ScalePressable>

              {/* Skilled Worker — Crisp White Unselected, Carbon-Emerald When Selected */}
              <ScalePressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectedRole === 'worker' }}
                haptic="selection"
                pressedScale={MotionScalePress.cardPressedScale}
                onPress={() => {
                  setSelectedRole('worker');
                  setErrorMessage(null);
                }}
                contentStyle={[
                  styles.roleCardWorker,
                  selectedRole === 'worker' && styles.roleCardWorkerActive,
                ]}
              >
                <View style={styles.roleCardTopRow}>
                  <View
                    style={[
                      styles.roleIconBox,
                      selectedRole === 'worker'
                        ? styles.roleIconWorkerActive
                        : styles.roleIconWorkerIdle,
                    ]}
                  >
                    <Ionicons
                      name="construct-outline"
                      size={21}
                      color={
                        selectedRole === 'worker'
                          ? WorkerTheme.headerBg
                          : WorkerTheme.accent
                      }
                    />
                  </View>

                  <View style={styles.roleTitleCol}>
                    <Text
                      style={[
                        styles.roleTitleWorker,
                        selectedRole === 'worker' && styles.roleTitleWorkerActive,
                      ]}
                    >
                      Skilled Worker
                    </Text>
                    <Text
                      style={[
                        styles.roleDescWorker,
                        selectedRole === 'worker' && styles.roleDescWorkerActive,
                      ]}
                    >
                      Receive live dispatch orders for plumbing, electrical, carpentry & more.
                    </Text>
                  </View>

                  {selectedRole === 'worker' ? (
                    <View style={styles.selectedBadgeWorker}>
                      <Ionicons name="checkmark" size={14} color={WorkerTheme.headerBg} />
                    </View>
                  ) : (
                    <View style={styles.unselectedRadio} />
                  )}
                </View>

                <View style={styles.previewChipsRow}>
                  <View
                    style={
                      selectedRole === 'worker'
                        ? styles.workerPreviewChip
                        : styles.previewChipIdle
                    }
                  >
                    <Ionicons
                      name="radio-outline"
                      size={12}
                      color={
                        selectedRole === 'worker'
                          ? WorkerTheme.dockActiveTint
                          : Colors.textSecondary
                      }
                    />
                    <Text
                      style={
                        selectedRole === 'worker'
                          ? styles.workerPreviewChipText
                          : styles.previewChipIdleText
                      }
                    >
                      Dispatch Feed
                    </Text>
                  </View>
                  <View
                    style={
                      selectedRole === 'worker'
                        ? styles.workerPreviewChip
                        : styles.previewChipIdle
                    }
                  >
                    <Ionicons
                      name="flash-outline"
                      size={12}
                      color={
                        selectedRole === 'worker'
                          ? WorkerTheme.dockActiveTint
                          : Colors.textSecondary
                      }
                    />
                    <Text
                      style={
                        selectedRole === 'worker'
                          ? styles.workerPreviewChipText
                          : styles.previewChipIdleText
                      }
                    >
                      Online Toggle
                    </Text>
                  </View>
                  <View
                    style={
                      selectedRole === 'worker'
                        ? styles.workerPreviewChipAmber
                        : styles.previewChipIdle
                    }
                  >
                    <Ionicons
                      name="briefcase-outline"
                      size={12}
                      color={selectedRole === 'worker' ? '#FBBF24' : Colors.textSecondary}
                    />
                    <Text
                      style={
                        selectedRole === 'worker'
                          ? styles.workerPreviewChipAmberText
                          : styles.previewChipIdleText
                      }
                    >
                      Job Orders
                    </Text>
                  </View>
                </View>
              </ScalePressable>
            </View>
          </StaggerReveal>

          {/* 2. Personal Information Card (Both Seeker & Worker) */}
          <StaggerReveal index={1}>
            <View style={[styles.formCard, isWorker && styles.formCardWorker]}>
              <Text style={styles.cardHeading}>2. Personal Information</Text>
              <Text style={styles.cardSubtext}>
                Required for Barangay Tinago identification and booking coordination.
              </Text>

              <TextInput
                label="Legal / Full Name"
                surface="subtle"
                required
                placeholder="e.g. Juan Dela Cruz"
                value={fullName}
                onChangeText={(text) => {
                  setFullName(text);
                  setErrorMessage(null);
                }}
                autoCapitalize="words"
                containerStyle={styles.fieldGap}
              />

              <View style={styles.twoColRow}>
                <View style={styles.ageCol}>
                  <TextInput
                    label="Age"
                    surface="subtle"
                    required
                    placeholder="e.g. 26"
                    value={age}
                    onChangeText={(text) => {
                      setAge(text.replace(/[^0-9]/g, ''));
                      setErrorMessage(null);
                    }}
                    keyboardType="numeric"
                    maxLength={3}
                    containerStyle={styles.fieldGap}
                  />
                </View>
                <View style={styles.usernameCol}>
                  <TextInput
                    label="Username"
                    surface="subtle"
                    required
                    placeholder="e.g. juan_tinago"
                    value={username}
                    onChangeText={(text) => {
                      setUsername(text);
                      setErrorMessage(null);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    containerStyle={styles.fieldGap}
                  />
                </View>
              </View>

              <TextInput
                label="Mobile Number (+63)"
                surface="subtle"
                required
                placeholder="e.g. 0917 123 4567"
                value={phone}
                onChangeText={(text) => {
                  setPhone(text);
                  setErrorMessage(null);
                }}
                keyboardType="phone-pad"
                helperText="Used by workers or residents to contact you about active bookings"
                containerStyle={styles.lastFieldGap}
              />
            </View>
          </StaggerReveal>

          {/* 3. Worker Trade Details Card (Only when Skilled Worker is selected) */}
          {isWorker ? (
            <StaggerReveal index={2}>
              <View style={[styles.formCard, styles.formCardWorker]}>
                <Text style={styles.cardHeading}>3. Skilled Worker Details</Text>
                <Text style={styles.cardSubtext}>
                  Select your specialties so Barangay Tinago residents can match with you once
                  verified.
                </Text>

                <Text style={styles.fieldLabel}>
                  Trade / Specialty <Text style={styles.requiredAsterisk}>*</Text>
                </Text>

                {loadingCategories ? (
                  <View style={styles.categoriesLoading}>
                    <LoadingIndicator size="small" message="Loading trades..." />
                  </View>
                ) : (
                  <View style={styles.categoryChipsWrap}>
                    {categories.map((cat) => {
                      const isSelected = selectedCategoryIds.includes(cat.id);
                      const iconName = getCategoryIconName(cat.icon, cat.name);
                      return (
                        <Pressable
                          key={cat.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                          onPress={() => toggleCategory(cat.id)}
                          style={[
                            styles.categoryChip,
                            isSelected && styles.categoryChipWorkerActive,
                          ]}
                        >
                          <Ionicons
                            name={iconName}
                            size={15}
                            color={isSelected ? Colors.textInverse : WorkerTheme.accent}
                          />
                          <Text
                            style={[
                              styles.categoryChipText,
                              isSelected && styles.categoryChipTextActive,
                            ]}
                          >
                            {cat.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                <TextInput
                  label="Years of Experience"
                  surface="subtle"
                  placeholder="e.g. 5"
                  value={experienceYears}
                  onChangeText={(text) => {
                    setExperienceYears(text.replace(/[^0-9]/g, ''));
                    setErrorMessage(null);
                  }}
                  keyboardType="numeric"
                  maxLength={2}
                  helperText="Optional — whole number of years"
                  containerStyle={styles.fieldGap}
                />

                <TextInput
                  label="Service Area in Tinago"
                  surface="subtle"
                  placeholder="e.g. Barangay Tinago, Purok 1-4"
                  value={serviceArea}
                  onChangeText={setServiceArea}
                  containerStyle={styles.fieldGap}
                />

                <TextInput
                  label="Short Bio (Optional)"
                  surface="subtle"
                  placeholder="Describe your tools, experience, and repair specialties..."
                  value={bio}
                  onChangeText={setBio}
                  multiline
                  numberOfLines={3}
                  containerStyle={styles.fieldGap}
                />

                <View style={styles.pendingInfoBox}>
                  <Ionicons name="shield-half-outline" size={18} color={WorkerTheme.leadAccent} />
                  <Text style={styles.pendingInfoText}>
                    Your account will start as{' '}
                    <Text style={styles.pendingInfoBold}>Pending Verification</Text>. You can
                    access the Worker Dashboard right away while Barangay Tinago administrators
                    review your credentials.
                  </Text>
                </View>
              </View>
            </StaggerReveal>
          ) : null}

          {/* Role-Reactive Submit CTA */}
          <ScalePressable
            accessibilityRole="button"
            haptic="light"
            disabled={submitting}
            pressedScale={MotionScalePress.cardPressedScale}
            onPress={handleSubmit}
            contentStyle={[
              styles.submitBtn,
              isWorker ? styles.submitBtnWorker : styles.submitBtnSeeker,
              submitting && styles.btnDisabled,
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={Colors.textInverse} />
            ) : (
              <Ionicons
                name={isWorker ? 'construct-outline' : 'checkmark-circle-outline'}
                size={18}
                color={Colors.textInverse}
              />
            )}
            <Text style={styles.submitBtnText}>
              {submitting
                ? 'Setting up your account...'
                : isWorker
                ? 'Complete Worker Registration'
                : 'Continue as Service Seeker'}
            </Text>
          </ScalePressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  screenWorker: {
    backgroundColor: WorkerTheme.canvas,
  },
  scrollContent: {
    flexGrow: 1,
  },
  personaEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  personaEyebrowSeeker: {
    backgroundColor: 'rgba(37, 99, 235, 0.22)',
    borderColor: 'rgba(96, 165, 250, 0.35)',
  },
  personaEyebrowWorker: {
    backgroundColor: WorkerTheme.dockActiveBg,
    borderColor: WorkerTheme.dockActiveBorder,
  },
  personaEyebrowText: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    letterSpacing: 0.6,
  },
  signOutPill: {
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  signOutText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextSubtle,
  },
  signedInPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  signedInText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.heroTextSubtle,
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
    lineHeight: Typography.lineHeights.xs,
  },
  sectionBlock: {
    gap: Spacing.xs + 2,
  },
  sectionHeading: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  sectionSubtext: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
  },
  roleStack: {
    gap: Spacing.sm + 2,
    marginTop: Spacing.xs,
  },
  // Seeker Role Preview Card (Cobalt Marketplace)
  roleCardSeeker: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    padding: Spacing.md + 2,
    gap: Spacing.sm + 2,
    ...Shadows.card,
  },
  roleCardSeekerActive: {
    borderColor: Colors.accent,
    borderWidth: 2,
    backgroundColor: '#F8FBFF',
  },
  roleIconBox: {
    width: 42,
    height: 42,
    borderRadius: BorderRadius.md + 2,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  roleIconSeekerIdle: {
    backgroundColor: Colors.accentLight,
  },
  roleIconSeekerActive: {
    backgroundColor: Colors.accent,
  },
  roleCardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  roleTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  roleTitleSeeker: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  roleDescSeeker: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 17,
  },
  selectedBadgeSeeker: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  selectedBadgeWorker: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: WorkerTheme.accentBright,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  unselectedRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    marginTop: 2,
    flexShrink: 0,
  },
  previewChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  previewChipIdle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  previewChipIdleText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  seekerPreviewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  seekerPreviewChipText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  // Worker Role Preview Card (White Unselected -> Carbon-Emerald Selected)
  roleCardWorker: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    padding: Spacing.md + 2,
    gap: Spacing.sm + 2,
    ...Shadows.card,
  },
  roleCardWorkerActive: {
    backgroundColor: WorkerTheme.headerBg,
    borderColor: WorkerTheme.accentBright,
    borderWidth: 2,
    borderRadius: WorkerTheme.radiusCard,
    ...Shadows.elevated,
  },
  roleIconWorkerIdle: {
    backgroundColor: WorkerTheme.accentLight,
  },
  roleIconWorkerActive: {
    backgroundColor: WorkerTheme.accentBright,
  },
  roleTitleWorker: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  roleTitleWorkerActive: {
    color: Colors.textInverse,
  },
  roleDescWorker: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 17,
  },
  roleDescWorkerActive: {
    color: Colors.heroTextMuted,
  },
  workerPreviewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: WorkerTheme.dockActiveBg,
    borderWidth: 1,
    borderColor: WorkerTheme.dockActiveBorder,
    borderRadius: WorkerTheme.radiusPill,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  workerPreviewChipText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: WorkerTheme.dockActiveTint,
  },
  workerPreviewChipAmber: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(217, 119, 6, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.38)',
    borderRadius: WorkerTheme.radiusPill,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  workerPreviewChipAmberText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: '#FBBF24',
  },
  // Form Cards
  formCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    ...Shadows.card,
  },
  formCardWorker: {
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusCard,
  },
  cardHeading: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  cardSubtext: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
    marginBottom: Spacing.md,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  ageCol: {
    width: 96,
  },
  usernameCol: {
    flex: 1,
  },
  fieldGap: {
    marginBottom: Spacing.md,
  },
  lastFieldGap: {
    marginBottom: 0,
  },
  fieldLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  requiredAsterisk: {
    color: Colors.error,
  },
  categoriesLoading: {
    paddingVertical: Spacing.md,
  },
  categoryChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: WorkerTheme.surfaceSubtle,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusPill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  categoryChipWorkerActive: {
    backgroundColor: WorkerTheme.accent,
    borderColor: WorkerTheme.accent,
  },
  categoryChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  categoryChipTextActive: {
    color: Colors.textInverse,
    fontWeight: Typography.weights.semibold,
  },
  pendingInfoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: WorkerTheme.leadLight,
    borderWidth: 1,
    borderColor: WorkerTheme.leadBorder,
    borderRadius: WorkerTheme.radiusTile,
    padding: Spacing.md,
  },
  pendingInfoText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.warningDark,
    lineHeight: 18,
  },
  pendingInfoBold: {
    fontWeight: Typography.weights.bold,
  },
  submitBtn: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderCurve: 'continuous',
  },
  submitBtnSeeker: {
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.lg,
    ...Shadows.glowAccent,
  },
  submitBtnWorker: {
    backgroundColor: WorkerTheme.accent,
    borderRadius: WorkerTheme.radiusTile,
    ...Shadows.elevated,
  },
  submitBtnText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  btnDisabled: {
    opacity: 0.7,
  },
});
