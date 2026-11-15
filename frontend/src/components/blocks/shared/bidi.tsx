import { Fragment } from "react";

/** Latin/math runs inside Arabic text, e.g. "A=1", "2^3 = 8", "(A ⊕ B)'", "XOR". */
const LTR_RUN = /[A-Za-z0-9(][A-Za-z0-9 =^+\-*/'()⊕·&|.,]*[A-Za-z0-9')]|[A-Za-z0-9]/g;

/**
 * Wraps each English/math run in an LTR-isolated <bdi> so mixed Arabic + English
 * text keeps the right order (otherwise "A=1" can render as "1=A").
 */
export function autoBidi(text: string): React.ReactNode {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LTR_RUN)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    out.push(
      <bdi key={i} dir="ltr">
        {m[0]}
      </bdi>,
    );
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <Fragment>{out}</Fragment>;
}
