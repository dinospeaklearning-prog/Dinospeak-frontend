/// <reference path="../assets.d.ts" />
import React, { useEffect, useMemo, useState } from 'react';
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
import dinoTeacherPointing from '../assets/dino-teacher-pointing.webp';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { radii } from '../theme/tokens';
import type { AdminTeacherSummary } from './DinoAdminTeachersPanel';
import type { TeacherAssignedClassItem } from './teacher/DinoTeacherPortalScreen';

export interface DinoAdminAssignClassModalProps {
  visible: boolean;
  mode: 'create' | 'edit' | 'reschedule';
  apiUrl: string;
  authToken: string;
  teachers: AdminTeacherSummary[];
  lockedTeacher?: AdminTeacherSummary | null;
  initialClass?: TeacherAssignedClassItem | null;
  availableSubjects?: string[];
  availableBoards?: string[];
  onClose: () => void;
  onSuccess: (saved: TeacherAssignedClassItem, message: string) => void;
  onSessionExpired: () => void;
}

const DEFAULT_SUBJECTS = [
  'English',
  'Tamil',
  'Mathematics',
  'Science',
  'Social Science',
  'Environmental Studies (EVS)',
  'Computer Science',
  'Physics',
  'Chemistry',
  'Biology',
  'Hindi',
];

const DEFAULT_BOARDS = ['Tamil Nadu State Board', 'CBSE', 'ICSE'];

function buildPhotoUri(apiUrl: string, photoUrl?: string | null): string | null {
  if (!photoUrl) return null;
  if (photoUrl.startsWith('http://') || photoUrl.startsWith('https://')) return photoUrl;
  return `${apiUrl.replace(/\/+$/, '')}${photoUrl.startsWith('/') ? photoUrl : `/${photoUrl}`}`;
}

function getTodayIstDateString(offsetDays = 0): string {
  const now = new Date();
  // Shift to Asia/Kolkata (+05:30) safely
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600 * 1000 + offsetDays * 86400000);
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, '0');
  const d = String(ist.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function to24hTime(time12or24?: string | null, fallback = '10:00'): string {
  if (!time12or24) return fallback;
  const clean = time12or24.trim().toUpperCase();
  const m24 = clean.match(/^(\d{2}):(\d{2})$/);
  if (m24) return `${m24[1]}:${m24[2]}`;
  const m12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (!m12) return fallback;
  let hh = parseInt(m12[1], 10);
  const mm = m12[2];
  const mer = m12[3];
  if (mer === 'AM' && hh === 12) hh = 0;
  if (mer === 'PM' && hh < 12) hh += 12;
  return `${String(hh).padStart(2, '0')}:${mm}`;
}

function computeDurationLabel(
  startHHMM: string,
  endHHMM: string,
  t: (en: string, ta: string) => string
): { valid: boolean; minutes: number; label: string } {
  const ms = startHHMM.trim().match(/^(\d{2}):(\d{2})$/);
  const me = endHHMM.trim().match(/^(\d{2}):(\d{2})$/);
  if (!ms || !me) {
    return { valid: false, minutes: 0, label: t('Auto-calculated', 'தானாக கணக்கிடப்படும்') };
  }
  const sMin = parseInt(ms[1], 10) * 60 + parseInt(ms[2], 10);
  const eMin = parseInt(me[1], 10) * 60 + parseInt(me[2], 10);
  if (
    parseInt(ms[1], 10) > 23 ||
    parseInt(ms[2], 10) > 59 ||
    parseInt(me[1], 10) > 23 ||
    parseInt(me[2], 10) > 59 ||
    eMin <= sMin
  ) {
    return { valid: false, minutes: 0, label: t('End time > Start time', 'முடிவு நேரம் அதிகமாக இருக்க வேண்டும்') };
  }
  const diff = eMin - sMin;
  if (diff === 60) return { valid: true, minutes: diff, label: t('1 Hour (60 min)', '1 மணி நேரம் (60 நிமிடம்)') };
  return { valid: true, minutes: diff, label: `${diff} ${t('min', 'நிமிடம்')}` };
}

function teacherInitials(name?: string): string {
  const parts = (name || 'T').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DinoAdminAssignClassModal({
  visible,
  mode,
  apiUrl,
  authToken,
  teachers,
  lockedTeacher,
  initialClass,
  availableSubjects,
  availableBoards,
  onClose,
  onSuccess,
  onSessionExpired,
}: DinoAdminAssignClassModalProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const isCompact = width < 640;

  const activeTeachers = useMemo(
    () => teachers.filter((tch) => tch.is_active),
    [teachers]
  );

  const [selectedTeacherId, setSelectedTeacherId] = useState<number | null>(null);
  const [subject, setSubject] = useState('English');
  const [classLevel, setClassLevel] = useState<number>(8);
  const [board, setBoard] = useState('Tamil Nadu State Board');
  const [medium, setMedium] = useState<'en' | 'ta' | 'both'>('en');
  const [chapter, setChapter] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [classType, setClassType] = useState<'live' | 'recorded'>('live');
  const [scheduledDate, setScheduledDate] = useState(getTodayIstDateString(0));
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('16:45');
  const [maxParticipants, setMaxParticipants] = useState('40');
  const [publishChoice, setPublishChoice] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [openPicker, setOpenPicker] = useState<
    null | 'teacher' | 'subject' | 'class' | 'board' | 'medium' | 'type'
  >(null);

  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    setOpenPicker(null);

    const targetTeacher =
      lockedTeacher ||
      (initialClass?.teacher_id
        ? teachers.find((x) => x.id === initialClass.teacher_id) || null
        : null) ||
      activeTeachers[0] ||
      teachers[0] ||
      null;

    if (initialClass && (mode === 'edit' || mode === 'reschedule')) {
      setSelectedTeacherId(initialClass.teacher_id ?? targetTeacher?.id ?? null);
      setSubject(initialClass.subject || targetTeacher?.subject_specialty || 'English');
      setClassLevel(initialClass.class_level || targetTeacher?.eligible_classes?.[0] || 8);
      setBoard(initialClass.board || targetTeacher?.board_preference || 'Tamil Nadu State Board');
      const lang = (initialClass.language || 'en').toLowerCase();
      setMedium(lang === 'ta' || lang === 'both' ? lang : 'en');
      setChapter(initialClass.chapter || '');
      setTopic(initialClass.topic || '');
      setDescription(initialClass.description || '');
      setClassType(initialClass.class_type === 'recorded' ? 'recorded' : 'live');
      setScheduledDate(initialClass.scheduled_date_ist || getTodayIstDateString(0));
      setStartTime(to24hTime(initialClass.start_time_ist, '16:00'));
      setEndTime(to24hTime(initialClass.end_time_ist, '16:45'));
      setMaxParticipants(String(initialClass.max_participants ?? 40));
      setPublishChoice(Boolean(initialClass.is_published ?? true));
    } else {
      setSelectedTeacherId(targetTeacher?.id ?? null);
      setSubject(targetTeacher?.subject_specialty || 'English');
      setClassLevel(targetTeacher?.eligible_classes?.[0] || 8);
      setBoard(targetTeacher?.board_preference || 'Tamil Nadu State Board');
      setMedium(targetTeacher?.preferred_language === 'ta' ? 'ta' : 'en');
      setChapter('');
      setTopic('');
      setDescription('');
      setClassType('live');
      setScheduledDate(getTodayIstDateString(0));
      setStartTime('16:00');
      setEndTime('16:45');
      setMaxParticipants('40');
      setPublishChoice(true);
    }
  }, [visible, mode, lockedTeacher, initialClass, teachers, activeTeachers]);

  const currentTeacher = useMemo(
    () =>
      lockedTeacher ||
      teachers.find((x) => x.id === selectedTeacherId) ||
      null,
    [lockedTeacher, teachers, selectedTeacherId]
  );

  function handleSelectTeacher(tch: AdminTeacherSummary) {
    setSelectedTeacherId(tch.id);
    if (tch.subject_specialty) setSubject(tch.subject_specialty);
    if (tch.eligible_classes && tch.eligible_classes.length > 0) {
      setClassLevel(tch.eligible_classes[0]);
    }
    if (tch.board_preference) setBoard(tch.board_preference);
    if (tch.preferred_language === 'ta' || tch.preferred_language === 'en') {
      setMedium(tch.preferred_language);
    }
    setOpenPicker(null);
  }

  const durationInfo = computeDurationLabel(startTime, endTime, t);
  const teacherPhotoUri = buildPhotoUri(apiUrl, currentTeacher?.photo_url);

  const subjectChoices = useMemo(() => {
    const base = new Set([...(availableSubjects || []), ...DEFAULT_SUBJECTS]);
    if (currentTeacher?.subject_specialty) base.add(currentTeacher.subject_specialty);
    return Array.from(base);
  }, [availableSubjects, currentTeacher]);

  const boardChoices = useMemo(() => {
    const base = new Set([...(availableBoards || []), ...DEFAULT_BOARDS]);
    if (currentTeacher?.board_preference) base.add(currentTeacher.board_preference);
    return Array.from(base);
  }, [availableBoards, currentTeacher]);

  const classChoices = useMemo(() => {
    if (currentTeacher?.eligible_classes && currentTeacher.eligible_classes.length > 0) {
      return [...currentTeacher.eligible_classes].sort((a, b) => a - b);
    }
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  }, [currentTeacher]);

  async function handleSubmit(publishFlag: boolean) {
    if (submitting) return;
    setErrorMsg(null);

    if (!currentTeacher) {
      setErrorMsg(t('Please select an active teacher.', 'தயவுசெய்து செயலில் உள்ள ஆசிரியரைத் தேர்ந்தெடுக்கவும்.'));
      return;
    }
    if (!chapter.trim() || !topic.trim() || !description.trim()) {
      setErrorMsg(
        t(
          'Chapter, Topic, and Class Description are required.',
          'பாடம், தலைப்பு மற்றும் வகுப்பு விளக்கம் அவசியம்.'
        )
      );
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate.trim())) {
      setErrorMsg(t('Date must be in YYYY-MM-DD format.', 'தேதி YYYY-MM-DD வடிவத்தில் இருக்க வேண்டும்.'));
      return;
    }
    if (!durationInfo.valid) {
      setErrorMsg(
        t(
          'Provide valid 24-hour Start and End times where End Time is later than Start Time.',
          'சரியான தொடக்க மற்றும் முடிவு நேரத்தை (HH:MM) உள்ளிடவும்.'
        )
      );
      return;
    }
    const maxP = parseInt(maxParticipants, 10);
    if (Number.isNaN(maxP) || maxP < 1 || maxP > 500) {
      setErrorMsg(t('Maximum Participants must be between 1 and 500.', 'அதிகபட்ச மாணவர்கள் 1 முதல் 500 வரை இருக்க வேண்டும்.'));
      return;
    }

    setSubmitting(true);
    try {
      const isEditing = (mode === 'edit' || mode === 'reschedule') && initialClass?.id;
      const endpoint = isEditing
        ? `${apiUrl}/admin/scheduling/${initialClass.id}`
        : `${apiUrl}/admin/scheduling`;
      const res = await fetch(endpoint, {
        method: isEditing ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          teacher_id: currentTeacher.id,
          class_level: classLevel,
          subject: subject.trim(),
          board: board.trim(),
          language: medium,
          chapter: chapter.trim(),
          topic: topic.trim(),
          description: description.trim(),
          class_type: classType,
          scheduled_date: scheduledDate.trim(),
          start_time: startTime.trim(),
          end_time: endTime.trim(),
          max_participants: maxP,
          publish: publishFlag,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(
          body?.detail ||
            body?.error?.message ||
            t('Could not save class schedule.', 'வகுப்பு அட்டவணையை சேமிக்க முடியவில்லை.')
        );
        return;
      }
      const saved: TeacherAssignedClassItem = body?.scheduled_class;
      const okMsg = isEditing
        ? mode === 'reschedule'
          ? t('Class rescheduled and synced successfully!', 'வகுப்பு நேரம் மாற்றப்பட்டு ஒத்திசைக்கப்பட்டது!')
          : t('Class details updated successfully!', 'வகுப்பு விவரங்கள் புதுப்பிக்கப்பட்டன!')
        : publishFlag
          ? t('Class assigned & published to Teacher Portal!', 'வகுப்பு ஒதுக்கப்பட்டு ஆசிரியர் தளத்தில் வெளியிடப்பட்டது!')
          : t('Class saved as Draft cleanly.', 'வகுப்பு வரைவாக சேமிக்கப்பட்டது.');
      onSuccess(saved, okMsg);
    } catch {
      setErrorMsg(t('Network error communicating with backend.', 'சேவையகத்துடன் இணைப்பதில் பிழை.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          {/* HEADER BANNER */}
          <View style={styles.headerBanner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <Text style={{ fontSize: 24 }}>
                {mode === 'reschedule' ? '🗓️' : mode === 'edit' ? '✏️' : '📅'}
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle}>
                  {mode === 'reschedule'
                    ? t('Reschedule Assigned Class', 'வகுப்பு நேரத்தை மாற்று')
                    : mode === 'edit'
                      ? t('Edit Scheduled Class', 'வகுப்பு விவரத்தைத் திருத்து')
                      : t('Assign Class', 'வகுப்பை ஒதுக்கு')}
                </Text>
                <Text style={styles.headerSub}>
                  {t(
                    'Allot class, schedule time (IST) & sync with Teacher Portal',
                    'வகுப்பு மற்றும் நேரத்தை (IST) ஒதுக்கி ஆசிரியர் தளத்துடன் இணைக்கவும்'
                  )}
                </Text>
              </View>
            </View>
            <Image
              source={dinoTeacherPointing}
              style={styles.headerDino}
              resizeMode="contain"
              accessibilityLabel="DinoSpeak Teacher Mascot"
            />
            <Pressable onPress={onClose} style={styles.closeXBtn}>
              <Text style={styles.closeXText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.bodyInner}>
            {/* TEACHER PROFILE SUMMARY STRIP (Reference Image 1) */}
            <View style={styles.teacherStripCard}>
              {teacherPhotoUri ? (
                <Image source={{ uri: teacherPhotoUri }} style={styles.teacherPhoto} resizeMode="cover" />
              ) : (
                <View style={styles.teacherAvatarCircle}>
                  <Text style={styles.teacherAvatarText}>{teacherInitials(currentTeacher?.full_name)}</Text>
                </View>
              )}
              <View style={[styles.teacherStripCols, isCompact && { flexDirection: 'column', gap: 6 }]}>
                <View style={styles.stripCol}>
                  <Text style={styles.stripLabel}>👤 {t('Teacher Name', 'ஆசிரியர் பெயர்')}</Text>
                  <Text style={styles.stripVal}>{currentTeacher?.full_name || '—'}</Text>
                </View>
                <View style={styles.stripCol}>
                  <Text style={styles.stripLabel}>🆔 {t('Teacher ID', 'ஆசிரியர் எண்')}</Text>
                  <Text style={styles.stripVal}>{currentTeacher?.teacher_code || '—'}</Text>
                </View>
                <View style={styles.stripCol}>
                  <Text style={styles.stripLabel}>📚 {t('Subject & Eligible', 'பாடம் மற்றும் தகுதி')}</Text>
                  <Text style={styles.stripVal} numberOfLines={1}>
                    {currentTeacher
                      ? `${currentTeacher.subject_specialty} • ${currentTeacher.eligible_classes_label}`
                      : '—'}
                  </Text>
                </View>
              </View>
            </View>

            {errorMsg ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>⚠️ {errorMsg}</Text>
              </View>
            ) : null}

            {/* ROW 1: Teacher, Teacher ID, Subject, Class */}
            <View style={[styles.formRow, isCompact && styles.formRowCol]}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>
                  👤 {t('Teacher Name', 'ஆசிரியர் பெயர்')} <Text style={styles.req}>*</Text>
                </Text>
                {lockedTeacher || mode !== 'create' ? (
                  <View style={styles.readOnlyField}>
                    <Text style={styles.readOnlyText}>{currentTeacher?.full_name || '—'}</Text>
                  </View>
                ) : (
                  <View style={{ position: 'relative' }}>
                    <Pressable
                      onPress={() => setOpenPicker((p) => (p === 'teacher' ? null : 'teacher'))}
                      style={styles.selectBox}
                    >
                      <Text style={styles.selectBoxText} numberOfLines={1}>
                        {currentTeacher ? `${currentTeacher.full_name} (${currentTeacher.teacher_code})` : t('Select Teacher', 'ஆசிரியரைத் தேர்ந்தெடு')}
                      </Text>
                      <Text style={styles.chev}>▾</Text>
                    </Pressable>
                    {openPicker === 'teacher' ? (
                      <View style={styles.pickerMenu}>
                        {activeTeachers.map((tch) => (
                          <Pressable
                            key={tch.id}
                            onPress={() => handleSelectTeacher(tch)}
                            style={styles.pickerItem}
                          >
                            <Text style={styles.pickerItemText}>
                              {tch.full_name} ({tch.teacher_code}) — {tch.subject_specialty}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                )}
              </View>

              <View style={[styles.fieldCol, { maxWidth: isCompact ? '100%' : 150 }]}>
                <Text style={styles.fieldLabel}>
                  🆔 {t('Teacher ID', 'ஆசிரியர் எண்')}
                </Text>
                <View style={styles.readOnlyField}>
                  <Text style={styles.readOnlyText}>{currentTeacher?.teacher_code || 'Auto-filled'}</Text>
                </View>
              </View>

              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>
                  📚 {t('Subject', 'பாடம்')} <Text style={styles.req}>*</Text>
                </Text>
                <View style={{ position: 'relative' }}>
                  <Pressable
                    onPress={() => setOpenPicker((p) => (p === 'subject' ? null : 'subject'))}
                    style={styles.selectBox}
                  >
                    <Text style={styles.selectBoxText} numberOfLines={1}>
                      {subject}
                    </Text>
                    <Text style={styles.chev}>▾</Text>
                  </Pressable>
                  {openPicker === 'subject' ? (
                    <View style={styles.pickerMenu}>
                      {subjectChoices.map((sub) => (
                        <Pressable
                          key={sub}
                          onPress={() => {
                            setSubject(sub);
                            setOpenPicker(null);
                          }}
                          style={styles.pickerItem}
                        >
                          <Text style={styles.pickerItemText}>{sub}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>

              <View style={[styles.fieldCol, { maxWidth: isCompact ? '100%' : 160 }]}>
                <Text style={styles.fieldLabel}>
                  🎓 {t('Class', 'வகுப்பு')} <Text style={styles.req}>*</Text>
                </Text>
                <View style={{ position: 'relative' }}>
                  <Pressable
                    onPress={() => setOpenPicker((p) => (p === 'class' ? null : 'class'))}
                    style={styles.selectBox}
                  >
                    <Text style={styles.selectBoxText}>{t(`Class ${classLevel}`, `வகுப்பு ${classLevel}`)}</Text>
                    <Text style={styles.chev}>▾</Text>
                  </Pressable>
                  {openPicker === 'class' ? (
                    <View style={styles.pickerMenu}>
                      {classChoices.map((lv) => (
                        <Pressable
                          key={lv}
                          onPress={() => {
                            setClassLevel(lv);
                            setOpenPicker(null);
                          }}
                          style={styles.pickerItem}
                        >
                          <Text style={styles.pickerItemText}>{t(`Class ${lv}`, `வகுப்பு ${lv}`)}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {/* ROW 2: Education Board & Medium */}
            <View style={[styles.formRow, isCompact && styles.formRowCol]}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>
                  🏛️ {t('Education Board', 'கல்வி வாரியம்')} <Text style={styles.req}>*</Text>
                </Text>
                <View style={{ position: 'relative' }}>
                  <Pressable
                    onPress={() => setOpenPicker((p) => (p === 'board' ? null : 'board'))}
                    style={styles.selectBox}
                  >
                    <Text style={styles.selectBoxText}>{board}</Text>
                    <Text style={styles.chev}>▾</Text>
                  </Pressable>
                  {openPicker === 'board' ? (
                    <View style={styles.pickerMenu}>
                      {boardChoices.map((b) => (
                        <Pressable
                          key={b}
                          onPress={() => {
                            setBoard(b);
                            setOpenPicker(null);
                          }}
                          style={styles.pickerItem}
                        >
                          <Text style={styles.pickerItemText}>{b}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>

              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>
                  🌐 {t('Medium', 'பயிற்று மொழி')} <Text style={styles.req}>*</Text>
                </Text>
                <View style={{ position: 'relative' }}>
                  <Pressable
                    onPress={() => setOpenPicker((p) => (p === 'medium' ? null : 'medium'))}
                    style={styles.selectBox}
                  >
                    <Text style={styles.selectBoxText}>
                      {medium === 'ta'
                        ? t('Tamil', 'தமிழ்')
                        : medium === 'both'
                          ? t('Bilingual (English & Tamil)', 'இருமொழி (English & தமிழ்)')
                          : t('English', 'ஆங்கிலம்')}
                    </Text>
                    <Text style={styles.chev}>▾</Text>
                  </Pressable>
                  {openPicker === 'medium' ? (
                    <View style={styles.pickerMenu}>
                      {[
                        { k: 'en' as const, lbl: t('English', 'ஆங்கிலம்') },
                        { k: 'ta' as const, lbl: t('Tamil', 'தமிழ்') },
                        { k: 'both' as const, lbl: t('Bilingual (English & Tamil)', 'இருமொழி') },
                      ].map((opt) => (
                        <Pressable
                          key={opt.k}
                          onPress={() => {
                            setMedium(opt.k);
                            setOpenPicker(null);
                          }}
                          style={styles.pickerItem}
                        >
                          <Text style={styles.pickerItemText}>{opt.lbl}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {/* ROW 3: Chapter or Lesson Name & Topic */}
            <View style={[styles.formRow, isCompact && styles.formRowCol]}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>
                  📖 {t('Chapter or Lesson Name', 'அத்தியாயம் / பாடம்')} <Text style={styles.req}>*</Text>
                </Text>
                <TextInput
                  value={chapter}
                  onChangeText={setChapter}
                  placeholder={t('e.g., Unit 1 Prose – His First Flight', 'எ.கா., பாடம் 1')}
                  placeholderTextColor="#94A3B8"
                  style={styles.textInput}
                />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>
                  🎯 {t('Topic', 'தலைப்பு')} <Text style={styles.req}>*</Text>
                </Text>
                <TextInput
                  value={topic}
                  onChangeText={setTopic}
                  placeholder={t('e.g., Reading Comprehension & Tenses', 'தலைப்பை உள்ளிடவும்')}
                  placeholderTextColor="#94A3B8"
                  style={styles.textInput}
                />
              </View>
            </View>

            {/* ROW 4: Description */}
            <View style={styles.fieldCol}>
              <Text style={styles.fieldLabel}>
                📝 {t('Class Description', 'வகுப்பு விளக்கம்')} <Text style={styles.req}>*</Text>
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={2}
                placeholder={t(
                  'Enter learning objectives and notes for the class...',
                  'வகுப்பு குறிப்புகள் மற்றும் கற்றல் நோக்கங்களை உள்ளிடவும்...'
                )}
                placeholderTextColor="#94A3B8"
                style={[styles.textInput, { minHeight: 58, textAlignVertical: 'top' }]}
              />
            </View>

            {/* ROW 5: Class Type, Date, Start Time, End Time, Duration */}
            <View style={[styles.formRow, isCompact && styles.formRowCol]}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>
                  🖥️ {t('Class Type', 'வகுப்பு வகை')} <Text style={styles.req}>*</Text>
                </Text>
                <View style={{ position: 'relative' }}>
                  <Pressable
                    onPress={() => setOpenPicker((p) => (p === 'type' ? null : 'type'))}
                    style={styles.selectBox}
                  >
                    <Text style={styles.selectBoxText}>
                      {classType === 'recorded'
                        ? t('Recorded Class', 'பதிவு வகுப்பு')
                        : t('Live Class', 'நேரலை வகுப்பு')}
                    </Text>
                    <Text style={styles.chev}>▾</Text>
                  </Pressable>
                  {openPicker === 'type' ? (
                    <View style={styles.pickerMenu}>
                      <Pressable
                        onPress={() => {
                          setClassType('live');
                          setOpenPicker(null);
                        }}
                        style={styles.pickerItem}
                      >
                        <Text style={styles.pickerItemText}>{t('Live Class', 'நேரலை வகுப்பு')}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setClassType('recorded');
                          setOpenPicker(null);
                        }}
                        style={styles.pickerItem}
                      >
                        <Text style={styles.pickerItemText}>{t('Recorded Class', 'பதிவு வகுப்பு')}</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>

              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>
                  📅 {t('Date (IST YYYY-MM-DD)', 'தேதி (YYYY-MM-DD)')} <Text style={styles.req}>*</Text>
                </Text>
                <TextInput
                  value={scheduledDate}
                  onChangeText={setScheduledDate}
                  placeholder="2026-12-22"
                  placeholderTextColor="#94A3B8"
                  style={styles.textInput}
                />
                <View style={styles.quickChipsRow}>
                  <Pressable
                    onPress={() => setScheduledDate(getTodayIstDateString(0))}
                    style={styles.quickChip}
                  >
                    <Text style={styles.quickChipText}>{t('Today', 'இன்று')}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setScheduledDate(getTodayIstDateString(1))}
                    style={styles.quickChip}
                  >
                    <Text style={styles.quickChipText}>{t('Tomorrow', 'நாளை')}</Text>
                  </Pressable>
                </View>
              </View>

              <View style={[styles.fieldCol, { maxWidth: isCompact ? '100%' : 120 }]}>
                <Text style={styles.fieldLabel}>
                  🕒 {t('Start (24h)', 'தொடக்கம்')} <Text style={styles.req}>*</Text>
                </Text>
                <TextInput
                  value={startTime}
                  onChangeText={setStartTime}
                  placeholder="16:00"
                  placeholderTextColor="#94A3B8"
                  style={styles.textInput}
                />
              </View>

              <View style={[styles.fieldCol, { maxWidth: isCompact ? '100%' : 120 }]}>
                <Text style={styles.fieldLabel}>
                  🕔 {t('End (24h)', 'முடிவு')} <Text style={styles.req}>*</Text>
                </Text>
                <TextInput
                  value={endTime}
                  onChangeText={setEndTime}
                  placeholder="16:45"
                  placeholderTextColor="#94A3B8"
                  style={styles.textInput}
                />
              </View>

              <View style={[styles.fieldCol, { maxWidth: isCompact ? '100%' : 140 }]}>
                <Text style={styles.fieldLabel}>⏳ {t('Duration', 'கால அளவு')}</Text>
                <View style={styles.readOnlyField}>
                  <Text
                    style={[
                      styles.readOnlyText,
                      !durationInfo.valid && { color: '#DC2626' },
                    ]}
                  >
                    {durationInfo.label}
                  </Text>
                </View>
              </View>
            </View>

            {/* ROW 6: Max Participants & Publish Status */}
            <View style={[styles.formRow, isCompact && styles.formRowCol]}>
              <View style={[styles.fieldCol, { maxWidth: isCompact ? '100%' : 240 }]}>
                <Text style={styles.fieldLabel}>
                  👥 {t('Maximum Participants', 'அதிகபட்ச மாணவர்கள்')} <Text style={styles.req}>*</Text>
                </Text>
                <TextInput
                  value={maxParticipants}
                  onChangeText={setMaxParticipants}
                  keyboardType="numeric"
                  placeholder="40"
                  placeholderTextColor="#94A3B8"
                  style={styles.textInput}
                />
              </View>

              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>
                  🟢 {t('Publish Status', 'வெளியீட்டு நிலை')} <Text style={styles.req}>*</Text>
                </Text>
                <View style={styles.radioRow}>
                  <Pressable
                    onPress={() => setPublishChoice(true)}
                    style={[
                      styles.radioPill,
                      publishChoice && styles.radioPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.radioPillText,
                        publishChoice && styles.radioPillTextActive,
                      ]}
                    >
                      {publishChoice ? '◉ ' : '○ '}
                      {t('Publish (Visible to Teacher)', 'வெளியிடு (ஆசிரியருக்குத் தெரியும்)')}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setPublishChoice(false)}
                    style={[
                      styles.radioPill,
                      !publishChoice && styles.radioPillDraftActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.radioPillText,
                        !publishChoice && styles.radioPillDraftText,
                      ]}
                    >
                      {!publishChoice ? '◉ ' : '○ '}
                      {t('Draft (Not Published)', 'வரைவு (வெளியிடப்படவில்லை)')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* FOOTER BUTTONS (Save Draft, Assign & Publish, Cancel) */}
          <View style={styles.footerRow}>
            <Pressable
              disabled={submitting}
              onPress={() => void handleSubmit(false)}
              style={styles.draftBtn}
            >
              <Text style={styles.draftBtnText}>
                📄 {t('Save Draft', 'வரைவாக சேமி')}
              </Text>
            </Pressable>

            <Pressable
              disabled={submitting}
              onPress={() => void handleSubmit(publishChoice)}
              style={styles.publishBtn}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.publishBtnText}>
                  ✈️{' '}
                  {mode !== 'create'
                    ? publishChoice
                      ? t('Update & Publish', 'புதுப்பித்து வெளியிடு')
                      : t('Save Changes', 'மாற்றங்களை சேமி')
                    : publishChoice
                      ? t('Assign & Publish', 'ஒதுக்கி வெளியிடு')
                      : t('Save as Draft', 'வரைவாக சேமி')}
                </Text>
              )}
            </Pressable>

            <Pressable disabled={submitting} onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelBtnText}>✖️ {t('Cancel', 'ரத்து')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 78, 59, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  modalCard: {
    width: '100%',
    maxWidth: 920,
    maxHeight: '94%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#86EFAC',
    overflow: 'hidden',
  },
  headerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: '#BBF7D0',
    gap: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#064E3B',
  },
  headerSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#15803D',
  },
  headerDino: {
    width: 54,
    height: 54,
  },
  closeXBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  closeXText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#334155',
  },
  bodyScroll: {
    flex: 1,
  },
  bodyInner: {
    padding: 16,
    gap: 14,
  },
  teacherStripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#F0FDF4',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
  },
  teacherPhoto: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: '#16A34A',
  },
  teacherAvatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  teacherAvatarText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  teacherStripCols: {
    flex: 1,
    flexDirection: 'row',
    gap: 16,
  },
  stripCol: {
    flex: 1,
  },
  stripLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803D',
  },
  stripVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 10,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#B91C1C',
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
    zIndex: 10,
  },
  formRowCol: {
    flexDirection: 'column',
  },
  fieldCol: {
    flex: 1,
    gap: 5,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  req: {
    color: '#DC2626',
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0F172A',
  },
  readOnlyField: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  readOnlyText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  selectBoxText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
    flex: 1,
  },
  chev: {
    fontSize: 12,
    color: '#64748B',
    marginLeft: 6,
  },
  pickerMenu: {
    position: 'absolute',
    top: 42,
    left: 0,
    right: 0,
    maxHeight: 210,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    paddingVertical: 4,
    zIndex: 80,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 8,
  },
  pickerItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pickerItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  quickChipsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  quickChip: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  radioRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  radioPill: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  radioPillActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  radioPillDraftActive: {
    backgroundColor: '#F3E8FF',
    borderColor: '#7C3AED',
  },
  radioPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  radioPillTextActive: {
    color: '#15803D',
    fontWeight: '900',
  },
  radioPillDraftText: {
    color: '#6D28D9',
    fontWeight: '900',
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1.5,
    borderTopColor: '#E2E8F0',
  },
  draftBtn: {
    backgroundColor: '#EDE9FE',
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  draftBtnText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#5B21B6',
  },
  publishBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  publishBtnText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  cancelBtn: {
    backgroundColor: '#FFE4E6',
    borderWidth: 1.5,
    borderColor: '#FDA4AF',
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#BE123C',
  },
});
