/**
 * Resolve DinoSpeak API base URL safely across localhost development/admin usage
 * and public student HTTPS tunnel origins / local restricted student proxy ports.
 */
export function isLocalPrivateHost(): boolean {
  if (typeof window === 'undefined' || !window.location?.hostname) {
    return true;
  }
  const host = window.location.hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1';
}

export function resolveWebApiUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const port = window.location.port || '';
    if (!isLocalPrivateHost() || port === '8090' || port === '8091') {
      // Public HTTPS tunnel & local student proxy route strictly through same-origin /api/v1
      return `${window.location.origin}/api/v1`;
    }
  }
  return process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';
}
