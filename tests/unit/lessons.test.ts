import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { lessonBodySchema, referencedFileIds } from "@shared/lesson-body";
import { parseVideoInput, publicEmbedUrl, videoSourceSchema } from "@shared/video";
import { bunnyToken, signedBunnyEmbedUrl } from "@/server/integrations/bunny";
import { uploadPolicy, watermarkPdf } from "@/server/modules/lessons/service/files.service";

const uuid = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

describe("video sources", () => {
  it("parses YouTube, Drive and Bunny inputs into ids only", () => {
    expect(parseVideoInput("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toEqual({
      provider: "youtube",
      videoId: "dQw4w9WgXcQ",
    });
    expect(parseVideoInput("https://youtu.be/dQw4w9WgXcQ")).toEqual({ provider: "youtube", videoId: "dQw4w9WgXcQ" });
    expect(parseVideoInput("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view")).toEqual({
      provider: "gdrive",
      fileId: "1AbCdEfGhIjKlMnOpQrStUvWxYz012345",
    });
    expect(parseVideoInput(uuid.toUpperCase())).toEqual({ provider: "bunny", videoId: uuid });
    expect(parseVideoInput("https://evil.example/video.mp4")).toBeNull();
  });

  it("rejects anything that isn't a clean id and builds privacy-friendly embeds", () => {
    expect(videoSourceSchema.safeParse({ provider: "youtube", videoId: 'x"onload=' }).success).toBe(false);
    expect(videoSourceSchema.safeParse({ provider: "vimeo", videoId: "1" }).success).toBe(false);
    expect(publicEmbedUrl({ provider: "youtube", videoId: "dQw4w9WgXcQ" })).toContain(
      "youtube-nocookie.com/embed/dQw4w9WgXcQ",
    );
    expect(publicEmbedUrl({ provider: "bunny", videoId: uuid })).toBeNull();
  });

  it("signs Bunny URLs with an expiring token, and is off without config", () => {
    expect(bunnyToken("key", "vid", 100)).toBe(bunnyToken("key", "vid", 100));
    expect(bunnyToken("key", "vid", 100)).not.toBe(bunnyToken("key", "vid", 101));
    delete process.env.BUNNY_LIBRARY_ID;
    expect(signedBunnyEmbedUrl(uuid)).toBeNull();
    process.env.BUNNY_LIBRARY_ID = "123";
    process.env.BUNNY_TOKEN_KEY = "secret";
    const url = new URL(signedBunnyEmbedUrl(uuid, 1_000_000)!);
    expect(url.pathname).toBe(`/embed/123/${uuid}`);
    expect(url.searchParams.get("expires")).toBe(String(1000 + 600));
    expect(url.searchParams.get("token")).toBe(bunnyToken("secret", uuid, 1600));
    delete process.env.BUNNY_LIBRARY_ID;
    delete process.env.BUNNY_TOKEN_KEY;
  });
});

describe("lesson body schema", () => {
  const valid = {
    version: 1,
    blocks: [
      { type: "heading", level: 2, content: [{ text: "Linked list" }] },
      {
        type: "paragraph",
        content: [{ text: "كل " }, { text: "Node", code: true, ltr: true }, { text: " بيشاور على اللي بعده" }],
      },
      { type: "image", fileId: uuid, altAr: "رسم", altEn: "Diagram" },
      { type: "viz", name: "data-structures", props: { kind: "linked-list", values: [7, 3, 9] } },
      {
        type: "check",
        question: {
          type: "single",
          promptEn: "Insert at head?",
          promptAr: "الإضافة في الأول؟",
          options: ["O(1)", "O(n)"],
          answer: [0],
          explanationAr: "مؤشر واحد بيتغير.",
        },
      },
      {
        type: "tabs",
        tabs: [
          { label: "Python", blocks: [{ type: "code", language: "python", code: "print(1)" }] },
          { label: "Java", blocks: [] },
        ],
      },
    ],
  };

  it("accepts a well-formed body and lists referenced files", () => {
    const body = lessonBodySchema.parse(valid);
    expect(referencedFileIds(body)).toEqual([uuid]);
  });

  it("rejects unsafe links, bad answers, unknown widgets and nested containers", () => {
    const withBlock = (block: unknown) => lessonBodySchema.safeParse({ version: 1, blocks: [block] }).success;
    expect(withBlock({ type: "paragraph", content: [{ text: "x", href: "javascript:alert(1)" }] })).toBe(false);
    expect(withBlock({ type: "paragraph", content: [{ text: "x", href: "http://insecure.example" }] })).toBe(false);
    expect(withBlock({ type: "paragraph", content: [{ text: "x", href: "/ar/courses/demo" }] })).toBe(true);
    expect(
      withBlock({
        type: "check",
        question: {
          type: "single",
          promptEn: "q",
          promptAr: "س",
          options: ["a", "b"],
          answer: [5],
          explanationAr: "ش",
        },
      }),
    ).toBe(false);
    expect(withBlock({ type: "viz", name: "evil-widget", props: {} })).toBe(false);
    expect(withBlock({ type: "script", code: "alert(1)" })).toBe(false);
    expect(
      withBlock({
        type: "tabs",
        tabs: [
          { label: "a", blocks: [{ type: "tabs", tabs: [] }] },
          { label: "b", blocks: [] },
        ],
      }),
    ).toBe(false);
  });
});

describe("uploads and watermark", () => {
  it("limits types and sizes per purpose (NFR-007)", () => {
    expect(uploadPolicy.receipt.maxBytes).toBe(5 * 1024 * 1024);
    expect(uploadPolicy.submission.maxBytes).toBe(20 * 1024 * 1024);
    expect(uploadPolicy.attachment.maxBytes).toBe(50 * 1024 * 1024);
    expect(uploadPolicy.image.mimes).not.toContain("application/pdf");
    expect(uploadPolicy.attachment.mimes).not.toContain("text/html");
  });

  it("stamps every page of a PDF", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([595, 842]);
    doc.addPage([842, 595]);
    const original = await doc.save();
    const stamped = await watermarkPdf(original, "student@nata3lm.test", new Date("2026-11-10"));
    const reloaded = await PDFDocument.load(stamped, { updateMetadata: false });
    expect(reloaded.getPageCount()).toBe(2);
    expect(stamped.length).toBeGreaterThan(original.length);
    expect(reloaded.getProducer()).toBe("Nata3lm");
  });
});
