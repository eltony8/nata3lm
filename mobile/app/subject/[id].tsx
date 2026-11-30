import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { catalogService } from '@/api/services';
import { Badge } from '@/components/Badge';
import { DemoBanner } from '@/components/DemoBanner';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';
import type { Lesson, Quiz, Subject } from '@/types/domain';
import { formatSar } from '@/utils/money';

export default function SubjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { locale, t, isRTL, pick } = useI18n();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const align = isRTL ? 'right' : 'left';

  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(true);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    try {
      const data = await catalogService.getSubjectDetail(id);
      setSubject(data.subject);
      setLessons(data.lessons);
      setQuizzes(data.quizzes);
      setIsDemo(data.isDemo);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  const handleEnroll = async () => {
    if (!subject) return;
    const updated = await catalogService.enrollSubject(subject.id);
    if (updated) {
      setSubject(updated);
      Alert.alert(t.brand, t.subject.enrolledSuccess);
    }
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
          {subject ? subject.code : t.brand}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {loading || !subject ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <DemoBanner isDemo={isDemo} />

          <View style={styles.heroCard}>
            <View style={[styles.badgeRow, { flexDirection: rowDir }]}>
              <Badge label={subject.code} tone="lime" />
              <Badge
                label={
                  subject.isEnrolled
                    ? t.common.enrolled
                    : subject.priceHalalas === 0
                    ? t.common.free
                    : formatSar(subject.priceHalalas, locale)
                }
                tone="amber"
              />
            </View>
            <Text style={[styles.heroTitle, { textAlign: align }]}>
              {pick(subject.title)}
            </Text>
            <Text style={[styles.heroDesc, { textAlign: align }]}>
              {pick(subject.description)}
            </Text>
            <Text style={[styles.instructor, { textAlign: align }]}>
              {t.subject.instructor}: {pick(subject.instructorName)}
            </Text>

            {!subject.isEnrolled && (
              <Pressable onPress={handleEnroll} style={styles.enrollBtn}>
                <Text style={styles.enrollBtnText}>{t.common.enrollNow}</Text>
              </Pressable>
            )}
          </View>

          <Text style={[styles.sectionTitle, { textAlign: align }]}>
            {t.subject.syllabus}
          </Text>
          {lessons.map((lesson) => (
            <Pressable
              key={lesson.id}
              onPress={() => router.push(`/lesson/${lesson.id}`)}
              style={({ pressed }) => [
                styles.itemCard,
                { flexDirection: rowDir },
                pressed && { opacity: 0.9 },
              ]}
            >
              <View
                style={[
                  styles.orderCircle,
                  lesson.isCompleted && styles.orderCircleDone,
                ]}
              >
                {lesson.isCompleted ? (
                  <Ionicons name="checkmark" size={16} color={colors.primaryInk} />
                ) : (
                  <Text style={styles.orderText}>{lesson.order}</Text>
                )}
              </View>
              <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                <Text style={[styles.itemTitle, { textAlign: align }]}>
                  {pick(lesson.title)}
                </Text>
                <Text style={styles.itemMeta}>
                  {lesson.durationMinutes} {t.common.minutes}
                  {lesson.isFreePreview ? ` • ${t.subject.freePreview}` : ''}
                </Text>
              </View>
              <Ionicons
                name="play-circle"
                size={24}
                color={colors.primary}
              />
            </Pressable>
          ))}

          {quizzes.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { textAlign: align, marginTop: spacing.md }]}>
                {t.subject.assessments}
              </Text>
              {quizzes.map((quiz) => (
                <Pressable
                  key={quiz.id}
                  onPress={() => router.push(`/quiz/${quiz.id}`)}
                  style={({ pressed }) => [
                    styles.itemCard,
                    { flexDirection: rowDir },
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  <View style={styles.quizIcon}>
                    <Ionicons name="document-text-outline" size={20} color={colors.amberInk} />
                  </View>
                  <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                    <Text style={[styles.itemTitle, { textAlign: align }]}>
                      {pick(quiz.title)}
                    </Text>
                    <Text style={styles.itemMeta}>
                      {quiz.questions.length} {t.common.quizzes} • {quiz.durationMinutes}{' '}
                      {t.common.minutes}
                    </Text>
                  </View>
                  <Badge label={t.subject.startQuiz} tone="amber" />
                </Pressable>
              ))}
            </>
          )}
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
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
  },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
    gap: spacing.sm,
  },
  heroCard: {
    backgroundColor: colors.deep,
    borderRadius: radii.card,
    padding: spacing.xl,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  badgeRow: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.deepInk,
    marginTop: 4,
  },
  heroDesc: {
    fontSize: 13,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.82)',
  },
  instructor: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.lime,
  },
  enrollBtn: {
    marginTop: spacing.sm,
    backgroundColor: colors.lime,
    borderRadius: radii.control,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enrollBtnText: {
    color: colors.limeInk,
    fontSize: 15,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  itemCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  orderCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderCircleDone: {
    backgroundColor: colors.primary,
  },
  orderText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  quizIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  itemMeta: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
});
