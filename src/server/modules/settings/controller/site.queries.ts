import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import { getSetting, settingDefaults } from "@/server/modules/settings/service/settings.service";

export const SITE_TAG = "site-settings";

/** Contact, social links and the announcement bar for every page. Cached; saving refreshes the tag. */
export async function loadSiteSettings() {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("minutes");
  try {
    return await getSetting(db(), "site");
  } catch {
    return settingDefaults.site;
  }
}
