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
  WorkerTheme,
} from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import {
  Avatar,
  Button,
  Card,
  ConfirmBottomSheet,
  ErrorMessage,
  FormBottomSheet,
  Header,
  LoadingIndicator,
  ScalePressable,
  StatusBadge,
  TextInput,
  ToastBanner,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { hapticLight, hapticSelection, hapticSuccess } from '@/utils/haptics';
import {
  createWorkerProfile,
  getWorkerProfile,
  updateProfile,
  updateWorkerProfile,
  uploadProfileAvatar,
  validateAge,
  validateExperienceYears,
  validatePhoneNumber,
} from '@/services';
import {
  WorkerAvailabilityStatus,
  WorkerProfile,
  WorkerVerificationStatus,
} from '@/types';

const BIO_MAX_LENGTH = 240;

interface WorkerEditSnapshot {
  fullName: string;
  age: string;
  phone: string;
  bio: string;
  experienceYears: string;
  serviceArea: string;
  availabilityStatus: WorkerAvailabilityStatus;
}

const getVerificationBadge = (status?: WorkerVerificationStatus) => {
  switch (status) {
    case 'verified':
      return { label: 'Verified', status: 'success' as const };
    case 'rejected':
      return { label: 'Rejected', status: 'error' as const };
    case 'suspended':
      return { label: 'Suspended', status: 'error' as const };
    case 'pending':
    default:
      return { label: 'Pending Verification', status: 'warning' as const };
  }
};

export default function WorkerEditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, profile, refreshProfile } = useAuth();

  // Remote worker profile state
  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [loadingWorker, setLoadingWorker] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Personal fields
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');

  // Technician fields
  const [bio, setBio] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [availabilityStatus, setAvailabilityStatus] =
    useState<WorkerAvailabilityStatus>('available');

  // Dirty-state baseline
  const [baseline, setBaseline] = useState<WorkerEditSnapshot>({
    fullName: '',
    age: '',
    phone: '',
    bio: '',
    experienceYears: '',
    serviceArea: '',
    availabilityStatus: 'available',
  });

  // Validation & feedback
  const [formError, setFormError] = useState<string | null>(null);
  const [fullNameError, setFullNameError] = useState('');
  const [ageError, setAgeError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [experienceError, setExperienceError] = useState('');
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

  const loadFormData = useCallback(async () => {
    const userId = user?.id;
    const latest = profileRef.current;
    const baseFullName = latest?.full_name || '';
    const baseAge =
      latest?.age !== null && latest?.age !== undefined
        ? String(latest.age)
        : '';
    const basePhone = latest?.phone || '';

    if (!userId) {
      if (isMountedRef.current) setLoadingWorker(false);
      return;
    }

    setLoadingWorker(true);
    setLoadError(null);

    const { data, error } = await getWorkerProfile(userId);
    if (!isMountedRef.current) return;

    if (error) {
      setLoadError(error.message);
      setLoadingWorker(false);
      return;
    }

    setWorkerProfile(data);

    const nextSnapshot: WorkerEditSnapshot = {
      fullName: baseFullName,
      age: baseAge,
      phone: basePhone,
      bio: data?.bio || '',
      experienceYears:
        data?.experience_years !== null && data?.experience_years !== undefined
          ? String(data.experience_years)
          : '',
      serviceArea: data?.service_area || 'Barangay Tinago, Cebu City',
      availabilityStatus: data?.availability_status || 'available',
    };

    setFullName(nextSnapshot.fullName);
    setAge(nextSnapshot.age);
    setPhone(nextSnapshot.phone);
    setBio(nextSnapshot.bio);
    setExperienceYears(nextSnapshot.experienceYears);
    setServiceArea(nextSnapshot.serviceArea);
    setAvailabilityStatus(nextSnapshot.availabilityStatus);
    setBaseline(nextSnapshot);

    setFormError(null);
    setFullNameError('');
    setAgeError('');
    setPhoneError('');
    setExperienceError('');
    setLoadingWorker(false);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadFormData();
    }, [loadFormData])
  );

  const isWorkerVerified = workerProfile?.verification_status === 'verified';
  const verificationBadge = getVerificationBadge(workerProfile?.verification_status);

  const isDirty = useMemo(() => {
    return (
      fullName.trim() !== baseline.fullName.trim() ||
      age.trim() !== baseline.age.trim() ||
      phone.trim() !== baseline.phone.trim() ||
      bio.trim() !== baseline.bio.trim() ||
      experienceYears.trim() !== baseline.experienceYears.trim() ||
      serviceArea.trim() !== baseline.serviceArea.trim() ||
      availabilityStatus !== baseline.availabilityStatus
    );
  }, [
    fullName,
    age,
    phone,
    bio,
    experienceYears,
    serviceArea,
    availabilityStatus,
    baseline,
  ]);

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
      if (source === 'camera') {
        if (Platform.OS === 'web') {
          setAvatarError(
            'Camera capture is only available on mobile devices. Please choose from gallery.'
          );
          return;
        }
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

      const pickerOptions: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      };

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(pickerOptions)
          : await ImagePicker.launchImageLibraryAsync(pickerOptions);

      if (result.canceled || !result.assets?.[0]?.uri) {
        return;
      }

      setShowAvatarSheet(false);
      setUploadingAvatar(true);

      const { error } = await uploadProfileAvatar(user.id, result.assets[0].uri);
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
        err instanceof Error ? err.message : 'Unable to update profile photo.'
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
    setAvatarError(null);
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
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      setAvatarError(
        err instanceof Error ? err.message : 'Unable to remove profile photo.'
      );
      setShowAvatarSheet(true);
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
    setExperienceError('');

    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      setFullNameError('Please enter your full name (at least 2 characters).');
      return;
    }

    const trimmedAge = age.trim();
    let validatedAge: number | null = null;
    if (trimmedAge !== '') {
      const ageCheck = validateAge(trimmedAge);
      if (!ageCheck.isValid) {
        setAgeError(ageCheck.error || 'Please enter a valid age.');
        return;
      }
      validatedAge = ageCheck.value;
    }

    const trimmedPhone = phone.trim();
    if (!trimmedPhone) {
      setPhoneError('Please enter a valid PH mobile number.');
      return;
    }

    const phoneCheck = validatePhoneNumber(trimmedPhone);
    if (!phoneCheck.isValid) {
      setPhoneError(phoneCheck.error || 'Please enter a valid PH mobile number.');
      return;
    }

    const expValidation = validateExperienceYears(experienceYears);
    if (!expValidation.isValid) {
      setExperienceError(expValidation.error || 'Invalid experience years.');
      return;
    }

    savingRef.current = true;
    setSaving(true);

    try {
      const profileRes = await updateProfile(user.id, {
        full_name: cleanName,
        age: validatedAge,
        phone: phoneCheck.normalized,
      });

      if (!isMountedRef.current) return;
      if (profileRes.error) {
        setFormError(profileRes.error.message);
        return;
      }

      const nextAvailability: WorkerAvailabilityStatus =
        workerProfile && !isWorkerVerified
          ? workerProfile.availability_status
          : availabilityStatus;

      const wpPayload = {
        bio: bio.trim() || null,
        experience_years: expValidation.value,
        service_area: serviceArea.trim() || null,
        availability_status: nextAvailability,
      };

      const wpRes = workerProfile
        ? await updateWorkerProfile(user.id, wpPayload)
        : await createWorkerProfile(user.id, wpPayload);

      if (!isMountedRef.current) return;
      if (wpRes.error) {
        setFormError(wpRes.error.message);
        return;
      }

      if (wpRes.data) {
        setWorkerProfile(wpRes.data);
      }

      const savedSnapshot: WorkerEditSnapshot = {
        fullName: cleanName,
        age: validatedAge !== null ? String(validatedAge) : '',
        phone: phoneCheck.normalized,
        bio: bio.trim(),
        experienceYears:
          expValidation.value !== null && expValidation.value !== undefined
            ? String(expValidation.value)
            : '',
        serviceArea: serviceArea.trim(),
        availabilityStatus: nextAvailability,
      };

      setFullName(savedSnapshot.fullName);
      setAge(savedSnapshot.age);
      setPhone(savedSnapshot.phone);
      setBio(savedSnapshot.bio);
      setExperienceYears(savedSnapshot.experienceYears);
      setServiceArea(savedSnapshot.serviceArea);
      setAvailabilityStatus(savedSnapshot.availabilityStatus);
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
    (user?.email ? user.email.split('@')[0] : 'FixMo Worker');

  const usernameHandle = profile?.username
    ? `@${profile.username}`
    : user?.user_metadata?.username
    ? `@${user.user_metadata.username}`
    : '@worker';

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
          {/* Centered Avatar Block */}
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
              <Ionicons name="camera-outline" size={14} color={WorkerTheme.accent} />
              <Text style={styles.changePhotoText}>
                {uploadingAvatar ? 'Uploading...' : 'Change Photo'}
              </Text>
            </Pressable>
          </View>

          {loadingWorker ? (
            <Card variant="grouped" style={styles.stateCard}>
              <LoadingIndicator
                size="small"
                color={WorkerTheme.accent}
                message="Loading profile details..."
              />
            </Card>
          ) : loadError ? (
            <Card variant="grouped" style={styles.stateCard}>
              <ErrorMessage
                message={loadError}
                onRetry={() => void loadFormData()}
                retryText="Try Again"
              />
            </Card>
          ) : (
            <>
              {formError ? (
                <ErrorMessage message={formError} style={styles.errorBanner} />
              ) : null}

              {/* Section 1: Personal Details */}
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionEyebrow}>PERSONAL DETAILS</Text>
                <Card variant="grouped" padding="lg" style={styles.formCard}>
                  <TextInput
                    label="Full Name"
                    required
                    surface="subtle"
                    accentScheme="worker"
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
                    accentScheme="worker"
                    placeholder="e.g. 32"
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
                    accentScheme="worker"
                    placeholder="e.g. 0917 123 4567"
                    value={phone}
                    onChangeText={(text) => {
                      setPhone(text);
                      if (phoneError) setPhoneError('');
                    }}
                    keyboardType="phone-pad"
                    errorText={phoneError}
                    helperText="Philippine mobile number (+63 or 09 format)"
                    containerStyle={styles.lastFieldSpacing}
                  />
                </Card>
              </View>

              {/* Section 2: Technician Profile */}
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionEyebrow}>TECHNICIAN PROFILE</Text>
                <Card variant="grouped" padding="lg" style={styles.formCard}>
                  <View style={styles.verificationBanner}>
                    <View style={styles.verificationTopRow}>
                      <View style={styles.verificationTitleGroup}>
                        <Ionicons
                          name="shield-checkmark"
                          size={16}
                          color={WorkerTheme.accent}
                        />
                        <Text style={styles.verificationTitle}>Verification Status</Text>
                      </View>
                      <StatusBadge
                        label={verificationBadge.label}
                        status={verificationBadge.status}
                        accentScheme="worker"
                        size="sm"
                        showDot
                      />
                    </View>
                    <Text style={styles.verificationSubtitle}>
                      Managed by Barangay Tinago administration (read-only)
                    </Text>
                  </View>

                  <View style={styles.fieldSpacing}>
                    <View style={styles.bioHeaderRow}>
                      <Text style={styles.controlLabel}>Short Bio</Text>
                      <Text style={styles.charCountText}>
                        {bio.length}/{BIO_MAX_LENGTH}
                      </Text>
                    </View>
                    <TextInput
                      surface="subtle"
                      accentScheme="worker"
                      placeholder="Describe your specialties, background, and trades..."
                      value={bio}
                      onChangeText={setBio}
                      multiline
                      numberOfLines={3}
                      maxLength={BIO_MAX_LENGTH}
                    />
                  </View>

                  <TextInput
                    label="Years of Experience"
                    surface="subtle"
                    accentScheme="worker"
                    placeholder="e.g. 5"
                    value={experienceYears}
                    onChangeText={(val) => {
                      setExperienceYears(val.replace(/[^0-9]/g, ''));
                      if (experienceError) setExperienceError('');
                    }}
                    keyboardType="numeric"
                    maxLength={2}
                    errorText={experienceError}
                    helperText="Whole number of years (0 or greater)"
                    containerStyle={styles.fieldSpacing}
                  />

                  <TextInput
                    label="Service Area"
                    surface="subtle"
                    accentScheme="worker"
                    placeholder="e.g. Barangay Tinago, Purok 1-4"
                    value={serviceArea}
                    onChangeText={setServiceArea}
                    helperText="Puroks or coverage area in Barangay Tinago"
                    containerStyle={styles.fieldSpacing}
                  />

                  <View style={styles.lastFieldSpacing}>
                    <Text style={styles.controlLabel}>Availability</Text>
                    <View style={styles.availabilityRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Set status to Available"
                        accessibilityState={{ disabled: !isWorkerVerified }}
                        disabled={!isWorkerVerified}
                        onPress={() => {
                          if (!isWorkerVerified) return;
                          hapticSelection();
                          setAvailabilityStatus('available');
                        }}
                        style={[
                          styles.availabilityOption,
                          isWorkerVerified &&
                            availabilityStatus === 'available' &&
                            styles.availabilityOptionSelectedAvailable,
                          !isWorkerVerified && styles.availabilityOptionDisabled,
                        ]}
                      >
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color={
                            isWorkerVerified && availabilityStatus === 'available'
                              ? WorkerTheme.accent
                              : Colors.textTertiary
                          }
                        />
                        <Text
                          style={[
                            styles.availabilityOptionText,
                            isWorkerVerified &&
                              availabilityStatus === 'available' &&
                              styles.availabilityOptionTextSelectedAvailable,
                            !isWorkerVerified && styles.availabilityOptionTextDisabled,
                          ]}
                        >
                          Available
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Set status to Unavailable"
                        accessibilityState={{ disabled: !isWorkerVerified }}
                        disabled={!isWorkerVerified}
                        onPress={() => {
                          if (!isWorkerVerified) return;
                          hapticSelection();
                          setAvailabilityStatus('unavailable');
                        }}
                        style={[
                          styles.availabilityOption,
                          isWorkerVerified &&
                            availabilityStatus === 'unavailable' &&
                            styles.availabilityOptionSelectedUnavailable,
                          !isWorkerVerified && styles.availabilityOptionDisabled,
                        ]}
                      >
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={
                            isWorkerVerified && availabilityStatus === 'unavailable'
                              ? Colors.error
                              : Colors.textTertiary
                          }
                        />
                        <Text
                          style={[
                            styles.availabilityOptionText,
                            isWorkerVerified &&
                              availabilityStatus === 'unavailable' &&
                              styles.availabilityOptionTextSelectedUnavailable,
                            !isWorkerVerified && styles.availabilityOptionTextDisabled,
                          ]}
                        >
                          Unavailable
                        </Text>
                      </Pressable>
                    </View>

                    {!isWorkerVerified ? (
                      <View style={styles.unverifiedAvailabilityNotice}>
                        <Ionicons
                          name="shield-half-outline"
                          size={14}
                          color={Colors.warningDark}
                        />
                        <Text style={styles.unverifiedAvailabilityText}>
                          Hidden until verified — Barangay Tinago approval is required before
                          appearing Available.
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </Card>
              </View>

              {/* Section 3: Account (Read-Only) */}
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
                    <Ionicons
                      name="lock-closed-outline"
                      size={14}
                      color={Colors.textTertiary}
                    />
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
                    <Ionicons
                      name="lock-closed-outline"
                      size={14}
                      color={Colors.textTertiary}
                    />
                  </View>
                </Card>
              </View>
            </>
          )}
        </ScrollView>

        {/* Sticky Bottom Emerald Save Footer */}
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
            accentScheme="worker"
            fullWidth
            loading={saving}
            disabled={loadingWorker || Boolean(loadError) || !isDirty || saving}
            onPress={() => void handleSave()}
          />
        </View>
      </KeyboardAvoidingView>

      {/* Avatar Photo Picker Sheet */}
      <FormBottomSheet
        visible={showAvatarSheet}
        accentScheme="worker"
        onClose={() => {
          if (!uploadingAvatar) setShowAvatarSheet(false);
        }}
        title="Profile Photo"
        subtitle="Use a clear photo so Barangay Tinago residents can recognize you."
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
          <ErrorMessage message={avatarError} style={styles.errorBanner} />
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
              <View
                style={[styles.pickerOptionIcon, { backgroundColor: WorkerTheme.headerBg }]}
              >
                <Ionicons name="camera-outline" size={20} color={WorkerTheme.accentBright} />
              </View>
              <View style={styles.pickerOptionCopy}>
                <Text style={styles.pickerOptionTitle}>Take Photo</Text>
                <Text style={styles.pickerOptionSub}>Use your camera for a fresh headshot</Text>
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
            <View
              style={[styles.pickerOptionIcon, { backgroundColor: WorkerTheme.accentLight }]}
            >
              <Ionicons name="images-outline" size={20} color={WorkerTheme.accent} />
            </View>
            <View style={styles.pickerOptionCopy}>
              <Text style={styles.pickerOptionTitle}>Choose from Gallery</Text>
              <Text style={styles.pickerOptionSub}>
                Select an existing photo from your device
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
          </ScalePressable>

          {profile?.avatar_url ? (
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Remove Photo"
              pressedScale={MotionScalePress.cardPressedScale}
              haptic="light"
              onPress={() => void handleRemoveAvatar()}
              contentStyle={[styles.avatarPickerOption, styles.avatarPickerOptionDanger]}
            >
              <View style={[styles.pickerOptionIcon, { backgroundColor: Colors.errorLight }]}>
                <Ionicons name="trash-outline" size={20} color={Colors.error} />
              </View>
              <View style={styles.pickerOptionCopy}>
                <Text style={[styles.pickerOptionTitle, { color: Colors.errorDark }]}>
                  Remove Photo
                </Text>
                <Text style={styles.pickerOptionSub}>Revert to your initials badge</Text>
              </View>
            </ScalePressable>
          ) : null}
        </View>
      </FormBottomSheet>

      {/* Unsaved Changes Guard */}
      <ConfirmBottomSheet
        visible={showDiscardSheet}
        accentScheme="worker"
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
    backgroundColor: WorkerTheme.canvas,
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
    borderColor: WorkerTheme.accentBorder,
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
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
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
    backgroundColor: WorkerTheme.accent,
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
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  changePhotoText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: WorkerTheme.accent,
  },
  pressedFade: {
    opacity: 0.82,
  },
  stateCard: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 140,
    borderRadius: WorkerTheme.radiusCard,
    borderColor: WorkerTheme.border,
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
    borderRadius: WorkerTheme.radiusCard,
    borderColor: WorkerTheme.border,
    overflow: 'hidden',
  },
  verificationBanner: {
    backgroundColor: WorkerTheme.surfaceSubtle,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
  },
  verificationTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  verificationTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  verificationTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  verificationSubtitle: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
  },
  fieldSpacing: {
    marginBottom: Spacing.md,
  },
  lastFieldSpacing: {
    marginBottom: 0,
  },
  bioHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  controlLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  charCountText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.medium,
    color: Colors.textTertiary,
    fontVariant: ['tabular-nums'],
  },
  availabilityRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  availabilityOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    minHeight: 44,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: WorkerTheme.border,
    backgroundColor: WorkerTheme.surfaceSubtle,
  },
  availabilityOptionSelectedAvailable: {
    borderColor: WorkerTheme.accent,
    backgroundColor: WorkerTheme.accentLight,
  },
  availabilityOptionSelectedUnavailable: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorLight,
  },
  availabilityOptionDisabled: {
    opacity: 0.55,
    backgroundColor: Colors.surfaceSecondary,
  },
  availabilityOptionText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  availabilityOptionTextSelectedAvailable: {
    color: WorkerTheme.accent,
  },
  availabilityOptionTextSelectedUnavailable: {
    color: Colors.errorDark,
  },
  availabilityOptionTextDisabled: {
    color: Colors.textTertiary,
  },
  unverifiedAvailabilityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.xs + 2,
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
  },
  unverifiedAvailabilityText: {
    flex: 1,
    fontSize: Typography.sizes.xxs,
    color: Colors.warningDark,
    lineHeight: 15,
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
    backgroundColor: WorkerTheme.surfaceSubtle,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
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
    marginBottom: Spacing.xs,
  },
  avatarPickerOptions: {
    gap: Spacing.sm,
  },
  avatarPickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: WorkerTheme.surfaceSubtle,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusTile,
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
    borderRadius: 12,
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
    marginTop: 1,
  },
});
