/** Friendly box for a widget/lab whose props don't validate: the lesson keeps rendering (T-011). */
export function BlockError({
  locale,
  name,
  issues,
}: {
  locale: string;
  name: string;
  issues: { path: PropertyKey[]; message: string }[];
}) {
  return (
    <div
      role="alert"
      className="my-6 rounded-[var(--radius-card)] border border-dashed border-rose-400 bg-rose-50 p-4 text-sm dark:bg-rose-950/40"
    >
      <p className="font-bold text-rose-800 dark:text-rose-200">
        {locale === "ar" ? "التفاعل ده إعداداته فيها مشكلة" : "This interactive block has invalid settings"}
      </p>
      <p className="text-muted mt-1 font-mono text-xs" dir="ltr">
        {name}
      </p>
      <ul className="text-muted mt-2 list-disc ps-5 font-mono text-xs" dir="ltr">
        {issues.slice(0, 5).map((i, k) => (
          <li key={k}>
            {i.path.map(String).join(".") || "(root)"}: {i.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
