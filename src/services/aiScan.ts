import { Platform } from 'react-native';
import { supabase } from './supabase';

export const DIAGNOSTIC_PHOTOS_BUCKET = 'diagnostic-photos';
export const AI_CONFIDENCE_THRESHOLD = 75;

export type FixMoRepairCategory =
  | 'Plumbing'
  | 'Electrical Repair'
  | 'Carpentry'
  | 'Appliance Repair';

export interface AiDiagnosticResult {
  category: FixMoRepairCategory;
  confidence: number;
  isRepairIssue: boolean;
  issueTitle: string;
  summary: string;
  suggestedTools: string[];
}

export interface ClassifyRepairInput {
  imageUrl?: string | null;
  imageBase64?: string | null;
  mimeType?: string;
  signal?: AbortSignal;
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  '';

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Pure-JS base64 -> Uint8Array decoder that works identically in Expo Go (Android/iOS)
 * and Expo Web without relying on React Native FormData or extra polyfills.
 */
function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64
    .replace(/^data:[^;]+;base64,/, '')
    .replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let pad = 0;
  if (len >= 2 && clean[len - 1] === '=') pad++;
  if (len >= 2 && clean[len - 2] === '=') pad++;
  const byteLen = Math.max(0, ((len * 3) >> 2) - pad);
  const bytes = new Uint8Array(byteLen);
  let byteIdx = 0;

  for (let i = 0; i < len; i += 4) {
    const c1 = BASE64_CHARS.indexOf(clean[i]);
    const c2 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 3]);

    if (byteIdx < byteLen) bytes[byteIdx++] = (c1 << 2) | (c2 >> 4);
    if (byteIdx < byteLen) bytes[byteIdx++] = ((c2 & 15) << 4) | (c3 >> 2);
    if (byteIdx < byteLen) bytes[byteIdx++] = ((c3 & 3) << 6) | c4;
  }

  return bytes;
}

/**
 * Translates raw Gemini/network/Edge Function error strings into clean, user-friendly
 * copy so raw JSON or AbortError details are never shown on screen.
 */
export function formatFriendlyAiError(rawMessage?: string | null): string {
  const msg = (rawMessage || '').trim();
  if (!msg) {
    return 'FixMo AI is temporarily unavailable. Tap Retry AI Scan or pick a category below.';
  }

  const lower = msg.toLowerCase();
  if (
    lower.includes('503') ||
    lower.includes('429') ||
    lower.includes('high demand') ||
    lower.includes('high traffic') ||
    lower.includes('overloaded') ||
    lower.includes('quota')
  ) {
    return 'FixMo AI is experiencing high traffic right now. Tap Retry AI Scan or pick a category below.';
  }

  if (
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('aborted') ||
    lower.includes('abort')
  ) {
    return 'The AI scan took longer than expected. Check your connection and tap Retry AI Scan, or pick a category below.';
  }

  if (
    lower.includes('network request failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('offline')
  ) {
    return 'Unable to reach FixMo AI. Check your internet signal and tap Retry AI Scan, or pick a category below.';
  }

  if (
    lower.includes('gemini api failed') ||
    msg.includes('{') ||
    msg.includes('"}') ||
    msg.length > 160
  ) {
    return 'FixMo AI could not analyze this photo right now. Tap Retry AI Scan or pick a category below.';
  }

  return msg;
}

/**
 * Uploads a captured/picked diagnostic photo to Supabase Storage ('diagnostic-photos')
 * and returns its public HTTPS URL for both Gemini analysis and attaching to service_requests.image_path.
 */
export const uploadDiagnosticPhoto = async (
  userId: string,
  localUri: string,
  mimeType: string = 'image/jpeg',
  base64Data?: string
): Promise<{ publicUrl: string | null; error: Error | null }> => {
  if (!userId || (!localUri && !base64Data)) {
    return { publicUrl: null, error: new Error('Missing user or photo URI.') };
  }

  try {
    const ext =
      mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
    const fileName = `scan_${Date.now()}.${ext}`;
    const filePath = `${userId}/${fileName}`;

    let uploadBody: Uint8Array | Blob | FormData;
    if (base64Data && base64Data.trim().length > 0) {
      // Binary Uint8Array upload works reliably across Expo Go Android, iOS, and Web
      uploadBody = base64ToUint8Array(base64Data);
    } else if (Platform.OS === 'web') {
      const response = await fetch(localUri);
      if (!response.ok) {
        return {
          publicUrl: null,
          error: new Error(`Unable to read selected photo (HTTP ${response.status}).`),
        };
      }
      uploadBody = await response.blob();
    } else {
      // Fallback for native URIs when base64 was not provided
      const formData = new FormData();
      formData.append('file', {
        uri: localUri,
        name: fileName,
        type: mimeType,
      } as unknown as Blob);
      uploadBody = formData;
    }

    const { error: uploadError } = await supabase.storage
      .from(DIAGNOSTIC_PHOTOS_BUCKET)
      .upload(filePath, uploadBody, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      return { publicUrl: null, error: new Error(uploadError.message) };
    }

    const { data } = supabase.storage
      .from(DIAGNOSTIC_PHOTOS_BUCKET)
      .getPublicUrl(filePath);

    return { publicUrl: data?.publicUrl || null, error: null };
  } catch (err: unknown) {
    return {
      publicUrl: null,
      error: new Error(
        err instanceof Error ? err.message : 'Unable to upload diagnostic photo.'
      ),
    };
  }
};

/**
 * Calls the Supabase Edge Function 'classify-repair' powered by Google Gemini Vision.
 * Prefers passing a compact Storage `imageUrl` (~150-byte JSON request) so mobile networks
 * never stall or drop large multi-MB base64 payloads, with an explicit 25-second timeout.
 */
export const classifyRepairPhoto = async (
  input: ClassifyRepairInput | string,
  legacyMimeType: string = 'image/jpeg',
  externalSignal?: AbortSignal
): Promise<{ data: AiDiagnosticResult | null; error: Error | null }> => {
  const normalized: ClassifyRepairInput =
    typeof input === 'string'
      ? { imageBase64: input, mimeType: legacyMimeType, signal: externalSignal }
      : { ...input, signal: input.signal ?? externalSignal };

  const imageUrl = normalized.imageUrl?.trim() || undefined;
  const imageBase64 = normalized.imageBase64?.trim() || undefined;
  const mimeType = normalized.mimeType || 'image/jpeg';
  const callerSignal = normalized.signal;

  if (callerSignal?.aborted) {
    const abortErr = new Error('AI analysis was cancelled.');
    abortErr.name = 'AbortError';
    return { data: null, error: abortErr };
  }

  if (!imageUrl && !imageBase64) {
    return { data: null, error: new Error('No image data available to analyze.') };
  }

  if (!supabaseUrl || !supabasePublishableKey) {
    return {
      data: null,
      error: new Error('Supabase URL or publishable key is missing in environment configuration.'),
    };
  }

  // Prefer verified resized base64 (typically 35-65KB) when provided, otherwise fall back to imageUrl
  const payload = imageBase64
    ? { imageBase64, mimeType }
    : { imageUrl, mimeType };

  const endpoint = `${supabaseUrl.replace(/\/$/, '')}/functions/v1/classify-repair`;

  // Retrieve active user JWT if signed in, refreshing proactively if within 60s of expiry
  let {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.expires_at && session.expires_at * 1000 - Date.now() < 60_000) {
    try {
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed?.session) {
        session = refreshed.session;
      }
    } catch {
      // Gracefully continue with existing session if refresh fails
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: supabasePublishableKey,
  };
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  } else if (!supabasePublishableKey.startsWith('sb_')) {
    headers.Authorization = `Bearer ${supabasePublishableKey}`;
  }

  for (let attempt = 1; attempt <= 2; attempt++) {
    if (callerSignal?.aborted) {
      const abortErr = new Error('AI analysis was cancelled.');
      abortErr.name = 'AbortError';
      return { data: null, error: abortErr };
    }

    const controller = new AbortController();
    let timedOut = false;
    const onCallerAbort = () => controller.abort();
    callerSignal?.addEventListener('abort', onCallerAbort, { once: true });
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 35_000);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const rawText = await res.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
      } catch {
        parsed = null;
      }

      if (!res.ok) {
        const errMsg =
          typeof parsed?.error === 'string' && parsed.error
            ? parsed.error
            : typeof parsed?.message === 'string' && parsed.message
            ? parsed.message
            : `AI Edge Function error (HTTP ${res.status})`;
        return { data: null, error: new Error(errMsg) };
      }

      if (parsed?.error) {
        return { data: null, error: new Error(String(parsed.error)) };
      }

      if (!parsed?.category) {
        return {
          data: null,
          error: new Error('Unexpected response from AI classification service.'),
        };
      }

      return {
        data: {
          category: parsed.category as FixMoRepairCategory,
          confidence: Number(parsed.confidence) || 0,
          isRepairIssue: Boolean(parsed.isRepairIssue),
          issueTitle: String(parsed.issueTitle || 'Household Repair Issue'),
          summary: String(parsed.summary || ''),
          suggestedTools: Array.isArray(parsed.suggestedTools)
            ? parsed.suggestedTools.map(String)
            : [],
        },
        error: null,
      };
    } catch (err: unknown) {
      if (callerSignal?.aborted) {
        const abortErr = new Error('AI analysis was cancelled.');
        abortErr.name = 'AbortError';
        return { data: null, error: abortErr };
      }

      const isAbort =
        timedOut ||
        (err instanceof Error &&
          (err.name === 'AbortError' || err.message.toLowerCase().includes('abort')));

      if (isAbort) {
        return {
          data: null,
          error: new Error(
            'AI analysis timed out after 35 seconds. Check your internet signal and try again.'
          ),
        };
      }

      // Retry once on transient mobile network hiccup
      if (attempt === 1) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        continue;
      }

      return {
        data: null,
        error: new Error(
          err instanceof Error
            ? `Network error calling AI Scan: ${err.message}`
            : 'Failed to reach AI classification service.'
        ),
      };
    } finally {
      clearTimeout(timeoutId);
      callerSignal?.removeEventListener('abort', onCallerAbort);
    }
  }

  return {
    data: null,
    error: new Error('Failed to reach AI classification service.'),
  };
};
