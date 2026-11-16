/** Brand mark for the Sama theme: an open book under a rising sun (learning, a new day). */
export function Logo({ size = 32, inverted = false }: { size?: number; inverted?: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-2" style={{ height: size }}>
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0">
        <rect width="36" height="36" rx="10" className={inverted ? "fill-white" : "fill-primary"} />
        <circle cx="18" cy="15" r="5" className="fill-signal" />
        <path
          d="M7 24.5c3.6-2 7.3-2 11 0 3.7-2 7.4-2 11 0"
          className={inverted ? "stroke-primary" : "stroke-white"}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-display text-xl leading-none font-black tracking-tight ${inverted ? "text-white" : "text-ink"}`}
      >
        نتعلم
      </span>
    </div>
  );
}
