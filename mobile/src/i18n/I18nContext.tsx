import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18nManager } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { translations } from '@/i18n/translations';
import type { Locale, LocalizedText } from '@/types/domain';

const LOCALE_STORAGE_KEY = 'nata3lm.locale';

interface I18nContextValue {
  locale: Locale;
  isRTL: boolean;
  t: (typeof translations)[Locale];
  setLocale: (next: Locale) => Promise<void>;
  pick: (text: LocalizedText) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('ar');

  useEffect(() => {
    AsyncStorage.getItem(LOCALE_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'ar' || saved === 'en') {
          setLocaleState(saved);
          const shouldBeRtl = saved === 'ar';
          if (I18nManager.isRTL !== shouldBeRtl) {
            I18nManager.allowRTL(shouldBeRtl);
            I18nManager.forceRTL(shouldBeRtl);
          }
        } else {
          I18nManager.allowRTL(true);
          I18nManager.forceRTL(true);
        }
      })
      .catch(() => {
        // Keep default Arabic RTL
      });
  }, []);

  const setLocale = useCallback(async (next: Locale) => {
    setLocaleState(next);
    const shouldBeRtl = next === 'ar';
    I18nManager.allowRTL(shouldBeRtl);
    I18nManager.forceRTL(shouldBeRtl);
    try {
      await AsyncStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Non-fatal storage error
    }
  }, []);

  const pick = useCallback(
    (text: LocalizedText) => text[locale] || text.ar || text.en,
    [locale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      isRTL: locale === 'ar',
      t: translations[locale],
      setLocale,
      pick,
    }),
    [locale, setLocale, pick]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
