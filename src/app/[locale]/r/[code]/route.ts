import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { findMarketerCode } from "@/server/services/discounts.service";
import { REF_COOKIE, REF_COOKIE_MAX_AGE } from "@/server/services/referral-cookie.service";
import { referralCodes } from "@/server/db/schema";
import { eq } from "drizzle-orm";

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
  const marketer = await findMarketerCode(db(), clean);
  const [referral] = marketer ? [] : await db().select().from(referralCodes).where(eq(referralCodes.code, clean));
  if (marketer || referral) {
    res.cookies.set(REF_COOKIE, `${marketer ? "m" : "r"}:${clean}`, {
      httpOnly: true,
      sameSite: "lax",
      secure: url.protocol === "https:",
      maxAge: REF_COOKIE_MAX_AGE,
      path: "/",
    });
  }
  return res;
}
