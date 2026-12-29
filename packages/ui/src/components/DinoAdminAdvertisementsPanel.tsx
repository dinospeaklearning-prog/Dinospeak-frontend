import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { cardShadow, colors, radii } from '../theme/tokens';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';
import { DinoAdvertisementOverlay, resolveAdMediaUrl } from './ads/DinoAdvertisementOverlay';

export interface DinoAdminAdvertisementsPanelProps {
  apiUrl: string;
  authToken: string;
  onUnauthorized: () => void;
}

interface AdminAdItem {
  id: number;
  internal_code: string;
  internal_name?: string | null;
  display_identifier: string;
  media_source_type: 'uploaded' | 'external_https_url';
  media_blob_id?: number | null;
  media_url: string;
  external_media_url?: string | null;
  media_type: 'image' | 'video';
  mime_type: string;
  original_filename: string;
  media_size_bytes: number;
  aspect_ratio?: number | null;
  redirect_url?: string | null;
  redirect_kind: 'none' | 'internal_route' | 'external_https';
  has_redirect_link: boolean;
  action_button_text?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  target_classes: number[];
  target_course_ids: number[];
  is_active: boolean;
  computed_status: 'active' | 'inactive' | 'scheduled' | 'expired';
  impressions_count: number;
  clicks_count: number;
  skips_count: number;
  video_completions_count: number;
  ctr_percent: number;
  created_by_admin: string;
  updated_by_admin: string;
  created_at: string;
  updated_at: string;
}

interface AdSummary {
  total_ads: number;
  active_ads: number;
  inactive_ads: number;
  scheduled_ads: number;
  expired_ads: number;
  total_impressions: number;
  total_clicks: number;
  total_skips: number;
  total_video_completions: number;
  overall_ctr_percent: number;
}

interface AdSettingsData {
  global_enabled: boolean;
  min_gap_seconds: number;
  display_probability_percent: number;
  max_ads_per_session: number;
  max_ads_per_day: number;
  avoid_consecutive_repeat: boolean;
  max_direct_upload_bytes: number;
  max_direct_upload_label: string;
}

interface CourseOption {
  id: number;
  title: string;
  code?: string;
}

const ACTION_TEXT_SUGGESTIONS = ['Learn More', 'Join Now', 'View Details', 'Explore Course', 'Contact Us'];
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function toDateTimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToIsoUtc(val: string): string | null {
  const clean = val.trim();
  if (!clean) return null;
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function formatBytesLabel(bytes: number): string {
  if (!bytes || bytes <= 0) return 'External HTTPS URL';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function compressImageIfOversize(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size <= 1.2 * 1024 * 1024) {
    return file;
  }
  if (typeof document === 'undefined') return file;
  try {
    const imgUrl = URL.createObjectURL(file);
    const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new window.Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Image decode failed'));
      i.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(imgEl.naturalWidth || 1, imgEl.naturalHeight || 1));
    const w = Math.max(1, Math.round((imgEl.naturalWidth || 800) * scale));
    const h = Math.max(1, Math.round((imgEl.naturalHeight || 600) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(imgEl, 0, 0, w, h);

    const outMime = file.type === 'image/png' ? 'image/webp' : file.type;
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, outMime, 0.86));
    if (!blob || blob.size >= file.size) return file;
    const ext = outMime === 'image/webp' ? '.webp' : '.jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'ad-image';
    return new File([blob], `${baseName}${ext}`, { type: outMime });
  } catch {
    return file;
  }
}

export function DinoAdminAdvertisementsPanel({
  apiUrl,
  authToken,
  onUnauthorized,
}: DinoAdminAdvertisementsPanelProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const isCompact = width < 640;

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [summary, setSummary] = useState<AdSummary>({
    total_ads: 0,
    active_ads: 0,
    inactive_ads: 0,
    scheduled_ads: 0,
    expired_ads: 0,
    total_impressions: 0,
    total_clicks: 0,
    total_skips: 0,
    total_video_completions: 0,
    overall_ctr_percent: 0,
  });
  const [items, setItems] = useState<AdminAdItem[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'scheduled' | 'expired'>('all');

  // Global Settings state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [globalEnabled, setGlobalEnabled] = useState(true);
  const [minGapSec, setMinGapSec] = useState('300');
  const [probPercent, setProbPercent] = useState('25');
  const [maxSess, setMaxSess] = useState('3');
  const [maxDay, setMaxDay] = useState('5');
  const [avoidRepeat, setAvoidRepeat] = useState(true);

  // Create / Edit Form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingAdId, setEditingAdId] = useState<number | null>(null);
  const [internalName, setInternalName] = useState('');
  const [mediaSourceType, setMediaSourceType] = useState<'uploaded' | 'external_https_url'>('uploaded');
  const [uploadedBlobId, setUploadedBlobId] = useState<number | null>(null);
  const [uploadedMediaUrl, setUploadedMediaUrl] = useState('');
  const [uploadedMediaType, setUploadedMediaType] = useState<'image' | 'video'>('image');
  const [uploadedMime, setUploadedMime] = useState('image/jpeg');
  const [uploadedFilename, setUploadedFilename] = useState('');
  const [uploadedSizeBytes, setUploadedSizeBytes] = useState(0);
  const [uploadedAspect, setUploadedAspect] = useState<number | null>(null);
  const [externalMediaUrl, setExternalMediaUrl] = useState('');
  const [externalMediaType, setExternalMediaType] = useState<'image' | 'video'>('video');

  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [redirectUrl, setRedirectUrl] = useState('');
  const [actionButtonText, setActionButtonText] = useState('');
  const [startsAtInput, setStartsAtInput] = useState('');
  const [endsAtInput, setEndsAtInput] = useState('');
  const [targetClasses, setTargetClasses] = useState<number[]>([]);
  const [targetCourseIds, setTargetCourseIds] = useState<number[]>([]);
  const [formActive, setFormActive] = useState(true);
  const [savingAd, setSavingAd] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modals: Preview & Delete confirmation
  const [previewAd, setPreviewAd] = useState<{
    id: number;
    media_type: 'image' | 'video';
    mime_type: string;
    media_url: string;
    aspect_ratio?: number | null;
    redirect_url?: string | null;
    redirect_kind?: 'none' | 'internal_route' | 'external_https';
    action_button_text?: string | null;
  } | null>(null);
  const [confirmDeleteAd, setConfirmDeleteAd] = useState<AdminAdItem | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAds = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({
        search: searchQuery.trim(),
        status_filter: statusFilter,
      });
      const res = await fetch(`${apiUrl}/admin/ads?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) {
        setErrorMsg(body?.detail || t('Failed to load advertisements.', 'விளம்பரங்களைப் பெறுவதில் பிழை.'));
        return;
      }
      setSummary(body.summary);
      setItems(body.items ?? []);
      setCourses(body.courses ?? []);
      if (body.settings) {
        const s = body.settings as AdSettingsData;
        setGlobalEnabled(Boolean(s.global_enabled));
        setMinGapSec(String(s.min_gap_seconds ?? 300));
        setProbPercent(String(s.display_probability_percent ?? 25));
        setMaxSess(String(s.max_ads_per_session ?? 3));
        setMaxDay(String(s.max_ads_per_day ?? 5));
        setAvoidRepeat(Boolean(s.avoid_consecutive_repeat));
      }
    } catch {
      setErrorMsg(t('Network error loading advertisements.', 'விளம்பரங்களைப் பெறுவதில் இணையப் பிழை.'));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authToken, onUnauthorized, searchQuery, statusFilter, t]);

  useEffect(() => {
    void loadAds();
  }, [loadAds]);

  const resetForm = () => {
    setEditingAdId(null);
    setInternalName('');
    setMediaSourceType('uploaded');
    setUploadedBlobId(null);
    setUploadedMediaUrl('');
    setUploadedMediaType('image');
    setUploadedMime('image/jpeg');
    setUploadedFilename('');
    setUploadedSizeBytes(0);
    setUploadedAspect(null);
    setExternalMediaUrl('');
    setExternalMediaType('video');
    setUploadProgress(0);
    setUploadError(null);
    setRedirectUrl('');
    setActionButtonText('');
    setStartsAtInput('');
    setEndsAtInput('');
    setTargetClasses([]);
    setTargetCourseIds([]);
    setFormActive(true);
    setFormError(null);
  };

  const openCreateForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (ad: AdminAdItem) => {
    setEditingAdId(ad.id);
    setInternalName(ad.internal_name || '');
    setMediaSourceType(ad.media_source_type);
    setUploadedBlobId(ad.media_blob_id ?? null);
    setUploadedMediaUrl(ad.media_source_type === 'uploaded' ? ad.media_url : '');
    setUploadedMediaType(ad.media_type);
    setUploadedMime(ad.mime_type);
    setUploadedFilename(ad.original_filename || '');
    setUploadedSizeBytes(ad.media_size_bytes || 0);
    setUploadedAspect(ad.aspect_ratio ?? null);
    setExternalMediaUrl(ad.external_media_url || '');
    setExternalMediaType(ad.media_type);
    setUploadProgress(ad.media_blob_id ? 100 : 0);
    setUploadError(null);
    setRedirectUrl(ad.redirect_url || '');
    setActionButtonText(ad.action_button_text || '');
    setStartsAtInput(toDateTimeLocalValue(ad.starts_at));
    setEndsAtInput(toDateTimeLocalValue(ad.ends_at));
    setTargetClasses(ad.target_classes ?? []);
    setTargetCourseIds(ad.target_course_ids ?? []);
    setFormActive(ad.is_active);
    setFormError(null);
    setFormOpen(true);
  };

  const handleUploadSelectedFile = async (rawFile: File) => {
    setUploadError(null);
    setFormError(null);
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'];
    const lowerName = (rawFile.name || '').toLowerCase();
    const extOk = /\.(jpe?g|png|webp|mp4|webm)$/.test(lowerName);
    if (!allowedMimes.includes(rawFile.type) && !extOk) {
      setUploadError(t('Unsupported format. Use JPG, PNG, WebP, MP4, or WebM.', 'JPG, PNG, WebP, MP4 அல்லது WebM மட்டும் ஆதரிக்கப்படுகிறது.'));
      return;
    }

    setUploadingMedia(true);
    setUploadProgress(5);

    try {
      const processedFile = await compressImageIfOversize(rawFile);
      if (processedFile.size > MAX_UPLOAD_BYTES) {
        setUploadError(
          t(
            `File size (${formatBytesLabel(processedFile.size)}) exceeds the 4 MB serverless upload limit. Please compress it or select "Authorized HTTPS Media URL" for larger videos.`,
            `கோப்பு அளவு (${formatBytesLabel(processedFile.size)}) 4 MB வரம்பை விட அதிகமாக உள்ளது. சிறிய கோப்பைத் தேர்ந்தெடுக்கவும் அல்லது HTTPS வீடியோ இணைப்பைப் பயன்படுத்தவும்.`
          )
        );
        setUploadingMedia(false);
        setUploadProgress(0);
        return;
      }

      const formData = new FormData();
      formData.append('file', processedFile);

      const result = await new Promise<any>((resolve, reject) => {
        if (typeof XMLHttpRequest !== 'undefined') {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `${apiUrl}/admin/ads/upload-media`);
          xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable && ev.total > 0) {
              setUploadProgress(Math.min(96, Math.max(10, Math.round((ev.loaded / ev.total) * 100))));
            }
          };
          xhr.onload = () => {
            let parsed: any = null;
            try {
              parsed = JSON.parse(xhr.responseText || '{}');
            } catch {
              parsed = null;
            }
            if (xhr.status === 401 || xhr.status === 403) {
              onUnauthorized();
              reject(new Error('Unauthorized'));
              return;
            }
            if (xhr.status >= 200 && xhr.status < 300 && parsed) {
              resolve(parsed);
            } else {
              reject(new Error(parsed?.detail || `Upload failed (${xhr.status})`));
            }
          };
          xhr.onerror = () => reject(new Error('Network error during file upload.'));
          xhr.send(formData);
        } else {
          fetch(`${apiUrl}/admin/ads/upload-media`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${authToken}` },
            body: formData,
          })
            .then(async (r) => {
              const b = await r.json().catch(() => null);
              if (!r.ok) throw new Error(b?.detail || 'Upload failed');
              resolve(b);
            })
            .catch(reject);
        }
      });

      setUploadProgress(100);
      setMediaSourceType('uploaded');
      setUploadedBlobId(Number(result.media_blob_id));
      setUploadedMediaUrl(String(result.media_url));
      setUploadedMediaType(result.media_type);
      setUploadedMime(String(result.mime_type));
      setUploadedFilename(String(result.filename));
      setUploadedSizeBytes(Number(result.size_bytes));
      setUploadedAspect(typeof result.aspect_ratio === 'number' ? result.aspect_ratio : null);
    } catch (err: any) {
      setUploadError(err?.message || t('Upload failed. Please try again.', 'பதிவேற்றம் தோல்வியடைந்தது.'));
      setUploadProgress(0);
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveAd = async (publishActive: boolean) => {
    setFormError(null);
    if (mediaSourceType === 'uploaded' && !uploadedBlobId) {
      setFormError(t('Please upload an image or video first.', 'முதலில் படம் அல்லது வீடியோவைப் பதிவேற்றவும்.'));
      return;
    }
    if (mediaSourceType === 'external_https_url' && !externalMediaUrl.trim()) {
      setFormError(t('Please enter a valid HTTPS media URL.', 'செல்லுபடியாகும் HTTPS மீடியா இணைப்பை உள்ளிடவும்.'));
      return;
    }

    const sIso = localInputToIsoUtc(startsAtInput);
    const eIso = localInputToIsoUtc(endsAtInput);
    if (startsAtInput.trim() && !sIso) {
      setFormError(t('Start date/time format is invalid.', 'தொடக்கத் தேதி தவறானது.'));
      return;
    }
    if (endsAtInput.trim() && !eIso) {
      setFormError(t('End date/time format is invalid.', 'முடிவுத் தேதி தவறானது.'));
      return;
    }

    setSavingAd(true);
    try {
      const payload = {
        internal_name: internalName.trim() || null,
        media_source_type: mediaSourceType,
        media_blob_id: mediaSourceType === 'uploaded' ? uploadedBlobId : null,
        external_media_url: mediaSourceType === 'external_https_url' ? externalMediaUrl.trim() : null,
        external_media_type: mediaSourceType === 'external_https_url' ? externalMediaType : null,
        redirect_url: redirectUrl.trim() || null,
        action_button_text: redirectUrl.trim() ? actionButtonText.trim() || null : null,
        starts_at: sIso,
        ends_at: eIso,
        target_classes: targetClasses,
        target_course_ids: targetCourseIds,
        is_active: publishActive,
      };

      const url = editingAdId ? `${apiUrl}/admin/ads/${editingAdId}` : `${apiUrl}/admin/ads`;
      const method = editingAdId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setFormError(body?.detail || t('Could not save advertisement.', 'விளம்பரத்தைச் சேமிக்க முடியவில்லை.'));
        return;
      }
      setStatusMsg(
        editingAdId
          ? t('Advertisement updated live cleanly.', 'விளம்பரம் வெற்றிகரமாகப் புதுப்பிக்கப்பட்டது.')
          : publishActive
            ? t('Advertisement created and published live!', 'விளம்பரம் உருவாக்கப்பட்டு வெளியிடப்பட்டது!')
            : t('Advertisement saved as inactive draft.', 'விளம்பரம் செயலற்ற வரைவாகச் சேமிக்கப்பட்டது.')
      );
      setFormOpen(false);
      resetForm();
      await loadAds();
    } catch {
      setFormError(t('Network error saving advertisement.', 'விளம்பரம் சேமிப்பதில் பிழை.'));
    } finally {
      setSavingAd(false);
    }
  };

  const handleToggleStatus = async (ad: AdminAdItem) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`${apiUrl}/admin/ads/${ad.id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ is_active: !ad.is_active }),
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(body?.detail || t('Could not update advertisement status.', 'நிலையை மாற்ற முடியவில்லை.'));
        return;
      }
      setStatusMsg(
        !ad.is_active
          ? t(`Activated "${ad.display_identifier}".`, `"${ad.display_identifier}" செயல்படுத்தப்பட்டது.`)
          : t(`Deactivated "${ad.display_identifier}" immediately.`, `"${ad.display_identifier}" உடனடியாக நிறுத்தப்பட்டது.`)
      );
      await loadAds();
    } catch {
      setErrorMsg(t('Network error updating status.', 'இணையப் பிழை.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteAd) return;
    setDeletingId(confirmDeleteAd.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`${apiUrl}/admin/ads/${confirmDeleteAd.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setErrorMsg(b?.detail || t('Failed to delete advertisement.', 'விளம்பரத்தை நீக்க முடியவில்லை.'));
        return;
      }
      setStatusMsg(t(`Deleted "${confirmDeleteAd.display_identifier}".`, `"${confirmDeleteAd.display_identifier}" நீக்கப்பட்டது.`));
      setConfirmDeleteAd(null);
      await loadAds();
    } catch {
      setErrorMsg(t('Network error deleting advertisement.', 'நீக்குவதில் இணையப் பிழை.'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const payload = {
        global_enabled: globalEnabled,
        min_gap_seconds: Math.max(0, Math.min(86400, Number(minGapSec) || 0)),
        display_probability_percent: Math.max(0, Math.min(100, Number(probPercent) || 0)),
        max_ads_per_session: Math.max(0, Math.min(100, Number(maxSess) || 0)),
        max_ads_per_day: Math.max(0, Math.min(500, Number(maxDay) || 0)),
        avoid_consecutive_repeat: avoidRepeat,
      };
      const res = await fetch(`${apiUrl}/admin/ads/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      const b = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(b?.detail || t('Failed to save settings.', 'அமைப்புகளைச் சேமிக்க முடியவில்லை.'));
        return;
      }
      setStatusMsg(t('Global advertisement display & frequency settings updated!', 'விளம்பர அமைப்புகள் புதுப்பிக்கப்பட்டன!'));
      await loadAds();
    } catch {
      setErrorMsg(t('Network error saving settings.', 'அமைப்பு சேமிப்பதில் பிழை.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const currentFormPreviewUrl =
    mediaSourceType === 'uploaded'
      ? resolveAdMediaUrl(apiUrl, uploadedMediaUrl)
      : externalMediaUrl.trim();
  const currentFormMediaType = mediaSourceType === 'uploaded' ? uploadedMediaType : externalMediaType;

  const openFormPreviewModal = () => {
    if (!currentFormPreviewUrl) {
      setFormError(t('Upload media or enter an HTTPS media URL to preview.', 'முன்னோட்டத்திற்கு மீடியாவைத் தேர்ந்தெடுக்கவும்.'));
      return;
    }
    const trimmedRedir = redirectUrl.trim();
    const rKind: 'none' | 'internal_route' | 'external_https' = !trimmedRedir
      ? 'none'
      : trimmedRedir.startsWith('/')
        ? 'internal_route'
        : 'external_https';
    setPreviewAd({
      id: editingAdId ?? 0,
      media_type: currentFormMediaType,
      mime_type: mediaSourceType === 'uploaded' ? uploadedMime : currentFormMediaType === 'video' ? 'video/mp4' : 'image/jpeg',
      media_url: currentFormPreviewUrl,
      aspect_ratio: uploadedAspect,
      redirect_url: trimmedRedir || null,
      redirect_kind: rKind,
      action_button_text: trimmedRedir ? actionButtonText.trim() || null : null,
    });
  };

  const badgeToneForStatus = (st: AdminAdItem['computed_status']) => {
    if (st === 'active') return 'green';
    if (st === 'scheduled') return 'sky';
    if (st === 'expired') return 'coral';
    return 'amber';
  };

  return (
    <View style={styles.container}>
      {/* HEADER CARD */}
      <DinoCard tone="green" softBackground>
        <View style={styles.headerTop}>
          <View style={styles.headerTextCol}>
            <DinoHeading variant="h1" color="#064E3B">
              📢 {t('Advertisement Management', 'விளம்பர மேலாண்மை')}
            </DinoHeading>
            <DinoBody muted>
              {t(
                'Upload promotional banners or videos, set optional schedules & targets, and manage skippable random display settings cleanly without code changes.',
                'விளம்பரப் படங்கள் & வீடியோக்களைப் பதிவேற்றி மாணவர்களுக்குத் தானியங்கியாகத் தோன்றும் நேரங்களை அமைக்கவும்.'
              )}
            </DinoBody>
          </View>
          <View style={styles.headerActions}>
            <DinoButton label={`➕ ${t('Add Advertisement', 'விளம்பரம் சேர்')}`} onPress={openCreateForm} />
            <DinoButton
              label={settingsOpen ? `✕ ${t('Hide Settings', 'அமைப்புகளை மூடு')}` : `⚙️ ${t('Settings', 'அமைப்புகள்')}`}
              variant="secondary"
              onPress={() => setSettingsOpen((v) => !v)}
            />
            <DinoButton label={`↻ ${t('Refresh', 'புதுப்பி')}`} variant="outline" onPress={() => void loadAds()} />
          </View>
        </View>
      </DinoCard>

      {errorMsg ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerTxt}>⚠️ {errorMsg}</Text>
        </View>
      ) : null}
      {statusMsg ? (
        <View style={styles.successBanner}>
          <Text style={styles.successBannerTxt}>✅ {statusMsg}</Text>
        </View>
      ) : null}

      {/* KPI SUMMARY STRIP */}
      <View style={styles.kpiRow}>
        {[
          { key: 'all', label: t('Total Ads', 'மொத்தம்'), val: summary.total_ads, bg: '#ECFDF5', bc: '#6EE7B7', fg: '#065F46' },
          { key: 'active', label: t('Active', 'செயலில்'), val: summary.active_ads, bg: '#DCFCE7', bc: '#4ADE80', fg: '#166534' },
          { key: 'inactive', label: t('Inactive', 'செயலற்றவை'), val: summary.inactive_ads, bg: '#FEF3C7', bc: '#FCD34D', fg: '#92400E' },
          { key: 'scheduled', label: t('Scheduled', 'திட்டமிடப்பட்டவை'), val: summary.scheduled_ads, bg: '#DBEAFE', bc: '#60A5FA', fg: '#1E40AF' },
          { key: 'expired', label: t('Expired', 'காலாவதியானவை'), val: summary.expired_ads, bg: '#FFE4E6', bc: '#FDA4AF', fg: '#9F1239' },
        ].map((k) => (
          <Pressable
            key={k.key}
            onPress={() => setStatusFilter(k.key as any)}
            style={[
              styles.kpiCard,
              { backgroundColor: k.bg, borderColor: statusFilter === k.key ? '#047857' : k.bc },
            ]}
          >
            <Text style={[styles.kpiVal, { color: k.fg }]}>{k.val}</Text>
            <Text style={[styles.kpiLbl, { color: k.fg }]}>{k.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* OVERALL AGGREGATE ANALYTICS STRIP */}
      <DinoCard tone="sky">
        <View style={styles.analyticsInner}>
          <View style={styles.analyticsHead}>
            <DinoHeading variant="h3" color="#075985">
              📊 {t('Overall Advertisement Analytics (Aggregate, Privacy-Safe)', 'ஒட்டுமொத்த விளம்பர பகுப்பாய்வு')}
            </DinoHeading>
            <DinoBadge
              label={
                globalEnabled
                  ? `🟢 ${t('Global System ON', 'அமைப்பு இயக்கத்தில்')}`
                  : `⛔ ${t('Global System OFF', 'அமைப்பு நிறுத்தப்பட்டுள்ளது')}`
              }
              tone={globalEnabled ? 'green' : 'coral'}
            />
          </View>
          <View style={styles.analyticsGrid}>
            <View style={styles.analyticPill}>
              <Text style={styles.analyticVal}>{summary.total_impressions.toLocaleString()}</Text>
              <Text style={styles.analyticLbl}>{t('Impressions', 'பார்வைகள்')}</Text>
            </View>
            <View style={styles.analyticPill}>
              <Text style={styles.analyticVal}>{summary.total_clicks.toLocaleString()}</Text>
              <Text style={styles.analyticLbl}>{t('Intentional Clicks', 'கிளிக்குகள்')}</Text>
            </View>
            <View style={styles.analyticPill}>
              <Text style={styles.analyticVal}>{summary.total_skips.toLocaleString()}</Text>
              <Text style={styles.analyticLbl}>{t('Skips / Closes', 'தவிர்த்தல்')}</Text>
            </View>
            <View style={styles.analyticPill}>
              <Text style={styles.analyticVal}>{summary.total_video_completions.toLocaleString()}</Text>
              <Text style={styles.analyticLbl}>{t('Video Completions', 'முழு வீடியோக்கள்')}</Text>
            </View>
            <View style={styles.analyticPill}>
              <Text style={styles.analyticVal}>{summary.overall_ctr_percent.toFixed(1)}%</Text>
              <Text style={styles.analyticLbl}>{t('Overall CTR', 'CTR விகிதம்')}</Text>
            </View>
          </View>
        </View>
      </DinoCard>

      {/* GLOBAL DISPLAY & FREQUENCY SETTINGS */}
      {settingsOpen ? (
        <DinoCard tone="amber">
          <View style={styles.formInner}>
            <View style={styles.formHeaderRow}>
              <DinoHeading variant="h2" color="#92400E">
                ⚙️ {t('Advertisement Display & Frequency Settings', 'விளம்பர அதிர்வெண் & காட்சி அமைப்புகள்')}
              </DinoHeading>
            </View>

            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <DinoLabel color="#78350F">
                  {t('Global Advertisement System', 'உலகளாவிய விளம்பர அமைப்பு')}
                </DinoLabel>
                <DinoBody muted>
                  {t(
                    'Turn OFF to stop all promotional advertisements across the student application immediately.',
                    'நிறுத்தினால் மாணவர்களுக்கு எந்த விளம்பரமும் தோன்றாது.'
                  )}
                </DinoBody>
              </View>
              <Pressable
                onPress={() => setGlobalEnabled((v) => !v)}
                style={[styles.switchPill, globalEnabled ? styles.switchPillOn : styles.switchPillOff]}
              >
                <Text style={styles.switchPillTxt}>
                  {globalEnabled ? `✅ ${t('ON', 'இயக்கம்')}` : `⛔ ${t('OFF', 'நிறுத்தம்')}`}
                </Text>
              </Pressable>
            </View>

            <View style={styles.settingsFieldsGrid}>
              <View style={styles.fieldCol}>
                <DinoTextInput
                  label={t('Minimum Gap Between Ads (seconds)', 'குறைந்தபட்ச இடைவெளி (விநாடிகள்)')}
                  value={minGapSec}
                  onChangeText={setMinGapSec}
                  keyboardType="numeric"
                  placeholder="300"
                />
                <DinoLabel caption color={colors.textMuted}>
                  {Math.round((Number(minGapSec) || 0) / 60)} {t('min default = 300s (5 min)', 'நிமிடம்')}
                </DinoLabel>
              </View>

              <View style={styles.fieldCol}>
                <DinoTextInput
                  label={t('Display Probability % per Safe Transition', 'நிகழ்தகவு % (மாற்றத்தில்)')}
                  value={probPercent}
                  onChangeText={setProbPercent}
                  keyboardType="numeric"
                  placeholder="25"
                />
                <DinoLabel caption color={colors.textMuted}>
                  {t('0–100% (Recommended conservative: 25%)', 'பரிந்துரை: 25%')}
                </DinoLabel>
              </View>

              <View style={styles.fieldCol}>
                <DinoTextInput
                  label={t('Max Ads Per Session', 'அமர்வுக்கு அதிகபட்சம்')}
                  value={maxSess}
                  onChangeText={setMaxSess}
                  keyboardType="numeric"
                  placeholder="3"
                />
              </View>

              <View style={styles.fieldCol}>
                <DinoTextInput
                  label={t('Max Ads Per Day', 'நாளுக்கு அதிகபட்சம்')}
                  value={maxDay}
                  onChangeText={setMaxDay}
                  keyboardType="numeric"
                  placeholder="5"
                />
              </View>
            </View>

            <View style={styles.toggleRow}>
              <DinoLabel color="#78350F">
                {t('Avoid Consecutive Repeat When Multiple Ads Exist', 'அடுத்தடுத்து ஒரே விளம்பரத்தைத் தவிர்க்க')}
              </DinoLabel>
              <Pressable
                onPress={() => setAvoidRepeat((v) => !v)}
                style={[styles.switchPill, avoidRepeat ? styles.switchPillOn : styles.switchPillOff]}
              >
                <Text style={styles.switchPillTxt}>{avoidRepeat ? t('Yes', 'ஆம்') : t('No', 'இல்லை')}</Text>
              </Pressable>
            </View>

            <View style={styles.formActionsRow}>
              <DinoButton
                label={savingSettings ? t('Saving...', 'சேமிக்கிறது...') : `💾 ${t('Save Ad Settings', 'அமைப்புகளைச் சேமி')}`}
                disabled={savingSettings}
                onPress={() => void handleSaveSettings()}
              />
            </View>
          </View>
        </DinoCard>
      ) : null}

      {/* CREATE / EDIT ADVERTISEMENT FORM */}
      {formOpen ? (
        <DinoCard tone="lavender">
          <View style={styles.formInner}>
            <View style={styles.formHeaderRow}>
              <DinoHeading variant="h2" color="#5B21B6">
                {editingAdId
                  ? `✏️ ${t('Edit Advertisement', 'விளம்பரத்தைத் திருத்து')}`
                  : `🆕 ${t('Create New Advertisement', 'புதிய விளம்பரம் உருவாக்கு')}`}
              </DinoHeading>
              <DinoButton
                label={`✕ ${t('Cancel', 'ரத்து')}`}
                variant="outline"
                onPress={() => {
                  setFormOpen(false);
                  resetForm();
                }}
              />
            </View>

            {formError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerTxt}>⚠️ {formError}</Text>
              </View>
            ) : null}

            {/* 1. Optional Internal Name */}
            <DinoTextInput
              label={t('Advertisement Name (Optional — Admin-Only)', 'விளம்பரப் பெயர் (விருப்பம் — நிர்வாகிக்கு மட்டும்)')}
              value={internalName}
              onChangeText={setInternalName}
              placeholder={t('Leave blank to auto-generate internal ID (e.g. AD-20261229-...)', 'காலியாக விட்டால் தானியங்கி எண் உருவாகும்')}
            />
            <DinoLabel caption color={colors.textMuted}>
              {t('This internal identifier helps you track ads and is NEVER shown to students.', 'இது மாணவர்களுக்குக் காட்டப்படாது.')}
            </DinoLabel>

            {/* 2. Media Source Selector */}
            <View style={styles.sectionBlock}>
              <DinoLabel color="#4C1D95">
                {t('Advertisement Media * (Images: JPG, PNG, WebP | Videos: MP4, WebM)', 'விளம்பர மீடியா * (JPG, PNG, WebP, MP4, WebM)')}
              </DinoLabel>
              <View style={styles.sourceTabsRow}>
                <Pressable
                  onPress={() => setMediaSourceType('uploaded')}
                  style={[styles.chipBtn, mediaSourceType === 'uploaded' && styles.chipBtnActive]}
                >
                  <Text style={[styles.chipTxt, mediaSourceType === 'uploaded' && styles.chipTxtActive]}>
                    📤 {t('Upload File (<= 4 MB)', 'கோப்பு பதிவேற்றம் (<= 4 MB)')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setMediaSourceType('external_https_url')}
                  style={[styles.chipBtn, mediaSourceType === 'external_https_url' && styles.chipBtnActive]}
                >
                  <Text style={[styles.chipTxt, mediaSourceType === 'external_https_url' && styles.chipTxtActive]}>
                    🔗 {t('Authorized HTTPS URL (> 4 MB Video)', 'HTTPS மீடியா இணைப்பு')}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.limitNoticeBox}>
                <Text style={styles.limitNoticeTxt}>
                  ℹ️{' '}
                  {t(
                    'Free-tier upload limit: 4 MB max per file (supports portrait, landscape & square without cropping). Oversized JPG/PNG/WebP images > 1.2 MB are compressed automatically. For larger videos > 4 MB, choose "Authorized HTTPS URL".',
                    'இலவச சேவையக வரம்பு: 4 MB வரை நேரடிப் பதிவேற்றம். பெரிய வீடியோக்களுக்கு HTTPS இணைப்பைப் பயன்படுத்தவும்.'
                  )}
                </Text>
              </View>

              {mediaSourceType === 'uploaded' ? (
                <View style={styles.uploadBox}>
                  {Platform.OS === 'web' ? (
                    <input
                      ref={fileInputRef as any}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                      style={{ display: 'none' }}
                      onChange={(e: any) => {
                        const f = e?.target?.files?.[0];
                        if (f) void handleUploadSelectedFile(f);
                        if (e?.target) e.target.value = '';
                      }}
                    />
                  ) : null}

                  <View style={styles.uploadBtnRow}>
                    <DinoButton
                      label={
                        uploadingMedia
                          ? `⏳ ${t('Uploading...', 'பதிவேற்றுகிறது...')} ${uploadProgress}%`
                          : uploadedBlobId
                            ? `🔄 ${t('Replace Image / Video', 'மீடியாவை மாற்று')}`
                            : `📁 ${t('Choose Image or Video File', 'படம் / வீடியோ தேர்வு செய்')}`
                      }
                      disabled={uploadingMedia}
                      onPress={() => {
                        if (Platform.OS === 'web') {
                          fileInputRef.current?.click();
                        } else {
                          setUploadError(t('Direct media upload runs in DinoSpeak Web Admin.', 'Web நிர்வாகியில் கோப்பைப் பதிவேற்றவும்.'));
                        }
                      }}
                    />
                    {uploadedFilename ? (
                      <DinoBadge
                        label={`${uploadedMediaType.toUpperCase()} • ${uploadedFilename} (${formatBytesLabel(uploadedSizeBytes)})`}
                        tone="green"
                      />
                    ) : null}
                  </View>

                  {uploadingMedia || uploadProgress > 0 ? (
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${uploadProgress}%` }]} />
                    </View>
                  ) : null}

                  {uploadError ? <Text style={styles.inlineErrTxt}>⚠️ {uploadError}</Text> : null}
                </View>
              ) : (
                <View style={styles.extMediaBox}>
                  <View style={styles.sourceTabsRow}>
                    <Pressable
                      onPress={() => setExternalMediaType('video')}
                      style={[styles.chipBtn, externalMediaType === 'video' && styles.chipBtnActive]}
                    >
                      <Text style={[styles.chipTxt, externalMediaType === 'video' && styles.chipTxtActive]}>
                        🎬 Video
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setExternalMediaType('image')}
                      style={[styles.chipBtn, externalMediaType === 'image' && styles.chipBtnActive]}
                    >
                      <Text style={[styles.chipTxt, externalMediaType === 'image' && styles.chipTxtActive]}>
                        🖼️ Image
                      </Text>
                    </Pressable>
                  </View>
                  <DinoTextInput
                    label={t('Authorized HTTPS Media URL *', 'அங்கீகரிக்கப்பட்ட HTTPS மீடியா URL *')}
                    value={externalMediaUrl}
                    onChangeText={setExternalMediaUrl}
                    placeholder="https://cdn.example.com/promo-video.mp4"
                    autoCapitalize="none"
                  />
                </View>
              )}

              {/* LIVE MEDIA PREVIEW BOX BEFORE PUBLISHING */}
              {currentFormPreviewUrl ? (
                <View style={styles.formPreviewWrap}>
                  <View style={styles.formPreviewHead}>
                    <Text style={styles.formPreviewTitle}>👁️ {t('Media Preview (Aspect Ratio Preserved)', 'மீடியா முன்னோட்டம்')}</Text>
                    <DinoButton
                      label={t('Test Student Overlay', 'மாணவர் திரை முன்னோட்டம்')}
                      variant="outline"
                      onPress={openFormPreviewModal}
                    />
                  </View>
                  <View style={styles.formPreviewStage}>
                    {Platform.OS === 'web' ? (
                      currentFormMediaType === 'video' ? (
                        <video
                          src={currentFormPreviewUrl}
                          controls
                          muted
                          preload="metadata"
                          style={{ width: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 10 }}
                        />
                      ) : (
                        <img
                          src={currentFormPreviewUrl}
                          alt="Ad preview"
                          style={{ width: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 10 }}
                        />
                      )
                    ) : currentFormMediaType === 'image' ? (
                      <Image
                        source={{ uri: currentFormPreviewUrl }}
                        style={{ width: '100%', height: 220 }}
                        resizeMode="contain"
                      />
                    ) : (
                      <DinoBody>🎬 {t('Video Preview Ready', 'வீடியோ தயார்')}</DinoBody>
                    )}
                  </View>
                </View>
              ) : null}
            </View>

            {/* 3. Optional Redirect Link + Optional Action Button Text */}
            <View style={styles.sectionBlock}>
              <DinoTextInput
                label={t('Redirect Link (Optional — Leave blank for display-only ad)', 'வழிமாற்று இணைப்பு (விருப்பம் — இல்லையெனில் காட்சி மட்டும்)')}
                value={redirectUrl}
                onChangeText={setRedirectUrl}
                placeholder="https://... or /games?tab=shop"
                autoCapitalize="none"
              />
              {redirectUrl.trim() ? (
                <View style={{ gap: 6 }}>
                  <DinoTextInput
                    label={t('Action Button Text (Optional — shown only with redirect link)', 'பொத்தான் உரை (விருப்பம்)')}
                    value={actionButtonText}
                    onChangeText={setActionButtonText}
                    placeholder="Learn More"
                  />
                  <View style={styles.chipsWrap}>
                    {ACTION_TEXT_SUGGESTIONS.map((s) => (
                      <Pressable
                        key={s}
                        onPress={() => setActionButtonText(s)}
                        style={[styles.miniChip, actionButtonText === s && styles.miniChipActive]}
                      >
                        <Text style={[styles.miniChipTxt, actionButtonText === s && styles.miniChipTxtActive]}>{s}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : (
                <DinoLabel caption color={colors.textMuted}>
                  {t('No redirect link set — students will only view and skip this ad with no action button.', 'இணைப்பு இல்லை — பொத்தான் காட்டப்படாது.')}
                </DinoLabel>
              )}
            </View>

            {/* 4. Optional Validity Dates */}
            <View style={styles.sectionBlock}>
              <DinoLabel color="#4C1D95">
                {t('Schedule / Validity Period (Optional — Your Local Time, saved in UTC)', 'தொடக்க & முடிவு தேதி (விருப்பம்)')}
              </DinoLabel>
              <View style={styles.twoColRow}>
                <View style={styles.fieldCol}>
                  {Platform.OS === 'web' ? (
                    <View style={{ gap: 4 }}>
                      <Text style={styles.inputLbl}>{t('Start Date & Time (Optional)', 'தொடக்க நேரம்')}</Text>
                      <input
                        type="datetime-local"
                        value={startsAtInput}
                        onChange={(e) => setStartsAtInput(e.target.value)}
                        style={webDateInputStyle}
                      />
                    </View>
                  ) : (
                    <DinoTextInput
                      label={t('Start Date (ISO)', 'தொடக்க நேரம்')}
                      value={startsAtInput}
                      onChangeText={setStartsAtInput}
                      placeholder="2026-12-29T10:00"
                    />
                  )}
                </View>
                <View style={styles.fieldCol}>
                  {Platform.OS === 'web' ? (
                    <View style={{ gap: 4 }}>
                      <Text style={styles.inputLbl}>{t('End Date & Time (Optional)', 'முடிவு நேரம்')}</Text>
                      <input
                        type="datetime-local"
                        value={endsAtInput}
                        onChange={(e) => setEndsAtInput(e.target.value)}
                        style={webDateInputStyle}
                      />
                    </View>
                  ) : (
                    <DinoTextInput
                      label={t('End Date (ISO)', 'முடிவு நேரம்')}
                      value={endsAtInput}
                      onChangeText={setEndsAtInput}
                      placeholder="2027-01-31T23:59"
                    />
                  )}
                </View>
              </View>
            </View>

            {/* 5. Optional Target Audience */}
            <View style={styles.sectionBlock}>
              <DinoLabel color="#4C1D95">
                {t('Target Audience (Optional — Default: All Students)', 'இலக்கு மாணவர்கள் (விருப்பம் — இயல்பு: அனைவரும்)')}
              </DinoLabel>
              <View style={styles.chipsWrap}>
                <Pressable
                  onPress={() => {
                    setTargetClasses([]);
                    setTargetCourseIds([]);
                  }}
                  style={[
                    styles.miniChip,
                    targetClasses.length === 0 && targetCourseIds.length === 0 && styles.miniChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.miniChipTxt,
                      targetClasses.length === 0 && targetCourseIds.length === 0 && styles.miniChipTxtActive,
                    ]}
                  >
                    🌍 {t('All Students', 'அனைத்து மாணவர்களும்')}
                  </Text>
                </Pressable>
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((cls) => {
                  const selected = targetClasses.includes(cls);
                  return (
                    <Pressable
                      key={cls}
                      onPress={() =>
                        setTargetClasses((prev) =>
                          prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls].sort((a, b) => a - b)
                        )
                      }
                      style={[styles.miniChip, selected && styles.miniChipActive]}
                    >
                      <Text style={[styles.miniChipTxt, selected && styles.miniChipTxtActive]}>
                        Class {cls}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {courses.length > 0 ? (
                <View style={{ gap: 4, marginTop: 4 }}>
                  <DinoLabel caption color={colors.textMuted}>
                    {t('Optional Course Groups:', 'விருப்ப பாடக் குழுக்கள்:')}
                  </DinoLabel>
                  <View style={styles.chipsWrap}>
                    {courses.map((c) => {
                      const sel = targetCourseIds.includes(c.id);
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() =>
                            setTargetCourseIds((prev) =>
                              prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                            )
                          }
                          style={[styles.miniChip, sel && styles.miniChipActive]}
                        >
                          <Text style={[styles.miniChipTxt, sel && styles.miniChipTxtActive]}>
                            📚 {c.title}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>

            {/* 6. Status & Save/Publish Actions */}
            <View style={styles.formActionsRow}>
              <DinoButton
                label={`👁️ ${t('Preview', 'முன்னோட்டம்')}`}
                variant="outline"
                disabled={!currentFormPreviewUrl}
                onPress={openFormPreviewModal}
              />
              <DinoButton
                label={savingAd ? t('Saving...', 'சேமிக்கிறது...') : `📝 ${t('Save Inactive', 'செயலற்றதாகச் சேமி')}`}
                variant="secondary"
                disabled={savingAd || uploadingMedia}
                onPress={() => void handleSaveAd(false)}
              />
              <DinoButton
                label={
                  savingAd
                    ? t('Publishing...', 'வெளியிடுகிறது...')
                    : `🚀 ${editingAdId ? t('Save & Publish Active', 'சேமித்து வெளியிடு') : t('Publish Active', 'வெளியிடு')}`
                }
                disabled={savingAd || uploadingMedia}
                onPress={() => void handleSaveAd(true)}
              />
            </View>
          </View>
        </DinoCard>
      ) : null}

      {/* SEARCH & STATUS FILTERS */}
      <DinoCard tone="green">
        <View style={styles.filterWrap}>
          <View style={styles.searchFieldWrap}>
            <DinoTextInput
              label={t('Search Advertisements', 'விளம்பரங்களைத் தேடு')}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t('Search name, ID (AD-...), filename, redirect URL...', 'பெயர் அல்லது ID தேடு...')}
            />
          </View>
          <View style={styles.chipsWrap}>
            {(
              [
                { key: 'all', label: t('All', 'அனைத்தும்') },
                { key: 'active', label: t('Active', 'செயலில்') },
                { key: 'inactive', label: t('Inactive', 'செயலற்றவை') },
                { key: 'scheduled', label: t('Scheduled', 'திட்டமிடப்பட்டவை') },
                { key: 'expired', label: t('Expired', 'காலாவதியானவை') },
              ] as const
            ).map((opt) => (
              <Pressable
                key={opt.key}
                onPress={() => setStatusFilter(opt.key)}
                style={[styles.miniChip, statusFilter === opt.key && styles.miniChipActive]}
              >
                <Text style={[styles.miniChipTxt, statusFilter === opt.key && styles.miniChipTxtActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </DinoCard>

      {/* ADVERTISEMENT RECORDS LIST */}
      {loading && items.length === 0 ? (
        <DinoCard tone="sky">
          <DinoBody muted>{t('Loading advertisements...', 'விளம்பரங்கள் ஏற்றப்படுகின்றன...')}</DinoBody>
        </DinoCard>
      ) : items.length === 0 ? (
        <DinoCard tone="amber">
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>📢 {t('No Advertisements Found', 'விளம்பரங்கள் எதுவும் இல்லை')}</Text>
            <DinoBody muted>
              {t(
                'Click "+ Add Advertisement" above to upload an image or video banner.',
                'புதிய விளம்பரத்தைச் சேர்க்க "+ விளம்பரம் சேர்" பொத்தானை அழுத்தவும்.'
              )}
            </DinoBody>
          </View>
        </DinoCard>
      ) : (
        <View style={styles.recordsStack}>
          {items.map((ad) => {
            const fullMedia = resolveAdMediaUrl(apiUrl, ad.media_url);
            return (
              <View key={ad.id} style={[styles.adCard, isCompact && styles.adCardCompact]}>
                {/* Media Thumbnail */}
                <Pressable
                  onPress={() =>
                    setPreviewAd({
                      id: ad.id,
                      media_type: ad.media_type,
                      mime_type: ad.mime_type,
                      media_url: fullMedia,
                      aspect_ratio: ad.aspect_ratio,
                      redirect_url: ad.redirect_url,
                      redirect_kind: ad.redirect_kind,
                      action_button_text: ad.action_button_text,
                    })
                  }
                  style={styles.thumbBox}
                >
                  {Platform.OS === 'web' ? (
                    ad.media_type === 'video' ? (
                      <video
                        src={fullMedia}
                        muted
                        preload="metadata"
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    ) : (
                      <img
                        src={fullMedia}
                        alt={ad.display_identifier}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    )
                  ) : (
                    <Text style={styles.thumbNativeTxt}>{ad.media_type === 'video' ? '🎬' : '🖼️'}</Text>
                  )}
                </Pressable>

                {/* Metadata + Analytics */}
                <View style={styles.adInfoCol}>
                  <View style={styles.adTitleRow}>
                    <View style={{ flex: 1, minWidth: 160 }}>
                      <Text style={styles.adTitle} numberOfLines={1}>
                        {ad.internal_name ? `${ad.internal_name}` : ad.internal_code}
                      </Text>
                      <Text style={styles.adSubCode}>
                        ID: {ad.internal_code} • {ad.media_type.toUpperCase()} ({formatBytesLabel(ad.media_size_bytes)})
                      </Text>
                    </View>
                    <DinoBadge
                      label={ad.computed_status.toUpperCase()}
                      tone={badgeToneForStatus(ad.computed_status)}
                    />
                  </View>

                  <View style={styles.metaPillsRow}>
                    <DinoBadge
                      label={
                        ad.has_redirect_link
                          ? `🔗 ${ad.action_button_text || 'Redirect'}: ${ad.redirect_url}`
                          : `🖼️ ${t('Display Only (No Link)', 'காட்சி மட்டும்')}`
                      }
                      tone={ad.has_redirect_link ? 'sky' : 'amber'}
                    />
                    <DinoBadge
                      label={
                        ad.target_classes.length === 0 && ad.target_course_ids.length === 0
                          ? `🌍 ${t('All Students', 'அனைவரும்')}`
                          : `🎯 ${
                              ad.target_classes.length > 0 ? `Classes ${ad.target_classes.join(',')}` : ''
                            }${
                              ad.target_course_ids.length > 0 ? ` Courses(${ad.target_course_ids.length})` : ''
                            }`
                      }
                      tone="green"
                    />
                  </View>

                  <Text style={styles.dateMetaTxt}>
                    {t('Created', 'உருவாக்கப்பட்டது')}: {new Date(ad.created_at).toLocaleDateString()} •{' '}
                    {t('Validity', 'செல்லுபடி')}:{' '}
                    {ad.starts_at ? new Date(ad.starts_at).toLocaleString() : t('Immediate', 'உடனடி')} →{' '}
                    {ad.ends_at ? new Date(ad.ends_at).toLocaleString() : t('No Expiry', 'முடிவில்லை')}
                  </Text>

                  {/* Analytics Counters */}
                  <View style={styles.statsRow}>
                    <View style={styles.statTag}>
                      <Text style={styles.statTagVal}>{ad.impressions_count}</Text>
                      <Text style={styles.statTagLbl}>{t('Impr', 'பார்வை')}</Text>
                    </View>
                    <View style={styles.statTag}>
                      <Text style={styles.statTagVal}>{ad.clicks_count}</Text>
                      <Text style={styles.statTagLbl}>{t('Clicks', 'கிளிக்')}</Text>
                    </View>
                    <View style={styles.statTag}>
                      <Text style={styles.statTagVal}>{ad.skips_count}</Text>
                      <Text style={styles.statTagLbl}>{t('Skips', 'தவிர்')}</Text>
                    </View>
                    {ad.media_type === 'video' ? (
                      <View style={styles.statTag}>
                        <Text style={styles.statTagVal}>{ad.video_completions_count}</Text>
                        <Text style={styles.statTagLbl}>{t('Completed', 'முழுமை')}</Text>
                      </View>
                    ) : null}
                    <View style={styles.statTag}>
                      <Text style={styles.statTagVal}>{ad.ctr_percent.toFixed(1)}%</Text>
                      <Text style={styles.statTagLbl}>CTR</Text>
                    </View>
                  </View>

                  {/* Actions */}
                  <View style={styles.actionsRow}>
                    <DinoButton
                      label={`👁️ ${t('Preview', 'முன்னோட்டம்')}`}
                      variant="outline"
                      onPress={() =>
                        setPreviewAd({
                          id: ad.id,
                          media_type: ad.media_type,
                          mime_type: ad.mime_type,
                          media_url: fullMedia,
                          aspect_ratio: ad.aspect_ratio,
                          redirect_url: ad.redirect_url,
                          redirect_kind: ad.redirect_kind,
                          action_button_text: ad.action_button_text,
                        })
                      }
                    />
                    <DinoButton
                      label={`✏️ ${t('Edit', 'திருத்து')}`}
                      variant="outline"
                      onPress={() => openEditForm(ad)}
                    />
                    <DinoButton
                      label={ad.is_active ? `⏸️ ${t('Deactivate', 'நிறுத்து')}` : `▶️ ${t('Activate', 'இயக்கு')}`}
                      variant="secondary"
                      onPress={() => void handleToggleStatus(ad)}
                    />
                    <Pressable
                      onPress={() => setConfirmDeleteAd(ad)}
                      style={styles.deleteBtn}
                    >
                      <Text style={styles.deleteBtnTxt}>🗑️ {t('Delete', 'நீக்கு')}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* PREVIEW OVERLAY (EXACT STUDENT EXPERIENCE, ZERO TRACKING) */}
      <DinoAdvertisementOverlay
        visible={Boolean(previewAd)}
        ad={previewAd}
        resolvedMediaUrl={previewAd?.media_url ?? ''}
        previewMode
        onSkip={() => setPreviewAd(null)}
        onActionClick={() => setPreviewAd(null)}
      />

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        visible={Boolean(confirmDeleteAd)}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDeleteAd(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <DinoHeading variant="h2" color="#991B1B">
              🗑️ {t('Delete Advertisement?', 'விளம்பரத்தை நீக்கவா?')}
            </DinoHeading>
            <DinoBody>
              {t(
                `Remove "${confirmDeleteAd?.display_identifier || ''}" from display eligibility? Historical summary statistics will be safely preserved and unused uploaded media will be cleaned up without affecting shared assets.`,
                `"${confirmDeleteAd?.display_identifier || ''}" நீக்கப்படும்போது இனி மாணவர்களுக்குத் தோன்றாது.`
              )}
            </DinoBody>
            <View style={styles.confirmActions}>
              <DinoButton
                label={t('Cancel', 'ரத்து')}
                variant="outline"
                disabled={deletingId !== null}
                onPress={() => setConfirmDeleteAd(null)}
              />
              <Pressable
                disabled={deletingId !== null}
                onPress={() => void handleConfirmDelete()}
                style={styles.confirmDeleteBtn}
              >
                <Text style={styles.confirmDeleteTxt}>
                  {deletingId !== null ? t('Deleting...', 'நீக்குகிறது...') : t('Confirm Delete', 'ஆம், நீக்கு')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const webDateInputStyle: React.CSSProperties = {
  border: '1px solid #CBD5E1',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 14,
  color: '#0F172A',
  backgroundColor: '#FFFFFF',
  width: '100%',
  boxSizing: 'border-box',
};

const styles = StyleSheet.create({
  container: { gap: 14, width: '100%' },
  headerTop: {
    padding: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  headerTextCol: { flex: 1, minWidth: 220, gap: 4 },
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderColor: '#F87171',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorBannerTxt: { color: '#991B1B', fontWeight: '800', fontSize: 13 },
  successBanner: {
    backgroundColor: '#DCFCE7',
    borderColor: '#4ADE80',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  successBannerTxt: { color: '#166534', fontWeight: '800', fontSize: 13 },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flexGrow: 1,
    flexBasis: 110,
    borderWidth: 1.5,
    borderRadius: radii.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 2,
    ...cardShadow,
  },
  kpiVal: { fontSize: 22, fontWeight: '900' },
  kpiLbl: { fontSize: 12, fontWeight: '800' },
  analyticsInner: { padding: 14, gap: 10 },
  analyticsHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  analyticsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  analyticPill: {
    flexGrow: 1,
    flexBasis: 110,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    padding: 10,
    alignItems: 'center',
  },
  analyticVal: { fontSize: 17, fontWeight: '900', color: '#0369A1' },
  analyticLbl: { fontSize: 11, fontWeight: '700', color: '#475569' },
  formInner: { padding: 16, gap: 14 },
  formHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  toggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  switchPill: {
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minWidth: 96,
    alignItems: 'center',
  },
  switchPillOn: { backgroundColor: '#16A34A' },
  switchPillOff: { backgroundColor: '#DC2626' },
  switchPillTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
  settingsFieldsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  fieldCol: { flexGrow: 1, flexBasis: 200, minWidth: 180, gap: 4 },
  twoColRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  inputLbl: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  sectionBlock: {
    backgroundColor: 'rgba(255,255,255,0.86)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E9D5FF',
    gap: 10,
  },
  sourceTabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipBtn: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  chipBtnActive: { backgroundColor: '#5B21B6', borderColor: '#5B21B6' },
  chipTxt: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  chipTxtActive: { color: '#FFFFFF' },
  limitNoticeBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  limitNoticeTxt: { fontSize: 12, fontWeight: '600', color: '#1E40AF', lineHeight: 17 },
  uploadBox: { gap: 10 },
  uploadBtnRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#16A34A' },
  inlineErrTxt: { color: '#DC2626', fontSize: 12.5, fontWeight: '800' },
  extMediaBox: { gap: 10 },
  formPreviewWrap: { gap: 8 },
  formPreviewHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  formPreviewTitle: { fontSize: 12.5, fontWeight: '800', color: '#065F46' },
  formPreviewStage: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  miniChipActive: { backgroundColor: '#047857', borderColor: '#047857' },
  miniChipTxt: { fontSize: 12, fontWeight: '700', color: '#334155' },
  miniChipTxtActive: { color: '#FFFFFF' },
  formActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' },
  filterWrap: { padding: 14, gap: 10 },
  searchFieldWrap: { width: '100%' },
  emptyBox: { padding: 24, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 16, fontWeight: '900', color: '#92400E' },
  recordsStack: { gap: 12 },
  adCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#D1FAE5',
    padding: 12,
    gap: 14,
    ...cardShadow,
  },
  adCardCompact: { flexDirection: 'column' },
  thumbBox: {
    width: 150,
    height: 112,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  thumbNativeTxt: { fontSize: 32 },
  adInfoCol: { flex: 1, minWidth: 200, gap: 8 },
  adTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  adTitle: { fontSize: 15.5, fontWeight: '900', color: '#064E3B' },
  adSubCode: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  metaPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dateMetaTxt: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statTag: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statTagVal: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  statTagLbl: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  deleteBtn: {
    backgroundColor: '#FEE2E2',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  deleteBtnTxt: { color: '#991B1B', fontSize: 12.5, fontWeight: '900' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    gap: 14,
  },
  confirmActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' },
  confirmDeleteBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  confirmDeleteTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
});
