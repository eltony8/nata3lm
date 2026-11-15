import { z } from "zod";
import { notificationKinds } from "@/server/db/schema";

export { notificationKinds };

/** Notifications: what callers send, the bell list, preferences, push subscriptions, broadcasts. */

export type NotificationKind = (typeof notificationKinds)[number];

export type NotificationInput = {
  kind: NotificationKind;
  titleAr: string;
  titleEn: string;
  bodyAr?: string;
  bodyEn?: string;
  /** Site path without the locale prefix, e.g. `/app/orders`. */
  link?: string | null;
};

export const markReadInput = z.array(z.number().int().positive()).max(200);

export const prefsInput = z
  .array(z.object({ kind: z.enum(notificationKinds), email: z.boolean(), push: z.boolean() }))
  .max(notificationKinds.length);

export const subscriptionInput = z.object({
  endpoint: z.url().max(1000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export const endpointInput = z.string().max(1000);

export const broadcastInput = z.object({
  audience: z.discriminatedUnion("type", [
    z.object({ type: z.literal("all") }),
    z.object({ type: z.literal("course"), courseId: z.uuid() }),
    z.object({ type: z.literal("university"), universityId: z.uuid() }),
  ]),
  titleAr: z.string().trim().min(1).max(200),
  titleEn: z.string().trim().min(1).max(200),
  bodyAr: z.string().trim().max(2000).default(""),
  bodyEn: z.string().trim().max(2000).default(""),
  link: z
    .string()
    .regex(/^\/[a-zA-Z0-9/_\-?=&.%]*$/)
    .max(300)
    .nullable()
    .default(null),
});
export type BroadcastInput = z.infer<typeof broadcastInput>;

export type NotificationItemDto = {
  id: number;
  kind: NotificationKind;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
};

export type NotificationPageDto = { items: NotificationItemDto[]; nextBefore: number | null; unread: number };

export type PreferenceDto = { kind: NotificationKind; email: boolean; push: boolean };

export type DeliveryResult = { emails: number; pushes: number; skipped: number; failed: number };
