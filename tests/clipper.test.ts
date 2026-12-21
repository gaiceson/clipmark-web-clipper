import { parse as parseYaml } from "yaml";
import { describe, expect, it, vi } from "vitest";
import {
  buildClipResult,
  buildLinksSection,
  buildOutlineSection,
  clipBatch,
  clipUrl,
  type ClipDeps
} from "../src/clipper";
import { extractDocument } from "../src/extract";
import type { ClipMarkSettings } from "../src/settings";
import { sampleArticleHtml, testParser } from "./helpers";
import { makeSettings } from "./helpers";

const NOW = new Date(2026, 11, 21, 9, 5, 0);
const URL = "https://example.com/guides/second-brain";

function sampleExtracted() {
  return extractDocument(sampleArticleHtml(), URL, { parser: testParser, now: NOW });
}

function makeDeps(overrides: Partial<ClipDeps> & { settings?: ClipMarkSettings } = {}): ClipDeps {
  const settings = overrides.settings ?? makeSettings();
  return {
    fetchPage: vi.fn(async () => ({ status: 200, text: sampleArticleHtml(), contentType: "text/html; charset=utf-8" })),
    rapidExtract: vi.fn(async (url: string, _key: string) => extractDocument(sampleArticleHtml(), url, { parser: testParser, now: NOW })),
    now: () => NOW,
    isPro: false,
    settings,
    parser: testParser,
    ...overrides
  };
}

function frontmatterOf(note: string): Record<string, unknown> {
  const match = note.match(/^---\n([\s\S]*?)\n---/);
  expect(match).not.toBeNull();
  return parseYaml(match![1]) as Record<string, unknown>;
}

describe("section builders", () => {
  it("builds an indented outline section normalised to the shallowest heading", () => {
    const section = buildOutlineSection([
      { level: 2, text: "Main" },
      { level: 3, text: "Child" },
      { level: 2, text: "Next" }
    ]);
    expect(section).toBe("## Outline\n\n- Main\n  - Child\n- Next");
    expect(buildOutlineSection([])).toBe("");
  });

  it("builds a deduplicated links section with escaped labels", () => {
    const section = buildLinksSection([
      { text: "Guide [1]", href: "https://example.com/a", external: false },
      { text: "Dup", href: "https://example.com/a#x", external: false },
      { text: "", href: "https://example.com/b(c)", external: true }
    ]);
    expect(section).toContain("- [Guide \\[1\\]](https://example.com/a)");
    expect(section).not.toContain("Dup");
    expect(section).toContain("- [https://example.com/b(c)](<https://example.com/b(c)>)");
    expect(buildLinksSection([])).toBe("");
  });
});

describe("clipUrl — Free", () => {
  it("writes basic frontmatter only, to Clippings with the default filename pattern", async () => {
    const deps = makeDeps();
    const outcome = await clipUrl(URL, deps);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const { result } = outcome;
    expect(result.folder).toBe("Clippings");
    expect(result.fileName).toBe("2026-12-21-how-to-build-a-second-brain");
    const fm = frontmatterOf(result.noteMarkdown);
    expect(Object.keys(fm)).toEqual(["title", "source", "clipped_at"]);
    expect(fm.title).toBe("How to Build a Second Brain");
    expect(fm.source).toBe(URL);
    expect(fm.clipped_at).toBe(NOW.toISOString());
    expect(result.noteMarkdown).toContain("# How to Build a Second Brain");
    expect(result.noteMarkdown).not.toContain("## Outline");
    expect(result.noteMarkdown).not.toContain("## Links");
    expect(result.noteMarkdown).not.toContain("author:");
    expect(result.outlineMarkdown).toBe("");
    expect(result.linksMarkdown).toBe("");
  });

  it("ignores Pro settings and never calls the RapidAPI bridge", async () => {
    const settings = makeSettings({
      folder: "Custom/Folder",
      filenamePattern: "{{title}}",
      frontmatterTemplate: 'title: "{{title}}"\nauthor: "{{author}}"',
      includeOutline: true,
      includeLinks: true,
      useRapidApi: true,
      rapidApiKey: "rapid-key"
    });
    const deps = makeDeps({ settings, isPro: false });
    const outcome = await clipUrl(URL, deps);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(deps.rapidExtract).not.toHaveBeenCalled();
    expect(outcome.result.folder).toBe("Clippings");
    expect(outcome.result.fileName).toBe("2026-12-21-how-to-build-a-second-brain");
    expect(Object.keys(frontmatterOf(outcome.result.noteMarkdown))).toEqual(["title", "source", "clipped_at"]);
    expect(outcome.result.noteMarkdown).not.toContain("## Outline");
    expect(outcome.result.noteMarkdown).not.toContain("## Links");
  });

  it("supports unlimited sequential single-URL clips", async () => {
    const deps = makeDeps();
    for (let i = 0; i < 3; i++) {
      const outcome = await clipUrl(URL, deps);
      expect(outcome.ok).toBe(true);
    }
    expect(deps.fetchPage).toHaveBeenCalledTimes(3);
  });
});

describe("clipUrl — Pro", () => {
  it("applies a custom frontmatter template, folder, filename pattern, outline and links", async () => {
    const settings = makeSettings({
      folder: "Research/Web",
      filenamePattern: "{{date}}-{{domain}}-{{slug}}",
      frontmatterTemplate: [
        'title: "{{title}}"',
        'source: "{{source}}"',
        'author: "{{author}}"',
        'published: "{{published}}"',
        'description: "{{description}}"',
        'reading_time: "{{reading_time}}"',
        "tags: {{tags}}",
        'custom: "{{slug}}"'
      ].join("\n"),
      includeOutline: true,
      includeLinks: true
    });
    const outcome = await clipUrl(URL, makeDeps({ settings, isPro: true }));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const { result } = outcome;
    expect(result.folder).toBe("Research/Web");
    expect(result.fileName).toBe("2026-12-21-example.com-how-to-build-a-second-brain");
    const fm = frontmatterOf(result.noteMarkdown);
    expect(fm).toMatchObject({
      title: "How to Build a Second Brain",
      source: URL,
      author: "Jane Doe",
      published: "2026-12-18",
      description: "A practical guide to capturing what you read.",
      reading_time: expect.stringMatching(/min$/),
      custom: "how-to-build-a-second-brain"
    });
    expect(fm.tags).toEqual(["Productivity", "Note-taking", "Research", "Knowledge Management"]);
    expect(result.noteMarkdown).toContain("## Outline\n\n- How to Build a Second Brain\n  - Capture\n    - Code");
    expect(result.noteMarkdown).toContain("## Links\n\n- [the capture guide](https://example.com/guides/capture)");
    expect(result.noteMarkdown).toContain("- [an external reference](https://external.org/ref)");
    expect(result.noteMarkdown).not.toContain("Sidebar noise");
  });

  it("omits outline and links when the Pro toggles are off", async () => {
    const settings = makeSettings({ includeOutline: false, includeLinks: false });
    const outcome = await clipUrl(URL, makeDeps({ settings, isPro: true }));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.result.noteMarkdown).not.toContain("## Outline");
    expect(outcome.result.noteMarkdown).not.toContain("## Links");
    expect(frontmatterOf(outcome.result.noteMarkdown).author).toBe("Jane Doe");
  });

  it("uses the Web Extract API bridge when enabled with a key", async () => {
    const settings = makeSettings({ useRapidApi: true, rapidApiKey: "rapid-key" });
    const deps = makeDeps({ settings, isPro: true });
    const outcome = await clipUrl(URL, deps);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(deps.rapidExtract).toHaveBeenCalledWith(URL, "rapid-key");
    expect(deps.fetchPage).not.toHaveBeenCalled();
    expect(outcome.result.source).toBe("rapidapi");
  });

  it("falls back to direct fetch with a warning when the Web Extract API bridge fails", async () => {
    const settings = makeSettings({ useRapidApi: true, rapidApiKey: "rapid-key" });
    const deps = makeDeps({
      settings,
      isPro: true,
      rapidExtract: vi.fn(async () => {
        throw new Error("HTTP 500: worker down");
      })
    });
    const outcome = await clipUrl(URL, deps);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(deps.fetchPage).toHaveBeenCalledTimes(1);
    expect(outcome.result.source).toBe("direct");
    expect(outcome.result.warnings.join(" ")).toContain("Web Extract API failed");
  });
});

describe("clipUrl — errors", () => {
  it("rejects invalid URLs before fetching", async () => {
    const deps = makeDeps();
    const outcome = await clipUrl("javascript:alert(1)", deps);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.code).toBe("invalid_url");
    expect(deps.fetchPage).not.toHaveBeenCalled();
  });

  it("reports HTTP errors", async () => {
    const deps = makeDeps({ fetchPage: vi.fn(async () => ({ status: 404, text: "Not found", contentType: "text/html" })) });
    const outcome = await clipUrl(URL, deps);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.code).toBe("http_404");
    expect(outcome.error).toContain("HTTP 404");
  });

  it("rejects non-HTML content types and empty pages", async () => {
    const pdf = await clipUrl(URL, makeDeps({ fetchPage: vi.fn(async () => ({ status: 200, text: "%PDF", contentType: "application/pdf" })) }));
    expect(pdf.ok).toBe(false);
    if (!pdf.ok) expect(pdf.code).toBe("unsupported_content");

    const empty = await clipUrl(URL, makeDeps({ fetchPage: vi.fn(async () => ({ status: 200, text: "   ", contentType: "text/html" })) }));
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.code).toBe("empty_page");
  });

  it("reports network failures from the fetcher", async () => {
    const deps = makeDeps({
      fetchPage: vi.fn(async () => {
        throw new Error("DNS failure");
      })
    });
    const outcome = await clipUrl(URL, deps);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.code).toBe("network_error");
    expect(outcome.error).toContain("DNS failure");
  });
});

describe("clipBatch", () => {
  it("blocks batch clipping on Free when more than one URL is supplied", async () => {
    const deps = makeDeps({ isPro: false });
    const result = await clipBatch("https://example.com/a\nhttps://example.com/b", deps);
    expect(result.succeeded).toEqual([]);
    expect(result.failed.length).toBe(1);
    expect(result.failed[0].code).toBe("pro_required");
    expect(deps.fetchPage).not.toHaveBeenCalled();
  });

  it("still allows a single URL on Free", async () => {
    const result = await clipBatch("https://example.com/a", makeDeps({ isPro: false }));
    expect(result.succeeded.length).toBe(1);
    expect(result.failed).toEqual([]);
  });

  it("clips multiple URLs on Pro, deduplicates and reports progress", async () => {
    const progress: Array<[number, number, string]> = [];
    const deps = makeDeps({ isPro: true });
    const result = await clipBatch(
      "https://example.com/a\nhttps://example.com/a#frag\nhttps://example.com/b",
      deps,
      (current, total, url) => progress.push([current, total, url])
    );
    expect(result.succeeded.length).toBe(2);
    expect(result.failed).toEqual([]);
    expect(progress).toEqual([
      [1, 2, "https://example.com/a"],
      [2, 2, "https://example.com/b"]
    ]);
    expect(deps.fetchPage).toHaveBeenCalledTimes(2);
  });

  it("continues after individual failures and returns partial successes", async () => {
    const fetchPage = vi.fn(async (url: string) => {
      if (url.includes("/bad")) return { status: 500, text: "error", contentType: "text/html" };
      return { status: 200, text: sampleArticleHtml(), contentType: "text/html" };
    });
    const result = await clipBatch("https://example.com/good\nhttps://example.com/bad", makeDeps({ fetchPage, isPro: true }));
    expect(result.succeeded.length).toBe(1);
    expect(result.failed.length).toBe(1);
    expect(result.failed[0].code).toBe("http_500");
  });

  it("returns no_urls for empty input and enforces the Pro batch limit", async () => {
    const none = await clipBatch("not a url", makeDeps({ isPro: true }));
    expect(none.failed[0].code).toBe("no_urls");

    const many = Array.from({ length: 51 }, (_, i) => `https://example.com/${i}`).join("\n");
    const tooMany = await clipBatch(many, makeDeps({ isPro: true }));
    expect(tooMany.failed[0].code).toBe("too_many_urls");
    expect(tooMany.succeeded).toEqual([]);
  });

  it("accepts an array of URLs with markdown link punctuation", async () => {
    const result = await clipBatch(["[a](https://example.com/a).", "https://example.com/b"], makeDeps({ isPro: true }));
    expect(result.succeeded.length).toBe(2);
  });
});

describe("buildClipResult", () => {
  it("joins frontmatter, body and sections with blank lines and ends with newline", () => {
    const extracted = sampleExtracted();
    const result = buildClipResult(
      URL,
      extracted,
      {
        folder: "Clippings",
        filenamePattern: "{{date}}-{{slug}}",
        frontmatterTemplate: null,
        includeOutline: true,
        includeLinks: true,
        useRapidApi: false,
        allowBatch: false,
        maxBatchUrls: 1,
        openAfterClip: true
      },
      NOW
    );
    expect(result.noteMarkdown.endsWith("\n")).toBe(true);
    expect(result.noteMarkdown).toContain("---\n\n# How to Build a Second Brain");
    expect(result.noteMarkdown.indexOf("## Links")).toBeGreaterThan(result.noteMarkdown.indexOf("## Outline"));
    expect(result.metadata.clippedAt).toBe(NOW.toISOString());
  });
});
