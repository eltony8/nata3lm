import { redirect } from "next/navigation";
import { isLocale } from "@shared/i18n";

export default async function AdminSiteRedirect({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${isLocale(locale) ? locale : "ar"}/admin/home`);
}
