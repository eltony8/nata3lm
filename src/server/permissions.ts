/**
 * Role → capability map. Every service checks capabilities itself; the UI hiding a button
 * is never the only check. Users and sessions arrive in S2; until then services take an Actor.
 */
export const roles = ["student", "teacher", "marketer", "assistant_admin", "super_admin"] as const;
export type Role = (typeof roles)[number];

export type Actor = { id: string; roles: readonly Role[] };

const capabilities = {
  "theme.manage": ["super_admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof capabilities;

export function can(actor: Actor | null | undefined, capability: Capability): boolean {
  if (!actor) return false;
  const allowed: readonly Role[] = capabilities[capability];
  return actor.roles.some((r) => allowed.includes(r));
}

export class ForbiddenError extends Error {
  constructor(public readonly capability: Capability) {
    super(`Missing capability: ${capability}`);
    this.name = "ForbiddenError";
  }
}

export function assertCan(actor: Actor | null | undefined, capability: Capability): asserts actor is Actor {
  if (!can(actor, capability)) throw new ForbiddenError(capability);
}
