import { describe, expect, it } from "vitest";
import { countWords, extractDocument, readingTimeMinutes } from "../src/extract";
import { sampleArticleHtml, sampleJsonLdOnlyHtml, testParser } from "./helpers";

const NOW = new Date("2026-12-21T02:00:00.000Z");
const URL = "https://example.com/guides/second-brain";

describe("extractDocument — full metadata and content", () => {
  const doc = extractDocument(sampleArticleHtml(), URL, { parser: testParser, now: NOW });

  it("extracts title, site name, source, clippedAt, domain and slug", () => {
    expect(doc.metadata.title).toBe("How to Build a Second Brain");
    expect(doc.metadata.siteName).toBe("Example Journal");
    expect(doc.metadata.source).toBe(URL);
    expect(doc.metadata.clippedAt).toBe(NOW.toISOString());
    expect(doc.metadata.domain).toBe("example.com");
    expect(doc.metadata.slug).toBe("how-to-build-a-second-brain");
    expect(doc.metadata.language).toBe("en");
  });

  it("extracts author, published date, description and resolved image", () => {
    expect(doc.metadata.author).toBe("Jane Doe");
    expect(doc.metadata.published).toBe("2026-12-18");
    expect(doc.metadata.description).toBe("A practical guide to capturing what you read.");
    expect(doc.metadata.image).toBe("https://example.com/images/cover.png");
    expect(doc.metadata.canonicalUrl).toBe("https://example.com/guides/second-brain");
  });

  it("extracts and deduplicates tags from article:tag and keywords", () => {
    expect(doc.metadata.tags).toEqual([
      "Productivity",
      "Note-taking",
      "Research",
      "Knowledge Management"
    ]);
  });

  it("computes word count and reading time", () => {
    expect(doc.metadata.wordCount).toBeGreaterThan(50);
    expect(doc.metadata.readingTime).toBeGreaterThanOrEqual(1);
  });

  it("converts main article body and excludes boilerplate", () => {
    const body = doc.markdownBody;
    expect(body).toContain("# How to Build a Second Brain");
    expect(body).toContain("**what you read**");
    expect(body).toContain("[the capture guide](https://example.com/guides/capture)");
    expect(body).toContain("[an external reference](https://external.org/ref)");
    expect(body).toContain("```js\nconst x = 1;\nconsole.log(x);\n```");
    expect(body).toContain("> Keep notes atomic.");
    expect(body).toContain("| Tool | Purpose |");
    expect(body).toContain("![Workflow diagram](https://example.com/images/diagram.png)");
    expect(body).not.toContain("Sidebar noise");
    expect(body).not.toContain("Footer noise");
    expect(body).not.toContain("Home");
    expect(body).not.toContain("javascript:");
  });

  it("extracts outline headings in order with levels", () => {
    expect(doc.outline).toEqual([
      { level: 1, text: "How to Build a Second Brain" },
      { level: 2, text: "Capture" },
      { level: 3, text: "Code" }
    ]);
  });

  it("extracts unique http(s) links with external flags and excludes bad links", () => {
    const hrefs = doc.links.map((link) => link.href);
    expect(hrefs).toEqual([
      "https://example.com/guides/capture",
      "https://external.org/ref"
    ]);
    expect(doc.links[0].external).toBe(false);
    expect(doc.links[1].external).toBe(true);
    expect(doc.links[1].text).toBe("an external reference");
    expect(hrefs).not.toContain("/noise");
    expect(doc.links.every((link) => /^https?:\/\//.test(link.href))).toBe(true);
  });

  it("has no warnings for a normal article", () => {
    expect(doc.warnings).toEqual([]);
  });
});

describe("extractDocument — fallbacks and edge cases", () => {
  it("uses JSON-LD @graph metadata and Korean text when OGP is absent", () => {
    const doc = extractDocument(sampleJsonLdOnlyHtml(), "https://blog.example.kr/post/1", {
      parser: testParser,
      now: NOW
    });
    expect(doc.metadata.title).toBe("JSON-LD 제목");
    expect(doc.metadata.author).toBe("홍길동");
    expect(doc.metadata.published).toBe("2026-11-02");
    expect(doc.metadata.description).toBe("설명 텍스트");
    expect(doc.metadata.siteName).toBe("테스트 출판");
    expect(doc.metadata.tags).toEqual(["노트", "리서치"]);
    expect(doc.metadata.language).toBe("ko");
    expect(doc.metadata.domain).toBe("blog.example.kr");
    expect(doc.metadata.wordCount).toBeGreaterThan(100);
  });

  it("cleans a pipe-separated document title when OGP title is missing", () => {
    const html = `<html><head><title>Clean Title | Site Name</title></head><body><article><p>${"Body text here. ".repeat(30)}</p></article></body></html>`;
    const doc = extractDocument(html, "https://www.site.com/a", { parser: testParser, now: NOW });
    expect(doc.metadata.title).toBe("Clean Title");
    expect(doc.metadata.siteName).toBe("site.com");
  });

  it("falls back to the first h1 and then hostname for the title", () => {
    const h1Html = `<html><body><article><h1>Only Heading</h1><p>${"Body text here. ".repeat(30)}</p></article></body></html>`;
    expect(extractDocument(h1Html, "https://example.org/a", { parser: testParser, now: NOW }).metadata.title).toBe("Only Heading");
    const noTitleHtml = `<html><body><article><p>${"Body text here. ".repeat(30)}</p></article></body></html>`;
    expect(extractDocument(noTitleHtml, "https://www.example.org/a", { parser: testParser, now: NOW }).metadata.title).toBe("example.org");
  });

  it("strips a leading 'By ' from author and handles published time elements", () => {
    const html = `<html><head><meta name="author" content="By Alex Kim"></head><body><article><time datetime="2025-05-06T12:00:00Z">May 6</time><p>${"Paragraph text. ".repeat(30)}</p></article></body></html>`;
    const doc = extractDocument(html, "https://example.com/a", { parser: testParser, now: NOW });
    expect(doc.metadata.author).toBe("Alex Kim");
    expect(doc.metadata.published).toBe("2025-05-06");
  });

  it("warns and returns empty body when HTML has no readable content", () => {
    const doc = extractDocument("<html><body><script>only script</script></body></html>", "https://example.com/empty", {
      parser: testParser,
      now: NOW
    });
    expect(doc.markdownBody).toBe("");
    expect(doc.warnings.length).toBe(1);
    expect(doc.metadata.title).toBe("example.com");
  });

  it("ignores malformed JSON-LD without throwing", () => {
    const html = `<html><head><script type="application/ld+json">{not json</script><title>OK</title></head><body><article><p>${"Text. ".repeat(40)}</p></article></body></html>`;
    const doc = extractDocument(html, "https://example.com/malformed", { parser: testParser, now: NOW });
    expect(doc.metadata.title).toBe("OK");
  });
});

describe("countWords and readingTimeMinutes", () => {
  it("counts Latin words and CJK characters", () => {
    expect(countWords("one two three")).toBe(3);
    expect(countWords("안녕하세요")).toBe(5);
    expect(countWords("Hello 안녕")).toBe(3); // "Hello" + 2 CJK characters
    expect(countWords("")).toBe(0);
  });

  it("returns at least 1 minute and rounds to 0.1", () => {
    expect(readingTimeMinutes(0)).toBe(1);
    expect(readingTimeMinutes(220)).toBe(1);
    expect(readingTimeMinutes(330)).toBe(1.5);
    expect(readingTimeMinutes(440)).toBe(2);
  });
});
