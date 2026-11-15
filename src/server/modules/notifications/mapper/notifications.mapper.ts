import type {
  NotificationInput,
  NotificationKind,
  PreferenceDto,
} from "@/server/modules/notifications/dto/notifications.dto";
import type {
  NewNotification,
  PreferenceRow,
} from "@/server/modules/notifications/repository/notifications.repository";

/** Notification input → stored row (lengths clamped); preference rows → one entry per kind (default on). */
export const notificationsMapper = {
  toNewRow(userId: string, input: NotificationInput, inAppOnly: boolean): NewNotification {
    return {
      userId,
      kind: input.kind,
      titleAr: input.titleAr.slice(0, 200),
      titleEn: input.titleEn.slice(0, 200),
      bodyAr: (input.bodyAr ?? "").slice(0, 2000),
      bodyEn: (input.bodyEn ?? "").slice(0, 2000),
      link: input.link ?? null,
      emailState: inAppOnly ? "skipped" : "pending",
      pushState: "pending",
    };
  },

  toPreferences(kinds: readonly NotificationKind[], rows: PreferenceRow[]): PreferenceDto[] {
    const byKind = new Map(rows.map((r) => [r.kind, r]));
    return kinds.map((kind) => ({
      kind,
      email: byKind.get(kind)?.email ?? true,
      push: byKind.get(kind)?.push ?? true,
    }));
  },
};
