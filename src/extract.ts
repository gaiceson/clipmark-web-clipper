/**
 * Web page metadata + main-content extraction.
 * OGP / Twitter Card / JSON-LD / author / published date / description / reading time,
 * plus outline headings and extracted link list.
 */

import {
  MAX_EXTRACTED_LINKS,
  MAX_FRONTMATTER_DESCRIPTION,
  MAX_OUTLINE_ITEMS
} from "./config";
import { slugify } from "./filename";
import {
  cleanDocument,
  elementToMarkdown,
  parseHtml,
  selectMainContent
} from "./html-to-markdown";
import type { ClippedMetadata, ExtractedDocument, ExtractedLink, OutlineItem } from "./types";
import { domainOf, isExternalUrl, resolveSafeUrl } from "./url";

type JsonObject = Record<string, unknown>;

export interface ExtractOptions {
  parser?: DOMParser;
  now?: Date;
}

function collapseWhitespace(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readMetaMap(doc: Document): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const meta of Array.from(doc.querySelectorAll("meta"))) {
    const key = (
      meta.getAttribute("property") ||
      meta.getAttribute("name") ||
      meta.getAttribute("itemprop") ||
      meta.getAttribute("http-equiv") ||
      ""
    )
      .trim()
      .toLowerCase();
    if (!key) continue;
    const content = collapseWhitespace(meta.getAttribute("content") || meta.getAttribute("value") || "");
    if (!content) continue;
    const list = map.get(key) || [];
    list.push(content);
    map.set(key, list);
  }
  return map;
}

function firstMeta(metaMap: Map<string, string[]>, ...keys: string[]): string {
  for (const key of keys) {
    const values = metaMap.get(key.toLowerCase());
    if (values && values.length > 0) {
      for (const value of values) {
        if (value) return value;
      }
    }
  }
  return "";
}

function allMeta(metaMap: Map<string, string[]>, key: string): string[] {
  return metaMap.get(key.toLowerCase()) || [];
}

function flattenJsonLd(value: unknown, out: JsonObject[] = []): JsonObject[] {
  if (Array.isArray(value)) {
    for (const item of value) flattenJsonLd(item, out);
    return out;
  }
  if (value && typeof value === "object") {
    const obj = value as JsonObject;
    out.push(obj);
    if (obj["@graph"]) flattenJsonLd(obj["@graph"], out);
  }
  return out;
}

function readJsonLd(doc: Document): JsonObject[] {
  const objects: JsonObject[] = [];
  for (const script of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    const raw = (script.textContent || "").trim();
    if (!raw) continue;
    try {
      flattenJsonLd(JSON.parse(raw), objects);
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }
  return objects;
}

function jsonLdTypes(obj: JsonObject): string[] {
  const value = obj["@type"];
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string");
  return [];
}

function isArticleJsonLd(obj: JsonObject): boolean {
  const types = jsonLdTypes(obj).map((t) => t.toLowerCase());
  return types.some(
    (t) =>
      t.endsWith("article") ||
      ["report", "socialmediaposting", "liveblogposting", "review", "howto", "blog", "webpage"].includes(t)
  );
}

function personName(value: unknown): string {
  if (typeof value === "string") return collapseWhitespace(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const name = personName(item);
      if (name) return name;
    }
    return "";
  }
  if (value && typeof value === "object") {
    const obj = value as JsonObject;
    if (typeof obj.name === "string") return collapseWhitespace(obj.name);
    if (obj.author) return personName(obj.author);
  }
  return "";
}

function jsonLdImage(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = jsonLdImage(item);
      if (found) return found;
    }
    return "";
  }
  if (value && typeof value === "object") {
    const obj = value as JsonObject;
    if (typeof obj.url === "string") return obj.url.trim();
    if (typeof obj.contentUrl === "string") return obj.contentUrl.trim();
    if (typeof obj["@id"] === "string") return String(obj["@id"]).trim();
  }
  return "";
}

function normalizeDateValue(raw: string | null | undefined): string {
  const value = collapseWhitespace(raw);
  if (!value) return "";
  const isoDatePrefix = value.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/);
  if (isoDatePrefix) return isoDatePrefix[1];
  const ms = Date.parse(value);
  if (Number.isFinite(ms)) {
    try {
      return new Date(ms).toISOString().slice(0, 10);
    } catch {
      return value;
    }
  }
  return value;
}

function cleanAuthor(raw: string): string {
  let value = collapseWhitespace(raw);
  value = value.replace(/^by\s+/i, "");
  value = value.replace(/^작성자\s*[:：]?\s*/, "");
  return value;
}

function cleanTitle(rawTitle: string, siteName: string, host: string): string {
  const raw = collapseWhitespace(rawTitle);
  if (!raw) return "";
  const siteCandidates = new Set<string>();
  if (siteName) siteCandidates.add(siteName.toLowerCase());
  if (host) {
    siteCandidates.add(host.toLowerCase());
    siteCandidates.add(host.replace(/^www\./i, "").toLowerCase());
  }

  let title = raw;
  // Pipe-separated titles are almost always "Article | Site".
  if (/\s*[|｜]\s*/.test(title)) {
    const parts = title.split(/\s*[|｜]\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      const nonSite = parts.filter((p) => !siteCandidates.has(p.toLowerCase()));
      title = nonSite.length > 0 ? nonSite[0] : parts[0];
    }
  }
  // Dash-separated title with a known site name suffix/prefix.
  const dashParts = title.split(/\s+(?:-|–|—|::|·)\s+/).map((p) => p.trim()).filter(Boolean);
  if (dashParts.length > 1) {
    const nonSite = dashParts.filter((p) => !siteCandidates.has(p.toLowerCase()));
    if (nonSite.length > 0 && nonSite.length < dashParts.length) {
      title = nonSite.length === 1 ? nonSite[0] : nonSite.join(" - ");
    }
  }
  return title.trim() || raw;
}

export function countWords(text: string): number {
  if (!text) return 0;
  const cjkMatches = text.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const rest = text.replace(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g, " ");
  const words = rest.trim() ? rest.trim().split(/\s+/).filter(Boolean).length : 0;
  return cjkCount + words;
}

export function readingTimeMinutes(wordCount: number, wpm: number = 220): number {
  if (wordCount <= 0) return 1;
  return Math.max(1, Math.round((wordCount / wpm) * 10) / 10);
}

function clampText(value: string, max: number): string {
  const chars = Array.from(value);
  if (chars.length <= max) return value;
  return chars.slice(0, max).join("").trimEnd() + "…";
}

function extractOutline(mainEl: Element): OutlineItem[] {
  const outline: OutlineItem[] = [];
  const headings = Array.from(mainEl.querySelectorAll("h1, h2, h3, h4, h5, h6"));
  for (const heading of headings) {
    const text = collapseWhitespace(heading.textContent || "");
    if (!text) continue;
    const level = parseInt(heading.tagName.slice(1), 10) || 1;
    outline.push({ level, text: clampText(text, 200) });
    if (outline.length >= MAX_OUTLINE_ITEMS) break;
  }
  return outline;
}

function extractLinks(mainEl: Element, baseUrl: string): ExtractedLink[] {
  const links: ExtractedLink[] = [];
  const seen = new Set<string>();
  for (const anchor of Array.from(mainEl.querySelectorAll("a[href]"))) {
    // Skip anchors that belong to nested nav/aside leftovers inside the main element.
    if (anchor.closest("nav, aside, footer")) continue;
    const rawHref = (anchor.getAttribute("href") || "").trim();
    if (!rawHref || rawHref.startsWith("#")) continue;
    const href = resolveSafeUrl(rawHref, baseUrl);
    if (!href || !/^https?:\/\//i.test(href)) continue;
    const key = href.replace(/#.*$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    const text = collapseWhitespace(anchor.textContent || "") || href;
    links.push({
      text: clampText(text, 120),
      href: key,
      external: isExternalUrl(key, baseUrl)
    });
    if (links.length >= MAX_EXTRACTED_LINKS) break;
  }
  return links;
}

function extractTags(metaMap: Map<string, string[]>, jsonLdObjects: JsonObject[]): string[] {
  const rawTags: string[] = [];
  rawTags.push(...allMeta(metaMap, "article:tag"));
  rawTags.push(...allMeta(metaMap, "keywords"));
  rawTags.push(...allMeta(metaMap, "news_keywords"));

  for (const obj of jsonLdObjects) {
    const keywords = obj.keywords;
    if (typeof keywords === "string") {
      rawTags.push(...keywords.split(/[,;]/));
    } else if (Array.isArray(keywords)) {
      for (const k of keywords) if (typeof k === "string") rawTags.push(k);
    }
    const section = obj.articleSection;
    if (typeof section === "string") rawTags.push(...section.split(/[,;]/));
    else if (Array.isArray(section)) {
      for (const s of section) if (typeof s === "string") rawTags.push(s);
    }
  }
  // meta keywords can be a single comma-separated value; split every entry.
  const expanded: string[] = [];
  for (const raw of rawTags) {
    for (const piece of String(raw).split(/[,;]/)) {
      const tag = collapseWhitespace(piece).replace(/^#+/, "").trim();
      if (tag && tag.length <= 50) expanded.push(tag);
    }
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const tag of expanded) {
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= 15) break;
  }
  return out;
}

/**
 * Extracts metadata, main Markdown, outline and links from HTML.
 */
export function extractDocument(html: string, url: string, options: ExtractOptions = {}): ExtractedDocument {
  const now = options.now || new Date();
  const doc = parseHtml(html, options.parser);
  const metaMap = readMetaMap(doc);
  const jsonLdObjects = readJsonLd(doc);
  const warnings: string[] = [];

  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  })();
  const domain = domainOf(url) || host;

  // Pick the primary article-like JSON-LD object.
  const jsonLdArticle =
    jsonLdObjects.find((obj) => isArticleJsonLd(obj) && (obj.headline || obj.name || obj.datePublished)) ||
    jsonLdObjects.find((obj) => typeof obj.headline === "string") ||
    null;

  const jsonLdTitle =
    jsonLdArticle && typeof jsonLdArticle.headline === "string"
      ? collapseWhitespace(jsonLdArticle.headline)
      : "";
  const jsonLdSiteName = (() => {
    if (jsonLdArticle) {
      const publisher = jsonLdArticle.publisher;
      if (typeof publisher === "string") return collapseWhitespace(publisher);
      if (publisher && typeof publisher === "object") {
        const name = (publisher as JsonObject).name;
        if (typeof name === "string") return collapseWhitespace(name);
      }
      if (Array.isArray(publisher)) return personName(publisher);
    }
    // @graph Organization / WebSite fallback
    for (const obj of jsonLdObjects) {
      const types = jsonLdTypes(obj).map((t) => t.toLowerCase());
      if (types.some((t) => ["organization", "newsmediaorganization", "website", "corporation"].includes(t))) {
        if (typeof obj.name === "string" && obj.name.trim()) return collapseWhitespace(obj.name);
      }
    }
    return "";
  })();

  const siteName =
    firstMeta(metaMap, "og:site_name", "application-name", "twitter:site") ||
    jsonLdSiteName ||
    domain;

  const ogTitle = firstMeta(metaMap, "og:title", "twitter:title");
  const docTitle = (doc.querySelector("title")?.textContent || "").trim();
  const firstH1 = collapseWhitespace(doc.querySelector("h1")?.textContent || "");
  const title =
    collapseWhitespace(ogTitle) ||
    jsonLdTitle ||
    cleanTitle(docTitle, siteName, host) ||
    firstH1 ||
    domain ||
    "Untitled";

  const author = cleanAuthor(
    firstMeta(metaMap, "author", "article:author", "twitter:creator", "parsely-author") ||
      (jsonLdArticle ? personName(jsonLdArticle.author) : "") ||
      collapseWhitespace(doc.querySelector('[rel="author"], [itemprop="author"] [itemprop="name"], [itemprop="author"]')?.textContent || "")
  );

  const publishedRaw =
    firstMeta(
      metaMap,
      "article:published_time",
      "datepublished",
      "date",
      "pubdate",
      "publishdate",
      "publication_date",
      "dc.date",
      "dc.date.issued"
    ) ||
    (jsonLdArticle && typeof jsonLdArticle.datePublished === "string" ? jsonLdArticle.datePublished : "") ||
    doc.querySelector("time[datetime]")?.getAttribute("datetime") ||
    "";
  const published = normalizeDateValue(publishedRaw);

  const description = clampText(
    collapseWhitespace(
      firstMeta(metaMap, "og:description", "description", "twitter:description") ||
        (jsonLdArticle && typeof jsonLdArticle.description === "string" ? jsonLdArticle.description : "")
    ),
    MAX_FRONTMATTER_DESCRIPTION
  );

  const rawImage =
    firstMeta(metaMap, "og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src") ||
    (jsonLdArticle ? jsonLdImage(jsonLdArticle.image) : "");
  const safeImage = resolveSafeUrl(rawImage, url);
  const image = safeImage && /^https?:\/\//i.test(safeImage) ? safeImage : "";

  const canonicalRaw =
    doc.querySelector('link[rel="canonical"]')?.getAttribute("href") ||
    firstMeta(metaMap, "og:url") ||
    url;
  const canonicalSafe = resolveSafeUrl(canonicalRaw, url);
  const canonicalUrl = canonicalSafe && /^https?:\/\//i.test(canonicalSafe) ? canonicalSafe : url;

  const language = collapseWhitespace(
    doc.documentElement?.getAttribute("lang") || firstMeta(metaMap, "content-language") || ""
  );

  const tags = extractTags(metaMap, jsonLdObjects);

  // Markdown content: clean boilerplate, then select main article element.
  cleanDocument(doc);
  const mainEl = selectMainContent(doc);
  let markdownBody = elementToMarkdown(mainEl, { baseUrl: url });
  if (!markdownBody.trim()) {
    const fallbackBody = doc.body || doc.documentElement;
    markdownBody = fallbackBody ? elementToMarkdown(fallbackBody, { baseUrl: url }) : "";
  }
  if (!markdownBody.trim()) {
    warnings.push("No readable article content was found on the page.");
  }

  const plainText = collapseWhitespace(mainEl.textContent || "");
  const wordCount = countWords(plainText);
  const readingTime = readingTimeMinutes(wordCount);
  const outline = extractOutline(mainEl);
  const links = extractLinks(mainEl, url);
  const slug = slugify(title) || slugify(domain) || "clip";

  const metadata: ClippedMetadata = {
    title,
    source: url,
    clippedAt: now.toISOString(),
    siteName,
    author,
    published,
    description,
    image,
    readingTime,
    wordCount,
    language,
    canonicalUrl,
    domain,
    slug,
    tags
  };

  return { metadata, markdownBody, outline, links, warnings };
}
