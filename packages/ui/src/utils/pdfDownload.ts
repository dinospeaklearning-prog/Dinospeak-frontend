import { Platform } from 'react-native';

export async function fetchAuthenticatedPdfBlobUrl(
  url: string,
  token: string
): Promise<{ ok: boolean; blobUrl?: string; message?: string }> {
  if (Platform.OS !== 'web') {
    return {
      ok: false,
      message: `PDF export URL: ${url} (open in web browser to view or download).`,
    };
  }

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      return {
        ok: false,
        message: body?.error?.message || body?.detail || `Failed to load PDF (${res.status}).`,
      };
    }
    const blob = await res.blob();
    const g = globalThis as unknown as {
      URL?: { createObjectURL: (b: Blob) => string; revokeObjectURL: (u: string) => void };
    };
    if (!g.URL) {
      return { ok: false, message: 'Browser Blob URL API unavailable.' };
    }
    return { ok: true, blobUrl: g.URL.createObjectURL(blob) };
  } catch {
    return { ok: false, message: 'Network error fetching PDF file.' };
  }
}

export function revokeBlobUrl(blobUrl: string | null | undefined): void {
  if (Platform.OS !== 'web' || !blobUrl) return;
  const g = globalThis as unknown as {
    URL?: { revokeObjectURL: (u: string) => void };
  };
  g.URL?.revokeObjectURL(blobUrl);
}

export function triggerBlobDownload(blobUrl: string, filename: string): boolean {
  if (Platform.OS !== 'web') return false;
  const g = globalThis as unknown as {
    document?: {
      createElement: (tag: string) => {
        href: string;
        download: string;
        click: () => void;
        remove: () => void;
      };
      body?: { appendChild: (el: unknown) => void };
    };
  };
  if (!g.document?.body) return false;
  const link = g.document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  g.document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}

export async function openAuthenticatedPdf(
  url: string,
  token: string,
  filename: string,
  mode: 'view' | 'download' = 'download'
): Promise<{ ok: boolean; message?: string }> {
  const fetched = await fetchAuthenticatedPdfBlobUrl(url, token);
  if (!fetched.ok || !fetched.blobUrl) {
    return { ok: false, message: fetched.message || 'Unable to load PDF.' };
  }
  const blobUrl = fetched.blobUrl;
  const g = globalThis as unknown as {
    URL?: { revokeObjectURL: (u: string) => void };
    open?: (u: string, target?: string) => unknown;
  };

  if (mode === 'view' && g.open) {
    const win = g.open(blobUrl, '_blank');
    if (win) {
      setTimeout(() => g.URL?.revokeObjectURL(blobUrl), 60000);
      return { ok: true };
    }
  }

  if (triggerBlobDownload(blobUrl, filename)) {
    setTimeout(() => g.URL?.revokeObjectURL(blobUrl), 15000);
    return { ok: true };
  }
  g.URL?.revokeObjectURL(blobUrl);
  return { ok: false, message: 'Unable to trigger browser download.' };
}
