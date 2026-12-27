import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  Header,
  LoadingIndicator,
  StatusBadge,
  TextInput,
  TinagoMapView,
} from '@/components';
import {
  createServiceRequest,
  getCategoryIconName,
  getVerifiedWorkerById,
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
        const offeredServices = data.services || [];
        if (params.categoryId && offeredServices.some((s) => s.category_id === params.categoryId)) {
          setSelectedCategoryId(params.categoryId);
        } else if (offeredServices.length === 1) {
          setSelectedCategoryId(offeredServices[0].category_id);
        }
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load worker profile.');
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

  const selectedService: WorkerService | undefined = useMemo(() => {
    if (!worker?.services) return undefined;
    return worker.services.find((s) => s.category_id === selectedCategoryId);
  }, [worker, selectedCategoryId]);

  const handleSelectSchedulePreset = (preset: SchedulePreset) => {
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync().catch(() => {});
    }
    setSelectedSchedulePreset(preset.id);
    setPreferredScheduleISO(preset.getISO());
  };

  const handleUseCurrentGps = async () => {
    if (locatingGps) return;
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setLocatingGps(true);
    setGpsStatusNote(null);
    try {
      const { coords, error: gpsErr } = await requestCurrentCoordinates();
      if (gpsErr || !coords) {
        setGpsStatusNote(gpsErr || 'Unable to detect GPS location.');
        return;
      }
      setServiceCoords(coords);
      setGpsStatusNote('Resolving street address...');
      const resolved = await reverseGeocodeAddress(coords);
      setServiceAddress(resolved);
      setGpsStatusNote(null);
      if (errors.address) {
        setErrors((prev) => ({ ...prev, address: undefined }));
      }
    } finally {
      setLocatingGps(false);
    }
  };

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
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });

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

  const handleClearPhoto = () => {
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
    if (submitting) return;
    if (!worker) {
      setErrors({ general: 'Worker information is not available.' });
      return;
    }
    if (worker.availability_status !== 'available') {
      setErrors({
        general: 'This worker is currently unavailable and cannot accept service requests.',
      });
      return;
    }
    if (!validateForm()) return;

    setSubmitting(true);
    setErrors({});

    try {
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
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        setIsSuccess(true);
      }
    } catch (err: unknown) {
      setErrors({
        general:
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred while submitting your request.',
      });
    } finally {
      setSubmitting(false);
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
      </SafeAreaView>
    );
  }

  const workerDisplayName = worker.full_name || worker.username;
  const mapHeight = 250 + insets.top;

  return (
    <View style={styles.mapScreenRoot}>
      <StatusBar style="dark" />

      {/* Top Edge-to-Edge Interactive Map (inDrive / MoveIT Style) */}
      <View style={[styles.mapHeroWrap, { height: mapHeight }]}>
        <TinagoMapView
          mode="picker"
          fullBleed
          height={mapHeight}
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
          <View
            style={[
              styles.floatingPinDot,
              { backgroundColor: serviceCoords ? Colors.success : Colors.accent },
            ]}
          />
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
        <View style={styles.dragHandleWrap}>
          <View style={styles.dragHandle} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.sheetScrollContent}
        >
          {errors.general ? (
            <ErrorMessage message={errors.general} style={{ marginBottom: Spacing.md }} />
          ) : null}

          {worker.availability_status !== 'available' ? (
            <View style={styles.unavailableBanner}>
              <Ionicons name="alert-circle" size={18} color={Colors.warningDark} />
              <Text style={styles.unavailableMessage}>
                {workerDisplayName} is currently unavailable and cannot accept requests right now.
              </Text>
            </View>
          ) : null}

          {/* Row 1: Compact Worker Strip + Mode Segmented Control */}
          <View style={styles.workerHeaderStrip}>
            <Avatar
              name={workerDisplayName}
              size="md"
              isVerified={worker.verification_status === 'verified'}
            />
            <View style={styles.workerHeaderMeta}>
              <Text style={styles.workerName} numberOfLines={1}>
                {workerDisplayName}
              </Text>
              <Text style={styles.workerSub} numberOfLines={1}>
                {worker.experience_years ? `${worker.experience_years} yrs exp • ` : ''}
                Barangay Tinago
              </Text>
            </View>
            <StatusBadge
              label={worker.availability_status === 'available' ? 'Available' : 'Busy'}
              status={worker.availability_status === 'available' ? 'success' : 'neutral'}
              size="sm"
              showDot
            />
          </View>

          {/* Service Mode Segmented Pill */}
          <View style={styles.modeSegmented}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setServiceMode('home_service');
                if (serviceAddress.includes('(Visit Technician)')) {
                  setServiceAddress('');
                }
              }}
              style={[
                styles.modeSegBtn,
                serviceMode === 'home_service' && styles.modeSegBtnActive,
              ]}
            >
              <Ionicons
                name="home-outline"
                size={15}
                color={serviceMode === 'home_service' ? Colors.accent : Colors.textSecondary}
              />
              <Text
                style={[
                  styles.modeSegText,
                  serviceMode === 'home_service' && styles.modeSegTextActive,
                ]}
              >
                Home Service
              </Text>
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
                styles.modeSegBtn,
                serviceMode === 'visit_technician' && styles.modeSegBtnActive,
              ]}
            >
              <Ionicons
                name="construct-outline"
                size={15}
                color={serviceMode === 'visit_technician' ? Colors.accent : Colors.textSecondary}
              />
              <Text
                style={[
                  styles.modeSegText,
                  serviceMode === 'visit_technician' && styles.modeSegTextActive,
                ]}
              >
                Visit Technician
              </Text>
            </Pressable>
          </View>

          <View style={styles.sheetDivider} />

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
                placeholder="House #, street, or landmark in Tinago..."
                value={serviceAddress}
                onChangeText={(text) => {
                  setServiceAddress(text);
                  if (errors.address) setErrors((prev) => ({ ...prev, address: undefined }));
                }}
                errorText={errors.address}
                editable={!submitting && worker.availability_status === 'available'}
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

          <View style={styles.sheetDivider} />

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
              editable={!submitting && worker.availability_status === 'available'}
            />

            {/* Compact Inline Photo Attachment Row */}
            {attachedPhotoName ? (
              <View style={styles.attachedPhotoRow}>
                <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                <Text style={styles.attachedPhotoLabel} numberOfLines={1}>
                  {attachedPhotoName}
                </Text>
                <Pressable onPress={handleClearPhoto} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => setIsPhotoPickerOpen(true)}
                style={styles.attachPhotoStrip}
              >
                <Ionicons name="camera-outline" size={16} color={Colors.accent} />
                <Text style={styles.attachPhotoText}>Attach repair photo (Optional)</Text>
                <Ionicons name="chevron-forward" size={15} color={Colors.textTertiary} />
              </Pressable>
            )}
          </View>

          {missingProfilePhone ? (
            <>
              <View style={styles.sheetDivider} />
              <View style={styles.flatSection}>
                <Text style={styles.flatLabel}>
                  Contact Mobile Number (+63) <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <TextInput
                  placeholder="e.g. 0917 123 4567"
                  value={contactPhone}
                  onChangeText={(text) => {
                    setContactPhone(text);
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  keyboardType="phone-pad"
                  errorText={errors.phone}
                  editable={!submitting && worker.availability_status === 'available'}
                />
              </View>
            </>
          ) : null}

          <View style={styles.sheetDivider} />

          {/* Row 4: Preferred Schedule Horizontal Pills */}
          <View style={styles.flatSection}>
            <Text style={styles.flatLabel}>Preferred Schedule</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scheduleChipsRow}
            >
              {SCHEDULE_PRESETS.map((preset) => {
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
              worker.availability_status !== 'available'
                ? 'Worker Unavailable'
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
      </KeyboardAvoidingView>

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
          />
          <View
            style={[
              styles.photoModalSheet,
              { paddingBottom: Math.max(insets.bottom + 16, 28) },
            ]}
          >
            <View style={styles.photoModalHeader}>
              <Text style={styles.photoModalTitle}>Attach Repair Photo</Text>
              <Pressable onPress={() => setIsPhotoPickerOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={20} color={Colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.photoModalSub}>
              Take a photo or pick one from your gallery to help the technician prepare tools.
            </Text>
            <View style={styles.photoModalActions}>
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
          </View>
        </View>
      </Modal>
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
    backgroundColor: '#EEF2F6',
  },
  floatingCircleBtn: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  floatingPinPill: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    maxWidth: '62%',
    ...Shadows.card,
  },
  floatingPinDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  floatingPinPillText: {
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
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.elevated,
  },
  sheetOuter: {
    flex: 1,
    marginTop: -22,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderCurve: 'continuous',
    ...Shadows.elevated,
  },
  dragHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  sheetScrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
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
  },
  modeSegmented: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: 4,
    gap: 4,
  },
  modeSegBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: BorderRadius.md,
    borderCurve: 'continuous',
  },
  modeSegBtnActive: {
    backgroundColor: Colors.surface,
    ...Shadows.subtle,
  },
  modeSegText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  modeSegTextActive: {
    color: Colors.textPrimary,
    fontWeight: Typography.weights.bold,
  },
  sheetDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: Spacing.md,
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
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  categoryChipActive: {
    backgroundColor: Colors.accent,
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
    minHeight: 74,
    paddingTop: Spacing.sm,
  },
  attachPhotoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background,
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
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  attachedPhotoLabel: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.successDark,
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
  },
  scheduleChipSubActive: {
    color: Colors.accent,
  },
  unavailableBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.warningLight,
    borderRadius: BorderRadius.lg,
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
  confirmPillBtn: {
    borderRadius: BorderRadius.full,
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
    fontWeight: Typography.weights.medium,
  },
  summaryValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semibold,
  },
  successActions: {
    width: '100%',
    marginTop: Spacing.sm,
  },
  photoModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 21, 40, 0.48)',
    justifyContent: 'flex-end',
  },
  photoModalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderCurve: 'continuous',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  photoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  photoModalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  photoModalSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  photoModalActions: {
    gap: Spacing.sm,
  },
});
