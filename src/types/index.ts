/**
 * FixMo Shared TypeScript Types & Interfaces
 * 
 * Defines core domain models for the FixMo Capstone Project.
 */

export type UserRole = 'seeker' | 'worker' | 'admin';

export interface BaseUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  phone?: string;
  barangay: 'Tinago';
  createdAt: string;
}

/**
 * FixMo User Profile model mapped to public.profiles table in Supabase.
 */
export interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  age?: number | null;
  phone: string | null;
  avatar_url: string | null;
  role: string;
  created_at: string;
  updated_at: string;
}

export interface CreateProfileInput {
  id: string;
  username: string;
  full_name?: string | null;
  age?: number | null;
  phone?: string | null;
  avatar_url?: string | null;
  role?: 'seeker' | 'worker';
}

export interface AdminUpdateWorkerVerificationResult {
  worker_id: string;
  verification_status: WorkerVerificationStatus;
  verified_at: string | null;
  rejection_reason?: string | null;
  updated_at: string;
}

export type WorkerDocumentKey =
  | 'police_clearance_path'
  | 'nbi_clearance_path'
  | 'residency_certificate_path'
  | 'valid_id_path';

export interface AdminWorkerItem {
  id: string;
  bio: string | null;
  experience_years: number | null;
  service_area: string | null;
  availability_status: WorkerAvailabilityStatus;
  verification_status: WorkerVerificationStatus;
  verified_at: string | null;
  rejection_reason: string | null;
  documents_submitted_at: string | null;
  police_clearance_path: string | null;
  nbi_clearance_path: string | null;
  residency_certificate_path: string | null;
  valid_id_path: string | null;
  created_at: string;
  profile: {
    id: string;
    username: string;
    full_name: string | null;
    phone: string | null;
    age?: number | null;
    avatar_url: string | null;
  } | null;
}

export type PendingWorkerItem = AdminWorkerItem;

export interface AdminDashboardStats {
  totalSeekers: number;
  totalWorkers: number;
  pendingWorkers: number;
  verifiedWorkers: number;
  suspendedOrRejectedWorkers: number;
  totalRequests: number;
  activeRequests: number;
  completedRequests: number;
}

export interface UpdateProfileInput {
  full_name?: string | null;
  age?: number | null;
  phone?: string | null;
  avatar_url?: string | null;
}

export interface CompleteOnboardingInput {
  role: 'seeker' | 'worker';
  fullName: string;
  age: number;
  username: string;
  phone: string;
  bio?: string | null;
  experienceYears?: number | null;
  serviceArea?: string | null;
  categoryIds?: string[];
}

/**
 * FixMo Service Category model mapped to public.service_categories in Supabase.
 */
export interface ServiceCategory {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type DiagnosticStatus = 
  | 'pending'
  | 'analyzing'
  | 'diagnosed'
  | 'matched'
  | 'completed';

export type WorkerAvailabilityStatus = 'available' | 'unavailable';
export type WorkerVerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

/**
 * FixMo Worker Profile model mapped to public.worker_profiles in Supabase.
 */
export interface WorkerProfile {
  id: string;
  bio: string | null;
  experience_years: number | null;
  service_area: string | null;
  availability_status: WorkerAvailabilityStatus;
  verification_status: WorkerVerificationStatus;
  verified_at: string | null;
  rejection_reason?: string | null;
  documents_submitted_at?: string | null;
  police_clearance_path?: string | null;
  nbi_clearance_path?: string | null;
  residency_certificate_path?: string | null;
  valid_id_path?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  created_at: string;
  updated_at: string;
}

export interface CreateWorkerProfileInput {
  bio?: string | null;
  experience_years?: number | null;
  service_area?: string | null;
  availability_status?: WorkerAvailabilityStatus;
}

export interface UpdateWorkerProfileInput {
  bio?: string | null;
  experience_years?: number | null;
  service_area?: string | null;
  availability_status?: WorkerAvailabilityStatus;
}

/**
 * FixMo Worker Service model mapped to public.worker_services in Supabase.
 */
export interface WorkerService {
  id: string;
  worker_id: string;
  category_id: string;
  service_description: string | null;
  created_at: string;
  updated_at: string;
  category?: ServiceCategory;
}

export interface CreateWorkerServiceInput {
  category_id: string;
  service_description?: string | null;
}

export interface UpdateWorkerServiceInput {
  service_description?: string | null;
}

/**
 * FixMo Worker Discovery model mapped to public.worker_discovery view in Supabase.
 * Read-only view of verified skilled workers.
 */
export interface WorkerDiscoveryProfile {
  worker_id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  experience_years: number | null;
  service_area: string | null;
  availability_status: WorkerAvailabilityStatus;
  verification_status: WorkerVerificationStatus;
  verified_at: string | null;
  services?: WorkerService[];
}

export interface WorkerDiscoveryFilter {
  categoryId?: string | null;
  serviceArea?: string | null;
  searchQuery?: string | null;
}

/**
 * Allowed service request statuses in public.service_requests.
 */
export type ServiceRequestStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'cancelled'
  | 'on_the_way'
  | 'arrived'
  | 'in_service'
  | 'completed';

export type ServiceMode = 'home_service' | 'visit_technician';

/**
 * FixMo Service Request model mapped to public.service_requests table in Supabase.
 */
export interface ServiceRequest {
  id: string;
  seeker_id: string;
  worker_id: string;
  category_id: string;
  description: string;
  image_path: string | null;
  service_address: string;
  service_mode?: ServiceMode;
  service_latitude?: number | null;
  service_longitude?: number | null;
  worker_latitude?: number | null;
  worker_longitude?: number | null;
  worker_location_updated_at?: string | null;
  preferred_schedule: string | null;
  status: ServiceRequestStatus;
  created_at: string;
  updated_at: string;
  category?: ServiceCategory;
  seeker?: Profile;
  worker?: WorkerProfile;
}

/**
 * Input parameters for creating a new service request.
 * Note: seeker_id is always derived from the authenticated session,
 * and status is always initialized to 'pending'.
 */
export interface CreateServiceRequestInput {
  workerId: string;
  categoryId: string;
  description: string;
  serviceAddress: string;
  serviceMode?: ServiceMode;
  serviceLatitude?: number | null;
  serviceLongitude?: number | null;
  imagePath?: string | null;
  preferredSchedule?: string | null;
}

/**
 * Filter options for querying service requests.
 */
export interface ServiceRequestFilter {
  status?: ServiceRequestStatus;
  categoryId?: string;
}

/**
 * FixMo Real-Time Message model mapped to public.messages table in Supabase.
 */
export interface ChatMessage {
  id: string;
  request_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

/**
 * Conversation summary combining a service_request with its latest message & unread count.
 */
export interface ConversationSummary {
  requestId: string;
  requestStatus: ServiceRequestStatus;
  categoryName: string;
  serviceAddress: string;
  description: string;
  counterpartId: string;
  counterpartName: string;
  counterpartUsername: string;
  counterpartAvatarUrl: string | null;
  counterpartVerified: boolean;
  lastMessage: ChatMessage | null;
  unreadCount: number;
  updatedAt: string;
}

export interface WorkerReview {
  id: string;
  request_id: string;
  seeker_id: string;
  worker_id: string;
  rating: number;
  tags: string[];
  comment: string | null;
  created_at: string;
  reviewer_name?: string;
}

export interface WorkerRatingSummary {
  averageRating: number | null;
  reviewCount: number;
}

export type AppNotificationType =
  | 'request_created'
  | 'request_status'
  | 'review_received'
  | 'verification_update'
  | 'system';

export interface AppNotification {
  id: string;
  user_id: string;
  type: AppNotificationType;
  title: string;
  body: string;
  request_id: string | null;
  read_at: string | null;
  created_at: string;
}

