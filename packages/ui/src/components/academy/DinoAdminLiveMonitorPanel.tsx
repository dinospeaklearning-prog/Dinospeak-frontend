/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import type { LiveChatEntry, LiveParticipantEntry } from './DinoLiveClassroomStage';

export interface AdminLiveMonitorItem {
  class_id: number;
  code: string;
  title: string;
  class_level: number;
  class_label: string;
  subject: string;
  board: string;
  chapter: string;
  topic: string;
  teacher_id?: number | null;
  teacher_code: string;
  teacher_name: string;
  teacher_photo_url?: string | null;
  status: string;
  display_status: string;
  scheduled_date_ist: string;
  start_time_ist: string;
  end_time_ist: string;
  duration_minutes: number;
  actual_started_at?: string | null;
  actual_ended_at?: string | null;
  participant_count: number;
  max_live_capacity: number;
  session_id?: number | null;
}

interface AdminLiveOverviewPayload {
  live_now: AdminLiveMonitorItem[];
  todays: AdminLiveMonitorItem[];
  upcoming: AdminLiveMonitorItem[];
  completed: AdminLiveMonitorItem[];
  cancelled: AdminLiveMonitorItem[];
}

interface AdminLiveDetailPayload {
  item: AdminLiveMonitorItem;
  participants: LiveParticipantEntry[];
  recent_messages: LiveChatEntry[];
  note: string;
}

export interface DinoAdminLiveMonitorPanelProps {
  apiUrl: string;
  adminToken: string;
  onSessionExpired?: () => void;
}

function buildPhoto(apiUrl: string, photoUrl?: string | null): string | null {
  if (!photoUrl) return null;
  if (photoUrl.startsWith('http://') || photoUrl.startsWith('https://')) return photoUrl;
  return `${apiUrl.replace(/\/+$/, '')}${photoUrl.startsWith('/') ? photoUrl : `/${photoUrl}`}`;
}

export function DinoAdminLiveMonitorPanel({
  apiUrl,
  adminToken,
  onSessionExpired,
}: DinoAdminLiveMonitorPanelProps) {
  const { t } = useLanguage();
  const [bucket, setBucket] = useState<'live_now' | 'todays' | 'upcoming' | 'completed' | 'cancelled'>('live_now');
  const [overview, setOverview] = useState<AdminLiveOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [monitorDetail, setMonitorDetail] = useState<AdminLiveDetailPayload | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [confirmEndTarget, setConfirmEndTarget] = useState<AdminLiveMonitorItem | null>(null);
  const [endReason, setEndReason] = useState('Emergency ended by administrator');
  const [ending, setEnding] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/live/overview`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        const body = (await res.json()) as AdminLiveOverviewPayload;
        setOverview(body);
      }
    } finally {
      setLoading(false);
    }
  }, [adminToken, apiUrl, onSessionExpired]);

  useEffect(() => {
    void loadOverview();
    const timer = setInterval(() => {
      void loadOverview();
    }, 6000);
    return () => clearInterval(timer);
  }, [loadOverview]);

  async function openMonitor(item: AdminLiveMonitorItem) {
    setLoadingDetail(true);
    try {
      const res = await fetch(`${apiUrl}/admin/live/${item.class_id}/monitor`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.ok) {
        setMonitorDetail((await res.json()) as AdminLiveDetailPayload);
      }
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleConfirmEmergencyEnd() {
    if (!confirmEndTarget || ending) return;
    setEnding(true);
    try {
      const res = await fetch(`${apiUrl}/admin/live/${confirmEndTarget.class_id}/emergency-end`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ reason: endReason.trim() || 'Emergency ended by administrator' }),
      });
      if (res.ok) {
        setNotice({
          ok: true,
          msg: t(
            `Emergency ended "${confirmEndTarget.title}" cleanly. Teacher & students notified.`,
            `"${confirmEndTarget.title}" வகுப்பு அவசரமாக முடிக்கப்பட்டது.`
          ),
        });
        setConfirmEndTarget(null);
        setMonitorDetail(null);
        void loadOverview();
      } else {
        const b = await res.json().catch(() => null);
        setNotice({ ok: false, msg: b?.detail || 'Could not end live class.' });
      }
    } finally {
      setEnding(false);
    }
  }

  const list = overview ? overview[bucket] : [];

  return (
    <View style={styles.root}>
      <View style={styles.headerCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            📡 {t('Admin Live Class Management & Authorized Monitoring', 'நேரலை வகுப்பு நிர்வாகம் & கண்காணிப்பு')}
          </Text>
          <Text style={styles.sub}>
            {t(
              'Monitor ongoing live sessions, actual teacher start/end times, real participant counts, and emergency end controls. Hidden camera/mic access is strictly disabled.',
              'நடைபெறும் நேரலை வகுப்புகள், பங்கேற்பாளர் எண்ணிக்கை மற்றும் அவசர முடிவுக் கட்டுப்பாடுகள்.'
            )}
          </Text>
        </View>
        <Pressable onPress={() => void loadOverview()} style={styles.refreshBtn}>
          <Text style={styles.refreshTxt}>🔄 {t('Refresh', 'புதுப்பி')}</Text>
        </Pressable>
      </View>

      {notice ? (
        <View style={[styles.noticeBar, notice.ok ? styles.noticeOk : styles.noticeErr]}>
          <Text style={{ fontWeight: '800', fontSize: 13, color: notice.ok ? '#15803D' : '#B91C1C', flex: 1 }}>
            {notice.ok ? '✅ ' : '⚠️ '}{notice.msg}
          </Text>
          <Pressable onPress={() => setNotice(null)}>
            <Text style={{ fontWeight: '900', color: '#475569' }}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {/* 5 LIVE CATEGORY TABS */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
        {[
          { k: 'live_now' as const, lbl: t('Ongoing Live', 'நடைபெறும் நேரலை'), cnt: overview?.live_now.length ?? 0, icon: '🔴' },
          { k: 'todays' as const, lbl: t("Today's Scheduled", 'இன்றைய வகுப்புகள்'), cnt: overview?.todays.length ?? 0, icon: '📅' },
          { k: 'upcoming' as const, lbl: t('Upcoming', 'வரவிருக்கும்'), cnt: overview?.upcoming.length ?? 0, icon: '🗓️' },
          { k: 'completed' as const, lbl: t('Completed', 'முடிந்தவை'), cnt: overview?.completed.length ?? 0, icon: '✅' },
          { k: 'cancelled' as const, lbl: t('Cancelled', 'ரத்து'), cnt: overview?.cancelled.length ?? 0, icon: '❌' },
        ].map((tb) => {
          const active = bucket === tb.k;
          return (
            <Pressable
              key={tb.k}
              onPress={() => setBucket(tb.k)}
              style={[styles.tabPill, active && styles.tabPillActive]}
            >
              <Text style={[styles.tabTxt, active && styles.tabTxtActive]}>
                {tb.icon} {tb.lbl} ({tb.cnt})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? <ActivityIndicator size="small" color="#16A34A" style={{ marginVertical: 14 }} /> : null}

      {list.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>
            {t('No live classes in this category', 'இந்தப் பிரிவில் வகுப்புகள் இல்லை')}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {list.map((item) => {
            const pUri = buildPhoto(apiUrl, item.teacher_photo_url);
            const isLive = item.status === 'live';
            return (
              <View key={item.class_id} style={[styles.itemCard, isLive && styles.itemCardLive]}>
                <View style={styles.itemLeft}>
                  {pUri ? (
                    <Image source={{ uri: pUri }} style={styles.photo} />
                  ) : (
                    <View style={styles.photoFallback}>
                      <Text style={{ fontSize: 18 }}>👩‍🏫</Text>
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <View style={[styles.statusBadge, isLive && { backgroundColor: '#DC2626', borderColor: '#DC2626' }]}>
                        <Text style={[styles.statusTxt, isLive && { color: '#FFFFFF' }]}>
                          {isLive ? '● LIVE NOW' : item.display_status || item.status.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.classBadge}>{item.class_label} • {item.subject}</Text>
                      <Text style={styles.boardBadge}>{item.board}</Text>
                    </View>
                    <Text style={styles.itemTitle}>{item.chapter || item.title} — {item.topic}</Text>
                    <Text style={styles.itemMeta}>
                      👩‍🏫 {item.teacher_name || 'Unassigned'} {item.teacher_code ? `(${item.teacher_code})` : ''} • 📅 {item.scheduled_date_ist || '—'} {item.start_time_ist ? `| ${item.start_time_ist}–${item.end_time_ist}` : ''}
                    </Text>
                    <Text style={styles.itemMeta}>
                      👥 {t('Active Participants:', 'பங்கேற்பாளர்:')} {item.participant_count} / {item.max_live_capacity}
                      {item.actual_started_at ? ` • ▶ Started: ${new Date(item.actual_started_at).toLocaleTimeString()}` : ''}
                      {item.actual_ended_at ? ` • ⏹ Ended: ${new Date(item.actual_ended_at).toLocaleTimeString()}` : ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.itemActions}>
                  <Pressable onPress={() => void openMonitor(item)} style={styles.monitorBtn}>
                    <Text style={styles.monitorBtnTxt}>👁️ {t('Monitor / Details', 'கண்காணி')}</Text>
                  </Pressable>
                  {isLive ? (
                    <Pressable
                      onPress={() => {
                        setEndReason('Emergency ended by administrator');
                        setConfirmEndTarget(item);
                      }}
                      style={styles.emergencyBtn}
                    >
                      <Text style={styles.emergencyBtnTxt}>🛑 {t('Emergency End', 'அவசர முடிவு')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* AUTHORIZED CLASSROOM MONITOR MODAL */}
      <Modal
        visible={Boolean(monitorDetail) || loadingDetail}
        transparent
        animationType="fade"
        onRequestClose={() => setMonitorDetail(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            {loadingDetail ? (
              <ActivityIndicator size="large" color="#16A34A" />
            ) : monitorDetail ? (
              <>
                <Text style={styles.modalTitle}>📡 {monitorDetail.item.title}</Text>
                <Text style={styles.sub}>{monitorDetail.note}</Text>
                <Text style={styles.detailRow}>
                  👩‍🏫 {monitorDetail.item.teacher_name} ({monitorDetail.item.teacher_code}) • {monitorDetail.item.class_label} ({monitorDetail.item.subject})
                </Text>
                <Text style={styles.detailRow}>
                  👥 Online Participants ({monitorDetail.participants.filter((p) => p.is_online).length}):{' '}
                  {monitorDetail.participants
                    .filter((p) => p.is_online)
                    .map((p) => p.display_name)
                    .join(', ') || 'None'}
                </Text>
                <Text style={[styles.detailRow, { marginTop: 6, fontWeight: '900' }]}>
                  💬 {t('Recent Classroom Messages', 'சமீபத்திய வகுப்பு செய்திகள்')} ({monitorDetail.recent_messages.length})
                </Text>
                <ScrollView style={{ maxHeight: 200 }} contentContainerStyle={{ gap: 6 }}>
                  {monitorDetail.recent_messages.length === 0 ? (
                    <Text style={styles.sub}>No messages sent yet.</Text>
                  ) : (
                    monitorDetail.recent_messages.map((m) => (
                      <View key={m.id} style={styles.msgChip}>
                        <Text style={{ fontSize: 12, fontWeight: '900', color: '#064E3B' }}>
                          {m.sender_name} ({m.sender_role}):
                        </Text>
                        <Text style={{ fontSize: 12.5, color: '#0F172A' }}>{m.message_text}</Text>
                      </View>
                    ))
                  )}
                </ScrollView>
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
                  {monitorDetail.item.status === 'live' ? (
                    <Pressable
                      onPress={() => {
                        setEndReason('Emergency ended by administrator');
                        setConfirmEndTarget(monitorDetail.item);
                      }}
                      style={styles.emergencyBtn}
                    >
                      <Text style={styles.emergencyBtnTxt}>🛑 {t('Emergency End', 'அவசர முடிவு')}</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => setMonitorDetail(null)} style={styles.monitorBtn}>
                    <Text style={styles.monitorBtnTxt}>{t('Close', 'மூடு')}</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* EMERGENCY END CONFIRMATION */}
      <Modal
        visible={Boolean(confirmEndTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmEndTarget(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>🛑 {t('Confirm Emergency End Class?', 'வகுப்பை அவசரமாக முடிக்கவா?')}</Text>
            <Text style={styles.detailRow}>
              {confirmEndTarget?.title} ({confirmEndTarget?.teacher_name})
            </Text>
            <TextInput
              value={endReason}
              onChangeText={setEndReason}
              placeholder={t('Reason for emergency termination...', 'காரணம்...')}
              placeholderTextColor="#64748B"
              style={styles.reasonInput}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
              <Pressable onPress={() => setConfirmEndTarget(null)} style={styles.monitorBtn}>
                <Text style={styles.monitorBtnTxt}>{t('Cancel', 'ரத்து')}</Text>
              </Pressable>
              <Pressable disabled={ending} onPress={() => void handleConfirmEmergencyEnd()} style={styles.emergencyBtn}>
                <Text style={styles.emergencyBtnTxt}>
                  {ending ? t('Ending...', 'முடிகிறது...') : t('Confirm Emergency End', 'அவசர முடிவு செய்')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  headerCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    padding: 14,
    gap: 10,
  },
  title: { fontSize: 17, fontWeight: '900', color: '#064E3B' },
  sub: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  refreshBtn: { backgroundColor: '#FFFFFF', borderRadius: radii.pill, borderWidth: 1.5, borderColor: '#16A34A', paddingHorizontal: 14, paddingVertical: 8 },
  refreshTxt: { fontSize: 12.5, fontWeight: '800', color: '#15803D' },
  noticeBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 12, borderWidth: 1.5, padding: 10 },
  noticeOk: { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' },
  noticeErr: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  tabsRow: { gap: 8, paddingVertical: 2 },
  tabPill: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#CBD5E1' },
  tabPillActive: { backgroundColor: '#064E3B', borderColor: '#064E3B' },
  tabTxt: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  tabTxtActive: { color: '#FFFFFF' },
  emptyBox: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 24, alignItems: 'center' },
  emptyTitle: { fontSize: 14.5, fontWeight: '800', color: '#64748B' },
  itemCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  itemCardLive: { borderColor: '#FCA5A5', backgroundColor: '#FFF5F5' },
  itemLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 250 },
  photo: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: '#16A34A' },
  photoFallback: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center' },
  statusBadge: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 9, paddingVertical: 2 },
  statusTxt: { fontSize: 10.5, fontWeight: '900', color: '#334155' },
  classBadge: { fontSize: 12, fontWeight: '900', color: '#4F46E5' },
  boardBadge: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  itemTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  itemMeta: { fontSize: 12, fontWeight: '600', color: '#475569' },
  itemActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  monitorBtn: { backgroundColor: '#EFF6FF', borderWidth: 1.5, borderColor: '#BFDBFE', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 8 },
  monitorBtnTxt: { fontSize: 12.5, fontWeight: '800', color: '#1D4ED8' },
  emergencyBtn: { backgroundColor: '#DC2626', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 8 },
  emergencyBtnTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.54)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modalCard: { width: '100%', maxWidth: 520, backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 2, borderColor: '#86EFAC', padding: 18, gap: 8 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#064E3B' },
  detailRow: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  msgChip: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  reasonInput: { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, color: '#0F172A' },
});
