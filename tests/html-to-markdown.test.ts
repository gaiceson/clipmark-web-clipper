import { DOMParser } from "linkedom";
import { describe, expect, it } from "vitest";
import {
  cleanDocument,
  elementToMarkdown,
  finalizeMarkdown,
  htmlToMarkdown,
  parseHtml,
  selectMainContent
} from "../src/html-to-markdown";

const convert = (html: string, baseUrl = "https://example.com/post"): string =>
  htmlToMarkdown(html, { parser: new DOMParser() as unknown as globalThis.DOMParser, baseUrl });

describe("HTML → Markdown conversion", () => {
  it("converts headings h1–h6", () => {
    const md = convert("<h1>One</h1><h2>Two</h2><h3>Three</h3><h4>Four</h4><h5>Five</h5><h6>Six</h6>");
    expect(md).toBe("# One\n\n## Two\n\n### Three\n\n#### Four\n\n##### Five\n\n###### Six\n");
  });

  it("converts paragraphs and inline emphasis with boundary spaces", () => {
    const md = convert(
      "<p>Hello <strong>bold</strong> and <em>italic</em> and <del>gone</del> and <mark>marked</mark>.</p>"
    );
    expect(md).toBe("Hello **bold** and *italic* and ~~gone~~ and ==marked==.\n");
  });

  it("handles nested emphasis and collapses whitespace", () => {
    const md = convert("<p>  A   <strong> bold <em>and italic</em> </strong>  end </p>");
    expect(md).toBe("A **bold *and italic*** end\n");
  });

  it("converts blockquotes with multi-line prefixes", () => {
    const md = convert("<blockquote><p>Line one.</p><p>Line two.</p></blockquote>");
    expect(md).toBe("> Line one.\n>\n> Line two.\n");
  });

  it("converts ordered and unordered lists including nested lists", () => {
    const md = convert("<ul><li>Alpha</li><li>Beta<ul><li>Beta child</li></ul></li></ul>");
    expect(md).toContain("- Alpha\n- Beta\n  - Beta child");
    const ol = convert('<ol start="3"><li>Third</li><li>Fourth</li></ol>');
    expect(ol).toContain("3. Third\n4. Fourth");
  });

  it("converts list items with paragraphs", () => {
    const md = convert("<ul><li><p>First paragraph</p><p>Second paragraph</p></li></ul>");
    expect(md).toContain("- First paragraph");
    expect(md).toContain("  Second paragraph");
  });

  it("converts inline code and fenced code blocks with language", () => {
    const md = convert(
      "<p>Use <code>npm test</code> now.</p><pre><code class=\"language-ts\">const a = 1;\nconsole.log(a);</code></pre>"
    );
    expect(md).toContain("Use `npm test` now.");
    expect(md).toContain("```ts\nconst a = 1;\nconsole.log(a);\n```");
  });

  it("handles backticks inside inline code and code fences", () => {
    const md = convert("<p><code>a`b</code></p><pre><code>const t = `x`;\nconst s = ```;</code></pre>");
    expect(md).toContain("``a`b``");
    expect(md).toContain("````\nconst t = `x`;\nconst s = ```;\n````");
  });

  it("preserves indentation and trailing spaces inside code fences", () => {
    const md = convert("<pre><code>line 1\n  indented  \n    deeper</code></pre>");
    expect(md).toContain("line 1\n  indented  \n    deeper");
  });

  it("converts links, resolves relatives and rejects dangerous schemes", () => {
    const md = convert(
      '<p><a href="/guide">Guide</a> <a href="https://other.org/x">Other</a> <a href="javascript:alert(1)">Bad</a> <a href="#top">Top</a> <a href="mailto:a@b.com">Mail</a></p>'
    );
    expect(md).toContain("[Guide](https://example.com/guide)");
    expect(md).toContain("[Other](https://other.org/x)");
    expect(md).toContain("[Mail](mailto:a@b.com)");
    expect(md).not.toContain("javascript:");
    expect(md).not.toContain("[Bad]");
    expect(md).toContain("Bad");
    expect(md).toContain("Top");
  });

  it("escapes brackets in link text and wraps destinations containing parentheses", () => {
    const md = convert('<p><a href="https://en.wikipedia.org/wiki/Foo_(bar)">[Foo]</a></p>');
    expect(md).toContain("[\\[Foo\\]](<https://en.wikipedia.org/wiki/Foo_(bar)>)");
  });

  it("converts images and resolves relative sources, skipping tracking pixels", () => {
    const md = convert(
      '<p><img src="/img/a.png" alt="Diagram [1]"> <img src="https://cdn.example.com/pixel.gif" width="1" height="1"></p>'
    );
    expect(md).toContain("![Diagram \\[1\\]](https://example.com/img/a.png)");
    expect(md).not.toContain("pixel.gif");
  });

  it("converts GFM tables", () => {
    const md = convert(
      "<table><thead><tr><th>Name</th><th>Value</th></tr></thead><tbody><tr><td>A|B</td><td>2</td></tr></tbody></table>"
    );
    expect(md).toContain("| Name | Value |");
    expect(md).toContain("| --- | --- |");
    expect(md).toContain("| A\\|B | 2 |");
  });

  it("converts horizontal rules, line breaks and details/summary", () => {
    const md = convert("<p>a<br>b</p><hr><details><summary>More</summary><p>Hidden text</p></details>");
    expect(md).toContain("a\nb");
    expect(md).toContain("---");
    expect(md).toContain("**More**");
    expect(md).toContain("Hidden text");
  });

  it("removes scripts, styles, hidden elements and forms", () => {
    const md = convert(
      '<div><script>alert(1)</script><style>.x{color:red}</style><p hidden>Hidden</p><p aria-hidden="true">Aria hidden</p><p style="display: none">Display none</p><form><input value="secret"><button>Send</button></form><p>Visible</p></div>'
    );
    expect(md).toBe("Visible\n");
  });

  it("decodes HTML entities", () => {
    const md = convert("<p>Tom &amp; Jerry &mdash; &quot;quoted&quot; &lt;tag&gt; &nbsp;end</p>");
    expect(md).toContain('Tom & Jerry — "quoted" <tag> end');
  });

  it("supports preserveLinks=false and includeImages=false options", () => {
    const parser = new DOMParser() as unknown as globalThis.DOMParser;
    const doc = parseHtml('<p><a href="https://example.com/a">Link</a> <img src="https://example.com/i.png" alt="I"></p>', parser);
    expect(elementToMarkdown(doc, { baseUrl: "https://example.com/", preserveLinks: false, includeImages: false })).toBe("Link\n");
  });
});

describe("finalizeMarkdown", () => {
  it("collapses excess blank lines outside fenced code but preserves code", () => {
    const raw = "A\n\n\n\nB\n```\nline\n\n\nline\n```\n\n\nC";
    expect(finalizeMarkdown(raw)).toBe("A\n\nB\n```\nline\n\n\nline\n```\n\nC\n");
  });

  it("collapses accidental double spaces while keeping list indentation", () => {
    expect(finalizeMarkdown("Hello  world\n- a\n  - nested  item")).toBe("Hello world\n- a\n  - nested item\n");
  });
});

describe("cleanDocument and selectMainContent", () => {
  it("removes nav, sidebars, footers and ad widgets but keeps article headers", () => {
    const parser = new DOMParser() as unknown as globalThis.DOMParser;
    const doc = parseHtml(
      `<body>
        <header class="site-header"><nav><a href="/">Home</a></nav></header>
        <main><article><header><h1>Article title</h1></header><p>${"Real content paragraph. ".repeat(20)}</p></article></main>
        <aside class="sidebar"><p>Sidebar noise ${"x ".repeat(100)}</p></aside>
        <div class="ad-banner"><p>Buy now</p></div>
        <div class="comments"><p>Nice post!</p></div>
        <footer><p>Footer noise</p></footer>
      </body>`,
      parser
    );
    cleanDocument(doc);
    const text = doc.body.textContent || "";
    expect(text).toContain("Article title");
    expect(text).toContain("Real content paragraph.");
    expect(text).not.toContain("Home");
    expect(text).not.toContain("Sidebar noise");
    expect(text).not.toContain("Buy now");
    expect(text).not.toContain("Nice post!");
    expect(text).not.toContain("Footer noise");
  });

  it("selects the highest-scoring article over a small teaser card", () => {
    const parser = new DOMParser() as unknown as globalThis.DOMParser;
    const doc = parseHtml(
      `<body>
        <div class="content">
          <article class="teaser"><p>Short teaser text.</p></article>
          <article class="main-article"><h1>Main</h1><p>${"Long paragraph sentence. ".repeat(30)}</p><p>${"Another paragraph. ".repeat(20)}</p></article>
        </div>
      </body>`,
      parser
    );
    cleanDocument(doc);
    const main = selectMainContent(doc);
    expect(main.className).toContain("main-article");
  });

  it("falls back to body when no candidate has enough text", () => {
    const parser = new DOMParser() as unknown as globalThis.DOMParser;
    const doc = parseHtml("<body><article><p>tiny</p></article></body>", parser);
    cleanDocument(doc);
    expect(selectMainContent(doc)).toBe(doc.body);
  });
});
