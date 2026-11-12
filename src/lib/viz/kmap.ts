/** Karnaugh maps for 2–4 variables, with Quine–McCluskey minimisation (sum of products). */

export const GRAY2 = [0, 1, 3, 2];

export type KMapLayout = {
  vars: string[];
  rowVars: string[];
  colVars: string[];
  rowCodes: number[];
  colCodes: number[];
  /** minterm at [row][col] */
  cells: number[][];
};

export function layout(n: 2 | 3 | 4, names = ["A", "B", "C", "D"]): KMapLayout {
  const vars = names.slice(0, n);
  const rowBits = n === 2 ? 1 : n === 3 ? 1 : 2;
  const colBits = n - rowBits;
  const codes = (bits: number) => (bits === 1 ? [0, 1] : GRAY2);
  const rowCodes = codes(rowBits);
  const colCodes = codes(colBits);
  const cells = rowCodes.map((r) => colCodes.map((c) => (r << colBits) | c));
  return {
    vars,
    rowVars: vars.slice(0, rowBits),
    colVars: vars.slice(rowBits),
    rowCodes,
    colCodes,
    cells,
  };
}

export const bitsLabel = (code: number, width: number) => code.toString(2).padStart(width, "0");

/** An implicant: `value` bits where `mask` bit = 1 means "don't care" (dash). */
export type Implicant = { value: number; mask: number };

const popcount = (x: number) => x.toString(2).replace(/0/g, "").length;

export function covers(imp: Implicant, m: number): boolean {
  return (m & ~imp.mask) === (imp.value & ~imp.mask);
}

export function primeImplicants(n: number, terms: number[]): Implicant[] {
  let current = [...new Set(terms)].map((v) => ({ value: v, mask: 0 }));
  const primes: Implicant[] = [];
  const key = (i: Implicant) => `${i.value}/${i.mask}`;
  while (current.length) {
    const used = new Set<string>();
    const next = new Map<string, Implicant>();
    for (let i = 0; i < current.length; i++)
      for (let j = i + 1; j < current.length; j++) {
        const a = current[i];
        const b = current[j];
        if (a.mask !== b.mask) continue;
        const diff = (a.value ^ b.value) & ~a.mask;
        if (popcount(diff) !== 1) continue;
        const merged = { value: a.value & ~diff, mask: a.mask | diff };
        next.set(key(merged), merged);
        used.add(key(a));
        used.add(key(b));
      }
    for (const c of current) if (!used.has(key(c)) && !primes.some((p) => key(p) === key(c))) primes.push(c);
    current = [...next.values()];
  }
  return primes.filter((p) => p.value < 1 << n);
}

/** Minimal cover: essential primes first, then greedily the prime covering most remaining minterms (bigger groups win ties). */
export function minimize(n: number, ones: number[], dontCares: number[] = []) {
  const need = [...new Set(ones)].sort((a, b) => a - b);
  if (need.length === 0) return { implicants: [] as Implicant[], expression: "0" };
  const primes = primeImplicants(n, [...need, ...dontCares]);
  const chosen: Implicant[] = [];
  let left = new Set(need);
  for (const m of need) {
    const cov = primes.filter((p) => covers(p, m));
    if (cov.length === 1 && !chosen.includes(cov[0])) chosen.push(cov[0]);
  }
  for (const c of chosen) left = new Set([...left].filter((m) => !covers(c, m)));
  while (left.size) {
    const best = primes
      .filter((p) => !chosen.includes(p))
      .map((p) => ({ p, gain: [...left].filter((m) => covers(p, m)).length }))
      .sort((a, b) => b.gain - a.gain || popcount(b.p.mask) - popcount(a.p.mask))[0];
    if (!best || best.gain === 0) break;
    chosen.push(best.p);
    left = new Set([...left].filter((m) => !covers(best.p, m)));
  }
  return {
    implicants: chosen,
    expression: chosen.length ? chosen.map((c) => termOf(n, c)).join(" + ") : "0",
  };
}

export function termOf(n: number, imp: Implicant, names = ["A", "B", "C", "D"]): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    const bit = 1 << (n - 1 - i);
    if (imp.mask & bit) continue;
    s += imp.value & bit ? names[i] : `${names[i]}'`;
  }
  return s || "1";
}

/** Minterms covered by an implicant. */
export function cellsOf(n: number, imp: Implicant): number[] {
  return Array.from({ length: 1 << n }, (_, m) => m).filter((m) => covers(imp, m));
}
