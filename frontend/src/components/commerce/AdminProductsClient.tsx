"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatSar } from "@shared/money";
import { saveProductAction } from "@/server/modules/commerce/controller/commerce.controller";

export type AdminProductItem = {
  id: string;
  type: "term" | "lifetime" | "lesson" | "bundle";
  titleAr: string;
  titleEn: string;
  priceHalalas: number;
  oldPriceHalalas: number | null;
  installmentsAllowed: boolean;
  active: boolean;
  createdAt: Date;
};

type CourseOption = {
  id: string;
  titleAr: string;
  titleEn: string;
  slug: string;
};

type Props = {
  locale: Locale;
  dict: Dictionary;
  products: AdminProductItem[];
  courses: CourseOption[];
};

export function AdminProductsClient({ locale, dict, products, courses }: Props) {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [type, setType] = useState<"term" | "lifetime" | "lesson" | "bundle">("term");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [priceSar, setPriceSar] = useState<string>("");
  const [oldPriceSar, setOldPriceSar] = useState<string>("");
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [installmentsAllowed, setInstallmentsAllowed] = useState(false);
  const [date1, setDate1] = useState("");
  const [date2, setDate2] = useState("");
  const [date3, setDate3] = useState("");
  const [active, setActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t = dict.admin.products;

  function openCreate() {
    setEditingId(null);
    setType("term");
    setTitleAr("");
    setTitleEn("");
    setPriceSar("");
    setOldPriceSar("");
    setSelectedCourseIds(courses.length > 0 ? [courses[0].id] : []);
    setInstallmentsAllowed(false);
    setDate1("");
    setDate2("");
    setDate3("");
    setActive(true);
    setError(null);
    setShowModal(true);
  }

  function handleCourseToggle(id: string) {
    if (type === "bundle") {
      if (selectedCourseIds.includes(id)) {
        setSelectedCourseIds(selectedCourseIds.filter((c) => c !== id));
      } else {
        setSelectedCourseIds([...selectedCourseIds, id]);
      }
    } else {
      setSelectedCourseIds([id]);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const priceNum = parseFloat(priceSar);
    if (isNaN(priceNum) || priceNum < 0) {
      setError(locale === "ar" ? "يرجى إدخال سعر صحيح بالريال" : "Please enter a valid price in SAR");
      return;
    }
    const priceHalalas = Math.round(priceNum * 100);

    let oldPriceHalalas: number | null = null;
    if (oldPriceSar.trim()) {
      const oldNum = parseFloat(oldPriceSar);
      if (!isNaN(oldNum) && oldNum > 0) {
        oldPriceHalalas = Math.round(oldNum * 100);
        if (oldPriceHalalas <= priceHalalas) {
          setError(
            locale === "ar"
              ? "السعر القديم يجب أن يكون أعلى من السعر الحالي"
              : "Old price must be strictly higher than current price",
          );
          return;
        }
      }
    }

    if (type === "bundle" && selectedCourseIds.length < 2) {
      setError(locale === "ar" ? "الباقة الشاملة تتطلب اختيار مادتين على الأقل" : "A bundle requires 2+ courses");
      return;
    }
    if (type !== "bundle" && selectedCourseIds.length !== 1) {
      setError(locale === "ar" ? "يرجى اختيار مادة واحدة فقط" : "Please select exactly one course");
      return;
    }

    const instDates: string[] = [];
    if (installmentsAllowed) {
      if (date1) instDates.push(date1);
      if (date2) instDates.push(date2);
      if (date3) instDates.push(date3);
      if (instDates.length < 2) {
        setError(
          locale === "ar"
            ? "التقسيط يتطلب تحديد موعدين أو 3 مواعيد للأقساط"
            : "Installments require 2 or 3 installment dates",
        );
        return;
      }
    }

    setSaving(true);

    try {
      const payload = {
        type,
        titleAr: titleAr.trim(),
        titleEn: titleEn.trim(),
        priceHalalas,
        oldPriceHalalas,
        installmentsAllowed,
        active,
        courseIds: selectedCourseIds,
        installmentDates: instDates,
      };

      const res = await saveProductAction(payload, editingId || undefined);
      if (res.ok) {
        setShowModal(false);
        router.refresh();
      } else {
        setError(res.error || dict.errors.server);
      }
    } catch {
      setError(dict.errors.server);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">{t.title}</h1>
          <p className="text-muted mt-1 text-sm">
            {locale === "ar"
              ? "إدارة باقات وأسعار المواد والتقسيط والمنتجات المتاحة للطلاب"
              : "Manage course products, pricing, installments and catalog offerings"}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="bg-primary hover:bg-primary-hover text-surface flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-5 py-2.5 text-sm font-bold shadow-sm transition-colors"
        >
          + {t.addProduct}
        </button>
      </div>

      <div className="border-line bg-surface overflow-x-auto rounded-[var(--radius-card)] border shadow-xs">
        <table className="w-full text-start text-xs sm:text-sm">
          <thead className="bg-surface-2 text-muted border-line border-b text-[11px] font-bold uppercase">
            <tr>
              <th className="p-3 text-start">{t.type}</th>
              <th className="p-3 text-start">{t.titleAr}</th>
              <th className="p-3 text-start">{t.priceSar}</th>
              <th className="p-3 text-center">{t.installmentsAllowed}</th>
              <th className="p-3 text-center">{t.active}</th>
              <th className="p-3 text-end">{dict.admin.table.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {products.map((p) => {
              const title = locale === "ar" ? p.titleAr : p.titleEn;
              return (
                <tr key={p.id} className="hover:bg-surface-2/40 transition-colors">
                  <td className="p-3">
                    <span className="border-line bg-surface-2 text-ink rounded border px-2 py-0.5 text-xs font-semibold">
                      {p.type}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="text-ink font-bold">{title}</div>
                    <div className="text-muted text-xs">{locale === "ar" ? p.titleEn : p.titleAr}</div>
                  </td>
                  <td className="p-3">
                    <div className="font-display text-primary font-bold">{formatSar(p.priceHalalas, locale)}</div>
                    {p.oldPriceHalalas && (
                      <div className="text-muted text-xs line-through">{formatSar(p.oldPriceHalalas, locale)}</div>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    {p.installmentsAllowed ? (
                      <span className="font-bold text-emerald-600">✓</span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        p.active ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"
                      }`}
                    >
                      {p.active ? dict.admin.statusActive : dict.admin.statusSuspended}
                    </span>
                  </td>
                  <td className="p-3 text-end">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(p.id);
                        setType(p.type);
                        setTitleAr(p.titleAr);
                        setTitleEn(p.titleEn);
                        setPriceSar((p.priceHalalas / 100).toString());
                        setOldPriceSar(p.oldPriceHalalas ? (p.oldPriceHalalas / 100).toString() : "");
                        setInstallmentsAllowed(p.installmentsAllowed);
                        setActive(p.active);
                        setShowModal(true);
                      }}
                      className="border-line bg-surface hover:bg-surface-2 text-ink rounded border px-3 py-1 text-xs font-bold transition-colors"
                    >
                      {t.edit}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Product Form Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="border-line bg-surface max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[var(--radius-card)] border p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="font-display text-ink text-lg font-bold">{editingId ? t.edit : t.addProduct}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-muted hover:text-ink text-sm">
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pType" className="text-ink mb-1 block text-xs font-bold">
                    {t.type}
                  </label>
                  <select
                    id="pType"
                    value={type}
                    onChange={(e) => setType(e.target.value as typeof type)}
                    className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs font-semibold"
                  >
                    <option value="term">{locale === "ar" ? "فصل دراسي (Term)" : "Term"}</option>
                    <option value="lifetime">{locale === "ar" ? "مدى الحياة (Lifetime)" : "Lifetime"}</option>
                    <option value="bundle">{locale === "ar" ? "باقة شاملة (Bundle)" : "Bundle"}</option>
                    <option value="lesson">{locale === "ar" ? "درس واحد (Lesson)" : "Lesson"}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="active" className="text-ink mb-1 block text-xs font-bold">
                    {t.active}
                  </label>
                  <label className="flex min-h-[42px] cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      id="active"
                      type="checkbox"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                      className="h-4 w-4 rounded"
                    />
                    <span>{locale === "ar" ? "المنتج متاح للشراء في المتجر" : "Product active for purchase"}</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="titleAr" className="text-ink mb-1 block text-xs font-bold">
                    {t.titleAr}
                  </label>
                  <input
                    id="titleAr"
                    type="text"
                    required
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="titleEn" className="text-ink mb-1 block text-xs font-bold">
                    {t.titleEn}
                  </label>
                  <input
                    id="titleEn"
                    type="text"
                    required
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="priceSar" className="text-ink mb-1 block text-xs font-bold">
                    {t.priceSar}
                  </label>
                  <input
                    id="priceSar"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={priceSar}
                    onChange={(e) => setPriceSar(e.target.value)}
                    placeholder="e.g. 450"
                    className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 font-mono text-xs font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="oldPriceSar" className="text-ink mb-1 block text-xs font-bold">
                    {t.oldPriceSar}
                  </label>
                  <input
                    id="oldPriceSar"
                    type="number"
                    step="0.01"
                    min="0"
                    value={oldPriceSar}
                    onChange={(e) => setOldPriceSar(e.target.value)}
                    placeholder="e.g. 600"
                    className="border-line bg-surface text-ink block w-full rounded-[var(--radius-control)] border p-2.5 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Courses selection */}
              <div>
                <label className="text-ink mb-1 block text-xs font-bold">
                  {t.selectCourses}{" "}
                  {type === "bundle"
                    ? locale === "ar"
                      ? "(اختر مادتين أو أكثر)"
                      : "(Choose 2+ courses)"
                    : locale === "ar"
                      ? "(اختر مادة واحدة)"
                      : "(Choose 1 course)"}
                </label>
                <div className="border-line max-h-36 space-y-1 overflow-y-auto rounded-[var(--radius-control)] border p-2">
                  {courses.map((c) => {
                    const isSelected = selectedCourseIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className={`flex cursor-pointer items-center gap-2 rounded p-1.5 text-xs transition-colors ${
                          isSelected ? "bg-primary/10 text-primary font-bold" : "hover:bg-surface-2 text-ink"
                        }`}
                      >
                        <input
                          type={type === "bundle" ? "checkbox" : "radio"}
                          name="courseChoice"
                          checked={isSelected}
                          onChange={() => handleCourseToggle(c.id)}
                          className="h-3.5 w-3.5 rounded"
                        />
                        <span>{locale === "ar" ? c.titleAr : c.titleEn}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Installments options (only for term or bundle) */}
              {(type === "term" || type === "bundle") && (
                <div className="bg-surface-2/40 space-y-3 rounded-[var(--radius-control)] p-4">
                  <label className="text-ink flex cursor-pointer items-center gap-2 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={installmentsAllowed}
                      onChange={(e) => setInstallmentsAllowed(e.target.checked)}
                      className="h-4 w-4 rounded"
                    />
                    <span>{t.installmentsAllowed}</span>
                  </label>

                  {installmentsAllowed && (
                    <div className="space-y-2">
                      <span className="text-muted block text-xs font-semibold">{t.installmentDates}:</span>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          type="date"
                          value={date1}
                          onChange={(e) => setDate1(e.target.value)}
                          className="border-line bg-surface text-ink rounded border p-2 text-xs"
                        />
                        <input
                          type="date"
                          value={date2}
                          onChange={(e) => setDate2(e.target.value)}
                          className="border-line bg-surface text-ink rounded border p-2 text-xs"
                        />
                        <input
                          type="date"
                          value={date3}
                          onChange={(e) => setDate3(e.target.value)}
                          className="border-line bg-surface text-ink rounded border p-2 text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div className="rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-xs font-semibold text-rose-500">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="border-line bg-surface text-ink hover:bg-surface-2 rounded-[var(--radius-control)] border px-4 py-2 text-xs font-bold"
                >
                  {dict.admin.payments.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-primary hover:bg-primary-hover text-surface rounded-[var(--radius-control)] px-5 py-2 text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {saving ? "..." : t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
