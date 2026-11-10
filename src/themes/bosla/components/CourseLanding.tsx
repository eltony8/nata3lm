import type { CourseLandingProps } from "../../contracts";

export function CourseLanding({ header, outline, cta, children }: CourseLandingProps) {
  if (children) {
    return <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">{children}</div>;
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <div className="mb-10">{header}</div>
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
        <div className="lg:col-span-2">{outline}</div>
        <div className="lg:col-span-1">
          <div className="sticky top-6">{cta}</div>
        </div>
      </div>
    </div>
  );
}
