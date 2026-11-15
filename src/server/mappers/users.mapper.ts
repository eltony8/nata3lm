import type { Role } from "@/server/permissions";
import type { UserListItemDto } from "@/server/dto/users.dto";
import type { UserSummaryRow } from "@/server/repositories/users.repository";

/** User rows + their roles and active session counts → admin list items. */
export const usersMapper = {
  toListItems(
    rows: UserSummaryRow[],
    roleRows: { userId: string; role: Role }[],
    sessionRows: { userId: string; n: number }[],
  ): UserListItemDto[] {
    return rows.map((r) => ({
      ...r,
      roles: roleRows.filter((x) => x.userId === r.id).map((x) => x.role),
      activeSessions: sessionRows.find((x) => x.userId === r.id)?.n ?? 0,
    }));
  },
};
