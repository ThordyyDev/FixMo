import { supabase } from './supabase';
import {
  AdminDashboardStats,
  AdminUpdateWorkerVerificationResult,
  AdminWorkerItem,
  PendingWorkerItem,
  ServiceCategory,
  WorkerVerificationStatus,
} from '@/types';

/**
 * Sanitizes errors returned by Supabase RPC for administrative operations.
 */
export const sanitizeAdminError = (error: unknown): string => {
  if (!error) return 'An unexpected administrative error occurred.';

  const errObj = error as { message?: string; details?: string; code?: string };
  const message = errObj.message || errObj.details || '';
  const code = errObj.code || '';

  if (
    code === '42501' ||
    message.toLowerCase().includes('unauthorized') ||
    message.toLowerCase().includes('only administrators')
  ) {
    return 'Permission denied: Administrator privileges required.';
  }

  if (code === '22004' || message.toLowerCase().includes('cannot be null')) {
    return 'Verification status cannot be null.';
  }

  if (code === '22023' || message.toLowerCase().includes('invalid verification status')) {
    return 'Invalid verification status provided.';
  }

  if (code === 'P0002' || message.toLowerCase().includes('not found')) {
    return 'Worker profile not found.';
  }

  return message || 'Administrative operation failed.';
};

/**
 * Checks whether the currently authenticated user has the 'admin' role in the database.
 */
export const checkIsAdmin = async (): Promise<{ isAdmin: boolean; error: Error | null }> => {
  try {
    const { data, error } = await supabase.rpc('is_admin');

    if (error) {
      return {
        isAdmin: false,
        error: new Error(sanitizeAdminError(error)),
      };
    }

    return {
      isAdmin: !!data,
      error: null,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to verify administrator status.';
    return {
      isAdmin: false,
      error: new Error(msg),
    };
  }
};

/**
 * Updates a worker's verification status (and optional rejection/suspension reason)
 * via the secure server-side RPC.
 */
export const adminUpdateWorkerVerification = async (
  targetWorkerId: string,
  newStatus: WorkerVerificationStatus,
  rejectionReason?: string | null
): Promise<{
  data: AdminUpdateWorkerVerificationResult | null;
  error: Error | null;
}> => {
  if (!targetWorkerId || !targetWorkerId.trim()) {
    return {
      data: null,
      error: new Error('Worker ID is required.'),
    };
  }

  const validStatuses: WorkerVerificationStatus[] = [
    'pending',
    'verified',
    'rejected',
    'suspended',
  ];

  if (!validStatuses.includes(newStatus)) {
    return {
      data: null,
      error: new Error(
        `Invalid status "${newStatus}". Must be pending, verified, rejected, or suspended.`
      ),
    };
  }

  try {
    const rpcParams: Record<string, unknown> = {
      target_worker_id: targetWorkerId.trim(),
      new_status: newStatus,
      p_rejection_reason: rejectionReason?.trim() || null,
    };

    const { data, error } = await supabase.rpc('admin_update_worker_verification', rpcParams);

    if (error) {
      return {
        data: null,
        error: new Error(sanitizeAdminError(error)),
      };
    }

    return {
      data: data as AdminUpdateWorkerVerificationResult,
      error: null,
    };
  } catch (err: unknown) {
    return {
      data: null,
      error: new Error(sanitizeAdminError(err)),
    };
  }
};

/**
 * Retrieves all worker profiles (pending, verified, rejected, suspended) with
 * their 4 verification document paths and contact profile metadata for PC Admin.
 */
export const getAllAdminWorkers = async (): Promise<{
  data: AdminWorkerItem[];
  error: Error | null;
}> => {
  try {
    const { data, error } = await supabase
      .from('worker_profiles')
      .select(`
        id,
        bio,
        experience_years,
        service_area,
        availability_status,
        verification_status,
        verified_at,
        rejection_reason,
        documents_submitted_at,
        police_clearance_path,
        nbi_clearance_path,
        residency_certificate_path,
        valid_id_path,
        created_at,
        profile:profiles (
          id,
          username,
          full_name,
          phone,
          age,
          avatar_url
        )
      `)
      .order('created_at', { ascending: false });

    if (error) {
      return {
        data: [],
        error: new Error(sanitizeAdminError(error)),
      };
    }

    const items: AdminWorkerItem[] = (data || []).map((row: any) => ({
      id: row.id,
      bio: row.bio ?? null,
      experience_years: row.experience_years ?? null,
      service_area: row.service_area ?? null,
      availability_status: row.availability_status,
      verification_status: row.verification_status,
      verified_at: row.verified_at ?? null,
      rejection_reason: row.rejection_reason ?? null,
      documents_submitted_at: row.documents_submitted_at ?? null,
      police_clearance_path: row.police_clearance_path ?? null,
      nbi_clearance_path: row.nbi_clearance_path ?? null,
      residency_certificate_path: row.residency_certificate_path ?? null,
      valid_id_path: row.valid_id_path ?? null,
      created_at: row.created_at,
      profile: Array.isArray(row.profile) ? row.profile[0] : row.profile || null,
    }));

    return { data: items, error: null };
  } catch (err: unknown) {
    return {
      data: [],
      error: new Error(sanitizeAdminError(err)),
    };
  }
};

/**
 * Retrieves pending worker profiles (wrapper around getAllAdminWorkers).
 */
export const getPendingWorkers = async (): Promise<{
  data: PendingWorkerItem[];
  error: Error | null;
}> => {
  const { data, error } = await getAllAdminWorkers();
  if (error) return { data: [], error };
  return {
    data: data.filter((w) => w.verification_status === 'pending'),
    error: null,
  };
};

/**
 * Retrieves real Barangay Tinago overview stats for the PC Admin Dashboard.
 */
export const getAdminDashboardStats = async (): Promise<{
  data: AdminDashboardStats;
  error: Error | null;
}> => {
  const emptyStats: AdminDashboardStats = {
    totalSeekers: 0,
    totalWorkers: 0,
    pendingWorkers: 0,
    verifiedWorkers: 0,
    suspendedOrRejectedWorkers: 0,
    totalRequests: 0,
    activeRequests: 0,
    completedRequests: 0,
  };

  try {
    const [profilesRes, workersRes, requestsRes] = await Promise.all([
      supabase.from('profiles').select('role'),
      supabase.from('worker_profiles').select('verification_status'),
      supabase.from('service_requests').select('status'),
    ]);

    const profiles = profilesRes.data || [];
    const workers = workersRes.data || [];
    const requests = requestsRes.data || [];

    const totalSeekers = profiles.filter((p: any) => p.role === 'seeker').length;
    const totalWorkers = workers.length;
    const pendingWorkers = workers.filter((w: any) => w.verification_status === 'pending').length;
    const verifiedWorkers = workers.filter((w: any) => w.verification_status === 'verified').length;
    const suspendedOrRejectedWorkers = workers.filter(
      (w: any) => w.verification_status === 'rejected' || w.verification_status === 'suspended'
    ).length;

    const totalRequests = requests.length;
    const activeRequests = requests.filter((r: any) =>
      ['pending', 'accepted', 'on_the_way', 'arrived', 'in_service'].includes(r.status)
    ).length;
    const completedRequests = requests.filter((r: any) => r.status === 'completed').length;

    return {
      data: {
        totalSeekers,
        totalWorkers,
        pendingWorkers,
        verifiedWorkers,
        suspendedOrRejectedWorkers,
        totalRequests,
        activeRequests,
        completedRequests,
      },
      error: null,
    };
  } catch (err: unknown) {
    return {
      data: emptyStats,
      error: new Error(sanitizeAdminError(err)),
    };
  }
};

/**
 * Fetches all service categories (active and inactive) for PC Admin management.
 */
export const getAllServiceCategoriesForAdmin = async (): Promise<{
  data: ServiceCategory[];
  error: Error | null;
}> => {
  try {
    const { data, error } = await supabase
      .from('service_categories')
      .select('id, name, description, icon, is_active, created_at, updated_at')
      .order('name', { ascending: true });

    if (error) {
      return { data: [], error: new Error(sanitizeAdminError(error)) };
    }

    return { data: (data as ServiceCategory[]) || [], error: null };
  } catch (err: unknown) {
    return { data: [], error: new Error(sanitizeAdminError(err)) };
  }
};

/**
 * Toggles a service category's is_active flag (Admin only).
 */
export const adminToggleServiceCategory = async (
  categoryId: string,
  isActive: boolean
): Promise<{ data: ServiceCategory | null; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('service_categories')
      .update({
        is_active: isActive,
        updated_at: new Date().toISOString(),
      })
      .eq('id', categoryId)
      .select('id, name, description, icon, is_active, created_at, updated_at')
      .single();

    if (error) {
      return { data: null, error: new Error(sanitizeAdminError(error)) };
    }

    return { data: data as ServiceCategory, error: null };
  } catch (err: unknown) {
    return { data: null, error: new Error(sanitizeAdminError(err)) };
  }
};
