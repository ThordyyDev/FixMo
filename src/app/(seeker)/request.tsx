import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  Avatar,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorMessage,
  FormBottomSheet,
  Header,
  ImageLightboxModal,
  LoadingIndicator,
  PulseBeacon,
  QuickProfileData,
  QuickProfileSheet,
  SegmentedControl,
  StatusBadge,
  TextInput,
  TinagoMapView,
} from '@/components';
import { useResponsiveMapHeight } from '@/hooks';
import { hapticLight, hapticSelection, hapticSuccess } from '@/utils/haptics';
import { resolveDiagnosticImageUri } from '@/utils';
import {
  createServiceRequest,
  getCategoryIconName,
  getVerifiedWorkerById,
  getWorkerAvailabilityDisplay,
  requestCurrentCoordinates,
  reverseGeocodeAddress,
  TINAGO_PUROK_PINS,
  updateProfile,
  uploadDiagnosticPhoto,
  validatePhoneNumber,
} from '@/services';
import { useAuth } from '@/contexts/AuthContext';
import {
  ServiceMode,
  WorkerDiscoveryProfile,
  WorkerService,
} from '@/types';

interface SchedulePreset {
  id: string;
  label: string;
  sublabel: string;
  getISO: () => string | null;
}

const SERVICE_MODE_OPTIONS: { key: ServiceMode; label: string }[] = [
  { key: 'home_service', label: 'Home Service' },
  { key: 'visit_technician', label: 'Visit Technician' },
];

const SCHEDULE_PRESETS: SchedulePreset[] = [
  {
    id: 'asap',
    label: 'ASAP',
    sublabel: 'Earliest',
    getISO: () => null,
  },
  {
    id: 'today_pm',
    label: 'Today',
    sublabel: '3:00 PM',
    getISO: () => {
      const d = new Date();
      d.setHours(15, 0, 0, 0);
      return d.toISOString();
    },
  },
  {
    id: 'tomorrow_am',
    label: 'Tomorrow AM',
    sublabel: '9:00 AM',
    getISO: () => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
      return d.toISOString();
    },
  },
  {
    id: 'tomorrow_pm',
    label: 'Tomorrow PM',
    sublabel: '2:00 PM',
    getISO: () => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(14, 0, 0, 0);
      return d.toISOString();
    },
  },
];

export default function SeekerRequestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mapHeight = useResponsiveMapHeight('booking');
  const { user, profile, refreshProfile } = useAuth();
  const params = useLocalSearchParams<{
    workerId?: string;
    categoryId?: string;
    imagePath?: string;
    aiSummary?: string;
  }>();

  // Worker Loading State
  const [worker, setWorker] = useState<WorkerDiscoveryProfile | null>(null);
  const [loadingWorker, setLoadingWorker] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form State
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(params.categoryId || '');
  const [serviceMode, setServiceMode] = useState<ServiceMode>('home_service');
  const [description, setDescription] = useState(params.aiSummary || '');
  const [serviceAddress, setServiceAddress] = useState('');
  const [serviceCoords, setServiceCoords] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsStatusNote, setGpsStatusNote] = useState<string | null>(null);
  const [contactPhone, setContactPhone] = useState(profile?.phone || '');
  const [selectedSchedulePreset, setSelectedSchedulePreset] = useState<string>('asap');
  const [preferredScheduleISO, setPreferredScheduleISO] = useState<string | null>(null);

  const missingProfilePhone = !profile?.phone?.trim();

  // Photo Attachment State
  const [attachedPhotoName, setAttachedPhotoName] = useState<string | null>(
    params.imagePath ? 'AI Diagnostic Scan Photo' : null
  );
  const [attachedPhotoPath, setAttachedPhotoPath] = useState<string | null>(
    params.imagePath || null
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [isPhotoPickerOpen, setIsPhotoPickerOpen] = useState(false);
  const [isPhotoPreviewOpen, setIsPhotoPreviewOpen] = useState(false);
  const [isQuickProfileOpen, setIsQuickProfileOpen] = useState(false);
  const [currentHour, setCurrentHour] = useState<number>(() => new Date().getHours());

  // Validation & Submission State
  const [errors, setErrors] = useState<{
    category?: string;
    description?: string;
    address?: string;
    phone?: string;
    general?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Concurrency & Re-Entry Guards
  const isMountedRef = useRef(true);
  const submittingRef = useRef(false);
  const geocodeReqIdRef = useRef(0);
  const wasSuccessRef = useRef(false);
  const lastSessionKeyRef = useRef<string>(
    `${params.workerId || ''}|${params.categoryId || ''}|${params.aiSummary || ''}|${params.imagePath || ''}`
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Reset form cleanly on focus when booking params change or when returning after a prior success
  useFocusEffect(
    useCallback(() => {
      const hourNow = new Date().getHours();
      setCurrentHour(hourNow);

      const sessionKey = `${params.workerId || ''}|${params.categoryId || ''}|${params.aiSummary || ''}|${params.imagePath || ''}`;
      if (wasSuccessRef.current || lastSessionKeyRef.current !== sessionKey) {
        wasSuccessRef.current = false;
        lastSessionKeyRef.current = sessionKey;
        geocodeReqIdRef.current += 1;
        setIsSuccess(false);
        setSelectedCategoryId(
          params.categoryId ||
            (worker?.services && worker.services.length === 1
              ? worker.services[0].category_id
              : '')
        );
        setServiceMode('home_service');
        setDescription(params.aiSummary || '');
        setServiceAddress('');
        setServiceCoords(null);
        setGpsStatusNote(null);
        setContactPhone(profile?.phone || '');
        setSelectedSchedulePreset('asap');
        setPreferredScheduleISO(null);
        setAttachedPhotoName(params.imagePath ? 'AI Diagnostic Scan Photo' : null);
        setAttachedPhotoPath(params.imagePath || null);
        setErrors({});
      } else if (hourNow >= 15) {
        setSelectedSchedulePreset((prev) => {
          if (prev === 'today_pm') {
            setPreferredScheduleISO(null);
            return 'asap';
          }
          return prev;
        });
      }
    }, [
      params.workerId,
      params.categoryId,
      params.aiSummary,
      params.imagePath,
      profile?.phone,
      worker?.services,
    ])
  );

  const availableSchedulePresets = useMemo(
    () => SCHEDULE_PRESETS.filter((preset) => preset.id !== 'today_pm' || currentHour < 15),
    [currentHour]
  );

  const loadWorker = useCallback(async () => {
    if (!params.workerId) {
      setLoadError('Worker ID is missing. Please select a skilled worker from the directory.');
      setLoadingWorker(false);
      return;
    }

    setLoadingWorker(true);
    setLoadError(null);

    try {
      const { data, error } = await getVerifiedWorkerById(params.workerId);
      if (!isMountedRef.current) return;
      if (error) {
        setLoadError(error.message);
      } else if (!data) {
        setLoadError('This worker profile was not found or is no longer verified.');
      } else {
        setWorker(data);
        const offeredServices = data.services || [];
        if (params.categoryId && offeredServices.some((s) => s.category_id === params.categoryId)) {
          setSelectedCategoryId(params.categoryId);
        } else if (offeredServices.length === 1) {
          setSelectedCategoryId(offeredServices[0].category_id);
        }
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      setLoadError(err instanceof Error ? err.message : 'Unable to load worker profile.');
    } finally {
      if (isMountedRef.current) {
        setLoadingWorker(false);
      }
    }
  }, [params.workerId, params.categoryId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadWorker();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWorker]);

  const selectedService: WorkerService | undefined = useMemo(() => {
    if (!worker?.services) return undefined;
    return worker.services.find((s) => s.category_id === selectedCategoryId);
  }, [worker, selectedCategoryId]);

  const handleServiceModeChange = (nextMode: ServiceMode) => {
    setServiceMode(nextMode);
    if (nextMode === 'home_service') {
      if (serviceAddress.includes('(Visit Technician)')) {
        setServiceAddress('');
      }
    } else if (!serviceAddress.trim()) {
      setServiceAddress(
        `${worker?.service_area || 'Barangay Tinago, Cebu City'} (Visit Technician)`
      );
    }
  };

  const handleSelectSchedulePreset = (preset: SchedulePreset) => {
    hapticSelection();
    setSelectedSchedulePreset(preset.id);
    setPreferredScheduleISO(preset.getISO());
  };

  const handleUseCurrentGps = async () => {
    if (locatingGps) return;
    hapticLight();
    setLocatingGps(true);
    setGpsStatusNote(null);
    const reqId = ++geocodeReqIdRef.current;
    try {
      const { coords, error: gpsErr } = await requestCurrentCoordinates();
      if (!isMountedRef.current || reqId !== geocodeReqIdRef.current) return;
      if (gpsErr || !coords) {
        setGpsStatusNote(gpsErr || 'Unable to detect GPS location.');
        return;
      }
      setServiceCoords(coords);
      setGpsStatusNote('Resolving street address...');
      const resolved = await reverseGeocodeAddress(coords);
      if (!isMountedRef.current || reqId !== geocodeReqIdRef.current) return;
      setServiceAddress(resolved);
      setGpsStatusNote(null);
      if (errors.address) {
        setErrors((prev) => ({ ...prev, address: undefined }));
      }
    } finally {
      if (isMountedRef.current) {
        setLocatingGps(false);
      }
    }
  };

  const handlePickRealPhoto = async (source: 'camera' | 'gallery') => {
    if (!user?.id || uploadingPhoto) return;
    setUploadingPhoto(true);
    try {
      if (source === 'camera') {
        if (Platform.OS === 'web') return;
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setErrors((prev) => ({
            ...prev,
            general: 'Camera permission is required to take a repair photo.',
          }));
          return;
        }
      } else if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setErrors((prev) => ({
            ...prev,
            general: 'Gallery permission is required to choose a repair photo.',
          }));
          return;
        }
      }

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.78 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.78 });

      if (result.canceled || !result.assets?.[0]?.uri) return;
      const asset = result.assets[0];

      let uploadUri = asset.uri;
      let uploadMimeType = 'image/jpeg';
      try {
        const manipulated = await ImageManipulator.manipulateAsync(
          asset.uri,
          [{ resize: { width: 1200 } }],
          { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG }
        );
        if (manipulated.uri) {
          uploadUri = manipulated.uri;
        }
      } catch {
        uploadMimeType = asset.mimeType || 'image/jpeg';
      }

      const { publicUrl, error: upErr } = await uploadDiagnosticPhoto(
        user.id,
        uploadUri,
        uploadMimeType
      );
      if (!isMountedRef.current) return;
      if (upErr || !publicUrl) {
        setErrors((prev) => ({
          ...prev,
          general: upErr?.message || 'Unable to upload photo right now.',
        }));
        return;
      }

      hapticSuccess();
      setAttachedPhotoName(asset.fileName || 'Repair Photo Attached');
      setAttachedPhotoPath(publicUrl);
      setIsPhotoPickerOpen(false);
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      setErrors((prev) => ({
        ...prev,
        general:
          err instanceof Error
            ? err.message
            : 'Unable to attach repair photo right now. Please try again.',
      }));
    } finally {
      if (isMountedRef.current) {
        setUploadingPhoto(false);
      }
    }
  };

  const handleClearPhoto = () => {
    hapticSelection();
    setAttachedPhotoName(null);
    setAttachedPhotoPath(null);
  };

  const validateForm = (): boolean => {
    const newErrors: {
      category?: string;
      description?: string;
      address?: string;
      phone?: string;
      general?: string;
    } = {};

    if (missingProfilePhone) {
      const phoneCheck = validatePhoneNumber(contactPhone);
      if (!phoneCheck.isValid) {
        newErrors.phone =
          phoneCheck.error || 'Please enter a valid PH mobile number so the worker can contact you.';
      }
    }

    if (!selectedCategoryId) {
      newErrors.category = 'Please choose a service category offered by this worker.';
    }

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      newErrors.description = 'Please describe the repair or service needed.';
    } else if (trimmedDesc.length < 5) {
      newErrors.description = 'Description must be at least 5 characters long.';
    } else if (trimmedDesc.length > 2000) {
      newErrors.description = 'Description cannot exceed 2000 characters.';
    }

    const trimmedAddress = serviceAddress.trim();
    if (serviceMode === 'home_service') {
      if (!trimmedAddress) {
        newErrors.address = 'Tap the map or enter your house address / purok in Tinago.';
      } else if (trimmedAddress.length < 5) {
        newErrors.address = 'Service address must be at least 5 characters long.';
      } else if (trimmedAddress.length > 500) {
        newErrors.address = 'Service address cannot exceed 500 characters.';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) return;
    if (!worker) {
      setErrors({ general: 'Worker information is not available.' });
      return;
    }
    const availability = getWorkerAvailabilityDisplay(worker.availability_status);
    if (!availability.isAvailable) {
      setErrors({
        general: 'This worker is currently offline and cannot accept service requests.',
      });
      return;
    }
    if (!validateForm()) return;

    submittingRef.current = true;
    setSubmitting(true);
    setErrors({});

    try {
      if (missingProfilePhone) {
        if (!user?.id) {
          setErrors({ general: 'Authentication session expired. Please sign in again.' });
          return;
        }
        const phoneCheck = validatePhoneNumber(contactPhone);
        if (!phoneCheck.isValid) {
          setErrors({ phone: phoneCheck.error });
          return;
        }
        const { error: phoneSaveError } = await updateProfile(user.id, {
          phone: phoneCheck.normalized,
        });
        if (!isMountedRef.current) return;
        if (phoneSaveError) {
          setErrors({ general: phoneSaveError.message });
          return;
        }
        await refreshProfile();
      }

      const effectiveAddress =
        serviceMode === 'visit_technician' && !serviceAddress.trim()
          ? `${worker.service_area || 'Barangay Tinago, Cebu City'} (Visit Technician)`
          : serviceAddress.trim();

      const { data, error } = await createServiceRequest({
        workerId: worker.worker_id,
        categoryId: selectedCategoryId,
        description: description.trim(),
        serviceAddress: effectiveAddress,
        serviceMode,
        serviceLatitude: serviceCoords?.latitude ?? null,
        serviceLongitude: serviceCoords?.longitude ?? null,
        preferredSchedule: preferredScheduleISO,
        imagePath: attachedPhotoPath,
      });

      if (!isMountedRef.current) return;

      if (error) {
        setErrors({ general: error.message });
        return;
      }

      if (data) {
        hapticSuccess();
        wasSuccessRef.current = true;
        setIsSuccess(true);
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      setErrors({
        general:
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred while submitting your request.',
      });
    } finally {
      submittingRef.current = false;
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  // Loading / Error / Missing / Success states keep clean standard SafeArea layout
  if (loadingWorker || loadError || !worker || isSuccess) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <Header
          title="Request Service"
          subtitle={
            worker ? `Booking with ${worker.full_name || worker.username}` : 'Submit service details'
          }
          onBack={() => router.back()}
        />

        {loadingWorker ? (
          <View style={styles.centerContainer}>
            <LoadingIndicator size="large" message="Loading worker profile..." />
          </View>
        ) : loadError ? (
          <View style={styles.centerContainer}>
            <ErrorMessage message={loadError} onRetry={loadWorker} retryText="Try Again" />
          </View>
        ) : !worker ? (
          <View style={styles.centerContainer}>
            <EmptyState
              iconName="person-remove-outline"
              title="Worker Not Found"
              description="The requested skilled worker is either unavailable or has not completed official verification."
              actionText="Back to Directory"
              onActionPress={() => router.back()}
            />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.successContainer}>
            <View style={styles.successIconWrapper}>
              <Ionicons name="checkmark-circle" size={64} color={Colors.success} />
            </View>

            <Text style={styles.successTitle}>Service Request Sent</Text>
            <Text style={styles.successMessage}>
              Your request has been delivered to{' '}
              <Text style={styles.boldText}>{worker.full_name || worker.username}</Text> for{' '}
              <Text style={styles.boldText}>
                {selectedService?.category?.name || 'the requested service'}
              </Text>
              .
            </Text>

            <Card variant="outlined" style={styles.successSummaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Status</Text>
                <StatusBadge label="Pending Review" status="warning" size="sm" showDot />
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Location</Text>
                <Text style={styles.summaryValue} numberOfLines={1}>
                  {serviceAddress || `${worker.service_area || 'Barangay Tinago'} (Visit)`}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Schedule</Text>
                <Text style={styles.summaryValue}>
                  {preferredScheduleISO
                    ? new Date(preferredScheduleISO).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : 'Flexible / ASAP'}
                </Text>
              </View>
              {attachedPhotoName ? (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Photo</Text>
                  <Text style={styles.summaryValue} numberOfLines={1}>
                    {attachedPhotoName}
                  </Text>
                </View>
              ) : null}
            </Card>

            <View style={styles.successActions}>
              <Button
                title="View My Requests"
                variant="primary"
                size="lg"
                shape="pill"
                fullWidth
                onPress={() => router.replace('/(seeker)/requests')}
              />
              <Button
                title="Back to Worker Directory"
                variant="outline"
                size="md"
                shape="pill"
                fullWidth
                onPress={() => router.replace('/(seeker)/search')}
                style={{ marginTop: Spacing.sm }}
              />
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    );
  }

  const workerDisplayName = worker.full_name || worker.username;
  const workerAvailability = getWorkerAvailabilityDisplay(worker.availability_status);
  const attachedPhotoUri = resolveDiagnosticImageUri(attachedPhotoPath);

  return (
    <View style={styles.mapScreenRoot}>
      <StatusBar style="dark" />

      {/* Top Edge-to-Edge Interactive Map */}
      <View style={[styles.mapHeroWrap, { height: mapHeight }]}>
        <TinagoMapView
          mode="picker"
          fullBleed
          height={mapHeight}
          selectedCoords={serviceCoords}
          onSelectCoordinates={async (coords) => {
            const reqId = ++geocodeReqIdRef.current;
            setServiceCoords(coords);
            setGpsStatusNote('Resolving street address...');
            const resolved = await reverseGeocodeAddress(coords);
            if (!isMountedRef.current || reqId !== geocodeReqIdRef.current) return;
            setServiceAddress(resolved);
            setGpsStatusNote(null);
            if (errors.address) {
              setErrors((prev) => ({ ...prev, address: undefined }));
            }
          }}
        />

        {/* Floating Circular Back Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={[styles.floatingCircleBtn, { top: insets.top + 10, left: Spacing.lg }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
        </Pressable>

        {/* Floating Map Status Pill */}
        <View style={[styles.floatingPinPill, { top: insets.top + 12 }]}>
          <PulseBeacon tone={serviceCoords ? 'success' : 'accent'} size={7} />
          <Text style={styles.floatingPinPillText} numberOfLines={1}>
            {gpsStatusNote
              ? gpsStatusNote
              : serviceCoords
              ? 'Service Pin Locked'
              : 'Tap map to pin location'}
          </Text>
        </View>

        {/* Floating GPS Locate Me Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Use my current GPS location"
          onPress={() => void handleUseCurrentGps()}
          style={[styles.floatingLocateBtn, { bottom: 32, right: Spacing.lg }]}
          hitSlop={8}
        >
          {locatingGps ? (
            <ActivityIndicator size="small" color={Colors.accent} />
          ) : (
            <Ionicons name="navigate" size={20} color={Colors.accent} />
          )}
        </Pressable>
      </View>

      {/* Floating White Bottom Sheet (Zero Card Soup — Clean Hairline Dividers) */}
      <KeyboardAvoidingView
        style={styles.sheetOuter}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.sheetScrollContent}
        >
          {errors.general ? (
            <ErrorMessage message={errors.general} style={{ marginBottom: Spacing.md }} />
          ) : null}

          {!workerAvailability.isAvailable ? (
            <View style={styles.unavailableBanner}>
              <Ionicons name="alert-circle" size={18} color={Colors.warningDark} />
              <Text style={styles.unavailableMessage}>
                {workerDisplayName} is currently offline and cannot accept requests right now.
              </Text>
            </View>
          ) : null}

          {/* Row 1: Compact Worker Strip + Mode Segmented Control */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View quick profile for ${workerDisplayName}`}
            onPress={() => {
              hapticSelection();
              setIsQuickProfileOpen(true);
            }}
            style={({ pressed }) => [styles.workerHeaderStrip, pressed && { opacity: 0.78 }]}
          >
            <Avatar
              name={workerDisplayName}
              source={worker.avatar_url ? { uri: worker.avatar_url } : undefined}
              size="md"
              isVerified={worker.verification_status === 'verified'}
            />
            <View style={styles.workerHeaderMeta}>
              <Text style={styles.workerName} numberOfLines={1}>
                {workerDisplayName}
              </Text>
              <Text style={styles.workerSub} numberOfLines={1}>
                {worker.experience_years ? `${worker.experience_years} yrs exp · ` : ''}
                Barangay Tinago
              </Text>
            </View>
            <StatusBadge
              label={workerAvailability.label}
              status={workerAvailability.isAvailable ? 'success' : 'neutral'}
              size="sm"
              showDot
            />
            <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
          </Pressable>

          <SegmentedControl
            options={SERVICE_MODE_OPTIONS}
            value={serviceMode}
            onChange={handleServiceModeChange}
          />

          <Divider spacing={Spacing.md} />

          {/* Row 2: Service Address / Purok Quick Chips */}
          {serviceMode === 'home_service' ? (
            <View style={styles.flatSection}>
              <View style={styles.flatLabelRow}>
                <Text style={styles.flatLabel}>Service Location</Text>
                <Pressable onPress={() => void handleUseCurrentGps()} hitSlop={8}>
                  <Text style={styles.inlineLink}>Use GPS</Text>
                </Pressable>
              </View>

              <TextInput
                surface="subtle"
                placeholder="House #, street, or landmark in Tinago..."
                value={serviceAddress}
                onChangeText={(text) => {
                  setServiceAddress(text);
                  if (errors.address) setErrors((prev) => ({ ...prev, address: undefined }));
                }}
                errorText={errors.address}
                editable={!submitting && workerAvailability.isAvailable}
                leftIcon={<Ionicons name="location" size={17} color={Colors.accent} />}
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.purokQuickRow}
              >
                {TINAGO_PUROK_PINS.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      hapticSelection();
                      geocodeReqIdRef.current += 1;
                      setGpsStatusNote(null);
                      setServiceCoords({ latitude: item.latitude, longitude: item.longitude });
                      setServiceAddress(item.landmark);
                      if (errors.address) setErrors((prev) => ({ ...prev, address: undefined }));
                    }}
                    style={styles.purokChip}
                  >
                    <Text style={styles.purokChipText}>{item.zone}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : (
            <View style={styles.workshopNotice}>
              <Ionicons name="construct" size={16} color={Colors.accent} />
              <Text style={styles.workshopNoticeText}>
                You will bring your item to {workerDisplayName} in{' '}
                {worker.service_area || 'Barangay Tinago, Cebu City'}.
              </Text>
            </View>
          )}

          <Divider spacing={Spacing.md} />

          {/* Row 3: Service Category + Issue Description + Photo Attachment */}
          <View style={styles.flatSection}>
            <Text style={styles.flatLabel}>
              Service & Repair Details <Text style={styles.requiredAsterisk}>*</Text>
            </Text>

            {worker.services && worker.services.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryChipsRow}
              >
                {worker.services.map((service) => {
                  const isSelected = selectedCategoryId === service.category_id;
                  const categoryName = service.category?.name || 'Service';
                  const iconName = getCategoryIconName(
                    service.category?.icon,
                    service.category?.name
                  );

                  return (
                    <Pressable
                      key={service.id}
                      accessibilityRole="button"
                      onPress={() => {
                        hapticSelection();
                        setSelectedCategoryId(service.category_id);
                        if (errors.category) setErrors((prev) => ({ ...prev, category: undefined }));
                      }}
                      style={[
                        styles.categoryChip,
                        isSelected && styles.categoryChipActive,
                      ]}
                    >
                      <Ionicons
                        name={iconName}
                        size={14}
                        color={isSelected ? Colors.textInverse : Colors.accent}
                      />
                      <Text
                        style={[
                          styles.categoryChipText,
                          isSelected && styles.categoryChipTextActive,
                        ]}
                      >
                        {categoryName}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
            {errors.category ? <Text style={styles.fieldError}>{errors.category}</Text> : null}

            <TextInput
              surface="subtle"
              placeholder="Describe the repair needed (e.g., leaking kitchen sink PVC pipe)..."
              value={description}
              onChangeText={(text) => {
                setDescription(text);
                if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
              }}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              inputStyle={styles.descInput}
              errorText={errors.description}
              editable={!submitting && workerAvailability.isAvailable}
            />

            {/* Compact Inline Photo Attachment Row */}
            {attachedPhotoName ? (
              <View style={styles.attachedPhotoRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Preview attached repair photo"
                  disabled={!attachedPhotoUri}
                  onPress={() => {
                    if (!attachedPhotoUri) return;
                    hapticSelection();
                    setIsPhotoPreviewOpen(true);
                  }}
                  style={({ pressed }) => [
                    styles.attachedPhotoTapArea,
                    pressed && attachedPhotoUri && { opacity: 0.8 },
                  ]}
                >
                  {attachedPhotoUri ? (
                    <View style={styles.attachedPhotoThumbWrap}>
                      <Image
                        source={{ uri: attachedPhotoUri }}
                        style={styles.attachedPhotoThumb}
                        resizeMode="cover"
                      />
                    </View>
                  ) : (
                    <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
                  )}
                  <View style={styles.attachedPhotoCopy}>
                    <Text style={styles.attachedPhotoLabel} numberOfLines={1}>
                      {attachedPhotoName}
                    </Text>
                    {attachedPhotoUri ? (
                      <Text style={styles.attachedPhotoHint} numberOfLines={1}>
                        Tap to preview
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove attached photo"
                  onPress={handleClearPhoto}
                  hitSlop={8}
                >
                  <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  hapticSelection();
                  setIsPhotoPickerOpen(true);
                }}
                style={({ pressed }) => [styles.attachPhotoStrip, pressed && { opacity: 0.78 }]}
              >
                <Ionicons name="camera-outline" size={16} color={Colors.accent} />
                <Text style={styles.attachPhotoText}>Attach repair photo (Optional)</Text>
                <Ionicons name="chevron-forward" size={15} color={Colors.textTertiary} />
              </Pressable>
            )}
          </View>

          {missingProfilePhone ? (
            <>
              <Divider spacing={Spacing.md} />
              <View style={styles.flatSection}>
                <Text style={styles.flatLabel}>
                  Contact Mobile Number (+63) <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <TextInput
                  surface="subtle"
                  placeholder="e.g. 0917 123 4567"
                  value={contactPhone}
                  onChangeText={(text) => {
                    setContactPhone(text);
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  keyboardType="phone-pad"
                  errorText={errors.phone}
                  editable={!submitting && workerAvailability.isAvailable}
                />
              </View>
            </>
          ) : null}

          <Divider spacing={Spacing.md} />

          {/* Row 4: Preferred Schedule Horizontal Pills */}
          <View style={styles.flatSection}>
            <Text style={styles.flatLabel}>Preferred Schedule</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scheduleChipsRow}
            >
              {availableSchedulePresets.map((preset) => {
                const isSelected = selectedSchedulePreset === preset.id;
                return (
                  <Pressable
                    key={preset.id}
                    accessibilityRole="button"
                    onPress={() => handleSelectSchedulePreset(preset)}
                    style={[
                      styles.scheduleChip,
                      isSelected && styles.scheduleChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.scheduleChipTitle,
                        isSelected && styles.scheduleChipTitleActive,
                      ]}
                    >
                      {preset.label}
                    </Text>
                    <Text
                      style={[
                        styles.scheduleChipSub,
                        isSelected && styles.scheduleChipSubActive,
                      ]}
                    >
                      {preset.sublabel}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </ScrollView>

        {/* Sticky Bottom Confirm Bar */}
        <View
          style={[
            styles.stickyFooter,
            { paddingBottom: Math.max(insets.bottom + 10, 14) },
          ]}
        >
          <Button
            title={
              !workerAvailability.isAvailable
                ? 'Worker Offline'
                : 'Confirm Service Request'
            }
            variant="primary"
            size="lg"
            shape="pill"
            fullWidth
            loading={submitting}
            disabled={submitting || !workerAvailability.isAvailable}
            onPress={handleSubmit}
          />
        </View>
      </KeyboardAvoidingView>

      {/* Shared FormBottomSheet Photo Picker (Zero raw Modal) */}
      <FormBottomSheet
        visible={isPhotoPickerOpen}
        onClose={() => {
          if (!uploadingPhoto) setIsPhotoPickerOpen(false);
        }}
        title="Attach Repair Photo"
        subtitle="Take a photo or pick one from your gallery to help the technician prepare tools."
      >
        <View style={styles.photoSheetActions}>
          {Platform.OS !== 'web' ? (
            <Button
              title={uploadingPhoto ? 'Uploading Photo...' : 'Take Photo'}
              variant="primary"
              size="md"
              fullWidth
              loading={uploadingPhoto}
              disabled={uploadingPhoto}
              leftIcon={<Ionicons name="camera-outline" size={18} color={Colors.textInverse} />}
              onPress={() => void handlePickRealPhoto('camera')}
            />
          ) : null}
          <Button
            title={uploadingPhoto && Platform.OS === 'web' ? 'Uploading Photo...' : 'Choose from Gallery'}
            variant={Platform.OS === 'web' ? 'primary' : 'outline'}
            size="md"
            fullWidth
            loading={uploadingPhoto && Platform.OS === 'web'}
            disabled={uploadingPhoto}
            leftIcon={
              <Ionicons
                name="images-outline"
                size={18}
                color={Platform.OS === 'web' ? Colors.textInverse : Colors.accent}
              />
            }
            onPress={() => void handlePickRealPhoto('gallery')}
          />
        </View>
      </FormBottomSheet>

      <ImageLightboxModal
        visible={isPhotoPreviewOpen}
        uri={attachedPhotoUri}
        title={attachedPhotoName || 'Attached Repair Photo'}
        onClose={() => setIsPhotoPreviewOpen(false)}
      />

      <QuickProfileSheet
        visible={isQuickProfileOpen}
        onClose={() => setIsQuickProfileOpen(false)}
        accentScheme="seeker"
        profile={
          {
            role: 'worker',
            name: workerDisplayName,
            subtitle:
              worker.services
                ?.map((s) => s.category?.name)
                .filter(Boolean)
                .join(' · ') ||
              (worker.experience_years ? `${worker.experience_years} yrs exp` : 'Barangay Tinago Worker'),
            avatarUrl: worker.avatar_url,
            isVerified: worker.verification_status === 'verified',
            address: worker.service_area || 'Barangay Tinago, Cebu City',
            bio: worker.bio,
          } satisfies QuickProfileData
        }
        onViewFullProfile={() => {
          setIsQuickProfileOpen(false);
          router.push({
            pathname: '/(seeker)/worker-profile',
            params: { workerId: worker.worker_id },
          });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  mapScreenRoot: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  mapHeroWrap: {
    width: '100%',
    position: 'relative',
    backgroundColor: Colors.surfaceMuted,
  },
  floatingCircleBtn: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  floatingPinPill: {
    position: 'absolute',
    left: 68,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    ...Shadows.card,
  },
  floatingPinPillText: {
    flexShrink: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  floatingLocateBtn: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.elevated,
  },
  sheetOuter: {
    flex: 1,
    marginTop: -22,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    borderCurve: 'continuous',
    ...Shadows.sheet,
  },
  sheetScrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  workerHeaderStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  workerHeaderMeta: {
    flex: 1,
  },
  workerName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  workerSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  flatSection: {
    gap: Spacing.sm,
  },
  flatLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flatLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  requiredAsterisk: {
    color: Colors.error,
  },
  inlineLink: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  purokQuickRow: {
    gap: Spacing.xs,
    paddingTop: 2,
  },
  purokChip: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  purokChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  workshopNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentLight,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
  },
  workshopNoticeText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    lineHeight: 18,
  },
  categoryChipsRow: {
    gap: Spacing.xs,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  categoryChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  categoryChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  categoryChipTextActive: {
    color: Colors.textInverse,
  },
  descInput: {
    minHeight: 88,
    paddingTop: Spacing.sm,
  },
  attachPhotoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
  },
  attachPhotoText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  attachedPhotoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
  },
  attachedPhotoTapArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  attachedPhotoThumbWrap: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.successBorder,
  },
  attachedPhotoThumb: {
    width: '100%',
    height: '100%',
  },
  attachedPhotoCopy: {
    flex: 1,
    minWidth: 0,
  },
  attachedPhotoLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.successDark,
  },
  attachedPhotoHint: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  fieldError: {
    fontSize: Typography.sizes.xs,
    color: Colors.error,
  },
  scheduleChipsRow: {
    gap: Spacing.sm,
  },
  scheduleChip: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    minWidth: 96,
  },
  scheduleChipActive: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accent,
  },
  scheduleChipTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  scheduleChipTitleActive: {
    color: Colors.accent,
  },
  scheduleChipSub: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  scheduleChipSubActive: {
    color: Colors.accent,
  },
  unavailableBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.sm + 2,
    marginBottom: Spacing.md,
  },
  unavailableMessage: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.warningDark,
    lineHeight: 17,
  },
  stickyFooter: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm + 2,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  successContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  successIconWrapper: {
    marginTop: Spacing.lg,
  },
  successTitle: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
  },
  boldText: {
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  successSummaryCard: {
    width: '100%',
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderCurve: 'continuous',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  summaryLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.semibold,
  },
  summaryValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semibold,
    fontVariant: ['tabular-nums'],
  },
  successActions: {
    width: '100%',
    marginTop: Spacing.sm,
  },
  photoSheetActions: {
    gap: Spacing.sm,
  },
});
