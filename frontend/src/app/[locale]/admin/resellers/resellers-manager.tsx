"use client";

import { useState } from "react";

export interface Reseller {
  id: string;
  name: string;
  campus: string;
  city: string;
  contactName: string;
  phone: string;
  availableStock: number;
  totalAllocated: number;
  soldCount: number;
  totalSalesSar: number;
  commissionRatePercent: number;
  pendingCommissionSar: number;
  status: "active" | "suspended";
}

const INITIAL_RESELLERS: Reseller[] = [
  {
    id: "res-1",
    name: "مكتبة المتنبي الجامعية",
    campus: "جامعة الملك سعود - الدرعية",
    city: "الرياض",
    contactName: "أ. أبو بكر الدوسري",
    phone: "+966 50 123 4567",
    availableStock: 140,
    totalAllocated: 500,
    soldCount: 360,
    totalSalesSar: 72000,
    commissionRatePercent: 15,
    pendingCommissionSar: 10800,
    status: "active",
  },
  {
    id: "res-2",
    name: "دار الهندسة للخدمات الطلابية",
    campus: "جامعة القاهرة - كلية الهندسة",
    city: "الجيزة",
    contactName: "م. حسام الدين",
    phone: "+20 10 9876 5432",
    availableStock: 85,
    totalAllocated: 300,
    soldCount: 215,
    totalSalesSar: 43000,
    commissionRatePercent: 15,
    pendingCommissionSar: 6450,
    status: "active",
  },
  {
    id: "res-3",
    name: "قرطاسية النخبة",
    campus: "جامعة الملك عبدالعزيز - السليمانية",
    city: "جدة",
    contactName: "أ. ماجد الغامدي",
    phone: "+966 54 321 0987",
    availableStock: 45,
    totalAllocated: 200,
    soldCount: 155,
    totalSalesSar: 31000,
    commissionRatePercent: 12,
    pendingCommissionSar: 3720,
    status: "active",
  },
  {
    id: "res-4",
    name: "مكتبة الأمل الرقمية",
    campus: "جامعة عين شمس - العباسية",
    city: "القاهرة",
    contactName: "أ. طارق عبدالحميد",
    phone: "+20 11 2345 6789",
    availableStock: 0,
    totalAllocated: 100,
    soldCount: 100,
    totalSalesSar: 20000,
    commissionRatePercent: 10,
    pendingCommissionSar: 2000,
    status: "active",
  },
];

interface ResellersManagerProps {
  dict: Record<string, unknown>;
  locale: string;
}

export function ResellersManager({ dict, locale }: ResellersManagerProps) {
  const isAr = locale === "ar";
  const [resellers, setResellers] = useState<Reseller[]>(INITIAL_RESELLERS);
  const [search, setSearch] = useState("");
  const [selectedResellerForBatch, setSelectedResellerForBatch] = useState<Reseller | null>(null);
  const [selectedResellerForPayout, setSelectedResellerForPayout] = useState<Reseller | null>(null);

  // Batch Form State
  const [batchCount, setBatchCount] = useState<number>(50);
  const [batchPrefix, setBatchPrefix] = useState<string>("NAT-KSU-");
  const [batchProduct, setBatchProduct] = useState<string>("باقة الفصل الكامل (200 ر.س)");

  // Payout Form State
  const [payoutRef, setPayoutRef] = useState<string>("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const t = (dict.admin as { resellers?: Record<string, string> })?.resellers ?? {};

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const filtered = resellers.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      r.campus.toLowerCase().includes(q) ||
      r.city.toLowerCase().includes(q) ||
      r.contactName.toLowerCase().includes(q)
    );
  });

  const totalSales = resellers.reduce((sum, r) => sum + r.totalSalesSar, 0);
  const totalCardsInMarket = resellers.reduce((sum, r) => sum + r.availableStock, 0);
  const totalCardsRedeemed = resellers.reduce((sum, r) => sum + r.soldCount, 0);
  const totalCommissionsPending = resellers.reduce((sum, r) => sum + r.pendingCommissionSar, 0);

  const handleCreateBatch = () => {
    if (!selectedResellerForBatch) return;
    const updated = resellers.map((r) => {
      if (r.id === selectedResellerForBatch.id) {
        return {
          ...r,
          availableStock: r.availableStock + batchCount,
          totalAllocated: r.totalAllocated + batchCount,
        };
      }
      return r;
    });

    setResellers(updated);
    setSelectedResellerForBatch(null);
    showToast(
      isAr ? `تم توليد دفعة (${batchCount}) كرت بنجاح للمكتبة` : `Generated batch of ${batchCount} cards successfully`,
    );
  };

  const handlePayout = () => {
    if (!selectedResellerForPayout) return;
    const amount = selectedResellerForPayout.pendingCommissionSar;

    const updated = resellers.map((r) => {
      if (r.id === selectedResellerForPayout.id) {
        return {
          ...r,
          pendingCommissionSar: 0,
        };
      }
      return r;
    });

    setResellers(updated);
    setSelectedResellerForPayout(null);
    setPayoutRef("");
    showToast(
      isAr
        ? `تم تسجيل تحويل العمولة (${amount.toLocaleString()} ر.س) بنجاح`
        : `Commission payout of SAR ${amount.toLocaleString()} recorded`,
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed end-6 top-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/90 px-4 py-3 text-sm font-bold text-emerald-200 shadow-xl backdrop-blur-md">
          <svg className="size-5 shrink-0 text-emerald-400" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Metric KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-lime text-lime-ink flex size-12 shrink-0 items-center justify-center rounded-xl">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">
              {t.totalVolume || (isAr ? "إجمالي مبيعات الوكلاء" : "Total Sales")}
            </p>
            <p className="text-ink text-2xl font-black">
              {totalSales.toLocaleString()} <span className="text-sm font-medium">{isAr ? "ر.س" : "SAR"}</span>
            </p>
          </div>
        </div>

        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-signal text-signal-ink flex size-12 shrink-0 items-center justify-center rounded-xl">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">
              {t.activeCards || (isAr ? "كروت بالسوق والمكتبات" : "Cards in Market")}
            </p>
            <p className="text-ink text-2xl font-black">{totalCardsInMarket.toLocaleString()}</p>
          </div>
        </div>

        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-coral flex size-12 shrink-0 items-center justify-center rounded-xl text-white">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">
              {t.redeemedCards || (isAr ? "كروت تم شحنها" : "Cards Redeemed")}
            </p>
            <p className="text-ink text-2xl font-black">{totalCardsRedeemed.toLocaleString()}</p>
          </div>
        </div>

        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-surface-2 text-ink flex size-12 shrink-0 items-center justify-center rounded-xl">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">
              {t.pendingCommissions || (isAr ? "عمولات معلقة للصرف" : "Pending Commissions")}
            </p>
            <p className="text-coral text-2xl font-black">
              {totalCommissionsPending.toLocaleString()}{" "}
              <span className="text-sm font-medium">{isAr ? "ر.س" : "SAR"}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Control / Search Bar */}
      <div className="border-line bg-surface flex flex-col gap-4 rounded-2xl border p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-[280px]">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? "ابحث باسم المكتبة، الجامعة، أو المدينة..." : "Search bookstores or campus..."}
            className="border-line bg-surface text-ink placeholder:text-muted focus:border-primary h-10 w-full rounded-xl border ps-9 pe-3 text-xs focus:outline-none"
          />
          <svg
            className="text-muted absolute start-3 top-3 size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>

        <span className="text-muted text-xs font-bold">
          {isAr ? "إجمالي الوكلاء المعتمدين:" : "Authorized Agents:"} <b className="text-ink">{resellers.length}</b>
        </span>
      </div>

      {/* Resellers Table */}
      <div className="border-line bg-surface overflow-hidden rounded-2xl border shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-line bg-bg text-muted border-b font-bold">
                <th className="px-4 py-3.5 text-start">
                  {t.bookstoreName || (isAr ? "المكتبة / الوكيل" : "Bookstore / Reseller")}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t.campusCity || (isAr ? "الجامعة والمدينة" : "Campus / City")}
                </th>
                <th className="px-4 py-3.5 text-start">{t.contactPerson || (isAr ? "مسؤول التواصل" : "Contact")}</th>
                <th className="px-4 py-3.5 text-start">{t.availableStock || (isAr ? "الرصيد المتاح" : "In Stock")}</th>
                <th className="px-4 py-3.5 text-start">{t.totalSold || (isAr ? "المباع" : "Sold")}</th>
                <th className="px-4 py-3.5 text-start">{isAr ? "إجمالي المبيعات" : "Sales"}</th>
                <th className="px-4 py-3.5 text-start">{isAr ? "العمولة المستحقة" : "Pending Comm."}</th>
                <th className="px-4 py-3.5 text-end">{isAr ? "الإجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-line text-ink divide-y font-medium">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-bg transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold">
                        🏪
                      </div>
                      <span className="text-ink font-bold">{r.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col">
                      <span className="text-ink font-semibold">{r.campus}</span>
                      <span className="text-muted text-[11px]">{r.city}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col">
                      <span className="text-ink font-semibold">{r.contactName}</span>
                      <span className="text-muted font-mono text-[11px]">
                        <bdi dir="ltr">{r.phone}</bdi>
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`font-mono text-xs font-bold ${r.availableStock < 50 ? "text-red-500" : "text-emerald-600"}`}
                    >
                      {r.availableStock}
                    </span>
                    <span className="text-muted text-[10px]"> / {r.totalAllocated}</span>
                  </td>
                  <td className="text-ink px-4 py-3.5 font-mono text-xs font-bold">{r.soldCount}</td>
                  <td className="text-ink px-4 py-3.5 font-mono text-xs font-bold">
                    {r.totalSalesSar.toLocaleString()} {isAr ? "ر.س" : "SAR"}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="font-mono text-xs font-bold text-amber-500">
                      {r.pendingCommissionSar.toLocaleString()} {isAr ? "ر.س" : "SAR"}
                    </span>
                    <span className="ms-1 rounded bg-amber-500/10 px-1 py-0.5 text-[10px] text-amber-600">
                      {r.commissionRatePercent}%
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-end">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedResellerForBatch(r);
                          setBatchPrefix(`NAT-${r.city === "الرياض" ? "KSU" : r.city === "الجيزة" ? "CU" : "KAU"}-`);
                        }}
                        className="border-line bg-surface text-primary hover:bg-primary/5 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                      >
                        {isAr ? "+ دفعة كروت" : "+ Batch"}
                      </button>
                      {r.pendingCommissionSar > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedResellerForPayout(r)}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs hover:bg-emerald-700"
                        >
                          {isAr ? "صرف العمولة" : "Payout"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Batch Generation Modal */}
      {selectedResellerForBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="border-line bg-surface w-full max-w-md rounded-2xl border p-6 shadow-2xl">
            <h3 className="text-ink text-base font-bold">
              {t.generateBatch || (isAr ? "توليد دفعة كروت شحن جديدة" : "Generate Card Batch")}
            </h3>
            <p className="text-muted mt-1 text-xs">
              {isAr ? "لصالح المكتبة:" : "For:"} <b>{selectedResellerForBatch.name}</b> (
              {selectedResellerForBatch.campus})
            </p>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="text-ink mb-1 block font-bold">
                  {isAr ? "المنتج / الباقة:" : "Product Package:"}
                </label>
                <select
                  value={batchProduct}
                  onChange={(e) => setBatchProduct(e.target.value)}
                  className="border-line bg-surface text-ink focus:border-primary h-10 w-full rounded-xl border px-3 font-semibold focus:outline-none"
                >
                  <option value="باقة الفصل الكامل (200 ر.س)">باقة الفصل الكامل (200 ر.س)</option>
                  <option value="اشتراك مادة التصميم المنطقي (150 ر.س)">اشتراك مادة التصميم المنطقي (150 ر.س)</option>
                  <option value="اشتراك مادة هياكل البيانات (150 ر.س)">اشتراك مادة هياكل البيانات (150 ر.س)</option>
                </select>
              </div>

              <div>
                <label className="text-ink mb-1 block font-bold">
                  {isAr ? "عدد الكروت المطلوب إصدارها:" : "Quantity:"}
                </label>
                <div className="flex gap-2">
                  {[25, 50, 100, 200].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setBatchCount(num)}
                      className={`flex-1 rounded-xl border py-2 text-xs font-bold transition-colors ${
                        batchCount === num
                          ? "border-primary bg-primary text-white"
                          : "border-line bg-surface text-ink hover:bg-bg"
                      }`}
                    >
                      {num} {isAr ? "كرت" : "cards"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-ink mb-1 block font-bold">
                  {isAr ? "بادئة الأكواد (Prefix):" : "Code Prefix:"}
                </label>
                <input
                  type="text"
                  value={batchPrefix}
                  onChange={(e) => setBatchPrefix(e.target.value)}
                  className="border-line bg-surface text-ink focus:border-primary h-10 w-full rounded-xl border px-3 font-mono font-bold focus:outline-none"
                />
              </div>

              <div className="border-line bg-bg text-muted rounded-xl border p-3 text-[11px]">
                {isAr
                  ? "سيتم توليد الأكواد مشفرة مع باركود جاهز للطباعة أو التصدير بصيغة Excel لتسليمه للمكتبة فوراً."
                  : "Codes will be encrypted and formatted for instant printing or Excel export."}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedResellerForBatch(null)}
                className="border-line text-muted hover:text-ink rounded-xl border px-4 py-2 text-xs font-bold"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleCreateBatch}
                className="bg-primary rounded-xl px-5 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90"
              >
                {isAr ? "توليد واعتماد الدفعة" : "Generate Batch"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payout Commission Modal */}
      {selectedResellerForPayout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="border-line bg-surface w-full max-w-md rounded-2xl border p-6 shadow-2xl">
            <h3 className="text-ink text-base font-bold">{isAr ? "تسوية وصرف عمولة الوكيل" : "Payout Commission"}</h3>
            <p className="text-muted mt-1 text-xs">
              {isAr ? "المكتبة:" : "Reseller:"} <b>{selectedResellerForPayout.name}</b>
            </p>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-center">
                <span className="text-muted text-xs">{isAr ? "المبلغ المستحق للصرف" : "Due Payout"}</span>
                <p className="font-mono text-2xl font-black text-emerald-600">
                  {selectedResellerForPayout.pendingCommissionSar.toLocaleString()} {isAr ? "ر.س" : "SAR"}
                </p>
              </div>

              <div>
                <label className="text-ink mb-1 block font-bold">
                  {isAr ? "رقم التحويل البنكي أو سند الصرف:" : "Reference #:"}
                </label>
                <input
                  type="text"
                  value={payoutRef}
                  onChange={(e) => setPayoutRef(e.target.value)}
                  placeholder={isAr ? "مثال: TRF-9948271 أو رقم الشيك" : "e.g. TRF-9948271"}
                  className="border-line bg-surface text-ink placeholder:text-muted focus:border-primary h-10 w-full rounded-xl border px-3 font-mono text-xs focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedResellerForPayout(null)}
                className="border-line text-muted hover:text-ink rounded-xl border px-4 py-2 text-xs font-bold"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handlePayout}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
              >
                {isAr ? "تأكيد التحويل وإغلاق المطالبة" : "Confirm Payout"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
