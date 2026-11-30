"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  saveHomeSettingsAction,
  saveSiteSettingsAction,
} from "@/server/modules/commerce/controller/admin-commerce.controller";
import type { SettingValue } from "@/server/modules/settings/dto/settings.dto";

export type HomeSettings = SettingValue<"home">;
export type SiteSettings = SettingValue<"site">;

export type HomeCourseOption = {
  id: string;
  titleAr: string;
  titleEn: string;
  code: string | null;
  color: string;
  placeAr: string | null;
  placeEn: string | null;
};

const inputCls =
  "border-line bg-surface text-ink min-h-[42px] w-full rounded-[var(--radius-control)] border px-3 text-sm";
const btn =
  "bg-lime text-lime-ink min-h-[44px] rounded-[var(--radius-control)] px-6 text-sm font-extrabold shadow-xs disabled:opacity-50";
const iconBtn =
  "border-line text-ink grid size-9 place-items-center rounded-[var(--radius-control)] border text-sm font-bold disabled:opacity-30";

export function HomeSettingsForm({
  locale,
  initial,
  initialSite,
  courses,
}: {
  locale: string;
  initial: HomeSettings;
  initialSite: SiteSettings;
  courses: HomeCourseOption[];
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const known = new Set(courses.map((c) => c.id));
  const [tab, setTab] = useState<"sections" | "content" | "contact">("sections");
  const [v, setV] = useState<HomeSettings>({
    ...initial,
    featuredIds: initial.featuredIds.filter((id) => known.has(id)),
  });
  const [s, setS] = useState<SiteSettings>(initialSite);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const byId = new Map(courses.map((c) => [c.id, c]));
  const picked = v.featuredIds.map((id) => byId.get(id)).filter((c): c is HomeCourseOption => !!c);
  const rest = courses.filter((c) => !v.featuredIds.includes(c.id));
  const title = (c: HomeCourseOption) => (ar ? c.titleAr : c.titleEn);
  const place = (c: HomeCourseOption) => (ar ? c.placeAr : c.placeEn);

  const move = (i: number, d: -1 | 1) => {
    const ids = [...v.featuredIds];
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setV({ ...v, featuredIds: ids });
  };
  const remove = (id: string) => setV({ ...v, featuredIds: v.featuredIds.filter((x) => x !== id) });
  const add = (id: string) => v.featuredIds.length < 24 && setV({ ...v, featuredIds: [...v.featuredIds, id] });

  const sectionToggles: { key: keyof HomeSettings; ar: string; en: string }[] = [
    { key: "showHero", ar: "قسم البداية (Hero & البحث)", en: "Hero & Search Banner" },
    { key: "showTracks", ar: "قسم المسارات (الجامعات / القدرات / التحصيلي)", en: "Tracks Section" },
    { key: "showFeatured", ar: "قسم المواد المتاحة / المميزة", en: "Featured Subjects" },
    { key: "showWhyUs", ar: "قسم المميزات (لماذا نتعلم)", en: "Why Us / Features" },
    { key: "showSteps", ar: "قسم خطوات البدء الثلاث", en: "3 Steps Section" },
    { key: "showPayment", ar: "قسم طرق الدفع وسياسة الاسترداد", en: "Payment Methods" },
    { key: "showFaq", ar: "قسم الأسئلة الشائعة", en: "FAQ Section" },
    { key: "showFinalCta", ar: "قسم الدعوة للتسجيل أسفل الصفحة", en: "Final CTA Banner" },
  ];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const [homeRes, siteRes] = await Promise.all([
      saveHomeSettingsAction(v),
      saveSiteSettingsAction({ ...s, whatsapp: s.whatsapp.replace(/\D/g, "") }),
    ]);
    setBusy(false);
    const ok = homeRes.ok && siteRes.ok;
    setMsg(
      ok
        ? {
            ok: true,
            text: ar ? "تم حفظ جميع إعدادات الصفحة الرئيسية والتواصل بنجاح." : "All home and site settings saved.",
          }
        : { ok: false, text: ar ? "تعذر الحفظ، راجع الحقول وحاول مرة أخرى." : "Failed to save, check fields." },
    );
    if (ok) router.refresh();
  };

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSave}>
      {/* Navigation Tabs */}
      <div className="border-line bg-surface-2 flex flex-wrap gap-1.5 rounded-2xl border p-1.5">
        {[
          { id: "sections", label: ar ? "الأقسام والمواد المميزة" : "Sections & Courses" },
          { id: "content", label: ar ? "النصوص والهوية (Hero & CTA)" : "Hero, Brand & Copy" },
          { id: "contact", label: ar ? "الأرقام والإيميل والسوشيال" : "Phones, Email & Social" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`min-h-[40px] flex-1 rounded-xl px-4 text-xs font-extrabold transition-colors ${
              tab === t.id ? "bg-lime text-lime-ink shadow-2xs" : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Sections & Featured Courses */}
      {tab === "sections" && (
        <div className="flex flex-col gap-6">
          <div className="space-y-3">
            <h3 className="text-ink text-sm font-black">
              {ar ? "إظهار وإخفاء أقسام الصفحة الرئيسية" : "Show / Hide Home Page Sections"}
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {sectionToggles.map((item) => {
                const checked = Boolean(v[item.key]);
                return (
                  <label
                    key={item.key}
                    className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                      checked ? "border-lime bg-lime/15 text-ink" : "border-line bg-surface-2/50 text-muted"
                    }`}
                  >
                    <span>{ar ? item.ar : item.en}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setV({ ...v, [item.key]: e.target.checked })}
                      className="size-4 shrink-0"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="border-line grid gap-4 border-t pt-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-bold">
              <span>{ar ? "عنوان قسم المواد (عربي)" : "Featured Section Title (Arabic)"}</span>
              <input
                type="text"
                value={v.featuredTitleAr}
                onChange={(e) => setV({ ...v, featuredTitleAr: e.target.value })}
                placeholder={ar ? "افتراضي: المواد المتاحة" : "Default: المواد المتاحة"}
                className={inputCls}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold">
              <span>{ar ? "عنوان قسم المواد (إنجليزي)" : "Featured Section Title (English)"}</span>
              <input
                type="text"
                dir="ltr"
                value={v.featuredTitleEn}
                onChange={(e) => setV({ ...v, featuredTitleEn: e.target.value })}
                placeholder="Default: Available subjects"
                className={inputCls}
              />
            </label>
          </div>

          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-black">
              {ar ? "ترتيب المواد في الرئيسية" : "Subjects order on the home page"}
            </legend>
            <label className="flex min-h-[44px] items-start gap-3 text-sm font-bold">
              <input
                type="radio"
                name="mode"
                className="mt-1 size-5"
                checked={v.mode === "auto"}
                onChange={() => setV({ ...v, mode: "auto" })}
              />
              <span>
                {ar ? "تلقائي: الأكثر اشتراكًا" : "Automatic: most joined"}
                <span className="text-muted block text-xs font-normal">
                  {ar ? "المنصة بترتّب المواد حسب عدد المشتركين." : "Subjects ordered by number of students."}
                </span>
              </span>
            </label>
            <label className="flex min-h-[44px] items-start gap-3 text-sm font-bold">
              <input
                type="radio"
                name="mode"
                className="mt-1 size-5"
                checked={v.mode === "manual"}
                onChange={() => setV({ ...v, mode: "manual" })}
              />
              <span>{ar ? "يدوي: إنت تختار المواد وترتيبها" : "Manual: you pick the subjects and their order"}</span>
            </label>
          </fieldset>

          {v.mode === "auto" ? (
            <label className="flex flex-col gap-1 text-sm font-bold sm:max-w-xs">
              {ar ? `عدد المواد في الرئيسية: ${v.limit}` : `Subjects on the home page: ${v.limit}`}
              <input
                type="range"
                min={3}
                max={12}
                value={v.limit}
                onChange={(e) => setV({ ...v, limit: Number(e.target.value) })}
              />
            </label>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section aria-labelledby="picked-title" className="flex min-w-0 flex-col gap-2">
                <h3 id="picked-title" className="text-sm font-black">
                  {ar ? `بالترتيب في الرئيسية (${picked.length})` : `In home page order (${picked.length})`}
                </h3>
                {picked.length === 0 ? (
                  <p className="border-line text-muted rounded-[var(--radius-card)] border border-dashed p-4 text-sm">
                    {ar ? "ضيف مواد من القائمة." : "Add subjects from the list."}
                  </p>
                ) : (
                  <ol className="flex flex-col gap-2">
                    {picked.map((c, i) => (
                      <li
                        key={c.id}
                        className="border-line bg-surface flex items-center gap-2 rounded-[var(--radius-control)] border p-2"
                      >
                        <span className="text-muted w-6 text-center text-sm font-black tabular-nums">{i + 1}</span>
                        <span
                          className="size-3 shrink-0 rounded-full"
                          style={{ background: c.color }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">{title(c)}</span>
                          {place(c) && <span className="text-muted block truncate text-xs">{place(c)}</span>}
                        </span>
                        <button
                          type="button"
                          className={iconBtn}
                          disabled={i === 0}
                          onClick={() => move(i, -1)}
                          aria-label={ar ? `طلّع ${title(c)} لفوق` : `Move ${title(c)} up`}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className={iconBtn}
                          disabled={i === picked.length - 1}
                          onClick={() => move(i, 1)}
                          aria-label={ar ? `نزّل ${title(c)} لتحت` : `Move ${title(c)} down`}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className={iconBtn}
                          onClick={() => remove(c.id)}
                          aria-label={ar ? `شيل ${title(c)} من الرئيسية` : `Remove ${title(c)} from the home page`}
                        >
                          ✕
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
              <section aria-labelledby="rest-title" className="flex min-w-0 flex-col gap-2">
                <h3 id="rest-title" className="text-sm font-black">
                  {ar ? "باقي المواد المنشورة" : "Other published subjects"}
                </h3>
                {rest.length === 0 ? (
                  <p className="text-muted text-sm">{ar ? "كل المواد ظاهرة." : "Every subject is shown."}</p>
                ) : (
                  <ul className="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
                    {rest.map((c) => (
                      <li
                        key={c.id}
                        className="border-line flex items-center gap-2 rounded-[var(--radius-control)] border p-2"
                      >
                        <span
                          className="size-3 shrink-0 rounded-full"
                          style={{ background: c.color }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">{title(c)}</span>
                          {place(c) && <span className="text-muted block truncate text-xs">{place(c)}</span>}
                        </span>
                        <button
                          type="button"
                          className="border-line text-primary min-h-[36px] rounded-[var(--radius-control)] border px-3 text-xs font-bold"
                          onClick={() => add(c.id)}
                          aria-label={ar ? `ضيف ${title(c)} للرئيسية` : `Add ${title(c)} to the home page`}
                        >
                          {ar ? "+ ضيف" : "+ Add"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Hero, Brand & CTA Copy */}
      {tab === "content" && (
        <div className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-bold">
              <span>{ar ? "اسم المنصة (عربي)" : "Brand Name (Arabic)"}</span>
              <input
                type="text"
                value={s.brandNameAr}
                onChange={(e) => setS({ ...s, brandNameAr: e.target.value })}
                className={inputCls}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold">
              <span>{ar ? "اسم المنصة (إنجليزي)" : "Brand Name (English)"}</span>
              <input
                type="text"
                dir="ltr"
                value={s.brandNameEn}
                onChange={(e) => setS({ ...s, brandNameEn: e.target.value })}
                className={inputCls}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold">
              <span>{ar ? "وصف المنصة في الفوتر (عربي)" : "Footer Tagline (Arabic)"}</span>
              <input
                type="text"
                value={s.footerDescAr}
                onChange={(e) => setS({ ...s, footerDescAr: e.target.value })}
                placeholder={ar ? "اتركه فارغاً لاستخدام النص الافتراضي" : "Leave empty for default"}
                className={inputCls}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold">
              <span>{ar ? "وصف المنصة في الفوتر (إنجليزي)" : "Footer Tagline (English)"}</span>
              <input
                type="text"
                dir="ltr"
                value={s.footerDescEn}
                onChange={(e) => setS({ ...s, footerDescEn: e.target.value })}
                className={inputCls}
              />
            </label>
          </div>

          <div className="border-line space-y-4 border-t pt-4">
            <h3 className="text-ink text-sm font-black">{ar ? "نصوص واجهة البداية (Hero)" : "Hero Section Texts"}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "الشارة العلوية (عربي)" : "Hero Badge (Arabic)"}</span>
                <input
                  type="text"
                  value={v.heroBadgeAr}
                  onChange={(e) => setV({ ...v, heroBadgeAr: e.target.value })}
                  placeholder="شرح جامعي + القدرات والتحصيلي"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "الشارة العلوية (إنجليزي)" : "Hero Badge (English)"}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={v.heroBadgeEn}
                  onChange={(e) => setV({ ...v, heroBadgeEn: e.target.value })}
                  placeholder="University lectures + Qudurat and Tahsili"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "العنوان الرئيسي (عربي)" : "Hero Title (Arabic)"}</span>
                <input
                  type="text"
                  value={v.heroTitleAr}
                  onChange={(e) => setV({ ...v, heroTitleAr: e.target.value })}
                  placeholder="افهم مادتك من أول مرة، وادخل الاختبار واثقًا"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "العنوان الرئيسي (إنجليزي)" : "Hero Title (English)"}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={v.heroTitleEn}
                  onChange={(e) => setV({ ...v, heroTitleEn: e.target.value })}
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "النص التوضيحي (عربي)" : "Hero Subtitle (Arabic)"}</span>
                <textarea
                  rows={2}
                  value={v.heroSubtitleAr}
                  onChange={(e) => setV({ ...v, heroSubtitleAr: e.target.value })}
                  className={`${inputCls} py-2`}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "النص التوضيحي (إنجليزي)" : "Hero Subtitle (English)"}</span>
                <textarea
                  rows={2}
                  dir="ltr"
                  value={v.heroSubtitleEn}
                  onChange={(e) => setV({ ...v, heroSubtitleEn: e.target.value })}
                  className={`${inputCls} py-2`}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "زر البدء الأساسي (عربي)" : "Primary CTA Button (Arabic)"}</span>
                <input
                  type="text"
                  value={v.heroPrimaryBtnAr}
                  onChange={(e) => setV({ ...v, heroPrimaryBtnAr: e.target.value })}
                  placeholder="ابدأ بدرس مجاني"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "الزر الثانوي (عربي)" : "Secondary CTA Button (Arabic)"}</span>
                <input
                  type="text"
                  value={v.heroSecondaryBtnAr}
                  onChange={(e) => setV({ ...v, heroSecondaryBtnAr: e.target.value })}
                  placeholder="تصفّح الجامعات"
                  className={inputCls}
                />
              </label>
            </div>
          </div>

          <div className="border-line space-y-4 border-t pt-4">
            <h3 className="text-ink text-sm font-black">
              {ar ? "نصوص الدعوة للتسجيل (أسفل الصفحة)" : "Final CTA Texts"}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "العنوان (عربي)" : "CTA Title (Arabic)"}</span>
                <input
                  type="text"
                  value={v.ctaTitleAr}
                  onChange={(e) => setV({ ...v, ctaTitleAr: e.target.value })}
                  placeholder="ابدأ اليوم بدرس مجاني"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "العنوان (إنجليزي)" : "CTA Title (English)"}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={v.ctaTitleEn}
                  onChange={(e) => setV({ ...v, ctaTitleEn: e.target.value })}
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "الوصف (عربي)" : "CTA Subtitle (Arabic)"}</span>
                <input
                  type="text"
                  value={v.ctaSubtitleAr}
                  onChange={(e) => setV({ ...v, ctaSubtitleAr: e.target.value })}
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold">
                <span>{ar ? "الوصف (إنجليزي)" : "CTA Subtitle (English)"}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={v.ctaSubtitleEn}
                  onChange={(e) => setV({ ...v, ctaSubtitleEn: e.target.value })}
                  className={inputCls}
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Phones, Email, Social & Announcement */}
      {tab === "contact" && (
        <div className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-bold">
              <span>{ar ? "رقم الهاتف / خدمة العملاء" : "Customer Support Phone"}</span>
              <input
                type="tel"
                dir="ltr"
                value={s.phone}
                onChange={(e) => setS({ ...s, phone: e.target.value })}
                placeholder="+966 5x xxx xxxx"
                className={inputCls}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold">
              <span>{ar ? "رقم الواتساب (أرقام فقط بكود الدولة)" : "WhatsApp Number (digits with country code)"}</span>
              <input
                type="text"
                dir="ltr"
                value={s.whatsapp}
                onChange={(e) => setS({ ...s, whatsapp: e.target.value })}
                placeholder="9665xxxxxxxx"
                className={inputCls}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold sm:col-span-2">
              <span>{ar ? "البريد الإلكتروني للدعم والتواصل" : "Support Email"}</span>
              <input
                type="email"
                dir="ltr"
                value={s.supportEmail}
                onChange={(e) => setS({ ...s, supportEmail: e.target.value })}
                placeholder="support@nata3lm.com"
                className={inputCls}
              />
            </label>
            <label className="flex min-h-[44px] items-center gap-2.5 text-xs font-bold sm:col-span-2">
              <input
                type="checkbox"
                checked={s.showWhatsappButton}
                onChange={(e) => setS({ ...s, showWhatsappButton: e.target.checked })}
                className="size-4"
              />
              <span>{ar ? "إظهار زر الواتساب العائم للطلاب في كل الصفحات" : "Show floating WhatsApp button"}</span>
            </label>
          </div>

          <div className="border-line space-y-3 border-t pt-4">
            <h3 className="text-ink text-sm font-black">
              {ar ? "روابط السوشيال ميديا (https://...)" : "Social Media Links"}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["instagram", "x", "tiktok", "youtube", "telegram"] as const).map((net) => (
                <label key={net} className="flex flex-col gap-1 text-xs font-bold">
                  <span className="uppercase">{net}</span>
                  <input
                    type="url"
                    dir="ltr"
                    value={s[net]}
                    onChange={(e) => setS({ ...s, [net]: e.target.value })}
                    placeholder={`https://${net}.com/...`}
                    className={inputCls}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="border-line space-y-3 border-t pt-4">
            <h3 className="text-ink text-sm font-black">{ar ? "شريط الإعلان العلوي" : "Top Announcement Bar"}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-bold">
                <span>{ar ? "نص الإعلان (عربي)" : "Announcement (Arabic)"}</span>
                <input
                  type="text"
                  value={s.announcementAr}
                  onChange={(e) => setS({ ...s, announcementAr: e.target.value })}
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-bold">
                <span>{ar ? "نص الإعلان (إنجليزي)" : "Announcement (English)"}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={s.announcementEn}
                  onChange={(e) => setS({ ...s, announcementEn: e.target.value })}
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-bold sm:col-span-2">
                <span>{ar ? "رابط الإعلان (/courses أو https://...)" : "Announcement Link"}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={s.announcementLink}
                  onChange={(e) => setS({ ...s, announcementLink: e.target.value })}
                  placeholder="/courses"
                  className={inputCls}
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {msg && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-sm font-bold ${msg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
        >
          {msg.text}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className={btn}>
          {busy ? (ar ? "جاري الحفظ..." : "Saving...") : ar ? "حفظ جميع الإعدادات" : "Save All Settings"}
        </button>
        <a
          href={`/${locale}`}
          target="_blank"
          rel="noopener noreferrer"
          className="border-line bg-surface-2 text-ink hover:border-primary inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border px-5 text-sm font-bold no-underline"
        >
          {ar ? "معاينة الصفحة الرئيسية ↗" : "Preview Home Page ↗"}
        </a>
      </div>
    </form>
  );
}
