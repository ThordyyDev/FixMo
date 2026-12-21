import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  Header,
  Card,
  Avatar,
  ConfirmBottomSheet,
  StatusBadge,
  TextInput,
  TinagoMapView,
  Button,
  LoadingIndicator,
  ErrorMessage,
  EmptyState,
} from '@/components';
import * as ImagePicker from 'expo-image-picker';
import {
  getVerifiedWorkerById,
  getCategoryIconName,
  createServiceRequest,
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

// Preset schedule options generating safe ISO timestamps
interface SchedulePreset {
  id: string;
  label: string;
  sublabel: string;
  getISO: () => string | null;
}

const SCHEDULE_PRESETS: SchedulePreset[] = [
  {
    id: 'asap',
    label: 'Flexible / ASAP',
    sublabel: 'Earliest available',
    getISO: () => null,
  },
  {
    id: 'today_pm',
    label: 'Today (Afternoon)',
    sublabel: '3:00 PM',
    getISO: () => {
      const d = new Date();
      d.setHours(15, 0, 0, 0);
      return d.toISOString();
    },
  },
  {
    id: 'tomorrow_am',
    label: 'Tomorrow (Morning)',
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
    label: 'Tomorrow (Afternoon)',
    sublabel: '2:00 PM',
    getISO: () => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(14, 0, 0, 0);
      return d.toISOString();
    },
  },
  {
    id: 'next_day_am',
    label: 'In 2 Days',
    sublabel: '9:00 AM',
    getISO: () => {
      const d = new Date();
      d.setDate(d.getDate() + 2);
      d.setHours(9, 0, 0, 0);
      return d.toISOString();
    },
  },
];

// Demo sample repair images for defense and testing
const SAMPLE_PHOTOS = [
  {
    id: 'pvc-leak',
    label: 'Kitchen PVC Pipe Leak Photo',
    path: 'samples/tinago_pvc_leak_2026.jpg',
    category: 'Plumbing',
    icon: 'water-outline' as const,
  },
  {
    id: 'socket-scorch',
    label: 'Wall Outlet Scorch Photo',
    path: 'samples/tinago_breaker_spark_2026.jpg',
    category: 'Electrical',
    icon: 'flash-outline' as const,
  },
  {
    id: 'cabinet-hinge',
    label: 'Loose Door Hinge Photo',
    path: 'samples/tinago_cabinet_hinge_2026.jpg',
    category: 'Carpentry',
    icon: 'hammer-outline' as const,
  },
];

export default function SeekerRequestServiceScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const params = useLocalSearchParams<{
    workerId?: string;
    categoryId?: string;
    imagePath?: string;
    aiSummary?: string;
  }>();

  // State
  const [worker, setWorker] = useState<WorkerDiscoveryProfile | null>(null);
  const [loadingWorker, setLoadingWorker] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form State
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [description, setDescription] = useState(params.aiSummary || '');
  const [serviceMode, setServiceMode] = useState<ServiceMode>('home_service');
  const [serviceAddress, setServiceAddress] = useState('');
  const [serviceCoords, setServiceCoords] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsStatusNote, setGpsStatusNote] = useState<string | null>(null);
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
  const [contactPhone, setContactPhone] = useState(profile?.phone || '');
  const [selectedSchedulePreset, setSelectedSchedulePreset] = useState<string>('asap');
  const [preferredScheduleISO, setPreferredScheduleISO] = useState<string | null>(null);

  const missingProfilePhone = !profile?.phone?.trim();

  // Photo Attachment State (pre-filled automatically if routed from AI Scan)
  const [attachedPhotoName, setAttachedPhotoName] = useState<string | null>(
    params.imagePath ? 'AI Diagnostic Scan Photo' : null
  );
  const [attachedPhotoPath, setAttachedPhotoPath] = useState<string | null>(
    params.imagePath || null
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [isPhotoPickerOpen, setIsPhotoPickerOpen] = useState(false);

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

  // Fetch verified worker data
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

      if (error) {
        setLoadError(error.message);
      } else if (!data) {
        setLoadError('This worker profile was not found or is no longer verified.');
      } else {
        setWorker(data);

        // Pre-select category if matching param exists and is offered by worker
        const offeredServices = data.services || [];
        if (params.categoryId && offeredServices.some((s) => s.category_id === params.categoryId)) {
          setSelectedCategoryId(params.categoryId);
        } else if (offeredServices.length === 1) {
          // If worker offers exactly 1 service, auto-select it
          setSelectedCategoryId(offeredServices[0].category_id);
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to load worker profile.';
      setLoadError(message);
    } finally {
      setLoadingWorker(false);
    }
  }, [params.workerId, params.categoryId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadWorker();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWorker]);

  // Selected category object
  const selectedService: WorkerService | undefined = useMemo(() => {
    if (!worker?.services) return undefined;
    return worker.services.find((s) => s.category_id === selectedCategoryId);
  }, [worker, selectedCategoryId]);

  // Handle schedule preset change
  const handleSelectSchedulePreset = (preset: SchedulePreset) => {
    setSelectedSchedulePreset(preset.id);
    setPreferredScheduleISO(preset.getISO());
  };

  // Pick real photo from Camera or Gallery and upload to Supabase Storage
  const handlePickRealPhoto = async (source: 'camera' | 'gallery') => {
    if (!user?.id || uploadingPhoto) return;
    setUploadingPhoto(true);
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setErrors((prev) => ({
            ...prev,
            general: 'Camera permission is required to take a repair photo.',
          }));
          return;
        }
      } else {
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
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              quality: 0.75,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.75,
            });

      if (result.canceled || !result.assets?.[0]?.uri) return;
      const asset = result.assets[0];
      const { publicUrl, error: upErr } = await uploadDiagnosticPhoto(
        user.id,
        asset.uri,
        asset.mimeType || 'image/jpeg'
      );
      if (upErr || !publicUrl) {
        setErrors((prev) => ({
          ...prev,
          general: upErr?.message || 'Unable to upload photo right now.',
        }));
        return;
      }

      setAttachedPhotoName(asset.fileName || 'Repair Photo Attached');
      setAttachedPhotoPath(publicUrl);
      setIsPhotoPickerOpen(false);
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Attach a photo sample
  const handleSelectPhoto = (sample: typeof SAMPLE_PHOTOS[0]) => {
    setAttachedPhotoName(sample.label);
    setAttachedPhotoPath(sample.path);
    setIsPhotoPickerOpen(false);
  };

  const handleClearPhoto = () => {
    setAttachedPhotoName(null);
    setAttachedPhotoPath(null);
  };

  // Validate form client-side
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
    if (!trimmedAddress) {
      newErrors.address = 'Please enter your service address or purok in Tinago.';
    } else if (trimmedAddress.length < 5) {
      newErrors.address = 'Service address must be at least 5 characters long.';
    } else if (trimmedAddress.length > 500) {
      newErrors.address = 'Service address cannot exceed 500 characters.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Submit request
  const handleSubmit = async () => {
    if (submitting) return;

    if (!worker) {
      setErrors({ general: 'Worker information is not available.' });
      return;
    }

    if (worker.availability_status !== 'available') {
      setErrors({
        general: 'This worker is currently unavailable and cannot accept service requests at this time.',
      });
      return;
    }

    if (!validateForm()) return;

    setSubmitting(true);
    setErrors({});

    try {
      // Booking phone guard: persist required mobile number to profile before booking
      if (missingProfilePhone) {
        if (!user?.id) {
          setErrors({ general: 'Authentication session expired. Please sign in again.' });
          setSubmitting(false);
          return;
        }
        const phoneCheck = validatePhoneNumber(contactPhone);
        if (!phoneCheck.isValid) {
          setErrors({ phone: phoneCheck.error });
          setSubmitting(false);
          return;
        }
        const { error: phoneSaveError } = await updateProfile(user.id, {
          phone: phoneCheck.normalized,
        });
        if (phoneSaveError) {
          setErrors({ general: phoneSaveError.message });
          setSubmitting(false);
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

      if (error) {
        setErrors({ general: error.message });
        setSubmitting(false);
        return;
      }

      if (data) {
        setIsSuccess(true);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred while submitting your request.';
      setErrors({ general: message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <Header
        title="Request Service"
        subtitle={
          worker ? `Booking with ${worker.full_name || worker.username}` : 'Submit service details'
        }
        onBack={() => router.back()}
      />

      {/* Loading worker state */}
      {loadingWorker && (
        <View style={styles.centerContainer}>
          <LoadingIndicator size="large" message="Loading worker profile..." />
        </View>
      )}

      {/* Load error state */}
      {!loadingWorker && loadError && (
        <View style={styles.centerContainer}>
          <ErrorMessage message={loadError} onRetry={loadWorker} retryText="Try Again" />
        </View>
      )}

      {/* Worker not found */}
      {!loadingWorker && !loadError && !worker && (
        <View style={styles.centerContainer}>
          <EmptyState
            iconName="person-remove-outline"
            title="Worker Not Found"
            description="The requested skilled worker is either unavailable or has not completed official verification."
            actionText="Back to Worker Directory"
            onActionPress={() => router.back()}
          />
        </View>
      )}

      {/* Success State */}
      {!loadingWorker && !loadError && worker && isSuccess && (
        <ScrollView contentContainerStyle={styles.successContainer}>
          <View style={styles.successIconWrapper}>
            <Ionicons name="checkmark-circle" size={64} color={Colors.success} />
          </View>

          <Text style={styles.successTitle}>Service Request Sent!</Text>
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
              <StatusBadge label="Pending Worker Review" status="warning" size="sm" showDot />
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Location</Text>
              <Text style={styles.summaryValue} numberOfLines={1}>
                {serviceAddress}
              </Text>
            </View>

            {preferredScheduleISO ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Schedule</Text>
                <Text style={styles.summaryValue}>
                  {new Date(preferredScheduleISO).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            ) : (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Schedule</Text>
                <Text style={styles.summaryValue}>Flexible / ASAP</Text>
              </View>
            )}

            {attachedPhotoName && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Attached Photo</Text>
                <Text style={styles.summaryValue} numberOfLines={1}>
                  {attachedPhotoName}
                </Text>
              </View>
            )}
          </Card>

          <View style={styles.successActions}>
            <Button
              title="View My Requests"
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => router.replace('/(seeker)/requests')}
            />
            <Button
              title="Back to Worker Directory"
              variant="outline"
              size="md"
              fullWidth
              onPress={() => router.replace('/(seeker)/search')}
              style={{ marginTop: Spacing.sm }}
            />
          </View>
        </ScrollView>
      )}

      {/* Main Request Form */}
      {!loadingWorker && !loadError && worker && !isSuccess && (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.formContent}
        >
          {/* General submission error banner */}
          {errors.general && (
            <ErrorMessage message={errors.general} style={styles.generalErrorBanner} />
          )}

          {/* Worker Unavailable Warning Banner */}
          {worker.availability_status !== 'available' && (
            <View style={styles.unavailableBanner}>
              <Ionicons name="alert-circle" size={20} color={Colors.warningDark} />
              <View style={styles.unavailableTextGroup}>
                <Text style={styles.unavailableTitle}>Worker Unavailable</Text>
                <Text style={styles.unavailableMessage}>
                  {worker.full_name || worker.username} is currently set to unavailable. You
                  cannot submit a service request right now.
                </Text>
              </View>
            </View>
          )}

          {/* Worker Summary Card */}
          <Card variant="outlined" style={styles.workerSummaryCard}>
            <View style={styles.workerSummaryTop}>
              <Avatar
                name={worker.full_name || worker.username}
                size="lg"
                isVerified={worker.verification_status === 'verified'}
              />

              <View style={styles.workerSummaryInfo}>
                <Text style={styles.workerSummaryName} numberOfLines={1}>
                  {worker.full_name || worker.username}
                </Text>
                <Text style={styles.workerSummaryHandle}>@{worker.username}</Text>

                <View style={styles.workerBadgesRow}>
                  <StatusBadge
                    label={worker.availability_status === 'available' ? 'Available' : 'Unavailable'}
                    status={worker.availability_status === 'available' ? 'success' : 'neutral'}
                    size="sm"
                    showDot
                  />
                  <View style={styles.verifiedSmallPill}>
                    <Ionicons name="shield-checkmark" size={11} color={Colors.successDark} />
                    <Text style={styles.verifiedSmallText}>Barangay Verified</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Worker Area & Experience */}
            <View style={styles.workerMetaRow}>
              {worker.experience_years !== null && worker.experience_years !== undefined && (
                <View style={styles.workerMetaItem}>
                  <Ionicons name="ribbon-outline" size={14} color={Colors.textSecondary} />
                  <Text style={styles.workerMetaText}>
                    {worker.experience_years} {worker.experience_years === 1 ? 'yr' : 'yrs'} exp
                  </Text>
                </View>
              )}

              {worker.service_area && (
                <View style={styles.workerMetaItem}>
                  <Ionicons name="location-outline" size={14} color={Colors.textSecondary} />
                  <Text style={styles.workerMetaText} numberOfLines={1}>
                    {worker.service_area}
                  </Text>
                </View>
              )}
            </View>
          </Card>

          {/* Section: Service Category Selection */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                Service Needed <Text style={styles.requiredAsterisk}>*</Text>
              </Text>
              <Text style={styles.sectionSubtitle}>Select the service requested from this worker</Text>
            </View>

            {worker.services && worker.services.length > 0 ? (
              <View style={styles.categoryChipsContainer}>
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
                      accessibilityLabel={`Select ${categoryName}`}
                      onPress={() => {
                        setSelectedCategoryId(service.category_id);
                        if (errors.category) {
                          setErrors((prev) => ({ ...prev, category: undefined }));
                        }
                      }}
                      style={[
                        styles.categorySelectChip,
                        isSelected && styles.categorySelectChipActive,
                      ]}
                    >
                      <Ionicons
                        name={iconName}
                        size={16}
                        color={isSelected ? Colors.textInverse : Colors.accent}
                      />
                      <Text
                        style={[
                          styles.categorySelectChipText,
                          isSelected && styles.categorySelectChipTextActive,
                        ]}
                      >
                        {categoryName}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Text style={styles.noServicesText}>
                This worker has not listed specific service categories yet.
              </Text>
            )}

            {errors.category && <Text style={styles.fieldErrorText}>{errors.category}</Text>}
          </View>

          {/* Section: Service Mode (Home Service vs Visit Technician) */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Service Mode</Text>
            <View style={styles.modeGrid}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setServiceMode('home_service');
                  if (serviceAddress.includes('(Visit Technician)')) {
                    setServiceAddress('');
                  }
                }}
                style={[
                  styles.modeOptionCard,
                  serviceMode === 'home_service' && styles.modeOptionCardActive,
                ]}
              >
                <Ionicons
                  name="home-outline"
                  size={18}
                  color={serviceMode === 'home_service' ? Colors.accent : Colors.textSecondary}
                />
                <Text
                  style={[
                    styles.modeOptionTitle,
                    serviceMode === 'home_service' && styles.modeOptionTitleActive,
                  ]}
                >
                  Home Service
                </Text>
                <Text style={styles.modeOptionSub}>Worker visits you</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setServiceMode('visit_technician');
                  if (!serviceAddress.trim()) {
                    setServiceAddress(
                      `${worker.service_area || 'Barangay Tinago, Cebu City'} (Visit Technician)`
                    );
                  }
                }}
                style={[
                  styles.modeOptionCard,
                  serviceMode === 'visit_technician' && styles.modeOptionCardActive,
                ]}
              >
                <Ionicons
                  name="construct-outline"
                  size={18}
                  color={serviceMode === 'visit_technician' ? Colors.accent : Colors.textSecondary}
                />
                <Text
                  style={[
                    styles.modeOptionTitle,
                    serviceMode === 'visit_technician' && styles.modeOptionTitleActive,
                  ]}
                >
                  Visit Technician
                </Text>
                <Text style={styles.modeOptionSub}>Go to worker shop</Text>
              </Pressable>
            </View>
          </View>

          {/* Section: Problem Description + Compact Attach Photo inside */}
          <View style={styles.section}>
            <TextInput
              label="Problem Description"
              required
              multiline
              numberOfLines={4}
              placeholder="Describe the issue in detail. For example: Kitchen sink PVC pipe is leaking under the cabinet whenever the faucet runs..."
              value={description}
              onChangeText={(text) => {
                setDescription(text);
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              errorText={errors.description}
              helperText={`${description.trim().length} / 2,000 characters (minimum 5)`}
              editable={!submitting && worker.availability_status === 'available'}
            />

            {attachedPhotoName ? (
              <View style={styles.attachedPhotoCard}>
                <View style={styles.attachedPhotoInfo}>
                  <Ionicons name="image" size={20} color={Colors.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.attachedPhotoTitle} numberOfLines={1}>
                      {attachedPhotoName}
                    </Text>
                    <Text style={styles.attachedPhotoStatus}>
                      Photo attached to request
                    </Text>
                  </View>
                </View>
                <View style={styles.attachedPhotoActions}>
                  <Pressable
                    onPress={() => setIsPhotoPickerOpen(true)}
                    style={styles.attachedPhotoActionBtn}
                  >
                    <Text style={styles.attachedPhotoActionText}>Change</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleClearPhoto}
                    style={styles.attachedPhotoActionBtn}
                  >
                    <Text style={[styles.attachedPhotoActionText, { color: Colors.error }]}>
                      Remove
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => setIsPhotoPickerOpen(true)}
                style={styles.compactPhotoStrip}
              >
                <Ionicons name="camera-outline" size={18} color={Colors.accent} />
                <Text style={styles.compactPhotoStripText}>
                  Attach Repair Photo / AI Scan (Optional)
                </Text>
              </Pressable>
            )}
          </View>

          {/* Booking Phone Guard (shown if existing account has no saved phone yet) */}
          {missingProfilePhone ? (
            <View style={styles.phoneGuardCard}>
              <View style={styles.phoneGuardHeader}>
                <Ionicons name="call-outline" size={18} color={Colors.accent} />
                <Text style={styles.phoneGuardTitle}>Mobile Number Required to Book</Text>
              </View>
              <Text style={styles.phoneGuardDesc}>
                Add your mobile number once so your assigned Barangay Tinago worker can reach you before arriving.
              </Text>
              <TextInput
                label="Contact Mobile Number (+63)"
                required
                placeholder="e.g. 0917 123 4567"
                value={contactPhone}
                onChangeText={(text) => {
                  setContactPhone(text);
                  if (errors.phone) {
                    setErrors((prev) => ({ ...prev, phone: undefined }));
                  }
                }}
                keyboardType="phone-pad"
                errorText={errors.phone}
                editable={!submitting && worker.availability_status === 'available'}
              />
            </View>
          ) : null}

          {/* Section: Service Address (Home Service) or Workshop Card (Visit Technician) */}
          {serviceMode === 'visit_technician' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Technician Workshop Location</Text>
              <View style={styles.workshopInfoBox}>
                <Ionicons name="construct" size={18} color={Colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.workshopTitle}>
                    {worker.full_name || worker.username} — Workshop / Meetup
                  </Text>
                  <Text style={styles.workshopSub}>
                    {worker.service_area || 'Barangay Tinago, Cebu City'}
                  </Text>
                </View>
              </View>
              <Text style={styles.sectionSubtitle}>
                Bring your item directly to the technician once your request is accepted.
              </Text>
            </View>
          ) : (
            <View style={styles.section}>
              <View style={styles.addressHeaderRow}>
                <Text style={styles.sectionTitle}>Service Address / Location</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open Barangay Tinago interactive map picker"
                  onPress={() => setIsLocationPickerOpen(true)}
                  hitSlop={8}
                >
                  <Text style={styles.changeMapLink}>Pin on Map ›</Text>
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => setIsLocationPickerOpen(true)}
                style={styles.mapQuickTrigger}
              >
                <Ionicons name="map" size={16} color={Colors.accent} />
                <Text style={styles.mapQuickTriggerText}>
                  {serviceCoords
                    ? 'GPS Pin Locked — Tap to adjust on street map'
                    : 'Tap to pin your house on the Barangay Tinago map'}
                </Text>
                <Ionicons name="chevron-forward" size={15} color={Colors.accent} />
              </Pressable>
              <TextInput
                placeholder="e.g. House #14, Lopez Jaena St., Purok 2, Barangay Tinago"
                value={serviceAddress}
                onChangeText={(text) => {
                  setServiceAddress(text);
                  if (errors.address) {
                    setErrors((prev) => ({ ...prev, address: undefined }));
                  }
                }}
                errorText={errors.address}
                helperText="Pin on the map above or type your exact house # / landmark"
                editable={!submitting && worker.availability_status === 'available'}
                leftIcon={<Ionicons name="location-outline" size={18} color={Colors.textSecondary} />}
              />
            </View>
          )}

          {/* Section: Preferred Schedule (Optional) */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Preferred Schedule (Optional)</Text>
            <Text style={styles.sectionSubtitle}>
              Let the worker know when you are available for service
            </Text>

            <View style={styles.schedulePresetsRow}>
              {SCHEDULE_PRESETS.map((preset) => {
                const isSelected = selectedSchedulePreset === preset.id;
                return (
                  <Pressable
                    key={preset.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Set schedule to ${preset.label}`}
                    onPress={() => handleSelectSchedulePreset(preset)}
                    style={[
                      styles.schedulePresetChip,
                      isSelected && styles.schedulePresetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.schedulePresetLabel,
                        isSelected && styles.schedulePresetLabelActive,
                      ]}
                    >
                      {preset.label}
                    </Text>
                    <Text
                      style={[
                        styles.schedulePresetSublabel,
                        isSelected && styles.schedulePresetSublabelActive,
                      ]}
                    >
                      {preset.sublabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

        </ScrollView>
      )}

      {/* Sticky Bottom Confirm Bar (v5 Mockup) */}
      {!loadingWorker && !loadError && worker && !isSuccess ? (
        <View
          style={[
            styles.stickyFooter,
            { paddingBottom: Math.max(insets.bottom + 10, 14) },
          ]}
        >
          <Button
            title={
              worker.availability_status !== 'available'
                ? 'Worker Currently Unavailable'
                : 'Confirm Service Request'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            disabled={submitting || worker.availability_status !== 'available'}
            onPress={handleSubmit}
            style={styles.confirmPillBtn}
          />
        </View>
      ) : null}

      {/* Photo Picker Modal */}
      <Modal
        visible={isPhotoPickerOpen}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => setIsPhotoPickerOpen(false)}
      >
        <View style={styles.photoModalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIsPhotoPickerOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Dismiss photo picker"
          />
          <View style={[styles.photoModalSheet, { paddingBottom: Math.max(insets.bottom + 16, 28) }]}>
            <View style={styles.photoModalHeader}>
              <Text style={styles.photoModalTitle}>Attach Repair Photo</Text>
              <Pressable onPress={() => setIsPhotoPickerOpen(false)}>
                <Ionicons name="close" size={20} color={Colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={styles.photoModalSub}>
              Take a real photo or choose one from your gallery to help the technician prepare tools:
            </Text>

            <View style={styles.photoModalList}>
              <Button
                title={uploadingPhoto ? 'Uploading Photo...' : 'Take Photo with Camera'}
                variant="primary"
                size="md"
                fullWidth
                loading={uploadingPhoto}
                disabled={uploadingPhoto}
                leftIcon={<Ionicons name="camera-outline" size={18} color={Colors.textInverse} />}
                onPress={() => void handlePickRealPhoto('camera')}
              />
              <Button
                title="Choose from Gallery"
                variant="outline"
                size="md"
                fullWidth
                disabled={uploadingPhoto}
                leftIcon={<Ionicons name="images-outline" size={18} color={Colors.accent} />}
                onPress={() => void handlePickRealPhoto('gallery')}
              />
            </View>

            <Button
              title="Cancel"
              variant="outline"
              size="md"
              fullWidth
              onPress={() => setIsPhotoPickerOpen(false)}
              style={{ marginTop: Spacing.md }}
            />
          </View>
        </View>
      </Modal>
      {/* Real Interactive OpenStreetMap Pin + Live GPS Location Picker */}
      <ConfirmBottomSheet
        visible={isLocationPickerOpen}
        onClose={() => setIsLocationPickerOpen(false)}
        title="Pin Your Location"
        subtitle="Tap anywhere on the real Barangay Tinago street map or use your live GPS."
        confirmLabel="Confirm Pin Location"
        onConfirm={() => setIsLocationPickerOpen(false)}
        cancelLabel="Close"
      >
        <View style={styles.landmarkList}>
          <TinagoMapView
            mode="picker"
            height={220}
            selectedCoords={serviceCoords}
            onSelectCoordinates={async (coords) => {
              setServiceCoords(coords);
              setGpsStatusNote('Resolving street address...');
              const resolved = await reverseGeocodeAddress(coords);
              setServiceAddress(resolved);
              setGpsStatusNote(null);
              if (errors.address) {
                setErrors((prev) => ({ ...prev, address: undefined }));
              }
            }}
          />

          <Button
            title={locatingGps ? 'Detecting GPS...' : 'Use My Current Location (GPS)'}
            variant="primary"
            size="md"
            fullWidth
            loading={locatingGps}
            disabled={locatingGps}
            leftIcon={<Ionicons name="locate" size={16} color={Colors.textInverse} />}
            onPress={async () => {
              setLocatingGps(true);
              setGpsStatusNote(null);
              try {
                const { coords, error: gpsErr } = await requestCurrentCoordinates();
                if (gpsErr || !coords) {
                  setGpsStatusNote(gpsErr || 'Unable to read GPS location.');
                  return;
                }
                setServiceCoords(coords);
                const resolved = await reverseGeocodeAddress(coords);
                setServiceAddress(resolved);
                if (errors.address) {
                  setErrors((prev) => ({ ...prev, address: undefined }));
                }
              } finally {
                setLocatingGps(false);
              }
            }}
          />

          {gpsStatusNote ? (
            <Text style={styles.gpsErrorNote}>{gpsStatusNote}</Text>
          ) : null}

          {serviceAddress ? (
            <View style={styles.selectedAddressPreview}>
              <Ionicons name="location" size={15} color={Colors.accent} />
              <Text style={styles.selectedAddressText} numberOfLines={2}>
                {serviceAddress}
              </Text>
            </View>
          ) : null}

          <View style={styles.purokQuickRow}>
            {TINAGO_PUROK_PINS.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  setServiceCoords({ latitude: item.latitude, longitude: item.longitude });
                  setServiceAddress(item.landmark);
                  if (errors.address) {
                    setErrors((prev) => ({ ...prev, address: undefined }));
                  }
                }}
                style={styles.purokChip}
              >
                <Text style={styles.purokChipText}>{item.zone}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ConfirmBottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  addressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  mapPickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
  },
  mapPickBtnText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  landmarkList: {
    gap: Spacing.xs,
  },
  landmarkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm + 2,
  },
  landmarkBadge: {
    backgroundColor: Colors.accentLight,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  landmarkBadgeText: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  landmarkText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    lineHeight: 17,
  },
  formContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
    gap: Spacing.lg,
  },
  generalErrorBanner: {
    marginBottom: Spacing.xs,
  },
  unavailableBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  unavailableTextGroup: {
    flex: 1,
  },
  unavailableTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.warningDark,
  },
  unavailableMessage: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    marginTop: 2,
    lineHeight: 18,
  },
  workerSummaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    ...Shadows.subtle,
  },
  workerSummaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  workerSummaryInfo: {
    flex: 1,
  },
  workerSummaryName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  workerSummaryHandle: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    fontWeight: Typography.weights.medium,
    marginTop: 1,
  },
  workerBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  verifiedSmallPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.successLight,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
  },
  verifiedSmallText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.successDark,
  },
  workerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.lg,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  workerMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  workerMetaText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  section: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.xs,
    ...Shadows.subtle,
  },
  changeMapLink: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  stickyFooter: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm + 2,
  },
  confirmPillBtn: {
    borderRadius: BorderRadius.full,
  },
  modeGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: 4,
  },
  modeOptionCard: {
    flex: 1,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm + 2,
    gap: 2,
  },
  modeOptionCardActive: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accent,
  },
  modeOptionTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  modeOptionTitleActive: {
    color: Colors.accent,
  },
  modeOptionSub: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  compactPhotoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.accentBorder,
    backgroundColor: '#F8FBFF',
    borderRadius: BorderRadius.lg,
    paddingVertical: 11,
    paddingHorizontal: Spacing.md,
    marginTop: Spacing.xs,
  },
  compactPhotoStripText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  gpsErrorNote: {
    fontSize: Typography.sizes.xs,
    color: Colors.warningDark,
    textAlign: 'center',
  },
  workshopInfoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginTop: 4,
  },
  workshopTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  workshopSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  mapQuickTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    marginBottom: Spacing.xs,
  },
  mapQuickTriggerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  selectedAddressPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.accentLight,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
  },
  selectedAddressText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  purokQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    justifyContent: 'center',
  },
  purokChip: {
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  purokChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  sectionHeaderRow: {
    marginBottom: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  requiredAsterisk: {
    color: Colors.error,
  },
  categoryChipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  categorySelectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  categorySelectChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  categorySelectChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  categorySelectChipTextActive: {
    color: Colors.textInverse,
    fontWeight: Typography.weights.bold,
  },
  noServicesText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    paddingVertical: Spacing.xs,
  },
  fieldErrorText: {
    fontSize: Typography.sizes.xs,
    color: Colors.error,
    fontWeight: Typography.weights.medium,
    marginTop: 4,
  },
  schedulePresetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  schedulePresetChip: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
  },
  schedulePresetChipActive: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentLight,
  },
  schedulePresetLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  schedulePresetLabelActive: {
    color: Colors.accent,
  },
  schedulePresetSublabel: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  schedulePresetSublabelActive: {
    color: Colors.accent,
  },
  photoUploadBox: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    padding: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  photoUploadTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    marginTop: Spacing.xs,
  },
  photoUploadSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  attachedPhotoCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    padding: Spacing.md,
    marginTop: Spacing.xs,
    gap: Spacing.sm,
  },
  attachedPhotoInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  attachedPhotoTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  attachedPhotoStatus: {
    fontSize: Typography.sizes.xxs,
    color: Colors.successDark,
    marginTop: 2,
  },
  attachedPhotoActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.md,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  attachedPhotoActionBtn: {
    paddingVertical: 2,
    paddingHorizontal: Spacing.xs,
  },
  attachedPhotoActionText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  securityNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
  },
  securityNoticeText: {
    flex: 1,
    fontSize: Typography.sizes.xxs,
    color: Colors.successDark,
    lineHeight: 16,
  },
  phoneGuardCard: {
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  phoneGuardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  phoneGuardTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  phoneGuardDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: Spacing.xs,
  },
  submitSection: {
    marginTop: Spacing.sm,
  },
  successContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successIconWrapper: {
    marginBottom: Spacing.md,
    marginTop: Spacing.xl,
  },
  successTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
    lineHeight: 20,
    paddingHorizontal: Spacing.md,
  },
  boldText: {
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  successSummaryCard: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  summaryValue: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semibold,
    maxWidth: '60%',
    textAlign: 'right',
  },
  successActions: {
    width: '100%',
    marginTop: Spacing.xl,
  },
  photoModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  photoModalSheet: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    padding: Spacing.lg,
    maxHeight: '85%',
    ...Shadows.elevated,
  },
  photoModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  photoModalTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  photoModalSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  photoModalList: {
    gap: Spacing.sm,
  },
  photoModalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  photoModalIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoModalLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  photoModalCat: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
