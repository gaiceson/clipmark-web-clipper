import { DOMParser } from "linkedom";
import { DEFAULT_SETTINGS, type ClipMarkSettings } from "../src/settings";

export const testParser = new DOMParser() as unknown as globalThis.DOMParser;

export function makeSettings(overrides: Partial<ClipMarkSettings> = {}): ClipMarkSettings {
  return {
    ...DEFAULT_SETTINGS,
    license: { ...DEFAULT_SETTINGS.license },
    ...overrides
  };
}

export function sampleArticleHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>How to Build a Second Brain | Example Journal</title>
<meta property="og:title" content="How to Build a Second Brain">
<meta property="og:site_name" content="Example Journal">
<meta property="og:description" content="A practical guide to capturing what you read.">
<meta property="og:image" content="/images/cover.png">
<meta property="og:type" content="article">
<meta property="article:published_time" content="2026-12-18T08:30:00Z">
<meta property="article:author" content="Jane Doe">
<meta property="article:tag" content="Productivity">
<meta property="article:tag" content="Note-taking">
<meta name="keywords" content="Research, Knowledge Management">
<link rel="canonical" href="https://example.com/guides/second-brain">
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"NewsArticle","headline":"How to Build a Second Brain","author":[{"@type":"Person","name":"Jane Doe"}],"datePublished":"2026-12-18T08:30:00Z","description":"A practical guide to capturing what you read.","publisher":{"@type":"Organization","name":"Example Journal"}}
</script>
</head>
<body>
<header class="site-header"><nav><a href="/">Home</a><a href="/about">About</a></nav></header>
<main>
<article>
<header><h1>How to Build a Second Brain</h1></header>
<p>Capturing <strong>what you read</strong> is the first step. See <a href="/guides/capture">the capture guide</a> and <a href="https://external.org/ref">an external reference</a>.</p>
<h2 id="capture">Capture</h2>
<p>Use a <em>reliable</em> clipper with <code>Markdown</code> output.</p>
<ul><li>First item</li><li>Second item<ul><li>Nested item</li></ul></li></ul>
<h3>Code</h3>
<pre><code class="language-js">const x = 1;\nconsole.log(x);</code></pre>
<blockquote><p>Keep notes atomic.</p></blockquote>
<table><thead><tr><th>Tool</th><th>Purpose</th></tr></thead><tbody><tr><td>ClipMark</td><td>Clip web pages</td></tr></tbody></table>
<figure><img src="/images/diagram.png" alt="Workflow diagram"><figcaption>Figure 1</figcaption></figure>
<p><a href="javascript:alert(1)">bad link</a> and <a href="#capture">jump</a> and <a href="https://external.org/ref">duplicate external</a></p>
</article>
</main>
<aside class="sidebar"><h3>Related</h3><p>Sidebar noise that should be removed.</p><a href="/noise">Noise link</a></aside>
<footer><p>Footer noise</p></footer>
</body>
</html>`;
}

export function sampleJsonLdOnlyHtml(): string {
  return `<!doctype html>
<html lang="ko">
<head>
<title>제목 없는 테스트</title>
<script type="application/ld+json">
{"@graph":[{"@type":"Organization","name":"테스트 출판"},{"@type":"BlogPosting","headline":"JSON-LD 제목","author":{"@type":"Person","name":"홍길동"},"datePublished":"2026-11-02T23:30:00+09:00","keywords":["노트","리서치"],"description":"설명 텍스트"}]}
</script>
</head>
<body><main><article><p>${"본문 문장입니다. ".repeat(30)}</p></article></main></body>
</html>`;
}

export const validGumroadPayload = {
  success: true,
  purchase: {
    id: "purchase-123",
    product_id: "test-product-id==",
    product_name: "ClipMark Pro — Web to Markdown & Research Clipper",
    email: "buyer@example.com",
    refunded: false,
    disputed: false,
    chargebacked: false,
    subscription_ended_at: null,
    subscription_failed_at: null,
    subscription_cancelled_at: null
  }
};
