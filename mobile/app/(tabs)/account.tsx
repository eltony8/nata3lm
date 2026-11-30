import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE_URL } from '@/api/client';
import { Badge } from '@/components/Badge';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';

export default function AccountScreen() {
  const router = useRouter();
  const { user, isDemoMode, signOut, enterDemoMode } = useAuth();
  const { locale, setLocale, isRTL, t } = useI18n();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const align = isRTL ? 'right' : 'left';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.title, { textAlign: align }]}>{t.account.title}</Text>

        <View style={styles.profileCard}>
          <View style={[styles.profileRow, { flexDirection: rowDir }]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user ? user.avatarInitials || user.name.slice(0, 2) : '؟'}
              </Text>
            </View>
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={styles.userName}>{user ? user.name : t.account.guestName}</Text>
              <Text style={styles.userEmail}>
                {user ? user.email : t.account.guestSubtitle}
              </Text>
            </View>
          </View>

          {user ? (
            <Pressable onPress={signOut} style={styles.secondaryBtn}>
              <Ionicons name="log-out-outline" size={18} color={colors.danger} />
              <Text style={[styles.secondaryBtnText, { color: colors.danger }]}>
                {t.account.signOut}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.authActions}>
              <Pressable
                onPress={() => router.push('/(auth)/sign-in')}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>{t.account.signIn}</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(auth)/sign-up')}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>{t.account.signUp}</Text>
              </Pressable>
              <Pressable onPress={enterDemoMode} style={styles.limeBtn}>
                <Text style={styles.limeBtnText}>{t.account.tryDemo}</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={[styles.sectionTitle, { textAlign: align }]}>{t.account.language}</Text>
          <View style={[styles.langRow, { flexDirection: rowDir }]}>
            <Pressable
              onPress={() => setLocale('ar')}
              style={[styles.langBtn, locale === 'ar' && styles.langBtnActive]}
            >
              <Text style={[styles.langBtnText, locale === 'ar' && styles.langBtnTextActive]}>
                {t.account.arabic}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setLocale('en')}
              style={[styles.langBtn, locale === 'en' && styles.langBtnActive]}
            >
              <Text style={[styles.langBtnText, locale === 'en' && styles.langBtnTextActive]}>
                {t.account.english}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={[styles.sectionTitle, { textAlign: align }]}>
            {t.account.serverConfig}
          </Text>
          <View style={[styles.infoRow, { flexDirection: rowDir }]}>
            <Text style={styles.infoLabel}>{t.account.apiUrlLabel}</Text>
            <Text style={styles.infoValue} numberOfLines={1}>
              {API_BASE_URL}
            </Text>
          </View>
          <View style={[styles.infoRow, { flexDirection: rowDir }]}>
            <Text style={styles.infoLabel}>{t.account.modeLabel}</Text>
            <Badge
              label={isDemoMode ? t.account.modeDemo : t.account.modeLive}
              tone={isDemoMode ? 'amber' : 'lime'}
            />
          </View>
        </View>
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
    gap: spacing.md,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.ink,
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    gap: spacing.md,
  },
  profileRow: {
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.primaryInk,
    fontSize: 18,
    fontWeight: '800',
  },
  userName: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.ink,
  },
  userEmail: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  authActions: {
    gap: spacing.sm,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.control,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: colors.primaryInk,
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: colors.surface2,
    borderRadius: radii.control,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  secondaryBtnText: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  limeBtn: {
    backgroundColor: colors.lime,
    borderRadius: radii.control,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limeBtnText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  langRow: {
    gap: spacing.sm,
  },
  langBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  langBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  langBtnTextActive: {
    color: colors.primaryInk,
  },
  infoRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  infoLabel: {
    fontSize: 13,
    color: colors.muted,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
    flexShrink: 1,
  },
});
