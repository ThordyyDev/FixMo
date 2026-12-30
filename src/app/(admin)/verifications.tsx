import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Platform,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
} from '@/constants/theme';
import {
  Header,
  LoadingIndicator,
  ErrorMessage,
  Button,
} from '@/components';
import {
  AdminNavSection,
  AdminSidebar,
  AdminTopBar,
  AdminOverviewPanel,
  AdminVerificationSplitPane,
  AdminWorkerDirectory,
  AdminCategoryGrid,
  DocumentInspectorModal,
  DocumentZoomModal,
  VerificationDecisionModal,
  PendingDecision,
  WorkerStatusFilter,
  ZoomedDocState,
  getWorkerDisplayName,
} from '@/components/admin';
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

export default function AdminVerificationsScreen() {
  const { user, signOut } = useAuth();
  const isWeb = Platform.OS === 'web';
  const { width } = useWindowDimensions();

  const isDesktop = width >= 1024;
  const isTablet = width >= 768 && width < 1024;
  const contentWidth = isDesktop ? Math.min(width - 248, 1440) : width;

  // Auth & RBAC Guard State
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(isWeb);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState<boolean>(false);

  // Navigation & Selection State
  const [activeSection, setActiveSection] = useState<AdminNavSection>('overview');
  const [selectedPendingWorkerId, setSelectedPendingWorkerId] = useState<string | null>(null);

  // Dashboard Data
  const [workers, setWorkers] = useState<AdminWorkerItem[]>([]);
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Worker Directory Filters
  const [statusFilter, setStatusFilter] = useState<WorkerStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Processing & Decision Modal State
  const [processingWorkerId, setProcessingWorkerId] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<PendingDecision | null>(null);
  const [reasonInput, setReasonInput] = useState<string>('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [togglingCategoryId, setTogglingCategoryId] = useState<string | null>(null);

  // 4-Document Inspector & Zoom Lightbox State
  const [inspectingWorker, setInspectingWorker] = useState<AdminWorkerItem | null>(null);
  const [inspectDocUrls, setInspectDocUrls] = useState<
    Partial<Record<WorkerDocumentKey, string>>
  >({});
  const [loadingDocs, setLoadingDocs] = useState<boolean>(false);
  const [zoomedDoc, setZoomedDoc] = useState<ZoomedDocState | null>(null);
  const inspectRequestIdRef = useRef(0);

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
        setAuthError(
          'Access restricted: Only designated administrators can view this portal.'
        );
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to authenticate administrator permissions.';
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
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to load Admin Dashboard data.';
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

  const handleCloseDocumentInspector = useCallback(() => {
    inspectRequestIdRef.current += 1;
    setInspectingWorker(null);
    setLoadingDocs(false);
  }, []);

  const handleOpenDocumentInspector = useCallback(async (worker: AdminWorkerItem) => {
    const requestId = ++inspectRequestIdRef.current;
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

      if (inspectRequestIdRef.current !== requestId) return;

      const urlMap: Partial<Record<WorkerDocumentKey, string>> = {};
      for (const [k, u] of pairs) {
        if (u) urlMap[k] = u;
      }
      setInspectDocUrls(urlMap);
    } catch {
      if (inspectRequestIdRef.current !== requestId) return;
      setInspectDocUrls({});
    } finally {
      if (inspectRequestIdRef.current === requestId) {
        setLoadingDocs(false);
      }
    }
  }, []);

  const openDecisionModal = useCallback(
    (worker: AdminWorkerItem, decision: WorkerVerificationStatus) => {
      setReasonInput(worker.rejection_reason || '');
      setReasonError(null);
      setPendingDecision({ worker, decision });
    },
    []
  );

  const confirmVerificationDecision = async () => {
    if (!pendingDecision) return;
    const { worker, decision } = pendingDecision;

    if (
      (decision === 'rejected' || decision === 'suspended') &&
      reasonInput.trim().length < 5
    ) {
      setReasonError(
        'Please enter a brief reason (at least 5 characters) for the worker.'
      );
      return;
    }

    const workerName = getWorkerDisplayName(worker);

    setPendingDecision(null);
    setProcessingWorkerId(worker.id);
    setActionSuccessMessage(null);
    setFetchError(null);

    try {
      const { data, error } = await adminUpdateWorkerVerification(
        worker.id,
        decision,
        decision === 'rejected' || decision === 'suspended'
          ? reasonInput.trim()
          : null
      );

      if (error) {
        setFetchError(
          error.message || 'An error occurred while updating worker status.'
        );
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
      const msg =
        err instanceof Error ? err.message : 'Failed to update worker status.';
      setFetchError(msg);
    } finally {
      setProcessingWorkerId(null);
    }
  };

  const handleToggleCategory = useCallback(
    async (category: ServiceCategory) => {
      if (togglingCategoryId) return;
      setTogglingCategoryId(category.id);
      setActionSuccessMessage(null);
      setFetchError(null);

      try {
        const { data, error } = await adminToggleServiceCategory(
          category.id,
          !category.is_active
        );
        if (error) {
          setFetchError(error.message);
        } else if (data) {
          setCategories((prev) =>
            prev.map((c) => (c.id === category.id ? data : c))
          );
          setActionSuccessMessage(
            `${data.name} is now ${
              data.is_active ? 'Active' : 'Hidden'
            } for Barangay Tinago residents.`
          );
        }
      } finally {
        setTogglingCategoryId(null);
      }
    },
    [togglingCategoryId]
  );

  const handleReviewWorkerFromOverview = useCallback((worker: AdminWorkerItem) => {
    setSelectedPendingWorkerId(worker.id);
    setActiveSection('pending');
  }, []);

  const pendingWorkers = useMemo(
    () => workers.filter((w) => w.verification_status === 'pending'),
    [workers]
  );

  const managedWorkersCount = workers.length - pendingWorkers.length;

  const activeCategoryCount = useMemo(
    () => categories.filter((c) => c.is_active).length,
    [categories]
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

  const renderSignOutHeaderButton = () => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sign Out"
      disabled={signingOut}
      onPress={handleSignOut}
      style={({ pressed }) => [
        styles.headerSignOutBtn,
        pressed && { opacity: 0.75 },
      ]}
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
      <SafeAreaView
        edges={['top', 'bottom', 'left', 'right']}
        style={styles.screen}
      >
        <View style={styles.pcOnlyContainer}>
          <View style={styles.pcOnlyIconBox}>
            <Ionicons name="desktop-outline" size={44} color={Colors.accent} />
          </View>
          <Text style={styles.pcOnlyTitle}>Admin Portal is PC-Only</Text>
          <Text style={styles.pcOnlyMessage}>
            The Barangay Tinago Admin Verification Portal is restricted to
            desktop/laptop web browsers so administrators can carefully inspect
            worker clearances and identification documents.
          </Text>
          {user?.email ? (
            <View style={styles.pcOnlyAccountPill}>
              <Ionicons
                name="shield-checkmark-outline"
                size={14}
                color={Colors.textSecondary}
              />
              <Text style={styles.pcOnlyAccountText}>
                Signed in as {user.email}
              </Text>
            </View>
          ) : null}
          <Button
            title={signingOut ? 'Signing Out...' : 'Sign Out'}
            variant="primary"
            size="lg"
            loading={signingOut}
            disabled={signingOut}
            onPress={handleSignOut}
            leftIcon={
              <Ionicons
                name="log-out-outline"
                size={18}
                color={Colors.textInverse}
              />
            }
            style={styles.pcOnlySignOutBtn}
          />
        </View>
      </SafeAreaView>
    );
  }

  // --- GUARD: VERIFYING ADMIN RPC ---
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
          <LoadingIndicator
            size="large"
            message="Verifying administrator privileges..."
          />
        </View>
      </SafeAreaView>
    );
  }

  // --- GUARD: ACCESS DENIED ---
  if (!isAdmin) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <Header
          title="Barangay Tinago Admin Portal"
          rightAction={renderSignOutHeaderButton()}
          showBorder
        />
        <View style={styles.centerContainer}>
          <Ionicons
            name="shield-outline"
            size={64}
            color={Colors.textTertiary}
          />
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

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View
        style={[
          styles.shell,
          isDesktop ? styles.shellDesktop : styles.shellNarrow,
        ]}
      >
        <AdminSidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          pendingCount={pendingWorkers.length}
          managedCount={managedWorkersCount}
          activeCategoryCount={activeCategoryCount}
          totalCategoryCount={categories.length}
          adminEmail={user?.email}
          signingOut={signingOut}
          onSignOut={handleSignOut}
          isDesktop={isDesktop}
        />

        <View style={styles.mainColumn}>
          <AdminTopBar
            activeSection={activeSection}
            pendingCount={pendingWorkers.length}
            loading={loadingData || refreshing}
            onJumpToPending={() => setActiveSection('pending')}
            onRefresh={handleRefresh}
            isDesktop={isDesktop}
          />

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              !isDesktop && styles.scrollContentNarrow,
            ]}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={Colors.accent}
              />
            }
          >
            <View style={[styles.workspaceInner, { maxWidth: 1440 }]}>
              {actionSuccessMessage ? (
                <View style={styles.successBanner}>
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={Colors.successDark}
                  />
                  <Text style={styles.successText}>{actionSuccessMessage}</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss notification"
                    onPress={() => setActionSuccessMessage(null)}
                  >
                    <Ionicons
                      name="close"
                      size={16}
                      color={Colors.successDark}
                    />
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

              {activeSection === 'overview' ? (
                <AdminOverviewPanel
                  stats={stats}
                  workers={workers}
                  pendingWorkers={pendingWorkers}
                  categories={categories}
                  isDesktop={isDesktop}
                  isTablet={isTablet}
                  onReviewWorker={handleReviewWorkerFromOverview}
                  onViewQueue={() => setActiveSection('pending')}
                  onManageTrades={() => setActiveSection('categories')}
                />
              ) : null}

              {activeSection === 'pending' ? (
                <AdminVerificationSplitPane
                  pendingWorkers={pendingWorkers}
                  selectedWorkerId={selectedPendingWorkerId}
                  onSelectWorker={setSelectedPendingWorkerId}
                  loadingData={loadingData}
                  processingWorkerId={processingWorkerId}
                  isDesktop={isDesktop}
                  containerWidth={contentWidth}
                  onRefresh={loadAdminDashboard}
                  onOpenDocumentInspector={(worker) => {
                    void handleOpenDocumentInspector(worker);
                  }}
                  onOpenDecisionModal={openDecisionModal}
                  onZoomDocument={setZoomedDoc}
                />
              ) : null}

              {activeSection === 'workers' ? (
                <AdminWorkerDirectory
                  workers={filteredManagedWorkers}
                  searchQuery={searchQuery}
                  onChangeSearchQuery={setSearchQuery}
                  statusFilter={statusFilter}
                  onChangeStatusFilter={setStatusFilter}
                  processingWorkerId={processingWorkerId}
                  containerWidth={contentWidth}
                  onOpenDocumentInspector={(worker) => {
                    void handleOpenDocumentInspector(worker);
                  }}
                  onOpenDecisionModal={openDecisionModal}
                />
              ) : null}

              {activeSection === 'categories' ? (
                <AdminCategoryGrid
                  categories={categories}
                  togglingCategoryId={togglingCategoryId}
                  containerWidth={contentWidth}
                  onToggleCategory={(cat) => {
                    void handleToggleCategory(cat);
                  }}
                />
              ) : null}
            </View>
          </ScrollView>
        </View>
      </View>

      {/* Modals */}
      <DocumentInspectorModal
        worker={inspectingWorker}
        docUrls={inspectDocUrls}
        loadingDocs={loadingDocs}
        onClose={handleCloseDocumentInspector}
        onZoomDocument={setZoomedDoc}
        onOpenDecisionModal={openDecisionModal}
      />

      <DocumentZoomModal
        zoomedDoc={zoomedDoc}
        onClose={() => setZoomedDoc(null)}
      />

      <VerificationDecisionModal
        pendingDecision={pendingDecision}
        reasonInput={reasonInput}
        reasonError={reasonError}
        onChangeReason={(text) => {
          setReasonInput(text);
          if (reasonError) setReasonError(null);
        }}
        onClose={() => setPendingDecision(null)}
        onConfirm={() => {
          void confirmVerificationDecision();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  shell: {
    flex: 1,
  },
  shellDesktop: {
    flexDirection: 'row',
  },
  shellNarrow: {
    flexDirection: 'column',
  },
  mainColumn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: Spacing.xxl,
    paddingBottom: Spacing.huge,
    alignItems: 'center',
  },
  scrollContentNarrow: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
  },
  workspaceInner: {
    width: '100%',
    gap: Spacing.lg,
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
    borderRadius: BorderRadius.xl,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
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
});
