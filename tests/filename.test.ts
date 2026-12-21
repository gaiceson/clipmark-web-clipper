import { describe, expect, it } from "vitest";
import {
  formatDateLocal,
  formatTimeLocal,
  makeUniqueFilename,
  normalizeFolderPath,
  pad2,
  renderFilenamePattern,
  sanitizeFilename,
  slugify
} from "../src/filename";

describe("sanitizeFilename", () => {
  it("removes illegal filename and Obsidian link characters", () => {
    expect(sanitizeFilename('a\\b/c:d*e?f"g<h>i|j#k^l[m]n{o}')).toBe("a b c d e f g h i j k l m n o");
  });

  it("collapses whitespace and trims dots/spaces", () => {
    expect(sanitizeFilename("  My   note...  ")).toBe("My note");
    expect(sanitizeFilename("...hidden...")).toBe("hidden");
  });

  it("keeps Korean, CJK and accented characters", () => {
    expect(sanitizeFilename("한국어 제목 — 테스트")).toBe("한국어 제목 — 테스트");
    expect(sanitizeFilename("Café résumé")).toBe("Café résumé");
  });

  it("handles Windows reserved names", () => {
    expect(sanitizeFilename("CON")).toBe("_CON");
    expect(sanitizeFilename("nul")).toBe("_nul");
    expect(sanitizeFilename("COM1")).toBe("_COM1");
    expect(sanitizeFilename("LPT9")).toBe("_LPT9");
  });

  it("limits length to 100 characters", () => {
    const long = "a".repeat(200);
    expect(Array.from(sanitizeFilename(long)).length).toBe(100);
  });

  it("falls back to Untitled for empty or all-illegal input", () => {
    expect(sanitizeFilename("")).toBe("Untitled");
    expect(sanitizeFilename("   ")).toBe("Untitled");
    expect(sanitizeFilename("///:::")).toBe("Untitled");
  });

  it("removes control characters", () => {
    expect(sanitizeFilename("a\u0000b\u001fc\u007fd")).toBe("a b c d");
  });
});

describe("slugify", () => {
  it("creates lowercase hyphen slugs and preserves Korean", () => {
    expect(slugify("How to Build a Second Brain")).toBe("how-to-build-a-second-brain");
    expect(slugify("Café résumé 2026")).toBe("cafe-resume-2026");
    expect(slugify("제목: 테스트 & 리서치!")).toBe("제목-테스트-리서치");
  });

  it("limits slugs to 60 characters and trims hyphens", () => {
    expect(Array.from(slugify("word ".repeat(50))).length).toBeLessThanOrEqual(60);
    expect(slugify("---Hello---")).toBe("hello");
    expect(slugify("!!!")).toBe("");
    expect(slugify("")).toBe("");
  });
});

describe("date/time helpers", () => {
  const date = new Date(2026, 11, 21, 9, 5, 7);
  it("formats local date and time with zero padding", () => {
    expect(formatDateLocal(date)).toBe("2026-12-21");
    expect(formatTimeLocal(date)).toBe("09-05");
    expect(pad2(3)).toBe("03");
  });
});

describe("renderFilenamePattern", () => {
  const date = new Date(2026, 11, 21, 9, 5, 7);
  const meta = {
    title: "How to Build a Second Brain",
    author: "Jane Doe",
    domain: "example.com",
    slug: "how-to-build-a-second-brain"
  };

  it("renders default {{date}}-{{slug}}", () => {
    expect(renderFilenamePattern("{{date}}-{{slug}}", meta, date)).toBe("2026-12-21-how-to-build-a-second-brain");
  });

  it("renders all placeholders and strips a trailing .md", () => {
    expect(
      renderFilenamePattern("{{datetime}}_{{domain}}_{{author}}_{{title}}.md", meta, date)
    ).toBe("2026-12-21-09-05_example.com_Jane Doe_How to Build a Second Brain");
  });

  it("falls back to default when pattern is empty and sanitizes illegal chars", () => {
    expect(renderFilenamePattern("", meta, date)).toBe("2026-12-21-how-to-build-a-second-brain");
    expect(renderFilenamePattern("a/b:c*d", meta, date)).toBe("a b c d");
  });

  it("derives slug from title when meta.slug is missing", () => {
    expect(renderFilenamePattern("{{slug}}", { title: "Hello World" }, date)).toBe("hello-world");
    expect(renderFilenamePattern("{{slug}}", { title: "!!!" }, date)).toBe("clip");
  });
});

describe("makeUniqueFilename", () => {
  it("returns the base name when free and appends -2, -3 on conflicts", () => {
    expect(makeUniqueFilename("note", () => false)).toBe("note");
    const existing = new Set(["note.md"]);
    expect(makeUniqueFilename("note", (f) => existing.has(f))).toBe("note-2");
    existing.add("note-2.md");
    expect(makeUniqueFilename("note", (f) => existing.has(f))).toBe("note-3");
  });

  it("sanitizes the base name before checking uniqueness", () => {
    expect(makeUniqueFilename("a/b", () => false)).toBe("a b");
  });
});

describe("normalizeFolderPath", () => {
  it("normalizes slashes, removes empties and rejects traversal", () => {
    expect(normalizeFolderPath("Clippings/Research")).toBe("Clippings/Research");
    expect(normalizeFolderPath("/Clippings//Research/")).toBe("Clippings/Research");
    expect(normalizeFolderPath("Clippings\\Sub")).toBe("Clippings/Sub");
    expect(normalizeFolderPath("../../etc/passwd")).toBe("etc/passwd");
    expect(normalizeFolderPath("..")).toBe("");
    expect(normalizeFolderPath("")).toBe("");
    expect(normalizeFolderPath("  /  ")).toBe("");
  });

  it("sanitizes illegal characters in segments", () => {
    expect(normalizeFolderPath("My:Folder/Sub*Dir")).toBe("My Folder/Sub Dir");
  });
});
