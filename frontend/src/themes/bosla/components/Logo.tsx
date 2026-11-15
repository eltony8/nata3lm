/** Compass mark: the needle's lower half carries the signal color. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="15" stroke="var(--color-primary)" strokeWidth="2.4" />
      <path d="M18 7l4 11-4 11-4-11z" fill="var(--color-primary)" />
      <path d="M18 18h4l-4 11z" fill="var(--color-signal)" />
    </svg>
  );
}
