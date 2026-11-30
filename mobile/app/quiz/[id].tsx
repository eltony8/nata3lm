import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { assessmentService } from '@/api/services';
import { Badge } from '@/components/Badge';
import { DemoBanner } from '@/components/DemoBanner';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';
import type { EssayAnswer, Quiz, QuizAttemptResult } from '@/types/domain';

export default function QuizRunnerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, isRTL, pick } = useI18n();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const align = isRTL ? 'right' : 'left';

  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(true);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | EssayAnswer>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuizAttemptResult | null>(null);

  const loadQuiz = useCallback(async () => {
    if (!id) return;
    try {
      const res = await assessmentService.getQuiz(id);
      setQuiz(res.quiz);
      setIsDemo(res.isDemo);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const currentQuestion = quiz?.questions[currentIndex];

  const handleSelectChoice = (questionId: string, choiceId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: choiceId }));
  };

  const handleEssayText = (questionId: string, text: string) => {
    setAnswers((prev) => {
      const existing = (prev[questionId] as EssayAnswer | undefined) || { text: '' };
      return { ...prev, [questionId]: { ...existing, text } };
    });
  };

  const handlePickEssayImage = async (questionId: string) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t.brand, 'Photo library permission is required to upload an image.');
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });

    if (!picked.canceled && picked.assets[0]) {
      const uri = picked.assets[0].uri;
      setAnswers((prev) => {
        const existing = (prev[questionId] as EssayAnswer | undefined) || { text: '' };
        return { ...prev, [questionId]: { ...existing, imageUri: uri } };
      });
    }
  };

  const handleRemoveEssayImage = (questionId: string) => {
    setAnswers((prev) => {
      const existing = (prev[questionId] as EssayAnswer | undefined) || { text: '' };
      return { ...prev, [questionId]: { text: existing.text } };
    });
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    setSubmitting(true);
    try {
      const res = await assessmentService.submitQuiz({
        quizId: quiz.id,
        answers,
      });
      setResult(res);
    } finally {
      setSubmitting(false);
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
          {quiz ? pick(quiz.title) : t.common.loading}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {loading || !quiz ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : result ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.resultCard}>
            <View
              style={[
                styles.resultCircle,
                { backgroundColor: result.passed ? colors.lime : colors.amberSoft },
              ]}
            >
              <Text style={styles.resultPercent}>{result.percent}%</Text>
            </View>
            <Text style={styles.resultTitle}>{t.quiz.resultTitle}</Text>
            <Text style={styles.resultSubtitle}>
              {result.passed ? t.quiz.passed : t.quiz.failed}
            </Text>
            <Text style={styles.scoreDetail}>
              {t.quiz.scoreLabel}: {result.score} / {result.maxScore}
            </Text>
            {result.pendingManualReview && (
              <Badge label={t.quiz.pendingReview} tone="amber" style={{ alignSelf: 'center' }} />
            )}
            <Pressable onPress={() => router.back()} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>{t.quiz.backToSubject}</Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <DemoBanner isDemo={isDemo} />

          {currentQuestion && (
            <View style={styles.card}>
              <View style={[styles.qHeader, { flexDirection: rowDir }]}>
                <Badge
                  label={t.quiz.questionOf
                    .replace('{{current}}', String(currentIndex + 1))
                    .replace('{{total}}', String(quiz.questions.length))}
                  tone="primary"
                />
                <Badge
                  label={t.quiz.points.replace('{{points}}', String(currentQuestion.points))}
                  tone="amber"
                />
              </View>

              <Text style={[styles.prompt, { textAlign: align }]}>
                {pick(currentQuestion.prompt)}
              </Text>

              {currentQuestion.type === 'essay' ? (
                <View style={styles.essayWrap}>
                  <TextInput
                    multiline
                    numberOfLines={5}
                    value={
                      ((answers[currentQuestion.id] as EssayAnswer | undefined)?.text) || ''
                    }
                    onChangeText={(txt) => handleEssayText(currentQuestion.id, txt)}
                    placeholder={t.quiz.essayPlaceholder}
                    placeholderTextColor={colors.muted}
                    style={[styles.essayInput, { textAlign: align }]}
                  />

                  <Pressable
                    onPress={() => handlePickEssayImage(currentQuestion.id)}
                    style={[styles.uploadBtn, { flexDirection: rowDir }]}
                  >
                    <Ionicons name="image-outline" size={18} color={colors.primary} />
                    <Text style={styles.uploadBtnText}>{t.quiz.uploadImage}</Text>
                  </Pressable>

                  {(answers[currentQuestion.id] as EssayAnswer | undefined)?.imageUri && (
                    <View style={styles.previewWrap}>
                      <Image
                        source={{
                          uri: (answers[currentQuestion.id] as EssayAnswer).imageUri,
                        }}
                        style={styles.previewImg}
                      />
                      <Pressable
                        onPress={() => handleRemoveEssayImage(currentQuestion.id)}
                        style={styles.removeImgBtn}
                      >
                        <Text style={styles.removeImgText}>{t.quiz.removeImage}</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.choicesWrap}>
                  {currentQuestion.choices?.map((choice) => {
                    const selected = answers[currentQuestion.id] === choice.id;
                    return (
                      <Pressable
                        key={choice.id}
                        onPress={() => handleSelectChoice(currentQuestion.id, choice.id)}
                        style={[
                          styles.choiceRow,
                          { flexDirection: rowDir },
                          selected && styles.choiceRowSelected,
                        ]}
                      >
                        <View
                          style={[
                            styles.radio,
                            selected && styles.radioSelected,
                          ]}
                        />
                        <Text
                          style={[
                            styles.choiceText,
                            { textAlign: align },
                            selected && styles.choiceTextSelected,
                          ]}
                        >
                          {pick(choice.label)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          <View style={[styles.navRow, { flexDirection: rowDir }]}>
            <Pressable
              disabled={currentIndex === 0}
              onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              style={[styles.navBtn, currentIndex === 0 && styles.navBtnDisabled]}
            >
              <Text style={styles.navBtnText}>{t.quiz.previous}</Text>
            </Pressable>

            {currentIndex < quiz.questions.length - 1 ? (
              <Pressable
                onPress={() =>
                  setCurrentIndex((i) => Math.min(quiz.questions.length - 1, i + 1))
                }
                style={styles.primaryBtnFlex}
              >
                <Text style={styles.primaryBtnText}>{t.quiz.next}</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={handleSubmit}
                disabled={submitting}
                style={styles.submitBtnFlex}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.limeInk} />
                ) : (
                  <Text style={styles.submitBtnText}>{t.quiz.submit}</Text>
                )}
              </Pressable>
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    gap: spacing.md,
  },
  qHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  prompt: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
    lineHeight: 24,
  },
  choicesWrap: {
    gap: spacing.sm,
  },
  choiceRow: {
    backgroundColor: colors.surface2,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md,
    minHeight: 48,
    alignItems: 'center',
    gap: spacing.md,
  },
  choiceRowSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.muted,
  },
  radioSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  choiceText: {
    flex: 1,
    fontSize: 14,
    color: colors.ink,
    fontWeight: '600',
  },
  choiceTextSelected: {
    color: colors.primary,
    fontWeight: '700',
  },
  essayWrap: {
    gap: spacing.md,
  },
  essayInput: {
    backgroundColor: colors.surface2,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md,
    minHeight: 120,
    fontSize: 14,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  uploadBtn: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    borderRadius: radii.control,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
  },
  uploadBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  previewWrap: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  previewImg: {
    width: '100%',
    height: 180,
    borderRadius: radii.control,
    resizeMode: 'cover',
  },
  removeImgBtn: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  removeImgText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  navRow: {
    gap: spacing.sm,
  },
  navBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnDisabled: {
    opacity: 0.45,
  },
  navBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  primaryBtnFlex: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.control,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    width: '100%',
    minHeight: 48,
    borderRadius: radii.control,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primaryInk,
  },
  submitBtnFlex: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.control,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.limeInk,
  },
  resultCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  resultCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  resultPercent: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.ink,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
  },
  resultSubtitle: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '700',
  },
  scoreDetail: {
    fontSize: 13,
    color: colors.muted,
  },
});
