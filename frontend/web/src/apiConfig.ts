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

function isLocalBackendUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.includes('localhost') || lower.includes('127.0.0.1');
}

const DEFAULT_VERCEL_BACKEND_API_URL = 'https://dinospeak-backend.vercel.app/api/v1';

export function resolveWebApiUrl(): string {
  const envUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    const host = (window.location.hostname || '').toLowerCase();
    const port = window.location.port || '';
    if (port === '8090' || port === '8091') {
      // Local restricted student reverse proxy routes strictly through same-origin /api/v1
      return `${window.location.origin}/api/v1`;
    }
    if (!isLocalPrivateHost()) {
      if (envUrl && !isLocalBackendUrl(envUrl)) {
        return envUrl;
      }
      if (host.endsWith('.vercel.app')) {
        return DEFAULT_VERCEL_BACKEND_API_URL;
      }
      // Public HTTPS tunnel / reverse proxy fallback routes through same-origin /api/v1
      return `${window.location.origin}/api/v1`;
    }
  }
  return envUrl || 'http://localhost:8000/api/v1';
}
