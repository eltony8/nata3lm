"use client";
import { motion } from "motion/react";
import type { GateType } from "@/lib/viz/gates";

export const ON = "var(--signal)";
export const OFF = "var(--off)";

/** Gate body is drawn in a w × h box at (x, y); returns where the output wire starts. */
export function gateGeometry(type: GateType, x: number, y: number, w: number, h: number) {
  const bubble = type === "NAND" || type === "NOR" || type === "XNOR" || type === "NOT";
  const r = bubble ? 6 : 0;
  return { outX: x + w + (bubble ? r * 2 : 0), outY: y + h / 2, bubble, r };
}

/** Where input `i` of `n` meets the gate body. */
export function inputPoint(type: GateType, x: number, y: number, w: number, h: number, i: number, n: number) {
  const py = n === 1 ? y + h / 2 : y + (h * (i + 1)) / (n + 1);
  // OR-family bodies are concave on the left
  const curved = type === "OR" || type === "NOR" || type === "XOR" || type === "XNOR";
  const t = (py - y) / h - 0.5;
  const px = curved ? x + 10 * (1 - 4 * t * t) : x;
  return { x: px, y: py };
}

export function GateShape({
  type,
  x,
  y,
  w,
  h,
  on,
  label = true,
}: {
  type: GateType;
  x: number;
  y: number;
  w: number;
  h: number;
  on?: boolean;
  label?: boolean;
}) {
  const g = gateGeometry(type, x, y, w, h);
  const stroke = "var(--indigo)";
  let d: string;
  if (type === "AND" || type === "NAND") {
    d = `M${x} ${y} H${x + w / 2} A${w / 2} ${h / 2} 0 0 1 ${x + w / 2} ${y + h} H${x} Z`;
  } else if (type === "NOT" || type === "BUF") {
    d = `M${x} ${y} L${x + w} ${y + h / 2} L${x} ${y + h} Z`;
  } else {
    d = `M${x} ${y} Q${x + w * 0.6} ${y} ${x + w} ${y + h / 2} Q${x + w * 0.6} ${y + h} ${x} ${y + h} Q${x + 14} ${y + h / 2} ${x} ${y} Z`;
  }
  return (
    <g>
      {(type === "XOR" || type === "XNOR") && (
        <path
          d={`M${x - 8} ${y} Q${x + 6} ${y + h / 2} ${x - 8} ${y + h}`}
          fill="none"
          stroke={stroke}
          strokeWidth={3}
        />
      )}
      <motion.path
        d={d}
        stroke={stroke}
        strokeWidth={3.5}
        strokeLinejoin="round"
        animate={{
          fill: on ? "color-mix(in srgb, var(--signal) 18%, var(--surface))" : "var(--surface)",
        }}
      />
      {g.bubble && (
        <circle cx={x + w + g.r} cy={y + h / 2} r={g.r} fill="var(--surface)" stroke={stroke} strokeWidth={3} />
      )}
      {label && (
        <text
          x={x + (type === "NOT" || type === "BUF" ? w * 0.35 : w * 0.45)}
          y={y + h / 2 + 4}
          textAnchor="middle"
          fontSize={type === "NOT" || type === "BUF" ? 10 : 12}
          fontWeight={700}
          fill="var(--accent-ink)"
          className="pointer-events-none font-mono"
        >
          {type === "BUF" ? "" : type}
        </text>
      )}
    </g>
  );
}

/** A wire that glows when it carries 1. */
export function Wire({ d, on, delay = 0 }: { d: string; on: boolean; delay?: number }) {
  return (
    <motion.path
      d={d}
      fill="none"
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={false}
      animate={{
        stroke: on ? ON : OFF,
        filter: on ? "drop-shadow(0 0 5px var(--signal))" : "drop-shadow(0 0 0 transparent)",
      }}
      transition={{ duration: 0.25, delay }}
    />
  );
}

/** Clickable input pad (keyboard: Enter / Space). */
export function InputPad({
  x,
  y,
  name,
  on,
  toggle,
}: {
  x: number;
  y: number;
  name: string;
  on: boolean;
  toggle: () => void;
}) {
  return (
    <g
      role="switch"
      aria-checked={on}
      aria-label={`${name} = ${on ? 1 : 0}`}
      tabIndex={0}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      }}
      className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-[var(--violet)] [&:focus-visible>rect]:stroke-[3]"
    >
      <motion.rect
        x={x}
        y={y}
        width={56}
        height={34}
        rx={10}
        animate={{ fill: on ? ON : "var(--surface-2)" }}
        stroke="transparent"
      />
      <text
        x={x + 28}
        y={y + 22}
        textAnchor="middle"
        fontWeight={700}
        fontSize={14}
        fill={on ? "var(--signal-ink)" : "var(--muted)"}
        className="pointer-events-none font-mono"
      >
        {name}={on ? 1 : 0}
      </text>
    </g>
  );
}

/** Output lamp. */
export function Lamp({ x, y, name, on }: { x: number; y: number; name?: string; on: boolean }) {
  return (
    <g aria-label={`${name ?? "out"} = ${on ? 1 : 0}`} role="img">
      <motion.circle
        cx={x}
        cy={y}
        r={20}
        initial={false}
        animate={{ fill: on ? ON : "var(--surface-2)", scale: on ? [1, 1.12, 1] : 1 }}
        style={{ transformOrigin: `${x}px ${y}px` }}
        filter={on ? "drop-shadow(0 0 12px var(--signal))" : undefined}
      />
      <text
        x={x}
        y={y + 5}
        textAnchor="middle"
        fontWeight={700}
        fontSize={15}
        fill={on ? "var(--signal-ink)" : "var(--muted)"}
        className="font-mono"
      >
        {on ? 1 : 0}
      </text>
      {name && (
        <text x={x + 28} y={y + 5} fontWeight={700} fontSize={14} fill="var(--ink)" className="font-mono">
          {name}
        </text>
      )}
    </g>
  );
}
