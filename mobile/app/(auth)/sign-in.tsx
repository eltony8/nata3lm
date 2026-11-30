import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';

export default function SignInScreen() {
  const router = useRouter();
  const { signIn, enterDemoMode, isBusy } = useAuth();
  const { t, isRTL } = useI18n();
  const align = isRTL ? 'right' : 'left';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      setError(t.auth.invalidFields);
      return;
    }
    setError(null);
    await signIn(email.trim(), password);
    router.replace('/(tabs)');
  };

  const handleDemo = () => {
    enterDemoMode();
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          <Pressable
            onPress={() => router.back()}
            style={[styles.closeBtn, { alignSelf: isRTL ? 'flex-start' : 'flex-end' }]}
            hitSlop={10}
          >
            <Ionicons name="close" size={24} color={colors.ink} />
          </Pressable>

          <Text style={[styles.title, { textAlign: align }]}>{t.auth.welcomeBack}</Text>
          <Text style={[styles.subtitle, { textAlign: align }]}>{t.auth.signInSubtitle}</Text>

          <View style={styles.form}>
            <Text style={[styles.label, { textAlign: align }]}>{t.auth.email}</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="student@university.edu.sa"
              placeholderTextColor={colors.muted}
              style={[styles.input, { textAlign: align }]}
            />

            <Text style={[styles.label, { textAlign: align }]}>{t.auth.password}</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={colors.muted}
              style={[styles.input, { textAlign: align }]}
            />

            {error && <Text style={[styles.error, { textAlign: align }]}>{error}</Text>}

            <Pressable onPress={handleSubmit} disabled={isBusy} style={styles.primaryBtn}>
              {isBusy ? (
                <ActivityIndicator color={colors.primaryInk} />
              ) : (
                <Text style={styles.primaryBtnText}>{t.auth.signInBtn}</Text>
              )}
            </Pressable>

            <Pressable onPress={handleDemo} style={styles.limeBtn}>
              <Text style={styles.limeBtnText}>{t.auth.demoBtn}</Text>
            </Pressable>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.mutedText}>{t.auth.noAccount}</Text>
            <Pressable onPress={() => router.replace('/(auth)/sign-up')}>
              <Text style={styles.linkText}>{t.account.signUp}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.ink,
    marginTop: spacing.sm,
  },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    marginBottom: spacing.md,
  },
  form: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    gap: spacing.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  input: {
    backgroundColor: colors.surface2,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    fontSize: 14,
    color: colors.ink,
  },
  error: {
    fontSize: 13,
    color: colors.danger,
    fontWeight: '600',
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.control,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  primaryBtnText: {
    color: colors.primaryInk,
    fontSize: 15,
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
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  mutedText: {
    fontSize: 13,
    color: colors.muted,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
});
