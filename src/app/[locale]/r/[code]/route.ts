import { NextResponse } from "next/server";
import { resolveRefCode } from "@/server/modules/commerce/controller/referral.queries";
import { REF_COOKIE, REF_COOKIE_MAX_AGE } from "@/server/modules/commerce/dto/referral.dto";

/**
 * /<locale>/r/<code>: remembers a marketer or referral code for 30 days (httpOnly cookie), then
 * sends the visitor to the home page (or ?to=/<locale>/... when it's an internal path).
 */
export async function GET(request: Request, { params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  const url = new URL(request.url);
  const to = url.searchParams.get("to");
  const target = to && to.startsWith(`/${locale}/`) && !to.startsWith("//") ? to : `/${locale}`;
  const res = NextResponse.redirect(new URL(target, url.origin));
  const clean = code.trim().toUpperCase().slice(0, 30);
  if (!/^[A-Z0-9_-]{3,30}$/.test(clean)) return res;
  const kind = await resolveRefCode(clean);
  if (kind) {
    res.cookies.set(REF_COOKIE, `${kind}:${clean}`, {
      httpOnly: true,
      sameSite: "lax",
      secure: url.protocol === "https:",
      maxAge: REF_COOKIE_MAX_AGE,
      path: "/",
    });
  }
  return res;
}
