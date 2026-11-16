"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import { formatSar } from "@shared/money";
import type { TeacherPackageDto } from "@/server/modules/commerce/service/packages.service";
import { proposePackageAction } from "@/server/modules/commerce/controller/wallet.controller";

type Props = {
  locale: Locale;
  courses: { id: string; titleAr: string; titleEn: string }[];
  packages: TeacherPackageDto[];
};

/** Teacher: offer two or more of your subjects together at one price (the admin turns it on). */
export function TeacherPackagesClient({ locale, courses, packages }: Props) {
  const ar = locale === "ar";
  const t = (a: string, e: string) => (ar ? a : e);
  const router = useRouter();
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [price, setPrice] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = (id: string) => {
    const c = courses.find((x) => x.id === id);
    return c ? (ar ? c.titleAr : c.titleEn) : id;
  };

  async function submit() {
    setMsg(null);
    setBusy(true);
    const res = await proposePackageAction({
      titleAr,
      titleEn,
      priceHalalas: Math.round(Number(price) * 100),
      courseIds: picked,
    });
    setBusy(false);
    if (!res.ok) {
      setMsg(
        t(
          "راجع البيانات: اسم عربي وإنجليزي، سعر، ومادتين على الأقل.",
          "Check the form: both names, a price and at least two subjects.",
        ),
      );
      return;
    }
    setMsg(t("اتبعت للإدارة للمراجعة والتفعيل.", "Sent to the admin for review and activation."));
    setTitleAr("");
    setTitleEn("");
    setPrice("");
    setPicked([]);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-black">{t("باكدجات موادي", "My packages")}</h1>
      <p className="text-muted text-sm">
        {t(
          "اجمع أكتر من مادة من موادك في باكدج بسعر واحد. الإدارة بتراجع السعر وتفعّل الباكدج.",
          "Bundle two or more of your subjects at one price. The admin reviews the price and activates it.",
        )}
      </p>

      <section className="border-border bg-surface space-y-4 rounded-2xl border p-5 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={titleAr}
            onChange={(e) => setTitleAr(e.target.value)}
            placeholder={t("اسم الباكدج بالعربي", "Package name (Arabic)")}
            className="border-border bg-background h-11 rounded-xl border px-3 text-sm"
          />
          <input
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            placeholder={t("اسم الباكدج بالإنجليزي", "Package name (English)")}
            dir="ltr"
            className="border-border bg-background h-11 rounded-xl border px-3 text-sm"
          />
        </div>
        <input
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder={t("سعر الباكدج (ريال)", "Package price (SAR)")}
          inputMode="decimal"
          dir="ltr"
          className="border-border bg-background h-11 w-full rounded-xl border px-3 text-sm sm:w-60"
        />
        <fieldset>
          <legend className="mb-2 text-sm font-bold">
            {t("المواد (اختار مادتين أو أكتر)", "Subjects (pick two or more)")}
          </legend>
          <div className="grid gap-2">
            {courses.map((c) => (
              <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  className="size-5"
                  checked={picked.includes(c.id)}
                  onChange={(e) => setPicked(e.target.checked ? [...picked, c.id] : picked.filter((x) => x !== c.id))}
                />
                {ar ? c.titleAr : c.titleEn}
              </label>
            ))}
          </div>
        </fieldset>
        {msg ? (
          <p role="status" className="text-sm font-medium">
            {msg}
          </p>
        ) : null}
        <button
          type="button"
          onClick={submit}
          disabled={busy || picked.length < 2}
          className="bg-brand-gradient min-h-11 rounded-xl px-5 text-sm font-bold text-white disabled:opacity-50"
        >
          {t("ابعت الباكدج للمراجعة", "Send for review")}
        </button>
      </section>

      {packages.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t("باكدجاتك", "Your packages")}</h2>
          <ul className="space-y-3">
            {packages.map((p) => (
              <li key={p.id} className="border-border bg-surface rounded-2xl border p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">{ar ? p.titleAr : p.titleEn}</p>
                  <span className={`text-xs font-bold ${p.active ? "text-success" : "text-muted"}`}>
                    {p.active ? t("شغّال", "Live") : t("مستني الإدارة", "Waiting for admin")}
                  </span>
                </div>
                <p className="text-muted mt-1 text-xs">{p.courseIds.map(name).join(" + ")}</p>
                <p className="mt-1 font-black" dir="ltr">
                  {formatSar(p.priceHalalas, locale)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
