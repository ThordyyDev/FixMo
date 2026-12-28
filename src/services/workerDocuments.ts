import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from './supabase';
import { WorkerDocumentKey, WorkerProfile } from '@/types';

export const WORKER_DOCS_BUCKET = 'worker-verification-docs';

export interface WorkerDocumentMeta {
  key: WorkerDocumentKey;
  title: string;
  subtitle: string;
  shortLabel: string;
}

export const WORKER_DOCUMENT_DEFINITIONS: WorkerDocumentMeta[] = [
  {
    key: 'police_clearance_path',
    title: 'Police Clearance',
    subtitle: 'Recent PNP / Local Police Clearance photo',
    shortLabel: 'Police Clearance',
  },
  {
    key: 'nbi_clearance_path',
    title: 'NBI Clearance',
    subtitle: 'Clear photo of your valid NBI Clearance',
    shortLabel: 'NBI Clearance',
  },
  {
    key: 'residency_certificate_path',
    title: 'Certificate of Residency',
    subtitle: 'Issued by Barangay Tinago Hall, Cebu City',
    shortLabel: 'Residency Cert.',
  },
  {
    key: 'valid_id_path',
    title: 'Valid Government ID',
    subtitle: "PhilID, Driver's License, UMID, Voter's ID, or Passport",
    shortLabel: 'Valid ID',
  },
];

export const countUploadedWorkerDocuments = (
  worker?: Partial<WorkerProfile> | null
): { uploaded: number; total: number; allUploaded: boolean } => {
  const total = WORKER_DOCUMENT_DEFINITIONS.length;
  if (!worker) {
    return { uploaded: 0, total, allUploaded: false };
  }

  let uploaded = 0;
  for (const def of WORKER_DOCUMENT_DEFINITIONS) {
    const val = worker[def.key];
    if (typeof val === 'string' && val.trim().length > 0) {
      uploaded += 1;
    }
  }

  return { uploaded, total, allUploaded: uploaded === total };
};

function inferExtensionAndMime(
  uri: string,
  mimeType?: string | null
): { ext: string; contentType: string } {
  const lowerMime = (mimeType || '').toLowerCase();
  if (lowerMime.includes('png')) return { ext: 'png', contentType: 'image/png' };
  if (lowerMime.includes('webp')) return { ext: 'webp', contentType: 'image/webp' };
  if (lowerMime.includes('jpeg') || lowerMime.includes('jpg')) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }

  const lowerUri = uri.toLowerCase();
  if (lowerUri.endsWith('.png')) return { ext: 'png', contentType: 'image/png' };
  if (lowerUri.endsWith('.webp')) return { ext: 'webp', contentType: 'image/webp' };
  return { ext: 'jpg', contentType: 'image/jpeg' };
}

/**
 * Uploads one of the 4 required worker verification documents to private Supabase Storage
 * and saves its storage path onto public.worker_profiles.
 */
export const uploadWorkerVerificationDocument = async (
  workerId: string,
  docKey: WorkerDocumentKey,
  assetUri: string,
  mimeType?: string | null
): Promise<{ data: WorkerProfile | null; storagePath: string | null; error: Error | null }> => {
  if (!workerId) {
    return {
      data: null,
      storagePath: null,
      error: new Error('Authentication required. Please sign in again.'),
    };
  }

  try {
    let processedUri = assetUri;
    let didManipulate = false;
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        assetUri,
        [{ resize: { width: 1400 } }],
        {
          compress: 0.78,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );
      if (manipulated.uri) {
        processedUri = manipulated.uri;
        didManipulate = true;
      }
    } catch {
      // Fall back to original URI if manipulation fails on an unsupported source
    }

    const inferred = didManipulate
      ? { ext: 'jpg', contentType: 'image/jpeg' }
      : inferExtensionAndMime(processedUri, mimeType);
    const ext = inferred.ext;
    let contentType = inferred.contentType;
    const fileName = `${docKey}_${Date.now()}.${ext}`;
    const storagePath = `${workerId}/${fileName}`;

    let uploadBody: Blob | FormData;
    if (Platform.OS === 'web') {
      const response = await fetch(processedUri);
      if (!response.ok) {
        return {
          data: null,
          storagePath: null,
          error: new Error(`Unable to read selected image (HTTP ${response.status}).`),
        };
      }
      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        return {
          data: null,
          storagePath: null,
          error: new Error('Selected image appears empty. Please choose another photo.'),
        };
      }
      if (blob.size > 5 * 1024 * 1024) {
        return {
          data: null,
          storagePath: null,
          error: new Error('Image is larger than 5 MB. Please upload a smaller photo.'),
        };
      }
      if (blob.type) {
        contentType = blob.type;
      }
      uploadBody = blob;
    } else {
      // React Native native upload: FormData streams real binary bytes via OkHttp/NSURLSession
      const formData = new FormData();
      formData.append('file', {
        uri: processedUri,
        name: fileName,
        type: contentType,
      } as unknown as Blob);
      uploadBody = formData;
    }

    const { error: uploadError } = await supabase.storage
      .from(WORKER_DOCS_BUCKET)
      .upload(storagePath, uploadBody, {
        contentType,
        upsert: true,
      });

    if (uploadError) {
      const msg = uploadError.message.toLowerCase();
      if (msg.includes('bucket') && msg.includes('not found')) {
        return {
          data: null,
          storagePath: null,
          error: new Error(
            'Storage bucket missing. Please run migration 20261221120000_worker_verification_docs_and_admin_dashboard.sql in Supabase.'
          ),
        };
      }
      return {
        data: null,
        storagePath: null,
        error: new Error(uploadError.message || 'Failed to upload document image.'),
      };
    }

    // Update worker_profiles with the new storage path
    const updatePayload: Record<string, unknown> = {
      [docKey]: storagePath,
      updated_at: new Date().toISOString(),
    };

    const { data: updated, error: dbError } = await supabase
      .from('worker_profiles')
      .update(updatePayload)
      .eq('id', workerId)
      .select('*')
      .single();

    if (dbError) {
      return {
        data: null,
        storagePath: null,
        error: new Error(dbError.message || 'Uploaded photo, but could not save to worker profile.'),
      };
    }

    const updatedProfile = updated as WorkerProfile;

    // If all 4 documents are now uploaded and documents_submitted_at is null, stamp it
    const counts = countUploadedWorkerDocuments(updatedProfile);
    if (counts.allUploaded && !updatedProfile.documents_submitted_at) {
      const { data: stamped } = await supabase
        .from('worker_profiles')
        .update({ documents_submitted_at: new Date().toISOString() })
        .eq('id', workerId)
        .select('*')
        .single();
      if (stamped) {
        return { data: stamped as WorkerProfile, storagePath, error: null };
      }
    }

    return { data: updatedProfile, storagePath, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to upload verification document.';
    return { data: null, storagePath: null, error: new Error(message) };
  }
};

/**
 * Generates a temporary signed URL to view a private worker verification document.
 * Works for both the worker (own docs) and verified admins (any worker's docs).
 */
export const getSignedWorkerDocumentUrl = async (
  storagePath: string | null | undefined,
  expiresInSeconds = 3600
): Promise<{ url: string | null; error: Error | null }> => {
  if (!storagePath || !storagePath.trim()) {
    return { url: null, error: null };
  }

  try {
    const { data, error } = await supabase.storage
      .from(WORKER_DOCS_BUCKET)
      .createSignedUrl(storagePath.trim(), expiresInSeconds);

    if (error) {
      return { url: null, error: new Error(error.message) };
    }

    return { url: data?.signedUrl || null, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to load document preview.';
    return { url: null, error: new Error(message) };
  }
};

/**
 * Resubmits a rejected worker's verification application back to 'pending'
 * once all 4 documents are uploaded (via secure DB RPC).
 */
export const resubmitWorkerVerification = async (): Promise<{
  success: boolean;
  error: Error | null;
}> => {
  try {
    const { error } = await supabase.rpc('worker_resubmit_verification');
    if (error) {
      return { success: false, error: new Error(error.message) };
    }
    return { success: true, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to resubmit verification.';
    return { success: false, error: new Error(message) };
  }
};
