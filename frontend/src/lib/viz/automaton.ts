export const EPSILON = "ε";

export type AutomatonSpec = {
  states: string[];
  start: string;
  accept: string[];
  /** state → symbol → next state(s). Use "ε" for epsilon moves (NFA). */
  transitions: Record<string, Record<string, string | string[]>>;
  /** optional fixed positions (0–100 grid) for drawing */
  positions?: Record<string, [number, number]>;
};

export class AutomatonError extends Error {}

const targets = (spec: AutomatonSpec, s: string, sym: string): string[] => {
  const t = spec.transitions[s]?.[sym];
  return t === undefined ? [] : Array.isArray(t) ? t : [t];
};

export function checkSpec(spec: AutomatonSpec) {
  const known = new Set(spec.states);
  if (!known.has(spec.start)) throw new AutomatonError(`حالة البداية "${spec.start}" مش في states`);
  for (const a of spec.accept) if (!known.has(a)) throw new AutomatonError(`حالة القبول "${a}" مش في states`);
  for (const [from, row] of Object.entries(spec.transitions)) {
    if (!known.has(from)) throw new AutomatonError(`"${from}" مش في states`);
    for (const sym of Object.keys(row))
      for (const to of targets(spec, from, sym)) if (!known.has(to)) throw new AutomatonError(`"${to}" مش في states`);
  }
}

export function isDFA(spec: AutomatonSpec): boolean {
  return Object.values(spec.transitions).every((row) =>
    Object.entries(row).every(([sym, t]) => sym !== EPSILON && (!Array.isArray(t) || t.length === 1)),
  );
}

export function alphabet(spec: AutomatonSpec): string[] {
  const s = new Set<string>();
  Object.values(spec.transitions).forEach((row) => Object.keys(row).forEach((k) => k !== EPSILON && s.add(k)));
  return [...s].sort();
}

export function closure(spec: AutomatonSpec, states: Iterable<string>): string[] {
  const seen = new Set(states);
  const stack = [...seen];
  while (stack.length) {
    const s = stack.pop()!;
    for (const t of targets(spec, s, EPSILON))
      if (!seen.has(t)) {
        seen.add(t);
        stack.push(t);
      }
  }
  return spec.states.filter((s) => seen.has(s));
}

export type RunStep = {
  /** how many input symbols have been read */
  read: number;
  symbol?: string;
  active: string[];
  /** edges taken to get here: [from, symbol, to] */
  edges: [string, string, string][];
};

/** Step-by-step run. Step 0 is before reading anything. An empty `active` set means the machine died. */
export function run(spec: AutomatonSpec, input: string): { steps: RunStep[]; accepted: boolean } {
  checkSpec(spec);
  const symbols = [...input];
  let active = closure(spec, [spec.start]);
  const steps: RunStep[] = [{ read: 0, active, edges: [] }];
  symbols.forEach((sym, i) => {
    const edges: [string, string, string][] = [];
    const next = new Set<string>();
    for (const s of active)
      for (const t of targets(spec, s, sym)) {
        edges.push([s, sym, t]);
        next.add(t);
      }
    active = closure(spec, next);
    steps.push({ read: i + 1, symbol: sym, active, edges });
  });
  const accepted = active.some((s) => spec.accept.includes(s));
  return { steps, accepted };
}
