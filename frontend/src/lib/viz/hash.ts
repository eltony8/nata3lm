export type Probing = "linear" | "quadratic" | "double" | "chaining";

export type HashConfig = {
  size: number;
  probing: Probing;
  /** for double hashing: h2(k) = R − (k mod R) */ R?: number;
};

export type HashStep =
  | { kind: "hash"; key: number; index: number; formula: string }
  | { kind: "probe"; attempt: number; index: number; formula: string; occupiedBy: number | null }
  | { kind: "place"; index: number }
  | { kind: "chain"; index: number; position: number }
  | { kind: "duplicate"; index: number }
  | { kind: "full" };

export type HashTable = { slots: (number | null)[]; chains: number[][] };

export const emptyTable = (size: number): HashTable => ({
  slots: Array(size).fill(null),
  chains: Array.from({ length: size }, () => []),
});

/** Largest prime below `size` (classic choice of R for double hashing). */
export function primeBelow(size: number): number {
  for (let n = size - 1; n >= 2; n--) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
    if (prime) return n;
  }
  return 1;
}

const mod = (a: number, m: number) => ((a % m) + m) % m;

/** Every step of inserting `key`, plus the table after it. Never mutates the input table. */
export function insertSteps(table: HashTable, key: number, cfg: HashConfig): { steps: HashStep[]; table: HashTable } {
  const m = cfg.size;
  const h = mod(key, m);
  const steps: HashStep[] = [{ kind: "hash", key, index: h, formula: `${key} mod ${m} = ${h}` }];

  if (cfg.probing === "chaining") {
    const chains = table.chains.map((c) => [...c]);
    if (chains[h].includes(key)) {
      steps.push({ kind: "duplicate", index: h });
      return { steps, table };
    }
    chains[h].push(key);
    steps.push({ kind: "chain", index: h, position: chains[h].length - 1 });
    return { steps, table: { ...table, chains } };
  }

  const R = cfg.R ?? primeBelow(m);
  const h2 = R - mod(key, R);
  for (let i = 0; i < m; i++) {
    const offset = cfg.probing === "linear" ? i : cfg.probing === "quadratic" ? i * i : i * h2;
    const idx = mod(h + offset, m);
    const formula =
      i === 0
        ? `${h}`
        : cfg.probing === "linear"
          ? `(${h} + ${i}) mod ${m} = ${idx}`
          : cfg.probing === "quadratic"
            ? `(${h} + ${i}²) mod ${m} = ${idx}`
            : `(${h} + ${i}·${h2}) mod ${m} = ${idx}`;
    const occupiedBy = table.slots[idx];
    steps.push({ kind: "probe", attempt: i, index: idx, formula, occupiedBy });
    if (occupiedBy === key) {
      steps.push({ kind: "duplicate", index: idx });
      return { steps, table };
    }
    if (occupiedBy === null) {
      const slots = [...table.slots];
      slots[idx] = key;
      steps.push({ kind: "place", index: idx });
      return { steps, table: { ...table, slots } };
    }
  }
  steps.push({ kind: "full" });
  return { steps, table };
}

export function insertAll(keys: number[], cfg: HashConfig): HashTable {
  return keys.reduce((t, k) => insertSteps(t, k, cfg).table, emptyTable(cfg.size));
}
