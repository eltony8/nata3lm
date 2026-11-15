import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadMyDevices } from "@/server/modules/users/controller/account.queries";
import { DevicesList } from "./devices-list";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/devices">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.app.devices.title,
    description: dict.app.devices.subtitle,
  };
}

export default async function DevicesPage({ params }: PageProps<"/[locale]/app/devices">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/app/devices`);
  const [dict, devices] = await Promise.all([getDictionary(locale), loadMyDevices(user)]);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">{dict.app.devices.title}</h1>
        <p className="text-muted mt-2 text-sm leading-[1.7]">{dict.app.devices.subtitle}</p>
      </div>

      <DevicesList devices={devices} locale={locale} dict={dict} />
    </div>
  );
}
