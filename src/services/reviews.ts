import { supabase } from './supabase';
import { WorkerRatingSummary, WorkerReview } from '@/types';

export const POSITIVE_REVIEW_TAGS = [
  'Punctual',
  'Clean Work',
  'Polite',
  'Fair Price',
  'Skilled',
];

export const IMPROVEMENT_REVIEW_TAGS = [
  'Late Arrival',
  'Incomplete Work',
  'Communication Issue',
  'Tools Missing',
];

export interface SubmitReviewInput {
  requestId: string;
  workerId: string;
  rating: number;
  tags?: string[];
  comment?: string | null;
}

/**
 * Submits a 1–5 star rating and optional tags/comment for a completed service request.
 */
export const submitServiceReview = async (
  input: SubmitReviewInput
): Promise<{ data: WorkerReview | null; error: Error | null }> => {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const seekerId = session?.user?.id;
  if (!seekerId) {
    return { data: null, error: new Error('Please sign in to submit a review.') };
  }

  if (input.rating < 1 || input.rating > 5) {
    return { data: null, error: new Error('Please select a rating between 1 and 5 stars.') };
  }

  const trimmedComment = input.comment?.trim() || null;

  try {
    const { data, error } = await supabase
      .from('reviews')
      .insert({
        request_id: input.requestId,
        seeker_id: seekerId,
        worker_id: input.workerId,
        rating: input.rating,
        tags: input.tags || [],
        comment: trimmedComment,
      })
      .select('id, request_id, seeker_id, worker_id, rating, tags, comment, created_at')
      .single();

    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes('duplicate') || lower.includes('unique')) {
        return { data: null, error: new Error('You have already reviewed this completed job.') };
      }
      if (lower.includes('row-level security') || lower.includes('permission')) {
        return {
          data: null,
          error: new Error('Only completed service requests can be reviewed.'),
        };
      }
      return { data: null, error: new Error(error.message) };
    }

    return { data: data as WorkerReview, error: null };
  } catch (err: unknown) {
    return {
      data: null,
      error: new Error(err instanceof Error ? err.message : 'Unable to submit review.'),
    };
  }
};

/**
 * Checks whether a service request already has a review.
 */
export const getReviewForRequest = async (
  requestId: string
): Promise<{ data: WorkerReview | null; error: Error | null }> => {
  if (!requestId) return { data: null, error: null };
  try {
    const { data, error } = await supabase
      .from('reviews')
      .select('id, request_id, seeker_id, worker_id, rating, tags, comment, created_at')
      .eq('request_id', requestId)
      .maybeSingle();

    if (error) return { data: null, error: new Error(error.message) };
    return { data: (data as WorkerReview) || null, error: null };
  } catch (err: unknown) {
    return {
      data: null,
      error: new Error(err instanceof Error ? err.message : 'Unable to load review.'),
    };
  }
};

/**
 * Fetches all reviews for a worker ordered newest first.
 */
export const getReviewsForWorker = async (
  workerId: string
): Promise<{
  data: WorkerReview[];
  summary: WorkerRatingSummary;
  error: Error | null;
}> => {
  if (!workerId) {
    return {
      data: [],
      summary: { averageRating: null, reviewCount: 0 },
      error: null,
    };
  }

  try {
    const { data, error } = await supabase
      .from('reviews')
      .select('id, request_id, seeker_id, worker_id, rating, tags, comment, created_at')
      .eq('worker_id', workerId)
      .order('created_at', { ascending: false });

    if (error) {
      return {
        data: [],
        summary: { averageRating: null, reviewCount: 0 },
        error: new Error(error.message),
      };
    }

    const rows = ((data as WorkerReview[]) || []).map((row, idx) => ({
      ...row,
      tags: Array.isArray(row.tags) ? row.tags : [],
      reviewer_name: `Barangay Tinago Resident #${Math.max(1, (data?.length || 1) - idx)}`,
    }));

    const count = rows.length;
    const avg =
      count > 0
        ? Math.round((rows.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10
        : null;

    return {
      data: rows,
      summary: { averageRating: avg, reviewCount: count },
      error: null,
    };
  } catch (err: unknown) {
    return {
      data: [],
      summary: { averageRating: null, reviewCount: 0 },
      error: new Error(err instanceof Error ? err.message : 'Unable to load reviews.'),
    };
  }
};

/**
 * Batch fetches average ratings and counts for a list of worker IDs (for Find a Worker cards).
 */
export const getWorkerRatingSummariesMap = async (
  workerIds: string[]
): Promise<Record<string, WorkerRatingSummary>> => {
  if (!workerIds.length) return {};
  try {
    const { data, error } = await supabase
      .from('reviews')
      .select('worker_id, rating')
      .in('worker_id', workerIds);

    if (error || !data) return {};

    const buckets: Record<string, { sum: number; count: number }> = {};
    for (const row of data as { worker_id: string; rating: number }[]) {
      if (!buckets[row.worker_id]) {
        buckets[row.worker_id] = { sum: 0, count: 0 };
      }
      buckets[row.worker_id].sum += row.rating;
      buckets[row.worker_id].count += 1;
    }

    const map: Record<string, WorkerRatingSummary> = {};
    for (const [wId, b] of Object.entries(buckets)) {
      map[wId] = {
        averageRating: Math.round((b.sum / b.count) * 10) / 10,
        reviewCount: b.count,
      };
    }
    return map;
  } catch {
    return {};
  }
};

/**
 * Returns a Set of request_ids that the logged-in seeker has already reviewed.
 */
export const getReviewedRequestIdsForSeeker = async (
  seekerId: string
): Promise<Record<string, number>> => {
  if (!seekerId) return {};
  try {
    const { data, error } = await supabase
      .from('reviews')
      .select('request_id, rating')
      .eq('seeker_id', seekerId);

    if (error || !data) return {};

    const map: Record<string, number> = {};
    for (const row of data as { request_id: string; rating: number }[]) {
      map[row.request_id] = row.rating;
    }
    return map;
  } catch {
    return {};
  }
};
