export function Logo({ size = 32 }: { size?: number }) {
  return (
    <div className="flex shrink-0 items-center gap-1.5" style={{ height: size }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="10" fill="#6B1D8B" />
        {/* Brand mark: four colour segments meeting at a point (learning paths). */}
        <path d="M10 10L17 17" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M26 10L19 17" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M10 26L17 19" stroke="#3B82F6" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M26 26L19 19" stroke="#EC4899" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="18" cy="18" r="2.5" fill="white" />
      </svg>
      {/* Brand name (owner's brand: نتعلم), not the theme's name. */}
      <span className="font-display text-xl leading-none font-black tracking-tight">
        نتعلم<span className="text-amber-400">.</span>
      </span>
    </div>
  );
}
