import type { Locale } from "@/i18n/config";
import type { OutgoingEmail } from "@/server/integrations/email";

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const copy = {
  verify: {
    ar: {
      subject: "أكّد إيميلك في نتعلم",
      lead: "أهلًا {name}، اضغط على الزرار ده عشان تأكّد إيميلك وتبدأ:",
      button: "أكّد الإيميل",
      ignore: "لو مش إنت اللي عملت الحساب ده، تجاهل الرسالة.",
    },
    en: {
      subject: "Confirm your email for Nata3lm",
      lead: "Hi {name}, press the button to confirm your email and get started:",
      button: "Confirm email",
      ignore: "If you didn't create this account, ignore this email.",
    },
  },
  reset: {
    ar: {
      subject: "غيّر باسورد نتعلم",
      lead: "أهلًا {name}، اضغط على الزرار ده عشان تختار باسورد جديد. اللينك شغال لمدة ساعة.",
      button: "اختار باسورد جديد",
      ignore: "لو مش إنت اللي طلبت ده، تجاهل الرسالة وباسوردك مش هيتغير.",
    },
    en: {
      subject: "Reset your Nata3lm password",
      lead: "Hi {name}, press the button to choose a new password. The link works for one hour.",
      button: "Choose a new password",
      ignore: "If you didn't ask for this, ignore this email and your password stays the same.",
    },
  },
} as const;

export function authEmail(
  kind: keyof typeof copy,
  locale: Locale,
  to: string,
  name: string,
  url: string,
): OutgoingEmail {
  const c = copy[kind][locale];
  const lead = c.lead.replace("{name}", name);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="margin:0;background:#f5f7fb;font-family:Tahoma,Arial,sans-serif;color:#101828">
<div style="max-width:520px;margin:24px auto;background:#ffffff;border:1px solid #dce3ee;border-radius:14px;padding:28px">
<p style="font-size:22px;font-weight:700;margin:0 0 16px">${locale === "ar" ? "نتعلم" : "Nata3lm"}</p>
<p style="font-size:16px;line-height:1.8;margin:0 0 20px">${escape(lead)}</p>
<p style="margin:0 0 20px"><a href="${escape(url)}" style="display:inline-block;background:#4338ca;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">${c.button}</a></p>
<p style="font-size:13px;color:#475467;line-height:1.7;margin:0">${c.ignore}</p>
</div></body></html>`;
  return { to, kind, subject: c.subject, text: `${lead}\n\n${url}\n\n${c.ignore}`, html };
}
