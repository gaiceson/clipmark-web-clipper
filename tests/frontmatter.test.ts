import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { DEFAULT_PRO_FRONTMATTER_TEMPLATE } from "../src/config";
import {
  buildBasicFrontmatter,
  buildPlaceholderMap,
  escapeYamlDoubleQuoted,
  renderFrontmatterTemplate,
  yamlTagSequence
} from "../src/frontmatter";
import type { ClippedMetadata } from "../src/types";

const DATE = new Date(2026, 11, 21, 9, 5, 0);

const META: ClippedMetadata = {
  title: 'A "quoted" title: with colon',
  source: "https://example.com/article?a=1&b=2",
  clippedAt: "2026-12-21T00:05:00.000Z",
  siteName: "Example Site",
  author: "Jane Doe",
  published: "2026-12-18",
  description: "Line one.\nLine two with \\ backslash.",
  image: "https://example.com/cover.png",
  readingTime: 3.5,
  wordCount: 770,
  language: "en",
  canonicalUrl: "https://example.com/article",
  domain: "example.com",
  slug: "a-quoted-title-with-colon",
  tags: ["AI", "Research", "#AI", "Note Taking"]
};

function parseFrontmatter(block: string): Record<string, unknown> {
  const match = block.match(/^---\n([\s\S]*?)\n---$/);
  expect(match).not.toBeNull();
  return parseYaml(match![1]) as Record<string, unknown>;
}

describe("escapeYamlDoubleQuoted", () => {
  it("escapes backslashes, quotes and flattens whitespace/control chars", () => {
    expect(escapeYamlDoubleQuoted('He said "hi" \\ bye')).toBe('He said \\"hi\\" \\\\ bye');
    expect(escapeYamlDoubleQuoted("a\n\nb\tc")).toBe("a b c");
    expect(escapeYamlDoubleQuoted(null)).toBe("");
    expect(escapeYamlDoubleQuoted(undefined)).toBe("");
  });
});

describe("yamlTagSequence", () => {
  it("builds a deduplicated YAML flow sequence with escaped tags", () => {
    expect(yamlTagSequence(["AI", "Research", "#AI", 'Quote "x"'])).toBe('["AI", "Research", "Quote \\"x\\""]');
    expect(yamlTagSequence([])).toBe("[]");
    expect(yamlTagSequence(["", "  ", "#"])).toBe("[]");
  });
});

describe("buildBasicFrontmatter (Free)", () => {
  it("contains exactly title, source and clipped_at", () => {
    const block = buildBasicFrontmatter(META);
    const lines = block.split("\n");
    expect(lines[0]).toBe("---");
    expect(lines.length).toBe(5);
    expect(lines[4]).toBe("---");
    expect(lines[1].startsWith("title: ")).toBe(true);
    expect(lines[2].startsWith("source: ")).toBe(true);
    expect(lines[3].startsWith("clipped_at: ")).toBe(true);
    expect(block).not.toContain("author:");
    expect(block).not.toContain("reading_time:");
    const parsed = parseFrontmatter(block);
    expect(parsed).toEqual({
      title: META.title,
      source: META.source,
      clipped_at: META.clippedAt
    });
  });
});

describe("buildPlaceholderMap", () => {
  it("formats date, time, reading time, tags and empty values", () => {
    const map = buildPlaceholderMap({ meta: META, date: DATE });
    expect(map.date).toBe("2026-12-21");
    expect(map.time).toBe("09-05");
    expect(map.reading_time).toBe("3.5 min");
    expect(map.word_count).toBe("770");
    expect(map.tags).toBe('["AI", "Research", "Note Taking"]');
    expect(map.tag_list).toBe("AI, Research, #AI, Note Taking");
    expect(map.slug).toBe(META.slug);
    expect(map.title).toBe('A \\"quoted\\" title: with colon');
  });

  it("whitespace in reading time for integer minutes", () => {
    const map = buildPlaceholderMap({ meta: { ...META, readingTime: 2 }, date: DATE });
    expect(map.reading_time).toBe("2 min");
  });

  it("truncates very long descriptions to 500 chars", () => {
    const long = "x".repeat(900);
    const map = buildPlaceholderMap({ meta: { ...META, description: long }, date: DATE });
    expect(Array.from(map.description).length).toBe(500);
  });
});

describe("renderFrontmatterTemplate (Pro)", () => {
  it("renders the default Pro template into valid YAML", () => {
    const block = renderFrontmatterTemplate(DEFAULT_PRO_FRONTMATTER_TEMPLATE, { meta: META, date: DATE });
    const parsed = parseFrontmatter(block);
    expect(parsed.title).toBe(META.title);
    expect(parsed.source).toBe(META.source);
    expect(parsed.clipped_at).toBe(META.clippedAt);
    expect(parsed.author).toBe("Jane Doe");
    expect(parsed.published).toBe("2026-12-18");
    expect(parsed.description).toBe("Line one. Line two with \\ backslash.");
    expect(parsed.site).toBe("Example Site");
    expect(parsed.reading_time).toBe("3.5 min");
    expect(parsed.image).toBe("https://example.com/cover.png");
    expect(parsed.tags).toEqual(["AI", "Research", "Note Taking"]);
  });

  it("supports a custom template with all documented placeholders", () => {
    const template = [
      "---",
      'title: "{{title}}"',
      'url: "{{url}}"',
      "date: {{date}}",
      'time: "{{time}}"',
      'slug: "{{slug}}"',
      'author: "{{author}}"',
      'site: "{{site_name}}"',
      'reading: "{{reading_time}}"',
      "words: {{word_count}}",
      'lang: "{{language}}"',
      'canonical: "{{canonical}}"',
      'domain: "{{domain}}"',
      'list: "{{tag_list}}"',
      "tags: {{tags}}",
      "---"
    ].join("\n");
    const block = renderFrontmatterTemplate(template, { meta: META, date: DATE });
    expect(block.startsWith("---\n")).toBe(true);
    expect(block.endsWith("\n---")).toBe(true);
    // Outer --- lines in the template are stripped, not duplicated.
    expect(block.match(/^---$/gm)?.length).toBe(2);
    const parsed = parseFrontmatter(block);
    expect(parsed.url).toBe(META.source);
    expect(parsed.date).toBe("2026-12-21");
    expect(parsed.time).toBe("09-05");
    expect(parsed.slug).toBe(META.slug);
    expect(parsed.words).toBe(770);
    expect(parsed.lang).toBe("en");
    expect(parsed.domain).toBe("example.com");
    expect(parsed.list).toBe("AI, Research, #AI, Note Taking");
    expect(parsed.tags).toEqual(["AI", "Research", "Note Taking"]);
  });

  it("replaces unknown placeholders with an empty string", () => {
    const block = renderFrontmatterTemplate('title: "{{unknown_field}}"', { meta: META, date: DATE });
    expect(parseFrontmatter(block)).toEqual({ title: "" });
  });

  it("uses the default Pro template when the template is blank", () => {
    const block = renderFrontmatterTemplate("   \n  ", { meta: META, date: DATE });
    expect(block).toContain('title: "A \\"quoted\\" title: with colon"');
    expect(block).toContain('author: "Jane Doe"');
    expect(block).toContain("reading_time:");
  });

  it("falls back to basic frontmatter when the template renders empty", () => {
    const block = renderFrontmatterTemplate("{{nope}}", { meta: META, date: DATE });
    expect(block).toContain("title:");
    expect(block).toContain("source:");
    expect(block).toContain("clipped_at:");
    expect(block).not.toContain("author:");
  });
});
