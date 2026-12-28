import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from './supabase';
import { Profile, CreateProfileInput, UpdateProfileInput } from '@/types';

const AVATAR_STORAGE_BUCKET = 'diagnostic-photos';

/**
 * Validates a proposed FixMo username.
 * Rules:
 * - Required
 * - 3 to 20 characters long
 * - Must start with an alphanumeric character
 * - Can only contain letters, numbers, and underscores
 * - No spaces or special characters
 */
export const validateUsername = (
  username: string
): { isValid: boolean; error?: string } => {
  const trimmed = username.trim();

  if (!trimmed) {
    return {
      isValid: false,
      error: 'Username is required.',
    };
  }

  if (trimmed.length < 3) {
    return {
      isValid: false,
      error: 'Username must be at least 3 characters long.',
    };
  }

  if (trimmed.length > 20) {
    return {
      isValid: false,
      error: 'Username cannot be longer than 20 characters.',
    };
  }

  if (!/^[a-zA-Z0-9]/.test(trimmed)) {
    return {
      isValid: false,
      error: 'Username must start with a letter or number.',
    };
  }

  if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
    return {
      isValid: false,
      error: 'Username can only contain letters, numbers, and underscores.',
    };
  }

  return { isValid: true };
};

/**
 * Validates a FixMo user's age (15 to 120, whole number).
 */
export const validateAge = (
  value: string | number | null | undefined
): { isValid: boolean; error?: string; value: number | null } => {
  if (value === undefined || value === null || String(value).trim() === '') {
    return { isValid: false, error: 'Age is required.', value: null };
  }

  const parsed = typeof value === 'number' ? value : Number(String(value).trim());
  if (Number.isNaN(parsed) || !Number.isInteger(parsed)) {
    return { isValid: false, error: 'Please enter a valid whole number for age.', value: null };
  }

  if (parsed < 15 || parsed > 120) {
    return { isValid: false, error: 'Age must be between 15 and 120.', value: null };
  }

  return { isValid: true, value: parsed };
};

/**
 * Validates and normalizes a Philippine mobile phone number (+63 or 09 format).
 */
export const validatePhoneNumber = (
  phone: string
): { isValid: boolean; error?: string; normalized: string } => {
  const cleaned = phone.trim().replace(/[\s\-()]/g, '');

  if (!cleaned) {
    return { isValid: false, error: 'Mobile number is required.', normalized: '' };
  }

  // Accept +639XXXXXXXXX, 639XXXXXXXXX, or 09XXXXXXXXX (10-12 digits)
  if (/^\+639\d{9}$/.test(cleaned)) {
    return { isValid: true, normalized: cleaned };
  }
  if (/^639\d{9}$/.test(cleaned)) {
    return { isValid: true, normalized: `+${cleaned}` };
  }
  if (/^09\d{9}$/.test(cleaned)) {
    return { isValid: true, normalized: `+63${cleaned.slice(1)}` };
  }
  if (/^9\d{9}$/.test(cleaned)) {
    return { isValid: true, normalized: `+63${cleaned}` };
  }

  return {
    isValid: false,
    error: 'Enter a valid PH mobile number (e.g. 0917 123 4567 or +639171234567).',
    normalized: cleaned,
  };
};

/**
 * Normalizes username to lowercase for consistent storage and comparisons.
 */
export const normalizeUsername = (username: string): string => {
  return username.trim().toLowerCase();
};

/**
 * Retrieves the current authenticated user's profile from public.profiles.
 * Uses maybeSingle() so missing rows return null without throwing PGRST116.
 */
export const getProfile = async (
  userId: string
): Promise<{ data: Profile | null; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      return {
        data: null,
        error: new Error(sanitizeProfileError(error)),
      };
    }

    return {
      data: data as Profile | null,
      error: null,
    };
  } catch (err: any) {
    return {
      data: null,
      error: new Error(err?.message || 'Failed to retrieve user profile.'),
    };
  }
};

/**
 * Creates a new user profile record in public.profiles.
 * Enforces RLS (requires authenticated session where auth.uid() == input.id).
 * Gracefully handles unique constraint violations (code 23505).
 */
export const createProfile = async (
  input: CreateProfileInput
): Promise<{ data: Profile | null; error: Error | null }> => {
  const normalizedUser = normalizeUsername(input.username);

  // Validate format before attempting database insert
  const validation = validateUsername(normalizedUser);
  if (!validation.isValid) {
    return {
      data: null,
      error: new Error(validation.error || 'Invalid username format.'),
    };
  }

  try {
    const insertPayload: Record<string, unknown> = {
      id: input.id,
      username: normalizedUser,
      full_name: input.full_name ?? null,
      phone: input.phone ?? null,
      avatar_url: input.avatar_url ?? null,
      role: input.role ?? 'seeker',
    };

    if (input.age !== undefined) {
      insertPayload.age = input.age;
    }

    const { data, error } = await supabase
      .from('profiles')
      .insert([insertPayload])
      .select()
      .single();

    if (error) {
      return {
        data: null,
        error: new Error(sanitizeProfileError(error, normalizedUser)),
      };
    }

    return {
      data: data as Profile,
      error: null,
    };
  } catch (err: any) {
    return {
      data: null,
      error: new Error(sanitizeProfileError(err, normalizedUser)),
    };
  }
};

/**
 * Updates an existing user's profile in public.profiles.
 */
export const updateProfile = async (
  userId: string,
  input: UpdateProfileInput
): Promise<{ data: Profile | null; error: Error | null }> => {
  try {
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (input.full_name !== undefined) updatePayload.full_name = input.full_name;
    if (input.age !== undefined) updatePayload.age = input.age;
    if (input.phone !== undefined) updatePayload.phone = input.phone;
    if (input.avatar_url !== undefined) updatePayload.avatar_url = input.avatar_url;

    const { data, error } = await supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      return {
        data: null,
        error: new Error(sanitizeProfileError(error)),
      };
    }

    return {
      data: data as Profile,
      error: null,
    };
  } catch (err: any) {
    return {
      data: null,
      error: new Error(sanitizeProfileError(err)),
    };
  }
};

/**
 * Compresses & resizes a user-selected avatar to a 400px JPEG, uploads it to
 * Supabase Storage ('diagnostic-photos' at `${userId}/avatar_${Date.now()}.jpg`),
 * and persists the resulting public URL onto public.profiles.avatar_url.
 */
export const uploadProfileAvatar = async (
  userId: string,
  localUri: string
): Promise<{ data: Profile | null; publicUrl: string | null; error: Error | null }> => {
  if (!userId || !localUri) {
    return {
      data: null,
      publicUrl: null,
      error: new Error('Missing user ID or photo URI.'),
    };
  }

  try {
    let processedUri = localUri;
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        localUri,
        [{ resize: { width: 400 } }],
        {
          compress: 0.72,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );
      if (manipulated.uri) {
        processedUri = manipulated.uri;
      }
    } catch {
      // Fall back to original URI if manipulation fails on an unsupported source
    }

    const fileName = `avatar_${Date.now()}.jpg`;
    const filePath = `${userId}/${fileName}`;

    let uploadBody: Blob | FormData;
    let contentType = 'image/jpeg';
    if (Platform.OS === 'web') {
      const response = await fetch(processedUri);
      if (!response.ok) {
        return {
          data: null,
          publicUrl: null,
          error: new Error(`Unable to read selected image (HTTP ${response.status}).`),
        };
      }
      uploadBody = await response.blob();
      if (uploadBody.type) {
        contentType = uploadBody.type;
      }
    } else {
      const formData = new FormData();
      formData.append('file', {
        uri: processedUri,
        name: fileName,
        type: 'image/jpeg',
      } as unknown as Blob);
      uploadBody = formData;
    }

    const { error: uploadError } = await supabase.storage
      .from(AVATAR_STORAGE_BUCKET)
      .upload(filePath, uploadBody, {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      return {
        data: null,
        publicUrl: null,
        error: new Error(uploadError.message || 'Unable to upload profile photo.'),
      };
    }

    const { data: urlData } = supabase.storage
      .from(AVATAR_STORAGE_BUCKET)
      .getPublicUrl(filePath);

    const publicUrl = urlData?.publicUrl || null;
    if (!publicUrl) {
      return {
        data: null,
        publicUrl: null,
        error: new Error('Unable to generate profile photo URL.'),
      };
    }

    const { data: updatedProfile, error: updateError } = await updateProfile(userId, {
      avatar_url: publicUrl,
    });

    if (updateError) {
      return {
        data: null,
        publicUrl,
        error: updateError,
      };
    }

    return {
      data: updatedProfile,
      publicUrl,
      error: null,
    };
  } catch (err: unknown) {
    return {
      data: null,
      publicUrl: null,
      error: new Error(
        err instanceof Error ? err.message : 'Unable to upload profile photo.'
      ),
    };
  }
};

/**
 * Sanitizes technical PostgreSQL/PostgREST errors into clean, friendly user feedback.
 */
function sanitizeProfileError(error: any, username?: string): string {
  if (!error) return 'An unexpected error occurred.';

  const code = error.code || '';
  const message = (error.message || '').toLowerCase();

  // PostgreSQL Unique Constraint Violation (code 23505)
  if (
    code === '23505' ||
    message.includes('unique constraint') ||
    message.includes('profiles_username_key') ||
    message.includes('duplicate key')
  ) {
    return username
      ? `The username '@${username}' is already taken. Please choose another username.`
      : 'This username is already taken. Please choose another username.';
  }

  // Missing age column migration note
  if (message.includes('column') && message.includes('age')) {
    return 'Database update required: please run migration 20261216130000_add_profile_age_column.sql in Supabase.';
  }

  // Row Level Security rejection
  if (message.includes('violates row-level security') || message.includes('permission denied')) {
    return 'Permission denied. Please ensure your account is verified and signed in.';
  }

  return 'Unable to save profile information. Please try again.';
}
