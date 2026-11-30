/** Brand mark for Nata3lm: an open book cradling a bright knowledge spark inside a rounded emblem. */
export function Logo({
  size = 36,
  inverted = false,
  showText = true,
}: {
  size?: number;
  inverted?: boolean;
  showText?: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2.5" style={{ height: size }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-xs"
      >
        <rect width="40" height="40" rx="12" className={inverted ? "fill-white" : "fill-primary"} />
        {/* Subtle inner highlight ring */}
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="11"
          className={inverted ? "stroke-primary/15" : "stroke-white/15"}
          strokeWidth="1"
        />
        {/* Knowledge spark (4-point star) */}
        <path
          d="M20 7.5L21.5 12.2L26.2 13.7L21.5 15.2L20 19.9L18.5 15.2L13.8 13.7L18.5 12.2L20 7.5Z"
          className={inverted ? "fill-primary" : "fill-lime"}
        />
        {/* Warm amber accent dot */}
        <circle cx="28.5" cy="10.5" r="2" className="fill-signal" />
        {/* Open book pages */}
        <path
          d="M9.5 28.5V19.5C9.5 18.6 10.2 18 11.1 18.2C14.3 18.8 17.3 20.1 20 22.1C22.7 20.1 25.7 18.8 28.9 18.2C29.8 18 30.5 18.6 30.5 19.5V28.5C30.5 29.3 29.8 29.9 29 29.7C25.8 29.1 22.8 30 20 31.8C17.2 30 14.2 29.1 11 29.7C10.2 29.9 9.5 29.3 9.5 28.5Z"
          className={inverted ? "stroke-primary fill-primary/10" : "fill-white/12 stroke-white"}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Book spine */}
        <path
          d="M20 22.1V31.5"
          className={inverted ? "stroke-primary" : "stroke-white"}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      {showText && (
        <span
          className={`font-display text-xl leading-none font-black tracking-tight ${
            inverted ? "text-white" : "text-ink"
          }`}
        >
          نتعلم
          <span className="text-lime text-2xl leading-none">.</span>
        </span>
      )}
    </div>
  );
}
