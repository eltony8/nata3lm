"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  decideRefundAction,
  extendDueAction,
  saveCouponAction,
  saveSettingAction,
  unlockOrderAction,
  waiveDueAction,
} from "@/server/modules/commerce/controller/commerce.controller";
import {
  saveMarketerByEmailAction,
  saveSiteSettingsAction,
} from "@/server/modules/commerce/controller/admin-commerce.controller";

/** Client forms for the admin commerce and site screens (owner request: full admin control). */

export const inputCls =
  "border-line bg-surface text-ink min-h-[44px] w-full rounded-[var(--radius-control)] border px-3 text-sm";
const btn =
  "bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-5 text-sm font-bold disabled:opacity-50";
const ghost =
  "border-line text-ink min-h-[36px] rounded-[var(--radius-control)] border px-3 text-xs font-bold disabled:opacity-50";

function Msg({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p
      role={msg.ok ? "status" : "alert"}
      className={`text-sm font-bold ${msg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
    >
      {msg.text}
    </p>
  );
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 text-sm font-bold ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {children}
    </label>
  );
}

/* ───────────── Coupons ───────────── */

export type CouponRow = {
  id: string;
  code: string;
  kind: "percent" | "fixed";
  value: number;
  startsAt: Date | string | null;
  endsAt: Date | string | null;
  maxUses: number | null;
  perUserLimit: number;
  productIds: string[];
  active: boolean;
};

export function CouponForm({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [kind, setKind] = useState<"percent" | "fixed">("percent");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="grid gap-3 sm:grid-cols-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const v = Number(f.get("value"));
        const date = (k: string) => (f.get(k) ? new Date(String(f.get(k))).toISOString() : null);
        setBusy(true);
        const res = await saveCouponAction({
          code: String(f.get("code")),
          kind,
          value: kind === "percent" ? Math.round(v * 100) : Math.round(v * 100),
          maxUses: f.get("maxUses") ? Number(f.get("maxUses")) : null,
          perUserLimit: Number(f.get("perUserLimit") || 1),
          startsAt: date("startsAt"),
          endsAt: date("endsAt"),
          active: true,
        });
        setBusy(false);
        setMsg(
          res.ok
            ? { ok: true, text: ar ? "اتعمل الكوبون." : "Coupon created." }
            : {
                ok: false,
                text: ar ? "راجع البيانات (الكود ممكن يكون مستخدم)." : "Check the fields (code may exist).",
              },
        );
        if (res.ok) {
          (e.target as HTMLFormElement).reset();
          router.refresh();
        }
      }}
    >
      <Field label={ar ? "الكود" : "Code"}>
        <input
          name="code"
          required
          minLength={3}
          maxLength={30}
          pattern="[A-Za-z0-9_-]+"
          dir="ltr"
          className={`${inputCls} uppercase`}
        />
      </Field>
      <Field label={ar ? "النوع" : "Type"}>
        <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="percent">{ar ? "نسبة %" : "Percent %"}</option>
          <option value="fixed">{ar ? "مبلغ ثابت (ريال)" : "Fixed (SAR)"}</option>
        </select>
      </Field>
      <Field label={kind === "percent" ? (ar ? "النسبة %" : "Percent") : ar ? "المبلغ (ريال)" : "Amount (SAR)"}>
        <input
          name="value"
          type="number"
          step="0.01"
          min="0.01"
          max={kind === "percent" ? 100 : undefined}
          required
          className={inputCls}
        />
      </Field>
      <Field label={ar ? "أقصى عدد استخدامات (فاضي = مفتوح)" : "Max uses (empty = unlimited)"}>
        <input name="maxUses" type="number" min={1} className={inputCls} />
      </Field>
      <Field label={ar ? "لكل طالب" : "Per student"}>
        <input name="perUserLimit" type="number" min={1} max={100} defaultValue={1} className={inputCls} />
      </Field>
      <span />
      <Field label={ar ? "يبدأ" : "Starts"}>
        <input name="startsAt" type="datetime-local" className={inputCls} />
      </Field>
      <Field label={ar ? "ينتهي" : "Ends"}>
        <input name="endsAt" type="datetime-local" className={inputCls} />
      </Field>
      <div className="flex items-end">
        <button type="submit" disabled={busy} className={btn}>
          {ar ? "اعمل الكوبون" : "Create coupon"}
        </button>
      </div>
      <div className="sm:col-span-3">
        <Msg msg={msg} />
      </div>
    </form>
  );
}

export function CouponToggle({ locale, coupon }: { locale: string; coupon: CouponRow }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className={ghost}
      onClick={async () => {
        setBusy(true);
        const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);
        await saveCouponAction(
          { ...coupon, startsAt: iso(coupon.startsAt), endsAt: iso(coupon.endsAt), active: !coupon.active },
          coupon.id,
        );
        setBusy(false);
        router.refresh();
      }}
    >
      {coupon.active ? (ar ? "وقّفه" : "Disable") : ar ? "شغّله" : "Enable"}
    </button>
  );
}

/* ───────────── Marketers ───────────── */

export function MarketerForm({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="grid gap-3 sm:grid-cols-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        const res = await saveMarketerByEmailAction({
          email: String(f.get("email")),
          code: String(f.get("code")),
          commissionBps: Math.round(Number(f.get("commission")) * 100),
          studentDiscountBps: Math.round(Number(f.get("discount") || 0) * 100),
          active: true,
        });
        setBusy(false);
        setMsg(
          res.ok
            ? { ok: true, text: ar ? "اتعمل الكود." : "Code created." }
            : {
                ok: false,
                text:
                  res.error === "discount.marketer_invalid"
                    ? ar
                      ? "الحساب ده مش مسوّق: ادّيله دور مسوّق من صفحة المستخدمين الأول."
                      : "This account isn't a marketer: grant the role in Users first."
                    : ar
                      ? "الإيميل مش موجود أو الكود مستخدم."
                      : "Email not found or code taken.",
              },
        );
        if (res.ok) {
          (e.target as HTMLFormElement).reset();
          router.refresh();
        }
      }}
    >
      <Field label={ar ? "إيميل المسوّق" : "Marketer email"}>
        <input name="email" type="email" required dir="ltr" className={inputCls} />
      </Field>
      <Field label={ar ? "الكود" : "Code"}>
        <input
          name="code"
          required
          minLength={3}
          maxLength={30}
          pattern="[A-Za-z0-9_-]+"
          dir="ltr"
          className={`${inputCls} uppercase`}
        />
      </Field>
      <Field label={ar ? "عمولته %" : "Commission %"}>
        <input name="commission" type="number" step="0.1" min={0} max={50} required className={inputCls} />
      </Field>
      <Field label={ar ? "خصم الطالب %" : "Student discount %"}>
        <input name="discount" type="number" step="0.1" min={0} max={50} defaultValue={0} className={inputCls} />
      </Field>
      <div className="sm:col-span-4">
        <Msg msg={msg} />
        <button type="submit" disabled={busy} className={`${btn} mt-2`}>
          {ar ? "اعمل كود" : "Create code"}
        </button>
      </div>
    </form>
  );
}

/* ───────────── Refunds ───────────── */

export function RefundDecision({ locale, refundId }: { locale: string; refundId: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [note, setNote] = useState("");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const decide = async (decision: "approved" | "rejected") => {
    if (note.trim().length < 3)
      return setMsg({ ok: false, text: ar ? "اكتب ملاحظة (3 حروف على الأقل)." : "Add a note (3+ characters)." });
    if (
      decision === "approved" &&
      !window.confirm(
        ar ? "الطالب هيفقد الوصول للمادة والأرباح هتترجع. متأكد؟" : "Access ends and earnings are reversed. Continue?",
      )
    )
      return;
    setBusy(true);
    const res = await decideRefundAction(refundId, { decision, note, payoutReference: ref || null });
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: ar ? "ماتسجلش القرار." : "Not saved." });
    router.refresh();
  };
  return (
    <div className="flex flex-col gap-2">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={ar ? "ملاحظة للطالب" : "Note to the student"}
        className={inputCls}
        aria-label={ar ? "ملاحظة" : "Note"}
      />
      <input
        value={ref}
        onChange={(e) => setRef(e.target.value)}
        placeholder={ar ? "رقم تحويل الاسترداد (لو اتقبل)" : "Refund transfer reference (if approved)"}
        className={inputCls}
        dir="ltr"
        aria-label={ar ? "رقم التحويل" : "Reference"}
      />
      <Msg msg={msg} />
      <div className="flex gap-2">
        <button type="button" disabled={busy} className={btn} onClick={() => decide("approved")}>
          {ar ? "اقبل" : "Approve"}
        </button>
        <button
          type="button"
          disabled={busy}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-rose-300 px-5 text-sm font-bold text-rose-700 dark:text-rose-300"
          onClick={() => decide("rejected")}
        >
          {ar ? "ارفض" : "Reject"}
        </button>
      </div>
    </div>
  );
}

/* ───────────── Installments ───────────── */

export function InstallmentActions({
  locale,
  dueId,
  orderId,
  overdue,
}: {
  locale: string;
  dueId: string;
  orderId: string;
  overdue: boolean;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const ask = (q: string) => window.prompt(q)?.trim() ?? "";
  const act = async (fn: () => Promise<{ ok: boolean }>) => {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) window.alert(ar ? "ماتمش. راجع البيانات." : "Failed. Check the input.");
    router.refresh();
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {overdue && (
        <button
          type="button"
          disabled={busy}
          className={ghost}
          onClick={() => {
            const why = ask(ar ? "سبب فتح المادة؟" : "Reason to unlock?");
            if (why.length >= 3) void act(() => unlockOrderAction(orderId, why));
          }}
        >
          {ar ? "افتح المادة" : "Unlock"}
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        className={ghost}
        onClick={() => {
          const date = ask(ar ? "الميعاد الجديد (YYYY-MM-DD)؟" : "New date (YYYY-MM-DD)?");
          const why = date ? ask(ar ? "السبب؟" : "Reason?") : "";
          if (/^\d{4}-\d{2}-\d{2}$/.test(date) && why.length >= 3) void act(() => extendDueAction(dueId, date, why));
        }}
      >
        {ar ? "أجّل" : "Extend"}
      </button>
      <button
        type="button"
        disabled={busy}
        className={ghost}
        onClick={() => {
          const why = ask(ar ? "سبب الإعفاء؟" : "Reason to waive?");
          if (why.length >= 3 && window.confirm(ar ? "القسط ده هيتلغي. متأكد؟" : "Waive this installment?"))
            void act(() => waiveDueAction(dueId, why));
        }}
      >
        {ar ? "اعفيه" : "Waive"}
      </button>
    </div>
  );
}

/* ───────────── Site settings ───────────── */

export type SiteSettings = {
  whatsapp: string;
  supportEmail: string;
  instagram: string;
  x: string;
  tiktok: string;
  youtube: string;
  telegram: string;
  announcementAr: string;
  announcementEn: string;
  announcementLink: string;
  showWhatsappButton: boolean;
};

export function SiteSettingsForm({ locale, initial }: { locale: string; initial: SiteSettings }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const text = (
    k: keyof SiteSettings,
    label: string,
    opts: { dir?: "ltr" | "rtl"; placeholder?: string; wide?: boolean } = {},
  ) => (
    <Field label={label} wide={opts.wide}>
      <input
        className={inputCls}
        dir={opts.dir}
        placeholder={opts.placeholder}
        value={String(s[k])}
        onChange={(e) => setS({ ...s, [k]: e.target.value })}
      />
    </Field>
  );
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg(null);
        const res = await saveSiteSettingsAction({ ...s, whatsapp: s.whatsapp.replace(/\D/g, "") });
        setBusy(false);
        setMsg(
          res.ok
            ? { ok: true, text: ar ? "اتحفظ وظهر على الموقع." : "Saved and live." }
            : {
                ok: false,
                text: ar ? "راجع الروابط (لازم تبدأ بـ https) والأرقام." : "Check the links (https) and numbers.",
              },
        );
        if (res.ok) router.refresh();
      }}
    >
      <h3 className="text-ink text-sm font-black sm:col-span-2">{ar ? "التواصل" : "Contact"}</h3>
      {text("whatsapp", ar ? "رقم الواتساب (بكود الدولة، أرقام بس)" : "WhatsApp (country code, digits)", {
        dir: "ltr",
        placeholder: "9665XXXXXXXX",
      })}
      {text("supportEmail", ar ? "إيميل الدعم" : "Support email", { dir: "ltr" })}
      <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold sm:col-span-2">
        <input
          type="checkbox"
          className="size-5"
          checked={s.showWhatsappButton}
          onChange={(e) => setS({ ...s, showWhatsappButton: e.target.checked })}
        />
        {ar ? "زرار واتساب عائم على كل الصفحات" : "Floating WhatsApp button on every page"}
      </label>
      <h3 className="text-ink mt-2 text-sm font-black sm:col-span-2">{ar ? "السوشيال ميديا" : "Social links"}</h3>
      {text("instagram", "Instagram", { dir: "ltr", placeholder: "https://instagram.com/..." })}
      {text("x", "X (Twitter)", { dir: "ltr", placeholder: "https://x.com/..." })}
      {text("tiktok", "TikTok", { dir: "ltr", placeholder: "https://tiktok.com/@..." })}
      {text("youtube", "YouTube", { dir: "ltr", placeholder: "https://youtube.com/@..." })}
      {text("telegram", "Telegram", { dir: "ltr", placeholder: "https://t.me/..." })}
      <h3 className="text-ink mt-2 text-sm font-black sm:col-span-2">
        {ar ? "شريط إعلان أعلى الموقع" : "Announcement bar"}
      </h3>
      {text("announcementAr", ar ? "الإعلان بالعربي (فاضي = مخفي)" : "Arabic text (empty = hidden)", {
        dir: "rtl",
        wide: true,
      })}
      {text("announcementEn", ar ? "الإعلان بالإنجليزي" : "English text", { dir: "ltr", wide: true })}
      {text("announcementLink", ar ? "رابط الإعلان (اختياري)" : "Link (optional)", {
        dir: "ltr",
        placeholder: "/courses/... أو https://...",
        wide: true,
      })}
      <div className="sm:col-span-2">
        <Msg msg={msg} />
        <button type="submit" disabled={busy} className={`${btn} mt-2`}>
          {ar ? "احفظ" : "Save"}
        </button>
      </div>
    </form>
  );
}

/* ───────────── Video security ───────────── */

export type VideoSecurity = { watermark: boolean; watermarkOpacity: number; paidRequiresProtected: boolean };

export function VideoSecurityForm({ locale, initial }: { locale: string; initial: VideoSecurity }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const res = await saveSettingAction("video_security", v);
        setBusy(false);
        setMsg(
          res.ok ? { ok: true, text: ar ? "اتحفظ." : "Saved." } : { ok: false, text: ar ? "ماتحفظش." : "Not saved." },
        );
        if (res.ok) router.refresh();
      }}
    >
      <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold">
        <input
          type="checkbox"
          className="size-5"
          checked={v.watermark}
          onChange={(e) => setV({ ...v, watermark: e.target.checked })}
        />
        {ar
          ? "علامة مائية متحركة بإيميل الطالب على كل فيديو"
          : "Moving watermark with the student's email on every video"}
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold sm:max-w-xs">
        {ar ? `وضوح العلامة: ${v.watermarkOpacity}%` : `Watermark opacity: ${v.watermarkOpacity}%`}
        <input
          type="range"
          min={5}
          max={60}
          value={v.watermarkOpacity}
          onChange={(e) => setV({ ...v, watermarkOpacity: Number(e.target.value) })}
        />
      </label>
      <label className="flex min-h-[44px] items-start gap-3 text-sm font-bold">
        <input
          type="checkbox"
          className="mt-1 size-5"
          checked={v.paidRequiresProtected}
          onChange={(e) => setV({ ...v, paidRequiresProtected: e.target.checked })}
        />
        <span>
          {ar ? "الدروس المدفوعة تشتغل بفيديو محمي (Bunny) بس" : "Paid lessons play protected (Bunny) video only"}
          <span className="text-muted block text-xs font-normal">
            {ar
              ? "روابط يوتيوب وجوجل درايف ممكن تتنسخ وتتشارك؛ لما تشغّل ده، الطالب مش هيشوفها في الدروس المدفوعة."
              : "YouTube/Drive links can be copied and shared; when on, students don't get them in paid lessons."}
          </span>
        </span>
      </label>
      <Msg msg={msg} />
      <button type="submit" disabled={busy} className={`${btn} self-start`}>
        {ar ? "احفظ" : "Save"}
      </button>
    </form>
  );
}
