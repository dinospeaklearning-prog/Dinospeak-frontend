import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { cardShadow, colors, radii, spacing } from '../theme/tokens';
import { DinoButton } from './DinoButton';

export interface DinoAdminRoundsPanelProps {
  apiUrl: string;
  authToken: string;
  onSessionExpired: () => void;
}

interface AdminModuleSummary {
  module_key: string;
  title: string;
  tamil_title: string;
  emoji: string;
  mandatory_rounds: number;
  published_rounds: number;
  unpublished_additional_rounds: number;
  completed_rounds: number;
}

interface AdminRoundItem {
  id: number;
  module_key: string;
  class_scope: number;
  round_number: number;
  title: string;
  description: string;
  difficulty: string;
  min_pass_score: number;
  xp_reward: number;
  coins_reward: number;
  is_published: boolean;
  is_mandatory: boolean;
  audio_text: string;
  explanation: string;
  class_variants: Record<string, any>;
  completed_students_count: number;
  total_attempts_count: number;
  average_score_percent: number;
}

const LEARNING_MODULES = [
  { key: 'ai_tutor', label: '🎓 English Tutor' },
  { key: 'speaking', label: '🎤 Speaking' },
  { key: 'pronunciation', label: '🗣️ Pronunciation' },
  { key: 'listening', label: '🎧 Listening' },
  { key: 'grammar', label: '📝 Grammar' },
  { key: 'vocabulary', label: '📚 Vocabulary' },
  { key: 'reading', label: '📖 Reading' },
  { key: 'word_games', label: '🔤 Word Games' },
  { key: 'english_games', label: '🎮 English Games' },
];

export function DinoAdminRoundsPanel({
  apiUrl,
  authToken,
  onSessionExpired,
}: DinoAdminRoundsPanelProps) {
  const { t } = useLanguage();
  const [modulesSummary, setModulesSummary] = useState<AdminModuleSummary[]>([]);
  const [selectedModule, setSelectedModule] = useState<string>('grammar');
  const [selectedClassScope, setSelectedClassScope] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [roundRangeFilter, setRoundRangeFilter] = useState<'all' | '1-20' | '21-50' | '51-100' | '101+'>('all');
  const [rounds, setRounds] = useState<AdminRoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Create / Edit Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRound, setEditingRound] = useState<AdminRoundItem | null>(null);
  const [previewRound, setPreviewRound] = useState<AdminRoundItem | null>(null);
  const [fTitle, setFTitle] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fDiff, setFDiff] = useState('medium');
  const [fXp, setFXp] = useState('50');
  const [fCoins, setFCoins] = useState('20');
  const [fAudioText, setFAudioText] = useState('');
  const [fExplanation, setFExplanation] = useState('');
  const [fQuestion, setFQuestion] = useState('');
  const [fOptA, setFOptA] = useState('');
  const [fOptB, setFOptB] = useState('');
  const [fOptC, setFOptC] = useState('');
  const [fOptD, setFOptD] = useState('');
  const [fCorrectIdx, setFCorrectIdx] = useState('0');

  const headers = useCallback(
    () => ({ Authorization: `Bearer ${authToken}` }),
    [authToken]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        module_key: selectedModule,
        class_scope: String(selectedClassScope),
        status_filter: statusFilter,
      });
      const [mRes, rRes] = await Promise.all([
        fetch(`${apiUrl}/admin/rounds/modules`, { headers: headers() }),
        fetch(`${apiUrl}/admin/rounds?${qs.toString()}`, { headers: headers() }),
      ]);
      if (mRes.status === 401 || rRes.status === 401) {
        onSessionExpired();
        return;
      }
      if (mRes.ok) setModulesSummary(await mRes.json());
      if (rRes.ok) setRounds(await rRes.json());
    } finally {
      setLoading(false);
    }
  }, [apiUrl, selectedModule, selectedClassScope, statusFilter, headers, onSessionExpired]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreateModal() {
    setEditingRound(null);
    setFTitle('');
    setFDesc('');
    setFDiff('challenge');
    setFXp('60');
    setFCoins('25');
    setFAudioText('');
    setFExplanation('');
    setFQuestion('');
    setFOptA('');
    setFOptB('');
    setFOptC('');
    setFOptD('');
    setFCorrectIdx('0');
    setEditorOpen(true);
  }

  function openEditModal(r: AdminRoundItem) {
    setEditingRound(r);
    setFTitle(r.title);
    setFDesc(r.description);
    setFDiff(r.difficulty);
    setFXp(String(r.xp_reward));
    setFCoins(String(r.coins_reward));
    setFAudioText(r.audio_text || '');
    setFExplanation(r.explanation || '');
    const band = r.class_variants?.['5-8'] || r.class_variants?.['1-4'] || r.class_variants?.['9-12'] || {};
    const firstQ = Array.isArray(band.items) ? band.items[0] : null;
    setFQuestion(firstQ?.question || band.prompt || '');
    setFOptA(firstQ?.options?.[0] || '');
    setFOptB(firstQ?.options?.[1] || '');
    setFOptC(firstQ?.options?.[2] || '');
    setFOptD(firstQ?.options?.[3] || '');
    setFCorrectIdx(String(firstQ?.correct_option_index ?? 0));
    setEditorOpen(true);
  }

  async function handleSaveRound() {
    setErr(null);
    setMsg(null);
    if (fTitle.trim().length < 3) {
      setErr(t('Title must be at least 3 characters.', 'தலைப்பு குறைந்தது 3 எழுத்துகள் இருக்க வேண்டும்.'));
      return;
    }
    setBusyId('save');
    try {
      const variants: Record<string, any> = editingRound ? { ...editingRound.class_variants } : {};
      if (fQuestion.trim()) {
        const opts = [fOptA.trim(), fOptB.trim(), fOptC.trim(), fOptD.trim()].filter(Boolean);
        const cIdx = Math.max(0, Math.min(3, Number.parseInt(fCorrectIdx, 10) || 0));
        const itemPayload =
          opts.length >= 2
            ? {
                question: fQuestion.trim(),
                options: opts,
                correct_option_index: cIdx,
                answer: opts[cIdx] || opts[0],
                explanation: fExplanation.trim(),
              }
            : null;
        for (const band of ['1-4', '5-8', '9-12']) {
          const prev = { ...(variants[band] || {}) };
          if (itemPayload) {
            const rest = Array.isArray(prev.items) ? prev.items.slice(1) : [];
            prev.items = [itemPayload, ...rest];
          } else {
            prev.prompt = fQuestion.trim();
            prev.target_text = fAudioText.trim() || fQuestion.trim();
            prev.sample_answer = fAudioText.trim() || fQuestion.trim();
          }
          variants[band] = prev;
        }
      }

      const payload = {
        module_key: selectedModule,
        class_scope: selectedClassScope,
        title: fTitle.trim(),
        description: fDesc.trim(),
        difficulty: fDiff,
        xp_reward: Math.max(0, Number.parseInt(fXp, 10) || 50),
        coins_reward: Math.max(0, Number.parseInt(fCoins, 10) || 20),
        audio_text: fAudioText.trim(),
        explanation: fExplanation.trim(),
        class_variants: variants,
      };

      const url = editingRound
        ? `${apiUrl}/admin/rounds/${editingRound.id}`
        : `${apiUrl}/admin/rounds`;
      const method = editingRound ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { ...headers(), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(body?.error?.message || body?.detail || 'Failed to save round.');
        return;
      }
      setEditorOpen(false);
      setMsg(
        editingRound
          ? t(`Updated Round ${body.round_number}.`, `சுற்று ${body.round_number} புதுப்பிக்கப்பட்டது.`)
          : t(`Created Draft Round ${body.round_number}. Publish when ready!`, `வரைவு சுற்று ${body.round_number} உருவாக்கப்பட்டது!`)
      );
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleTogglePublish(r: AdminRoundItem) {
    setErr(null);
    setMsg(null);
    setBusyId(`pub-${r.id}`);
    try {
      const res = await fetch(`${apiUrl}/admin/rounds/${r.id}/publish`, {
        method: 'POST',
        headers: { ...headers(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish: !r.is_published }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(body?.error?.message || body?.detail || 'Could not update publish status.');
        return;
      }
      setMsg(
        body.is_published
          ? t(`Published Round ${r.round_number}!`, `சுற்று ${r.round_number} வெளியிடப்பட்டது!`)
          : t(`Unpublished Round ${r.round_number}.`, `சுற்று ${r.round_number} வெளியீடு நிறுத்தப்பட்டது.`)
      );
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulkPublishDrafts(limitCount?: number) {
    const allDrafts = rounds.filter((r) => !r.is_published && r.round_number > 20);
    const drafts = typeof limitCount === 'number' ? allDrafts.slice(0, limitCount) : allDrafts;
    if (drafts.length === 0) return;
    setErr(null);
    setMsg(null);
    setBusyId('bulk');
    try {
      const res = await fetch(`${apiUrl}/admin/rounds/bulk-publish`, {
        method: 'POST',
        headers: { ...headers(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module_key: selectedModule,
          class_scope: selectedClassScope,
          round_numbers: drafts.map((d) => d.round_number),
          publish: true,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setErr(body?.error?.message || body?.detail || 'Bulk publish failed.');
        return;
      }
      setMsg(t(`Bulk published ${drafts.length} additional rounds!`, `${drafts.length} கூடுதல் சுற்றுகள் வெளியிடப்பட்டன!`));
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteRound(r: AdminRoundItem) {
    setErr(null);
    setMsg(null);
    setBusyId(`del-${r.id}`);
    try {
      const res = await fetch(`${apiUrl}/admin/rounds/${r.id}`, {
        method: 'DELETE',
        headers: headers(),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setErr(body?.error?.message || body?.detail || 'Delete blocked.');
        return;
      }
      setMsg(t(`Deleted Draft Round ${r.round_number}.`, `சுற்று ${r.round_number} நீக்கப்பட்டது.`));
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  const draftCount = rounds.filter((r) => !r.is_published && r.round_number > 20).length;
  const visibleRounds = rounds.filter((r) => {
    if (roundRangeFilter === '1-20') return r.round_number >= 1 && r.round_number <= 20;
    if (roundRangeFilter === '21-50') return r.round_number >= 21 && r.round_number <= 50;
    if (roundRangeFilter === '51-100') return r.round_number >= 51 && r.round_number <= 100;
    if (roundRangeFilter === '101+') return r.round_number >= 101;
    return true;
  });

  return (
    <View style={styles.root}>
      {/* Module Summary Strip */}
      <View style={styles.card}>
        <View style={styles.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>
              🎯 {t('Centralized Learning Rounds Management', 'மையப்படுத்தப்பட்ட கற்றல் சுற்று மேலாண்மை')}
            </Text>
            <Text style={styles.sub}>
              {t(
                '100 predefined rounds per module: Rounds 1–20 are published & protected; Rounds 21–100 start unpublished until you publish or add Round 101+.',
                'ஒவ்வொரு பிரிவிலும் 100 சுற்றுகள்: 1–20 வெளியிடப்பட்டவை; 21–100 மற்றும் 101+ சுற்றுகளை நீங்கள் வெளியிடலாம்.'
              )}
            </Text>
          </View>
          <View style={styles.topBtns}>
            <DinoButton label={t('➕ Add Round 101+', '➕ சுற்று 101+ சேர்')} onPress={openCreateModal} />
            {draftCount > 10 ? (
              <DinoButton
                label={t('🚀 Publish Next 10', '🚀 அடுத்த 10 வெளியிடு')}
                variant="outline"
                disabled={busyId === 'bulk'}
                onPress={() => void handleBulkPublishDrafts(10)}
              />
            ) : null}
            {draftCount > 0 ? (
              <DinoButton
                label={t(`🚀 Bulk Publish (${draftCount})`, `🚀 அனைத்தையும் வெளியிடு (${draftCount})`)}
                variant="secondary"
                disabled={busyId === 'bulk'}
                onPress={() => void handleBulkPublishDrafts()}
              />
            ) : null}
          </View>
        </View>

        {msg ? <View style={styles.okBox}><Text style={styles.okTxt}>✅ {msg}</Text></View> : null}
        {err ? <View style={styles.errBox}><Text style={styles.errTxt}>⚠️ {err}</Text></View> : null}

        {/* Organized Dropdown Filters: Module, Class, Round Range & Status */}
        <View style={styles.dropdownRow}>
          <View style={styles.dropdownField}>
            <Text style={styles.dropdownLbl}>{t('Module', 'பிரிவு')}</Text>
            {Platform.OS === 'web' ? (
              <select
                aria-label="Select Learning Module"
                value={selectedModule}
                onChange={(e: any) => setSelectedModule(String(e.target.value))}
                style={{
                  width: '100%',
                  height: 38,
                  borderRadius: 10,
                  border: '1.5px solid #CBD5E1',
                  padding: '0 10px',
                  fontSize: 13.5,
                  fontWeight: 700,
                  backgroundColor: '#FFFFFF',
                  color: '#0F172A',
                }}
              >
                {LEARNING_MODULES.map((m) => {
                  const info = modulesSummary.find((s) => s.module_key === m.key);
                  const totalCnt = (info?.published_rounds ?? 20) + (info?.unpublished_additional_rounds ?? 80);
                  return (
                    <option key={m.key} value={m.key}>
                      {m.label} ({info?.published_rounds ?? 20}/{totalCnt})
                    </option>
                  );
                })}
              </select>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {LEARNING_MODULES.map((m) => (
                  <Pressable
                    key={m.key}
                    onPress={() => setSelectedModule(m.key)}
                    style={[styles.modChip, selectedModule === m.key && styles.modChipActive]}
                  >
                    <Text style={[styles.modChipText, selectedModule === m.key && styles.modChipTextActive]}>{m.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>

          <View style={styles.dropdownField}>
            <Text style={styles.dropdownLbl}>{t('Class', 'வகுப்பு')}</Text>
            {Platform.OS === 'web' ? (
              <select
                aria-label="Select Class Scope"
                value={String(selectedClassScope)}
                onChange={(e: any) => setSelectedClassScope(Number(e.target.value))}
                style={{
                  width: '100%',
                  height: 38,
                  borderRadius: 10,
                  border: '1.5px solid #CBD5E1',
                  padding: '0 10px',
                  fontSize: 13.5,
                  fontWeight: 700,
                  backgroundColor: '#FFFFFF',
                  color: '#0F172A',
                }}
              >
                <option value="0">{t('All Classes (1–12)', 'அனைத்து வகுப்புகள்')}</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((cls) => (
                  <option key={cls} value={String(cls)}>
                    {t(`Class ${cls}`, `வகுப்பு ${cls}`)}
                  </option>
                ))}
              </select>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((cls) => (
                  <Pressable
                    key={cls}
                    onPress={() => setSelectedClassScope(cls)}
                    style={[styles.clsPill, selectedClassScope === cls && styles.clsPillActive]}
                  >
                    <Text style={[styles.clsPillTxt, selectedClassScope === cls && styles.clsPillTxtActive]}>
                      {cls === 0 ? t('All Classes', 'அனைத்தும்') : `Cl ${cls}`}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>

          <View style={styles.dropdownField}>
            <Text style={styles.dropdownLbl}>{t('Rounds Range', 'சுற்று வரம்பு')}</Text>
            {Platform.OS === 'web' ? (
              <select
                aria-label="Select Round Range"
                value={roundRangeFilter}
                onChange={(e: any) => setRoundRangeFilter(e.target.value)}
                style={{
                  width: '100%',
                  height: 38,
                  borderRadius: 10,
                  border: '1.5px solid #CBD5E1',
                  padding: '0 10px',
                  fontSize: 13.5,
                  fontWeight: 700,
                  backgroundColor: '#FFFFFF',
                  color: '#0F172A',
                }}
              >
                <option value="all">{t('All Rounds (1–100+)', 'அனைத்து சுற்றுகள்')}</option>
                <option value="1-20">{t('Rounds 1–20 (Mandatory)', 'சுற்று 1–20')}</option>
                <option value="21-50">{t('Rounds 21–50', 'சுற்று 21–50')}</option>
                <option value="51-100">{t('Rounds 51–100', 'சுற்று 51–100')}</option>
                <option value="101+">{t('Rounds 101+ (Custom)', 'சுற்று 101+')}</option>
              </select>
            ) : (
              <View style={styles.chipsRow}>
                {(['all', '1-20', '21-50', '51-100', '101+'] as const).map((rng) => (
                  <Pressable
                    key={rng}
                    onPress={() => setRoundRangeFilter(rng)}
                    style={[styles.clsPill, roundRangeFilter === rng && styles.clsPillActive]}
                  >
                    <Text style={[styles.clsPillTxt, roundRangeFilter === rng && styles.clsPillTxtActive]}>{rng}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          <View style={styles.dropdownFieldSmall}>
            <Text style={styles.dropdownLbl}>{t('Status', 'நிலை')}</Text>
            <View style={styles.chipsRow}>
              {(['all', 'published', 'draft'] as const).map((st) => (
                <Pressable
                  key={st}
                  onPress={() => setStatusFilter(st)}
                  style={[styles.clsPill, statusFilter === st && styles.clsPillActive]}
                >
                  <Text style={[styles.clsPillTxt, statusFilter === st && styles.clsPillTxtActive]}>
                    {st.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* Rounds List */}
      {loading && rounds.length === 0 ? (
        <ActivityIndicator size="large" color={colors.dinoGreen} />
      ) : (
        <View style={styles.listGrid}>
          {visibleRounds.map((r) => (
            <View key={r.id} style={styles.roundRowCard}>
              <View style={styles.rowTop}>
                <Text style={styles.roundBadge}>
                  #{r.round_number} • {r.difficulty.toUpperCase()}
                </Text>
                <View style={styles.statusRow}>
                  {r.is_mandatory ? (
                    <Text style={styles.mandatoryTag}>🔒 {t('Mandatory', 'கட்டாயம்')}</Text>
                  ) : null}
                  <Text style={r.is_published ? styles.pubTag : styles.draftTag}>
                    {r.is_published ? t('PUBLISHED', 'வெளியிடப்பட்டது') : t('DRAFT', 'வரைவு')}
                  </Text>
                </View>
              </View>

              <Text style={styles.rTitle}>{r.title}</Text>
              <Text style={styles.rStats}>
                ⚡ {r.xp_reward} XP • 🪙 {r.coins_reward} •{' '}
                {t(
                  `Completed: ${r.completed_students_count} • Attempts: ${r.total_attempts_count} • Avg: ${r.average_score_percent}%`,
                  `முடித்தவர்கள்: ${r.completed_students_count} • சராசரி: ${r.average_score_percent}%`
                )}
              </Text>

              <View style={styles.rowBtns}>
                <Pressable onPress={() => setPreviewRound(r)} style={styles.smBtn}>
                  <Text style={styles.smBtnTxt}>👁️ {t('Preview', 'பார்')}</Text>
                </Pressable>
                <Pressable onPress={() => openEditModal(r)} style={styles.smBtn}>
                  <Text style={styles.smBtnTxt}>✏️ {t('Edit', 'திருத்து')}</Text>
                </Pressable>
                {!r.is_mandatory ? (
                  <>
                    <Pressable
                      disabled={busyId === `pub-${r.id}`}
                      onPress={() => void handleTogglePublish(r)}
                      style={[styles.smBtn, r.is_published ? styles.smWarn : styles.smGreen]}
                    >
                      <Text style={styles.smBtnWhiteTxt}>
                        {r.is_published ? t('Unpublish', 'நிறுத்து') : t('Publish', 'வெளியிடு')}
                      </Text>
                    </Pressable>
                    <Pressable
                      disabled={busyId === `del-${r.id}`}
                      onPress={() => void handleDeleteRound(r)}
                      style={[styles.smBtn, styles.smRed]}
                    >
                      <Text style={styles.smBtnWhiteTxt}>🗑️</Text>
                    </Pressable>
                  </>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Preview Modal */}
      <Modal visible={previewRound !== null} transparent animationType="fade" onRequestClose={() => setPreviewRound(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.heading}>👁️ {previewRound?.title}</Text>
            <Text style={styles.sub}>{previewRound?.description}</Text>
            <Text style={styles.rStats}>
              XP: {previewRound?.xp_reward} • Coins: {previewRound?.coins_reward} • Diff: {previewRound?.difficulty}
            </Text>
            {previewRound?.audio_text ? (
              <Text style={styles.previewCode}>🔊 Audio Script: {previewRound.audio_text}</Text>
            ) : null}
            <ScrollView style={{ maxHeight: 240 }}>
              <Text style={styles.previewCode}>
                {JSON.stringify(previewRound?.class_variants || {}, null, 2)}
              </Text>
            </ScrollView>
            <DinoButton label={t('Close', 'மூடு')} onPress={() => setPreviewRound(null)} />
          </View>
        </View>
      </Modal>

      {/* Create/Edit Modal */}
      <Modal visible={editorOpen} transparent animationType="fade" onRequestClose={() => setEditorOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.heading}>
              {editingRound
                ? t(`Edit Round #${editingRound.round_number}`, `சுற்று #${editingRound.round_number} திருத்து`)
                : t(`Create Additional Round (${selectedModule})`, `புதிய சுற்று உருவாக்கு (${selectedModule})`)}
            </Text>
            <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: 8 }}>
              <TextInput style={styles.input} value={fTitle} onChangeText={setFTitle} placeholder={t('Round Title', 'சுற்று தலைப்பு')} />
              <TextInput style={styles.input} value={fDesc} onChangeText={setFDesc} placeholder={t('Short Description', 'சுருக்க விவரம்')} />
              <View style={styles.chipsRow}>
                {['easy', 'medium', 'hard', 'challenge'].map((d) => (
                  <Pressable key={d} onPress={() => setFDiff(d)} style={[styles.clsPill, fDiff === d && styles.clsPillActive]}>
                    <Text style={[styles.clsPillTxt, fDiff === d && styles.clsPillTxtActive]}>{d}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput style={[styles.input, { flex: 1 }]} value={fXp} onChangeText={setFXp} placeholder="XP Reward" keyboardType="number-pad" />
                <TextInput style={[styles.input, { flex: 1 }]} value={fCoins} onChangeText={setFCoins} placeholder="Coins Reward" keyboardType="number-pad" />
              </View>
              <TextInput style={styles.input} value={fAudioText} onChangeText={setFAudioText} placeholder={t('Audio Script / Spoken Target (optional)', 'ஒலி உரை (விருப்பம்)')} />
              <TextInput style={styles.input} value={fExplanation} onChangeText={setFExplanation} placeholder={t('Explanation / Feedback Tip', 'விளக்கம் / குறிப்பு')} />
              <TextInput style={styles.input} value={fQuestion} onChangeText={setFQuestion} placeholder={t('Question or Prompt Text', 'வினா அல்லது பயிற்சி வாக்கியம்')} />
              <TextInput style={styles.input} value={fOptA} onChangeText={setFOptA} placeholder="Option A (for MCQ)" />
              <TextInput style={styles.input} value={fOptB} onChangeText={setFOptB} placeholder="Option B (for MCQ)" />
              <TextInput style={styles.input} value={fOptC} onChangeText={setFOptC} placeholder="Option C (optional)" />
              <TextInput style={styles.input} value={fOptD} onChangeText={setFOptD} placeholder="Option D (optional)" />
              <TextInput style={styles.input} value={fCorrectIdx} onChangeText={setFCorrectIdx} placeholder="Correct Option Index (0-3)" keyboardType="number-pad" />
            </ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              <DinoButton label={t('Cancel', 'ரத்து')} variant="outline" onPress={() => setEditorOpen(false)} />
              <DinoButton
                label={busyId === 'save' ? t('Saving...', 'சேமிக்கிறது...') : t('Save Round', 'சுற்றைச் சேமி')}
                disabled={busyId === 'save'}
                onPress={() => void handleSaveRound()}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    padding: spacing.md,
    gap: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  topRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  topBtns: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  heading: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  sub: { fontSize: 13, color: '#475569' },
  chipsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  dropdownRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' },
  dropdownField: { flex: 1, minWidth: 190, gap: 4 },
  dropdownFieldSmall: { minWidth: 180, gap: 4 },
  dropdownLbl: { fontSize: 12, fontWeight: '800', color: '#475569' },
  modChip: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: '#CBD5E1' },
  modChipActive: { backgroundColor: '#059669', borderColor: '#059669' },
  modChipText: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  modChipTextActive: { color: '#FFFFFF' },
  clsPill: { backgroundColor: '#FFFFFF', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: '#CBD5E1' },
  clsPillActive: { backgroundColor: '#6D28D9', borderColor: '#6D28D9' },
  clsPillTxt: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  clsPillTxtActive: { color: '#FFFFFF' },
  okBox: { backgroundColor: '#DCFCE7', padding: 8, borderRadius: radii.md },
  okTxt: { fontSize: 13, fontWeight: '800', color: '#166534' },
  errBox: { backgroundColor: '#FEE2E2', padding: 8, borderRadius: radii.md },
  errTxt: { fontSize: 13, fontWeight: '800', color: '#991B1B' },
  listGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  roundRowCard: {
    flexBasis: '47.5%',
    minWidth: 220,
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    padding: 12,
    gap: 6,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  statusRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  roundBadge: { fontSize: 12, fontWeight: '900', color: '#4338CA' },
  mandatoryTag: { fontSize: 10.5, fontWeight: '800', color: '#B45309', backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: radii.pill },
  pubTag: { fontSize: 10.5, fontWeight: '800', color: '#166534', backgroundColor: '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: radii.pill },
  draftTag: { fontSize: 10.5, fontWeight: '800', color: '#475569', backgroundColor: '#E2E8F0', paddingHorizontal: 7, paddingVertical: 2, borderRadius: radii.pill },
  rTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  rStats: { fontSize: 12, color: '#475569' },
  rowBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  smBtn: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radii.md },
  smBtnTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  smGreen: { backgroundColor: '#16A34A' },
  smWarn: { backgroundColor: '#D97706' },
  smRed: { backgroundColor: '#DC2626' },
  smBtnWhiteTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalBox: { width: '100%', maxWidth: 520, backgroundColor: '#FFFFFF', borderRadius: radii.xl, padding: 18, gap: 10 },
  previewCode: { fontSize: 12, color: '#1E293B', backgroundColor: '#F8FAFC', padding: 8, borderRadius: radii.md },
  input: { borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: radii.md, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13.5, color: '#0F172A', backgroundColor: '#F8FAFC' },
});
