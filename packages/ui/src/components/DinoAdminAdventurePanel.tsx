import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { colors, radii, spacing } from '../theme/tokens';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';

export interface DinoAdminAdventurePanelProps {
  apiUrl: string;
  authToken: string;
  onSessionExpired: () => void;
}

interface AdminQuestionItem {
  id: string;
  kind: string;
  prompt: string;
  hint?: string;
  options?: string[];
  correct_answer: string;
  explanation?: string;
}

interface AdminRoundItem {
  id: number;
  round_number: number;
  world_number: number;
  world_name: string;
  world_theme: string;
  title: string;
  description: string;
  activity_type: string;
  min_pass_score: number;
  xp_reward: number;
  points_reward: number;
  difficulty_mode: string;
  is_published: boolean;
  media_url: string | null;
  audio_url: string | null;
  class_variants: Record<string, AdminQuestionItem[]>;
  question_count_by_band: Record<string, number>;
  students_completed_count: number;
  total_attempts_count: number;
  average_score_percent: number;
}

const WORLDS_LIST = [
  { num: 0, en: 'All Worlds (1–10)', ta: 'அனைத்து உலகங்கள் (1–10)' },
  { num: 1, en: '1. Dino Forest (1–10)', ta: '1. டைனோ காடு' },
  { num: 2, en: '2. Magic Waterfall (11–20)', ta: '2. மாய நீர்வீழ்ச்சி' },
  { num: 3, en: '3. Crystal Cave (21–30)', ta: '3. படிகக் குகை' },
  { num: 4, en: '4. Rainbow Valley (31–40)', ta: '4. வானவில் பள்ளத்தாக்கு' },
  { num: 5, en: '5. Dino Island (41–50)', ta: '5. டைனோ தீவு' },
  { num: 6, en: '6. Golden Desert (51–60)', ta: '6. தங்கப் பாலைவனம்' },
  { num: 7, en: '7. Snow Kingdom (61–70)', ta: '7. பனி இராச்சியம்' },
  { num: 8, en: '8. Volcano Adventure (71–80)', ta: '8. எரிமலை சாகசம்' },
  { num: 9, en: '9. Sky Kingdom (81–90)', ta: '9. வான இராச்சியம்' },
  { num: 10, en: '10. Champion Castle (91–100)', ta: '10. சாம்பியன் கோட்டை' },
];

export function DinoAdminAdventurePanel({
  apiUrl,
  authToken,
  onSessionExpired,
}: DinoAdminAdventurePanelProps) {
  const { t } = useLanguage();
  const [rounds, setRounds] = useState<AdminRoundItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [worldFilter, setWorldFilter] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [classBandPreview, setClassBandPreview] = useState<'1-4' | '5-8' | '9-12'>('1-4');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Edit / Create Round Modal
  const [editingRound, setEditingRound] = useState<AdminRoundItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPassScore, setEditPassScore] = useState('60');
  const [editXp, setEditXp] = useState('60');
  const [editPoints, setEditPoints] = useState('25');

  // Add Question Form inside Edit Modal
  const [newQBand, setNewQBand] = useState<'1-4' | '5-8' | '9-12'>('1-4');
  const [newQPrompt, setNewQPrompt] = useState('');
  const [newQOptions, setNewQOptions] = useState('');
  const [newQAnswer, setNewQAnswer] = useState('');
  const [newQExplanation, setNewQExplanation] = useState('');

  // Create Round Form (for Round 101+ or custom)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createRoundNum, setCreateRoundNum] = useState('101');
  const [createTitle, setCreateTitle] = useState('');
  const [createDesc, setCreateDesc] = useState('');

  // Preview Modal
  const [previewRound, setPreviewRound] = useState<AdminRoundItem | null>(null);

  const loadRounds = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({ status_filter: statusFilter });
      if (worldFilter > 0) qs.set('world_number', String(worldFilter));
      const res = await fetch(`${apiUrl}/admin/adventure/rounds?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(body?.detail || 'Could not load Adventure World rounds.');
        return;
      }
      setRounds(Array.isArray(body) ? (body as AdminRoundItem[]) : []);
    } catch {
      setErrorMsg('Network error loading Adventure World rounds.');
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authToken, worldFilter, statusFilter, onSessionExpired]);

  useEffect(() => {
    void loadRounds();
  }, [loadRounds]);

  function openEditModal(r: AdminRoundItem) {
    setEditingRound(r);
    setEditTitle(r.title);
    setEditDesc(r.description);
    setEditPassScore(String(r.min_pass_score));
    setEditXp(String(r.xp_reward));
    setEditPoints(String(r.points_reward));
    setNewQBand(classBandPreview);
    setNewQPrompt('');
    setNewQOptions('');
    setNewQAnswer('');
    setNewQExplanation('');
  }

  async function handleSaveRoundEdits() {
    if (!editingRound) return;
    setBusyKey(`save-${editingRound.round_number}`);
    setErrorMsg(null);
    setNotice(null);
    try {
      const updatedVariants: Record<string, AdminQuestionItem[]> = {
        '1-4': [...(editingRound.class_variants['1-4'] ?? [])],
        '5-8': [...(editingRound.class_variants['5-8'] ?? [])],
        '9-12': [...(editingRound.class_variants['9-12'] ?? [])],
      };

      if (newQPrompt.trim() && newQAnswer.trim()) {
        const opts = newQOptions
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean);
        updatedVariants[newQBand].push({
          id: `r${editingRound.round_number}-${newQBand}-${Date.now()}`,
          kind: 'choice',
          prompt: newQPrompt.trim(),
          options: opts.length >= 2 ? opts : [newQAnswer.trim(), 'Option B', 'Option C', 'Option D'],
          correct_answer: newQAnswer.trim(),
          explanation:
            newQExplanation.trim() ||
            `Correct answer is '${newQAnswer.trim()}'. Keep exploring with Leo!`,
        });
      }

      const res = await fetch(
        `${apiUrl}/admin/adventure/rounds/${editingRound.round_number}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: editTitle.trim(),
            description: editDesc.trim(),
            min_pass_score: Math.min(100, Math.max(0, Number(editPassScore) || 60)),
            xp_reward: Math.max(0, Number(editXp) || 50),
            points_reward: Math.max(0, Number(editPoints) || 20),
            class_variants: updatedVariants,
          }),
        }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(body?.detail || 'Failed to update round.');
        return;
      }
      setNotice(`Saved updates to Round ${editingRound.round_number}.`);
      setEditingRound(null);
      await loadRounds();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleTogglePublish(r: AdminRoundItem) {
    setBusyKey(`pub-${r.round_number}`);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch(
        `${apiUrl}/admin/adventure/rounds/${r.round_number}/publish`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ publish: !r.is_published }),
        }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(
          body?.detail ||
            `Could not update publication status for Round ${r.round_number}. Add at least 1 question first.`
        );
        return;
      }
      setNotice(
        !r.is_published
          ? `Round ${r.round_number} is now PUBLISHED! Students completing Round ${r.round_number - 1} will unlock it automatically.`
          : `Round ${r.round_number} saved back to Draft (existing student completion records preserved).`
      );
      await loadRounds();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCreateNewRound() {
    const rNum = Number(createRoundNum);
    if (!Number.isInteger(rNum) || rNum < 1 || !createTitle.trim()) {
      setErrorMsg('Enter a valid round number and round title.');
      return;
    }
    setBusyKey('create-round');
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch(`${apiUrl}/admin/adventure/rounds`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          round_number: rNum,
          world_number: Math.ceil(rNum / 10),
          title: createTitle.trim(),
          description: createDesc.trim() || `Adventure challenge for Round ${rNum}`,
          is_published: false,
          class_variants: { '1-4': [], '5-8': [], '9-12': [] },
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(body?.detail || 'Could not create round.');
        return;
      }
      setNotice(`Created Draft Round ${rNum}. Click Edit to add class questions before publishing.`);
      setShowCreateForm(false);
      setCreateRoundNum(String(rNum + 1));
      setCreateTitle('');
      setCreateDesc('');
      await loadRounds();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUploadWebMedia(roundNum: number, file: File) {
    setBusyKey(`media-${roundNum}`);
    setErrorMsg(null);
    setNotice(null);
    try {
      const form = new FormData();
      form.append('media_kind', file.type.startsWith('audio/') ? 'audio' : 'image');
      form.append('file', file);
      const res = await fetch(
        `${apiUrl}/admin/adventure/rounds/${roundNum}/upload-media`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
          body: form,
        }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(body?.detail || 'Media upload failed.');
        return;
      }
      setNotice(`Uploaded learning media for Round ${roundNum}.`);
      setEditingRound(body as AdminRoundItem);
      await loadRounds();
    } finally {
      setBusyKey(null);
    }
  }

  const publishedCount = rounds.filter((r) => r.is_published).length;
  const draftCount = rounds.filter((r) => !r.is_published).length;

  return (
    <DinoCard tone="green">
      <View style={styles.sectionGap}>
        <View style={styles.headerRow}>
          <View style={styles.flexOne}>
            <DinoBadge
              label={t('100-Round Dino Adventure Manager', '100 சுற்று டைனோ சாகச மேலாண்மை')}
              tone="green"
            />
            <DinoHeading variant="h2" color="#064E3B">
              🗺️ {t('Adventure World Rounds (1–100+)', 'சாகச உலக சுற்றுகள் (1–100+)')}
            </DinoHeading>
            <DinoBody muted>
              {t(
                `Showing ${rounds.length} rounds • ${publishedCount} Published • ${draftCount} Draft / Coming Soon`,
                `${rounds.length} சுற்றுகள் • ${publishedCount} வெளியிடப்பட்டது • ${draftCount} வரைவு`
              )}
            </DinoBody>
          </View>
          <View style={styles.actionsRow}>
            <DinoButton
              label={t('➕ Add Round (101+)', '➕ புதிய சுற்று சேர்')}
              variant="secondary"
              onPress={() => setShowCreateForm((p) => !p)}
            />
            <DinoButton
              label={loading ? t('Loading...', 'ஏற்றுகிறது...') : t('↻ Refresh', '↻ புதுப்பி')}
              variant="outline"
              onPress={() => void loadRounds()}
            />
          </View>
        </View>

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <DinoLabel color={colors.error}>{errorMsg}</DinoLabel>
          </View>
        ) : null}
        {notice ? (
          <View style={styles.successBanner}>
            <DinoLabel color={colors.dinoGreenDark}>{notice}</DinoLabel>
          </View>
        ) : null}

        {showCreateForm ? (
          <DinoCard tone="lavender" softBackground>
            <View style={styles.sectionGap}>
              <DinoHeading variant="h3" color="#5B21B6">
                {t('Create New Expandable Adventure Round', 'புதிய சாகச சுற்றை உருவாக்கு')}
              </DinoHeading>
              <DinoTextInput
                label={t('Round Number', 'சுற்று எண்')}
                value={createRoundNum}
                onChangeText={setCreateRoundNum}
                keyboardType="numeric"
              />
              <DinoTextInput
                label={t('Round Title', 'சுற்று தலைப்பு')}
                placeholder="e.g., Galaxy Grammar Boss"
                value={createTitle}
                onChangeText={setCreateTitle}
              />
              <DinoTextInput
                label={t('Description', 'விளக்கம்')}
                placeholder="Learning objectives for this round"
                value={createDesc}
                onChangeText={setCreateDesc}
              />
              <View style={styles.actionsRow}>
                <DinoButton
                  label={busyKey === 'create-round' ? 'Creating...' : 'Create Draft Round'}
                  disabled={busyKey !== null}
                  onPress={() => void handleCreateNewRound()}
                />
                <DinoButton
                  label="Cancel"
                  variant="outline"
                  onPress={() => setShowCreateForm(false)}
                />
              </View>
            </View>
          </DinoCard>
        ) : null}

        {/* World Filter + Status Filter + Class Band Preview Selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            {WORLDS_LIST.map((w) => {
              const active = worldFilter === w.num;
              return (
                <Pressable
                  key={w.num}
                  accessibilityRole="button"
                  onPress={() => setWorldFilter(w.num)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {t(w.en, w.ta)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.filterBar}>
          <View style={styles.chipsRow}>
            {(
              [
                { id: 'all', label: t('All Status', 'அனைத்தும்') },
                { id: 'published', label: t('Published', 'வெளியிட்டவை') },
                { id: 'draft', label: t('Draft / Coming Soon', 'வரைவு') },
              ] as const
            ).map((st) => {
              const active = statusFilter === st.id;
              return (
                <Pressable
                  key={st.id}
                  accessibilityRole="button"
                  onPress={() => setStatusFilter(st.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {st.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.chipsRow}>
            <DinoLabel caption color={colors.textSecondary}>
              {t('Class Band:', 'வகுப்பு நிலை:')}
            </DinoLabel>
            {(['1-4', '5-8', '9-12'] as const).map((band) => {
              const active = classBandPreview === band;
              return (
                <Pressable
                  key={band}
                  accessibilityRole="button"
                  onPress={() => setClassBandPreview(band)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    Class {band}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Rounds Stack */}
        <View style={styles.listStack}>
          {rounds.map((r) => {
            const bandQCount = r.question_count_by_band[classBandPreview] ?? 0;
            return (
              <View key={r.round_number} style={styles.roundRow}>
                <View style={styles.roundInfo}>
                  <View style={styles.chipsRow}>
                    <DinoBadge label={`Round ${r.round_number}`} tone="lavender" />
                    <DinoBadge
                      label={r.is_published ? '🟢 Published' : '📝 Draft'}
                      tone={r.is_published ? 'green' : 'amber'}
                    />
                    <DinoBadge label={r.world_name} tone="sky" />
                  </View>
                  <DinoHeading variant="h3" color="#0F172A">
                    {r.title}
                  </DinoHeading>
                  <DinoLabel caption color={colors.textSecondary}>
                    {r.activity_type} • Pass ≥ {r.min_pass_score}% • +{r.xp_reward} XP / +{r.points_reward} Pts •{' '}
                    Class {classBandPreview}: {bandQCount} Qs
                  </DinoLabel>
                  <DinoLabel caption color={colors.textMuted}>
                    Completed by {r.students_completed_count} students • {r.total_attempts_count} attempts • Avg {r.average_score_percent}%
                  </DinoLabel>
                </View>
                <View style={styles.actionsRow}>
                  <DinoButton
                    label={t('👁️ Preview', '👁️ முன்னோட்டம்')}
                    variant="outline"
                    onPress={() => setPreviewRound(r)}
                  />
                  <DinoButton
                    label={t('✏️ Edit / Questions', '✏️ திருத்து')}
                    variant="secondary"
                    onPress={() => openEditModal(r)}
                  />
                  <DinoButton
                    label={
                      busyKey === `pub-${r.round_number}`
                        ? 'Updating...'
                        : r.is_published
                          ? t('Save as Draft', 'வரைவாக்கு')
                          : t('🚀 Publish', '🚀 வெளியிடு')
                    }
                    variant={r.is_published ? 'outline' : 'primary'}
                    disabled={busyKey !== null}
                    onPress={() => void handleTogglePublish(r)}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Edit Round & Add Questions Modal */}
      <Modal
        visible={editingRound !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingRound(null)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalScrollCenter}>
            <View style={styles.modalCard}>
              <DinoHeading variant="h2" color="#064E3B">
                ✏️ Edit Round {editingRound?.round_number} ({editingRound?.world_name})
              </DinoHeading>
              <DinoTextInput label="Round Title" value={editTitle} onChangeText={setEditTitle} />
              <DinoTextInput
                label="Description"
                value={editDesc}
                onChangeText={setEditDesc}
                multiline
              />
              <View style={styles.metricsInputRow}>
                <View style={styles.metricInputBox}>
                  <DinoTextInput
                    label="Pass Score (%)"
                    value={editPassScore}
                    onChangeText={setEditPassScore}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.metricInputBox}>
                  <DinoTextInput
                    label="XP Reward"
                    value={editXp}
                    onChangeText={setEditXp}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.metricInputBox}>
                  <DinoTextInput
                    label="Dino Coins"
                    value={editPoints}
                    onChangeText={setEditPoints}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {Platform.OS === 'web' && editingRound ? (
                <View style={styles.uploadBox}>
                  <DinoLabel caption color="#065F46">
                    Upload Round Learning Image or Audio (PNG/JPG/MP3/WAV)
                  </DinoLabel>
                  {React.createElement('input', {
                    type: 'file',
                    accept: 'image/png,image/jpeg,image/webp,audio/mpeg,audio/wav',
                    onChange: (e: { target?: { files?: FileList } }) => {
                      const f = e.target?.files?.[0];
                      if (f && editingRound) {
                        void handleUploadWebMedia(editingRound.round_number, f);
                      }
                    },
                  })}
                </View>
              ) : null}

              <DinoCard tone="sky" softBackground>
                <View style={styles.sectionGap}>
                  <DinoLabel color="#075985">
                    Add Activity Question (Optional) — Select Class Band
                  </DinoLabel>
                  <View style={styles.chipsRow}>
                    {(['1-4', '5-8', '9-12'] as const).map((band) => (
                      <Pressable
                        key={band}
                        accessibilityRole="button"
                        onPress={() => setNewQBand(band)}
                        style={[styles.chip, newQBand === band && styles.chipActive]}
                      >
                        <Text
                          style={[styles.chipText, newQBand === band && styles.chipTextActive]}
                        >
                          Class {band} ({(editingRound?.class_variants[band] ?? []).length} Qs)
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <DinoTextInput
                    label="Question Prompt"
                    placeholder="e.g., Choose the right preposition: She arrived ____ 8 AM."
                    value={newQPrompt}
                    onChangeText={setNewQPrompt}
                  />
                  <DinoTextInput
                    label="Answer Options (comma-separated)"
                    placeholder="at, in, on, by"
                    value={newQOptions}
                    onChangeText={setNewQOptions}
                  />
                  <DinoTextInput
                    label="Correct Answer"
                    placeholder="at"
                    value={newQAnswer}
                    onChangeText={setNewQAnswer}
                  />
                  <DinoTextInput
                    label="Friendly Explanation"
                    placeholder="Exact clock times always use 'at'."
                    value={newQExplanation}
                    onChangeText={setNewQExplanation}
                  />
                </View>
              </DinoCard>

              <View style={styles.actionsRow}>
                <DinoButton
                  label={busyKey?.startsWith('save-') ? 'Saving...' : 'Save Changes'}
                  disabled={busyKey !== null}
                  onPress={() => void handleSaveRoundEdits()}
                />
                <DinoButton
                  label="Cancel"
                  variant="outline"
                  onPress={() => setEditingRound(null)}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Preview Round Questions Modal */}
      <Modal
        visible={previewRound !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewRound(null)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalScrollCenter}>
            <View style={styles.modalCard}>
              <View style={styles.headerRow}>
                <DinoHeading variant="h2" color="#064E3B">
                  👁️ Preview Round {previewRound?.round_number}: {previewRound?.title}
                </DinoHeading>
                <DinoButton
                  label="✕ Close"
                  variant="outline"
                  onPress={() => setPreviewRound(null)}
                />
              </View>
              <DinoBadge
                label={`Viewing Class ${classBandPreview} Questions (${(previewRound?.class_variants[classBandPreview] ?? []).length})`}
                tone="lavender"
              />
              {(previewRound?.class_variants[classBandPreview] ?? []).length === 0 ? (
                <DinoBody muted>
                  No questions configured yet for Class {classBandPreview}. Add questions via Edit before publishing!
                </DinoBody>
              ) : (
                (previewRound?.class_variants[classBandPreview] ?? []).map((q, idx) => (
                  <View key={q.id} style={styles.previewQBox}>
                    <DinoLabel color="#0F172A">
                      Q{idx + 1} [{q.kind}]: {q.prompt}
                    </DinoLabel>
                    <DinoLabel caption color="#047857">
                      Answer: {q.correct_answer}
                    </DinoLabel>
                    {q.explanation ? (
                      <DinoLabel caption color={colors.textSecondary}>
                        Explanation: {q.explanation}
                      </DinoLabel>
                    ) : null}
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>
    </DinoCard>
  );
}

const styles = StyleSheet.create({
  sectionGap: {
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
    minWidth: 220,
    gap: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    alignItems: 'center',
  },
  errorBanner: {
    backgroundColor: colors.errorSoft,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm + 2,
  },
  successBanner: {
    backgroundColor: colors.dinoGreenSoft,
    borderColor: colors.dinoGreen,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm + 2,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
  },
  chipActive: {
    backgroundColor: '#047857',
    borderColor: '#064E3B',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  filterBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.sm,
    alignItems: 'center',
  },
  listStack: {
    gap: spacing.sm,
  },
  roundRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: spacing.md,
  },
  roundInfo: {
    flex: 1,
    minWidth: 240,
    gap: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 78, 59, 0.6)',
    justifyContent: 'center',
    padding: spacing.md,
  },
  modalScrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    width: '100%',
    maxWidth: 720,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#6EE7B7',
    padding: spacing.lg,
    gap: spacing.md,
  },
  metricsInputRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metricInputBox: {
    flex: 1,
    minWidth: 120,
  },
  uploadBox: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: spacing.sm,
    gap: 6,
  },
  previewQBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: spacing.sm + 2,
    gap: 4,
  },
});
