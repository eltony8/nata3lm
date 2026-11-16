/**
 * Drizzle schema entry point (drizzle-kit, the db client and the seed scripts read this file).
 * Each table lives in its module: src/server/modules/<module>/entity/*.entity.ts.
 */
export * from "../modules/assessments/entity/assessment.entity.ts";
export * from "../modules/catalog/entity/catalog.entity.ts";
export * from "../modules/commerce/entity/commerce.entity.ts";
export * from "../modules/commerce/entity/enrollment.entity.ts";
export * from "../modules/commerce/entity/finance.entity.ts";
export * from "../modules/engagement/entity/engagement.entity.ts";
export * from "../modules/lessons/entity/file.entity.ts";
export * from "../modules/loyalty/entity/loyalty.entity.ts";
export * from "../modules/commerce/entity/wallet.entity.ts";
export * from "../modules/notifications/entity/email.entity.ts";
export * from "../modules/settings/entity/system.entity.ts";
export * from "../modules/users/entity/auth.entity.ts";
export * from "../modules/users/entity/profile.entity.ts";
