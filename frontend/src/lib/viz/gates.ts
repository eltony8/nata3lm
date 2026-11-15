export const gateTypes = ["AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR", "BUF"] as const;
export type GateType = (typeof gateTypes)[number];

export function evalGate(type: GateType, ins: boolean[]): boolean {
  const ones = ins.filter(Boolean).length;
  switch (type) {
    case "AND":
      return ones === ins.length;
    case "OR":
      return ones > 0;
    case "NAND":
      return ones !== ins.length;
    case "NOR":
      return ones === 0;
    case "XOR":
      return ones % 2 === 1;
    case "XNOR":
      return ones % 2 === 0;
    case "NOT":
      return !ins[0];
    case "BUF":
      return !!ins[0];
  }
}

export const isSingleInput = (t: GateType) => t === "NOT" || t === "BUF";

/* ───────────── circuits ───────────── */

export type CircuitSpec = {
  inputs: string[];
  gates: { id: string; type: GateType; in: string[] }[];
  /** output name → signal id (an input or a gate id) */
  outputs: Record<string, string>;
};

export class CircuitError extends Error {}

/** Gate depth (inputs are 0), checking for unknown signals and loops. */
export function levels(spec: CircuitSpec): Record<string, number> {
  const byId = new Map(spec.gates.map((g) => [g.id, g]));
  const depth: Record<string, number> = Object.fromEntries(spec.inputs.map((i) => [i, 0]));
  const visiting = new Set<string>();
  const visit = (id: string): number => {
    if (id in depth) return depth[id];
    const g = byId.get(id);
    if (!g) throw new CircuitError(`الإشارة "${id}" مش موجودة`);
    if (visiting.has(id)) throw new CircuitError(`فيه loop في الدايرة عند "${id}"`);
    if (!isSingleInput(g.type) && g.in.length < 2) throw new CircuitError(`البوابة ${id} محتاجة 2 inputs على الأقل`);
    if (isSingleInput(g.type) && g.in.length !== 1)
      throw new CircuitError(`البوابة ${id} (${g.type}) ليها input واحد بس`);
    visiting.add(id);
    const d = 1 + Math.max(...g.in.map(visit));
    visiting.delete(id);
    depth[id] = d;
    return d;
  };
  spec.gates.forEach((g) => visit(g.id));
  Object.values(spec.outputs).forEach(visit);
  return depth;
}

export function simulate(spec: CircuitSpec, values: Record<string, boolean>): Record<string, boolean> {
  const depth = levels(spec);
  const sig: Record<string, boolean> = {};
  for (const i of spec.inputs) sig[i] = !!values[i];
  [...spec.gates]
    .sort((a, b) => depth[a.id] - depth[b.id])
    .forEach(
      (g) =>
        (sig[g.id] = evalGate(
          g.type,
          g.in.map((s) => sig[s]),
        )),
    );
  return sig;
}

/** Truth table of each output, rows in minterm order. */
export function circuitTable(spec: CircuitSpec): Record<string, boolean[]> {
  const out: Record<string, boolean[]> = Object.fromEntries(Object.keys(spec.outputs).map((o) => [o, []]));
  const n = spec.inputs.length;
  for (let i = 0; i < 1 << n; i++) {
    const values = Object.fromEntries(spec.inputs.map((name, j) => [name, Boolean((i >> (n - 1 - j)) & 1)]));
    const sig = simulate(spec, values);
    for (const [o, s] of Object.entries(spec.outputs)) out[o].push(sig[s]);
  }
  return out;
}
