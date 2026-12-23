import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import { RecordingClassOut, resolveAcademyAssetUrl } from '../academy/AcademyTypes';

export interface DinoTeacherRecordedPanelProps {
  apiUrl: string;
  teacherToken: string;
  eligibleClasses: number[];
  defaultSubject: string;
  defaultBoard: string;
  onSessionExpired?: () => void;
}

export function DinoTeacherRecordedPanel({
  apiUrl,
  teacherToken,
  eligibleClasses,
  defaultSubject,
  defaultBoard,
  onSessionExpired,
}: DinoTeacherRecordedPanelProps) {
  const { t } = useLanguage();
  const [recordings, setRecordings] = useState<RecordingClassOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingVid, setUploadingVid] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [localPreviewSrc, setLocalPreviewSrc] = useState<string | null>(null);

  // Form
  const [title, setTitle] = useState('');
  const [classLevel, setClassLevel] = useState<number>(eligibleClasses[0] || 10);
  const [board, setBoard] = useState(defaultBoard || 'Tamil Nadu State Board');
  const [subject, setSubject] = useState(defaultSubject || 'English');
  const [chapter, setChapter] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<'en' | 'ta' | 'both'>('en');
  const [videoUrl, setVideoUrl] = useState('');
  const [thumbUrl, setThumbUrl] = useState('');
  const [durationMins, setDurationMins] = useState('15');
  const [requiredXp, setRequiredXp] = useState('0');
  const [uploadedFileNote, setUploadedFileNote] = useState('');

  const classChoices = eligibleClasses.length > 0 ? eligibleClasses : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const loadRecordings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/teacher/academy/recorded`, {
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) setRecordings((await res.json()) as RecordingClassOut[]);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, onSessionExpired, teacherToken]);

  useEffect(() => {
    void loadRecordings();
  }, [loadRecordings]);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setChapter('');
    setTopic('');
    setDescription('');
    setVideoUrl('');
    setThumbUrl('');
    setDurationMins('15');
    setRequiredXp('0');
    setUploadedFileNote('');
    setLocalPreviewSrc(null);
    setErrMsg(null);
  }

  async function handleFileUpload(file: File, mediaType: 'video' | 'thumb') {
    setErrMsg(null);
    if (mediaType === 'video') {
      setUploadingVid(true);
      try {
        setLocalPreviewSrc(URL.createObjectURL(file));
      } catch {
        // ignore object URL preview error
      }
    } else {
      setUploadingThumb(true);
    }
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${apiUrl}/teacher/academy/upload-media?media_type=${mediaType}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${teacherToken}` },
        body: fd,
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(body?.detail || 'Media upload failed.');
        return;
      }
      if (mediaType === 'video') {
        setVideoUrl(body.url);
        setUploadedFileNote(`${body.filename} (${body.size_label})`);
      } else {
        setThumbUrl(body.url);
      }
    } finally {
      setUploadingVid(false);
      setUploadingThumb(false);
    }
  }

  async function handleSaveRecording(submitForReview: boolean) {
    setErrMsg(null);
    setBanner(null);
    if (title.trim().length < 2) {
      setErrMsg(t('Enter a valid video title.', 'சரியான வீடியோ தலைப்பை உள்ளிடவும்.'));
      return;
    }
    if (!videoUrl.trim()) {
      setErrMsg(t('Upload an MP4/WebM file or provide an HTTPS video link.', 'MP4/WebM கோப்பைப் பதிவேற்றவும் அல்லது HTTPS இணைப்பை வழங்கவும்.'));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        class_level: classLevel,
        board: board.trim() || 'Tamil Nadu State Board',
        subject: subject.trim() || 'English',
        chapter: chapter.trim(),
        topic: topic.trim(),
        description: description.trim(),
        language,
        video_url: videoUrl.trim(),
        thumbnail_url: thumbUrl.trim() || null,
        duration_minutes: Math.max(1, Number(durationMins) || 15),
        required_xp: Math.max(0, Number(requiredXp) || 0),
        reward_xp: 35,
        submit_for_review: submitForReview,
      };
      const url = editingId ? `${apiUrl}/teacher/academy/recorded/${editingId}` : `${apiUrl}/teacher/academy/recorded`;
      const res = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacherToken}` },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrMsg(err?.detail || 'Could not save recording.');
        return;
      }
      resetForm();
      setBanner(
        submitForReview
          ? t(
              'Recording submitted for Admin Review! Students will see it after Admin approves and publishes it.',
              'பதிவு நிர்வாகி மதிப்பாய்வுக்கு அனுப்பப்பட்டது! நிர்வாகி ஒப்புதல் அளித்த பின் மாணவர்கள் பார்ப்பார்கள்.'
            )
          : t('Recording saved as draft.', 'வரைவாக சேமிக்கப்பட்டது.')
      );
      await loadRecordings();
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickSubmit(id: number) {
    const res = await fetch(`${apiUrl}/teacher/academy/recorded/${id}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (res.ok) await loadRecordings();
  }

  function loadForEdit(r: RecordingClassOut) {
    setEditingId(r.id);
    setTitle(r.title);
    setClassLevel(r.class_level);
    setBoard(r.board);
    setSubject(r.subject);
    setChapter(r.chapter);
    setTopic(r.topic);
    setDescription(r.description);
    setLanguage(r.language);
    setVideoUrl(r.video_url || '');
    setThumbUrl(r.thumbnail_url || '');
    setDurationMins(String(r.duration_minutes || 15));
    setRequiredXp(String(r.required_xp || 0));
    setLocalPreviewSrc(r.video_url?.startsWith('https://') ? r.video_url : null);
    setErrMsg(null);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.infoNote}>
        <Text style={styles.infoNoteTxt}>
          ℹ️{' '}
          {t(
            'Free-tier upload guide: Direct browser uploads support MP4/WebM up to 4 MB on serverless Vercel (25 MB locally), stored securely in PostgreSQL. For longer lessons, paste an authorized HTTPS MP4/WebM URL. Automatic camera/live stream recording is disabled on the free tier.',
            'இலவச சேமிப்பக வரம்பு: நேரடி பதிவேற்றம் MP4/WebM (Vercel-ல் 4 MB வரை) ஆதரிக்கிறது. பெரிய பாடங்களுக்கு HTTPS வீடியோ இணைப்பைப் பயன்படுத்தவும்.'
          )}
        </Text>
      </View>

      {banner ? (
        <View style={styles.okBox}>
          <Text style={styles.okTxt}>✅ {banner}</Text>
        </View>
      ) : null}
      {errMsg ? (
        <View style={styles.errBox}>
          <Text style={styles.errTxt}>⚠️ {errMsg}</Text>
        </View>
      ) : null}

      {/* UPLOAD / SUBMIT FORM */}
      <View style={styles.card}>
        <Text style={styles.sectionHeading}>
          🎬 {editingId ? t('Edit Recorded Class', 'பதிவு வகுப்பைத் திருத்து') : t('Upload Recorded Class', 'பதிவு வகுப்பைப் பதிவேற்று')}
        </Text>

        <Text style={styles.lbl}>{t('Video Title *', 'வீடியோ தலைப்பு *')}</Text>
        <TextInput value={title} onChangeText={setTitle} placeholder="e.g. Force and Motion Explained" style={styles.input} />

        <Text style={styles.lbl}>{t('Assigned Class *', 'ஒதுக்கப்பட்ட வகுப்பு *')}</Text>
        <View style={styles.chipRow}>
          {classChoices.map((lvl) => (
            <Pressable key={lvl} onPress={() => setClassLevel(lvl)} style={[styles.chip, classLevel === lvl && styles.chipActive]}>
              <Text style={[styles.chipTxt, classLevel === lvl && styles.chipTxtActive]}>Class {lvl}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.grid2}>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={styles.lbl}>{t('Board *', 'வாரியம் *')}</Text>
            <TextInput value={board} onChangeText={setBoard} style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={styles.lbl}>{t('Subject *', 'பாடம் *')}</Text>
            <TextInput value={subject} onChangeText={setSubject} style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={styles.lbl}>{t('Chapter / Lesson', 'அத்தியாயம்')}</Text>
            <TextInput value={chapter} onChangeText={setChapter} placeholder="Chapter 1" style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={styles.lbl}>{t('Topic', 'தலைப்பு')}</Text>
            <TextInput value={topic} onChangeText={setTopic} placeholder="Topic" style={styles.input} />
          </View>
        </View>

        <View style={styles.grid2}>
          <View style={{ flex: 1, minWidth: 120 }}>
            <Text style={styles.lbl}>{t('Duration (mins)', 'கால அளவு (நிமிடம்)')}</Text>
            <TextInput value={durationMins} onChangeText={setDurationMins} keyboardType="numeric" style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 120 }}>
            <Text style={styles.lbl}>{t('Unlock XP (0 = Free)', 'திறக்க XP (0 = இலவசம்)')}</Text>
            <TextInput value={requiredXp} onChangeText={setRequiredXp} keyboardType="numeric" style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={styles.lbl}>{t('Language', 'மொழி')}</Text>
            <View style={styles.chipRow}>
              {(['en', 'ta', 'both'] as const).map((lng) => (
                <Pressable key={lng} onPress={() => setLanguage(lng)} style={[styles.chip, language === lng && styles.chipActive]}>
                  <Text style={[styles.chipTxt, language === lng && styles.chipTxtActive]}>{lng.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <Text style={styles.lbl}>{t('Description', 'விளக்கம்')}</Text>
        <TextInput value={description} onChangeText={setDescription} multiline style={[styles.input, { minHeight: 54 }]} />

        {Platform.OS === 'web' ? (
          <View style={styles.uploadBoxRow}>
            <View style={styles.uploadBox}>
              <Text style={styles.lbl}>🎥 {t('Upload Video (.mp4 / .webm)', 'வீடியோ பதிவேற்று')}</Text>
              <input
                type="file"
                accept="video/mp4,video/webm"
                disabled={uploadingVid}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileUpload(f, 'video');
                }}
              />
              {uploadingVid ? <Text style={styles.uploadingTxt}>Uploading video...</Text> : null}
              {uploadedFileNote ? <Text style={styles.okTxt}>✅ {uploadedFileNote}</Text> : null}
            </View>

            <View style={styles.uploadBox}>
              <Text style={styles.lbl}>🖼️ {t('Optional Thumbnail (PNG/JPG)', 'சிறுபடம் (விருப்பம்)')}</Text>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingThumb}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileUpload(f, 'thumb');
                }}
              />
              {uploadingThumb ? <Text style={styles.uploadingTxt}>Uploading image...</Text> : null}
              {thumbUrl ? <Text style={styles.okTxt}>✅ Thumbnail ready</Text> : null}
            </View>
          </View>
        ) : null}

        <Text style={styles.lbl}>{t('Video Storage Key or Authorized HTTPS URL *', 'வீடியோ கோப்பு / HTTPS URL *')}</Text>
        <TextInput
          value={videoUrl}
          onChangeText={(val) => {
            setVideoUrl(val);
            if (val.startsWith('https://')) setLocalPreviewSrc(val);
          }}
          placeholder="Auto-filled on upload, or https://..."
          style={styles.input}
        />

        {Platform.OS === 'web' && localPreviewSrc ? (
          <View style={{ borderRadius: 12, overflow: 'hidden', backgroundColor: '#0F172A' }}>
            <video src={localPreviewSrc} controls style={{ width: '100%', maxHeight: 220 }} />
          </View>
        ) : null}

        <View style={styles.formActions}>
          {editingId ? (
            <Pressable onPress={resetForm} style={styles.btnDraft}>
              <Text style={styles.btnDraftTxt}>{t('Cancel Edit', 'ரத்து')}</Text>
            </Pressable>
          ) : null}
          <Pressable disabled={saving || uploadingVid} onPress={() => void handleSaveRecording(false)} style={styles.btnDraft}>
            <Text style={styles.btnDraftTxt}>{t('Save Draft', 'வரைவாக சேமி')}</Text>
          </Pressable>
          <Pressable disabled={saving || uploadingVid} onPress={() => void handleSaveRecording(true)} style={styles.btnSave}>
            <Text style={styles.btnSaveTxt}>
              {saving ? '...' : `📤 ${t('Submit for Admin Review', 'நிர்வாகி ஒப்புதலுக்கு அனுப்பு')}`}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* TEACHER RECORDINGS LIST */}
      <View style={styles.card}>
        <Text style={styles.sectionHeading}>
          🎞️ {t(`My Recorded Classes (${recordings.length})`, `என் பதிவு வகுப்புகள் (${recordings.length})`)}
        </Text>
        {loading ? (
          <ActivityIndicator color="#16A34A" />
        ) : recordings.length === 0 ? (
          <Text style={styles.emptyTxt}>{t('No recorded classes uploaded yet.', 'இன்னும் பதிவு வகுப்புகள் பதிவேற்றப்படவில்லை.')}</Text>
        ) : (
          recordings.map((r) => {
            const stColor =
              r.status === 'published'
                ? '#15803D'
                : r.status === 'pending_review'
                  ? '#D97706'
                  : r.status === 'rejected'
                    ? '#DC2626'
                    : '#475569';
            return (
              <View key={r.id} style={styles.recItem}>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={styles.recTitle}>{r.title}</Text>
                    <View style={[styles.badge, { backgroundColor: stColor }]}>
                      <Text style={styles.badgeTxt}>{r.status.replace('_', ' ').toUpperCase()}</Text>
                    </View>
                  </View>
                  <Text style={styles.recMeta}>
                    {r.class_label} • {r.subject} • {r.duration_minutes} mins • {r.required_xp === 0 ? 'Free' : `${r.required_xp} XP`}
                  </Text>
                  {r.status === 'rejected' && r.rejection_reason ? (
                    <Text style={styles.rejTxt}>❌ {t('Admin Note:', 'நிர்வாகி குறிப்பு:')} {r.rejection_reason}</Text>
                  ) : null}
                </View>
                <View style={styles.itemBtns}>
                  {r.status !== 'published' ? (
                    <Pressable onPress={() => loadForEdit(r)} style={styles.miniEdit}>
                      <Text style={{ fontWeight: '800', fontSize: 12 }}>✏️ {t('Edit', 'திருத்து')}</Text>
                    </Pressable>
                  ) : null}
                  {r.status === 'draft' || r.status === 'rejected' ? (
                    <Pressable onPress={() => void handleQuickSubmit(r.id)} style={styles.miniSubmit}>
                      <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 12 }}>📤 {t('Submit', 'அனுப்பு')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  infoNote: { backgroundColor: '#EFF6FF', borderRadius: 14, padding: 11, borderWidth: 1, borderColor: '#BFDBFE' },
  infoNoteTxt: { fontSize: 12, fontWeight: '700', color: '#1E3A8A', lineHeight: 17 },
  okBox: { backgroundColor: '#DCFCE7', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#86EFAC' },
  okTxt: { color: '#166534', fontSize: 12.5, fontWeight: '800' },
  errBox: { backgroundColor: '#FEE2E2', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#FCA5A5' },
  errTxt: { color: '#991B1B', fontSize: 12.5, fontWeight: '800' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1.5, borderColor: '#BBF7D0', padding: 16, gap: 10 },
  sectionHeading: { fontSize: 16, fontWeight: '900', color: '#064E3B' },
  lbl: { fontSize: 12, fontWeight: '800', color: '#334155', marginTop: 2 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13.5,
    color: '#0F172A',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 11, paddingVertical: 5, borderWidth: 1, borderColor: '#CBD5E1' },
  chipActive: { backgroundColor: '#15803D', borderColor: '#14532D' },
  chipTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  chipTxtActive: { color: '#FFFFFF' },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  uploadBoxRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  uploadBox: { flex: 1, minWidth: 220, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#CBD5E1', gap: 6 },
  uploadingTxt: { fontSize: 12, fontWeight: '800', color: '#0284C7' },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 6 },
  btnDraft: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: '#CBD5E1' },
  btnDraftTxt: { color: '#334155', fontSize: 13, fontWeight: '800' },
  btnSave: { backgroundColor: '#16A34A', borderRadius: radii.pill, paddingHorizontal: 18, paddingVertical: 9 },
  btnSaveTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  emptyTxt: { color: '#64748B', fontSize: 13, fontWeight: '600', textAlign: 'center', paddingVertical: 12 },
  recItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
    backgroundColor: '#F8FAFC',
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  recMeta: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  rejTxt: { fontSize: 12, fontWeight: '800', color: '#DC2626' },
  badge: { borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 2 },
  badgeTxt: { fontSize: 10, fontWeight: '900', color: '#FFFFFF' },
  itemBtns: { flexDirection: 'row', gap: 6 },
  miniEdit: { backgroundColor: '#FEF3C7', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 6 },
  miniSubmit: { backgroundColor: '#16A34A', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 6 },
});
