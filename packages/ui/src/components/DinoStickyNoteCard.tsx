import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { DinoBadge } from './DinoBadge';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';

export type StickyColorTheme =
  | 'sunny_amber'
  | 'dino_green'
  | 'sky_blue'
  | 'lavender'
  | 'berry_coral';

export type NoteSectionType =
  | 'summary'
  | 'revision'
  | 'definition'
  | 'formula'
  | 'concept'
  | 'exam_qa'
  | 'mind_map'
  | 'diagram'
  | 'sticky_note';

export interface FormulaItem {
  name: string;
  expression: string;
  meaning: string;
  page_ref?: number | null;
}

export interface ExamQAItem {
  question: string;
  answer: string;
  marks?: number;
  page_ref?: number | null;
}

export interface MindMapBranch {
  topic: string;
  subpoints: string[];
}

export interface MindMapSpec {
  center: string;
  branches: MindMapBranch[];
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
}

export interface DiagramSpec {
  title: string;
  caption?: string;
  diagram_type?: string;
  nodes: DiagramNode[];
  arrows?: string[][];
}

export const STICKY_THEME_PALETTE: Record<
  StickyColorTheme,
  {
    paper: string;
    strip: string;
    border: string;
    tagBg: string;
    tagText: string;
    label: string;
  }
> = {
  sunny_amber: {
    paper: '#FFFBEB',
    strip: '#F59E0B',
    border: '#FCD34D',
    tagBg: '#FEF3C7',
    tagText: '#92400E',
    label: 'Sunny Amber',
  },
  dino_green: {
    paper: '#ECFDF5',
    strip: '#2E9E5B',
    border: '#86EFAC',
    tagBg: '#D1FAE5',
    tagText: '#14532D',
    label: 'Dino Green',
  },
  sky_blue: {
    paper: '#F0F9FF',
    strip: '#0284C7',
    border: '#7DD3FC',
    tagBg: '#E0F2FE',
    tagText: '#075985',
    label: 'Sky Blue',
  },
  lavender: {
    paper: '#F5F3FF',
    strip: '#7C3AED',
    border: '#C4B5FD',
    tagBg: '#EDE9FE',
    tagText: '#5B21B6',
    label: 'Lavender',
  },
  berry_coral: {
    paper: '#FFF1F2',
    strip: '#E11D48',
    border: '#FDA4AF',
    tagBg: '#FFE4E6',
    tagText: '#9F1239',
    label: 'Berry Coral',
  },
};

export interface DinoStickyNoteCardProps {
  noteOrder: number;
  title: string;
  summary: string;
  keywords: string[];
  definitions: string[];
  examples: string[];
  colorTheme: StickyColorTheme;
  subjectName: string;
  chapterNumber: number;
  chapterTitle: string;
  sectionType?: NoteSectionType;
  language?: string;
  sourcePages?: number[];
  formulas?: FormulaItem[];
  examQas?: ExamQAItem[];
  mindMap?: MindMapSpec | null;
  diagramSpec?: DiagramSpec | null;
  aiProvider?: string;
  approvalStatus?: 'pending_review' | 'approved' | 'rejected';
  reviewFeedback?: string | null;
  isPublished?: boolean;
  showPublishStatus?: boolean;
  footerActions?: React.ReactNode;
  style?: ViewStyle;
}

const SECTION_LABELS: Record<NoteSectionType, string> = {
  summary: 'Chapter Summary',
  revision: 'Quick Revision',
  definition: 'Key Definitions',
  formula: 'Key Formulas',
  concept: 'Concept Notes',
  exam_qa: 'Exam Q&A',
  mind_map: 'Visual Mind Map',
  diagram: 'Flow Diagram',
  sticky_note: 'Smart Sticky Note',
};

const BRANCH_COLORS = [
  { bg: '#FEF3C7', border: '#F59E0B', text: '#92400E' },
  { bg: '#DCFCE7', border: '#16A34A', text: '#14532D' },
  { bg: '#E0F2FE', border: '#0284C7', text: '#075985' },
  { bg: '#FFE4E6', border: '#E11D48', text: '#9F1239' },
];

const stickyShadow: ViewStyle = Platform.select({
  web: {
    boxShadow: '0px 8px 22px rgba(19, 42, 30, 0.09)',
  } as ViewStyle,
  ios: {
    shadowColor: '#132A1E',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  default: {
    elevation: 4,
  },
});

const handwrittenFont = Platform.select<string>({
  web: '"Comic Sans MS", "Segoe Print", "Noto Sans Tamil", cursive, sans-serif',
  default: 'sans-serif',
});

export function DinoStickyNoteCard({
  noteOrder,
  title,
  summary,
  keywords,
  definitions,
  examples,
  colorTheme,
  subjectName,
  chapterNumber,
  chapterTitle,
  sectionType = 'sticky_note',
  language,
  sourcePages = [],
  formulas = [],
  examQas = [],
  mindMap,
  diagramSpec,
  aiProvider,
  approvalStatus,
  reviewFeedback,
  isPublished,
  showPublishStatus = false,
  footerActions,
  style,
}: DinoStickyNoteCardProps) {
  const theme = STICKY_THEME_PALETTE[colorTheme] ?? STICKY_THEME_PALETTE.sunny_amber;
  const { isDesktop, isTablet } = useResponsive();
  const { t } = useLanguage();
  const isTwoCol = isDesktop || isTablet;
  const [revealedQas, setRevealedQas] = useState<Record<number, boolean>>({});

  const summarySentences = summary
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const keyPoints = summarySentences.slice(0, 4);
  const hasRightVisual =
    Boolean(diagramSpec && diagramSpec.nodes.length > 0) ||
    Boolean(mindMap && mindMap.branches.length > 0) ||
    formulas.length > 0 ||
    examples.length > 0 ||
    examQas.length > 0;

  const isGemini = Boolean(aiProvider && aiProvider.startsWith('gemini:'));

  return (
    <View
      style={[
        styles.notebookSheet,
        { borderColor: theme.border },
        stickyShadow,
        style,
      ]}
    >
      {/* Top Washi Tape & Notebook Spiral Holes */}
      <View style={[styles.topTape, { backgroundColor: theme.strip }]} />
      <View style={styles.marginLine} />

      <View style={styles.sheetInner}>
        {/* Top Meta & Handwritten Ribbon Title (Screen 8 Header) */}
        <View style={styles.headerMeta}>
          <View style={styles.metaBadges}>
            <View style={[styles.orderPill, { backgroundColor: theme.tagBg }]}>
              <Text style={[styles.orderText, { color: theme.tagText }]}>
                #{noteOrder} • {SECTION_LABELS[sectionType] ?? 'Study Note'}
              </Text>
            </View>
            <DinoLabel caption color={theme.tagText}>
              {subjectName} • Ch. {chapterNumber}: {chapterTitle}
            </DinoLabel>
            {sourcePages.length > 0 ? (
              <DinoBadge label={`📄 PDF p. ${sourcePages.join(', ')}`} tone="sky" />
            ) : null}
            {language && language !== 'english' ? (
              <DinoBadge label={language.toUpperCase()} tone="lavender" />
            ) : null}
          </View>

          <View style={styles.metaBadges}>
            {aiProvider ? (
              <DinoBadge
                label={
                  isGemini
                    ? `✨ ${aiProvider}`
                    : t('📄 Local Extractive Notes', '📄 உள்ளூர் சுருக்கக் குறிப்புகள்')
                }
                tone={isGemini ? 'lavender' : 'amber'}
              />
            ) : null}
            {showPublishStatus ? (
              <DinoBadge
                label={
                  approvalStatus === 'rejected'
                    ? t('Rejected', 'நிராகரிக்கப்பட்டது')
                    : isPublished
                      ? t('Published', 'வெளியிடப்பட்டது')
                      : approvalStatus === 'approved'
                        ? t('Approved (Draft)', 'ஒப்புதல் (வரைவு)')
                        : t('Pending Review', 'மதிப்பாய்வில்')
                }
                tone={
                  approvalStatus === 'rejected'
                    ? 'coral'
                    : isPublished
                      ? 'green'
                      : 'amber'
                }
              />
            ) : null}
          </View>
        </View>

        {reviewFeedback ? (
          <View style={styles.feedbackBanner}>
            <DinoLabel caption color={colors.error}>
              Review Note: {reviewFeedback}
            </DinoLabel>
          </View>
        ) : null}

        {/* Rainbow Ribbon Handwritten Heading */}
        <View style={[styles.ribbonTitleBox, { backgroundColor: theme.paper, borderColor: theme.border }]}>
          <DinoHeading variant="h2" color="#1E293B" style={{ fontFamily: handwrittenFont }}>
            {title}
          </DinoHeading>
        </View>

        {/* Screen 8 Split Spread: Key Points Sticky Note (Left) + Diagrams / Formulas / Mind Map (Right) */}
        <View style={[styles.spreadRow, !isTwoCol && styles.spreadCol]}>
          {/* Left Column: Yellow/Pastel Key Points + Definitions + Highlighted Keywords */}
          <View style={[styles.keyPointsSticky, { backgroundColor: theme.paper, borderColor: theme.border }]}>
            <View style={[styles.stickyPin, { backgroundColor: theme.strip }]} />
            <Text style={[styles.handwrittenSectionTitle, { color: theme.tagText, fontFamily: handwrittenFont }]}>
              📌 {t('Key Points', 'முக்கிய குறிப்புகள்')}
            </Text>

            {keyPoints.map((pt, idx) => (
              <View key={`kp-${idx}`} style={styles.checkRow}>
                <Text style={styles.checkIcon}>☑</Text>
                <Text style={[styles.inkText, { fontFamily: handwrittenFont }]}>{pt}</Text>
              </View>
            ))}

            {definitions.length > 0 ? (
              <View style={styles.defSubBox}>
                <Text style={[styles.subLabel, { color: theme.tagText }]}>
                  {t('IMPORTANT DEFINITIONS', 'முக்கிய வரையறைகள்')}
                </Text>
                {definitions.map((item, idx) => (
                  <Text key={`def-${idx}`} style={[styles.inkDefText, { fontFamily: handwrittenFont }]}>
                    • {item}
                  </Text>
                ))}
              </View>
            ) : null}

            {keywords.length > 0 ? (
              <View style={styles.keywordWrap}>
                {keywords.map((kw, index) => (
                  <View
                    key={`${kw}-${index}`}
                    style={[
                      styles.highlighterChip,
                      { backgroundColor: theme.tagBg, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.keywordText, { color: theme.tagText }]}>
                      ✦ {kw}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          {/* Right Column: Diagrams, Mind Maps, Formulas, Examples & Exam Q&As */}
          {hasRightVisual ? (
            <View style={styles.visualPanel}>
              {diagramSpec && diagramSpec.nodes.length > 0 ? (
                <View style={styles.visualCard}>
                  <Text style={[styles.visualHeading, { fontFamily: handwrittenFont }]}>
                    🧭 {diagramSpec.title}
                  </Text>
                  <View style={styles.flowWrap}>
                    {diagramSpec.nodes.map((node, idx) => {
                      const pal = BRANCH_COLORS[idx % BRANCH_COLORS.length];
                      return (
                        <React.Fragment key={node.id || idx}>
                          <View
                            style={[
                              styles.flowNode,
                              { backgroundColor: pal.bg, borderColor: pal.border },
                            ]}
                          >
                            <Text style={[styles.flowNodeTitle, { color: pal.text }]}>
                              {node.label}
                            </Text>
                            {node.sublabel ? (
                              <Text style={styles.flowNodeSub}>{node.sublabel}</Text>
                            ) : null}
                          </View>
                          {idx < diagramSpec.nodes.length - 1 ? (
                            <Text style={styles.flowArrow}>→</Text>
                          ) : null}
                        </React.Fragment>
                      );
                    })}
                  </View>
                  {diagramSpec.caption ? (
                    <DinoLabel caption color={colors.textMuted}>
                      {diagramSpec.caption}
                    </DinoLabel>
                  ) : null}
                </View>
              ) : null}

              {mindMap && mindMap.branches.length > 0 ? (
                <View style={styles.visualCard}>
                  <Text style={[styles.visualHeading, { fontFamily: handwrittenFont }]}>
                    🧠 {t('Mind Map:', 'மன வரைபடம்:')} {mindMap.center}
                  </Text>
                  <View style={styles.mindMapGrid}>
                    {mindMap.branches.map((branch, idx) => {
                      const pal = BRANCH_COLORS[idx % BRANCH_COLORS.length];
                      return (
                        <View
                          key={`${branch.topic}-${idx}`}
                          style={[
                            styles.mindBranchCard,
                            { backgroundColor: pal.bg, borderColor: pal.border },
                          ]}
                        >
                          <Text style={[styles.flowNodeTitle, { color: pal.text }]}>
                            ↳ {branch.topic}
                          </Text>
                          {branch.subpoints.map((sp, sIdx) => (
                            <Text key={sIdx} style={styles.flowNodeSub}>
                              • {sp}
                            </Text>
                          ))}
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {formulas.length > 0 ? (
                <View style={styles.formulaCard}>
                  <Text style={[styles.visualHeading, { color: '#075985', fontFamily: handwrittenFont }]}>
                    📐 {t('Key Formulas', 'முக்கிய சூத்திரங்கள்')}
                  </Text>
                  {formulas.map((f, idx) => (
                    <View key={`f-${idx}`} style={styles.formulaRow}>
                      <Text style={styles.formulaName}>{f.name}</Text>
                      <Text style={styles.formulaExpr}>{f.expression}</Text>
                      {f.meaning ? (
                        <Text style={styles.flowNodeSub}>{f.meaning}</Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}

              {examples.length > 0 ? (
                <View style={styles.visualCard}>
                  <Text style={[styles.visualHeading, { color: colors.dinoGreenDark, fontFamily: handwrittenFont }]}>
                    ★ {t('Worked Examples', 'எடுத்துக்காட்டுகள்')}
                  </Text>
                  {examples.map((ex, idx) => (
                    <Text key={`ex-${idx}`} style={[styles.inkDefText, { fontFamily: handwrittenFont }]}>
                      ★ {ex}
                    </Text>
                  ))}
                </View>
              ) : null}

              {examQas.length > 0 ? (
                <View style={styles.visualCard}>
                  <Text style={[styles.visualHeading, { color: '#5B21B6', fontFamily: handwrittenFont }]}>
                    ✍️ {t('Important Exam Questions', 'முக்கியத் தேர்வு வினாக்கள்')}
                  </Text>
                  {examQas.map((qa, idx) => {
                    const open = Boolean(revealedQas[idx]);
                    return (
                      <View key={`qa-${idx}`} style={styles.qaBox}>
                        <View style={styles.qaTopRow}>
                          <Text style={styles.qaQuestion}>
                            Q{idx + 1}. {qa.question}
                          </Text>
                          {qa.marks ? (
                            <DinoBadge label={`${qa.marks}M`} tone="lavender" />
                          ) : null}
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() =>
                            setRevealedQas((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                        >
                          <Text style={styles.qaToggleText}>
                            {open
                              ? t('Hide Answer ▲', 'பதிலை மறை ▲')
                              : t('Show Answer ▼', 'பதில் காண்க ▼')}
                          </Text>
                        </Pressable>
                        {open ? (
                          <DinoBody color={colors.textPrimary}>{qa.answer}</DinoBody>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Bottom Summary Ribbon (Screen 8 Summary Callout) */}
        <View style={styles.summaryStrip}>
          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>{t('Summary', 'சுருக்கம்')}</Text>
          </View>
          <Text style={[styles.summaryStripText, { fontFamily: handwrittenFont }]}>
            {summarySentences[0] || summary}
          </Text>
        </View>

        {footerActions ? <View style={styles.footer}>{footerActions}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notebookSheet: {
    backgroundColor: '#FFFDF7',
    borderRadius: radii.lg,
    borderWidth: 2,
    overflow: 'hidden',
    position: 'relative',
  },
  topTape: {
    height: 10,
    width: '100%',
  },
  marginLine: {
    position: 'absolute',
    top: 10,
    bottom: 0,
    left: 20,
    width: 2,
    backgroundColor: 'rgba(244, 63, 94, 0.28)',
  },
  sheetInner: {
    padding: spacing.lg,
    paddingLeft: spacing.lg + 14,
    gap: spacing.md,
  },
  headerMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    width: '100%',
    maxWidth: '100%',
  },
  metaBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flexShrink: 1,
    minWidth: 0,
  },
  orderPill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  orderText: {
    ...typography.caption,
    fontWeight: '800',
  },
  feedbackBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: radii.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.error,
  },
  ribbonTitleBox: {
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  spreadRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
    width: '100%',
    maxWidth: '100%',
  },
  spreadCol: {
    flexDirection: 'column',
  },
  keyPointsSticky: {
    flex: 1,
    minWidth: 220,
    width: '100%',
    borderRadius: radii.md,
    borderWidth: 2,
    padding: spacing.md,
    paddingTop: spacing.md + 4,
    gap: spacing.sm,
    position: 'relative',
  },
  stickyPin: {
    position: 'absolute',
    top: -1,
    alignSelf: 'center',
    width: 48,
    height: 8,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  handwrittenSectionTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  checkRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    alignItems: 'flex-start',
  },
  checkIcon: {
    fontSize: 16,
    color: colors.dinoGreenDark,
    fontWeight: '800',
    marginTop: 1,
  },
  inkText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    color: '#1E3A8A',
    fontWeight: '600',
  },
  defSubBox: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: radii.sm,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  subLabel: {
    ...typography.caption,
    fontWeight: '800',
  },
  inkDefText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#1E293B',
  },
  keywordWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    width: '100%',
  },
  highlighterChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  keywordText: {
    ...typography.caption,
    fontWeight: '800',
  },
  visualPanel: {
    flex: 1,
    minWidth: 220,
    width: '100%',
    gap: spacing.sm,
  },
  visualCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: spacing.md,
    gap: spacing.sm,
  },
  formulaCard: {
    backgroundColor: '#F0F9FF',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#7DD3FC',
    padding: spacing.md,
    gap: spacing.xs + 2,
  },
  formulaRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    padding: spacing.sm,
    gap: 2,
  },
  formulaName: {
    ...typography.caption,
    fontWeight: '800',
    color: '#0369A1',
  },
  formulaExpr: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  visualHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  flowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs + 2,
    width: '100%',
  },
  flowNode: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.md,
    borderWidth: 1.5,
    minWidth: 96,
  },
  flowNodeTitle: {
    ...typography.caption,
    fontWeight: '800',
  },
  flowNodeSub: {
    fontSize: 12,
    color: '#334155',
  },
  flowArrow: {
    fontSize: 18,
    fontWeight: '800',
    color: '#64748B',
  },
  mindMapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    width: '100%',
  },
  mindBranchCard: {
    flexGrow: 1,
    minWidth: 130,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1.5,
    gap: 2,
  },
  qaBox: {
    backgroundColor: '#FAF5FF',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: '#DDD6FE',
    padding: spacing.sm,
    gap: spacing.xs,
  },
  qaTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  qaQuestion: {
    flex: 1,
    ...typography.label,
    fontWeight: '700',
    color: '#1E293B',
  },
  qaToggleText: {
    ...typography.caption,
    fontWeight: '800',
    color: '#6D28D9',
  },
  summaryStrip: {
    backgroundColor: '#EEF2FF',
    borderColor: '#A5B4FC',
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  summaryPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#C7D2FE',
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  summaryPillText: {
    ...typography.caption,
    fontWeight: '800',
    color: '#312E81',
  },
  summaryStripText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#1E1B4B',
    fontWeight: '600',
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(19, 42, 30, 0.08)',
    paddingTop: spacing.md,
  },
});
