import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { catalogService } from '@/api/services';
import { DemoBanner } from '@/components/DemoBanner';
import { EmptyState } from '@/components/EmptyState';
import { SubjectCard } from '@/components/SubjectCard';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';
import type { Subject } from '@/types/domain';

export default function MyLearningScreen() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const align = isRTL ? 'right' : 'left';

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [isDemo, setIsDemo] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadEnrolled = useCallback(async () => {
    try {
      const data = await catalogService.getCatalog();
      setSubjects(data.subjects.filter((s) => s.isEnrolled));
      setIsDemo(data.isDemo);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadEnrolled();
    }, [loadEnrolled])
  );

  const avgProgress =
    subjects.length === 0
      ? 0
      : Math.round(
          subjects.reduce((acc, item) => acc + item.progressPercent, 0) / subjects.length
        );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadEnrolled();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <Text style={[styles.title, { textAlign: align }]}>{t.learning.title}</Text>
        <Text style={[styles.subtitle, { textAlign: align }]}>{t.learning.subtitle}</Text>

        <DemoBanner isDemo={isDemo} />

        <View style={[styles.statsCard, { flexDirection: rowDir }]}>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{subjects.length}</Text>
            <Text style={styles.statLabel}>{t.learning.activeCourses}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{avgProgress}%</Text>
            <Text style={styles.statLabel}>{t.learning.overallProgress}</Text>
          </View>
        </View>

        {subjects.length === 0 ? (
          <EmptyState
            icon="school-outline"
            title={t.learning.emptyTitle}
            body={t.learning.emptyBody}
            actionLabel={t.learning.browseCatalog}
            onAction={() => router.replace('/(tabs)')}
          />
        ) : (
          subjects.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              onPress={() => router.push(`/subject/${subject.id}`)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.ink,
  },
  subtitle: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  statsCard: {
    backgroundColor: colors.primary,
    borderRadius: radii.card,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.lime,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primaryInk,
  },
  divider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
});
