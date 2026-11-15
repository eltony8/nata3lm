import { describe, expect, it } from "vitest";
import { labConfigSchema, labKindWorkspaces, vizSchemas } from "@/components/blocks/schemas";
import { vizNames, labKinds } from "@shared/lesson-body";

describe("lesson widget/lab props (T-011)", () => {
  it("has a schema for every widget name and lab kind in the lesson body", () => {
    expect(Object.keys(vizSchemas).sort()).toEqual([...vizNames].sort());
    expect(Object.keys(labKindWorkspaces).sort()).toEqual([...labKinds].sort());
  });

  it("accepts valid props and rejects bad ones", () => {
    expect(vizSchemas.kmap.safeParse({ vars: 3, minterms: [1, 3] }).success).toBe(true);
    expect(vizSchemas.kmap.safeParse({ vars: 5 }).success).toBe(false);
    expect(vizSchemas["logic-gate"].safeParse({ type: "NAND" }).success).toBe(true);
    expect(vizSchemas["logic-gate"].safeParse({ type: "MAYBE" }).success).toBe(false);
    expect(vizSchemas.sort.safeParse({ array: "not an array" }).success).toBe(false);
    expect(vizSchemas["data-structures"].safeParse({ kind: "tree" }).success).toBe(true);
  });

  it("validates lab configs and their workspaces", () => {
    const ok = labConfigSchema.safeParse({
      tasks: [
        {
          title: "x",
          prompt: "y",
          workspace: { kind: "code", lang: "python", tests: [{ expected: "1" }] },
        },
      ],
    });
    expect(ok.success).toBe(true);
    expect(labConfigSchema.safeParse({ tasks: [] }).success).toBe(false);
    expect(
      labConfigSchema.safeParse({ tasks: [{ title: "x", prompt: "y", workspace: { kind: "code", lang: "ruby" } }] })
        .success,
    ).toBe(false);
    expect(labKindWorkspaces.sql).toEqual(["sql"]);
    expect(labKindWorkspaces.mixed).toBeNull();
  });
});
