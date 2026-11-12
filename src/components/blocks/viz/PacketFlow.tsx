"use client";
import { motion, useReducedMotion } from "motion/react";
import { Monitor, Server } from "lucide-react";
import { cn } from "@/components/blocks/shared/cn";
import { scenarios } from "@/lib/viz/packets";
import { PlayerControls, VizFrame, VizError, usePlayer } from "./player";

const layerColor: Record<string, string> = {
  TCP: "var(--violet)",
  HTTP: "var(--c)",
  DNS: "var(--exam)",
};

/** <PacketFlow scenario="http-get" />: a sequence diagram where each packet travels between the machines. */
export function PacketFlow({ scenario }: { scenario: keyof typeof scenarios | string }) {
  const sc = scenarios[scenario];
  const player = usePlayer(sc ? sc.messages.length : 1, { interval: 1400 });
  const reduce = useReducedMotion();
  if (!sc)
    return (
      <VizError
        title="PacketFlow"
        message={`السيناريو "${scenario}" مش موجود. الموجود: ${Object.keys(scenarios).join(", ")}`}
      />
    );

  const n = sc.nodes.length;
  const W = 520;
  const lane = (id: string) => 60 + (sc.nodes.findIndex((x) => x.id === id) * (W - 120)) / Math.max(1, n - 1);
  const ROW = 46;
  const top = 74;
  const H = top + sc.messages.length * ROW + 20;
  const cur = player.index;

  return (
    <VizFrame
      title={sc.title}
      description={`${sc.title}: ${sc.messages.length} رسايل بين ${sc.nodes.map((x) => x.label).join(" و ")}. شغّلها وشوف كل packet رايحة فين وليه.`}
    >
      <div className="overflow-x-auto" dir="ltr">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[380px]" direction="ltr">
          {sc.nodes.map((node, i) => {
            const x = lane(node.id);
            const Icon = i === 0 ? Monitor : Server;
            return (
              <g key={node.id}>
                <foreignObject x={x - 18} y={6} width={36} height={36}>
                  <div className="bg-surface-2 text-ink grid size-9 place-items-center rounded-xl">
                    <Icon className="size-5" />
                  </div>
                </foreignObject>
                <text x={x} y={56} textAnchor="middle" fontWeight={700} fontSize={13} fill="var(--ink)">
                  {node.label}
                </text>
                {node.sub && (
                  <text x={x} y={69} textAnchor="middle" fontSize={10} fill="var(--muted)" className="font-mono">
                    {node.sub}
                  </text>
                )}
                <line x1={x} y1={top} x2={x} y2={H - 6} stroke="var(--line)" strokeWidth={2} strokeDasharray="4 5" />
              </g>
            );
          })}
          {sc.messages.map((m, i) => {
            if (i > cur) return null;
            const x1 = lane(m.from);
            const x2 = lane(m.to);
            const y = top + 16 + i * ROW;
            const color = layerColor[m.layer ?? ""] ?? "var(--c)";
            const dir = x2 > x1 ? 1 : -1;
            const active = i === cur;
            return (
              <g key={i} opacity={active ? 1 : 0.55}>
                <motion.line
                  x1={x1}
                  y1={y}
                  x2={x2 - dir * 6}
                  y2={y}
                  stroke={color}
                  strokeWidth={active ? 3 : 2}
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.6 }}
                />
                <path d={`M${x2} ${y} l${-dir * 9} -5 v10 z`} fill={color} />
                {active && !reduce && (
                  <motion.circle
                    r={6}
                    cy={y}
                    fill={color}
                    initial={{ cx: x1 }}
                    animate={{ cx: x2 }}
                    transition={{ duration: 0.6, ease: "easeInOut" }}
                    filter={`drop-shadow(0 0 6px ${color})`}
                  />
                )}
                <text
                  x={(x1 + x2) / 2}
                  y={y - 7}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill="var(--ink)"
                  className="font-mono"
                >
                  {m.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <PlayerControls player={player} label="رسالة" className="mt-2" />
      <div className="bg-surface-2 mt-3 flex items-start gap-3 rounded-2xl p-3 text-[15px]" aria-live="polite">
        {sc.messages[cur].layer && (
          <span
            className={cn("rounded-md px-2 py-0.5 font-mono text-xs font-bold text-white")}
            style={{ background: layerColor[sc.messages[cur].layer!] ?? "var(--c)" }}
          >
            {sc.messages[cur].layer}
          </span>
        )}
        <span>
          <bdi dir="ltr" className="font-mono font-semibold">
            {sc.messages[cur].label}
          </bdi>
          : {sc.messages[cur].detail}
        </span>
      </div>
    </VizFrame>
  );
}
