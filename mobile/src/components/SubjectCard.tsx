import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/components/Badge';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';
import type { Subject } from '@/types/domain';
import { formatSar } from '@/utils/money';

interface SubjectCardProps {
  subject: Subject;
  universityLabel?: string;
  onPress: () => void;
}

export function SubjectCard({ subject, universityLabel, onPress }: SubjectCardProps) {
  const { locale, isRTL, t, pick } = useI18n();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const align = isRTL ? 'right' : 'left';

  const priceLabel =
    subject.priceHalalas === 0
      ? t.common.free
      : formatSar(subject.priceHalalas, locale);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={[styles.topRow, { flexDirection: rowDir }]}>
        <Badge label={subject.code} tone="primary" />
        <View style={[styles.rightBadges, { flexDirection: rowDir }]}>
          {subject.isEnrolled ? (
            <Badge label={t.common.enrolled} tone="lime" />
          ) : (
            <Badge label={priceLabel} tone="amber" />
          )}
        </View>
      </View>

      <Text style={[styles.title, { textAlign: align }]} numberOfLines={2}>
        {pick(subject.title)}
      </Text>

      <Text style={[styles.desc, { textAlign: align }]} numberOfLines={2}>
        {pick(subject.description)}
      </Text>

      <View style={[styles.metaRow, { flexDirection: rowDir }]}>
        <Text style={[styles.instructor, { textAlign: align }]} numberOfLines={1}>
          {pick(subject.instructorName)}
          {universityLabel ? ` • ${universityLabel}` : ''}
        </Text>
      </View>

      {subject.isEnrolled && (
        <View style={styles.progressWrap}>
          <View style={[styles.progressTrack, { flexDirection: rowDir }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min(100, Math.max(0, subject.progressPercent))}%` },
              ]}
            />
          </View>
          <Text style={styles.progressText}>{subject.progressPercent}%</Text>
        </View>
      )}

      <View style={[styles.footerRow, { flexDirection: rowDir }]}>
        <View style={[styles.statsGroup, { flexDirection: rowDir }]}>
          <View style={[styles.statItem, { flexDirection: rowDir }]}>
            <Ionicons name="play-circle-outline" size={15} color={colors.muted} />
            <Text style={styles.statText}>
              {subject.lessonsCount} {t.common.lessons}
            </Text>
          </View>
          <View style={[styles.statItem, { flexDirection: rowDir }]}>
            <Ionicons name="document-text-outline" size={15} color={colors.muted} />
            <Text style={styles.statText}>
              {subject.quizzesCount} {t.common.quizzes}
            </Text>
          </View>
        </View>
        <View style={[styles.ctaPill, { flexDirection: rowDir }]}>
          <Text style={styles.ctaText}>
            {subject.isEnrolled ? t.common.continueLearning : t.common.openSubject}
          </Text>
          <Ionicons
            name={isRTL ? 'chevron-back' : 'chevron-forward'}
            size={14}
            color={colors.primary}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  topRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rightBadges: {
    gap: spacing.xs,
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 2,
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  metaRow: {
    alignItems: 'center',
  },
  instructor: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    flex: 1,
  },
  progressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    backgroundColor: colors.surface2,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    minWidth: 34,
    textAlign: 'center',
  },
  footerRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing.sm + 2,
    marginTop: 4,
  },
  statsGroup: {
    gap: spacing.md,
    alignItems: 'center',
  },
  statItem: {
    gap: 4,
    alignItems: 'center',
  },
  statText: {
    fontSize: 12,
    color: colors.muted,
  },
  ctaPill: {
    alignItems: 'center',
    gap: 2,
  },
  ctaText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
});
