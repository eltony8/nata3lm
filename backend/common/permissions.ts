import { roleValues } from "@/server/db/schema";

/**
 * Role → capability map. Every service checks capabilities itself; the UI hiding a button
 * is never the only check. A user can hold several roles; capabilities are the union.
 */
export const roles = roleValues;
export type Role = (typeof roles)[number];

export type Actor = { id: string; roles: readonly Role[] };

const capabilities = {
  "theme.manage": ["super_admin"],
  "users.view": ["assistant_admin", "super_admin"],
  "users.manage_devices": ["assistant_admin", "super_admin"],
  "users.suspend": ["assistant_admin", "super_admin"],
  "users.manage_roles": ["super_admin"],
  /** Universities, branches, tracks. */
  "catalog.manage": ["assistant_admin", "super_admin"],
  /** Start a new course draft (the creator becomes its teacher). */
  "courses.create": ["teacher", "assistant_admin", "super_admin"],
  /** Edit any course, approve/reject reviews, publish, archive, manage course staff. */
  "courses.manage_any": ["assistant_admin", "super_admin"],
  /** Set teacher revenue share. Money: super admin only. */
  "courses.set_revenue_share": ["super_admin"],
  /** Products, coupons, activation codes, payment approvals, installments, manual activation. */
  "commerce.manage": ["assistant_admin", "super_admin"],
  /** Refund decisions, payouts, ledger adjustments, revenue reports (RULE-015). */
  "money.manage": ["super_admin"],
  "reports.view": ["assistant_admin", "super_admin"],
  "notifications.broadcast": ["assistant_admin", "super_admin"],
  "settings.manage": ["super_admin"],
  /** Audit log viewer (FR-108): who changed what. */
  "audit.view": ["super_admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof capabilities;

/** Capabilities a user actually holds, for building permission-aware navigation in the UI. */
export function capabilitiesOf(actor: Actor | null | undefined): Capability[] {
  return (Object.keys(capabilities) as Capability[]).filter((key) => can(actor, key));
}

export function can(actor: Actor | null | undefined, capability: Capability): boolean {
  if (!actor) return false;
  const allowed: readonly Role[] = capabilities[capability];
  return actor.roles.some((r) => allowed.includes(r));
}

export class ForbiddenError extends Error {
  constructor(public readonly capability: Capability | "self") {
    super(`Missing capability: ${capability}`);
    this.name = "ForbiddenError";
  }
}

export function assertCan(actor: Actor | null | undefined, capability: Capability): asserts actor is Actor {
  if (!can(actor, capability)) throw new ForbiddenError(capability);
}

/** Staff can use more devices; the 2-device limit protects paid student content. */
export const STAFF_ROLES: readonly Role[] = ["teacher", "marketer", "assistant_admin", "super_admin"];
export function deviceLimitApplies(userRoles: readonly Role[]): boolean {
  return !userRoles.some((r) => STAFF_ROLES.includes(r));
}

/** Area access for route guards (pages); services still check capabilities. */
export function canEnterAdmin(actor: Actor | null | undefined) {
  return can(actor, "users.view");
}
