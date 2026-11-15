"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { deleteMyAccount } from "@/server/modules/users/controller/account.controller";
import { adminDeleteAccount } from "@/server/modules/users/controller/admin-users.controller";

const errorText = (code: string, ar: boolean) =>
  ({
    "account.confirm_mismatch": ar ? "الإيميل اللي كتبته مش مطابق للحساب." : "The email doesn't match this account.",
    "account.staff_account": ar
      ? "حسابات المدرسين والإدارة مابتتمسحش من هنا. كلّم الإدارة."
      : "Staff accounts can't be deleted here. Contact the admins.",
    "account.balance_owed": ar
      ? "الحساب ليه فلوس مستحقة. لازم تتسجل الدفعة الأول."
      : "This account is still owed money. Record the payout first.",
  })[code] ?? (ar ? "حصلت مشكلة، جرّب تاني." : "Something went wrong. Try again.");

/**
 * Account deletion (FR-011, RULE-019). The person types the account's email to confirm.
 * Own account: then the browser goes home (all sessions are gone). Admin: the list refreshes.
 */
export function DeleteAccount({
  locale,
  email,
  userId,
  mode,
  onDone,
}: {
  locale: string;
  email: string;
  userId?: string;
  mode: "self" | "admin";
  onDone?: () => void;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          mode === "self"
            ? "min-h-[44px] rounded-[var(--radius-control)] border border-rose-300 px-4 text-sm font-bold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950"
            : "text-xs font-bold text-rose-700 hover:underline dark:text-rose-300"
        }
      >
        {ar
          ? mode === "self"
            ? "امسح حسابي"
            : "امسح الحساب"
          : mode === "self"
            ? "Delete my account"
            : "Delete account"}
      </button>
    );

  // Portal: theme layouts can create stacking contexts that trap a fixed overlay.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-title"
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/40 p-4"
    >
      <form
        className="bg-surface w-full max-w-md rounded-[var(--radius-card)] p-6 text-start shadow-xl"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const res = mode === "self" ? await deleteMyAccount(typed) : await adminDeleteAccount(userId!, typed);
          setBusy(false);
          if (!res.ok) return setError(errorText(res.error, ar));
          if (mode === "self") {
            // Sessions were deleted on the server: go home and re-render as a visitor.
            router.replace(`/${locale}`);
            router.refresh();
          } else {
            setOpen(false);
            onDone?.();
          }
        }}
      >
        <h2 id="delete-title" className="text-ink text-lg font-black">
          {ar ? "مسح الحساب نهائيًا" : "Delete the account permanently"}
        </h2>
        <ul className="text-muted mt-3 list-disc space-y-1 ps-5 text-sm">
          <li>
            {ar
              ? "الاسم والإيميل والملف الشخصي والتقدم والإشعارات هيتمسحوا."
              : "Name, email, profile, progress and notifications are erased."}
          </li>
          <li>
            {ar ? "الاشتراكات هتتقفل ومش هينفع ترجع للحساب ده." : "Access ends and this account can't be recovered."}
          </li>
          <li>
            {ar
              ? "سجلات الدفع بتفضل محفوظة من غير بيانات شخصية (للحسابات)."
              : "Payment records stay, without personal data (accounting)."}
          </li>
        </ul>
        <label className="text-ink mt-4 block text-sm font-bold">
          {ar ? "اكتب الإيميل للتأكيد:" : "Type the email to confirm:"}{" "}
          <bdi dir="ltr" className="text-muted font-mono">
            {email}
          </bdi>
          <input
            type="email"
            dir="ltr"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="border-line bg-surface text-ink mt-2 min-h-[44px] w-full rounded-[var(--radius-control)] border px-3 text-sm font-normal"
          />
        </label>
        {error && (
          <p role="alert" className="mt-3 text-sm font-bold text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => setOpen(false)}
            className="border-line text-ink min-h-[44px] rounded-[var(--radius-control)] border px-4 text-sm font-bold"
          >
            {ar ? "رجوع" : "Back"}
          </button>
          <button
            type="submit"
            disabled={!matches || busy}
            className="min-h-[44px] rounded-[var(--radius-control)] bg-rose-700 px-4 text-sm font-bold text-white disabled:opacity-40"
          >
            {ar ? "امسح نهائيًا" : "Delete permanently"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
