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

const loyalty = z.object({
  enabled: z.boolean(),
  lessonCompleted: z.number().int().min(0).max(10_000),
  quizPassed: z.number().int().min(0).max(10_000),
  /** Points per 1 SAR paid. */
  perSar: z.number().int().min(0).max(1000),
  referralSignup: z.number().int().min(0).max(100_000),
  profileCompleted: z.number().int().min(0).max(10_000),
  dailyStreak: z.number().int().min(0).max(1000),
  /** Points needed for 1 SAR of credit. */
  pointsPerSar: z.number().int().min(1).max(100_000),
  minRedeem: z.number().int().min(1).max(1_000_000),
  /** Lifetime points needed for each tier: silver, gold, platinum. */
  tiers: z.tuple([z.number().int().min(1), z.number().int().min(1), z.number().int().min(1)]),
});

const optionalUrl = z.union([z.literal(""), z.url().max(300).startsWith("https://")]);
/** Contact, social links and a site-wide announcement bar (admin-controlled). */
const site = z.object({
  /** Saudi or international number, digits only with country code, e.g. 9665xxxxxxxx. */
  whatsapp: z.string().regex(/^(\d{8,15})?$/),
  supportEmail: z.union([z.literal(""), z.email().max(200)]),
  instagram: optionalUrl,
  x: optionalUrl,
  tiktok: optionalUrl,
  youtube: optionalUrl,
  telegram: optionalUrl,
  announcementAr: z.string().trim().max(200),
  announcementEn: z.string().trim().max(200),
  /** Site path (starts with /) or https link for the announcement. */
  announcementLink: z.union([
    z.literal(""),
    z
      .string()
      .regex(/^\/[\w\-/?=&.%#]*$/)
      .max(300),
    optionalUrl,
  ]),
  showWhatsappButton: z.boolean(),
});

/** Video anti-piracy controls (admin). */
const videoSecurity = z.object({
  /** Moving watermark with the student's name and email over every video. */
  watermark: z.boolean(),
  /** 5–60: watermark opacity in percent. */
  watermarkOpacity: z.number().int().min(5).max(60),
  /** Paid lessons only play protected (Bunny, signed) video; YouTube/Drive links are hidden from students. */
  paidRequiresProtected: z.boolean(),
});

/** Home page (admin): which subjects show and in what order, and whether numbers/charts show. */
const home = z.object({
  /** auto = most-joined subjects; manual = exactly featuredIds, in that order. */
  mode: z.enum(["auto", "manual"]),
  featuredIds: z.array(z.string().uuid()).max(24),
  /** How many subjects the home page shows in auto mode. */
  limit: z.number().int().min(3).max(12),
  showStats: z.boolean(),
  showCharts: z.boolean(),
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
  loyalty,
  site,
  video_security: videoSecurity,
  home,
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
  loyalty: {
    enabled: true,
    lessonCompleted: 10,
    quizPassed: 25,
    perSar: 1,
    referralSignup: 100,
    profileCompleted: 50,
    dailyStreak: 5,
    pointsPerSar: 20,
    minRedeem: 500,
    tiers: [1000, 5000, 15000],
  },
  site: {
    whatsapp: "201200558936",
    supportEmail: "",
    instagram: "",
    x: "",
    tiktok: "",
    youtube: "",
    telegram: "",
    announcementAr: "",
    announcementEn: "",
    announcementLink: "",
    showWhatsappButton: true,
  },
  video_security: { watermark: true, watermarkOpacity: 22, paidRequiresProtected: false },
  home: { mode: "auto", featuredIds: [], limit: 6, showStats: true, showCharts: true },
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
