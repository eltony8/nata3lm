import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { notificationService, walletService } from '@/api/services';
import { Badge } from '@/components/Badge';
import { DemoBanner } from '@/components/DemoBanner';
import { useI18n } from '@/i18n/I18nContext';
import { colors, radii, spacing } from '@/theme/tokens';
import type { NotificationItem, WalletSummary } from '@/types/domain';
import { formatSar } from '@/utils/money';

export default function WalletScreen() {
  const { locale, t, isRTL, pick } = useI18n();
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const align = isRTL ? 'right' : 'left';

  const [wallet, setWallet] = useState<WalletSummary>({
    balanceHalalas: 0,
    points: 0,
    transactions: [],
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isDemo, setIsDemo] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [code, setCode] = useState('');
  const [redeemFeedback, setRedeemFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const loadData = useCallback(async () => {
    try {
      const [wRes, nRes] = await Promise.all([
        walletService.getWallet(),
        notificationService.getNotifications(),
      ]);
      setWallet(wRes.wallet);
      setNotifications(nRes.items);
      setIsDemo(wRes.isDemo || nRes.isDemo);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRedeem = async () => {
    if (!code.trim()) return;
    const res = await walletService.redeemCode(code);
    setWallet(res.wallet);
    if (res.ok) {
      setCode('');
      setRedeemFeedback({ ok: true, msg: t.wallet.redeemSuccess });
    } else {
      setRedeemFeedback({ ok: false, msg: t.wallet.redeemError });
    }
  };

  const handleMarkAllRead = async () => {
    const updated = await notificationService.markAllRead();
    setNotifications(updated);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <Text style={[styles.title, { textAlign: align }]}>{t.wallet.title}</Text>
        <DemoBanner isDemo={isDemo} />

        <View style={styles.balanceCard}>
          <View style={[styles.balanceHeader, { flexDirection: rowDir }]}>
            <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={styles.balanceLabel}>{t.wallet.balance}</Text>
              <Text style={styles.balanceValue}>
                {formatSar(wallet.balanceHalalas, locale)}
              </Text>
            </View>
            <View style={styles.pointsPill}>
              <Ionicons name="sparkles" size={14} color={colors.amberInk} />
              <Text style={styles.pointsText}>
                {wallet.points} {t.wallet.points}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={[styles.sectionTitle, { textAlign: align }]}>
            {t.wallet.redeemTitle}
          </Text>
          <View style={[styles.redeemRow, { flexDirection: rowDir }]}>
            <TextInput
              value={code}
              onChangeText={(val) => {
                setCode(val);
                if (redeemFeedback) setRedeemFeedback(null);
              }}
              placeholder={t.wallet.redeemPlaceholder}
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              style={[styles.input, { textAlign: align }]}
            />
            <Pressable onPress={handleRedeem} style={styles.redeemBtn}>
              <Text style={styles.redeemBtnText}>{t.wallet.redeemButton}</Text>
            </Pressable>
          </View>
          {redeemFeedback && (
            <Text
              style={[
                styles.feedback,
                { color: redeemFeedback.ok ? colors.success : colors.danger, textAlign: align },
              ]}
            >
              {redeemFeedback.msg}
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <View style={[styles.sectionHeader, { flexDirection: rowDir }]}>
            <Text style={styles.sectionTitle}>{t.wallet.notifications}</Text>
            {notifications.some((n) => !n.isRead) && (
              <Pressable onPress={handleMarkAllRead} hitSlop={8}>
                <Text style={styles.linkText}>{t.wallet.markAllRead}</Text>
              </Pressable>
            )}
          </View>
          {notifications.length === 0 ? (
            <Text style={[styles.mutedText, { textAlign: align }]}>
              {t.wallet.noNotifications}
            </Text>
          ) : (
            notifications.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.listItem,
                  !item.isRead && styles.unreadItem,
                  { alignItems: isRTL ? 'flex-end' : 'flex-start' },
                ]}
              >
                <View style={[styles.notifTop, { flexDirection: rowDir }]}>
                  <Text style={[styles.itemTitle, { textAlign: align }]}>
                    {pick(item.title)}
                  </Text>
                  {!item.isRead && <Badge label="•" tone="lime" />}
                </View>
                <Text style={[styles.mutedText, { textAlign: align }]}>{pick(item.body)}</Text>
                <Text style={styles.dateText}>{item.createdAt}</Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.card}>
          <Text style={[styles.sectionTitle, { textAlign: align }]}>
            {t.wallet.transactions}
          </Text>
          {wallet.transactions.map((tx) => {
            const isCredit = tx.kind !== 'debit';
            return (
              <View key={tx.id} style={[styles.txRow, { flexDirection: rowDir }]}>
                <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                  <Text style={[styles.itemTitle, { textAlign: align }]}>{pick(tx.title)}</Text>
                  <Text style={styles.dateText}>{tx.createdAt}</Text>
                </View>
                <Text
                  style={[
                    styles.txAmount,
                    { color: isCredit ? colors.primary : colors.danger },
                  ]}
                >
                  {isCredit ? '+' : '-'}
                  {formatSar(tx.amountHalalas, locale)}
                </Text>
              </View>
            );
          })}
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
  balanceCard: {
    backgroundColor: colors.deep,
    borderRadius: radii.card,
    padding: spacing.xl,
  },
  balanceHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
  },
  balanceValue: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.deepInk,
    marginTop: 4,
  },
  pointsPill: {
    backgroundColor: colors.amber,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pointsText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.amberInk,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  redeemRow: {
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
    fontSize: 14,
    color: colors.ink,
  },
  redeemBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  redeemBtnText: {
    color: colors.primaryInk,
    fontSize: 13,
    fontWeight: '700',
  },
  feedback: {
    fontSize: 13,
    fontWeight: '600',
  },
  listItem: {
    backgroundColor: colors.surface2,
    borderRadius: radii.control,
    padding: spacing.md,
    gap: 4,
  },
  unreadItem: {
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  notifTop: {
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
  },
  mutedText: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 18,
  },
  dateText: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  txRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: spacing.md,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '800',
  },
});
