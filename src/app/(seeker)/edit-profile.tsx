import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import {
  BorderRadius,
  Colors,
  Shadows,
  Spacing,
  Typography,
} from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import {
  Avatar,
  Button,
  Card,
  ConfirmBottomSheet,
  FormBottomSheet,
  Header,
  ScalePressable,
  TextInput,
  ToastBanner,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { hapticLight, hapticSelection, hapticSuccess } from '@/utils/haptics';
import {
  updateProfile,
  uploadProfileAvatar,
  validateAge,
  validatePhoneNumber,
} from '@/services';

interface SeekerSnapshot {
  fullName: string;
  age: string;
  phone: string;
}

export default function SeekerEditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, profile, refreshProfile } = useAuth();

  // Form fields
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [baseline, setBaseline] = useState<SeekerSnapshot>({
    fullName: '',
    age: '',
    phone: '',
  });

  // Errors & submission state
  const [formError, setFormError] = useState<string | null>(null);
  const [fullNameError, setFullNameError] = useState('');
  const [ageError, setAgeError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showDiscardSheet, setShowDiscardSheet] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Avatar upload state
  const [showAvatarSheet, setShowAvatarSheet] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const savingRef = useRef(false);
  const profileRef = useRef(profile);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const syncFromProfile = useCallback(() => {
    const latest = profileRef.current;
    const nextSnapshot: SeekerSnapshot = {
      fullName: latest?.full_name || '',
      age:
        latest?.age !== null && latest?.age !== undefined
          ? String(latest.age)
          : '',
      phone: latest?.phone || '',
    };
    setFullName(nextSnapshot.fullName);
    setAge(nextSnapshot.age);
    setPhone(nextSnapshot.phone);
    setBaseline(nextSnapshot);
    setFormError(null);
    setFullNameError('');
    setAgeError('');
    setPhoneError('');
  }, []);

  useFocusEffect(
    useCallback(() => {
      syncFromProfile();
    }, [syncFromProfile])
  );

  const isDirty = useMemo(() => {
    return (
      fullName.trim() !== baseline.fullName.trim() ||
      age.trim() !== baseline.age.trim() ||
      phone.trim() !== baseline.phone.trim()
    );
  }, [fullName, age, phone, baseline]);

  const handleBack = () => {
    hapticSelection();
    if (isDirty) {
      setShowDiscardSheet(true);
      return;
    }
    router.back();
  };

  const handleOpenAvatarSheet = () => {
    if (uploadingAvatar) return;
    hapticSelection();
    setAvatarError(null);
    setShowAvatarSheet(true);
  };

  const handlePickAvatar = async (source: 'camera' | 'gallery') => {
    if (!user?.id || uploadingAvatar) return;
    hapticLight();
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
      setToastMessage('Profile photo updated');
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
    hapticLight();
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

  const handleSave = async () => {
    if (savingRef.current || !user?.id) return;

    setFormError(null);
    setFullNameError('');
    setAgeError('');
    setPhoneError('');

    const trimmedName = fullName.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setFullNameError('Please enter your full name (at least 2 characters).');
      return;
    }

    const trimmedAge = age.trim();
    let validatedAge: number | null | undefined;
    if (trimmedAge !== '') {
      const ageCheck = validateAge(trimmedAge);
      if (!ageCheck.isValid) {
        setAgeError(ageCheck.error || 'Please enter a valid age.');
        return;
      }
      validatedAge = ageCheck.value;
    } else {
      validatedAge = null;
    }

    const trimmedPhone = phone.trim();
    if (!trimmedPhone) {
      setPhoneError('Please enter a PH mobile number so workers can reach you.');
      return;
    }

    const phoneCheck = validatePhoneNumber(trimmedPhone);
    if (!phoneCheck.isValid) {
      setPhoneError(phoneCheck.error || 'Please enter a valid mobile number.');
      return;
    }

    savingRef.current = true;
    setSaving(true);

    try {
      const { error } = await updateProfile(user.id, {
        full_name: trimmedName,
        age: validatedAge,
        phone: phoneCheck.normalized,
      });

      if (!isMountedRef.current) return;

      if (error) {
        setFormError(error.message);
        return;
      }

      const savedSnapshot: SeekerSnapshot = {
        fullName: trimmedName,
        age: validatedAge !== null && validatedAge !== undefined ? String(validatedAge) : '',
        phone: phoneCheck.normalized,
      };
      setFullName(savedSnapshot.fullName);
      setAge(savedSnapshot.age);
      setPhone(savedSnapshot.phone);
      setBaseline(savedSnapshot);

      await refreshProfile();
      if (!isMountedRef.current) return;
      hapticSuccess();
      setToastMessage('Profile updated');
    } finally {
      savingRef.current = false;
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  };

  const displayName =
    fullName.trim() ||
    profile?.full_name ||
    profile?.username ||
    user?.user_metadata?.username ||
    (user?.email ? user.email.split('@')[0] : 'Resident');

  const usernameHandle = profile?.username
    ? `@${profile.username}`
    : user?.user_metadata?.username
    ? `@${user.user_metadata.username}`
    : '@resident';

  const displayEmail = user?.email || 'Not linked';
  const avatarSource = profile?.avatar_url ? { uri: profile.avatar_url } : undefined;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <StatusBar style="dark" />
      <Header
        title="Edit Profile"
        backButtonStyle="circle"
        showBorder
        onBack={handleBack}
      />

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Centered Profile Photo Block */}
          <View style={styles.avatarSection}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
              disabled={uploadingAvatar}
              onPress={handleOpenAvatarSheet}
              style={({ pressed }) => [
                styles.avatarTouchable,
                pressed && styles.pressedFade,
              ]}
            >
              <View style={styles.avatarRing}>
                <Avatar name={displayName} size="xl" source={avatarSource} />
                {uploadingAvatar ? (
                  <View style={styles.avatarLoadingOverlay}>
                    <ActivityIndicator size="small" color={Colors.textInverse} />
                  </View>
                ) : null}
              </View>
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={14} color={Colors.textInverse} />
              </View>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change Photo"
              disabled={uploadingAvatar}
              hitSlop={10}
              onPress={handleOpenAvatarSheet}
              style={({ pressed }) => [
                styles.changePhotoPill,
                pressed && styles.pressedFade,
              ]}
            >
              <Ionicons name="camera-outline" size={14} color={Colors.accent} />
              <Text style={styles.changePhotoText}>
                {uploadingAvatar ? 'Uploading...' : 'Change Photo'}
              </Text>
            </Pressable>
          </View>

          {formError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={16} color={Colors.error} />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          {/* Section: Personal Information */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionEyebrow}>PERSONAL INFORMATION</Text>
            <Card variant="grouped" padding="lg" style={styles.formCard}>
              <TextInput
                label="Full Name"
                required
                surface="subtle"
                accentScheme="seeker"
                placeholder="e.g. Juan Dela Cruz"
                value={fullName}
                onChangeText={(text) => {
                  setFullName(text);
                  if (fullNameError) setFullNameError('');
                }}
                autoCapitalize="words"
                errorText={fullNameError}
                containerStyle={styles.fieldSpacing}
              />

              <TextInput
                label="Age"
                surface="subtle"
                accentScheme="seeker"
                placeholder="e.g. 28"
                value={age}
                onChangeText={(text) => {
                  setAge(text.replace(/[^0-9]/g, ''));
                  if (ageError) setAgeError('');
                }}
                keyboardType="numeric"
                maxLength={3}
                errorText={ageError}
                containerStyle={styles.fieldSpacing}
              />

              <TextInput
                label="Phone Number"
                required
                surface="subtle"
                accentScheme="seeker"
                placeholder="e.g. 0917 123 4567"
                value={phone}
                onChangeText={(text) => {
                  setPhone(text);
                  if (phoneError) setPhoneError('');
                }}
                keyboardType="phone-pad"
                errorText={phoneError}
                helperText="Workers use this number to coordinate arrival."
                containerStyle={styles.lastFieldSpacing}
              />
            </Card>
          </View>

          {/* Section: Account (Read-Only) */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionEyebrow}>ACCOUNT (READ-ONLY)</Text>
            <Card variant="grouped" padding="none" style={styles.formCard}>
              <View style={styles.readOnlyRow}>
                <View style={styles.readOnlyIconBox}>
                  <Ionicons name="at-outline" size={16} color={Colors.textSecondary} />
                </View>
                <View style={styles.readOnlyCopy}>
                  <Text style={styles.readOnlyLabel}>Username</Text>
                  <Text style={styles.readOnlyValue} numberOfLines={1}>
                    {usernameHandle}
                  </Text>
                </View>
                <Ionicons name="lock-closed-outline" size={14} color={Colors.textTertiary} />
              </View>

              <View style={styles.readOnlyDivider} />

              <View style={styles.readOnlyRow}>
                <View style={styles.readOnlyIconBox}>
                  <Ionicons name="mail-outline" size={16} color={Colors.textSecondary} />
                </View>
                <View style={styles.readOnlyCopy}>
                  <Text style={styles.readOnlyLabel}>Email Address</Text>
                  <Text style={styles.readOnlyValue} numberOfLines={1}>
                    {displayEmail}
                  </Text>
                </View>
                <Ionicons name="lock-closed-outline" size={14} color={Colors.textTertiary} />
              </View>

              <View style={styles.readOnlyDivider} />

              <View style={styles.readOnlyRow}>
                <View style={styles.readOnlyIconBox}>
                  <Ionicons name="location-outline" size={16} color={Colors.textSecondary} />
                </View>
                <View style={styles.readOnlyCopy}>
                  <Text style={styles.readOnlyLabel}>Service Community</Text>
                  <Text style={styles.readOnlyValue} numberOfLines={1}>
                    Barangay Tinago, Cebu City
                  </Text>
                </View>
                <Ionicons name="lock-closed-outline" size={14} color={Colors.textTertiary} />
              </View>
            </Card>
          </View>
        </ScrollView>

        {/* Sticky Bottom Save Footer */}
        <View
          style={[
            styles.stickyFooter,
            { paddingBottom: Math.max(insets.bottom + Spacing.sm, Spacing.lg) },
          ]}
        >
          <Button
            title={saving ? 'Saving...' : 'Save Changes'}
            variant="primary"
            shape="pill"
            size="lg"
            accentScheme="seeker"
            fullWidth
            loading={saving}
            disabled={!isDirty || saving}
            onPress={() => void handleSave()}
          />
        </View>
      </KeyboardAvoidingView>

      {/* Photo Picker Sheet */}
      <FormBottomSheet
        visible={showAvatarSheet}
        accentScheme="seeker"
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
              accessibilityLabel="Remove Photo"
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

      {/* Unsaved Changes Guard */}
      <ConfirmBottomSheet
        visible={showDiscardSheet}
        accentScheme="seeker"
        onClose={() => setShowDiscardSheet(false)}
        title="Discard unsaved changes?"
        subtitle="Your edits have not been saved yet."
        iconName="alert-circle-outline"
        iconTone="warning"
        confirmLabel="Discard"
        confirmVariant="danger"
        onConfirm={() => {
          setShowDiscardSheet(false);
          router.back();
        }}
        cancelLabel="Keep Editing"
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
  safeArea: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  flexOne: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxl,
    gap: Spacing.lg,
  },
  avatarSection: {
    alignItems: 'center',
    paddingBottom: Spacing.xs,
  },
  avatarTouchable: {
    position: 'relative',
  },
  avatarRing: {
    padding: 3,
    borderRadius: BorderRadius.full,
    borderWidth: 2,
    borderColor: Colors.accentBorder,
    backgroundColor: Colors.surface,
    position: 'relative',
    overflow: 'hidden',
    ...Shadows.card,
  },
  avatarLoadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(11, 21, 40, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.accent,
    borderWidth: 2,
    borderColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  changePhotoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.sm + 2,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  changePhotoText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  pressedFade: {
    opacity: 0.82,
  },
  sectionBlock: {
    gap: Spacing.xs,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: Colors.textTertiary,
    letterSpacing: 0.6,
    marginLeft: Spacing.xs,
  },
  formCard: {
    borderRadius: BorderRadius.xl,
    borderColor: Colors.bentoBorder,
    overflow: 'hidden',
  },
  fieldSpacing: {
    marginBottom: Spacing.md,
  },
  lastFieldSpacing: {
    marginBottom: 0,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  readOnlyIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.bentoSubtle,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readOnlyCopy: {
    flex: 1,
    minWidth: 0,
  },
  readOnlyLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textTertiary,
  },
  readOnlyValue: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    marginTop: 1,
  },
  readOnlyDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginLeft: Spacing.lg + 34 + Spacing.md,
  },
  stickyFooter: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    ...Shadows.subtle,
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
  },
  errorBannerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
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
});
