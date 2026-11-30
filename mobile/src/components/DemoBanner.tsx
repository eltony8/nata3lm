import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';

interface DemoBannerProps {
  isDemo: boolean;
}

export function DemoBanner({ isDemo }: DemoBannerProps) {
  const { t, isRTL } = useI18n();
  if (!isDemo) return null;

  return (
    <View
      style={[
        styles.container,
        { flexDirection: isRTL ? 'row-reverse' : 'row' },
      ]}
    >
      <Ionicons name="cloud-offline-outline" size={16} color={colors.amberInk} />
      <Text
        style={[
          styles.text,
          { textAlign: isRTL ? 'right' : 'left' },
        ]}
      >
        {t.demoBanner}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amber,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  text: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.amberInk,
  },
});
