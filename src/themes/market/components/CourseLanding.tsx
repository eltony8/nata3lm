import type { CourseLandingProps } from "../../contracts";

export function CourseLanding({ header, outline, cta, children }: CourseLandingProps) {
  if (children) {
    return <div className="mx-auto max-w-[1300px] px-4 py-6 sm:px-6">{children}</div>;
  }

  return (
    <div className="mx-auto max-w-[1300px] px-4 py-6 sm:px-6">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Header: order 1 */}
        <div className="order-1 lg:col-span-2">{header}</div>

        {/* CTA Purchase Box: directly after header on mobile (order 2), side column on desktop (order 3) */}
        <div className="order-2 lg:order-3 lg:col-span-1 lg:row-span-2 lg:row-start-1">
          <aside className="border-line bg-surface sticky top-20 rounded-[var(--radius-card)] border p-5 shadow-xs">
            {cta}
          </aside>
        </div>

        {/* Outline: after CTA on mobile (order 3), under header on desktop (order 2) */}
        <div className="order-3 lg:order-2 lg:col-span-2">{outline}</div>
      </div>
    </div>
  );
}
