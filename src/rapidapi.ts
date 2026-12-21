/**
 * Optional hybrid extraction through the user's own RapidAPI key for
 * "Web Extract API: URL to Markdown, Metadata & Links" (Cloudflare Worker engine).
 * Used for JavaScript-heavy or complex pages when the user enables it in Pro settings.
 */

import {
  MAX_EXTRACTED_LINKS,
  MAX_OUTLINE_ITEMS,
  RAPIDAPI_EXTRACT_URL,
  RAPIDAPI_HOST
} from "./config";
import { countWords, readingTimeMinutes } from "./extract";
import { slugify } from "./filename";
import type { ClippedMetadata, ExtractedDocument, ExtractedLink, OutlineItem } from "./types";
import { domainOf, isExternalUrl, resolveSafeUrl } from "./url";

export interface RapidApiRequest {
  url: string;
  method: "POST";
  headers: Record<string, string>;
  body: string;
}

export interface RapidApiResponse {
  status: number;
  text?: string;
  json?: unknown;
}

export type RapidApiFetcher = (request: RapidApiRequest) => Promise<RapidApiResponse>;

function collapse(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function normalizeDate(raw: unknown): string {
  const value = collapse(raw);
  if (!value) return "";
  const isoDatePrefix = value.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/);
  if (isoDatePrefix) return isoDatePrefix[1];
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : value;
}

function stripInlineMarkdown(text: string): string {
  return collapse(
    text
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/(\*\*|__|~~|==|\*|_|`)/g, "")
  );
}

export function parseOutlineFromMarkdown(markdown: string): OutlineItem[] {
  const outline: OutlineItem[] = [];
  let fence: string | null = null;
  for (const line of String(markdown ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const fenceMatch = line.match(/^\s*(`{3,})/);
    if (fenceMatch) {
      if (fence === null) fence = fenceMatch[1];
      else if (fenceMatch[1].length >= fence.length) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!heading) continue;
    const text = stripInlineMarkdown(heading[2]);
    if (!text) continue;
    outline.push({ level: heading[1].length, text: text.slice(0, 200) });
    if (outline.length >= MAX_OUTLINE_ITEMS) break;
  }
  return outline;
}

export function parseLinksFromMarkdown(markdown: string, baseUrl: string): ExtractedLink[] {
  const links: ExtractedLink[] = [];
  const seen = new Set<string>();
  const re = /\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(String(markdown ?? ""))) !== null) {
    const rawHref = match[2].replace(/[.,;:!?]+$/g, "");
    const safe = resolveSafeUrl(rawHref, baseUrl);
    if (!safe || !/^https?:\/\//i.test(safe)) continue;
    const key = safe.replace(/#.*$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    const text = collapse(match[1]).replace(/\\([\[\]])/g, "$1") || key;
    links.push({
      text: text.slice(0, 120),
      href: key,
      external: isExternalUrl(key, baseUrl)
    });
    if (links.length >= MAX_EXTRACTED_LINKS) break;
  }
  return links;
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    const error = obj.error;
    if (error && typeof error === "object") {
      const message = (error as Record<string, unknown>).message;
      if (typeof message === "string" && message.trim()) return message.trim();
    }
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message.trim();
  }
  return fallback;
}

/**
 * Calls Web Extract API `/v1/extract` and maps its response to ClipMark's document shape.
 * Throws an Error with a user-readable message on any failure (caller can fall back to direct fetch).
 */
export async function extractWithRapidApi(
  url: string,
  apiKey: string,
  fetcher: RapidApiFetcher,
  now: Date = new Date(),
  options: { host?: string; endpoint?: string } = {}
): Promise<ExtractedDocument> {
  const key = String(apiKey ?? "").trim();
  if (!key) throw new Error("Web Extract API key is missing.");
  const host = options.host ?? RAPIDAPI_HOST;
  const endpoint = options.endpoint ?? RAPIDAPI_EXTRACT_URL;
  const body = JSON.stringify({
    url,
    include_links: true,
    include_raw_meta: false,
    max_chars: 200000
  });

  let response: RapidApiResponse;
  try {
    response = await fetcher({
      url: endpoint,
      method: "POST",
      headers: {
        "x-rapidapi-key": key,
        "x-rapidapi-host": host,
        "content-type": "application/json"
      },
      body
    });
  } catch (error) {
    throw new Error(`Could not reach Web Extract API: ${error instanceof Error ? error.message : String(error)}`);
  }

  let data: unknown = response?.json;
  if (data === undefined && typeof response?.text === "string" && response.text.trim()) {
    try {
      data = JSON.parse(response.text);
    } catch {
      data = undefined;
    }
  }
  if (!response || response.status < 200 || response.status >= 300) {
    const msg = extractErrorMessage(data, `HTTP ${response ? response.status : 0}`);
    throw new Error(`Web Extract API returned HTTP ${response ? response.status : 0}: ${msg}`);
  }
  if (!data || typeof data !== "object") {
    throw new Error("Web Extract API returned an unexpected response.");
  }
  const payload = data as Record<string, unknown>;
  if (payload.ok !== true) {
    throw new Error(`Web Extract API error: ${extractErrorMessage(payload, "unknown error")}`);
  }

  const metadataObj =
    payload.metadata && typeof payload.metadata === "object" ? (payload.metadata as Record<string, unknown>) : {};
  const og = metadataObj.og && typeof metadataObj.og === "object" ? (metadataObj.og as Record<string, unknown>) : {};
  const jsonLd = Array.isArray(metadataObj.json_ld) ? metadataObj.json_ld : [];

  const domain = domainOf(url) || (() => {
    try {
      return new URL(url).hostname.replace(/^www\./i, "");
    } catch {
      return "";
    }
  })();

  const title =
    collapse(payload.title) ||
    collapse(og.title) ||
    collapse((jsonLd[0] as Record<string, unknown> | undefined)?.headline) ||
    domain ||
    "Untitled";
  const description = collapse(payload.description || og.description || "").slice(0, 500);
  const author = collapse(payload.author || "");
  const published = normalizeDate(payload.published_at);
  const siteName = collapse(payload.site_name || metadataObj.site_name || og.site_name || domain);
  const language = collapse(payload.language || "");
  const canonicalRaw = collapse(metadataObj.canonical || payload.final_url || payload.url || url);
  const canonicalSafe = resolveSafeUrl(canonicalRaw, url);
  const canonicalUrl = canonicalSafe && /^https?:\/\//i.test(canonicalSafe) ? canonicalSafe : url;
  const imageRaw = collapse(metadataObj.image || og.image || "");
  const imageSafe = resolveSafeUrl(imageRaw, url);
  const image = imageSafe && /^https?:\/\//i.test(imageSafe) ? imageSafe : "";

  let markdownBody = String(payload.markdown || "").trim();
  if (!markdownBody) {
    markdownBody = String(payload.text || "").trim();
  }
  const warnings: string[] = [];
  if (markdownBody) markdownBody += "\n";
  else warnings.push("Web Extract API returned no readable article content.");
  const plainText = collapse(payload.text || markdownBody);
  const rawWordCount = Number(payload.word_count);
  const wordCount = Number.isFinite(rawWordCount) && rawWordCount > 0 ? Math.round(rawWordCount) : countWords(plainText);
  const rawReadingTime = Number(payload.reading_time_minutes);
  const readingTime =
    Number.isFinite(rawReadingTime) && rawReadingTime > 0
      ? Math.round(rawReadingTime * 10) / 10
      : readingTimeMinutes(wordCount);

  const tags: string[] = [];
  const seenTags = new Set<string>();
  const pushTag = (value: unknown): void => {
    const tag = collapse(value).replace(/^#+/, "");
    if (!tag || tag.length > 50) return;
    const k = tag.toLowerCase();
    if (seenTags.has(k)) return;
    seenTags.add(k);
    tags.push(tag);
  };
  for (const obj of jsonLd) {
    if (!obj || typeof obj !== "object") continue;
    const keywords = (obj as Record<string, unknown>).keywords;
    if (typeof keywords === "string") keywords.split(/[,;]/).forEach(pushTag);
    else if (Array.isArray(keywords)) keywords.forEach(pushTag);
  }
  for (const tagValue of [og["article:tag"], metadataObj.tags].flat()) {
    if (Array.isArray(tagValue)) tagValue.forEach(pushTag);
    else if (typeof tagValue === "string") tagValue.split(/[,;]/).forEach(pushTag);
  }

  const outline = parseOutlineFromMarkdown(markdownBody);

  const links: ExtractedLink[] = [];
  const seenLinks = new Set<string>();
  if (Array.isArray(payload.links)) {
    for (const item of payload.links) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      if (obj.type && obj.type !== "link") continue;
      const hrefRaw = typeof obj.href === "string" ? obj.href : "";
      const safeHref = resolveSafeUrl(hrefRaw, url);
      if (!safeHref || !/^https?:\/\//i.test(safeHref)) continue;
      const key = safeHref.replace(/#.*$/, "");
      if (seenLinks.has(key)) continue;
      seenLinks.add(key);
      const text = collapse(obj.text) || key;
      links.push({
        text: text.slice(0, 120),
        href: key,
        external: obj.is_external === true || isExternalUrl(key, url)
      });
      if (links.length >= MAX_EXTRACTED_LINKS) break;
    }
  }
  if (links.length === 0) {
    links.push(...parseLinksFromMarkdown(markdownBody, url));
  }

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
