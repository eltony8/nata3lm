import type { CourseLandingProps } from "../../contracts";

/** Subject page: the title in a deep green panel on mint, then the outline beside a sticky price card. */
export function CourseLanding({ header, outline, cta, children }: CourseLandingProps) {
  if (children) {
    return <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>;
  }

  return (
    <>
      <div className="bg-surface-2 px-4 pt-2 pb-8 sm:px-6 lg:px-8">
        <div className="bg-deep waha-on-deep relative mx-auto max-w-[76rem] overflow-hidden rounded-[var(--radius-card)] p-6 sm:p-10 lg:p-12">
          <span
            className="absolute end-24 top-0 hidden size-14 rounded-b-full bg-[var(--waha-sage)] md:block"
            aria-hidden="true"
          />
          <span
            className="bg-signal absolute -end-6 -bottom-10 hidden size-32 rounded-full md:block"
            aria-hidden="true"
          />
          <div className="relative max-w-3xl">{header}</div>
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-3 lg:px-8">
        <div className="order-1 lg:order-2 lg:col-span-1">
          <aside className="sticky top-24">{cta}</aside>
        </div>
        <div className="order-2 min-w-0 lg:order-1 lg:col-span-2">{outline}</div>
      </div>
    </>
  );
}
