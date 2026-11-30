import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { colors, radii, spacing } from '@/theme/tokens';

type BadgeTone = 'primary' | 'lime' | 'amber' | 'muted' | 'danger';

const TONE_MAP: Record<BadgeTone, { bg: string; ink: string }> = {
  primary: { bg: colors.primarySoft, ink: colors.primary },
  lime: { bg: colors.lime, ink: colors.limeInk },
  amber: { bg: colors.amberSoft, ink: colors.amberInk },
  muted: { bg: colors.surface2, ink: colors.muted },
  danger: { bg: colors.dangerSoft, ink: colors.danger },
};

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  style?: ViewStyle;
}

export function Badge({ label, tone = 'primary', style }: BadgeProps) {
  const palette = TONE_MAP[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      <Text style={[styles.text, { color: palette.ink }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
