/**
 * Boolean expressions as written in DLD lectures:
 *   AND: A·B, A*B, A&B, A.B, or just AB      OR: A+B, A|B
 *   XOR: A⊕B, A^B                              NOT: A' (postfix), !A, ~A, ¬A
 *   constants 0/1, parentheses. Variables are one letter (+ optional digits): A, B, x1.
 * Precedence: NOT > AND > XOR > OR.
 */
export type Expr =
  | { k: "var"; name: string }
  | { k: "const"; value: boolean }
  | { k: "not"; a: Expr }
  | { k: "and" | "or" | "xor"; l: Expr; r: Expr };

type Tok = { t: "var" | "const" | "op" | "(" | ")" | "'"; v: string; pos: number };

export class ExprError extends Error {}

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  for (let i = 0; i < src.length;) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (/[A-Za-z]/.test(c)) {
      let j = i + 1;
      while (j < src.length && /[0-9]/.test(src[j])) j++;
      out.push({ t: "var", v: src.slice(i, j), pos: i });
      i = j;
      continue;
    }
    if (c === "0" || c === "1") out.push({ t: "const", v: c, pos: i });
    else if (c === "(" || c === ")") out.push({ t: c, v: c, pos: i });
    else if (c === "'" || c === "’" || c === "′") out.push({ t: "'", v: "'", pos: i });
    else if ("·*&.+|⊕^!~¬".includes(c)) out.push({ t: "op", v: c, pos: i });
    else throw new ExprError(`حرف مش مفهوم "${c}" في المكان ${i + 1}`);
    i++;
  }
  return out;
}

export function parseExpr(src: string): Expr {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (...ops: string[]) => peek()?.t === "op" && ops.includes(peek()!.v);

  const startsPrimary = () => {
    const t = peek();
    return !!t && (t.t === "var" || t.t === "const" || t.t === "(" || (t.t === "op" && "!~¬".includes(t.v)));
  };

  function or(): Expr {
    let l = xor();
    while (isOp("+", "|")) {
      p++;
      l = { k: "or", l, r: xor() };
    }
    return l;
  }
  function xor(): Expr {
    let l = and();
    while (isOp("⊕", "^")) {
      p++;
      l = { k: "xor", l, r: and() };
    }
    return l;
  }
  function and(): Expr {
    let l = not();
    for (;;) {
      if (isOp("·", "*", "&", ".")) {
        p++;
        l = { k: "and", l, r: not() };
      } else if (startsPrimary()) {
        l = { k: "and", l, r: not() }; // juxtaposition: AB
      } else return l;
    }
  }
  function not(): Expr {
    if (isOp("!", "~", "¬")) {
      p++;
      return { k: "not", a: not() };
    }
    let e = primary();
    while (peek()?.t === "'") {
      p++;
      e = { k: "not", a: e };
    }
    return e;
  }
  function primary(): Expr {
    const t = peek();
    if (!t) throw new ExprError("المعادلة خلصت فجأة");
    p++;
    if (t.t === "var") return { k: "var", name: t.v };
    if (t.t === "const") return { k: "const", value: t.v === "1" };
    if (t.t === "(") {
      const e = or();
      if (peek()?.t !== ")") throw new ExprError("ناقص قوس )");
      p++;
      return e;
    }
    throw new ExprError(`مش متوقع "${t.v}" في المكان ${t.pos + 1}`);
  }

  if (toks.length === 0) throw new ExprError("المعادلة فاضية");
  const e = or();
  if (p < toks.length) throw new ExprError(`مش متوقع "${toks[p].v}" في المكان ${toks[p].pos + 1}`);
  return e;
}

export function variables(e: Expr, acc = new Set<string>()): string[] {
  if (e.k === "var") acc.add(e.name);
  else if (e.k === "not") variables(e.a, acc);
  else if (e.k !== "const") {
    variables(e.l, acc);
    variables(e.r, acc);
  }
  return [...acc].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

export function evaluate(e: Expr, env: Record<string, boolean>): boolean {
  switch (e.k) {
    case "var":
      if (!(e.name in env)) throw new ExprError(`مفيش قيمة للمتغير ${e.name}`);
      return env[e.name];
    case "const":
      return e.value;
    case "not":
      return !evaluate(e.a, env);
    case "and":
      return evaluate(e.l, env) && evaluate(e.r, env);
    case "or":
      return evaluate(e.l, env) || evaluate(e.r, env);
    case "xor":
      return evaluate(e.l, env) !== evaluate(e.r, env);
  }
}

export type TruthRow = { index: number; inputs: boolean[]; outputs: boolean[] };
export type TruthTable = { vars: string[]; exprs: string[]; rows: TruthRow[] };

/** Rows in standard order (row index = minterm number, first variable is the MSB). */
export function truthTable(exprs: string | string[], vars?: string[]): TruthTable {
  const list = Array.isArray(exprs) ? exprs : [exprs];
  const asts = list.map(parseExpr);
  const vs =
    vars ?? [...new Set(asts.flatMap((a) => variables(a)))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  if (vs.length > 6) throw new ExprError("أكتر من 6 متغيرات كتير على جدول");
  const rows: TruthRow[] = [];
  for (let i = 0; i < 1 << vs.length; i++) {
    const inputs = vs.map((_, j) => Boolean((i >> (vs.length - 1 - j)) & 1));
    const env = Object.fromEntries(vs.map((v, j) => [v, inputs[j]]));
    rows.push({ index: i, inputs, outputs: asts.map((a) => evaluate(a, env)) });
  }
  return { vars: vs, exprs: list, rows };
}

export const minterms = (expr: string, vars?: string[]) =>
  truthTable(expr, vars)
    .rows.filter((r) => r.outputs[0])
    .map((r) => r.index);
