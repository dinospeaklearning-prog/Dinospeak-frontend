import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { extractYoutubeIdClient, YouTubeEmbedPlayer } from './YouTubeEmbedPlayer';

export interface DinoAdminFunZonePanelProps {
  apiUrl: string;
  authToken: string;
  onUnauthorized: () => void;
}

type FunAdminTab = 'templates' | 'tracing' | 'stories' | 'rhymes' | 'progress';

interface AdminQuizQuestionDraft {
  question: string;
  optA: string;
  optB: string;
  optC: string;
  optD: string;
  correctIndex: number;
  explanation: string;
}

function makeEmptyQuizSet(): AdminQuizQuestionDraft[] {
  return Array.from({ length: 5 }, (_, idx) => ({
    question: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correctIndex: 0,
    explanation: `Review Question ${idx + 1} from the story video.`,
  }));
}

export function DinoAdminFunZonePanel({
  apiUrl,
  authToken,
  onUnauthorized,
}: DinoAdminFunZonePanelProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<FunAdminTab>('stories');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [templates, setTemplates] = useState<any[]>([]);
  const [tracingItems, setTracingItems] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);
  const [rhymes, setRhymes] = useState<any[]>([]);
  const [progressSummary, setProgressSummary] = useState<any[]>([]);

  // Quick Add Template Form
  const [tplTitle, setTplTitle] = useState('');
  const [tplTamil, setTplTamil] = useState('');
  const [tplCategory, setTplCategory] = useState('dinosaurs');
  const [tplMode, setTplMode] = useState<'colouring' | 'lesson'>('colouring');
  const [tplImageUrl, setTplImageUrl] = useState('');

  // Storytelling YouTube Add/Edit Form
  const [stEditId, setStEditId] = useState<number | null>(null);
  const [stTitleEn, setStTitleEn] = useState('');
  const [stTitleTa, setStTitleTa] = useState('');
  const [stLang, setStLang] = useState<'en' | 'ta'>('en');
  const [stCat, setStCat] = useState('moral');
  const [stVideoUrl, setStVideoUrl] = useState('');
  const [stThumbUrl, setStThumbUrl] = useState('');
  const [stDescription, setStDescription] = useState('');
  const [stDurationSec, setStDurationSec] = useState('180');
  const [stClassMin, setStClassMin] = useState('1');
  const [stClassMax, setStClassMax] = useState('12');
  const [stMoralEn, setStMoralEn] = useState('');
  const [stMoralTa, setStMoralTa] = useState('');
  const [stPublished, setStPublished] = useState(true);
  const [stShowPreview, setStShowPreview] = useState(false);
  const [stQuiz, setStQuiz] = useState<AdminQuizQuestionDraft[]>(makeEmptyQuizSet());
  const [stFilterLang, setStFilterLang] = useState<'all' | 'en' | 'ta'>('all');

  // Rhymes YouTube Add/Edit Form
  const [rhEditId, setRhEditId] = useState<number | null>(null);
  const [rhTitle, setRhTitle] = useState('');
  const [rhTamil, setRhTamil] = useState('');
  const [rhCat, setRhCat] = useState('alphabet');
  const [rhLang, setRhLang] = useState<'en' | 'ta'>('en');
  const [rhVideoUrl, setRhVideoUrl] = useState('');
  const [rhThumbUrl, setRhThumbUrl] = useState('');
  const [rhDescription, setRhDescription] = useState('');
  const [rhDurationSec, setRhDurationSec] = useState('150');
  const [rhClassMin, setRhClassMin] = useState('1');
  const [rhClassMax, setRhClassMax] = useState('12');
  const [rhPublished, setRhPublished] = useState(true);
  const [rhLyrics, setRhLyrics] = useState('');
  const [rhShowPreview, setRhShowPreview] = useState(false);
  const [rhFilterLang, setRhFilterLang] = useState<'all' | 'en' | 'ta'>('all');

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
              : tab === 'progress'
                ? 'progress-summary'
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
        else if (tab === 'progress') setProgressSummary(Array.isArray(data) ? data : data.students || []);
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

  const probeYoutubeForAdmin = async (
    url: string,
    onMeta: (meta: { canonical_url: string; thumbnail_url: string; title: string }) => void
  ) => {
    setErrMsg(null);
    const res = await fetch(
      `${apiUrl}/admin/fun-zone/youtube-preview?url=${encodeURIComponent(url.trim())}`,
      { headers: { Authorization: `Bearer ${authToken}` } }
    );
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setErrMsg(body?.detail || 'Invalid YouTube link.');
      return;
    }
    onMeta({
      canonical_url: body.canonical_url,
      thumbnail_url: body.thumbnail_url,
      title: body.title || '',
    });
    setStatusMsg(
      body.oembed_verified
        ? `Verified YouTube Video: ${body.title || body.video_id}`
        : `Parsed YouTube ID: ${body.video_id} (check embedded player below)`
    );
  };

  const resetRhymeForm = () => {
    setRhEditId(null);
    setRhTitle('');
    setRhTamil('');
    setRhCat('alphabet');
    setRhLang('en');
    setRhVideoUrl('');
    setRhThumbUrl('');
    setRhDescription('');
    setRhDurationSec('150');
    setRhClassMin('1');
    setRhClassMax('12');
    setRhPublished(true);
    setRhLyrics('');
    setRhShowPreview(false);
  };

  const handleSaveRhyme = async () => {
    setErrMsg(null);
    setStatusMsg(null);
    if (!rhTitle.trim()) {
      setErrMsg('Please enter the Rhyme Title.');
      return;
    }
    const ytId = extractYoutubeIdClient(rhVideoUrl);
    if (!ytId) {
      setErrMsg('Please enter a valid YouTube URL (youtube.com/watch?v=..., youtu.be/..., /shorts/...).');
      return;
    }
    const lines = rhLyrics
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text, idx) => ({
        line_index: idx,
        text,
        start_sec: idx * 4.0,
        end_sec: (idx + 1) * 4.0,
      }));
    const durNum = Math.max(10, Number(rhDurationSec) || 150);
    const clsMin = Math.max(1, Math.min(12, Number(rhClassMin) || 1));
    const clsMax = Math.max(clsMin, Math.min(12, Number(rhClassMax) || 12));

    setSaving(true);
    try {
      const payload = {
        category: rhCat,
        language: rhLang,
        title: rhTitle.trim(),
        tamil_title: rhTamil.trim() || rhTitle.trim(),
        description: rhDescription.trim(),
        illustration_image_url: rhThumbUrl.trim() || `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        video_url: rhVideoUrl.trim(),
        has_vocal_track: true,
        duration_seconds: durNum,
        lyrics_timed_json: lines,
        class_min: clsMin,
        class_max: clsMax,
        is_published: rhPublished,
      };
      const url = rhEditId
        ? `${apiUrl}/admin/fun-zone/rhymes/${rhEditId}`
        : `${apiUrl}/admin/fun-zone/rhymes`;
      const res = await fetch(url, {
        method: rhEditId ? 'PATCH' : 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrMsg(body?.detail || 'Failed to save Rhyme.');
        return;
      }
      setStatusMsg(rhEditId ? 'Rhyme updated cleanly!' : 'New YouTube Rhyme added!');
      resetRhymeForm();
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const resetStoryForm = () => {
    setStEditId(null);
    setStTitleEn('');
    setStTitleTa('');
    setStLang('en');
    setStCat('moral');
    setStVideoUrl('');
    setStThumbUrl('');
    setStDescription('');
    setStDurationSec('180');
    setStClassMin('1');
    setStClassMax('12');
    setStMoralEn('');
    setStMoralTa('');
    setStPublished(true);
    setStShowPreview(false);
    setStQuiz(makeEmptyQuizSet());
  };

  const loadStoryIntoForm = async (storyId: number) => {
    setErrMsg(null);
    const res = await fetch(`${apiUrl}/admin/fun-zone/stories/${storyId}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    const s = data.story;
    setStEditId(s.id);
    setStTitleEn(s.title_en || '');
    setStTitleTa(s.title_ta || '');
    setStLang(s.language_mode === 'ta' ? 'ta' : 'en');
    setStCat(s.category || 'moral');
    setStVideoUrl(s.video_url || '');
    setStThumbUrl(s.cover_image_url || s.thumbnail_url || '');
    setStDescription(s.description || '');
    setStDurationSec(String(s.duration_seconds || 180));
    setStClassMin(String(s.class_min || 1));
    setStClassMax(String(s.class_max || 12));
    setStMoralEn(s.moral_en || '');
    setStMoralTa(s.moral_ta || '');
    setStPublished(Boolean(s.is_published));
    setStShowPreview(true);

    const qs = (data.quiz_questions || []) as any[];
    const draft = makeEmptyQuizSet();
    qs.slice(0, 5).forEach((q, i) => {
      const opts = s.language_mode === 'ta' && q.options_ta_json?.length ? q.options_ta_json : q.options_en_json || [];
      draft[i] = {
        question: (s.language_mode === 'ta' ? q.question_ta || q.question_en : q.question_en) || '',
        optA: opts[0] || '',
        optB: opts[1] || '',
        optC: opts[2] || '',
        optD: opts[3] || '',
        correctIndex: Number(q.correct_index || 0),
        explanation:
          (s.language_mode === 'ta' ? q.explanation_ta || q.explanation_en : q.explanation_en) || '',
      };
    });
    setStQuiz(draft);
    setStatusMsg(`Loaded "${s.title_en}" for editing & quiz review.`);
  };

  const handleSaveStory = async () => {
    setErrMsg(null);
    setStatusMsg(null);
    const titlePrimary = stTitleEn.trim() || stTitleTa.trim();
    if (!titlePrimary) {
      setErrMsg('Please enter the Story Title.');
      return;
    }
    const ytId = extractYoutubeIdClient(stVideoUrl);
    if (!ytId) {
      setErrMsg('Please enter a valid YouTube URL.');
      return;
    }
    const builtQuiz = stQuiz
      .filter((q) => q.question.trim() && q.optA.trim() && q.optB.trim())
      .map((q, idx) => {
        const opts = [
          q.optA.trim(),
          q.optB.trim(),
          q.optC.trim() || 'Option C',
          q.optD.trim() || 'Option D',
        ];
        return {
          question_order: idx + 1,
          question_en: q.question.trim(),
          question_ta: q.question.trim(),
          options_en_json: opts,
          options_ta_json: opts,
          correct_index: Math.max(0, Math.min(3, q.correctIndex)),
          explanation_en: q.explanation.trim(),
          explanation_ta: q.explanation.trim(),
        };
      });

    if (builtQuiz.length < 5) {
      setErrMsg(`Story Quiz requires 5 complete questions (each with at least Question & Options A/B). Currently filled: ${builtQuiz.length}/5.`);
      return;
    }

    const durNum = Math.max(10, Number(stDurationSec) || 180);
    const clsMin = Math.max(1, Math.min(12, Number(stClassMin) || 1));
    const clsMax = Math.max(clsMin, Math.min(12, Number(stClassMax) || 12));

    setSaving(true);
    try {
      const payload = {
        category: stCat,
        language_mode: stLang,
        title_en: stTitleEn.trim() || stTitleTa.trim(),
        title_ta: stTitleTa.trim() || stTitleEn.trim(),
        description: stDescription.trim(),
        cover_image_url: stThumbUrl.trim() || `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        video_url: stVideoUrl.trim(),
        duration_seconds: durNum,
        moral_en: stMoralEn.trim() || stMoralTa.trim(),
        moral_ta: stMoralTa.trim() || stMoralEn.trim(),
        class_min: clsMin,
        class_max: clsMax,
        is_published: stPublished,
        pages: [],
        quiz_questions: builtQuiz,
      };
      const url = stEditId
        ? `${apiUrl}/admin/fun-zone/stories/${stEditId}`
        : `${apiUrl}/admin/fun-zone/stories`;
      const res = await fetch(url, {
        method: stEditId ? 'PATCH' : 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrMsg(body?.detail || 'Failed to save Story.');
        return;
      }
      setStatusMsg(stEditId ? 'Story & 5 Quiz questions updated cleanly!' : 'New YouTube Story & 5 Quiz questions added!');
      resetStoryForm();
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const stYtPreviewId = extractYoutubeIdClient(stVideoUrl);
  const rhYtPreviewId = extractYoutubeIdClient(rhVideoUrl);

  const filteredStories = stories.filter((s) =>
    stFilterLang === 'all' ? true : s.language_mode === stFilterLang
  );
  const filteredRhymes = rhymes.filter((r) =>
    rhFilterLang === 'all' ? true : r.language === rhFilterLang
  );

  return (
    <View style={styles.root}>
      <View style={styles.headCard}>
        <Text style={styles.headTitle}>🦖 {t('Dino Fun Zone Management', 'டைனோ மகிழ் உலக மேலாண்மை')}</Text>
        <Text style={styles.headSub}>
          {t(
            'Manage YouTube Animated Stories + 5-Question Quizzes, YouTube Nursery Rhymes, Drawing templates & Tracing exercises.',
            'YouTube கதைகள் + 5 கேள்வி வினாக்கள், YouTube பாடல்கள், வரைதல் மற்றும் எழுத்துப் பயிற்சிகளை நிர்வகிக்கவும்.'
          )}
        </Text>
      </View>

      <View style={styles.tabsRow}>
        {(
          [
            { id: 'stories', lbl: t('📖 Storytelling (YouTube)', '📖 கதைகள் (YouTube)') },
            { id: 'rhymes', lbl: t('🎵 Rhymes (YouTube)', '🎵 பாடல்கள் (YouTube)') },
            { id: 'templates', lbl: t('🎨 Drawing Templates', '🎨 வரைதல் மாதிரிகள்') },
            { id: 'tracing', lbl: t('✏️ Trace with Dino', '✏️ எழுத்துப் பயிற்சி') },
            { id: 'progress', lbl: t('📊 Student Progress', '📊 மாணவர் முன்னேற்றம்') },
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

      {/* ── STORYTELLING MANAGEMENT ───────────────────────────────────────── */}
      {tab === 'stories' ? (
        <View style={styles.sectionStack}>
          <View style={styles.formCard}>
            <View style={styles.formHeaderRow}>
              <Text style={styles.formTitle}>
                {stEditId ? `✏️ Edit Story #${stEditId}` : '➕ Add YouTube Animated Story'}
              </Text>
              {stEditId ? (
                <Pressable accessibilityRole="button" onPress={resetStoryForm} style={styles.cancelEditBtn}>
                  <Text style={styles.cancelEditTxt}>Cancel Edit</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.formRow}>
              <TextInput
                value={stVideoUrl}
                onChangeText={setStVideoUrl}
                placeholder="Paste YouTube URL (https://www.youtube.com/watch?v=... or youtu.be/...)"
                style={[styles.input, { minWidth: 260 }]}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  void probeYoutubeForAdmin(stVideoUrl, (meta) => {
                    setStVideoUrl(meta.canonical_url);
                    if (!stThumbUrl) setStThumbUrl(meta.thumbnail_url);
                    if (!stTitleEn && meta.title) setStTitleEn(meta.title);
                    setStShowPreview(true);
                  })
                }
                style={styles.verifyBtn}
              >
                <Text style={styles.verifyBtnTxt}>🔍 Verify & Preview</Text>
              </Pressable>
            </View>

            {stYtPreviewId && stShowPreview ? (
              <View style={styles.previewWrap}>
                <YouTubeEmbedPlayer
                  key={`admin-st-${stYtPreviewId}`}
                  videoId={stYtPreviewId}
                  title={stTitleEn || 'Story Preview'}
                  thumbnailUrl={stThumbUrl || `https://i.ytimg.com/vi/${stYtPreviewId}/hqdefault.jpg`}
                />
              </View>
            ) : null}

            <View style={styles.formRow}>
              <TextInput
                value={stTitleEn}
                onChangeText={setStTitleEn}
                placeholder="Story Title (EN)"
                style={styles.input}
              />
              <TextInput
                value={stTitleTa}
                onChangeText={setStTitleTa}
                placeholder="Tamil Title (TA / Optional if EN)"
                style={styles.input}
              />
            </View>

            <View style={styles.formRow}>
              <Text style={styles.fieldLbl}>Language:</Text>
              {(['en', 'ta'] as const).map((lg) => (
                <Pressable
                  key={lg}
                  accessibilityRole="button"
                  onPress={() => setStLang(lg)}
                  style={[styles.pillChoice, stLang === lg && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{lg === 'en' ? 'English' : 'தமிழ்'}</Text>
                </Pressable>
              ))}
              <Text style={styles.fieldLbl}>Category:</Text>
              {['moral', 'animal', 'bedtime', 'educational', 'folk', 'short'].map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  onPress={() => setStCat(c)}
                  style={[styles.pillChoice, stCat === c && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{c}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.formRow}>
              <TextInput
                value={stDurationSec}
                onChangeText={setStDurationSec}
                placeholder="Duration (sec)"
                style={[styles.input, { maxWidth: 130 }]}
              />
              <TextInput
                value={stClassMin}
                onChangeText={setStClassMin}
                placeholder="Class Min (1)"
                style={[styles.input, { maxWidth: 110 }]}
              />
              <TextInput
                value={stClassMax}
                onChangeText={setStClassMax}
                placeholder="Class Max (12)"
                style={[styles.input, { maxWidth: 110 }]}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => setStPublished((v) => !v)}
                style={[styles.pillChoice, stPublished && styles.pillChoiceActive]}
              >
                <Text style={styles.pillChoiceTxt}>
                  Status: {stPublished ? 'Published ✅' : 'Draft 📝'}
                </Text>
              </Pressable>
            </View>

            <TextInput
              value={stDescription}
              onChangeText={setStDescription}
              placeholder="Short description..."
              style={styles.input}
            />

            <View style={styles.formRow}>
              <TextInput
                value={stMoralEn}
                onChangeText={setStMoralEn}
                placeholder="Story Moral (EN)"
                style={styles.input}
              />
              <TextInput
                value={stMoralTa}
                onChangeText={setStMoralTa}
                placeholder="Story Moral (TA)"
                style={styles.input}
              />
            </View>

            <View style={styles.quizBox}>
              <Text style={styles.quizBoxTitle}>📝 5 Story Comprehension Questions (4 Options Each)</Text>
              {stQuiz.map((q, idx) => (
                <View key={idx} style={styles.quizQCard}>
                  <Text style={styles.quizQLabel}>Question {idx + 1}</Text>
                  <TextInput
                    value={q.question}
                    onChangeText={(val) =>
                      setStQuiz((prev) => prev.map((it, i) => (i === idx ? { ...it, question: val } : it)))
                    }
                    placeholder={`Question ${idx + 1} prompt...`}
                    style={styles.input}
                  />
                  <View style={styles.formRow}>
                    <TextInput
                      value={q.optA}
                      onChangeText={(val) =>
                        setStQuiz((prev) => prev.map((it, i) => (i === idx ? { ...it, optA: val } : it)))
                      }
                      placeholder="Option A"
                      style={styles.input}
                    />
                    <TextInput
                      value={q.optB}
                      onChangeText={(val) =>
                        setStQuiz((prev) => prev.map((it, i) => (i === idx ? { ...it, optB: val } : it)))
                      }
                      placeholder="Option B"
                      style={styles.input}
                    />
                    <TextInput
                      value={q.optC}
                      onChangeText={(val) =>
                        setStQuiz((prev) => prev.map((it, i) => (i === idx ? { ...it, optC: val } : it)))
                      }
                      placeholder="Option C"
                      style={styles.input}
                    />
                    <TextInput
                      value={q.optD}
                      onChangeText={(val) =>
                        setStQuiz((prev) => prev.map((it, i) => (i === idx ? { ...it, optD: val } : it)))
                      }
                      placeholder="Option D"
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.formRow}>
                    <Text style={styles.fieldLbl}>Correct Option:</Text>
                    {['A', 'B', 'C', 'D'].map((ltr, optIdx) => (
                      <Pressable
                        key={ltr}
                        accessibilityRole="button"
                        onPress={() =>
                          setStQuiz((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, correctIndex: optIdx } : it))
                          )
                        }
                        style={[styles.pillChoice, q.correctIndex === optIdx && styles.pillChoiceActive]}
                      >
                        <Text style={styles.pillChoiceTxt}>{ltr}</Text>
                      </Pressable>
                    ))}
                    <TextInput
                      value={q.explanation}
                      onChangeText={(val) =>
                        setStQuiz((prev) => prev.map((it, i) => (i === idx ? { ...it, explanation: val } : it)))
                      }
                      placeholder="Answer explanation..."
                      style={[styles.input, { minWidth: 200 }]}
                    />
                  </View>
                </View>
              ))}
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void handleSaveStory()}
              style={styles.addBtn}
            >
              <Text style={styles.addBtnTxt}>
                {saving ? 'Saving...' : stEditId ? '💾 Update Story & Quiz' : '+ Save & Publish Story'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.formRow}>
            <Text style={styles.countSummary}>Stories Library ({filteredStories.length}):</Text>
            {(['all', 'en', 'ta'] as const).map((fl) => (
              <Pressable
                key={fl}
                accessibilityRole="button"
                onPress={() => setStFilterLang(fl)}
                style={[styles.pillChoice, stFilterLang === fl && styles.pillChoiceActive]}
              >
                <Text style={styles.pillChoiceTxt}>
                  {fl === 'all' ? 'All' : fl === 'en' ? 'English' : 'தமிழ்'}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 8 }}>
            {filteredStories.map((st) => (
              <View key={st.id} style={styles.itemRow}>
                {st.thumbnail_url ? (
                  <Image source={{ uri: st.thumbnail_url }} style={styles.thumbMini} resizeMode="cover" />
                ) : null}
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle}>
                    [{(st.language_mode || 'en').toUpperCase()}] {st.title_en}
                  </Text>
                  <Text style={styles.itemSub}>
                    {st.category} • Class {st.class_min}–{st.class_max} • {st.duration_seconds || 0}s •{' '}
                    {st.youtube_video_id ? `YouTube: ${st.youtube_video_id}` : 'Legacy/Draft'} •{' '}
                    {st.is_published ? 'Published' : 'Draft'}
                  </Text>
                </View>
                <View style={styles.rowBtns}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void loadStoryIntoForm(st.id)}
                    style={styles.editBtn}
                  >
                    <Text style={styles.editBtnTxt}>Edit / Replace</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void handleTogglePublish('stories', st.id, !st.is_published)}
                    style={[styles.pubBtn, !st.is_published && styles.pubBtnDraft]}
                  >
                    <Text style={[styles.pubBtnTxt, !st.is_published && { color: '#FFFFFF' }]}>
                      {st.is_published ? 'Unpublish' : 'Publish'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* ── RHYMES MANAGEMENT ─────────────────────────────────────────────── */}
      {tab === 'rhymes' ? (
        <View style={styles.sectionStack}>
          <View style={styles.formCard}>
            <View style={styles.formHeaderRow}>
              <Text style={styles.formTitle}>
                {rhEditId ? `✏️ Edit Rhyme #${rhEditId}` : '➕ Add YouTube Nursery Rhyme'}
              </Text>
              {rhEditId ? (
                <Pressable accessibilityRole="button" onPress={resetRhymeForm} style={styles.cancelEditBtn}>
                  <Text style={styles.cancelEditTxt}>Cancel Edit</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.formRow}>
              <TextInput
                value={rhVideoUrl}
                onChangeText={setRhVideoUrl}
                placeholder="Paste YouTube URL (youtube.com/watch?v=... or youtu.be/...)"
                style={[styles.input, { minWidth: 260 }]}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  void probeYoutubeForAdmin(rhVideoUrl, (meta) => {
                    setRhVideoUrl(meta.canonical_url);
                    if (!rhThumbUrl) setRhThumbUrl(meta.thumbnail_url);
                    if (!rhTitle && meta.title) setRhTitle(meta.title);
                    setRhShowPreview(true);
                  })
                }
                style={styles.verifyBtn}
              >
                <Text style={styles.verifyBtnTxt}>🔍 Verify & Preview</Text>
              </Pressable>
            </View>

            {rhYtPreviewId && rhShowPreview ? (
              <View style={styles.previewWrap}>
                <YouTubeEmbedPlayer
                  key={`admin-rh-${rhYtPreviewId}`}
                  videoId={rhYtPreviewId}
                  title={rhTitle || 'Rhyme Preview'}
                  thumbnailUrl={rhThumbUrl || `https://i.ytimg.com/vi/${rhYtPreviewId}/hqdefault.jpg`}
                />
              </View>
            ) : null}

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

            <View style={styles.formRow}>
              <Text style={styles.fieldLbl}>Language:</Text>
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
              <Text style={styles.fieldLbl}>Category:</Text>
              {['alphabet', 'numbers', 'animals', 'action', 'educational', 'tamil'].map((cat) => (
                <Pressable
                  key={cat}
                  accessibilityRole="button"
                  onPress={() => setRhCat(cat)}
                  style={[styles.pillChoice, rhCat === cat && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{cat}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.formRow}>
              <TextInput
                value={rhDurationSec}
                onChangeText={setRhDurationSec}
                placeholder="Duration (sec)"
                style={[styles.input, { maxWidth: 130 }]}
              />
              <TextInput
                value={rhClassMin}
                onChangeText={setRhClassMin}
                placeholder="Class Min (1)"
                style={[styles.input, { maxWidth: 110 }]}
              />
              <TextInput
                value={rhClassMax}
                onChangeText={setRhClassMax}
                placeholder="Class Max (12)"
                style={[styles.input, { maxWidth: 110 }]}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => setRhPublished((v) => !v)}
                style={[styles.pillChoice, rhPublished && styles.pillChoiceActive]}
              >
                <Text style={styles.pillChoiceTxt}>
                  Status: {rhPublished ? 'Published ✅' : 'Draft 📝'}
                </Text>
              </Pressable>
            </View>

            <TextInput
              value={rhDescription}
              onChangeText={setRhDescription}
              placeholder="Short description..."
              style={styles.input}
            />

            <TextInput
              value={rhLyrics}
              onChangeText={setRhLyrics}
              multiline
              numberOfLines={2}
              placeholder="Optional captions / lyrics (one line per phrase)..."
              style={[styles.input, { minHeight: 54 }]}
            />

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void handleSaveRhyme()}
              style={styles.addBtn}
            >
              <Text style={styles.addBtnTxt}>
                {saving ? 'Saving...' : rhEditId ? '💾 Update Rhyme' : '+ Save & Publish Rhyme'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.formRow}>
            <Text style={styles.countSummary}>Rhymes Library ({filteredRhymes.length}):</Text>
            {(['all', 'en', 'ta'] as const).map((fl) => (
              <Pressable
                key={fl}
                accessibilityRole="button"
                onPress={() => setRhFilterLang(fl)}
                style={[styles.pillChoice, rhFilterLang === fl && styles.pillChoiceActive]}
              >
                <Text style={styles.pillChoiceTxt}>
                  {fl === 'all' ? 'All' : fl === 'en' ? 'English' : 'தமிழ்'}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 8 }}>
            {filteredRhymes.map((rh) => (
              <View key={rh.id} style={styles.itemRow}>
                {rh.thumbnail_url ? (
                  <Image source={{ uri: rh.thumbnail_url }} style={styles.thumbMini} resizeMode="cover" />
                ) : null}
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle}>
                    [{(rh.language || 'en').toUpperCase()}] {rh.title}
                  </Text>
                  <Text style={styles.itemSub}>
                    {rh.category} • Class {rh.class_min}–{rh.class_max} • {Math.round(rh.duration_seconds)}s •{' '}
                    {rh.youtube_video_id ? `YouTube: ${rh.youtube_video_id}` : 'Legacy/Draft'} •{' '}
                    {rh.is_published ? 'Published' : 'Draft'}
                  </Text>
                </View>
                <View style={styles.rowBtns}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setRhEditId(rh.id);
                      setRhTitle(rh.title || '');
                      setRhTamil(rh.tamil_title || '');
                      setRhCat(rh.category || 'alphabet');
                      setRhLang(rh.language === 'ta' ? 'ta' : 'en');
                      setRhVideoUrl(rh.video_url || '');
                      setRhThumbUrl(rh.thumbnail_url || rh.illustration_image_url || '');
                      setRhDescription(rh.description || '');
                      setRhDurationSec(String(Math.round(rh.duration_seconds || 150)));
                      setRhClassMin(String(rh.class_min || 1));
                      setRhClassMax(String(rh.class_max || 12));
                      setRhPublished(Boolean(rh.is_published));
                      setRhLyrics(
                        Array.isArray(rh.lyrics_timed_json)
                          ? rh.lyrics_timed_json.map((l: any) => l.text).join('\n')
                          : ''
                      );
                      setRhShowPreview(true);
                      setStatusMsg(`Loaded "${rh.title}" for editing.`);
                    }}
                    style={styles.editBtn}
                  >
                    <Text style={styles.editBtnTxt}>Edit / Replace</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void handleTogglePublish('rhymes', rh.id, !rh.is_published)}
                    style={[styles.pubBtn, !rh.is_published && styles.pubBtnDraft]}
                  >
                    <Text style={[styles.pubBtnTxt, !rh.is_published && { color: '#FFFFFF' }]}>
                      {rh.is_published ? 'Unpublish' : 'Publish'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* ── DRAWING TEMPLATES ─────────────────────────────────────────────── */}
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
                  <Text style={[styles.pubBtnTxt, !it.is_published && { color: '#FFFFFF' }]}>
                    {it.is_published ? 'Unpublish' : 'Publish'}
                  </Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* ── TRACE WITH DINO ───────────────────────────────────────────────── */}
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
                <Text style={[styles.pubBtnTxt, !tr.is_published && { color: '#FFFFFF' }]}>
                  {tr.is_published ? 'Unpublish' : 'Publish'}
                </Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}

      {/* ── STUDENT FUN ZONE PROGRESS SUMMARY ─────────────────────────────── */}
      {tab === 'progress' ? (
        <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ gap: 8 }}>
          <Text style={styles.countSummary}>
            {t('Students with Fun Zone Activity', 'மகிழ் உலக மாணவர் முன்னேற்றம்')}: {progressSummary.length}
          </Text>
          {progressSummary.length === 0 ? (
            <Text style={styles.itemSub}>
              {t('No student Fun Zone completions recorded yet.', 'இன்னும் மாணவர் செயல்பாடுகள் இல்லை.')}
            </Text>
          ) : (
            progressSummary.map((st) => (
              <View key={st.student_id} style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle}>
                    {st.student_name} • Class {st.class_level}
                  </Text>
                  <Text style={styles.itemSub}>
                    🎨 Drawing Rounds: {st.drawing_completed} (Avg {st.drawing_avg_score}/100) ·
                    ✏️ Trace: {st.tracing_completed} · 📖 Stories: {st.stories_completed} ·
                    🎵 Rhymes: {st.rhymes_completed}
                  </Text>
                </View>
                <View style={styles.pubBtn}>
                  <Text style={styles.pubBtnTxt}>
                    📝 Quiz Avg {st.story_quiz_avg}%
                  </Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>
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
  formHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  formTitle: { fontSize: 15.5, fontWeight: '900', color: '#0F172A' },
  cancelEditBtn: { backgroundColor: '#FEE2E2', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  cancelEditTxt: { fontSize: 12, fontWeight: '900', color: '#B91C1C' },
  formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  fieldLbl: { fontSize: 12, fontWeight: '900', color: '#334155' },
  input: {
    flex: 1,
    minWidth: 160,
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
  verifyBtn: { backgroundColor: '#0284C7', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  verifyBtnTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  previewWrap: { maxWidth: 480, width: '100%' },
  pillChoice: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillChoiceActive: { backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#16A34A' },
  pillChoiceTxt: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },
  quizBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 10,
    gap: 8,
  },
  quizBoxTitle: { fontSize: 13.5, fontWeight: '900', color: '#14532D' },
  quizQCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 8,
    gap: 6,
  },
  quizQLabel: { fontSize: 12, fontWeight: '900', color: '#065F46' },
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
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
  },
  thumbMini: { width: 80, height: 48, borderRadius: 8, backgroundColor: '#E2E8F0' },
  itemInfo: { flex: 1, minWidth: 180, gap: 2 },
  itemTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  itemSub: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  rowBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  editBtn: {
    backgroundColor: '#EFF6FF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#93C5FD',
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  editBtnTxt: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },
  pubBtn: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pubBtnDraft: { backgroundColor: '#16A34A' },
  pubBtnTxt: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
});
