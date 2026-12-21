import { describe, expect, it } from "vitest";
import { domainOf, isExternalUrl, normalizeUrl, parseUrlList, resolveSafeUrl } from "../src/url";

describe("normalizeUrl", () => {
  it("accepts http and https URLs unchanged", () => {
    expect(normalizeUrl("https://example.com/article")).toBe("https://example.com/article");
    expect(normalizeUrl("http://example.com/article?q=1#top")).toBe("http://example.com/article?q=1#top");
  });

  it("prepends https:// to bare domains", () => {
    expect(normalizeUrl("example.com/path")).toBe("https://example.com/path");
    expect(normalizeUrl("www.example.com")).toBe("https://www.example.com/");
    expect(normalizeUrl("sub.example.co.kr/a?b=1")).toBe("https://sub.example.co.kr/a?b=1");
  });

  it("strips angle brackets, quotes and surrounding whitespace", () => {
    expect(normalizeUrl("  <https://example.com/a>  ")).toBe("https://example.com/a");
    expect(normalizeUrl('"https://example.com/b"')).toBe("https://example.com/b");
  });

  it("rejects non-http schemes and malformed inputs", () => {
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("data:text/html,hi")).toBeNull();
    expect(normalizeUrl("file:///etc/passwd")).toBeNull();
    expect(normalizeUrl("ftp://example.com/file")).toBeNull();
    expect(normalizeUrl("mailto:someone@example.com")).toBeNull();
    expect(normalizeUrl("not a url")).toBeNull();
    expect(normalizeUrl("justaword")).toBeNull();
    expect(normalizeUrl("")).toBeNull();
    expect(normalizeUrl("https://example.com/has space")).toBeNull();
  });

  it("rejects credentials embedded in the URL", () => {
    expect(normalizeUrl("https://user:pass@example.com/")).toBeNull();
    expect(normalizeUrl("https://user@example.com/")).toBeNull();
  });

  it("allows explicit localhost URLs with a scheme", () => {
    expect(normalizeUrl("http://localhost:3000/post")).toBe("http://localhost:3000/post");
  });
});

describe("parseUrlList", () => {
  it("parses one URL per line and bullet lists", () => {
    const urls = parseUrlList("- https://example.com/1\n- https://example.com/2\n\nhttps://example.com/3");
    expect(urls).toEqual(["https://example.com/1", "https://example.com/2", "https://example.com/3"]);
  });

  it("parses Markdown links and strips trailing punctuation", () => {
    const urls = parseUrlList(
      "See [one](https://example.com/one), and https://example.com/two. Plus (https://example.com/three)."
    );
    expect(urls).toEqual(["https://example.com/one", "https://example.com/two", "https://example.com/three"]);
  });

  it("parses comma/semicolon separated and bare domains", () => {
    const urls = parseUrlList("example.com/a, example.com/b; https://example.com/c");
    expect(urls).toEqual(["https://example.com/a", "https://example.com/b", "https://example.com/c"]);
  });

  it("deduplicates URLs ignoring fragments and preserves order", () => {
    const urls = parseUrlList(
      "https://example.com/a#one\nexample.com/a#two\nhttps://example.com/b\nhttps://example.com/a"
    );
    expect(urls).toEqual(["https://example.com/a", "https://example.com/b"]);
  });

  it("ignores non-URL words and empty input", () => {
    expect(parseUrlList("hello world\nnot a link\n2.5")).toEqual([]);
    expect(parseUrlList("")).toEqual([]);
  });
});

describe("domain and relative URL helpers", () => {
  it("returns hostname without www", () => {
    expect(domainOf("https://www.example.com/a")).toBe("example.com");
    expect(domainOf("https://sub.example.com/a")).toBe("sub.example.com");
    expect(domainOf("not a url")).toBe("");
  });

  it("classifies internal, subdomain and external links", () => {
    expect(isExternalUrl("https://example.com/a", "https://www.example.com/b")).toBe(false);
    expect(isExternalUrl("https://blog.example.com/a", "https://example.com/b")).toBe(false);
    expect(isExternalUrl("https://other.org/a", "https://example.com/b")).toBe(true);
  });

  it("resolves safe relative links and rejects dangerous schemes", () => {
    expect(resolveSafeUrl("/guide", "https://example.com/post")).toBe("https://example.com/guide");
    expect(resolveSafeUrl("../a", "https://example.com/x/y")).toBe("https://example.com/a");
    expect(resolveSafeUrl("mailto:hi@example.com", "https://example.com/")).toBe("mailto:hi@example.com");
    expect(resolveSafeUrl("javascript:alert(1)", "https://example.com/")).toBeNull();
    expect(resolveSafeUrl("data:image/png;base64,AAAA", "https://example.com/")).toBeNull();
    expect(resolveSafeUrl("vbscript:msgbox(1)", "https://example.com/")).toBeNull();
    expect(resolveSafeUrl("#section", "https://example.com/")).toBe("https://example.com/#section");
    expect(resolveSafeUrl("", "https://example.com/")).toBeNull();
    expect(resolveSafeUrl(null, "https://example.com/")).toBeNull();
  });
});
