"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import type { Dictionary } from "@/i18n/dictionaries";
import {
  adminResetDevices,
  adminSetRole,
  adminSetStatus,
} from "@/server/modules/users/controller/admin-users.controller";
import { roles, type Role } from "@/server/common/permissions";
import type { UserRow } from "@/server/modules/users/service/users.service";

export function UsersTable({
  users: initialUsers,
  total,
  page,
  pageSize,
  query,
  isSuperAdmin,
  locale,
  dict,
}: {
  users: UserRow[];
  total: number;
  page: number;
  pageSize: number;
  query: string;
  isSuperAdmin: boolean;
  locale: string;
  dict: Dictionary;
}) {
  const router = useRouter();
  const [users, setUsers] = useState<UserRow[]>(initialUsers);
  const [search, setSearch] = useState(query);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [editingRolesUserId, setEditingRolesUserId] = useState<string | null>(null);

  const totalPages = Math.ceil(total / pageSize) || 1;

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    params.set("page", "1");
    router.push(`/${locale}/admin/users?${params.toString()}`);
  }

  function handlePageChange(newPage: number) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    params.set("page", String(newPage));
    router.push(`/${locale}/admin/users?${params.toString()}`);
  }

  async function handleResetDevices(userId: string) {
    if (!window.confirm(dict.admin.resetDevicesConfirm)) return;
    setActionLoading(`reset-${userId}`);
    setMessage(null);

    try {
      const res = await adminResetDevices(userId);
      if (res.ok) {
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, activeSessions: 0 } : u)));
        setMessage({
          text: `${dict.admin.resetDevices}: ${res.data} sessions revoked`,
          type: "success",
        });
      } else {
        const errorDict = dict.errors as unknown as Record<string, string>;
        setMessage({ text: errorDict[res.error] ?? errorDict.server, type: "error" });
      }
    } catch {
      setMessage({ text: dict.errors.server, type: "error" });
    } finally {
      setActionLoading(null);
    }
  }

  async function handleToggleStatus(userId: string, currentStatus: "active" | "suspended") {
    const newStatus = currentStatus === "active" ? "suspended" : "active";
    setActionLoading(`status-${userId}`);
    setMessage(null);

    try {
      const res = await adminSetStatus(userId, newStatus);
      if (res.ok) {
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: newStatus } : u)));
        setMessage({ text: "Status updated successfully", type: "success" });
      } else {
        const errorDict = dict.errors as unknown as Record<string, string>;
        setMessage({ text: errorDict[res.error] ?? errorDict.server, type: "error" });
      }
    } catch {
      setMessage({ text: dict.errors.server, type: "error" });
    } finally {
      setActionLoading(null);
    }
  }

  async function handleToggleRole(userId: string, role: Role, granted: boolean) {
    setActionLoading(`role-${userId}-${role}`);
    setMessage(null);

    try {
      const res = await adminSetRole(userId, role, granted);
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => {
            if (u.id !== userId) return u;
            const newRoles = granted ? [...u.roles, role] : u.roles.filter((r) => r !== role);
            return { ...u, roles: newRoles };
          }),
        );
        setMessage({ text: "Roles updated successfully", type: "success" });
      } else {
        const errorDict = dict.errors as unknown as Record<string, string>;
        setMessage({ text: errorDict[res.error] ?? errorDict.server, type: "error" });
      }
    } catch {
      setMessage({ text: dict.errors.server, type: "error" });
    } finally {
      setActionLoading(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Search box */}
      <form onSubmit={handleSearchSubmit} className="flex max-w-md gap-2">
        <input
          type="search"
          name="q"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={dict.admin.searchPlaceholder}
          className="border-line bg-surface text-ink focus:border-primary min-h-11 flex-1 rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
        />
        <button
          type="submit"
          className="bg-primary text-primary-ink min-h-11 cursor-pointer rounded-[var(--radius-control)] px-4 text-sm font-bold transition-opacity hover:opacity-95"
        >
          {dict.admin.search}
        </button>
      </form>

      {/* Message feedback */}
      {message && (
        <div
          role="status"
          className={`rounded-[var(--radius-control)] border p-3.5 text-sm font-medium ${
            message.type === "success"
              ? "border-line bg-primary-soft/60 text-ink"
              : "border-line-strong bg-primary-soft/40 text-ink"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Users table */}
      <div className="border-line bg-surface overflow-x-auto rounded-[var(--radius-card)] border shadow-xs">
        <table className="w-full text-start text-sm">
          <thead className="border-line bg-surface-2/60 text-muted border-b text-xs font-bold tracking-wider uppercase">
            <tr>
              <th className="px-4 py-3.5 text-start">{dict.admin.table.name}</th>
              <th className="px-4 py-3.5 text-start">{dict.admin.table.email}</th>
              <th className="px-4 py-3.5 text-start">{dict.admin.table.verified}</th>
              <th className="px-4 py-3.5 text-start">{dict.admin.table.roles}</th>
              <th className="px-4 py-3.5 text-start">{dict.admin.table.status}</th>
              <th className="px-4 py-3.5 text-start">{dict.admin.table.activeDevices}</th>
              <th className="px-4 py-3.5 text-start">{dict.admin.table.joined}</th>
              <th className="px-4 py-3.5 text-start">{dict.admin.table.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {users.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-muted p-8 text-center text-sm">
                  {dict.admin.noUsersFound}
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const joined = new Date(user.createdAt).toLocaleDateString(
                  locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                  {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  },
                );

                return (
                  <tr key={user.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="text-ink px-4 py-3.5 font-bold whitespace-nowrap">{user.name}</td>
                    <td className="text-muted px-4 py-3.5 whitespace-nowrap">{user.email}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ${
                          user.emailVerified ? "bg-primary-soft text-primary" : "bg-surface-2 text-muted"
                        }`}
                      >
                        {user.emailVerified ? dict.admin.verifiedYes : dict.admin.verifiedNo}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {user.roles.map((r) => (
                          <span
                            key={r}
                            className="border-line bg-surface-2 text-ink inline-flex rounded-md border px-2 py-0.5 text-xs font-medium"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                      {isSuperAdmin && editingRolesUserId === user.id && (
                        <div className="border-line bg-surface mt-2 flex flex-col gap-1.5 rounded-[var(--radius-control)] border p-2.5 shadow-sm">
                          <span className="text-muted text-xs font-bold">{dict.admin.editRoles}:</span>
                          <div className="flex flex-wrap gap-2">
                            {roles.map((role) => {
                              const hasRole = user.roles.includes(role);
                              return (
                                <label key={role} className="text-ink flex cursor-pointer items-center gap-1.5 text-xs">
                                  <input
                                    type="checkbox"
                                    checked={hasRole}
                                    disabled={actionLoading === `role-${user.id}-${role}`}
                                    onChange={(e) => handleToggleRole(user.id, role, e.target.checked)}
                                    className="cursor-pointer"
                                  />
                                  <span>{role}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ${
                          user.status === "active"
                            ? "bg-primary-soft text-primary"
                            : "border-signal/50 bg-primary-soft text-signal-ink border"
                        }`}
                      >
                        {user.status === "active" ? dict.admin.statusActive : dict.admin.statusSuspended}
                      </span>
                    </td>
                    <td className="text-muted px-4 py-3.5 text-center font-bold whitespace-nowrap">
                      {user.activeSessions}
                    </td>
                    <td className="text-muted px-4 py-3.5 text-xs whitespace-nowrap">{joined}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={actionLoading === `reset-${user.id}`}
                          onClick={() => handleResetDevices(user.id)}
                          className="border-line text-muted hover:text-ink hover:bg-surface-2 cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-50"
                        >
                          {dict.admin.resetDevices}
                        </button>

                        <button
                          type="button"
                          disabled={actionLoading === `status-${user.id}`}
                          onClick={() => handleToggleStatus(user.id, user.status)}
                          className="border-line text-muted hover:text-ink hover:bg-surface-2 cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-50"
                        >
                          {user.status === "active" ? dict.admin.suspend : dict.admin.activate}
                        </button>

                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => setEditingRolesUserId((prev) => (prev === user.id ? null : user.id))}
                            className="border-line text-primary hover:bg-primary-soft cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-1 text-xs font-bold transition-colors"
                          >
                            {editingRolesUserId === user.id ? dict.admin.cancel : dict.admin.editRoles}
                          </button>
                        )}
                        {/* T-015: super admin deletes an account (RULE-019); hidden for already-deleted rows. */}
                        {isSuperAdmin && !user.email.endsWith("@deleted.invalid") && (
                          <DeleteAccount
                            locale={locale}
                            email={user.email}
                            userId={user.id}
                            mode="admin"
                            onDone={() => {
                              setUsers((prev) => prev.filter((u) => u.id !== user.id));
                              router.refresh();
                            }}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted text-xs">
            {dict.admin.pageInfo.replace("{page}", String(page)).replace("{total}", String(totalPages))}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => handlePageChange(page - 1)}
              className="border-line text-ink hover:bg-surface-2 cursor-pointer rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            >
              {dict.admin.prev}
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => handlePageChange(page + 1)}
              className="border-line text-ink hover:bg-surface-2 cursor-pointer rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            >
              {dict.admin.next}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
