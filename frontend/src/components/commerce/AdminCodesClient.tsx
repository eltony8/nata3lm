"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { generateCodesAction, listBatchCodesAction } from "@/server/modules/commerce/controller/commerce.controller";

export type AdminBatchItem = {
  id: string;
  productId: string;
  count: number;
  note: string | null;
  createdBy: string;
  createdAt: Date;
  redeemedCount?: number;
  productTitleAr?: string;
  productTitleEn?: string;
};

type ProductOption = {
  id: string;
  titleAr: string;
  titleEn: string;
};

type Props = {
  locale: Locale;
  dict: Dictionary;
  batches: AdminBatchItem[];
  products: ProductOption[];
};

export function AdminCodesClient({ locale, dict, batches, products }: Props) {
  const router = useRouter();
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [productId, setProductId] = useState(products[0]?.id || "");
  const [count, setCount] = useState<number>(10);
  const [expiry, setExpiry] = useState<string>("");
  const [note, setNote] = useState<string>("");

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Once generated, codes are shown once
  const [generatedCodes, setGeneratedCodes] = useState<string[] | null>(null);

  // Batch viewer modal (view / copy / send codes anytime)
  type BatchCodeEntry = {
    id: string;
    codePlain: string | null;
    expiresAt: Date | string | null;
    redeemedBy: string | null;
    redeemedAt: Date | string | null;
  };
  const [viewingBatch, setViewingBatch] = useState<{ batch: AdminBatchItem; title: string } | null>(null);
  const [batchCodes, setBatchCodes] = useState<BatchCodeEntry[]>([]);
  const [loadingCodes, setLoadingCodes] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleViewBatch(batch: AdminBatchItem, title: string) {
    setViewingBatch({ batch, title });
    setLoadingCodes(true);
    setBatchCodes([]);
    try {
      const res = await listBatchCodesAction(batch.id);
      if (res.ok) {
        setBatchCodes(res.data as BatchCodeEntry[]);
      }
    } finally {
      setLoadingCodes(false);
    }
  }

  async function handleCopyCode(id: string, code: string) {
    await navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  }

  function handleDownloadBatchCsv() {
    const valid = batchCodes.map((c) => c.codePlain).filter((c): c is string => Boolean(c));
    if (!valid.length) return;
    const csvContent = "code\n" + valid.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `batch-${viewingBatch?.batch.id.slice(0, 8) ?? "codes"}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const t = dict.admin.codes;

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!productId || count < 1 || count > 1000) return;
    setGenerating(true);
    setError(null);

    try {
      const res = await generateCodesAction({
        productId,
        count: Number(count),
        expiresAt: expiry ? new Date(expiry).toISOString() : undefined,
        note: note.trim() || undefined,
      });

      if (!res.ok) {
        setError(res.error || dict.errors.server);
      } else {
        setGeneratedCodes((res.data as { codes: string[] }).codes);
        setShowGenerateModal(false);
        router.refresh();
      }
    } catch {
      setError(dict.errors.server);
    } finally {
      setGenerating(false);
    }
  }

  function handleDownloadCsv() {
    if (!generatedCodes || !generatedCodes.length) return;
    const csvContent = "code\n" + generatedCodes.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `activation-codes-${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">{t.title}</h1>
          <p className="text-muted mt-1 text-sm">
            {locale === "ar"
              ? "توليد وإدارة دفعات أكواد التفعيل للاشتراك المباشر بالمواد"
              : "Generate and manage batches of course activation codes"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowGenerateModal(true);
            setError(null);
          }}
          className="bg-primary hover:bg-primary-hover text-surface flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-5 py-2.5 text-sm font-bold shadow-sm transition-colors"
        >
          + {t.generateButton}
        </button>
      </div>

      {/* Generated Codes Modal (Shown Once) */}
      {generatedCodes && (
        <div className="space-y-4 rounded-[var(--radius-card)] border-2 border-amber-500 bg-amber-500/10 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-ink text-lg font-bold">
              ✓ {locale === "ar" ? "تم توليد الأكواد بنجاح!" : "Codes Generated Successfully!"} ({generatedCodes.length}
              )
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="flex min-h-[38px] items-center rounded-[var(--radius-control)] bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700"
              >
                📥 {t.downloadCsv}
              </button>
              <button
                type="button"
                onClick={() => setGeneratedCodes(null)}
                className="border-line bg-surface hover:bg-surface-2 text-ink rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-bold"
              >
                {dict.admin.payments.cancel}
              </button>
            </div>
          </div>

          <p className="text-xs font-bold text-amber-800 dark:text-amber-300">{t.warning}</p>

          <div className="border-line bg-surface max-h-48 overflow-y-auto rounded-[var(--radius-control)] border p-3 font-mono text-xs font-bold select-all">
            {generatedCodes.map((code, idx) => (
              <div key={idx} className="py-0.5">
                {code}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Batches Table */}
      <div className="border-line bg-surface overflow-x-auto rounded-[var(--radius-card)] border shadow-xs">
        <table className="w-full text-start text-xs sm:text-sm">
          <thead className="bg-surface-2 text-muted border-line border-b text-[11px] font-bold uppercase">
            <tr>
              <th className="p-3 text-start">{dict.admin.payments.product}</th>
              <th className="p-3 text-center">{t.count}</th>
              <th className="p-3 text-start">{t.note}</th>
              <th className="p-3 text-start">{dict.admin.payments.date}</th>
              <th className="p-3 text-end">{locale === "ar" ? "الأكواد" : "Codes"}</th>
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {batches.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-muted p-8 text-center">
                  {locale === "ar" ? "لا توجد دفعات أكواد مولدة بعد." : "No code batches generated yet."}
                </td>
              </tr>
            ) : (
              batches.map((b) => {
                const prod = products.find((p) => p.id === b.productId);
                const prodTitle = prod ? (locale === "ar" ? prod.titleAr : prod.titleEn) : b.productId;
                return (
                  <tr key={b.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="p-3">
                      <div className="text-ink font-bold">{prodTitle}</div>
                    </td>
                    <td className="p-3 text-center">
                      <span className="font-display text-primary font-bold">{b.count}</span>
                    </td>
                    <td className="text-muted p-3 text-xs">{b.note || "—"}</td>
                    <td className="text-muted p-3 text-xs">
                      {new Date(b.createdAt).toLocaleDateString(
                        locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                      )}
                    </td>
                    <td className="p-3 text-end">
                      <button
                        type="button"
                        onClick={() => handleViewBatch(b, prodTitle)}
                        className="bg-lime text-lime-ink rounded-lg px-3 py-1.5 text-xs font-extrabold shadow-2xs transition-opacity hover:opacity-90"
                      >
                        {locale === "ar" ? "عرض ونسخ الأكواد" : "View Codes"}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Generate Codes Modal */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="border-line bg-surface w-full max-w-md rounded-[var(--radius-card)] border p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="font-display text-ink text-lg font-bold">{t.generateButton}</h3>
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                className="text-muted hover:text-ink text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleGenerate} className="space-y-4">
              <div>
                <label htmlFor="batchProduct" className="text-ink mb-1 block text-xs font-bold">
                  {dict.admin.payments.product}
                </label>
                <select
                  id="batchProduct"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-semibold"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {locale === "ar" ? p.titleAr : p.titleEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="batchCount" className="text-ink mb-1 block text-xs font-bold">
                  {t.count} (1 - 1000)
                </label>
                <input
                  id="batchCount"
                  type="number"
                  min="1"
                  max="1000"
                  required
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-bold"
                />
              </div>

              <div>
                <label htmlFor="batchExpiry" className="text-ink mb-1 block text-xs font-bold">
                  {t.expiry}
                </label>
                <input
                  id="batchExpiry"
                  type="date"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs"
                />
              </div>

              <div>
                <label htmlFor="batchNote" className="text-ink mb-1 block text-xs font-bold">
                  {t.note}
                </label>
                <input
                  id="batchNote"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={locale === "ar" ? "مثال: دفعة رعاية الجامعة" : "e.g. University sponsorship batch"}
                  className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs"
                />
              </div>

              {error && (
                <div className="rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-xs font-semibold text-rose-500">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="border-line bg-surface text-ink hover:bg-surface-2 rounded-[var(--radius-control)] border px-4 py-2 text-xs font-bold"
                >
                  {dict.admin.payments.cancel}
                </button>
                <button
                  type="submit"
                  disabled={generating}
                  className="bg-primary hover:bg-primary-hover text-surface rounded-[var(--radius-control)] px-5 py-2 text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {generating ? "..." : t.generateButton}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch Codes Viewer Modal */}
      {viewingBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="border-line bg-surface flex max-h-[85vh] w-full max-w-2xl flex-col rounded-[var(--radius-card)] border shadow-2xl">
            <div className="border-line flex items-center justify-between border-b p-5">
              <div>
                <h3 className="font-display text-ink text-lg font-bold">{viewingBatch.title}</h3>
                <p className="text-muted text-xs">
                  {viewingBatch.batch.note ? `${viewingBatch.batch.note} · ` : ""}
                  {locale === "ar"
                    ? `إجمالي الأكواد: ${viewingBatch.batch.count}`
                    : `Total: ${viewingBatch.batch.count}`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {batchCodes.some((c) => c.codePlain) && (
                  <button
                    type="button"
                    onClick={handleDownloadBatchCsv}
                    className="bg-lime text-lime-ink rounded-lg px-3 py-1.5 text-xs font-extrabold shadow-2xs"
                  >
                    📥 {t.downloadCsv}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingBatch(null)}
                  className="text-muted hover:text-ink px-2 text-sm font-bold"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {loadingCodes ? (
                <p className="text-muted py-8 text-center text-xs font-bold">
                  {locale === "ar" ? "جاري تحميل الأكواد..." : "Loading codes..."}
                </p>
              ) : batchCodes.length === 0 ? (
                <p className="text-muted py-8 text-center text-xs">
                  {locale === "ar" ? "لا توجد أكواد في هذه الدفعة." : "No codes found in this batch."}
                </p>
              ) : (
                <div className="divide-line border-line divide-y rounded-xl border">
                  {batchCodes.map((c) => {
                    const isUsed = Boolean(c.redeemedBy || c.redeemedAt);
                    const isExpired = !isUsed && c.expiresAt && new Date(c.expiresAt) < new Date();
                    return (
                      <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
                        <div className="flex items-center gap-3">
                          {c.codePlain ? (
                            <bdi dir="ltr" className="text-ink font-mono text-sm font-extrabold select-all">
                              {c.codePlain}
                            </bdi>
                          ) : (
                            <span className="text-muted text-xs italic">
                              {locale === "ar" ? "(كود قديم مشفر)" : "(Legacy hashed code)"}
                            </span>
                          )}
                          {isUsed ? (
                            <span className="bg-surface-2 text-muted rounded-full px-2 py-0.5 text-[10px] font-bold">
                              {locale === "ar" ? "مستخدم" : "Redeemed"}
                            </span>
                          ) : isExpired ? (
                            <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                              {locale === "ar" ? "منتهي" : "Expired"}
                            </span>
                          ) : (
                            <span className="bg-lime/30 text-lime-ink rounded-full px-2 py-0.5 text-[10px] font-bold">
                              {locale === "ar" ? "متاح للإرسال" : "Available"}
                            </span>
                          )}
                        </div>

                        {c.codePlain && !isUsed && !isExpired && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyCode(c.id, c.codePlain!)}
                              className="border-line bg-surface hover:bg-surface-2 text-ink rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                            >
                              {copiedId === c.id
                                ? locale === "ar"
                                  ? "✓ تم النسخ"
                                  : "✓ Copied"
                                : locale === "ar"
                                  ? "نسخ الكود"
                                  : "Copy"}
                            </button>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(
                                locale === "ar"
                                  ? `مرحباً، إليك كود التفعيل الخاص بك لـ (${viewingBatch.title}): ${c.codePlain}`
                                  : `Here is your activation code for ${viewingBatch.title}: ${c.codePlain}`,
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-lime text-lime-ink rounded-lg px-2.5 py-1 text-[11px] font-extrabold no-underline"
                            >
                              {locale === "ar" ? "إرسال واتساب" : "Send WhatsApp"}
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
