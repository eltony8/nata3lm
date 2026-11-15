/** The <Task id="…" title="…"> blocks of a lab.mdx, in order (read at build time for the task list). */
export function extractTasks(source: string): { id: string; title: string }[] {
  const out: { id: string; title: string }[] = [];
  for (const m of source.matchAll(/<Task\b([^>]*)>/g)) {
    const attrs = m[1];
    const id = /\bid="([^"]+)"/.exec(attrs)?.[1];
    const title = /\btitle="([^"]+)"/.exec(attrs)?.[1];
    if (id && title) out.push({ id, title });
  }
  return out;
}

/** Problems with the task list (empty, missing id/title, duplicate ids). */
export function taskProblems(source: string): string[] {
  const problems: string[] = [];
  const tags = [...source.matchAll(/<Task\b([^>]*)>/g)];
  if (tags.length === 0) problems.push("اللاب مفيهوش ولا <Task>");
  const tasks = extractTasks(source);
  if (tasks.length !== tags.length) problems.push('كل <Task> لازم يكون ليه id="…" و title="…"');
  const ids = tasks.map((t) => t.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) problems.push(`فيه أكتر من <Task> بنفس الـ id: ${[...new Set(dup)].join(", ")}`);
  return problems;
}
