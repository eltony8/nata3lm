"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { saveSettingAction } from "@/server/modules/commerce/controller/commerce.controller";

type BankDetails = {
  bankNameAr: string;
  bankNameEn: string;
  accountName: string;
  iban: string;
};

type Props = {
  locale: Locale;
  dict: Dictionary;
  initialBankDetails: BankDetails;
  initialGraceDays: number;
  initialTermGraceDays: number;
  initialRefundWindow: number;
  initialDeviceLimit: number;
};

export function AdminSettingsClient({
  locale,
  dict,
  initialBankDetails,
  initialGraceDays,
  initialTermGraceDays,
  initialRefundWindow,
  initialDeviceLimit,
}: Props) {
  // Bank Details
  const [bankNameAr, setBankNameAr] = useState(initialBankDetails?.bankNameAr || "");
  const [bankNameEn, setBankNameEn] = useState(initialBankDetails?.bankNameEn || "");
  const [accountName, setAccountName] = useState(initialBankDetails?.accountName || "");
  const [iban, setIban] = useState(initialBankDetails?.iban || "");

  // Policy Settings
  const [graceDays, setGraceDays] = useState(initialGraceDays ?? 3);
  const [termGraceDays, setTermGraceDays] = useState(initialTermGraceDays ?? 14);
  const [refundWindow, setRefundWindow] = useState(initialRefundWindow ?? 7);
  const [deviceLimit, setDeviceLimit] = useState(initialDeviceLimit ?? 2);

  const [savingBank, setSavingBank] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [bankError, setBankError] = useState<string | null>(null);
  const [bankSuccess, setBankSuccess] = useState(false);
  const [policySuccess, setPolicySuccess] = useState(false);
  const [policyError, setPolicyError] = useState<string | null>(null);

  const t = dict.admin.settings;

  async function handleSaveBank(e: React.FormEvent) {
    e.preventDefault();
    setBankError(null);
    setBankSuccess(false);

    const cleanIban = iban.trim().toUpperCase();
    if (cleanIban && !/^SA\d{2}[0-9A-Z]{20}$/.test(cleanIban)) {
      setBankError(
        locale === "ar"
          ? "رقم الآيبان غير صحيح. يجب أن يبدأ بـ SA متبوعًا بـ 22 حرفًا ورقماً"
          : "Invalid Saudi IBAN format (starts with SA followed by 22 alphanumeric characters)",
      );
      return;
    }

    setSavingBank(true);
    try {
      const res = await saveSettingAction("bank_details", {
        bankNameAr: bankNameAr.trim(),
        bankNameEn: bankNameEn.trim(),
        accountName: accountName.trim(),
        iban: cleanIban,
      });

      if (res.ok) {
        setBankSuccess(true);
        setTimeout(() => setBankSuccess(false), 3000);
      } else {
        setBankError(res.error || dict.errors.server);
      }
    } catch {
      setBankError(dict.errors.server);
    } finally {
      setSavingBank(false);
    }
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    setPolicyError(null);
    setPolicySuccess(false);
    setSavingPolicy(true);

    try {
      const [res1, res2, res3, res4] = await Promise.all([
        saveSettingAction("installment_grace_days", Number(graceDays)),
        saveSettingAction("term_grace_days", Number(termGraceDays)),
        saveSettingAction("refund_window_days", Number(refundWindow)),
        saveSettingAction("device_limit", Number(deviceLimit)),
      ]);

      if (res1.ok && res2.ok && res3.ok && res4.ok) {
        setPolicySuccess(true);
        setTimeout(() => setPolicySuccess(false), 3000);
      } else {
        setPolicyError(dict.errors.server);
      }
    } catch {
      setPolicyError(dict.errors.server);
    } finally {
      setSavingPolicy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">{t.title}</h1>
        <p className="text-muted mt-1 text-sm">
          {locale === "ar"
            ? "إعدادات الحساب البنكي، فترة السماح، وسياسات الاسترداد والأجهزة"
            : "Manage bank transfer details, grace periods, refund windows and device limits"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Bank Details Form */}
        <div className="border-line bg-surface space-y-4 rounded-[var(--radius-card)] border p-6 shadow-xs">
          <h2 className="font-display text-ink text-lg font-bold">{t.bankSection}</h2>
          <form onSubmit={handleSaveBank} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="bNameAr" className="text-ink mb-1 block text-xs font-bold">
                  {t.bankNameAr}
                </label>
                <input
                  id="bNameAr"
                  type="text"
                  required
                  value={bankNameAr}
                  onChange={(e) => setBankNameAr(e.target.value)}
                  placeholder="مصرف الراجحي"
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs"
                />
              </div>
              <div>
                <label htmlFor="bNameEn" className="text-ink mb-1 block text-xs font-bold">
                  {t.bankNameEn}
                </label>
                <input
                  id="bNameEn"
                  type="text"
                  required
                  value={bankNameEn}
                  onChange={(e) => setBankNameEn(e.target.value)}
                  placeholder="Al Rajhi Bank"
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="accName" className="text-ink mb-1 block text-xs font-bold">
                {t.accountName}
              </label>
              <input
                id="accName"
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="منصة نتعلم التعليمية"
                className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-semibold"
              />
            </div>

            <div>
              <label htmlFor="ibanInput" className="text-ink mb-1 block text-xs font-bold">
                {t.iban}
              </label>
              <input
                id="ibanInput"
                type="text"
                required
                value={iban}
                onChange={(e) => setIban(e.target.value.toUpperCase())}
                placeholder="SA0380000000608010167519"
                className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 font-mono text-xs font-bold tracking-wider uppercase"
              />
            </div>

            {bankError && (
              <div className="rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-xs font-semibold text-rose-500">
                {bankError}
              </div>
            )}

            {bankSuccess && (
              <div className="rounded-[var(--radius-control)] bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-600">
                ✓ {t.saveSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={savingBank}
              className="bg-primary hover:bg-primary-hover text-surface flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-5 py-2.5 text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
            >
              {savingBank ? "..." : t.save}
            </button>
          </form>
        </div>

        {/* Policies Form */}
        <div className="border-line bg-surface space-y-4 rounded-[var(--radius-card)] border p-6 shadow-xs">
          <h2 className="font-display text-ink text-lg font-bold">{t.policySection}</h2>
          <form onSubmit={handleSavePolicy} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="grace" className="text-ink mb-1 block text-xs font-bold">
                  {t.installmentGraceDays} (0 - 30)
                </label>
                <input
                  id="grace"
                  type="number"
                  min="0"
                  max="30"
                  required
                  value={graceDays}
                  onChange={(e) => setGraceDays(Number(e.target.value))}
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-bold"
                />
              </div>

              <div>
                <label htmlFor="termGrace" className="text-ink mb-1 block text-xs font-bold">
                  {t.termGraceDays} (0 - 90)
                </label>
                <input
                  id="termGrace"
                  type="number"
                  min="0"
                  max="90"
                  required
                  value={termGraceDays}
                  onChange={(e) => setTermGraceDays(Number(e.target.value))}
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="refWindow" className="text-ink mb-1 block text-xs font-bold">
                  {t.refundWindowDays} (0 - 60)
                </label>
                <input
                  id="refWindow"
                  type="number"
                  min="0"
                  max="60"
                  required
                  value={refundWindow}
                  onChange={(e) => setRefundWindow(Number(e.target.value))}
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-bold"
                />
              </div>

              <div>
                <label htmlFor="devLimit" className="text-ink mb-1 block text-xs font-bold">
                  {t.deviceLimit} (1 - 10)
                </label>
                <input
                  id="devLimit"
                  type="number"
                  min="1"
                  max="10"
                  required
                  value={deviceLimit}
                  onChange={(e) => setDeviceLimit(Number(e.target.value))}
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-bold"
                />
              </div>
            </div>

            {policyError && (
              <div className="rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-xs font-semibold text-rose-500">
                {policyError}
              </div>
            )}

            {policySuccess && (
              <div className="rounded-[var(--radius-control)] bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-600">
                ✓ {t.saveSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={savingPolicy}
              className="bg-primary hover:bg-primary-hover text-surface flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-5 py-2.5 text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
            >
              {savingPolicy ? "..." : t.save}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
