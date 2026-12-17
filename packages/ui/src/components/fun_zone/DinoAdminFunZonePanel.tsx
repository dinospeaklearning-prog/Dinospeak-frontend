import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';

export interface DinoAdminFunZonePanelProps {
  apiUrl: string;
  authToken: string;
  onUnauthorized: () => void;
}

type FunAdminTab = 'templates' | 'tracing' | 'stories' | 'rhymes';

export function DinoAdminFunZonePanel({
  apiUrl,
  authToken,
  onUnauthorized,
}: DinoAdminFunZonePanelProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<FunAdminTab>('templates');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [templates, setTemplates] = useState<any[]>([]);
  const [tracingItems, setTracingItems] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);
  const [rhymes, setRhymes] = useState<any[]>([]);

  // Quick Add Template Form
  const [tplTitle, setTplTitle] = useState('');
  const [tplTamil, setTplTamil] = useState('');
  const [tplCategory, setTplCategory] = useState('dinosaurs');
  const [tplMode, setTplMode] = useState<'colouring' | 'lesson'>('colouring');
  const [tplImageUrl, setTplImageUrl] = useState('');

  // Quick Add Rhyme Form
  const [rhTitle, setRhTitle] = useState('');
  const [rhTamil, setRhTamil] = useState('');
  const [rhCat, setRhCat] = useState('alphabet');
  const [rhLang, setRhLang] = useState<'en' | 'ta'>('en');
  const [rhLyrics, setRhLyrics] = useState('Clap your hands and sing today,\nLearn new words in joyful play!');
  const [rhAudioUrl, setRhAudioUrl] = useState('');
  const [rhVideoUrl, setRhVideoUrl] = useState('');

  const loadData = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setErrMsg(null);
    try {
      const endpoint =
        tab === 'templates'
          ? 'templates'
          : tab === 'tracing'
            ? 'tracing'
            : tab === 'stories'
              ? 'stories'
              : 'rhymes';
      const res = await fetch(`${apiUrl}/admin/fun-zone/${endpoint}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (tab === 'templates') setTemplates(data);
        else if (tab === 'tracing') setTracingItems(data);
        else if (tab === 'stories') setStories(data);
        else setRhymes(data);
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authToken, tab, onUnauthorized]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleTogglePublish = async (
    resource: 'templates' | 'tracing' | 'stories' | 'rhymes',
    itemId: number,
    nextVal: boolean
  ) => {
    setStatusMsg(null);
    const res = await fetch(`${apiUrl}/admin/fun-zone/${resource}/${itemId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ is_published: nextVal }),
    });
    if (res.ok) {
      setStatusMsg(
        nextVal
          ? t('Published item cleanly.', 'உள்ளடக்கம் வெளியிடப்பட்டது.')
          : t('Moved item back to Draft.', 'வரைவு நிலைக்கு மாற்றப்பட்டது.')
      );
      await loadData();
    }
  };

  const handleUploadAsset = async (
    file: File,
    mediaType: 'image' | 'audio' | 'video',
    onUrl: (url: string) => void
  ) => {
    setErrMsg(null);
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(`${apiUrl}/admin/fun-zone/upload-media?media_type=${mediaType}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
      body: fd,
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setErrMsg(body?.detail || 'Upload failed.');
      return;
    }
    if (body?.url) {
      onUrl(body.url);
      setStatusMsg(`Uploaded ${mediaType} asset cleanly.`);
    }
  };

  const handleCreateTemplate = async () => {
    if (!tplTitle.trim()) return;
    setErrMsg(null);
    const res = await fetch(`${apiUrl}/admin/fun-zone/templates`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        mode: tplMode,
        category: tplCategory,
        title: tplTitle.trim(),
        tamil_title: tplTamil.trim() || tplTitle.trim(),
        image_url: tplImageUrl || null,
        svg_paths_json: { template_key: 'dino_happy' },
        language: 'both',
        class_min: 1,
        class_max: 12,
        is_published: true,
      }),
    });
    if (res.ok) {
      setTplTitle('');
      setTplTamil('');
      setTplImageUrl('');
      setStatusMsg(t('Template added & published!', 'புதிய வரைதல் மாதிரி சேர்க்கப்பட்டது!'));
      await loadData();
    }
  };

  const handleCreateRhyme = async () => {
    if (!rhTitle.trim()) return;
    const lines = rhLyrics
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text, idx) => ({
        line_index: idx,
        text,
        start_sec: idx * 3.5,
        end_sec: (idx + 1) * 3.5,
      }));
    const dur = Math.max(12, lines.length * 3.5 + 2);
    const res = await fetch(`${apiUrl}/admin/fun-zone/rhymes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        category: rhCat,
        language: rhLang,
        title: rhTitle.trim(),
        tamil_title: rhTamil.trim() || rhTitle.trim(),
        audio_url: rhAudioUrl || '/student/fun-zone/media/melody/rhyme_abc_song.wav',
        video_url: rhVideoUrl || null,
        has_vocal_track: Boolean(rhAudioUrl || rhVideoUrl),
        duration_seconds: dur,
        lyrics_timed_json: lines,
        class_min: 1,
        class_max: 12,
        is_published: true,
      }),
    });
    if (res.ok) {
      setRhTitle('');
      setRhTamil('');
      setRhAudioUrl('');
      setRhVideoUrl('');
      setStatusMsg(t('Rhyme created cleanly!', 'புதிய பாடல் சேர்க்கப்பட்டது!'));
      await loadData();
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.headCard}>
        <Text style={styles.headTitle}>🦖 {t('Dino Fun Zone Management', 'டைனோ மகிழ் உலக மேலாண்மை')}</Text>
        <Text style={styles.headSub}>
          {t(
            'Manage Drawing templates & lessons, Tracing exercises, Bilingual Stories + Quizzes, and Rhymes + Audio.',
            'வரைதல் மாதிரிகள், எழுத்துப் பயிற்சிகள், கதைகள் மற்றும் பாடல்களை நிர்வகிக்கவும்.'
          )}
        </Text>
      </View>

      <View style={styles.tabsRow}>
        {(
          [
            { id: 'templates', lbl: t('🎨 Templates & Lessons', '🎨 வரைதல் மாதிரிகள்') },
            { id: 'tracing', lbl: t('✏️ Trace with Dino', '✏️ எழுத்துப் பயிற்சி') },
            { id: 'stories', lbl: t('📖 Stories & Quizzes', '📖 கதைகள் & வினாடி') },
            { id: 'rhymes', lbl: t('🎵 Rhymes & Audio', '🎵 பாடல்கள் & இசை') },
          ] as const
        ).map((tb) => (
          <Pressable
            key={tb.id}
            accessibilityRole="button"
            onPress={() => setTab(tb.id)}
            style={[styles.tabBtn, tab === tb.id && styles.tabBtnActive]}
          >
            <Text style={[styles.tabTxt, tab === tb.id && styles.tabTxtActive]}>{tb.lbl}</Text>
          </Pressable>
        ))}
      </View>

      {statusMsg ? (
        <View style={styles.okBanner}>
          <Text style={styles.okTxt}>✅ {statusMsg}</Text>
        </View>
      ) : null}
      {errMsg ? (
        <View style={styles.errBanner}>
          <Text style={styles.errTxt}>⚠️ {errMsg}</Text>
        </View>
      ) : null}

      {loading ? <ActivityIndicator size="large" color="#16A34A" /> : null}

      {tab === 'templates' ? (
        <View style={styles.sectionStack}>
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>➕ {t('Add Drawing Template / Lesson', 'புதிய வரைதல் மாதிரி சேர்')}</Text>
            <View style={styles.formRow}>
              <TextInput
                value={tplTitle}
                onChangeText={setTplTitle}
                placeholder="Template Title (EN)"
                style={styles.input}
              />
              <TextInput
                value={tplTamil}
                onChangeText={setTplTamil}
                placeholder="Tamil Title (TA)"
                style={styles.input}
              />
            </View>
            <View style={styles.formRow}>
              {(['colouring', 'lesson'] as const).map((m) => (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  onPress={() => setTplMode(m)}
                  style={[styles.pillChoice, tplMode === m && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{m.toUpperCase()}</Text>
                </Pressable>
              ))}
              {['dinosaurs', 'animals', 'fruits', 'nature'].map((cat) => (
                <Pressable
                  key={cat}
                  accessibilityRole="button"
                  onPress={() => setTplCategory(cat)}
                  style={[styles.pillChoice, tplCategory === cat && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{cat}</Text>
                </Pressable>
              ))}
              {Platform.OS === 'web' ? (
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e: any) => {
                    const f = e.target?.files?.[0];
                    if (f) void handleUploadAsset(f, 'image', setTplImageUrl);
                  }}
                />
              ) : null}
            </View>
            <Pressable accessibilityRole="button" onPress={() => void handleCreateTemplate()} style={styles.addBtn}>
              <Text style={styles.addBtnTxt}>+ {t('Add & Publish Template', 'வெளியிடு')}</Text>
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 6 }}>
            {templates.map((it) => (
              <View key={it.id} style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle}>
                    {it.title} ({it.mode} • {it.category})
                  </Text>
                  <Text style={styles.itemSub}>
                    Class {it.class_min}–{it.class_max} • {it.is_published ? 'Published' : 'Draft'}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleTogglePublish('templates', it.id, !it.is_published)}
                  style={[styles.pubBtn, !it.is_published && styles.pubBtnDraft]}
                >
                  <Text style={styles.pubBtnTxt}>{it.is_published ? 'Unpublish' : 'Publish'}</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {tab === 'tracing' ? (
        <ScrollView style={{ maxHeight: 500 }} contentContainerStyle={{ gap: 6 }}>
          <Text style={styles.countSummary}>
            Total Tracing Exercises: {tracingItems.length}
          </Text>
          {tracingItems.slice(0, 60).map((tr) => (
            <View key={tr.id} style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemTitle}>
                  [{tr.category}] {tr.label} — {tr.word_hint}
                </Text>
                <Text style={styles.itemSub}>
                  Difficulty {tr.difficulty} • Class {tr.class_min}–{tr.class_max} • {tr.is_published ? 'Published' : 'Draft'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleTogglePublish('tracing', tr.id, !tr.is_published)}
                style={[styles.pubBtn, !tr.is_published && styles.pubBtnDraft]}
              >
                <Text style={styles.pubBtnTxt}>{tr.is_published ? 'Unpublish' : 'Publish'}</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}

      {tab === 'stories' ? (
        <ScrollView style={{ maxHeight: 500 }} contentContainerStyle={{ gap: 8 }}>
          <Text style={styles.countSummary}>Total Stories: {stories.length}</Text>
          {stories.map((st) => (
            <View key={st.id} style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemTitle}>
                  {st.title_en} / {st.title_ta}
                </Text>
                <Text style={styles.itemSub}>
                  Category: {st.category} • {st.page_count} pages • Class {st.class_min}–{st.class_max} •{' '}
                  {st.video_url ? '🎬 Cartoon Video Attached' : '📖 Storyboard Scenes'}
                </Text>
                {Platform.OS === 'web' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#0369A1' }}>Upload Cartoon Video (MP4/WebM):</Text>
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      onChange={(e: any) => {
                        const f = e.target?.files?.[0];
                        if (!f) return;
                        void handleUploadAsset(f, 'video', async (u) => {
                          await fetch(`${apiUrl}/admin/fun-zone/stories/${st.id}`, {
                            method: 'PATCH',
                            headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify({ video_url: u }),
                          });
                          void loadData();
                        });
                      }}
                    />
                  </View>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleTogglePublish('stories', st.id, !st.is_published)}
                style={[styles.pubBtn, !st.is_published && styles.pubBtnDraft]}
              >
                <Text style={styles.pubBtnTxt}>{st.is_published ? 'Unpublish' : 'Publish'}</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}

      {tab === 'rhymes' ? (
        <View style={styles.sectionStack}>
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>➕ {t('Add Rhyme & Upload Licensed Audio', 'புதிய பாடல் & இசை சேர்')}</Text>
            <View style={styles.formRow}>
              <TextInput
                value={rhTitle}
                onChangeText={setRhTitle}
                placeholder="Rhyme Title"
                style={styles.input}
              />
              <TextInput
                value={rhTamil}
                onChangeText={setRhTamil}
                placeholder="Tamil Title (Optional)"
                style={styles.input}
              />
            </View>
            <TextInput
              value={rhLyrics}
              onChangeText={setRhLyrics}
              multiline
              numberOfLines={3}
              placeholder="One line per lyric phrase..."
              style={[styles.input, { minHeight: 68 }]}
            />
            <View style={styles.formRow}>
              {(['en', 'ta'] as const).map((lg) => (
                <Pressable
                  key={lg}
                  accessibilityRole="button"
                  onPress={() => setRhLang(lg)}
                  style={[styles.pillChoice, rhLang === lg && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{lg === 'en' ? 'English' : 'தமிழ்'}</Text>
                </Pressable>
              ))}
              {['alphabet', 'numbers', 'colours', 'animals', 'nature', 'habits'].map((cat) => (
                <Pressable
                  key={cat}
                  accessibilityRole="button"
                  onPress={() => setRhCat(cat)}
                  style={[styles.pillChoice, rhCat === cat && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{cat}</Text>
                </Pressable>
              ))}
              {Platform.OS === 'web' ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <View style={{ gap: 2 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#065F46' }}>Vocal Audio (MP3/WAV):</Text>
                    <input
                      type="file"
                      accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4"
                      onChange={(e: any) => {
                        const f = e.target?.files?.[0];
                        if (f) void handleUploadAsset(f, 'audio', setRhAudioUrl);
                      }}
                    />
                  </View>
                  <View style={{ gap: 2 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#0369A1' }}>Cartoon Video (MP4/WebM):</Text>
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      onChange={(e: any) => {
                        const f = e.target?.files?.[0];
                        if (f) void handleUploadAsset(f, 'video', setRhVideoUrl);
                      }}
                    />
                  </View>
                </View>
              ) : null}
            </View>
            <Pressable accessibilityRole="button" onPress={() => void handleCreateRhyme()} style={styles.addBtn}>
              <Text style={styles.addBtnTxt}>+ {t('Add & Publish Rhyme', 'பாடல் சேர்')}</Text>
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: 6 }}>
            {rhymes.map((rh) => (
              <View key={rh.id} style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle}>
                    [{rh.language.toUpperCase()}] {rh.title} ({rh.category})
                  </Text>
                  <Text style={styles.itemSub}>
                    {rh.has_vocal_track ? '🎤 Vocal Audio Attached' : '🎹 Instrumental Melody'} • {Math.round(rh.duration_seconds)}s
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleTogglePublish('rhymes', rh.id, !rh.is_published)}
                  style={[styles.pubBtn, !rh.is_published && styles.pubBtnDraft]}
                >
                  <Text style={styles.pubBtnTxt}>{rh.is_published ? 'Unpublish' : 'Publish'}</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, width: '100%' },
  headCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 16,
    gap: 4,
  },
  headTitle: { fontSize: 20, fontWeight: '900', color: '#065F46' },
  headSub: { fontSize: 13.5, fontWeight: '600', color: '#475569' },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tabBtnActive: { backgroundColor: '#059669', borderColor: '#047857' },
  tabTxt: { fontSize: 13, fontWeight: '800', color: '#1E293B' },
  tabTxtActive: { color: '#FFFFFF' },
  okBanner: { backgroundColor: '#DCFCE7', borderRadius: 12, padding: 10 },
  okTxt: { fontSize: 13, fontWeight: '800', color: '#14532D' },
  errBanner: { backgroundColor: '#FEF2F2', borderRadius: 12, padding: 10 },
  errTxt: { fontSize: 13, fontWeight: '800', color: '#B91C1C' },
  sectionStack: { gap: 12 },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  formTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    minWidth: 180,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pillChoice: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillChoiceActive: { backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#16A34A' },
  pillChoiceTxt: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },
  addBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#059669',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  addBtnTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  countSummary: { fontSize: 13.5, fontWeight: '800', color: '#065F46' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
  },
  itemInfo: { flex: 1, gap: 2 },
  itemTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  itemSub: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  pubBtn: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pubBtnDraft: { backgroundColor: '#16A34A' },
  pubBtnTxt: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
});
