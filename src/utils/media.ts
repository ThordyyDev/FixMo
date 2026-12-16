/**
 * Resolves a stored diagnostic image path into a renderable React Native Image URI.
 * Returns null for empty values or non-URL placeholder strings so UI components
 * never render a broken/blank <Image> frame.
 */
export const resolveDiagnosticImageUri = (imagePath?: string | null): string | null => {
  if (!imagePath) return null;
  const trimmed = imagePath.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }

  return null;
};
