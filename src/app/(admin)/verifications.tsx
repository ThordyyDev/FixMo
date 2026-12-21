import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Modal,
  Pressable,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
} from '@/constants/theme';
import {
  Header,
  Avatar,
  StatusBadge,
  LoadingIndicator,
  EmptyState,
  ErrorMessage,
  Card,
  Button,
  TextInput,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import {
  checkIsAdmin,
  getAllAdminWorkers,
  getAdminDashboardStats,
  adminUpdateWorkerVerification,
  getAllServiceCategoriesForAdmin,
  adminToggleServiceCategory,
} from '@/services/admin';
import {
  countUploadedWorkerDocuments,
  getSignedWorkerDocumentUrl,
  WORKER_DOCUMENT_DEFINITIONS,
} from '@/services/workerDocuments';
import {
  AdminDashboardStats,
  AdminWorkerItem,
  ServiceCategory,
  WorkerDocumentKey,
  WorkerVerificationStatus,
} from '@/types';

type AdminTab = 'pending' | 'workers' | 'categories';
type WorkerStatusFilter = 'all' | 'verified' | 'rejected' | 'suspended';

interface PendingDecision {
  worker: AdminWorkerItem;
  decision: WorkerVerificationStatus;
}

export default function AdminVerificationsScreen() {
  const { user, signOut } = useAuth();
  const isWeb = Platform.OS === 'web';

  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(isWeb);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState<boolean>(false);

  // Dashboard Data
  const [activeTab, setActiveTab] = useState<AdminTab>('pending');
  const [workers, setWorkers] = useState<AdminWorkerItem[]>([]);
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Worker Management Filters
  const [statusFilter, setStatusFilter] = useState<WorkerStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Processing & Decision Modal (with optional rejection/suspension reason)
  const [processingWorkerId, setProcessingWorkerId] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<PendingDecision | null>(null);
  const [reasonInput, setReasonInput] = useState<string>('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [togglingCategoryId, setTogglingCategoryId] = useState<string | null>(null);

  // 4-Document Inspector Modal
  const [inspectingWorker, setInspectingWorker] = useState<AdminWorkerItem | null>(null);
  const [inspectDocUrls, setInspectDocUrls] = useState<Partial<Record<WorkerDocumentKey, string>>>({});
  const [loadingDocs, setLoadingDocs] = useState<boolean>(false);
  const [zoomedDoc, setZoomedDoc] = useState<{ title: string; url: string } | null>(null);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const verifyAdminAccess = useCallback(async () => {
    if (!isWeb) return;
    setCheckingAuth(true);
    setAuthError(null);

    try {
      const { isAdmin: authorized, error } = await checkIsAdmin();
      if (error) {
        setAuthError(error.message);
        setIsAdmin(false);
        return;
      }

      setIsAdmin(authorized);
      if (!authorized) {
        setAuthError('Access restricted: Only designated administrators can view this portal.');
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to authenticate administrator permissions.';
      setAuthError(msg);
      setIsAdmin(false);
    } finally {
      setCheckingAuth(false);
    }
  }, [isWeb]);

  const loadAdminDashboard = useCallback(async () => {
    setLoadingData(true);
    setFetchError(null);

    try {
      const [workersRes, statsRes, categoriesRes] = await Promise.all([
        getAllAdminWorkers(),
        getAdminDashboardStats(),
        getAllServiceCategoriesForAdmin(),
      ]);

      if (workersRes.error) {
        setFetchError(workersRes.error.message);
      } else {
        setWorkers(workersRes.data);
      }

      if (!statsRes.error) {
        setStats(statsRes.data);
      }

      if (!categoriesRes.error) {
        setCategories(categoriesRes.data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load Admin Dashboard data.';
      setFetchError(msg);
    } finally {
      setLoadingData(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isWeb) return;
    const timer = setTimeout(() => {
      void verifyAdminAccess();
    }, 0);
    return () => clearTimeout(timer);
  }, [isWeb, verifyAdminAccess]);

  useEffect(() => {
    if (!isWeb || !isAdmin) return;
    const timer = setTimeout(() => {
      void loadAdminDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [isWeb, isAdmin, loadAdminDashboard]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    if (!isAdmin) {
      void verifyAdminAccess();
    } else {
      void loadAdminDashboard();
    }
  }, [isAdmin, verifyAdminAccess, loadAdminDashboard]);

  const handleOpenDocumentInspector = async (worker: AdminWorkerItem) => {
    setInspectingWorker(worker);
    setInspectDocUrls({});
    setLoadingDocs(true);

    try {
      const pairs = await Promise.all(
        WORKER_DOCUMENT_DEFINITIONS.map(async (def) => {
          const path = worker[def.key];
          if (!path) return [def.key, ''] as const;
          const { url } = await getSignedWorkerDocumentUrl(path, 3600);
          return [def.key, url || ''] as const;
        })
      );

      const urlMap: Partial<Record<WorkerDocumentKey, string>> = {};
      for (const [k, u] of pairs) {
        if (u) urlMap[k] = u;
      }
      setInspectDocUrls(urlMap);
    } finally {
      setLoadingDocs(false);
    }
  };

  const openDecisionModal = (worker: AdminWorkerItem, decision: WorkerVerificationStatus) => {
    setReasonInput(worker.rejection_reason || '');
    setReasonError(null);
    setPendingDecision({ worker, decision });
  };

  const confirmVerificationDecision = async () => {
    if (!pendingDecision) return;
    const { worker, decision } = pendingDecision;

    if ((decision === 'rejected' || decision === 'suspended') && reasonInput.trim().length < 5) {
      setReasonError('Please enter a brief reason (at least 5 characters) for the worker.');
      return;
    }

    const workerName =
      worker.profile?.full_name || `@${worker.profile?.username || 'Worker'}`;

    setPendingDecision(null);
    setProcessingWorkerId(worker.id);
    setActionSuccessMessage(null);
    setFetchError(null);

    try {
      const { data, error } = await adminUpdateWorkerVerification(
        worker.id,
        decision,
        decision === 'rejected' || decision === 'suspended' ? reasonInput.trim() : null
      );

      if (error) {
        setFetchError(error.message || 'An error occurred while updating worker status.');
      } else if (data) {
        const label =
          decision === 'verified'
            ? 'approved and verified'
            : decision === 'rejected'
            ? 'rejected'
            : decision === 'suspended'
            ? 'suspended'
            : 'moved back to pending';
        setActionSuccessMessage(`Successfully ${label} ${workerName}.`);
        if (inspectingWorker?.id === worker.id) {
          setInspectingWorker(null);
        }
        await loadAdminDashboard();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update worker status.';
      setFetchError(msg);
    } finally {
      setProcessingWorkerId(null);
    }
  };

  const handleToggleCategory = async (category: ServiceCategory) => {
    if (togglingCategoryId) return;
    setTogglingCategoryId(category.id);
    setActionSuccessMessage(null);
    setFetchError(null);

    try {
      const { data, error } = await adminToggleServiceCategory(category.id, !category.is_active);
      if (error) {
        setFetchError(error.message);
      } else if (data) {
        setCategories((prev) => prev.map((c) => (c.id === category.id ? data : c)));
        setActionSuccessMessage(
          `${data.name} is now ${data.is_active ? 'Active' : 'Hidden'} for Barangay Tinago residents.`
        );
      }
    } finally {
      setTogglingCategoryId(null);
    }
  };

  const pendingWorkers = useMemo(
    () => workers.filter((w) => w.verification_status === 'pending'),
    [workers]
  );

  const filteredManagedWorkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workers.filter((w) => {
      if (statusFilter === 'all') {
        if (w.verification_status === 'pending') return false;
      } else if (w.verification_status !== statusFilter) {
        return false;
      }

      if (!q) return true;
      const name = (w.profile?.full_name || '').toLowerCase();
      const username = (w.profile?.username || '').toLowerCase();
      const area = (w.service_area || '').toLowerCase();
      return name.includes(q) || username.includes(q) || area.includes(q);
    });
  }, [workers, statusFilter, searchQuery]);

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return 'Recent';
    try {
      return new Date(isoString).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return 'Recent';
    }
  };

  const renderSignOutHeaderButton = () => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sign Out"
      disabled={signingOut}
      onPress={handleSignOut}
      style={({ pressed }) => [styles.headerSignOutBtn, pressed && { opacity: 0.75 }]}
    >
      <Ionicons name="log-out-outline" size={16} color={Colors.error} />
      <Text style={styles.headerSignOutText}>
        {signingOut ? 'Signing Out...' : 'Sign Out'}
      </Text>
    </Pressable>
  );

  // --- GUARD: PC-ONLY ADMIN PORTAL (BLOCKED ON MOBILE PHONES) ---
  if (!isWeb) {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.screen}>
        <View style={styles.pcOnlyContainer}>
          <View style={styles.pcOnlyIconBox}>
            <Ionicons name="desktop-outline" size={44} color={Colors.accent} />
          </View>
          <Text style={styles.pcOnlyTitle}>Admin Portal is PC-Only</Text>
          <Text style={styles.pcOnlyMessage}>
            The Barangay Tinago Admin Verification Portal is restricted to desktop/laptop web
            browsers so administrators can carefully inspect worker clearances and identification
            documents.
          </Text>
          {user?.email ? (
            <View style={styles.pcOnlyAccountPill}>
              <Ionicons name="shield-checkmark-outline" size={14} color={Colors.textSecondary} />
              <Text style={styles.pcOnlyAccountText}>Signed in as {user.email}</Text>
            </View>
          ) : null}
          <Button
            title={signingOut ? 'Signing Out...' : 'Sign Out'}
            variant="primary"
            size="lg"
            loading={signingOut}
            disabled={signingOut}
            onPress={handleSignOut}
            leftIcon={<Ionicons name="log-out-outline" size={18} color={Colors.textInverse} />}
            style={styles.pcOnlySignOutBtn}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (checkingAuth) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <Header
          title="Barangay Tinago Admin Portal"
          subtitle="Verifying credentials..."
          rightAction={renderSignOutHeaderButton()}
          showBorder
        />
        <View style={styles.centerContainer}>
          <LoadingIndicator size="large" message="Verifying administrator privileges..." />
        </View>
      </SafeAreaView>
    );
  }

  if (!isAdmin) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <Header
          title="Barangay Tinago Admin Portal"
          rightAction={renderSignOutHeaderButton()}
          showBorder
        />
        <View style={styles.centerContainer}>
          <Ionicons name="shield-outline" size={64} color={Colors.textTertiary} />
          <Text style={styles.unauthTitle}>Access Denied</Text>
          <Text style={styles.unauthMessage}>
            {authError ||
              'Only authorized FixMo administrators can access this portal and manage worker verifications.'}
          </Text>
          <Button
            title={signingOut ? 'Signing Out...' : 'Sign Out'}
            variant="outline"
            loading={signingOut}
            onPress={handleSignOut}
            style={styles.unauthButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  const renderWorkerCard = (worker: AdminWorkerItem, mode: 'pending' | 'manage') => {
    const isProcessing = processingWorkerId === worker.id;
    const displayName = worker.profile?.full_name || `@${worker.profile?.username || 'Worker'}`;
    const username = worker.profile?.username ? `@${worker.profile.username}` : '';
    const docStats = countUploadedWorkerDocuments(worker);

    const statusBadgeProps =
      worker.verification_status === 'verified'
        ? { label: 'Verified', status: 'success' as const }
        : worker.verification_status === 'rejected'
        ? { label: 'Rejected', status: 'error' as const }
        : worker.verification_status === 'suspended'
        ? { label: 'Suspended', status: 'error' as const }
        : { label: 'Pending Review', status: 'warning' as const };

    return (
      <Card key={worker.id} variant="elevated" style={styles.workerCard}>
        <View style={styles.workerHeader}>
          <Avatar
            name={displayName}
            source={worker.profile?.avatar_url ? { uri: worker.profile.avatar_url } : undefined}
            size="lg"
            isVerified={worker.verification_status === 'verified'}
          />
          <View style={styles.workerMainInfo}>
            <View style={styles.workerTopLine}>
              <Text style={styles.workerName}>{displayName}</Text>
              <StatusBadge
                label={statusBadgeProps.label}
                status={statusBadgeProps.status}
                size="sm"
                showDot
              />
              <StatusBadge
                label={`${docStats.uploaded}/4 Docs`}
                status={docStats.allUploaded ? 'success' : 'warning'}
                size="sm"
              />
            </View>
            <Text style={styles.workerHandle}>
              {username}
              {worker.profile?.age ? ` • Age ${worker.profile.age}` : ''}
              {worker.profile?.phone ? ` • ${worker.profile.phone}` : ''}
            </Text>
          </View>
        </View>

        <View style={styles.detailsContainer}>
          <View style={styles.detailRow}>
            <Ionicons name="briefcase-outline" size={15} color={Colors.textSecondary} />
            <Text style={styles.detailText}>
              Experience: {worker.experience_years ?? 0}{' '}
              {worker.experience_years === 1 ? 'year' : 'years'}
            </Text>
          </View>
          {worker.service_area ? (
            <View style={styles.detailRow}>
              <Ionicons name="location-outline" size={15} color={Colors.textSecondary} />
              <Text style={styles.detailText}>Area: {worker.service_area}</Text>
            </View>
          ) : null}
          <View style={styles.detailRow}>
            <Ionicons name="calendar-outline" size={15} color={Colors.textSecondary} />
            <Text style={styles.detailText}>Applied: {formatDate(worker.created_at)}</Text>
          </View>
        </View>

        {worker.bio ? (
          <View style={styles.bioContainer}>
            <Text style={styles.bioLabel}>Worker Bio & Specialties</Text>
            <Text style={styles.bioText} numberOfLines={3}>
              {worker.bio}
            </Text>
          </View>
        ) : null}

        {worker.rejection_reason ? (
          <View style={styles.reasonBox}>
            <Ionicons name="information-circle-outline" size={16} color={Colors.errorDark} />
            <Text style={styles.reasonBoxText}>Reason: {worker.rejection_reason}</Text>
          </View>
        ) : null}

        <View style={styles.actionRow}>
          <Button
            title={`Inspect Documents (${docStats.uploaded}/4)`}
            variant="secondary"
            size="sm"
            onPress={() => void handleOpenDocumentInspector(worker)}
            leftIcon={<Ionicons name="document-text-outline" size={15} color={Colors.accent} />}
            style={styles.actionBtn}
          />

          {mode === 'pending' ? (
            <>
              <Button
                title="Reject"
                variant="outline"
                size="sm"
                disabled={isProcessing}
                onPress={() => openDecisionModal(worker, 'rejected')}
                style={[styles.actionBtn, styles.rejectBtn]}
              />
              <Button
                title={isProcessing ? 'Processing...' : 'Approve'}
                variant="primary"
                size="sm"
                loading={isProcessing}
                disabled={isProcessing}
                onPress={() => openDecisionModal(worker, 'verified')}
                style={[styles.actionBtn, styles.approveBtn]}
              />
            </>
          ) : worker.verification_status === 'verified' ? (
            <Button
              title="Suspend Worker"
              variant="outline"
              size="sm"
              disabled={isProcessing}
              onPress={() => openDecisionModal(worker, 'suspended')}
              style={[styles.actionBtn, styles.rejectBtn]}
            />
          ) : (
            <Button
              title="Approve / Re-Verify"
              variant="primary"
              size="sm"
              loading={isProcessing}
              disabled={isProcessing}
              onPress={() => openDecisionModal(worker, 'verified')}
              style={[styles.actionBtn, styles.approveBtn]}
            />
          )}
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <Header
        title="Barangay Tinago Admin Portal"
        subtitle={`Signed in as ${user?.email || 'Administrator'} (PC Dashboard)`}
        rightAction={renderSignOutHeaderButton()}
        showBorder
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.accent}
          />
        }
      >
        <View style={styles.desktopContainer}>
          {/* Feedback Banners */}
          {actionSuccessMessage ? (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={20} color={Colors.successDark} />
              <Text style={styles.successText}>{actionSuccessMessage}</Text>
              <TouchableOpacity onPress={() => setActionSuccessMessage(null)}>
                <Ionicons name="close" size={16} color={Colors.successDark} />
              </TouchableOpacity>
            </View>
          ) : null}

          {fetchError ? (
            <ErrorMessage
              message={fetchError}
              onRetry={loadAdminDashboard}
              style={styles.errorContainer}
            />
          ) : null}

          {/* Top 4 Live Stats Cards */}
          <View style={styles.statsGrid}>
            <View style={styles.statTile}>
              <Text style={[styles.statNumber, { color: Colors.warningDark }]}>
                {stats?.pendingWorkers ?? pendingWorkers.length}
              </Text>
              <Text style={styles.statLabel}>Pending Review</Text>
            </View>
            <View style={styles.statTile}>
              <Text style={[styles.statNumber, { color: Colors.successDark }]}>
                {stats?.verifiedWorkers ?? 0}
              </Text>
              <Text style={styles.statLabel}>Verified Workers</Text>
            </View>
            <View style={styles.statTile}>
              <Text style={[styles.statNumber, { color: Colors.accent }]}>
                {stats?.totalSeekers ?? 0}
              </Text>
              <Text style={styles.statLabel}>Registered Seekers</Text>
            </View>
            <View style={styles.statTile}>
              <Text style={styles.statNumber}>
                {stats?.activeRequests ?? 0} / {stats?.totalRequests ?? 0}
              </Text>
              <Text style={styles.statLabel}>Active / Total Jobs</Text>
            </View>
          </View>

          {/* Navigation Tabs */}
          <View style={styles.tabsRow}>
            <Pressable
              onPress={() => setActiveTab('pending')}
              style={[styles.tabPill, activeTab === 'pending' && styles.tabPillActive]}
            >
              <Ionicons
                name="time-outline"
                size={16}
                color={activeTab === 'pending' ? Colors.textInverse : Colors.textSecondary}
              />
              <Text
                style={[styles.tabPillText, activeTab === 'pending' && styles.tabPillTextActive]}
              >
                Verification Queue ({pendingWorkers.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('workers')}
              style={[styles.tabPill, activeTab === 'workers' && styles.tabPillActive]}
            >
              <Ionicons
                name="people-outline"
                size={16}
                color={activeTab === 'workers' ? Colors.textInverse : Colors.textSecondary}
              />
              <Text
                style={[styles.tabPillText, activeTab === 'workers' && styles.tabPillTextActive]}
              >
                Manage Workers ({workers.length - pendingWorkers.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('categories')}
              style={[styles.tabPill, activeTab === 'categories' && styles.tabPillActive]}
            >
              <Ionicons
                name="grid-outline"
                size={16}
                color={activeTab === 'categories' ? Colors.textInverse : Colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabPillText,
                  activeTab === 'categories' && styles.tabPillTextActive,
                ]}
              >
                Service Categories ({categories.length})
              </Text>
            </Pressable>

            <TouchableOpacity
              onPress={loadAdminDashboard}
              disabled={loadingData}
              style={styles.refreshIconBtn}
            >
              {loadingData ? (
                <ActivityIndicator size="small" color={Colors.accent} />
              ) : (
                <Ionicons name="refresh" size={18} color={Colors.textSecondary} />
              )}
            </TouchableOpacity>
          </View>

          {/* TAB 1: VERIFICATION QUEUE */}
          {activeTab === 'pending' ? (
            loadingData && workers.length === 0 ? (
              <View style={styles.loadingBox}>
                <LoadingIndicator size="large" message="Loading pending applications..." />
              </View>
            ) : pendingWorkers.length === 0 ? (
              <EmptyState
                iconName="checkmark-done-circle-outline"
                title="Verification Queue Clear"
                description="All pending skilled worker applications in Barangay Tinago have been reviewed."
                actionText="Refresh Queue"
                onActionPress={loadAdminDashboard}
                style={styles.emptyStateContainer}
              />
            ) : (
              pendingWorkers.map((w) => renderWorkerCard(w, 'pending'))
            )
          ) : null}

          {/* TAB 2: MANAGE WORKERS */}
          {activeTab === 'workers' ? (
            <View style={{ gap: Spacing.md }}>
              <View style={styles.filterToolbar}>
                <View style={styles.searchInputWrap}>
                  <TextInput
                    placeholder="Search worker by name, @username, or area..."
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    leftIcon={<Ionicons name="search" size={16} color={Colors.textTertiary} />}
                  />
                </View>

                <View style={styles.filterChipsRow}>
                  {(['all', 'verified', 'rejected', 'suspended'] as WorkerStatusFilter[]).map(
                    (f) => (
                      <Pressable
                        key={f}
                        onPress={() => setStatusFilter(f)}
                        style={[
                          styles.filterChip,
                          statusFilter === f && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            statusFilter === f && styles.filterChipTextActive,
                          ]}
                        >
                          {f.charAt(0).toUpperCase() + f.slice(1)}
                        </Text>
                      </Pressable>
                    )
                  )}
                </View>
              </View>

              {filteredManagedWorkers.length === 0 ? (
                <EmptyState
                  iconName="people-outline"
                  title="No Workers Found"
                  description="No workers match the selected filter or search query."
                  style={styles.emptyStateContainer}
                />
              ) : (
                filteredManagedWorkers.map((w) => renderWorkerCard(w, 'manage'))
              )}
            </View>
          ) : null}

          {/* TAB 3: SERVICE CATEGORIES */}
          {activeTab === 'categories' ? (
            <View style={{ gap: Spacing.sm }}>
              {categories.map((cat) => {
                const isToggling = togglingCategoryId === cat.id;
                return (
                  <Card key={cat.id} variant="outlined" style={styles.categoryAdminCard}>
                    <View style={styles.categoryAdminLeft}>
                      <View style={styles.categoryAdminIcon}>
                        <Ionicons name="construct-outline" size={18} color={Colors.accent} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.categoryAdminTitleRow}>
                          <Text style={styles.categoryAdminName}>{cat.name}</Text>
                          <StatusBadge
                            label={cat.is_active ? 'Active' : 'Hidden'}
                            status={cat.is_active ? 'success' : 'neutral'}
                            size="sm"
                          />
                        </View>
                        {cat.description ? (
                          <Text style={styles.categoryAdminDesc}>{cat.description}</Text>
                        ) : null}
                      </View>
                    </View>
                    <Button
                      title={
                        isToggling
                          ? 'Saving...'
                          : cat.is_active
                          ? 'Disable'
                          : 'Enable'
                      }
                      variant={cat.is_active ? 'outline' : 'primary'}
                      size="sm"
                      disabled={isToggling}
                      onPress={() => void handleToggleCategory(cat)}
                    />
                  </Card>
                );
              })}
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* ==================== 4-DOCUMENT INSPECTOR MODAL ==================== */}
      <Modal
        visible={inspectingWorker !== null}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setInspectingWorker(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.inspectorCard}>
            <View style={styles.inspectorHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  Verification Documents —{' '}
                  {inspectingWorker?.profile?.full_name ||
                    `@${inspectingWorker?.profile?.username || 'Worker'}`}
                </Text>
                <Text style={styles.inspectorSubtitle}>
                  Barangay Tinago required clearances (Police, NBI, Residency, Valid ID)
                </Text>
              </View>
              <Pressable onPress={() => setInspectingWorker(null)} hitSlop={8}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </Pressable>
            </View>

            {loadingDocs ? (
              <View style={styles.inspectorLoading}>
                <LoadingIndicator size="large" message="Loading private signed document URLs..." />
              </View>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.inspectorGrid}
              >
                {WORKER_DOCUMENT_DEFINITIONS.map((def) => {
                  const hasPath = Boolean(inspectingWorker?.[def.key]);
                  const url = inspectDocUrls[def.key];

                  return (
                    <View key={def.key} style={styles.inspectorDocTile}>
                      <View style={styles.inspectorDocHeader}>
                        <Text style={styles.inspectorDocTitle}>{def.title}</Text>
                        <StatusBadge
                          label={hasPath ? 'Uploaded' : 'Missing'}
                          status={hasPath ? 'success' : 'error'}
                          size="sm"
                        />
                      </View>

                      {url ? (
                        <Pressable
                          onPress={() => setZoomedDoc({ title: def.title, url })}
                          style={styles.inspectorImageBox}
                        >
                          <Image
                            source={{ uri: url }}
                            style={styles.inspectorImage}
                            resizeMode="cover"
                          />
                          <View style={styles.zoomHintPill}>
                            <Ionicons name="expand-outline" size={12} color={Colors.textInverse} />
                            <Text style={styles.zoomHintText}>Zoom</Text>
                          </View>
                        </Pressable>
                      ) : (
                        <View style={styles.missingDocBox}>
                          <Ionicons
                            name="document-outline"
                            size={28}
                            color={Colors.textTertiary}
                          />
                          <Text style={styles.missingDocText}>Not uploaded yet</Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            )}

            {inspectingWorker ? (
              <View style={styles.inspectorFooter}>
                <Button
                  title="Close"
                  variant="outline"
                  size="sm"
                  onPress={() => setInspectingWorker(null)}
                />
                <View style={styles.inspectorFooterRight}>
                  {inspectingWorker.verification_status !== 'rejected' ? (
                    <Button
                      title="Reject with Reason"
                      variant="outline"
                      size="sm"
                      onPress={() => openDecisionModal(inspectingWorker, 'rejected')}
                      style={styles.rejectBtn}
                    />
                  ) : null}
                  {inspectingWorker.verification_status !== 'verified' ? (
                    <Button
                      title="Approve Worker"
                      variant="primary"
                      size="sm"
                      onPress={() => openDecisionModal(inspectingWorker, 'verified')}
                    />
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* ==================== FULL-SIZE DOCUMENT ZOOM MODAL ==================== */}
      <Modal
        visible={zoomedDoc !== null}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setZoomedDoc(null)}
      >
        <View style={styles.zoomBackdrop}>
          <View style={styles.zoomHeader}>
            <Text style={styles.zoomTitle}>{zoomedDoc?.title}</Text>
            <Pressable onPress={() => setZoomedDoc(null)} style={styles.zoomCloseBtn}>
              <Ionicons name="close" size={24} color={Colors.textInverse} />
            </Pressable>
          </View>
          {zoomedDoc?.url ? (
            <Image
              source={{ uri: zoomedDoc.url }}
              style={styles.zoomImage}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>

      {/* ==================== APPROVE / REJECT / SUSPEND CONFIRMATION MODAL ==================== */}
      <Modal
        visible={pendingDecision !== null}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setPendingDecision(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {pendingDecision?.decision === 'verified'
                ? 'Approve Worker Verification'
                : pendingDecision?.decision === 'suspended'
                ? 'Suspend Skilled Worker'
                : 'Reject Worker Verification'}
            </Text>
            <Text style={styles.modalMessage}>
              {pendingDecision?.decision === 'verified'
                ? `Approve ${
                    pendingDecision.worker.profile?.full_name ||
                    `@${pendingDecision.worker.profile?.username || 'this worker'}`
                  } so Barangay Tinago residents can discover and book them?`
                : `Enter a clear reason for ${
                    pendingDecision?.decision === 'suspended' ? 'suspending' : 'rejecting'
                  } ${
                    pendingDecision?.worker.profile?.full_name ||
                    `@${pendingDecision?.worker.profile?.username || 'this worker'}`
                  }. This message will be shown to the worker.`}
            </Text>

            {pendingDecision?.decision === 'rejected' ||
            pendingDecision?.decision === 'suspended' ? (
              <TextInput
                label="Reason (Required)"
                required
                multiline
                numberOfLines={3}
                placeholder="e.g. NBI Clearance photo is blurry — please upload a clearer copy."
                value={reasonInput}
                onChangeText={(text) => {
                  setReasonInput(text);
                  if (reasonError) setReasonError(null);
                }}
                errorText={reasonError || undefined}
                containerStyle={{ marginBottom: Spacing.md }}
              />
            ) : null}

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                onPress={() => setPendingDecision(null)}
                style={styles.modalActionBtn}
              />
              <Button
                title={
                  pendingDecision?.decision === 'verified'
                    ? 'Approve'
                    : pendingDecision?.decision === 'suspended'
                    ? 'Suspend'
                    : 'Reject'
                }
                variant={pendingDecision?.decision === 'verified' ? 'primary' : 'danger'}
                size="sm"
                onPress={() => void confirmVerificationDecision()}
                style={styles.modalActionBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerSignOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
  },
  headerSignOutText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.errorDark,
  },
  pcOnlyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxl,
    gap: Spacing.md,
  },
  pcOnlyIconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  pcOnlyTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  pcOnlyMessage: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 340,
  },
  pcOnlyAccountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  pcOnlyAccountText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  pcOnlySignOutBtn: {
    marginTop: Spacing.sm,
    minWidth: 200,
    borderRadius: BorderRadius.full,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
    alignItems: 'center',
  },
  desktopContainer: {
    width: '100%',
    maxWidth: 1040,
    gap: Spacing.md,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  unauthTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  unauthMessage: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing.xl,
  },
  unauthButton: {
    minWidth: 160,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.successLight,
    borderColor: Colors.successBorder,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  successText: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.successDark,
    fontWeight: Typography.weights.medium,
  },
  errorContainer: {
    marginBottom: Spacing.xs,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statTile: {
    flex: 1,
    minWidth: 180,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    alignItems: 'center',
    ...Shadows.subtle,
  },
  statNumber: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  statLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
  },
  tabPillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  tabPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  tabPillTextActive: {
    color: Colors.textInverse,
  },
  refreshIconBtn: {
    marginLeft: 'auto',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterToolbar: {
    gap: Spacing.sm,
  },
  searchInputWrap: {
    maxWidth: 460,
  },
  filterChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accent,
  },
  filterChipText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  filterChipTextActive: {
    color: Colors.accent,
    fontWeight: Typography.weights.bold,
  },
  loadingBox: {
    paddingVertical: Spacing.xxl,
  },
  emptyStateContainer: {
    marginTop: Spacing.md,
  },
  workerCard: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  workerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  workerMainInfo: {
    flex: 1,
  },
  workerTopLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  workerName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginRight: Spacing.xs,
  },
  workerHandle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  detailsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
    gap: Spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  detailText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
  },
  bioContainer: {
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  bioLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  bioText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    lineHeight: 18,
  },
  reasonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.errorLight,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
  },
  reasonBoxText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  actionBtn: {
    minWidth: 130,
  },
  rejectBtn: {
    borderColor: Colors.errorBorder,
  },
  approveBtn: {
    backgroundColor: Colors.accent,
  },
  categoryAdminCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
  },
  categoryAdminLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  categoryAdminIcon: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryAdminTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  categoryAdminName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  categoryAdminDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 21, 40, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    ...Shadows.elevated,
  },
  modalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  modalMessage: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  modalActionBtn: {
    flex: 1,
  },
  inspectorCard: {
    width: '100%',
    maxWidth: 820,
    maxHeight: '90%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xxl,
    padding: Spacing.lg,
    ...Shadows.elevated,
  },
  inspectorHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  inspectorSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  inspectorLoading: {
    paddingVertical: Spacing.huge,
  },
  inspectorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    paddingBottom: Spacing.md,
  },
  inspectorDocTile: {
    width: '48%',
    minWidth: 260,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  inspectorDocHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  inspectorDocTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  inspectorImageBox: {
    position: 'relative',
    height: 170,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceSecondary,
  },
  inspectorImage: {
    width: '100%',
    height: '100%',
  },
  zoomHintPill: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(11, 21, 40, 0.75)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  zoomHintText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textInverse,
    fontWeight: Typography.weights.semibold,
  },
  missingDocBox: {
    height: 170,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  missingDocText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  inspectorFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    gap: Spacing.sm,
  },
  inspectorFooterRight: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  zoomBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 21, 40, 0.94)',
    padding: Spacing.xl,
  },
  zoomHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  zoomTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  zoomCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomImage: {
    flex: 1,
    width: '100%',
  },
});
