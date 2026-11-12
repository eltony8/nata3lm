"use client";
import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/components/blocks/shared/cn";
import {
  BaseError,
  baseName,
  bases,
  bitGroups,
  divisionSteps,
  formatIn,
  parseIn,
  positionalSteps,
  type Base,
} from "@/lib/viz/base";
import { VizFrame } from "./player";

/** <BaseConverter value="13" from={10} />: type a number, see it in every base and the steps. */
export function BaseConverter({ value = "13", from = 10 }: { value?: string; from?: Base }) {
  const [text, setText] = useState(value);
  const [base, setBase] = useState<Base>(from);
  const [target, setTarget] = useState<Base>(from === 2 ? 10 : 2);
  const id = useId();

  let n: number | null = null;
  let error = "";
  try {
    n = parseIn(text, base);
  } catch (e) {
    error = e instanceof BaseError ? e.message : "رقم مش سليم";
  }

  return (
    <VizFrame
      title="Base converter"
      description="اكتب رقم واختار الـ base بتاعه، وهتشوفه بالـ binary والـ octal والـ decimal والـ hex، وخطوات التحويل للـ base اللي تختاره."
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor={`${id}-n`} className="text-muted mb-1 block text-sm">
            الرقم
          </label>
          <input
            id={`${id}-n`}
            dir="ltr"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={!!error}
            className={cn(
              "bg-bg w-full rounded-xl border-[1.5px] px-4 py-2.5 font-mono text-lg outline-none",
              error ? "border-rose-500" : "border-line focus:border-indigo",
            )}
          />
        </div>
        <fieldset>
          <legend className="text-muted mb-1 text-sm">الـ base بتاعه</legend>
          <div dir="ltr" className="flex gap-1">
            {bases.map((b) => (
              <button
                key={b}
                type="button"
                aria-pressed={base === b}
                onClick={() => {
                  if (n !== null) setText(formatIn(n, b));
                  setBase(b);
                  if (target === b) setTarget(b === 2 ? 10 : 2);
                }}
                className={cn(
                  "rounded-xl border px-3 py-2.5 font-mono text-sm font-bold transition-colors",
                  base === b ? "bg-subject-solid border-transparent" : "border-line bg-surface hover:bg-surface-2",
                )}
              >
                {b}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-[var(--mistake-ink)]">
          {error}
        </p>
      )}

      {n !== null && (
        <>
          <div dir="ltr" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {bases.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => b !== base && setTarget(b)}
                aria-pressed={target === b}
                disabled={b === base}
                className={cn(
                  "rounded-2xl border p-3 text-start transition-colors",
                  b === base
                    ? "border-line bg-surface-2 opacity-70"
                    : target === b
                      ? "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_9%,transparent)]"
                      : "border-line hover:bg-surface-2",
                )}
              >
                <span className="text-muted block text-xs">
                  {baseName[b]} ({b})
                </span>
                <span className="block font-mono text-lg font-bold break-all">{formatIn(n, b)}</span>
              </button>
            ))}
          </div>
          <p className="text-muted mt-2 text-xs">دوس على أي base عشان تشوف خطوات التحويل ليه.</p>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${base}-${target}-${n}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-4"
            >
              <Steps n={n} text={text} from={base} to={target} />
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </VizFrame>
  );
}

function Steps({ n, text, from, to }: { n: number; text: string; from: Base; to: Base }) {
  const row = "border-line flex items-center gap-3 border-b py-1.5 last:border-0";
  // binary ↔ octal/hex shortcut
  if ((from === 2 && (to === 8 || to === 16)) || ((from === 8 || from === 16) && to === 2)) {
    const size = (to === 2 ? from : to) === 8 ? 3 : 4;
    const groups = bitGroups(n, size);
    return (
      <div>
        <b className="text-sm">
          كل {size === 3 ? "3" : "4"} bits = رقم {size === 3 ? "octal" : "hex"} واحد
        </b>
        <div dir="ltr" className="mt-2 flex flex-wrap gap-2">
          {groups.map((g, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="border-line rounded-xl border px-3 py-2 text-center font-mono"
            >
              <div className="text-muted text-sm">{g.bits}</div>
              <div className="text-lg font-bold" style={{ color: "var(--c)" }}>
                {g.digit}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }
  // → decimal first if needed
  if (to === 10 || from !== 10) {
    const s = positionalSteps(from === 10 ? formatIn(n, 10) : text, from);
    return (
      <div>
        <b className="text-sm">
          نضرب كل رقم في {from} أُس مكانه ونجمع{to !== 10 && `، وبعدين نحوّل ${n} لـ base ${to}`}
        </b>
        <div dir="ltr" className="mt-2 font-mono text-[15px]">
          {s.map((x, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.06 }}
              className={row}
            >
              <span className="w-8 font-bold">{x.char}</span>× {from}
              <sup>{x.power}</sup> = <b>{x.value}</b>
            </motion.div>
          ))}
          <div className="pt-2 font-bold">
            = {n}
            <sub>10</sub>
          </div>
        </div>
        {to !== 10 && <Division n={n} to={to} />}
      </div>
    );
  }
  return <Division n={n} to={to} />;
}

function Division({ n, to }: { n: number; to: Base }) {
  const s = divisionSteps(n, to);
  return (
    <div className="mt-3">
      <b className="text-sm">نقسم على {to} لحد ما نوصل لـ 0، ونقرا الباقي من تحت لفوق</b>
      <table dir="ltr" className="mt-2 w-full max-w-sm font-mono text-[15px]">
        <tbody>
          {s.map((x, i) => (
            <motion.tr
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.06 }}
              className="border-line border-b"
            >
              <td className="py-1">
                {x.dividend} ÷ {to}
              </td>
              <td className="py-1">= {x.quotient}</td>
              <td className="py-1">
                باقي <b style={{ color: "var(--c)" }}>{x.digit}</b>
              </td>
            </motion.tr>
          ))}
        </tbody>
      </table>
      <p dir="ltr" className="mt-2 font-mono font-bold">
        ↑ {formatIn(n, to)}
        <sub>{to}</sub>
      </p>
    </div>
  );
}
