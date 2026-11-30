import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ResizeMode, Video } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { learningService } from '@/api/services';
import { Badge } from '@/components/Badge';
import { DemoBanner } from '@/components/DemoBanner';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';
import type { Lesson } from '@/types/domain';

export default function LessonViewerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { t, isRTL, pick } = useI18n();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const align = isRTL ? 'right' : 'left';

  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(true);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [questionText, setQuestionText] = useState('');

  const loadLesson = useCallback(async () => {
    if (!id) return;
    try {
      const res = await learningService.getLesson(id);
      setLesson(res.lesson);
      setIsDemo(res.isDemo);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadLesson();
  }, [loadLesson]);

  const handleMarkComplete = async () => {
    if (!lesson) return;
    await learningService.markLessonComplete(lesson.id);
    setLesson({ ...lesson, isCompleted: true });
  };

  const handleAsk = async () => {
    if (!lesson || !questionText.trim()) return;
    const updated = await learningService.askQuestion(
      lesson.id,
      user?.name || 'Student',
      questionText.trim()
    );
    if (updated) {
      setLesson(updated);
    }
    setQuestionText('');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={[styles.topBar, { flexDirection: rowDir }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons
            name={isRTL ? 'arrow-forward' : 'arrow-back'}
            size={20}
            color={colors.ink}
          />
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>
          {lesson ? pick(lesson.title) : t.common.loading}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {loading || !lesson ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <DemoBanner isDemo={isDemo} />

          <View style={styles.videoWrap}>
            <Video
              source={{ uri: lesson.videoUrl }}
              style={styles.video}
              useNativeControls
              resizeMode={ResizeMode.CONTAIN}
            />
          </View>

          <View style={styles.card}>
            <View style={[styles.headerRow, { flexDirection: rowDir }]}>
              <Text style={[styles.lessonTitle, { textAlign: align }]}>
                {pick(lesson.title)}
              </Text>
              {lesson.isCompleted && <Badge label={t.common.completed} tone="lime" />}
            </View>
            <Text style={[styles.summary, { textAlign: align }]}>
              {pick(lesson.summary)}
            </Text>

            <Pressable
              onPress={handleMarkComplete}
              disabled={lesson.isCompleted}
              style={[
                styles.completeBtn,
                lesson.isCompleted && styles.completeBtnDone,
              ]}
            >
              <Ionicons
                name={lesson.isCompleted ? 'checkmark-circle' : 'checkmark-circle-outline'}
                size={18}
                color={lesson.isCompleted ? colors.primary : colors.primaryInk}
              />
              <Text
                style={[
                  styles.completeBtnText,
                  lesson.isCompleted && { color: colors.primary },
                ]}
              >
                {lesson.isCompleted ? t.lesson.markedComplete : t.lesson.markComplete}
              </Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={[styles.sectionTitle, { textAlign: align }]}>
              {t.lesson.attachments}
            </Text>
            {lesson.attachments.length === 0 ? (
              <Text style={[styles.mutedText, { textAlign: align }]}>—</Text>
            ) : (
              lesson.attachments.map((att) => (
                <Pressable
                  key={att.id}
                  onPress={() => Linking.openURL(att.url)}
                  style={[styles.attachmentRow, { flexDirection: rowDir }]}
                >
                  <Ionicons name="document-attach-outline" size={20} color={colors.primary} />
                  <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                    <Text style={[styles.attTitle, { textAlign: align }]}>
                      {pick(att.title)}
                    </Text>
                    <Text style={styles.attMeta}>
                      {att.fileType.toUpperCase()} • {att.sizeLabel}
                    </Text>
                  </View>
                  <Text style={styles.openLink}>{t.lesson.openAttachment}</Text>
                </Pressable>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={[styles.sectionTitle, { textAlign: align }]}>{t.lesson.qa}</Text>
            <View style={[styles.askRow, { flexDirection: rowDir }]}>
              <TextInput
                value={questionText}
                onChangeText={setQuestionText}
                placeholder={t.lesson.askPlaceholder}
                placeholderTextColor={colors.muted}
                style={[styles.input, { textAlign: align }]}
              />
              <Pressable onPress={handleAsk} style={styles.sendBtn}>
                <Ionicons name="send" size={16} color={colors.primaryInk} />
              </Pressable>
            </View>

            {lesson.questions.length === 0 ? (
              <Text style={[styles.mutedText, { textAlign: align }]}>
                {t.lesson.noQuestions}
              </Text>
            ) : (
              lesson.questions.map((q) => (
                <View key={q.id} style={styles.qaItem}>
                  <View style={[styles.qaHeader, { flexDirection: rowDir }]}>
                    <Text style={styles.qaAuthor}>{q.authorName}</Text>
                    <Text style={styles.qaDate}>{q.createdAt}</Text>
                  </View>
                  <Text style={[styles.qaQuestion, { textAlign: align }]}>{q.question}</Text>
                  {q.answer && (
                    <View style={styles.answerBox}>
                      <Text style={[styles.answerLabel, { textAlign: align }]}>
                        {t.lesson.answerLabel} ({q.answeredBy}):
                      </Text>
                      <Text style={[styles.answerText, { textAlign: align }]}>{q.answer}</Text>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.surface,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
    marginHorizontal: spacing.sm,
  },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
    gap: spacing.md,
  },
  videoWrap: {
    borderRadius: radii.card,
    overflow: 'hidden',
    backgroundColor: '#000000',
    aspectRatio: 16 / 9,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    gap: spacing.md,
  },
  headerRow: {
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  lessonTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
  },
  summary: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  completeBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.control,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  completeBtnDone: {
    backgroundColor: colors.primarySoft,
  },
  completeBtnText: {
    color: colors.primaryInk,
    fontSize: 14,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  mutedText: {
    fontSize: 13,
    color: colors.muted,
  },
  attachmentRow: {
    backgroundColor: colors.surface2,
    borderRadius: radii.control,
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.sm,
  },
  attTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  attMeta: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  openLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  askRow: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface2,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    fontSize: 13,
    color: colors.ink,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.control,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qaItem: {
    backgroundColor: colors.surface2,
    borderRadius: radii.control,
    padding: spacing.md,
    gap: 6,
  },
  qaHeader: {
    justifyContent: 'space-between',
  },
  qaAuthor: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  qaDate: {
    fontSize: 11,
    color: colors.muted,
  },
  qaQuestion: {
    fontSize: 13,
    color: colors.ink,
    lineHeight: 19,
  },
  answerBox: {
    marginTop: 4,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.control,
    padding: spacing.sm + 2,
    gap: 2,
  },
  answerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  answerText: {
    fontSize: 13,
    color: colors.ink,
    lineHeight: 18,
  },
});
