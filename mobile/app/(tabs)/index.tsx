import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { catalogService } from '@/api/services';
import { DemoBanner } from '@/components/DemoBanner';
import { EmptyState } from '@/components/EmptyState';
import { SubjectCard } from '@/components/SubjectCard';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';
import type { Subject, Track, University } from '@/types/domain';

export default function CatalogScreen() {
  const router = useRouter();
  const { t, isRTL, pick } = useI18n();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const align = isRTL ? 'right' : 'left';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isDemo, setIsDemo] = useState(true);
  const [universities, setUniversities] = useState<University[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [selectedUniId, setSelectedUniId] = useState<string>('all');
  const [selectedTrackId, setSelectedTrackId] = useState<string>('all');
  const [search, setSearch] = useState('');

  const loadCatalog = useCallback(async () => {
    try {
      const data = await catalogService.getCatalog();
      setUniversities(data.universities);
      setTracks(data.tracks);
      setSubjects(data.subjects);
      setIsDemo(data.isDemo);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const visibleTracks = useMemo(() => {
    if (selectedUniId === 'all') return tracks;
    return tracks.filter((tr) => tr.universityId === selectedUniId);
  }, [tracks, selectedUniId]);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjects.filter((s) => {
      if (selectedUniId !== 'all' && s.universityId !== selectedUniId) return false;
      if (selectedTrackId !== 'all' && s.trackId !== selectedTrackId) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.title.ar.toLowerCase().includes(q) ||
        s.title.en.toLowerCase().includes(q)
      );
    });
  }, [subjects, selectedUniId, selectedTrackId, search]);

  const uniNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of universities) {
      map.set(u.id, pick(u.name));
    }
    return map;
  }, [universities, pick]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadCatalog();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <View style={[styles.hero, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
          <View style={[styles.brandPill, { flexDirection: rowDir }]}>
            <View style={styles.limeDot} />
            <Text style={styles.brandPillText}>{t.brand}</Text>
          </View>
          <Text style={[styles.heroTitle, { textAlign: align }]}>{t.home.greeting}</Text>
          <Text style={[styles.heroSub, { textAlign: align }]}>{t.home.subtitle}</Text>
        </View>

        <DemoBanner isDemo={isDemo} />

        <View style={[styles.searchBox, { flexDirection: rowDir }]}>
          <Ionicons name="search-outline" size={18} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t.common.searchPlaceholder}
            placeholderTextColor={colors.muted}
            style={[styles.searchInput, { textAlign: align }]}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>

        <Text style={[styles.sectionTitle, { textAlign: align }]}>{t.home.universities}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.chipRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <Pressable
            onPress={() => {
              setSelectedUniId('all');
              setSelectedTrackId('all');
            }}
            style={[styles.chip, selectedUniId === 'all' && styles.chipActive]}
          >
            <Text style={[styles.chipText, selectedUniId === 'all' && styles.chipTextActive]}>
              {t.common.all}
            </Text>
          </Pressable>
          {universities.map((u) => {
            const active = selectedUniId === u.id;
            return (
              <Pressable
                key={u.id}
                onPress={() => {
                  setSelectedUniId(u.id);
                  setSelectedTrackId('all');
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {pick(u.name)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={[styles.sectionTitle, { textAlign: align }]}>{t.home.tracks}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.chipRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <Pressable
            onPress={() => setSelectedTrackId('all')}
            style={[styles.chip, selectedTrackId === 'all' && styles.chipLimeActive]}
          >
            <Text
              style={[styles.chipText, selectedTrackId === 'all' && styles.chipLimeTextActive]}
            >
              {t.common.all}
            </Text>
          </Pressable>
          {visibleTracks.map((tr) => {
            const active = selectedTrackId === tr.id;
            return (
              <Pressable
                key={tr.id}
                onPress={() => setSelectedTrackId(tr.id)}
                style={[styles.chip, active && styles.chipLimeActive]}
              >
                <Text style={[styles.chipText, active && styles.chipLimeTextActive]}>
                  {pick(tr.name)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={[styles.sectionTitle, { textAlign: align }]}>
          {t.home.featuredSubjects}
        </Text>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 32 }} />
        ) : filteredSubjects.length === 0 ? (
          <EmptyState icon="search-outline" title={t.home.noSubjects} />
        ) : (
          filteredSubjects.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              universityLabel={uniNameMap.get(subject.universityId)}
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
  hero: {
    backgroundColor: colors.deep,
    borderRadius: radii.card,
    padding: spacing.xl,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  brandPill: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginBottom: spacing.xs,
  },
  limeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.lime,
  },
  brandPillText: {
    color: colors.deepInk,
    fontSize: 12,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.deepInk,
  },
  heroSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
    lineHeight: 19,
  },
  searchBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.ink,
    paddingVertical: spacing.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  chipRow: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm,
    minHeight: 38,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
  },
  chipTextActive: {
    color: colors.primaryInk,
  },
  chipLimeActive: {
    backgroundColor: colors.lime,
    borderColor: colors.lime,
  },
  chipLimeTextActive: {
    color: colors.limeInk,
    fontWeight: '700',
  },
});
