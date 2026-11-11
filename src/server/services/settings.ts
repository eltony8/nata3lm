import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, settings } from "@/server/db/schema";
import { assertCan, type Actor } from "@/server/permissions";

/**
 * Platform settings with defaults (DOMAIN_MODEL §, REQUIREMENTS RULE-004..011, FR-107).
 * Values are validated on read and write; an invalid stored value falls back to the default.
 */
const bankDetails = z.object({
  bankNameAr: z.string().max(120),
  bankNameEn: z.string().max(120),
  accountName: z.string().max(160),
  iban: z
    .string()
    .trim()
    .regex(/^SA\d{2}[0-9A-Z]{20}$/, "Saudi IBAN (SA + 22 characters)")
    .or(z.literal("")),
});

export const settingSchemas = {
  installment_grace_days: z.number().int().min(0).max(30),
  term_grace_days: z.number().int().min(0).max(90),
  refund_window_days: z.number().int().min(0).max(60),
  refund_max_consumption_bps: z.number().int().min(0).max(10_000),
  device_limit: z.number().int().min(1).max(10),
  referral_discount_bps: z.number().int().min(0).max(5000),
  referral_reward_bps: z.number().int().min(0).max(5000),
  attribution_days: z.number().int().min(1).max(180),
  bank_details: bankDetails,
} as const;

export type SettingKey = keyof typeof settingSchemas;
export type SettingValue<K extends SettingKey> = z.infer<(typeof settingSchemas)[K]>;

export const settingDefaults: { [K in SettingKey]: SettingValue<K> } = {
  installment_grace_days: 3,
  term_grace_days: 14,
  refund_window_days: 7,
  refund_max_consumption_bps: 2000,
  device_limit: 2,
  referral_discount_bps: 1000,
  referral_reward_bps: 1000,
  attribution_days: 30,
  bank_details: { bankNameAr: "", bankNameEn: "", accountName: "", iban: "" },
};

const keys = Object.keys(settingSchemas) as SettingKey[];

export async function getSetting<K extends SettingKey>(db: Db, key: K): Promise<SettingValue<K>> {
  const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key));
  const parsed = settingSchemas[key].safeParse(row?.value);
  return (parsed.success ? parsed.data : settingDefaults[key]) as SettingValue<K>;
}

export async function getAllSettings(db: Db) {
  const rows = await db.select().from(settings).where(inArray(settings.key, keys));
  const out = { ...settingDefaults } as { [K in SettingKey]: SettingValue<K> };
  for (const row of rows) {
    const key = row.key as SettingKey;
    const parsed = settingSchemas[key].safeParse(row.value);
    if (parsed.success) (out as Record<string, unknown>)[key] = parsed.data;
  }
  return out;
}

export async function setSetting<K extends SettingKey>(db: Db, actor: Actor | null, key: K, value: unknown) {
  assertCan(actor, "settings.manage");
  if (!keys.includes(key)) throw new Error("Unknown setting");
  const parsed = settingSchemas[key].parse(value);
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(settings).where(eq(settings.key, key));
    await tx
      .insert(settings)
      .values({ key, value: parsed, updatedBy: actor.id })
      .onConflictDoUpdate({ target: settings.key, set: { value: parsed, updatedBy: actor.id, updatedAt: new Date() } });
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "settings.update",
      entity: "settings",
      entityId: key,
      before: before?.value ?? null,
      after: parsed,
    });
  });
  return parsed;
}
