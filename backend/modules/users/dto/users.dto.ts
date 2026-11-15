import { z } from "zod";
import { roles, type Role } from "@/server/common/permissions";

/** Users, roles and devices (admin + self service). */

export const listUsersInput = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type ListUsersInput = z.infer<typeof listUsersInput>;

export const roleInput = z.enum(roles);

export type UserListItemDto = {
  id: string;
  name: string;
  email: string;
  status: "active" | "suspended";
  emailVerified: boolean;
  createdAt: Date;
  roles: Role[];
  activeSessions: number;
};

export type UserPageDto = { items: UserListItemDto[]; total: number; page: number; pageSize: number };

export type DeviceDto = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
  lastSeenAt: Date;
};
