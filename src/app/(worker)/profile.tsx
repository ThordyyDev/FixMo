import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
  WorkerTheme,
} from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import {
  Avatar,
  Button,
  Card,
  ConfirmBottomSheet,
  EmptyState,
  ErrorMessage,
  Header,
  ListItem,
  LoadingIndicator,
  RecentReviewsSheet,
  ScalePressable,
  SecondaryButton,
  StaggerReveal,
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
  countUploadedWorkerDocuments,
  getWorkerServices,
  addWorkerService,
  updateWorkerService,
  deleteWorkerService,
  getServiceCategories,
  getCategoryIconName,
  getWorkerServiceRequests,
  getReviewsForWorker,
} from '@/services';
import {
  WorkerProfile,
  WorkerVerificationStatus,
  WorkerService,
  ServiceCategory,
  WorkerRatingSummary,
  WorkerReview,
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
  const insets = useSafeAreaInsets();
  const { user, profile, signOut } = useAuth();
  const tabClearance = useFloatingTabClearance({ hasFabOverhang: false });
  const [signingOut, setSigningOut] = useState(false);
  const [showSignOutSheet, setShowSignOutSheet] = useState(false);

  // Modal states
  const [showServicesModal, setShowServicesModal] = useState<boolean>(false);
  const [infoModal, setInfoModal] = useState<'hotline' | 'about' | null>(null);
  const [showDevTools, setShowDevTools] = useState<boolean>(false);

  // Metrics state for V3 bento overlap strip
  const [completedJobsCount, setCompletedJobsCount] = useState<number>(0);
  const [ratingSummary, setRatingSummary] = useState<WorkerRatingSummary>({
    averageRating: null,
    reviewCount: 0,
  });
  const [reviews, setReviews] = useState<WorkerReview[]>([]);
  const [reviewsSheetVisible, setReviewsSheetVisible] = useState<boolean>(false);

  // Worker profile state
  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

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

  // Focus mount guard & synchronous double-tap locks
  const isMountedRef = useRef<boolean>(true);
  const addingServiceLockRef = useRef<boolean>(false);
  const savingEditLockRef = useRef<boolean>(false);
  const deletingServiceLockRef = useRef<boolean>(false);

  // Load Worker Profile + Metrics
  const loadProfile = useCallback(async () => {
    const userId = user?.id;
    if (!userId) {
      if (isMountedRef.current) setLoading(false);
      return;
    }

    setLoading(true);

    const [wpRes, reqRes, revRes] = await Promise.all([
      getWorkerProfile(userId),
      getWorkerServiceRequests(userId),
      getReviewsForWorker(userId),
    ]);

    if (!isMountedRef.current) return;

    if (!wpRes.error) {
      setWorkerProfile(wpRes.data);
    }

    if (reqRes.data) {
      setCompletedJobsCount(reqRes.data.filter((r) => r.status === 'completed').length);
    }
    if (!revRes.error) {
      setRatingSummary(revRes.summary);
      setReviews(revRes.data);
    }

    setLoading(false);
  }, [user]);

  // Load Worker Services
  const loadServices = useCallback(async () => {
    const userId = user?.id;
    if (!userId) {
      if (isMountedRef.current) setLoadingServices(false);
      return;
    }

    setLoadingServices(true);
    setServicesError(null);

    const { data, error } = await getWorkerServices(userId);
    if (!isMountedRef.current) return;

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
    if (!isMountedRef.current) return;
    if (data && data.length > 0) {
      setAvailableCategories(data);
      setNewServiceCategoryId(data[0].id);
    }
    setLoadingCategories(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      isMountedRef.current = true;
      void loadProfile();
      void loadServices();
      return () => {
        isMountedRef.current = false;
      };
    }, [loadProfile, loadServices])
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAvailableCategories();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAvailableCategories]);

  const handleOpenEditProfile = () => {
    hapticSelection();
    router.push('/(worker)/edit-profile');
  };

  // Add Worker Service
  const handleAddService = async () => {
    if (addingServiceLockRef.current) return;
    if (!user?.id) {
      setAddServiceError('Authentication required. Please sign in again.');
      return;
    }

    if (!newServiceCategoryId) {
      setAddServiceError('Please select a service category.');
      return;
    }

    const alreadyExists = workerServices.some((s) => s.category_id === newServiceCategoryId);
    if (alreadyExists) {
      setAddServiceError('You already added this service.');
      return;
    }

    addingServiceLockRef.current = true;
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
        const nextAvail = availableCategories.find(
          (c) => c.id !== data.category_id && !workerServices.some((s) => s.category_id === c.id)
        );
        if (nextAvail) {
          setNewServiceCategoryId(nextAvail.id);
        }
      }
    } finally {
      addingServiceLockRef.current = false;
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
    if (savingEditLockRef.current || !user?.id) return;
    savingEditLockRef.current = true;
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
      savingEditLockRef.current = false;
      setSavingEdit(false);
    }
  };

  // Delete Worker Service
  const handleDeleteService = async (serviceId: string) => {
    if (deletingServiceLockRef.current || !user?.id) return;
    deletingServiceLockRef.current = true;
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
      deletingServiceLockRef.current = false;
      setIsDeleting(false);
    }
  };

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      setShowSignOutSheet(false);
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
  const isWorkerVerified = workerProfile?.verification_status === 'verified';
  const verificationBadge = getVerificationBadge(workerProfile?.verification_status);
  const avatarSource = profile?.avatar_url ? { uri: profile.avatar_url } : undefined;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: tabClearance }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* V3.6 Bright Operational Top Title Bar */}
        <View
          style={[
            styles.topBar,
            { paddingTop: Math.max(insets.top, Spacing.md) + Spacing.sm },
          ]}
        >
          <View style={styles.topBarLeft}>
            <Text style={styles.topBarTitle}>Worker Profile</Text>
            <Text style={styles.topBarSubtitle}>Barangay Tinago Technician ID</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open verification documents"
            hitSlop={8}
            onPress={() => {
              hapticSelection();
              router.push('/(worker)/documents');
            }}
            style={({ pressed }) => [pressed && styles.pressedFade]}
          >
            <StatusBadge
              label={verificationBadge.label}
              status={verificationBadge.status}
              accentScheme="worker"
              size="sm"
              showDot
            />
          </Pressable>
        </View>

        {/* V3.6 Inset Dark-Slate Technician ID Hero Card */}
        <View style={styles.idCardWrap}>
          <View style={styles.idHeroCard}>
            <View style={styles.heroProfileRow}>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Edit profile photo and details"
                haptic="selection"
                onPress={handleOpenEditProfile}
                contentStyle={styles.avatarTouchWrap}
              >
                <Avatar name={displayName} source={avatarSource} size="xl" />
                <View style={styles.cameraEditBadge}>
                  <Ionicons name="camera" size={13} color={Colors.textInverse} />
                </View>
              </ScalePressable>

              <View style={styles.heroIdentity}>
                <Text style={styles.heroName} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={styles.heroHandle} numberOfLines={1}>
                  {usernameHandle}
                  {workerProfile?.experience_years !== null &&
                  workerProfile?.experience_years !== undefined
                    ? ` • ${workerProfile.experience_years} yrs exp`
                    : ''}
                </Text>
                {displayEmail ? (
                  <Text style={styles.heroEmail} numberOfLines={1}>
                    {displayEmail}
                  </Text>
                ) : null}
                {profile?.phone ? (
                  <Text style={styles.heroPhone} numberOfLines={1}>
                    {profile.phone}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Integrated 3-Column Technician Metrics Footer */}
            <View style={styles.idMetricsFooter}>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="View recent resident reviews"
                pressedScale={MotionScalePress.cardPressedScale}
                haptic="selection"
                onPress={() => setReviewsSheetVisible(true)}
                style={styles.idMetricCol}
                contentStyle={styles.idMetricColInner}
              >
                <View style={styles.idMetricValueRow}>
                  <Ionicons name="star" size={13} color={Colors.warning} />
                  <Text style={styles.idMetricValue} numberOfLines={1}>
                    {ratingSummary.averageRating !== null
                      ? ratingSummary.averageRating.toFixed(1)
                      : 'New'}
                  </Text>
                </View>
                <Text style={styles.idMetricLabel} numberOfLines={1}>
                  Rating
                </Text>
              </ScalePressable>

              <View style={styles.idMetricDivider} />

              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="View completed jobs"
                pressedScale={MotionScalePress.cardPressedScale}
                haptic="selection"
                onPress={() =>
                  router.push({ pathname: '/(worker)/requests', params: { tab: 'completed' } })
                }
                style={styles.idMetricCol}
                contentStyle={styles.idMetricColInner}
              >
                <View style={styles.idMetricValueRow}>
                  <Ionicons
                    name="checkmark-done"
                    size={13}
                    color={WorkerTheme.accentBright}
                  />
                  <Text style={styles.idMetricValue} numberOfLines={1}>
                    {completedJobsCount}
                  </Text>
                </View>
                <Text style={styles.idMetricLabel} numberOfLines={1}>
                  Jobs Done
                </Text>
              </ScalePressable>

              <View style={styles.idMetricDivider} />

              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Open verification documents"
                pressedScale={MotionScalePress.cardPressedScale}
                haptic="selection"
                onPress={() => router.push('/(worker)/documents')}
                style={styles.idMetricCol}
                contentStyle={styles.idMetricColInner}
              >
                <View style={styles.idMetricValueRow}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={13}
                    color={docStats.allUploaded ? WorkerTheme.accentBright : Colors.warning}
                  />
                  <Text style={styles.idMetricValue} numberOfLines={1}>
                    {docStats.uploaded}/{docStats.total}
                  </Text>
                </View>
                <Text style={styles.idMetricLabel} numberOfLines={1}>
                  Clearances
                </Text>
              </ScalePressable>
            </View>
          </View>
        </View>

        <View style={styles.bodyContainer}>
          {/* Active Trades Strip */}
          {workerServices.length > 0 ? (
            <StaggerReveal index={2}>
              <Card variant="grouped" padding="md" style={styles.skillsCard}>
                <View style={styles.skillsHeaderRow}>
                  <Text style={styles.skillsHeaderLabel}>Active Trades</Text>
                  <Pressable
                    hitSlop={8}
                    onPress={() => {
                      hapticSelection();
                      setIsAddingService(false);
                      setAddServiceError(null);
                      setShowServicesModal(true);
                    }}
                  >
                    <Text style={styles.skillsManageLink}>Manage</Text>
                  </Pressable>
                </View>
                <View style={styles.skillsSummaryRow}>
                  {workerServices.map((ws) => (
                    <Pressable
                      key={ws.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Manage ${ws.category?.name || 'Service'} trade`}
                      onPress={() => {
                        hapticSelection();
                        setIsAddingService(false);
                        setAddServiceError(null);
                        setShowServicesModal(true);
                      }}
                      style={({ pressed }) => [
                        styles.skillSummaryPill,
                        pressed && styles.pressedFade,
                      ]}
                    >
                      <Ionicons
                        name={getCategoryIconName(ws.category?.icon, ws.category?.name)}
                        size={13}
                        color={WorkerTheme.accent}
                      />
                      <Text style={styles.skillSummaryPillText}>
                        {ws.category?.name || 'Service'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </Card>
            </StaggerReveal>
          ) : null}

          {/* Section: Worker Management */}
          <StaggerReveal index={3}>
            <Text style={styles.sectionHeading}>Worker Management</Text>
            <Card variant="grouped" padding="none" style={styles.groupedSection}>
              <ListItem
                leftIcon="person-outline"
                tone="accent"
                accentScheme="worker"
                title="Edit Profile"
                subtitle="Photo, personal details, bio, area & availability"
                rightElement={
                  <StatusBadge
                    label={
                      loading
                        ? 'Loading'
                        : workerProfile
                        ? !isWorkerVerified
                          ? 'Hidden until verified'
                          : workerProfile.availability_status === 'available'
                          ? 'Available'
                          : 'Unavailable'
                        : 'Set Up'
                    }
                    status={
                      loading
                        ? 'neutral'
                        : workerProfile
                        ? !isWorkerVerified
                          ? 'warning'
                          : workerProfile.availability_status === 'available'
                          ? 'success'
                          : 'neutral'
                        : 'warning'
                    }
                    accentScheme="worker"
                    size="sm"
                  />
                }
                showChevron
                onPress={handleOpenEditProfile}
              />

              <ListItem
                leftIcon="document-text-outline"
                tone={docStats.allUploaded ? 'success' : 'warning'}
                accentScheme="worker"
                title="Verification Center"
                subtitle="Barangay Tinago worker clearances"
                rightElement={
                  <StatusBadge
                    label={loading ? 'Loading' : `${docStats.uploaded}/4`}
                    status={docStats.allUploaded ? 'success' : 'warning'}
                    accentScheme="worker"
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
                accentScheme="worker"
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
                    accentScheme="worker"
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
          </StaggerReveal>

          {/* Section: Support & Info */}
          <StaggerReveal index={4}>
            <Text style={styles.sectionHeading}>Support & Info</Text>
            <Card variant="grouped" padding="none" style={styles.groupedSection}>
              <ListItem
                leftIcon="help-circle-outline"
                accentScheme="worker"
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
                accentScheme="worker"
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
          </StaggerReveal>

          {/* Sign Out Button */}
          <StaggerReveal index={5} style={styles.signOutContainer}>
            <Button
              title={signingOut ? 'Signing Out...' : 'Sign Out'}
              variant="outline"
              accentScheme="worker"
              size="md"
              loading={signingOut}
              onPress={() => {
                hapticSelection();
                setShowSignOutSheet(true);
              }}
              fullWidth
              leftIcon={<Ionicons name="log-out-outline" size={18} color={Colors.error} />}
              textStyle={{ color: Colors.error }}
              style={{ borderColor: Colors.errorBorder, backgroundColor: Colors.surface }}
            />
          </StaggerReveal>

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
                      accentScheme="worker"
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
                  <Ionicons name="add" size={16} color={WorkerTheme.accent} />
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
              {loadingServices && (
                <Card variant="grouped" style={styles.stateCard}>
                  <LoadingIndicator
                    size="small"
                    color={WorkerTheme.accent}
                    message="Loading services..."
                  />
                </Card>
              )}

              {!loadingServices && servicesError && (
                <Card variant="grouped" style={styles.stateCard}>
                  <ErrorMessage
                    message={servicesError}
                    onRetry={loadServices}
                    retryText="Try Again"
                  />
                </Card>
              )}

              {isAddingService && (
                <Card variant="grouped" style={styles.formCard}>
                  <Text style={styles.cardHeaderTitle}>Add Service Category</Text>
                  <Text style={styles.cardHeaderSubtitle}>
                    Select an active trade category and optionally provide a custom description.
                  </Text>

                  {addServiceError && (
                    <ErrorMessage message={addServiceError} style={styles.messageBanner} />
                  )}

                  <View style={styles.fieldSpacing}>
                    <Text style={styles.controlLabel}>Select Category</Text>
                    {loadingCategories ? (
                      <LoadingIndicator
                        size="small"
                        color={WorkerTheme.accent}
                        message="Loading categories..."
                      />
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
                                    ? WorkerTheme.accent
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

                  <TextInput
                    label="Service Description (Optional)"
                    surface="subtle"
                    accentScheme="worker"
                    placeholder="e.g. Household plumbing repairs, leak fixes, fixture installs..."
                    value={newServiceDescription}
                    onChangeText={setNewServiceDescription}
                    multiline
                    numberOfLines={2}
                    helperText="Specific details regarding your experience with this service."
                    containerStyle={styles.fieldSpacing}
                  />

                  <View style={styles.formButtonRow}>
                    <SecondaryButton
                      title="Cancel"
                      accentScheme="worker"
                      disabled={addingService}
                      onPress={() => {
                        setIsAddingService(false);
                        setAddServiceError(null);
                      }}
                      style={styles.cancelButton}
                    />
                    <Button
                      title={addingService ? 'Adding...' : 'Add Service'}
                      accentScheme="worker"
                      loading={addingService}
                      onPress={handleAddService}
                      style={styles.flexButton}
                    />
                  </View>
                </Card>
              )}

              {!loadingServices &&
                !servicesError &&
                workerServices.length === 0 &&
                !isAddingService && (
                  <Card variant="grouped" style={styles.emptyCard}>
                    <EmptyState
                      accentScheme="worker"
                      iconName="construct-outline"
                      title="No services added yet."
                      description="Add the trade categories and skills you offer to connect with repair requests in Barangay Tinago."
                      actionText="Add Your First Service"
                      onActionPress={() => setIsAddingService(true)}
                    />
                  </Card>
                )}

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
                        <View style={styles.serviceCardTopRow}>
                          <View style={styles.serviceCategoryHeader}>
                            <View style={styles.serviceIconCircle}>
                              <Ionicons
                                name={getCategoryIconName(category?.icon, category?.name)}
                                size={20}
                                color={WorkerTheme.accent}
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

                        {!isEditing && service.service_description ? (
                          <View style={styles.serviceDescriptionBox}>
                            <Text style={styles.serviceDescriptionLabel}>Worker Notes</Text>
                            <Text style={styles.serviceDescriptionText}>
                              {service.service_description}
                            </Text>
                          </View>
                        ) : null}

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
                              accentScheme="worker"
                              placeholder="e.g. Specializing in emergency leak fixing and pipe work..."
                              value={editingDescription}
                              onChangeText={setEditingDescription}
                              multiline
                              numberOfLines={2}
                              containerStyle={styles.fieldSpacing}
                            />

                            <View style={styles.formButtonRow}>
                              <SecondaryButton
                                title="Cancel"
                                accentScheme="worker"
                                disabled={savingEdit}
                                onPress={() => setEditingServiceId(null)}
                                size="sm"
                                style={styles.cancelButton}
                              />
                              <Button
                                title={savingEdit ? 'Saving...' : 'Save Description'}
                                accentScheme="worker"
                                loading={savingEdit}
                                onPress={() => handleSaveEdit(service.id)}
                                size="sm"
                                style={styles.flexButton}
                              />
                            </View>
                          </View>
                        )}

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
                                accentScheme="worker"
                                disabled={isDeleting}
                                onPress={() => setDeletingServiceId(null)}
                                size="sm"
                                style={styles.deleteCancelBtn}
                              />
                              <Button
                                title={isDeleting ? 'Removing...' : 'Remove'}
                                accentScheme="worker"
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

      {/* Sign Out Confirmation Bottom Sheet */}
      <ConfirmBottomSheet
        visible={showSignOutSheet}
        accentScheme="worker"
        onClose={() => {
          if (!signingOut) setShowSignOutSheet(false);
        }}
        title="Sign Out of FixMo?"
        subtitle="You can sign back in anytime to manage your Barangay Tinago job orders."
        iconName="log-out-outline"
        iconTone="error"
        cancelLabel="Cancel"
        confirmLabel={signingOut ? 'Signing Out...' : 'Sign Out'}
        confirmVariant="danger"
        confirmLoading={signingOut}
        onConfirm={() => void handleConfirmSignOut()}
      />

      {/* Hotline / About Info Bottom Sheet */}
      <ConfirmBottomSheet
        visible={infoModal !== null}
        accentScheme="worker"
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

      <RecentReviewsSheet
        visible={reviewsSheetVisible}
        onClose={() => setReviewsSheetVisible(false)}
        reviews={reviews}
        averageRating={ratingSummary.averageRating}
        reviewCount={ratingSummary.reviewCount}
        accentScheme="worker"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  pressedFade: {
    opacity: 0.78,
  },
  screen: {
    flex: 1,
    backgroundColor: WorkerTheme.canvas,
  },
  scrollContent: {
    gap: Spacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    backgroundColor: WorkerTheme.canvas,
  },
  topBarLeft: {
    flex: 1,
    minWidth: 0,
  },
  topBarTitle: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  topBarSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  idCardWrap: {
    paddingHorizontal: Spacing.lg,
  },
  idHeroCard: {
    backgroundColor: WorkerTheme.headerBg,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
    ...Shadows.elevated,
  },
  heroProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  avatarTouchWrap: {
    position: 'relative',
  },
  cameraEditBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: WorkerTheme.accent,
    borderWidth: 2,
    borderColor: WorkerTheme.headerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroIdentity: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  heroName: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroHandle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextSubtle,
  },
  heroEmail: {
    fontSize: Typography.sizes.xxs,
    color: Colors.heroTextMuted,
    marginTop: 3,
  },
  heroPhone: {
    fontSize: Typography.sizes.xxs,
    color: '#94A3B8',
    marginTop: 1,
  },
  idMetricsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.10)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    paddingVertical: Spacing.md,
  },
  idMetricCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  idMetricColInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  idMetricValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  idMetricValue: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
  },
  idMetricLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.medium,
    color: '#94A3B8',
  },
  idMetricDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  bodyContainer: {
    paddingHorizontal: Spacing.lg,
  },
  skillsCard: {
    marginBottom: Spacing.lg,
    borderRadius: WorkerTheme.radiusCard,
    borderColor: WorkerTheme.border,
  },
  skillsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  skillsHeaderLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  skillsManageLink: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.accent,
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
    backgroundColor: WorkerTheme.accentLight,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: WorkerTheme.radiusPill,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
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
    borderRadius: WorkerTheme.radiusCard,
    borderColor: WorkerTheme.border,
  },
  addServicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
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
    color: WorkerTheme.accent,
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
    borderColor: WorkerTheme.accent,
    backgroundColor: WorkerTheme.accentLight,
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
    color: WorkerTheme.accent,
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
  messageBanner: {
    marginBottom: Spacing.md,
  },
  formButtonRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  flexButton: {
    flex: 1.5,
  },
  cancelButton: {
    flex: 1,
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
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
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
    flex: 1.5,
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
    backgroundColor: WorkerTheme.canvas,
  },
  modalScrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
  },
});
