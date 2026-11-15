"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { manualActivateAction } from "@/server/modules/commerce/controller/commerce.controller";

type UserOption = {
  id: string;
  name: string | null;
  email: string;
};

type ProductOption = {
  id: string;
  titleAr: string;
  titleEn: string;
};

type Props = {
  locale: Locale;
  dict: Dictionary;
  users: UserOption[];
  products: ProductOption[];
};

export function AdminActivateClient({ locale, dict, users, products }: Props) {
  const [selectedUserId, setSelectedUserId] = useState(users[0]?.id || "");
  const [userSearch, setUserSearch] = useState("");
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || "");
  const [reason, setReason] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);

  const t = dict.admin.manualActivate;

  const filteredUsers = users.filter((u) => {
    const q = userSearch.toLowerCase();
    return u.email.toLowerCase().includes(q) || (u.name && u.name.toLowerCase().includes(q)) || u.id === q;
  });

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId || !selectedProductId || reason.trim().length < 3) return;

    setSubmitting(true);
    setError(null);
    setSuccessOrderId(null);

    try {
      const res = await manualActivateAction({
        userId: selectedUserId,
        productId: selectedProductId,
        reason: reason.trim(),
      });

      if (!res.ok) {
        setError(res.error || dict.errors.server);
      } else {
        setSuccessOrderId((res.data as { orderId: string }).orderId);
        setReason("");
      }
    } catch {
      setError(dict.errors.server);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">{t.title}</h1>
        <p className="text-muted mt-1 text-sm">{t.description}</p>
      </div>

      {successOrderId && (
        <div className="bg-signal-soft/30 text-signal-ink rounded-[var(--radius-card)] p-4 text-sm font-semibold">
          ✓ {t.success} <span className="font-mono font-bold">{successOrderId}</span>
        </div>
      )}

      <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-xs">
        <form onSubmit={handleActivate} className="space-y-4">
          {/* User Search & Select */}
          <div>
            <label htmlFor="userSearch" className="text-ink mb-1 block text-xs font-bold">
              {t.userSearch}
            </label>
            <input
              id="userSearch"
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder={locale === "ar" ? "ابحث بالبريد أو الاسم..." : "Filter by email or name..."}
              className="border-line bg-surface text-ink mb-2 block w-full rounded-[var(--radius-control)] border p-2 text-xs"
            />
            <select
              aria-label={t.userSearch}
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-semibold"
            >
              {filteredUsers.length === 0 ? (
                <option value="">{locale === "ar" ? "لم يتم العثور على طالب" : "No users match filter"}</option>
              ) : (
                filteredUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name ? `${u.name} (${u.email})` : u.email}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Product Select */}
          <div>
            <label htmlFor="targetProduct" className="text-ink mb-1 block text-xs font-bold">
              {t.productSelect}
            </label>
            <select
              id="targetProduct"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-semibold"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {locale === "ar" ? p.titleAr : p.titleEn}
                </option>
              ))}
            </select>
          </div>

          {/* Reason */}
          <div>
            <label htmlFor="actReason" className="text-ink mb-1 block text-xs font-bold">
              {t.reason} (min 3 chars)
            </label>
            <textarea
              id="actReason"
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                locale === "ar"
                  ? "مثال: تم السداد نقدًا / تحويل مباشر خارج المنصة"
                  : "e.g. Direct wire transfer / VIP grant"
              }
              className="border-line bg-surface text-ink placeholder:text-muted/60 block w-full rounded-[var(--radius-control)] border p-2.5 text-xs"
            />
          </div>

          {error && (
            <div className="rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-xs font-semibold text-rose-500">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !selectedUserId || !selectedProductId || reason.trim().length < 3}
            className="bg-primary hover:bg-primary-hover text-surface flex min-h-[44px] w-full items-center justify-center rounded-[var(--radius-control)] px-5 py-2.5 text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            {submitting ? "..." : t.submit}
          </button>
        </form>
      </div>
    </div>
  );
}
