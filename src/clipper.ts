/**
 * ClipMark core: fetch a page (directly or through Web Extract API), extract it,
 * gate Free/Pro features, render frontmatter + outline + links, and produce the note.
 * Pure orchestration with injected dependencies — no Obsidian imports.
 */

import { MAX_BATCH_URLS } from "./config";
import { extractDocument } from "./extract";
import { renderFilenamePattern, slugify } from "./filename";
import {
  buildBasicFrontmatter,
  renderFrontmatterTemplate
} from "./frontmatter";
import { resolvePolicy, type EffectivePolicy } from "./gating";
import {
  escapeMarkdownLinkText,
  formatLinkDestination
} from "./html-to-markdown";
import type {
  ClipResult,
  ClipSettings,
  ExtractedDocument,
  ExtractedLink,
  OutlineItem
} from "./types";
import { normalizeUrl, parseUrlList } from "./url";

export interface FetchPageResponse {
  status: number;
  text: string;
  contentType?: string;
}

export type FetchPageFn = (url: string) => Promise<FetchPageResponse>;
export type RapidExtractFn = (url: string, apiKey: string) => Promise<ExtractedDocument>;

export interface ClipDeps {
  fetchPage: FetchPageFn;
  rapidExtract?: RapidExtractFn;
  now: () => Date;
  isPro: boolean;
  settings: ClipSettings;
  /** Optional DOMParser override (tests inject linkedom; Obsidian uses the global one). */
  parser?: DOMParser;
}

export interface ClipError {
  ok: false;
  url: string;
  code: string;
  error: string;
}

export interface ClipSuccess {
  ok: true;
  url: string;
  result: ClipResult;
}

export type ClipOutcome = ClipSuccess | ClipError;

export interface BatchClipResult {
  outcomes: ClipOutcome[];
  succeeded: ClipSuccess[];
  failed: ClipError[];
}

function clampLine(value: string, max: number = 120): string {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function buildOutlineSection(outline: OutlineItem[]): string {
  if (!outline || outline.length === 0) return "";
  const baseLevel = Math.min(...outline.map((item) => item.level));
  const lines = outline.map((item) => {
    const indent = "  ".repeat(Math.max(0, Math.min(item.level - baseLevel, 5)));
    return `${indent}- ${clampLine(item.text, 200)}`;
  });
  return `## Outline\n\n${lines.join("\n")}`;
}

export function buildLinksSection(links: ExtractedLink[]): string {
  if (!links || links.length === 0) return "";
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const link of links) {
    if (!link || !link.href) continue;
    const key = link.href.replace(/#.*$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    const label = escapeMarkdownLinkText(clampLine(link.text || key, 120));
    lines.push(`- [${label}](${formatLinkDestination(link.href)})`);
  }
  if (lines.length === 0) return "";
  return `## Links\n\n${lines.join("\n")}`;
}

/** Builds the final note (frontmatter + body + optional Pro sections), filename and folder. */
export function buildClipResult(
  url: string,
  extracted: ExtractedDocument,
  policy: EffectivePolicy,
  date: Date,
  source: "direct" | "rapidapi" = "direct",
  warnings: string[] = []
): ClipResult {
  const title = extracted.metadata.title || "Untitled";
  const slug = extracted.metadata.slug || slugify(title) || "clip";
  const metadata = {
    ...extracted.metadata,
    source: url,
    clippedAt: date.toISOString(),
    slug
  };

  const frontmatter = policy.frontmatterTemplate
    ? renderFrontmatterTemplate(policy.frontmatterTemplate, { meta: metadata, date, slug })
    : buildBasicFrontmatter(metadata);

  const outlineMarkdown = policy.includeOutline ? buildOutlineSection(extracted.outline) : "";
  const linksMarkdown = policy.includeLinks ? buildLinksSection(extracted.links) : "";
  const bodyMarkdown = String(extracted.markdownBody ?? "").trim();
  const parts = [frontmatter, bodyMarkdown, outlineMarkdown, linksMarkdown].filter((part) => part && part.trim());
  const noteMarkdown = `${parts.join("\n\n").trim()}\n`;

  const fileName = renderFilenamePattern(
    policy.filenamePattern,
    {
      title,
      author: metadata.author,
      domain: metadata.domain,
      slug
    },
    date
  );

  return {
    url,
    fileName,
    folder: policy.folder,
    noteMarkdown,
    metadata,
    bodyMarkdown,
    outlineMarkdown,
    linksMarkdown,
    source,
    warnings: [...(extracted.warnings || []), ...warnings]
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Clips one URL. Free: direct fetch + basic YAML only. Pro: custom template/folder/filename,
 * outline & links sections, and optional Web Extract API (falls back to direct fetch on failure).
 */
export async function clipUrl(urlInput: string, deps: ClipDeps): Promise<ClipOutcome> {
  const normalized = normalizeUrl(urlInput);
  if (!normalized) {
    return {
      ok: false,
      url: String(urlInput ?? ""),
      code: "invalid_url",
      error: "Enter a valid http(s) URL."
    };
  }

  const date = deps.now();
  const policy = resolvePolicy(deps.settings, deps.isPro);
  const warnings: string[] = [];
  let extracted: ExtractedDocument | null = null;
  let source: "direct" | "rapidapi" = "direct";

  if (policy.useRapidApi && deps.rapidExtract) {
    try {
      extracted = await deps.rapidExtract(normalized, String(deps.settings.rapidApiKey ?? "").trim());
      source = "rapidapi";
    } catch (error) {
      warnings.push(
        `Web Extract API failed (${errorMessage(error)}); used a direct page fetch instead.`
      );
    }
  }

  if (!extracted) {
    let response: FetchPageResponse;
    try {
      response = await deps.fetchPage(normalized);
    } catch (error) {
      return {
        ok: false,
        url: normalized,
        code: "network_error",
        error: `Could not fetch the page: ${errorMessage(error)}`
      };
    }
    if (!response || typeof response.status !== "number") {
      return {
        ok: false,
        url: normalized,
        code: "network_error",
        error: "The page did not return a valid response."
      };
    }
    if (response.status < 200 || response.status >= 300) {
      return {
        ok: false,
        url: normalized,
        code: `http_${response.status}`,
        error: `The page returned HTTP ${response.status}.`
      };
    }
    const contentType = String(response.contentType ?? "").trim();
    if (contentType && !/html|xml|text\/plain/i.test(contentType)) {
      return {
        ok: false,
        url: normalized,
        code: "unsupported_content",
        error: `The URL did not return an HTML page (${contentType}).`
      };
    }
    if (!response.text || !response.text.trim()) {
      return {
        ok: false,
        url: normalized,
        code: "empty_page",
        error: "The page returned an empty response."
      };
    }
    try {
      extracted = extractDocument(response.text, normalized, { now: date, parser: deps.parser });
    } catch (error) {
      return {
        ok: false,
        url: normalized,
        code: "parse_error",
        error: `Could not parse the page: ${errorMessage(error)}`
      };
    }
  }

  const result = buildClipResult(normalized, extracted, policy, date, source, warnings);
  return { ok: true, url: normalized, result };
}

export function normalizeUrlList(input: string | string[]): string[] {
  if (typeof input === "string") return parseUrlList(input);
  const urls: string[] = [];
  const seen = new Set<string>();
  for (const entry of input || []) {
    // Each array entry may itself be a line with a Markdown link or punctuation.
    for (const parsed of parseUrlList(String(entry ?? ""))) {
      const key = parsed.replace(/#.*$/, "");
      if (seen.has(key)) continue;
      seen.add(key);
      urls.push(parsed);
    }
  }
  return urls;
}

/**
 * Clips multiple URLs sequentially. Batch clipping is Pro-only (>1 URL).
 * Individual URL failures do not stop the rest of the batch.
 */
export async function clipBatch(
  input: string | string[],
  deps: ClipDeps,
  onProgress?: (current: number, total: number, url: string) => void
): Promise<BatchClipResult> {
  const urls = normalizeUrlList(input);
  if (urls.length === 0) {
    const failure: ClipError = {
      ok: false,
      url: "",
      code: "no_urls",
      error: "No valid http(s) URLs were found."
    };
    return { outcomes: [failure], succeeded: [], failed: [failure] };
  }

  const policy = resolvePolicy(deps.settings, deps.isPro);
  if (urls.length > 1 && !policy.allowBatch) {
    const failure: ClipError = {
      ok: false,
      url: "",
      code: "pro_required",
      error: "Batch clipping is a ClipMark Pro feature. Upgrade to ClipMark Pro ($19 lifetime) in Settings → ClipMark."
    };
    return { outcomes: [failure], succeeded: [], failed: [failure] };
  }
  const limit = policy.allowBatch ? MAX_BATCH_URLS : 1;
  if (urls.length > limit) {
    const failure: ClipError = {
      ok: false,
      url: "",
      code: "too_many_urls",
      error: `ClipMark can clip up to ${limit} URLs per batch.`
    };
    return { outcomes: [failure], succeeded: [], failed: [failure] };
  }

  const outcomes: ClipOutcome[] = [];
  const succeeded: ClipSuccess[] = [];
  const failed: ClipError[] = [];
  for (let i = 0; i < urls.length; i++) {
    onProgress?.(i + 1, urls.length, urls[i]);
    const outcome = await clipUrl(urls[i], deps);
    outcomes.push(outcome);
    if (outcome.ok) succeeded.push(outcome);
    else failed.push(outcome);
  }
  return { outcomes, succeeded, failed };
}
