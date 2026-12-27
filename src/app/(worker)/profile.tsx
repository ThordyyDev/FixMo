import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'expo-router';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/theme';
import {
  Avatar,
  Button,
  Card,
  ConfirmBottomSheet,
  Divider,
  EmptyState,
  ErrorMessage,
  Header,
  ListItem,
  LoadingIndicator,
  SecondaryButton,
  StatusBadge,
  SupabaseConnectionCard,
  TextInput,
  ToastBanner,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { useFloatingTabClearance } from '@/hooks';
import { hapticSelection, hapticSuccess } from '@/utils/haptics';
import {
  getWorkerProfile,
  createWorkerProfile,
  updateWorkerProfile,
  validateExperienceYears,
  countUploadedWorkerDocuments,
  getWorkerServices,
  addWorkerService,
  updateWorkerService,
  deleteWorkerService,
  getServiceCategories,
  getCategoryIconName,
} from '@/services';
import {
  WorkerProfile,
  WorkerAvailabilityStatus,
  WorkerVerificationStatus,
  WorkerService,
  ServiceCategory,
} from '@/types';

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

export default function WorkerProfileScreen() {
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const tabClearance = useFloatingTabClearance({ hasFabOverhang: false });
  const [signingOut, setSigningOut] = useState(false);

  // Modal & toast states
  const [showWorkerProfileModal, setShowWorkerProfileModal] = useState<boolean>(false);
  const [showServicesModal, setShowServicesModal] = useState<boolean>(false);
  const [infoModal, setInfoModal] = useState<'hotline' | 'about' | null>(null);
  const [showDevTools, setShowDevTools] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Worker profile state
  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Editable profile form state
  const [bio, setBio] = useState<string>('');
  const [experienceYears, setExperienceYears] = useState<string>('');
  const [serviceArea, setServiceArea] = useState<string>('');
  const [availabilityStatus, setAvailabilityStatus] =
    useState<WorkerAvailabilityStatus>('available');

  // Profile submission feedback state
  const [saving, setSaving] = useState<boolean>(false);
  const [experienceError, setExperienceError] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [profileToast, setProfileToast] = useState<string | null>(null);

  // ==================== WORKER SERVICES STATE ====================
  const [workerServices, setWorkerServices] = useState<WorkerService[]>([]);
  const [loadingServices, setLoadingServices] = useState<boolean>(true);
  const [servicesError, setServicesError] = useState<string | null>(null);

  // Available categories from Supabase public.service_categories
  const [availableCategories, setAvailableCategories] = useState<ServiceCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState<boolean>(true);

  // Add Service Form State
  const [isAddingService, setIsAddingService] = useState<boolean>(false);
  const [newServiceCategoryId, setNewServiceCategoryId] = useState<string>('');
  const [newServiceDescription, setNewServiceDescription] = useState<string>('');
  const [addingService, setAddingService] = useState<boolean>(false);
  const [addServiceError, setAddServiceError] = useState<string | null>(null);

  // Edit Service State
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [editingDescription, setEditingDescription] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState<boolean>(false);
  const [editServiceError, setEditServiceError] = useState<string | null>(null);

  // Delete Confirmation State
  const [deletingServiceId, setDeletingServiceId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [servicesToast, setServicesToast] = useState<string | null>(null);

  // Load Worker Profile
  const loadProfile = useCallback(async () => {
    const userId = user?.id;
    if (!userId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);

    const { data, error } = await getWorkerProfile(userId);

    if (error) {
      setLoadError(error.message);
    } else {
      setWorkerProfile(data);
      if (data) {
        setBio(data.bio || '');
        setExperienceYears(
          data.experience_years !== null && data.experience_years !== undefined
            ? String(data.experience_years)
            : ''
        );
        setServiceArea(data.service_area || '');
        setAvailabilityStatus(data.availability_status || 'available');
      } else {
        setBio('');
        setExperienceYears('');
        setServiceArea('Barangay Tinago, Cebu City');
        setAvailabilityStatus('available');
      }
    }

    setLoading(false);
  }, [user]);

  // Load Worker Services
  const loadServices = useCallback(async () => {
    const userId = user?.id;
    if (!userId) {
      setLoadingServices(false);
      return;
    }

    setLoadingServices(true);
    setServicesError(null);

    const { data, error } = await getWorkerServices(userId);

    if (error) {
      setServicesError(error.message);
    } else {
      setWorkerServices(data);
    }

    setLoadingServices(false);
  }, [user]);

  // Load Available Service Categories from Supabase
  const loadAvailableCategories = useCallback(async () => {
    setLoadingCategories(true);
    const { data } = await getServiceCategories();
    if (data && data.length > 0) {
      setAvailableCategories(data);
      setNewServiceCategoryId(data[0].id);
    }
    setLoadingCategories(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProfile();
      void loadServices();
      void loadAvailableCategories();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadProfile, loadServices, loadAvailableCategories]);

  // Save / Update Worker Profile
  const handleSaveProfile = async () => {
    if (!user?.id) {
      setFormError('Authentication required. Please sign in again.');
      return;
    }

    const expValidation = validateExperienceYears(experienceYears);
    if (!expValidation.isValid) {
      setExperienceError(expValidation.error || 'Invalid experience years.');
      return;
    }

    setExperienceError('');
    setFormError(null);
    setSaving(true);

    try {
      if (workerProfile) {
        const { data, error } = await updateWorkerProfile(user.id, {
          bio: bio.trim() || null,
          experience_years: expValidation.value,
          service_area: serviceArea.trim() || null,
          availability_status: availabilityStatus,
        });

        if (error) {
          setFormError(error.message);
        } else if (data) {
          setWorkerProfile(data);
          hapticSuccess();
          setProfileToast('Worker profile updated.');
          setToastMessage('Worker profile updated.');
        }
      } else {
        const { data, error } = await createWorkerProfile(user.id, {
          bio: bio.trim() || null,
          experience_years: expValidation.value,
          service_area: serviceArea.trim() || null,
          availability_status: availabilityStatus,
        });

        if (error) {
          setFormError(error.message);
        } else if (data) {
          setWorkerProfile(data);
          hapticSuccess();
          setProfileToast('Worker profile created.');
          setToastMessage('Worker profile created.');
        }
      }
    } finally {
      setSaving(false);
    }
  };

  // Add Worker Service
  const handleAddService = async () => {
    if (!user?.id) {
      setAddServiceError('Authentication required. Please sign in again.');
      return;
    }

    if (!newServiceCategoryId) {
      setAddServiceError('Please select a service category.');
      return;
    }

    // Local check for duplicate category
    const alreadyExists = workerServices.some((s) => s.category_id === newServiceCategoryId);
    if (alreadyExists) {
      setAddServiceError('You already added this service.');
      return;
    }

    setAddingService(true);
    setAddServiceError(null);

    try {
      const { data, error } = await addWorkerService(
        user.id,
        newServiceCategoryId,
        newServiceDescription
      );

      if (error) {
        setAddServiceError(error.message);
      } else if (data) {
        setWorkerServices((prev) => [...prev, data]);
        setIsAddingService(false);
        setNewServiceDescription('');
        hapticSuccess();
        setServicesToast(`${data.category?.name || 'Service'} added.`);
        // Select next available category if any
        const nextAvail = availableCategories.find(
          (c) => c.id !== data.category_id && !workerServices.some((s) => s.category_id === c.id)
        );
        if (nextAvail) {
          setNewServiceCategoryId(nextAvail.id);
        }
      }
    } finally {
      setAddingService(false);
    }
  };

  // Start Editing a Service
  const handleStartEdit = (service: WorkerService) => {
    hapticSelection();
    setEditingServiceId(service.id);
    setEditingDescription(service.service_description || '');
    setEditServiceError(null);
  };

  // Save Service Edit
  const handleSaveEdit = async (serviceId: string) => {
    if (!user?.id) return;
    setSavingEdit(true);
    setEditServiceError(null);

    try {
      const { data, error } = await updateWorkerService(
        user.id,
        serviceId,
        editingDescription
      );

      if (error) {
        setEditServiceError(error.message);
      } else if (data) {
        setWorkerServices((prev) => prev.map((s) => (s.id === serviceId ? data : s)));
        setEditingServiceId(null);
        hapticSuccess();
        setServicesToast('Service description updated.');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete Worker Service
  const handleDeleteService = async (serviceId: string) => {
    if (!user?.id) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const { success, error } = await deleteWorkerService(user.id, serviceId);
      if (error) {
        setDeleteError(error.message);
      } else if (success) {
        setWorkerServices((prev) => prev.filter((s) => s.id !== serviceId));
        setDeletingServiceId(null);
        hapticSuccess();
        setServicesToast('Service removed.');
      }
    } finally {
      setIsDeleting(false);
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
    : '@worker';

  const displayName =
    profile?.full_name ||
    profile?.username ||
    user?.user_metadata?.username ||
    (user?.email ? user.email.split('@')[0] : 'FixMo Worker');

  const displayEmail = user?.email || '';
  const docStats = countUploadedWorkerDocuments(workerProfile);
  const verificationBadge = getVerificationBadge(workerProfile?.verification_status);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: tabClearance }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>Profile</Text>

        {/* Simplified Grouped Profile Header Card */}
        <Card variant="grouped" padding="lg" style={styles.headerCard}>
          <View style={styles.profileRow}>
            <Avatar
              name={displayName}
              size="xl"
              isVerified={workerProfile?.verification_status === 'verified'}
            />
            <View style={styles.profileInfo}>
              <View style={styles.nameBadgeRow}>
                <Text style={styles.userName} numberOfLines={1}>
                  {displayName}
                </Text>
                <StatusBadge
                  label={verificationBadge.label}
                  status={verificationBadge.status}
                  size="sm"
                  showDot
                />
              </View>
              <Text style={styles.userHandle}>{usernameHandle}</Text>
              <Text style={styles.userRole} numberOfLines={2}>
                Skilled Worker
                {workerProfile?.service_area ? ` • ${workerProfile.service_area}` : ''}
                {workerProfile?.experience_years !== null &&
                workerProfile?.experience_years !== undefined
                  ? ` • ${workerProfile.experience_years} yrs exp`
                  : ''}
              </Text>
              {displayEmail ? (
                <Text style={styles.userEmail} numberOfLines={1}>
                  {displayEmail}
                </Text>
              ) : null}
            </View>
          </View>

          {workerServices.length > 0 ? (
            <>
              <Divider spacing={Spacing.md} />
              <View style={styles.skillsSummaryRow}>
                {workerServices.map((ws) => (
                  <View key={ws.id} style={styles.skillSummaryPill}>
                    <Ionicons
                      name={getCategoryIconName(ws.category?.icon, ws.category?.name)}
                      size={13}
                      color={Colors.accent}
                    />
                    <Text style={styles.skillSummaryPillText}>
                      {ws.category?.name || 'Service'}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </Card>

        {/* Section: Worker Management */}
        <Text style={styles.sectionHeading}>Worker Management</Text>
        <Card variant="grouped" padding="none" style={styles.groupedSection}>
          <ListItem
            leftIcon="person-circle-outline"
            tone="accent"
            title="Worker Profile"
            subtitle="Bio, experience, area & availability"
            rightElement={
              <StatusBadge
                label={
                  loading
                    ? 'Loading'
                    : workerProfile
                    ? workerProfile.availability_status === 'available'
                      ? 'Available'
                      : 'Unavailable'
                    : 'Set Up'
                }
                status={
                  loading
                    ? 'neutral'
                    : workerProfile
                    ? workerProfile.availability_status === 'available'
                      ? 'success'
                      : 'neutral'
                    : 'warning'
                }
                size="sm"
              />
            }
            showChevron
            onPress={() => {
              hapticSelection();
              setFormError(null);
              setExperienceError('');
              setShowWorkerProfileModal(true);
            }}
          />

          <ListItem
            leftIcon="document-text-outline"
            tone={docStats.allUploaded ? 'success' : 'warning'}
            title="Verification Documents"
            subtitle="Barangay Tinago worker clearances"
            rightElement={
              <StatusBadge
                label={loading ? 'Loading' : `${docStats.uploaded}/4`}
                status={docStats.allUploaded ? 'success' : 'warning'}
                size="sm"
              />
            }
            showChevron
            onPress={() => {
              hapticSelection();
              router.push('/(worker)/documents');
            }}
          />

          <ListItem
            leftIcon="construct-outline"
            tone={workerServices.length > 0 ? 'success' : 'warning'}
            title="My Services"
            subtitle="Trades and repair categories offered"
            rightElement={
              <StatusBadge
                label={
                  loadingServices
                    ? 'Loading'
                    : workerServices.length > 0
                    ? `${workerServices.length} Active`
                    : 'Add'
                }
                status={
                  loadingServices
                    ? 'neutral'
                    : workerServices.length > 0
                    ? 'success'
                    : 'warning'
                }
                size="sm"
              />
            }
            showChevron
            isLast
            onPress={() => {
              hapticSelection();
              setIsAddingService(false);
              setAddServiceError(null);
              setShowServicesModal(true);
            }}
          />
        </Card>

        {/* Section: Support & Info */}
        <Text style={styles.sectionHeading}>Support & Info</Text>
        <Card variant="grouped" padding="none" style={styles.groupedSection}>
          <ListItem
            leftIcon="help-circle-outline"
            title="Worker Community Hotline"
            subtitle="Barangay Tinago Hall Support Desk"
            showChevron
            onPress={() => {
              hapticSelection();
              setInfoModal('hotline');
            }}
          />
          <ListItem
            leftIcon="information-circle-outline"
            title="About FixMo"
            subtitle="Barangay Tinago service network"
            showChevron
            isLast
            onPress={() => {
              hapticSelection();
              setInfoModal('about');
            }}
          />
        </Card>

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
            style={{ borderColor: Colors.errorBorder, backgroundColor: Colors.surface }}
          />
        </View>

        {/* Footer + Collapsible Dev Tools (only in __DEV__) */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>FixMo • Skilled Worker</Text>
          <Text style={styles.footerSubtext}>Barangay Tinago Skilled Worker Network</Text>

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

      {/* ==================== WORKER PROFILE CUSTOMIZATION MODAL ==================== */}
      <Modal
        visible={showWorkerProfileModal}
        animationType="slide"
        onRequestClose={() => setShowWorkerProfileModal(false)}
      >
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.modalScreen}>
          <Header
            title="Worker Profile"
            backIconName="chevron-back"
            onBack={() => setShowWorkerProfileModal(false)}
            showBorder
          />

          <KeyboardAvoidingView
            style={styles.flexOne}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {/* Loading State */}
              {loading && (
                <Card variant="grouped" style={styles.stateCard}>
                  <LoadingIndicator size="small" message="Loading worker profile..." />
                </Card>
              )}

              {/* Load Error State */}
              {!loading && loadError && (
                <Card variant="grouped" style={styles.stateCard}>
                  <ErrorMessage
                    message={loadError}
                    onRetry={loadProfile}
                    retryText="Try Again"
                  />
                </Card>
              )}

              {/* Empty / Initial Setup State */}
              {!loading && !loadError && !workerProfile && (
                <Card variant="grouped" style={styles.formCard}>
                  <Text style={styles.cardHeaderTitle}>Create Worker Profile</Text>
                  <Text style={styles.cardHeaderSubtitle}>
                    Enter your details to create your skilled worker listing in Barangay Tinago.
                  </Text>

                  {formError && <ErrorMessage message={formError} style={styles.messageBanner} />}

                  <TextInput
                    label="Bio"
                    surface="subtle"
                    placeholder="Describe your specialties, background, and trades..."
                    value={bio}
                    onChangeText={setBio}
                    multiline
                    numberOfLines={3}
                    containerStyle={styles.fieldSpacing}
                  />

                  <TextInput
                    label="Years of Experience"
                    surface="subtle"
                    placeholder="e.g. 5"
                    value={experienceYears}
                    onChangeText={(val) => {
                      setExperienceYears(val);
                      if (experienceError) setExperienceError('');
                    }}
                    keyboardType="numeric"
                    errorText={experienceError}
                    helperText="Whole number of years (optional, 0 or greater)"
                    containerStyle={styles.fieldSpacing}
                  />

                  <TextInput
                    label="Service Area"
                    surface="subtle"
                    placeholder="e.g. Barangay Tinago, Purok 1-4"
                    value={serviceArea}
                    onChangeText={setServiceArea}
                    helperText="Puroks or coverage area in Tinago"
                    containerStyle={styles.fieldSpacing}
                  />

                  {/* Availability Control */}
                  <View style={styles.fieldSpacing}>
                    <Text style={styles.controlLabel}>Availability Status</Text>
                    <View style={styles.availabilityRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Set status to Available"
                        onPress={() => {
                          hapticSelection();
                          setAvailabilityStatus('available');
                        }}
                        style={[
                          styles.availabilityOption,
                          availabilityStatus === 'available' &&
                            styles.availabilityOptionSelectedAvailable,
                        ]}
                      >
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color={
                            availabilityStatus === 'available'
                              ? Colors.success
                              : Colors.textTertiary
                          }
                        />
                        <Text
                          style={[
                            styles.availabilityOptionText,
                            availabilityStatus === 'available' &&
                              styles.availabilityOptionTextSelected,
                          ]}
                        >
                          Available
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Set status to Unavailable"
                        onPress={() => {
                          hapticSelection();
                          setAvailabilityStatus('unavailable');
                        }}
                        style={[
                          styles.availabilityOption,
                          availabilityStatus === 'unavailable' &&
                            styles.availabilityOptionSelectedUnavailable,
                        ]}
                      >
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={
                            availabilityStatus === 'unavailable'
                              ? Colors.error
                              : Colors.textTertiary
                          }
                        />
                        <Text
                          style={[
                            styles.availabilityOptionText,
                            availabilityStatus === 'unavailable' &&
                              styles.availabilityOptionTextSelected,
                          ]}
                        >
                          Unavailable
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {/* Read-Only Pending Notice */}
                  <View style={styles.pendingNoticeBox}>
                    <Ionicons
                      name="information-circle-outline"
                      size={18}
                      color={Colors.warningDark}
                    />
                    <Text style={styles.pendingNoticeText}>
                      Verification Status will start as{' '}
                      <Text style={{ fontWeight: '700' }}>Pending</Text> until reviewed by Barangay
                      officials.
                    </Text>
                  </View>

                  <Button
                    title={saving ? 'Creating...' : 'Create Worker Profile'}
                    loading={saving}
                    onPress={handleSaveProfile}
                    fullWidth
                    style={styles.saveButton}
                  />
                </Card>
              )}

              {/* Active Worker Profile Edit Card */}
              {!loading && !loadError && workerProfile && (
                <Card variant="grouped" style={styles.formCard}>
                  <View style={styles.verificationBanner}>
                    <View style={styles.verificationTopRow}>
                      <View style={styles.verificationTitleGroup}>
                        <Ionicons name="shield-checkmark" size={18} color={Colors.accent} />
                        <Text style={styles.verificationTitle}>Verification Status</Text>
                      </View>
                      <StatusBadge
                        label={verificationBadge.label}
                        status={verificationBadge.status}
                        size="sm"
                        showDot
                      />
                    </View>
                    <Text style={styles.verificationSubtitle}>
                      Managed by Barangay Tinago administration (read-only)
                    </Text>
                  </View>

                  {formError && <ErrorMessage message={formError} style={styles.messageBanner} />}

                  <TextInput
                    label="Bio"
                    surface="subtle"
                    placeholder="Describe your specialties, background, and trades..."
                    value={bio}
                    onChangeText={setBio}
                    multiline
                    numberOfLines={3}
                    containerStyle={styles.fieldSpacing}
                  />

                  <TextInput
                    label="Years of Experience"
                    surface="subtle"
                    placeholder="e.g. 5"
                    value={experienceYears}
                    onChangeText={(val) => {
                      setExperienceYears(val);
                      if (experienceError) setExperienceError('');
                    }}
                    keyboardType="numeric"
                    errorText={experienceError}
                    helperText="Whole number of years (0 or greater)"
                    containerStyle={styles.fieldSpacing}
                  />

                  <TextInput
                    label="Service Area"
                    surface="subtle"
                    placeholder="e.g. Barangay Tinago, Purok 1-4"
                    value={serviceArea}
                    onChangeText={setServiceArea}
                    helperText="Service coverage in Barangay Tinago"
                    containerStyle={styles.fieldSpacing}
                  />

                  {/* Availability Control */}
                  <View style={styles.fieldSpacing}>
                    <Text style={styles.controlLabel}>Availability Status</Text>
                    <View style={styles.availabilityRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Set status to Available"
                        onPress={() => {
                          hapticSelection();
                          setAvailabilityStatus('available');
                        }}
                        style={[
                          styles.availabilityOption,
                          availabilityStatus === 'available' &&
                            styles.availabilityOptionSelectedAvailable,
                        ]}
                      >
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color={
                            availabilityStatus === 'available'
                              ? Colors.success
                              : Colors.textTertiary
                          }
                        />
                        <Text
                          style={[
                            styles.availabilityOptionText,
                            availabilityStatus === 'available' &&
                              styles.availabilityOptionTextSelected,
                          ]}
                        >
                          Available
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Set status to Unavailable"
                        onPress={() => {
                          hapticSelection();
                          setAvailabilityStatus('unavailable');
                        }}
                        style={[
                          styles.availabilityOption,
                          availabilityStatus === 'unavailable' &&
                            styles.availabilityOptionSelectedUnavailable,
                        ]}
                      >
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={
                            availabilityStatus === 'unavailable'
                              ? Colors.error
                              : Colors.textTertiary
                          }
                        />
                        <Text
                          style={[
                            styles.availabilityOptionText,
                            availabilityStatus === 'unavailable' &&
                              styles.availabilityOptionTextSelected,
                          ]}
                        >
                          Unavailable
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  <Button
                    title={saving ? 'Saving...' : 'Update Worker Profile'}
                    loading={saving}
                    onPress={handleSaveProfile}
                    fullWidth
                    style={styles.saveButton}
                  />
                </Card>
              )}
            </ScrollView>
          </KeyboardAvoidingView>

          <ToastBanner
            message={profileToast}
            tone="success"
            onHide={() => setProfileToast(null)}
          />
        </SafeAreaView>
      </Modal>

      {/* ==================== MY SERVICES CUSTOMIZATION MODAL ==================== */}
      <Modal
        visible={showServicesModal}
        animationType="slide"
        onRequestClose={() => setShowServicesModal(false)}
      >
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.modalScreen}>
          <Header
            title="My Services"
            backIconName="chevron-back"
            onBack={() => setShowServicesModal(false)}
            showBorder
            rightAction={
              !isAddingService ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add service category"
                  onPress={() => {
                    hapticSelection();
                    setIsAddingService(true);
                    setAddServiceError(null);
                  }}
                  style={({ pressed }) => [
                    styles.addServicePill,
                    pressed && styles.addServicePillPressed,
                  ]}
                >
                  <Ionicons name="add" size={16} color={Colors.accent} />
                  <Text style={styles.addServicePillText}>Add</Text>
                </Pressable>
              ) : undefined
            }
          />

          <KeyboardAvoidingView
            style={styles.flexOne}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {/* Loading Services State */}
              {loadingServices && (
                <Card variant="grouped" style={styles.stateCard}>
                  <LoadingIndicator size="small" message="Loading services..." />
                </Card>
              )}

              {/* Services Load Error */}
              {!loadingServices && servicesError && (
                <Card variant="grouped" style={styles.stateCard}>
                  <ErrorMessage
                    message={servicesError}
                    onRetry={loadServices}
                    retryText="Try Again"
                  />
                </Card>
              )}

              {/* Add Service Form Card */}
              {isAddingService && (
                <Card variant="grouped" style={styles.formCard}>
                  <Text style={styles.cardHeaderTitle}>Add Service Category</Text>
                  <Text style={styles.cardHeaderSubtitle}>
                    Select an active trade category and optionally provide a custom description.
                  </Text>

                  {addServiceError && (
                    <ErrorMessage message={addServiceError} style={styles.messageBanner} />
                  )}

                  {/* Dynamic Category Selector */}
                  <View style={styles.fieldSpacing}>
                    <Text style={styles.controlLabel}>Select Category</Text>
                    {loadingCategories ? (
                      <LoadingIndicator size="small" message="Loading categories..." />
                    ) : (
                      <View style={styles.categoryChipsGrid}>
                        {availableCategories.map((cat) => {
                          const isAlreadyAdded = workerServices.some(
                            (s) => s.category_id === cat.id
                          );
                          const isSelected = newServiceCategoryId === cat.id;

                          return (
                            <Pressable
                              key={cat.id}
                              accessibilityRole="button"
                              accessibilityLabel={`Select ${cat.name}`}
                              onPress={() => {
                                hapticSelection();
                                setNewServiceCategoryId(cat.id);
                                setAddServiceError(null);
                              }}
                              style={[
                                styles.categorySelectChip,
                                isSelected && styles.categorySelectChipSelected,
                                isAlreadyAdded && styles.categorySelectChipAdded,
                              ]}
                            >
                              <Ionicons
                                name={getCategoryIconName(cat.icon, cat.name)}
                                size={16}
                                color={
                                  isSelected
                                    ? Colors.accent
                                    : isAlreadyAdded
                                    ? Colors.textTertiary
                                    : Colors.textPrimary
                                }
                              />
                              <Text
                                style={[
                                  styles.categorySelectChipText,
                                  isSelected && styles.categorySelectChipTextSelected,
                                  isAlreadyAdded && styles.categorySelectChipTextAdded,
                                ]}
                                numberOfLines={1}
                              >
                                {cat.name}
                              </Text>
                              {isAlreadyAdded && (
                                <View style={styles.addedSmallBadge}>
                                  <Text style={styles.addedSmallBadgeText}>Added</Text>
                                </View>
                              )}
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>

                  {/* Service Description Input */}
                  <TextInput
                    label="Service Description (Optional)"
                    surface="subtle"
                    placeholder="e.g. Household plumbing repairs, leak fixes, fixture installs..."
                    value={newServiceDescription}
                    onChangeText={setNewServiceDescription}
                    multiline
                    numberOfLines={2}
                    helperText="Specific details regarding your experience with this service."
                    containerStyle={styles.fieldSpacing}
                  />

                  <View style={styles.formButtonRow}>
                    <Button
                      title={addingService ? 'Adding...' : 'Add Service'}
                      loading={addingService}
                      onPress={handleAddService}
                      style={styles.flexButton}
                    />
                    <SecondaryButton
                      title="Cancel"
                      disabled={addingService}
                      onPress={() => {
                        setIsAddingService(false);
                        setAddServiceError(null);
                      }}
                      style={styles.cancelButton}
                    />
                  </View>
                </Card>
              )}

              {/* Empty Services State */}
              {!loadingServices &&
                !servicesError &&
                workerServices.length === 0 &&
                !isAddingService && (
                  <Card variant="grouped" style={styles.emptyCard}>
                    <EmptyState
                      iconName="construct-outline"
                      title="No services added yet."
                      description="Add the trade categories and skills you offer to connect with repair requests in Barangay Tinago."
                      actionText="Add Your First Service"
                      onActionPress={() => setIsAddingService(true)}
                    />
                  </Card>
                )}

              {/* Services List */}
              {!loadingServices && !servicesError && workerServices.length > 0 && (
                <View style={styles.servicesList}>
                  {deleteError && (
                    <ErrorMessage message={deleteError} style={styles.messageBanner} />
                  )}

                  {workerServices.map((service) => {
                    const isEditing = editingServiceId === service.id;
                    const isPendingDelete = deletingServiceId === service.id;
                    const category = service.category;

                    return (
                      <Card key={service.id} variant="grouped" style={styles.serviceItemCard}>
                        {/* Top Row: Category Info & Actions */}
                        <View style={styles.serviceCardTopRow}>
                          <View style={styles.serviceCategoryHeader}>
                            <View style={styles.serviceIconCircle}>
                              <Ionicons
                                name={getCategoryIconName(category?.icon, category?.name)}
                                size={20}
                                color={Colors.accent}
                              />
                            </View>
                            <View style={styles.serviceNameGroup}>
                              <Text style={styles.serviceCategoryName}>
                                {category?.name || 'Service Category'}
                              </Text>
                              {category?.description ? (
                                <Text style={styles.categoryDescText} numberOfLines={2}>
                                  {category.description}
                                </Text>
                              ) : null}
                            </View>
                          </View>

                          {!isEditing && !isPendingDelete && (
                            <View style={styles.serviceActionsRow}>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Edit ${category?.name} service description`}
                                onPress={() => handleStartEdit(service)}
                                hitSlop={6}
                                style={({ pressed }) => [
                                  styles.actionIconButton,
                                  pressed && styles.actionIconButtonPressed,
                                ]}
                              >
                                <Ionicons
                                  name="pencil-outline"
                                  size={16}
                                  color={Colors.textSecondary}
                                />
                              </Pressable>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Delete ${category?.name} service`}
                                onPress={() => {
                                  hapticSelection();
                                  setDeletingServiceId(service.id);
                                  setDeleteError(null);
                                }}
                                hitSlop={6}
                                style={({ pressed }) => [
                                  styles.actionIconButton,
                                  pressed && styles.actionIconButtonPressed,
                                ]}
                              >
                                <Ionicons name="trash-outline" size={16} color={Colors.error} />
                              </Pressable>
                            </View>
                          )}
                        </View>

                        {/* Display Description (When not editing) */}
                        {!isEditing && service.service_description ? (
                          <View style={styles.serviceDescriptionBox}>
                            <Text style={styles.serviceDescriptionLabel}>Worker Notes</Text>
                            <Text style={styles.serviceDescriptionText}>
                              {service.service_description}
                            </Text>
                          </View>
                        ) : null}

                        {/* Inline Edit Form */}
                        {isEditing && (
                          <View style={styles.inlineEditContainer}>
                            <Text style={styles.inlineEditNotice}>
                              Edit custom details for this service
                            </Text>
                            {editServiceError && (
                              <ErrorMessage
                                message={editServiceError}
                                style={styles.messageBanner}
                              />
                            )}
                            <TextInput
                              label="Service Description"
                              surface="subtle"
                              placeholder="e.g. Specializing in emergency leak fixing and pipe work..."
                              value={editingDescription}
                              onChangeText={setEditingDescription}
                              multiline
                              numberOfLines={2}
                              containerStyle={styles.fieldSpacing}
                            />

                            <View style={styles.formButtonRow}>
                              <Button
                                title={savingEdit ? 'Saving...' : 'Save Description'}
                                loading={savingEdit}
                                onPress={() => handleSaveEdit(service.id)}
                                size="sm"
                                style={styles.flexButton}
                              />
                              <SecondaryButton
                                title="Cancel"
                                disabled={savingEdit}
                                onPress={() => setEditingServiceId(null)}
                                size="sm"
                                style={styles.cancelButton}
                              />
                            </View>
                          </View>
                        )}

                        {/* Inline Delete Confirmation */}
                        {isPendingDelete && (
                          <View style={styles.deleteConfirmBanner}>
                            <View style={styles.deleteConfirmTextRow}>
                              <Ionicons name="alert-circle" size={18} color={Colors.error} />
                              <Text style={styles.deleteConfirmTitle}>Remove this service?</Text>
                            </View>
                            <Text style={styles.deleteConfirmSubtext}>
                              This will remove {category?.name || 'this service'} from your
                              offerings.
                            </Text>
                            <View style={styles.deleteConfirmButtons}>
                              <SecondaryButton
                                title="Cancel"
                                disabled={isDeleting}
                                onPress={() => setDeletingServiceId(null)}
                                size="sm"
                                style={styles.deleteCancelBtn}
                              />
                              <Button
                                title={isDeleting ? 'Removing...' : 'Remove'}
                                loading={isDeleting}
                                onPress={() => handleDeleteService(service.id)}
                                variant="danger"
                                size="sm"
                                style={styles.deleteConfirmBtn}
                              />
                            </View>
                          </View>
                        )}
                      </Card>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          </KeyboardAvoidingView>

          <ToastBanner
            message={servicesToast}
            tone="success"
            onHide={() => setServicesToast(null)}
          />
        </SafeAreaView>
      </Modal>

      {/* Hotline / About Info Bottom Sheet */}
      <ConfirmBottomSheet
        visible={infoModal !== null}
        onClose={() => setInfoModal(null)}
        title={infoModal === 'hotline' ? 'Worker Community Hotline' : 'About FixMo'}
        subtitle={
          infoModal === 'hotline'
            ? 'Barangay Tinago Hall Worker Support Desk, Cebu City.\n\nHours: Monday–Saturday, 8:00 AM – 5:00 PM.\nVisit the Barangay Hall desk for verification assistance, profile updates, or service disputes.'
            : 'FixMo is a mobile-based, camera-driven AI image classification and service-matching platform developed for Barangay Tinago, Cebu City (BSIT Capstone Project, Cebu Eastern College).'
        }
        iconName={
          infoModal === 'hotline' ? 'help-circle-outline' : 'information-circle-outline'
        }
        iconTone="accent"
        cancelLabel="Close"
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
  flexOne: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  pageTitle: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  headerCard: {
    marginBottom: Spacing.lg,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  profileInfo: {
    flex: 1,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
    marginBottom: 2,
  },
  userName: {
    flex: 1,
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  userHandle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
    marginBottom: 2,
  },
  userRole: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
  },
  userEmail: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  skillsSummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  skillSummaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  skillSummaryPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  sectionHeading: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
  },
  groupedSection: {
    marginBottom: Spacing.lg,
    overflow: 'hidden',
  },
  addServicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  addServicePillPressed: {
    opacity: 0.8,
  },
  addServicePillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  stateCard: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 140,
  },
  emptyCard: {
    paddingVertical: Spacing.md,
  },
  formCard: {
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  cardHeaderTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  cardHeaderSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
    lineHeight: 18,
  },
  fieldSpacing: {
    marginBottom: Spacing.md,
  },
  controlLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  categoryChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: 4,
  },
  categorySelectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.xs + 2,
    paddingHorizontal: Spacing.sm + 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  categorySelectChipSelected: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentLight,
  },
  categorySelectChipAdded: {
    opacity: 0.65,
  },
  categorySelectChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  categorySelectChipTextSelected: {
    color: Colors.accent,
    fontWeight: Typography.weights.bold,
  },
  categorySelectChipTextAdded: {
    color: Colors.textTertiary,
  },
  addedSmallBadge: {
    backgroundColor: Colors.surface,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  addedSmallBadgeText: {
    fontSize: 9,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.bold,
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
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  availabilityOptionSelectedAvailable: {
    borderColor: Colors.success,
    backgroundColor: Colors.successLight,
  },
  availabilityOptionSelectedUnavailable: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorLight,
  },
  availabilityOptionText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  availabilityOptionTextSelected: {
    color: Colors.textPrimary,
  },
  verificationBanner: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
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
  pendingNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.warningLight,
    padding: Spacing.sm,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    marginBottom: Spacing.lg,
  },
  pendingNoticeText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.warningDark,
    lineHeight: 16,
  },
  messageBanner: {
    marginBottom: Spacing.md,
  },
  formButtonRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  flexButton: {
    flex: 2,
  },
  cancelButton: {
    flex: 1,
  },
  saveButton: {
    marginTop: Spacing.xs,
  },
  servicesList: {
    gap: Spacing.sm,
  },
  serviceItemCard: {
    padding: Spacing.md,
  },
  serviceCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  serviceCategoryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    flex: 1,
    paddingRight: Spacing.sm,
  },
  serviceIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceNameGroup: {
    flex: 1,
  },
  serviceCategoryName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  categoryDescText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 14,
  },
  serviceActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionIconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionIconButtonPressed: {
    opacity: 0.7,
  },
  serviceDescriptionBox: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  serviceDescriptionLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  serviceDescriptionText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    lineHeight: 18,
  },
  inlineEditContainer: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  inlineEditNotice: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  deleteConfirmBanner: {
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
  },
  deleteConfirmTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  deleteConfirmTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.errorDark,
  },
  deleteConfirmSubtext: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  deleteConfirmButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  deleteCancelBtn: {
    flex: 1,
  },
  deleteConfirmBtn: {
    flex: 1,
  },
  signOutContainer: {
    marginTop: Spacing.xs,
  },
  footer: {
    marginTop: Spacing.xxl,
    alignItems: 'center',
  },
  footerText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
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
  modalScreen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalScrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
  },
});
