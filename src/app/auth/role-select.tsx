import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { Button, LoadingIndicator, TextInput } from '@/components';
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

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Dark Navy Onboarding Banner */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.brandChip}>
                <Ionicons name="construct-outline" size={14} color={Colors.textInverse} />
                <Text style={styles.brandChipText}>FixMo • Barangay Tinago</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={handleSignOut}
                disabled={signingOut}
                style={styles.switchAcctBtn}
              >
                <Text style={styles.switchAcctText}>
                  {signingOut ? 'Signing out...' : 'Sign Out'}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.heroTitle}>Complete Your Account</Text>
            <Text style={styles.heroSubtitle}>
              Choose how you will use FixMo in Barangay Tinago and complete your required profile details.
            </Text>
            {user?.email ? (
              <View style={styles.signedInPill}>
                <Ionicons name="mail-outline" size={13} color="#CBD5E1" />
                <Text style={styles.signedInText} numberOfLines={1}>
                  {user.email}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Error Banner */}
          {errorMessage ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={Colors.error} />
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Role Selection (Seeker or Worker only — never Admin) */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>1. Select Your Role</Text>
            <Text style={styles.sectionSubtext}>
              Your role is fixed to your account for community safety and Barangay accountability.
            </Text>

            <View style={styles.roleCardsRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectedRole === 'seeker' }}
                onPress={() => {
                  setSelectedRole('seeker');
                  setErrorMessage(null);
                }}
                style={[
                  styles.roleCard,
                  selectedRole === 'seeker' && styles.roleCardActive,
                ]}
              >
                <View
                  style={[
                    styles.roleIconBox,
                    selectedRole === 'seeker' && styles.roleIconBoxActive,
                  ]}
                >
                  <Ionicons
                    name="home-outline"
                    size={22}
                    color={selectedRole === 'seeker' ? Colors.textInverse : Colors.accent}
                  />
                </View>
                <Text style={styles.roleTitle}>Service Seeker</Text>
                <Text style={styles.roleDesc}>
                  Resident looking for verified repair workers in Tinago.
                </Text>
                {selectedRole === 'seeker' ? (
                  <View style={styles.selectedCheckBadge}>
                    <Ionicons name="checkmark-circle" size={16} color={Colors.accent} />
                    <Text style={styles.selectedCheckText}>Selected</Text>
                  </View>
                ) : null}
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectedRole === 'worker' }}
                onPress={() => {
                  setSelectedRole('worker');
                  setErrorMessage(null);
                }}
                style={[
                  styles.roleCard,
                  selectedRole === 'worker' && styles.roleCardActive,
                ]}
              >
                <View
                  style={[
                    styles.roleIconBox,
                    selectedRole === 'worker' && styles.roleIconBoxActive,
                  ]}
                >
                  <Ionicons
                    name="construct-outline"
                    size={22}
                    color={selectedRole === 'worker' ? Colors.textInverse : Colors.accent}
                  />
                </View>
                <Text style={styles.roleTitle}>Skilled Worker</Text>
                <Text style={styles.roleDesc}>
                  Technician offering plumbing, electrical, carpentry, or appliance repair.
                </Text>
                {selectedRole === 'worker' ? (
                  <View style={styles.selectedCheckBadge}>
                    <Ionicons name="checkmark-circle" size={16} color={Colors.accent} />
                    <Text style={styles.selectedCheckText}>Selected</Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
          </View>

          {/* Personal Information Card (Both Seeker & Worker) */}
          <View style={styles.formCard}>
            <Text style={styles.cardHeading}>2. Personal Information</Text>
            <Text style={styles.cardSubtext}>
              Required for Barangay Tinago identification and booking coordination.
            </Text>

            <TextInput
              label="Legal / Full Name"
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

          {/* Worker Trade Details Card (Only when Skilled Worker is selected) */}
          {selectedRole === 'worker' ? (
            <View style={styles.formCard}>
              <Text style={styles.cardHeading}>3. Skilled Worker Details</Text>
              <Text style={styles.cardSubtext}>
                Select your specialties so Barangay Tinago residents can match with you once verified.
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
                          isSelected && styles.categoryChipActive,
                        ]}
                      >
                        <Ionicons
                          name={iconName}
                          size={15}
                          color={isSelected ? Colors.textInverse : Colors.accent}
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
                placeholder="e.g. Barangay Tinago, Purok 1-4"
                value={serviceArea}
                onChangeText={setServiceArea}
                containerStyle={styles.fieldGap}
              />

              <TextInput
                label="Short Bio (Optional)"
                placeholder="Describe your tools, experience, and repair specialties..."
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={3}
                containerStyle={styles.fieldGap}
              />

              <View style={styles.pendingInfoBox}>
                <Ionicons name="shield-half-outline" size={18} color={Colors.warningDark} />
                <Text style={styles.pendingInfoText}>
                  Your account will start as{' '}
                  <Text style={styles.pendingInfoBold}>Pending Verification</Text>. You can
                  access the Worker Dashboard right away while Barangay Tinago administrators
                  review your credentials.
                </Text>
              </View>
            </View>
          ) : null}

          <Button
            title={
              submitting
                ? 'Setting up your account...'
                : selectedRole === 'worker'
                ? 'Complete Worker Registration'
                : 'Continue as Service Seeker'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            disabled={submitting}
            onPress={handleSubmit}
            style={styles.submitBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
    gap: Spacing.lg,
  },
  heroCard: {
    backgroundColor: Colors.heroDark,
    borderRadius: BorderRadius.xxl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(37, 99, 235, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.35)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  brandChipText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  switchAcctBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  switchAcctText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: '#93C5FD',
  },
  heroTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroSubtitle: {
    fontSize: Typography.sizes.xs,
    color: '#CBD5E1',
    lineHeight: Typography.lineHeights.sm,
  },
  signedInPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    marginTop: 2,
  },
  signedInText: {
    fontSize: Typography.sizes.xxs,
    color: '#E2E8F0',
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
    gap: Spacing.sm,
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
  roleCardsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  roleCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.xs,
    ...Shadows.subtle,
  },
  roleCardActive: {
    borderColor: Colors.accent,
    backgroundColor: '#F8FBFF',
  },
  roleIconBox: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md + 2,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  roleIconBoxActive: {
    backgroundColor: Colors.accent,
  },
  roleTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  roleDesc: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  selectedCheckBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  selectedCheckText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  formCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    ...Shadows.subtle,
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
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  categoryChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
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
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.md,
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
    borderRadius: BorderRadius.full,
  },
});
