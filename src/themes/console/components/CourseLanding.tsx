import type { CourseLandingProps } from "../../contracts";

export function CourseLanding({ header, outline, cta, children }: CourseLandingProps) {
  if (children) {
    return <div className="mx-auto max-w-[1300px] px-4 py-6 sm:px-6 lg:ps-72 lg:pe-8">{children}</div>;
  }

  return (
    <div className="mx-auto max-w-[1300px] px-4 py-6 sm:px-6 lg:ps-72 lg:pe-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Header: order 1 */}
        <div className="order-1 lg:col-span-2">{header}</div>

        {/* CTA Box: order 2 on mobile, side column on desktop */}
        <div className="order-2 lg:order-3 lg:col-span-1 lg:row-span-2 lg:row-start-1">
          <aside className="border-line bg-surface sticky top-20 rounded-[var(--radius-card)] border p-6 shadow-md">
            {cta}
          </aside>
        </div>

        {/* Outline: order 3 on mobile, under header on desktop */}
        <div className="order-3 lg:order-2 lg:col-span-2">{outline}</div>
      </div>
    </div>
  );
}
