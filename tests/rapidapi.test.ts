import { describe, expect, it, vi } from "vitest";
import { RAPIDAPI_EXTRACT_URL, RAPIDAPI_HOST } from "../src/config";
import {
  extractWithRapidApi,
  parseLinksFromMarkdown,
  parseOutlineFromMarkdown,
  type RapidApiFetcher
} from "../src/rapidapi";

const NOW = new Date("2026-12-21T02:00:00.000Z");
const URL = "https://example.com/article";

const RAPID_RESPONSE = {
  ok: true,
  url: URL,
  final_url: URL,
  status: 200,
  title: "Rapid Extracted Title",
  description: "Rapid description",
  author: "Kim Writer",
  published_at: "2026-10-05T10:00:00Z",
  language: "en",
  site_name: "Example",
  word_count: 1250,
  reading_time_minutes: 5.7,
  markdown:
    "# Rapid Extracted Title\n\nIntro paragraph with [a link](https://external.org/a) and [internal](https://example.com/b).\n\n## Section One\n\nText.\n\n```md\n# Not an outline heading\n```\n\n### Deep Section\n\nMore text.\n",
  text: "Rapid Extracted Title Intro paragraph...",
  metadata: {
    canonical: "https://canonical.example.com/article",
    image: "/cover.png",
    site_name: "Example",
    og: { title: "OG Title", image: "https://cdn.example.com/og.png", "article:tag": "TagOne" },
    twitter: {},
    json_ld: [{ "@type": "Article", keywords: ["Alpha", "Beta"] }]
  },
  links: [
    { href: "https://external.org/a", text: "a link", is_external: true, type: "link" },
    { href: "https://example.com/b", text: "internal", is_external: false, type: "link" },
    { href: "https://cdn.example.com/img.png", text: "image", is_external: true, type: "image" },
    { href: "javascript:alert(1)", text: "bad", is_external: true, type: "link" }
  ]
};

describe("parseOutlineFromMarkdown", () => {
  it("extracts headings outside fenced code blocks and strips inline markdown", () => {
    const markdown = [
      "# Title",
      "```",
      "# Inside fence",
      "```",
      "## **Bold** Heading",
      "### [Linked](https://example.com) heading",
      "####### Too deep",
      "plain text"
    ].join("\n");
    expect(parseOutlineFromMarkdown(markdown)).toEqual([
      { level: 1, text: "Title" },
      { level: 2, text: "Bold Heading" },
      { level: 3, text: "Linked heading" }
    ]);
  });
});

describe("parseLinksFromMarkdown", () => {
  it("extracts unique http(s) links with external flags", () => {
    const links = parseLinksFromMarkdown(
      "[one](https://example.com/a) [dup](https://example.com/a#x) [ext](https://other.org/b) [bad](javascript:alert(1)) [mail](mailto:a@b.com)",
      "https://example.com/post"
    );
    expect(links).toEqual([
      { text: "one", href: "https://example.com/a", external: false },
      { text: "ext", href: "https://other.org/b", external: true }
    ]);
  });
});

describe("extractWithRapidApi", () => {
  it("sends the expected RapidAPI request and maps the response", async () => {
    const fetcher = vi.fn<RapidApiFetcher>().mockResolvedValue({ status: 200, json: RAPID_RESPONSE });
    const doc = await extractWithRapidApi(URL, "  my-rapid-key  ", fetcher, NOW);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const request = fetcher.mock.calls[0][0];
    expect(request.url).toBe(RAPIDAPI_EXTRACT_URL);
    expect(request.method).toBe("POST");
    expect(request.headers["x-rapidapi-key"]).toBe("my-rapid-key");
    expect(request.headers["x-rapidapi-host"]).toBe(RAPIDAPI_HOST);
    expect(request.headers["content-type"]).toBe("application/json");
    const body = JSON.parse(request.body);
    expect(body.url).toBe(URL);
    expect(body.include_links).toBe(true);
    expect(body.max_chars).toBe(200000);

    expect(doc.metadata.title).toBe("Rapid Extracted Title");
    expect(doc.metadata.author).toBe("Kim Writer");
    expect(doc.metadata.published).toBe("2026-10-05");
    expect(doc.metadata.description).toBe("Rapid description");
    expect(doc.metadata.siteName).toBe("Example");
    expect(doc.metadata.language).toBe("en");
    expect(doc.metadata.wordCount).toBe(1250);
    expect(doc.metadata.readingTime).toBe(5.7);
    expect(doc.metadata.canonicalUrl).toBe("https://canonical.example.com/article");
    expect(doc.metadata.image).toBe("https://example.com/cover.png");
    expect(doc.metadata.domain).toBe("example.com");
    expect(doc.metadata.slug).toBe("rapid-extracted-title");
    expect(doc.metadata.tags).toEqual(["Alpha", "Beta", "TagOne"]);
    expect(doc.markdownBody).toContain("Rapid Extracted Title");
    expect(doc.outline.map((o) => o.text)).toEqual(["Rapid Extracted Title", "Section One", "Deep Section"]);
    expect(doc.links).toEqual([
      { text: "a link", href: "https://external.org/a", external: true },
      { text: "internal", href: "https://example.com/b", external: false }
    ]);
    expect(doc.warnings).toEqual([]);
  });

  it("falls back to parsing Markdown links when the response has no links array", async () => {
    const response = { ...RAPID_RESPONSE, links: undefined };
    const fetcher = vi.fn<RapidApiFetcher>().mockResolvedValue({ status: 200, json: response });
    const doc = await extractWithRapidApi(URL, "key", fetcher, NOW);
    expect(doc.links.map((l) => l.href)).toEqual(["https://external.org/a", "https://example.com/b"]);
  });

  it("uses text when markdown is missing and warns when both are empty", async () => {
    const textOnly = vi.fn<RapidApiFetcher>().mockResolvedValue({
      status: 200,
      json: { ...RAPID_RESPONSE, markdown: "", text: "Plain text body." }
    });
    const doc = await extractWithRapidApi(URL, "key", textOnly, NOW);
    expect(doc.markdownBody).toBe("Plain text body.\n");
    expect(doc.warnings).toEqual([]);

    const empty = vi.fn<RapidApiFetcher>().mockResolvedValue({
      status: 200,
      json: { ...RAPID_RESPONSE, markdown: "", text: "" }
    });
    const emptyDoc = await extractWithRapidApi(URL, "key", empty, NOW);
    expect(emptyDoc.warnings.length).toBe(1);
  });

  it("rejects a missing API key without calling the network", async () => {
    const fetcher = vi.fn<RapidApiFetcher>();
    await expect(extractWithRapidApi(URL, "   ", fetcher, NOW)).rejects.toThrow("key is missing");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("surfaces HTTP and API error messages", async () => {
    const httpError = vi.fn<RapidApiFetcher>().mockResolvedValue({
      status: 429,
      json: { ok: false, error: { code: "RATE_LIMIT", message: "Too many requests" } }
    });
    await expect(extractWithRapidApi(URL, "key", httpError, NOW)).rejects.toThrow("HTTP 429: Too many requests");

    const apiError = vi.fn<RapidApiFetcher>().mockResolvedValue({
      status: 200,
      json: { ok: false, error: { message: "URL_BLOCKED" } }
    });
    await expect(extractWithRapidApi(URL, "key", apiError, NOW)).rejects.toThrow("URL_BLOCKED");

    const networkError = vi.fn<RapidApiFetcher>().mockRejectedValue(new Error("socket hang up"));
    await expect(extractWithRapidApi(URL, "key", networkError, NOW)).rejects.toThrow("Could not reach Web Extract API");

    const badJson = vi.fn<RapidApiFetcher>().mockResolvedValue({ status: 200, text: "not json" });
    await expect(extractWithRapidApi(URL, "key", badJson, NOW)).rejects.toThrow("unexpected response");
  });
});
