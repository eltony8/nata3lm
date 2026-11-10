import { z } from "zod";
import { videoSourceSchema } from "./video";

/**
 * Lesson body = an ordered list of typed blocks (FR-041). Stored as JSON and validated here on
 * every write, so the renderer can trust it. No raw HTML except the sandboxed `html` block.
 * Shared by the editor (client) and the services (server).
 */

const safeHref = z
  .string()
  .max(500)
  .refine((u) => /^https:\/\//.test(u) || /^\/(ar|en)\//.test(u), "https or an internal /ar|/en path");

export const inlineSchema = z.object({
  text: z.string().max(5000),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  code: z.boolean().optional(),
  /** Latin/technical text inside Arabic: rendered in <bdi>. */
  ltr: z.boolean().optional(),
  href: safeHref.optional(),
});
const inline = z.array(inlineSchema).max(200);

/** The 15 interactive visualizations ported from the first site (FR-043). */
export const vizNames = [
  "automaton",
  "base-converter",
  "code-runner",
  "data-structures",
  "diagram",
  "hash-table",
  "kmap",
  "logic-circuit",
  "logic-gate",
  "packet-flow",
  "parse-tree",
  "sort",
  "truth-table",
  "trace",
  "output-predict",
] as const;
export const labKinds = ["code", "sql", "circuit", "ds", "trace", "mixed"] as const;
export const codeLanguages = ["python", "javascript", "java", "c", "cpp", "sql", "text"] as const;

/** Small JSON values for widget props: no functions, bounded size. */
const jsonValue: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string().max(20_000),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue).max(500),
    z.record(z.string().max(100), jsonValue),
  ]),
);
const props = z.record(z.string().max(100), jsonValue);

const checkQuestion = z
  .object({
    type: z.enum(["single", "multiple", "truefalse"]),
    promptEn: z.string().min(1).max(2000),
    promptAr: z.string().min(1).max(2000),
    options: z.array(z.string().min(1).max(500)).min(2).max(8),
    answer: z.array(z.number().int().min(0).max(7)).min(1),
    explanationAr: z.string().min(1).max(4000),
  })
  .refine((q) => q.answer.every((i) => i < q.options.length), "answer index out of range")
  .refine((q) => q.type === "multiple" || q.answer.length === 1, "single answer expected");

const leafBlock = z.discriminatedUnion("type", [
  z.object({ type: z.literal("paragraph"), content: inline }),
  z.object({ type: z.literal("heading"), level: z.union([z.literal(2), z.literal(3)]), content: inline }),
  z.object({ type: z.literal("list"), ordered: z.boolean(), items: z.array(inline).min(1).max(100) }),
  z.object({ type: z.literal("code"), language: z.enum(codeLanguages), code: z.string().max(20_000) }),
  z.object({ type: z.literal("math"), tex: z.string().min(1).max(2000), display: z.boolean() }),
  z.object({
    type: z.literal("image"),
    fileId: z.string().uuid(),
    altAr: z.string().min(1).max(300),
    altEn: z.string().min(1).max(300),
  }),
  z.object({
    type: z.literal("callout"),
    variant: z.enum(["info", "tip", "warning", "exam"]),
    title: z.string().max(200).optional(),
    content: inline,
  }),
  z.object({ type: z.literal("check"), question: checkQuestion }),
  z.object({ type: z.literal("viz"), name: z.enum(vizNames), props }),
  z.object({ type: z.literal("lab"), kind: z.enum(labKinds), config: props }),
  z.object({ type: z.literal("video"), source: videoSourceSchema }),
  /** Imported HTML (FR-042). Rendered only inside a sandboxed iframe without same-origin. */
  z.object({ type: z.literal("html"), html: z.string().max(200_000) }),
]);
export type LeafBlock = z.infer<typeof leafBlock>;

/** Containers hold leaf blocks only (one level of nesting keeps the editor and renderer simple). */
const containerBlock = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("tabs"),
    tabs: z
      .array(z.object({ label: z.string().min(1).max(100), blocks: z.array(leafBlock).max(100) }))
      .min(2)
      .max(8),
  }),
  z.object({
    type: z.literal("steps"),
    steps: z
      .array(z.object({ title: z.string().min(1).max(200), blocks: z.array(leafBlock).max(100) }))
      .min(2)
      .max(20),
  }),
]);

export const blockSchema = z.union([leafBlock, containerBlock]);
export type Block = z.infer<typeof blockSchema>;

export const lessonBodySchema = z.object({
  version: z.literal(1),
  blocks: z.array(blockSchema).max(500),
});
export type LessonBody = z.infer<typeof lessonBodySchema>;

export const emptyBody = (): LessonBody => ({ version: 1, blocks: [] });

/** Every file id the body references (images). Used to check ownership and access. */
export function referencedFileIds(body: LessonBody): string[] {
  const ids: string[] = [];
  const visit = (b: Block) => {
    if (b.type === "image") ids.push(b.fileId);
    if (b.type === "tabs") b.tabs.forEach((t) => t.blocks.forEach(visit));
    if (b.type === "steps") b.steps.forEach((s) => s.blocks.forEach(visit));
  };
  body.blocks.forEach(visit);
  return [...new Set(ids)];
}

/** Body JSON size guard (bytes), checked before parsing large payloads. */
export const MAX_BODY_BYTES = 1_000_000;
