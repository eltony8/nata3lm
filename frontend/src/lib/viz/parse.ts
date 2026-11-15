/**
 * Small context-free grammars, written like the lectures:
 *   { start: "E", rules: { E: ["T + E", "T"], T: ["id", "( E )"] } }
 * Symbols are separated by spaces; anything that is not a rule name is a terminal.
 * "ε" (or an empty string) is the empty production.
 */
export type Grammar = { start: string; rules: Record<string, string[]> };

export type ParseNode = { id: number; symbol: string; terminal: boolean; children: ParseNode[] };

export class GrammarError extends Error {}

const prodSymbols = (p: string) => p.split(/\s+/).filter((s) => s && s !== "ε");

/** Leftmost derivation with backtracking (fine for the small grammars used in class; no left recursion). */
export function parse(grammar: Grammar, input: string): ParseNode {
  const tokens = input.split(/\s+/).filter(Boolean);
  let nextId = 0;
  let budget = 20000;

  // returns every way `symbol` can derive a prefix of tokens[pos..]
  function derive(symbol: string, pos: number, depth: number): { node: ParseNode; end: number }[] {
    if (--budget < 0) throw new GrammarError("الـ grammar معقدة أوي أو فيها left recursion");
    if (depth > tokens.length * 4 + 20) return [];
    const prods = grammar.rules[symbol];
    if (!prods) {
      return tokens[pos] === symbol
        ? [{ node: { id: nextId++, symbol, terminal: true, children: [] }, end: pos + 1 }]
        : [];
    }
    const results: { node: ParseNode; end: number }[] = [];
    for (const p of prods) {
      const syms = prodSymbols(p);
      if (syms.length === 0) {
        results.push({
          node: {
            id: nextId++,
            symbol,
            terminal: false,
            children: [{ id: nextId++, symbol: "ε", terminal: true, children: [] }],
          },
          end: pos,
        });
        continue;
      }
      let partial: { children: ParseNode[]; end: number }[] = [{ children: [], end: pos }];
      for (const s of syms) {
        const grown: typeof partial = [];
        for (const pr of partial)
          for (const r of derive(s, pr.end, depth + 1)) grown.push({ children: [...pr.children, r.node], end: r.end });
        partial = grown;
        if (!partial.length) break;
      }
      for (const pr of partial)
        results.push({
          node: { id: nextId++, symbol, terminal: false, children: pr.children },
          end: pr.end,
        });
      if (results.some((r) => r.end === tokens.length) && depth === 0) break;
    }
    return results;
  }

  const full = derive(grammar.start, 0, 0).find((r) => r.end === tokens.length);
  if (!full) throw new GrammarError(`الـ input "${input}" مش بيتولّد من الـ grammar دي`);
  return full.node;
}

/** Order in which nodes appear when the tree is built top-down, left to right (leftmost derivation). */
export function buildOrder(root: ParseNode): number[] {
  const out: number[] = [];
  const go = (n: ParseNode) => {
    out.push(n.id);
    n.children.forEach(go);
  };
  go(root);
  return out;
}

/** The sentential forms of the leftmost derivation: E ⇒ T + E ⇒ id + E ⇒ … */
export function derivation(root: ParseNode): string[] {
  const forms: string[] = [];
  let frontier: ParseNode[] = [root];
  forms.push(root.symbol);
  for (;;) {
    const i = frontier.findIndex((n) => !n.terminal);
    if (i < 0) break;
    const kids = frontier[i].children.filter((c) => c.symbol !== "ε");
    frontier = [...frontier.slice(0, i), ...kids, ...frontier.slice(i + 1)];
    forms.push(frontier.map((n) => n.symbol).join(" ") || "ε");
  }
  return forms;
}

export function leaves(root: ParseNode): string[] {
  return root.terminal ? (root.symbol === "ε" ? [] : [root.symbol]) : root.children.flatMap(leaves);
}
