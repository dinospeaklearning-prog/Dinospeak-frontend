import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { DinoAccessoryThumbnail, TalkingDinoAvatar } from './TalkingDinoAvatar';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoBody, DinoHeading } from './DinoText';

export interface DinoAdminEngagementPanelProps {
  apiUrl: string;
  adminToken: string;
  onSessionExpired: () => void;
}

interface ClassEngagementItem {
  class_level: number;
  class_label: string;
  students_count: number;
  quiz_attempts: number;
  speaking_attempts: number;
  game_attempts: number;
  badges_unlocked: number;
}

interface LeaderboardEntry {
  student_id: number;
  full_name: string;
  class_level: number;
  total_xp: number;
  badges_count: number;
  games_played: number;
}

interface BadgeCatalogEntry {
  id: number;
  code: string;
  title: string;
  description: string;
  category: string;
  points_value: number;
  badge_icon_key: string;
  color_tone: string;
  unlocked: boolean;
}

interface AdminAccessoryItem {
  id: number;
  code: string;
  title: string;
  description: string;
  category: string;
  icon_emoji: string;
  visual_key: string;
  color_hex: string;
  image_url?: string | null;
  fit_config?: {
    slot?: string;
    offsetX?: number;
    offsetY?: number;
    scale?: number;
    rotateDeg?: number;
  };
  price_coins: number;
  is_published: boolean;
  is_active: boolean;
}

interface AdminEngagementSummary {
  total_students: number;
  total_quiz_attempts: number;
  total_speaking_attempts: number;
  total_game_attempts: number;
  total_badges_unlocked: number;
  class_breakdown: ClassEngagementItem[];
  top_learners: LeaderboardEntry[];
  badges_catalog?: BadgeCatalogEntry[];
}

const ACCESSORY_CATEGORIES = [
  'hat',
  'crown',
  'tshirt',
  'jacket',
  'hoodie',
  'glasses',
  'scarf',
  'bowtie',
  'headphones',
  'backpack',
  'shoes',
  'costume',
  'accessory',
] as const;

export function DinoAdminEngagementPanel({
  apiUrl,
  adminToken,
  onSessionExpired,
}: DinoAdminEngagementPanelProps) {
  const { t } = useLanguage();
  const [summary, setSummary] = useState<AdminEngagementSummary | null>(null);
  const [accessories, setAccessories] = useState<AdminAccessoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [showAddAccessory, setShowAddAccessory] = useState(false);
  const [editingAccId, setEditingAccId] = useState<number | null>(null);
  const [accCode, setAccCode] = useState('');
  const [accTitle, setAccTitle] = useState('');
  const [accDesc, setAccDesc] = useState('');
  const [accCat, setAccCat] = useState<(typeof ACCESSORY_CATEGORIES)[number]>('hat');
  const [accColorHex, setAccColorHex] = useState('#2563EB');
  const [accImageUrl, setAccImageUrl] = useState<string | null>(null);
  const [fitOffsetX, setFitOffsetX] = useState(0);
  const [fitOffsetY, setFitOffsetY] = useState(0);
  const [fitScale, setFitScale] = useState(1.0);
  const [fitRotate, setFitRotate] = useState(0);
  const [accEmoji, setAccEmoji] = useState('🧢');
  const [accPrice, setAccPrice] = useState('45');

  const [showAddReward, setShowAddReward] = useState(false);
  const [rewCode, setRewCode] = useState('');
  const [rewTitle, setRewTitle] = useState('');
  const [rewDesc, setRewDesc] = useState('');
  const [rewPoints, setRewPoints] = useState('35');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, accRes] = await Promise.all([
        fetch(`${apiUrl}/admin/engagement/summary`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        }),
        fetch(`${apiUrl}/admin/engagement/accessories`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        }),
      ]);
      if (sumRes.status === 401 || sumRes.status === 403 || accRes.status === 401 || accRes.status === 403) {
        onSessionExpired();
        return;
      }
      const sumBody = await sumRes.json().catch(() => null);
      if (!sumRes.ok) {
        setError(sumBody?.error?.message || sumBody?.detail || 'Failed to load engagement analytics.');
        return;
      }
      setSummary(sumBody as AdminEngagementSummary);
      if (accRes.ok) {
        const accBody = await accRes.json().catch(() => []);
        if (Array.isArray(accBody)) {
          setAccessories(accBody as AdminAccessoryItem[]);
        }
      }
    } catch {
      setError('Network error loading engagement summary.');
    } finally {
      setLoading(false);
    }
  }, [apiUrl, adminToken, onSessionExpired]);

  function resetAccessoryForm() {
    setEditingAccId(null);
    setAccCode('');
    setAccTitle('');
    setAccDesc('');
    setAccCat('hat');
    setAccColorHex('#2563EB');
    setAccImageUrl(null);
    setFitOffsetX(0);
    setFitOffsetY(0);
    setFitScale(1.0);
    setFitRotate(0);
    setAccPrice('45');
  }

  function startEditAccessory(item: AdminAccessoryItem) {
    setEditingAccId(item.id);
    setAccCode(item.code);
    setAccTitle(item.title);
    setAccDesc(item.description || '');
    const validCat = ACCESSORY_CATEGORIES.includes(item.category as any)
      ? (item.category as (typeof ACCESSORY_CATEGORIES)[number])
      : 'accessory';
    setAccCat(validCat);
    setAccColorHex(item.color_hex || '#2563EB');
    setAccImageUrl(item.image_url || null);
    setFitOffsetX(Number(item.fit_config?.offsetX || 0));
    setFitOffsetY(Number(item.fit_config?.offsetY || 0));
    setFitScale(Number(item.fit_config?.scale || 1.0));
    setFitRotate(Number(item.fit_config?.rotateDeg || 0));
    setAccEmoji(item.icon_emoji || '✨');
    setAccPrice(String(item.price_coins));
    setShowAddAccessory(true);
    setError(null);
    setStatusMsg(null);
  }

  async function handleUploadImageWeb(file: File) {
    setUploadingImage(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`${apiUrl}/admin/engagement/accessories/upload-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: form,
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.image_url) {
        setError(data?.detail || 'Could not upload accessory image.');
        return;
      }
      setAccImageUrl(data.image_url);
      setStatusMsg(t('Accessory artwork uploaded! Adjust position below.', 'படம் பதிவேற்றப்பட்டது!'));
    } catch {
      setError('Network error uploading accessory image.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSaveAccessoryForm() {
    if ((!editingAccId && !accCode.trim()) || !accTitle.trim()) {
      setError(t('Accessory code and title are required.', 'குறியீடு மற்றும் தலைப்பு அவசியம்.'));
      return;
    }
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const parsedPrice = Math.max(0, Math.min(5000, Number(accPrice) || 40));
      const fitPayload = {
        offsetX: fitOffsetX,
        offsetY: fitOffsetY,
        scale: Number(fitScale.toFixed(2)),
        rotateDeg: fitRotate,
      };
      if (editingAccId) {
        const res = await fetch(`${apiUrl}/admin/engagement/accessories/${editingAccId}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: accTitle.trim(),
            description: accDesc.trim() || `${accTitle.trim()} for Leo`,
            category: accCat,
            color_hex: accColorHex.trim() || '#2563EB',
            image_url: accImageUrl || '',
            fit_config: fitPayload,
            price_coins: parsedPrice,
          }),
        });
        if (res.status === 401 || res.status === 403) {
          onSessionExpired();
          return;
        }
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setError(data?.detail || 'Could not update accessory.');
          return;
        }
        setShowAddAccessory(false);
        resetAccessoryForm();
        setStatusMsg(t('Accessory updated cleanly!', 'பொருள் வெற்றிகரமாக புதுப்பிக்கப்பட்டது!'));
        await loadSummary();
        return;
      }

      const res = await fetch(`${apiUrl}/admin/engagement/accessories`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: accCode.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_'),
          title: accTitle.trim(),
          description: accDesc.trim() || `${accTitle.trim()} for Leo`,
          category: accCat,
          icon_emoji: accEmoji.trim() || '✨',
          visual_key: `${accCat}_custom`,
          color_hex: accColorHex.trim() || '#2563EB',
          image_url: accImageUrl,
          fit_config: fitPayload,
          price_coins: parsedPrice,
          is_published: true,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.detail || 'Could not add accessory.');
        return;
      }
      setShowAddAccessory(false);
      resetAccessoryForm();
      setStatusMsg(t('New Dino Shop accessory created!', 'புதிய டைனோ கடை பொருள் உருவாக்கப்பட்டது!'));
      await loadSummary();
    } catch {
      setError('Network error saving accessory.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePatchAccessory(item: AdminAccessoryItem, patch: Partial<AdminAccessoryItem>) {
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`${apiUrl}/admin/engagement/accessories/${item.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patch),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      if (res.ok) {
        setStatusMsg(t('Accessory updated!', 'பொருள் புதுப்பிக்கப்பட்டது!'));
        await loadSummary();
      } else {
        const d = await res.json().catch(() => null);
        setError(d?.detail || 'Update failed.');
      }
    } catch {
      setError('Network error updating accessory.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateReward() {
    if (!rewCode.trim() || !rewTitle.trim()) {
      setError(t('Badge code and title are required.', 'பதக்க குறியீடு மற்றும் தலைப்பு அவசியம்.'));
      return;
    }
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`${apiUrl}/admin/engagement/rewards`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: rewCode.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_'),
          title: rewTitle.trim(),
          description: rewDesc.trim() || 'DinoSpeak milestone achievement',
          category: 'achievement',
          points_value: Math.max(5, Math.min(2000, Number(rewPoints) || 25)),
          badge_icon_key: 'star',
          color_tone: 'amber',
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        setError(d?.detail || 'Could not create reward badge.');
        return;
      }
      setRewCode('');
      setRewTitle('');
      setRewDesc('');
      setShowAddReward(false);
      setStatusMsg(t('Reward badge created!', 'வெகுமதி பதக்கம் உருவாக்கப்பட்டது!'));
      await loadSummary();
    } catch {
      setError('Network error creating reward.');
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  return (
    <View style={styles.stack}>
      <DinoCard tone="amber" softBackground>
        <View style={styles.headerRow}>
          <View style={styles.flexCol}>
            <DinoHeading>
              {t('Games, Rewards & Progress Reports', 'விளையாட்டு & முன்னேற்ற அறிக்கைகள்')}
            </DinoHeading>
          </View>
          <DinoButton
            label={loading ? t('Refreshing...', 'புதுப்பிக்கிறது...') : t('Refresh Analytics', 'புதுப்பி')}
            variant="outline"
            onPress={() => void loadSummary()}
            disabled={loading}
          />
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {statusMsg ? <Text style={styles.successText}>{statusMsg}</Text> : null}

        {summary ? (
          <View style={styles.wrapRow}>
            <DinoBadge label={`${t('Students', 'மாணவர்கள்')}: ${summary.total_students}`} tone="green" />
            <DinoBadge label={`${t('Quizzes', 'வினாடி-வினா')}: ${summary.total_quiz_attempts}`} tone="amber" />
            <DinoBadge label={`${t('Speaking', 'பேச்சு')}: ${summary.total_speaking_attempts}`} tone="sky" />
            <DinoBadge label={`${t('Games', 'விளையாட்டு')}: ${summary.total_game_attempts}`} tone="lavender" />
            <DinoBadge label={`${t('Badges', 'பதக்கங்கள்')}: ${summary.total_badges_unlocked}`} tone="coral" />
          </View>
        ) : null}
      </DinoCard>

      {summary ? (
        <DinoCard tone="green">
          <DinoHeading style={styles.subHeading}>
            {t('Top Learners Leaderboard', 'முன்னணி மாணவர்கள்')}
          </DinoHeading>
          {summary.top_learners.length === 0 ? (
            <DinoBody>No student engagement recorded yet.</DinoBody>
          ) : (
            <View style={styles.listStack}>
              {summary.top_learners.map((learner, index) => (
                <View key={learner.student_id} style={styles.rowCard}>
                  <View style={styles.flexCol}>
                    <Text style={styles.rowTitle}>
                      #{index + 1} {learner.full_name} (Class {learner.class_level})
                    </Text>
                    <Text style={styles.rowSub}>
                      Games Played: {learner.games_played} • Badges Unlocked: {learner.badges_count}
                    </Text>
                  </View>
                  <DinoBadge label={`${learner.total_xp} XP`} tone="amber" />
                </View>
              ))}
            </View>
          )}
        </DinoCard>
      ) : null}

      {summary && summary.class_breakdown.length > 0 ? (
        <DinoCard tone="sky">
          <DinoHeading style={styles.subHeading}>
            {t('Class-wise Activity Breakdown', 'வகுப்பு வாரியான செயல்பாடு')}
          </DinoHeading>
          <View style={styles.listStack}>
            {summary.class_breakdown.map((cls) => (
              <View key={cls.class_level} style={styles.rowCard}>
                <View style={styles.flexCol}>
                  <Text style={styles.rowTitle}>
                    {cls.class_label} ({cls.students_count} registered)
                  </Text>
                  <Text style={styles.rowSub}>
                    Quizzes: {cls.quiz_attempts} • Speaking: {cls.speaking_attempts} • Games: {cls.game_attempts} • Badges: {cls.badges_unlocked}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </DinoCard>
      ) : null}

      <DinoCard tone="green">
        <View style={styles.headerRow}>
          <View style={styles.flexCol}>
            <DinoHeading style={styles.subHeading}>
              🦖 {t('Dino Shop Accessories Manager', 'டைனோ கடை அணிகலன்கள்')} ({accessories.length})
            </DinoHeading>
            <Text style={styles.rowSub}>
              {t(
                'Manage hats, crowns, glasses, scarves, T-shirts, bow ties, backpacks & costumes.',
                'தொப்பி, கிரீடம், கண்ணாடி, சட்டை மற்றும் அணிகலன்களை நிர்வகிக்கவும்.'
              )}
            </Text>
          </View>
          <DinoButton
            label={
              showAddAccessory
                ? t('Cancel', 'ரத்து')
                : `+ ${t('Add Accessory', 'புதிய பொருள்')}`
            }
            variant={showAddAccessory ? 'outline' : 'primary'}
            onPress={() => {
              if (showAddAccessory) {
                setShowAddAccessory(false);
                resetAccessoryForm();
              } else {
                resetAccessoryForm();
                setShowAddAccessory(true);
              }
            }}
          />
        </View>

        {showAddAccessory ? (
          <View style={styles.formBox}>
            <Text style={styles.rowTitle}>
              {editingAccId
                ? t(`Editing "${accTitle}" & Fit Preview`, `"${accTitle}" திருத்தம்`)
                : t('Create New Dino Accessory & Fit Preview', 'புதிய பொருள் & முன்னோட்டம்')}
            </Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
              <View
                style={{
                  backgroundColor: '#ECFDF5',
                  borderRadius: 16,
                  padding: 10,
                  borderWidth: 1.5,
                  borderColor: '#86EFAC',
                  alignItems: 'center',
                }}
              >
                <TalkingDinoAvatar
                  size="md"
                  apiUrl={apiUrl}
                  accessories={[
                    {
                      code: accCode || 'PREVIEW',
                      title: accTitle || 'Preview',
                      category: accCat,
                      icon_emoji: accEmoji || '✨',
                      visual_key: editingAccId
                        ? accessories.find((a) => a.id === editingAccId)?.visual_key || `${accCat}_custom`
                        : `${accCat}_custom`,
                      color_hex: accColorHex,
                      image_url: accImageUrl,
                      fit_config: {
                        offsetX: fitOffsetX,
                        offsetY: fitOffsetY,
                        scale: fitScale,
                        rotateDeg: fitRotate,
                      },
                    },
                  ]}
                  showControls={false}
                  showSpeechBubble={false}
                />
                <Text style={styles.rowSub}>{t('Live Mascot Preview', 'நேரடி முன்னோட்டம்')}</Text>
              </View>

              <View style={{ flex: 1, minWidth: 240, gap: 8 }}>
                <View style={styles.formRow}>
                  <TextInput
                    style={[styles.input, { flex: 1, minWidth: 120 }]}
                    editable={!editingAccId}
                    placeholder="code (e.g. crown_emerald)"
                    value={accCode}
                    onChangeText={setAccCode}
                  />
                  <TextInput
                    style={[styles.input, { flex: 1, minWidth: 150 }]}
                    placeholder={t('Title (e.g. Emerald Crown)', 'தலைப்பு')}
                    value={accTitle}
                    onChangeText={setAccTitle}
                  />
                  <TextInput
                    style={[styles.input, { width: 90 }]}
                    placeholder="Coins"
                    keyboardType="numeric"
                    value={accPrice}
                    onChangeText={setAccPrice}
                  />
                </View>

                <TextInput
                  style={styles.input}
                  placeholder={t('Short description for students', 'குறுகிய விளக்கம்')}
                  value={accDesc}
                  onChangeText={setAccDesc}
                />

                {Platform.OS === 'web' ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.rowSub}>
                      {t('Upload Custom PNG/SVG (optional):', 'படம் பதிவேற்ற (விருப்பம்):')}
                    </Text>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      disabled={uploadingImage}
                      onChange={(e: any) => {
                        const f = e?.target?.files?.[0];
                        if (f) void handleUploadImageWeb(f);
                      }}
                    />
                    {accImageUrl ? (
                      <DinoButton
                        label={t('Clear Image', 'படத்தை நீக்கு')}
                        variant="outline"
                        onPress={() => setAccImageUrl(null)}
                      />
                    ) : null}
                  </View>
                ) : null}

                {/* Fit position & scale controls */}
                <View style={styles.wrapRow}>
                  <DinoButton
                    label={`X: ${fitOffsetX > 0 ? `+${fitOffsetX}` : fitOffsetX}`}
                    variant="outline"
                    onPress={() => setFitOffsetX((v) => (v >= 20 ? -20 : v + 5))}
                  />
                  <DinoButton
                    label={`Y: ${fitOffsetY > 0 ? `+${fitOffsetY}` : fitOffsetY}`}
                    variant="outline"
                    onPress={() => setFitOffsetY((v) => (v >= 20 ? -20 : v + 5))}
                  />
                  <DinoButton
                    label={`Scale: ${fitScale.toFixed(1)}x`}
                    variant="outline"
                    onPress={() => setFitScale((v) => (v >= 1.3 ? 0.8 : Number((v + 0.1).toFixed(1))))}
                  />
                  <DinoButton
                    label={`Tilt: ${fitRotate}°`}
                    variant="outline"
                    onPress={() => setFitRotate((v) => (v >= 15 ? -15 : v + 5))}
                  />
                </View>
              </View>
            </View>

            <View style={styles.wrapRow}>
              {ACCESSORY_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  style={[styles.catChip, accCat === cat ? styles.catChipActive : null]}
                  onPress={() => setAccCat(cat)}
                >
                  <Text style={[styles.catChipText, accCat === cat ? styles.catChipTextActive : null]}>
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </View>
            <DinoButton
              label={
                saving
                  ? t('Saving...', 'சேமிக்கிறது...')
                  : editingAccId
                    ? t('Save Changes', 'மாற்றங்களைச் சேமி')
                    : t('Save Accessory', 'சேமி')
              }
              onPress={() => void handleSaveAccessoryForm()}
              disabled={saving}
            />
          </View>
        ) : null}

        <View style={styles.listStack}>
          {accessories.map((item) => (
            <View key={item.id} style={styles.rowCard}>
              <DinoAccessoryThumbnail item={item} apiUrl={apiUrl} size={40} />
              <View style={styles.flexCol}>
                <Text style={styles.rowTitle}>
                  {item.title} ({item.category})
                </Text>
                <Text style={styles.rowSub}>
                  {item.description} • {item.price_coins} {t('Coins', 'நாணயங்கள்')} •{' '}
                  {item.is_published && item.is_active
                    ? t('Published', 'வெளியிடப்பட்டது')
                    : !item.is_active
                      ? t('Disabled', 'முடக்கப்பட்டது')
                      : t('Hidden', 'மறைக்கப்பட்டது')}
                </Text>
              </View>
              <View style={styles.wrapRow}>
                <DinoButton
                  label={t('Edit', 'திருத்து')}
                  variant="outline"
                  onPress={() => startEditAccessory(item)}
                  disabled={saving}
                />
                <DinoButton
                  label={item.is_published && item.is_active ? t('Disable', 'முடக்கு') : t('Publish', 'வெளியிடு')}
                  variant={item.is_published && item.is_active ? 'outline' : 'primary'}
                  onPress={() =>
                    void handlePatchAccessory(item, {
                      is_published: !(item.is_published && item.is_active),
                      is_active: true,
                    })
                  }
                  disabled={saving}
                />
              </View>
            </View>
          ))}
        </View>
      </DinoCard>

      <DinoCard tone="lavender">
        <View style={styles.headerRow}>
          <View style={styles.flexCol}>
            <DinoHeading style={styles.subHeading}>
              🏅 {t('Rewards & Badges Catalog', 'வெகுமதிகள் & பதக்கங்கள்')} ({summary?.badges_catalog?.length ?? 0})
            </DinoHeading>
          </View>
          <DinoButton
            label={showAddReward ? t('Cancel', 'ரத்து') : `+ ${t('Add Badge', 'புதிய பதக்கம்')}`}
            variant="outline"
            onPress={() => setShowAddReward((v) => !v)}
          />
        </View>

        {showAddReward ? (
          <View style={styles.formBox}>
            <View style={styles.formRow}>
              <TextInput
                style={[styles.input, { flex: 1, minWidth: 130 }]}
                placeholder="code (e.g. grammar_ace)"
                value={rewCode}
                onChangeText={setRewCode}
              />
              <TextInput
                style={[styles.input, { flex: 1, minWidth: 160 }]}
                placeholder={t('Badge Title', 'பதக்க தலைப்பு')}
                value={rewTitle}
                onChangeText={setRewTitle}
              />
              <TextInput
                style={[styles.input, { width: 95 }]}
                placeholder="XP"
                keyboardType="numeric"
                value={rewPoints}
                onChangeText={setRewPoints}
              />
            </View>
            <TextInput
              style={styles.input}
              placeholder={t('Unlock description', 'விளக்கம்')}
              value={rewDesc}
              onChangeText={setRewDesc}
            />
            <DinoButton
              label={saving ? t('Saving...', 'சேமிக்கிறது...') : t('Create Reward Badge', 'பதக்கம் உருவாக்கு')}
              onPress={() => void handleCreateReward()}
              disabled={saving}
            />
          </View>
        ) : null}

        <View style={styles.wrapRow}>
          {(summary?.badges_catalog ?? []).map((b) => (
            <DinoBadge key={b.id} label={`🏅 ${b.title} (+${b.points_value} XP)`} tone="amber" />
          ))}
        </View>
      </DinoCard>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.lg,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
    marginBottom: spacing.sm,
  },
  flexCol: {
    flex: 1,
    minWidth: 200,
    gap: 4,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
  subHeading: {
    fontSize: 18,
    marginBottom: spacing.sm,
  },
  listStack: {
    gap: spacing.sm,
    width: '100%',
  },
  rowCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
  rowTitle: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  rowSub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  errorText: {
    ...typography.body,
    fontWeight: '700',
    color: colors.error,
    marginVertical: spacing.xs,
  },
  successText: {
    ...typography.body,
    fontWeight: '700',
    color: '#15803D',
    marginVertical: spacing.xs,
  },
  formBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: radii.md,
    padding: 12,
    gap: 10,
    marginBottom: 12,
  },
  formRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13.5,
    color: '#0F172A',
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  catChipActive: {
    backgroundColor: '#15803D',
    borderColor: '#15803D',
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  catChipTextActive: {
    color: '#FFFFFF',
  },
});
