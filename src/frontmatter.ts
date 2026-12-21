/**
 * YAML frontmatter generation and placeholder templates.
 */

import {
  DEFAULT_PRO_FRONTMATTER_TEMPLATE,
  MAX_FRONTMATTER_DESCRIPTION
} from "./config";
import { formatDateLocal, formatTimeLocal, slugify, stripControlCharacters } from "./filename";
import type { ClippedMetadata } from "./types";

/** Escapes a value for use INSIDE double quotes in a single-line YAML scalar. */
export function escapeYamlDoubleQuoted(value: unknown): string {
  const withoutControls = stripControlCharacters(String(value ?? "").replace(/\r\n?/g, "\n"), " ");
  const text = withoutControls.replace(/\s+/g, " ").trim();
  return text.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function formatReadingTime(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "1 min";
  const rounded = Math.round(minutes * 10) / 10;
  if (Number.isInteger(rounded)) return `${rounded} min`;
  return `${rounded} min`;
}

export function yamlTagSequence(tags: string[]): string {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of tags || []) {
    const tag = String(raw ?? "").replace(/^#+/, "").replace(/\s+/g, " ").trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(tag);
  }
  if (unique.length === 0) return "[]";
  return `[${unique.map((tag) => `"${escapeYamlDoubleQuoted(tag)}"`).join(", ")}]`;
}

export interface PlaceholderContext {
  meta: ClippedMetadata;
  date: Date;
  slug?: string;
}

/** Builds the placeholder map. Scalar values are escaped for double-quoted YAML. */
export function buildPlaceholderMap(ctx: PlaceholderContext): Record<string, string> {
  const { meta, date } = ctx;
  const slug = ctx.slug && ctx.slug.trim() ? ctx.slug.trim() : meta.slug || slugify(meta.title) || "clip";
  const description = Array.from(String(meta.description ?? "").replace(/\s+/g, " ").trim())
    .slice(0, MAX_FRONTMATTER_DESCRIPTION)
    .join("");
  const map: Record<string, string> = {
    title: escapeYamlDoubleQuoted(meta.title),
    source: escapeYamlDoubleQuoted(meta.source),
    url: escapeYamlDoubleQuoted(meta.source),
    clipped_at: escapeYamlDoubleQuoted(meta.clippedAt),
    date: formatDateLocal(date),
    time: formatTimeLocal(date),
    slug: escapeYamlDoubleQuoted(slug),
    author: escapeYamlDoubleQuoted(meta.author),
    published: escapeYamlDoubleQuoted(meta.published),
    description: escapeYamlDoubleQuoted(description),
    site_name: escapeYamlDoubleQuoted(meta.siteName),
    site: escapeYamlDoubleQuoted(meta.siteName),
    reading_time: escapeYamlDoubleQuoted(formatReadingTime(meta.readingTime)),
    reading_time_minutes: String(meta.readingTime ?? 0),
    word_count: String(meta.wordCount ?? 0),
    words: String(meta.wordCount ?? 0),
    image: escapeYamlDoubleQuoted(meta.image),
    domain: escapeYamlDoubleQuoted(meta.domain),
    language: escapeYamlDoubleQuoted(meta.language),
    canonical: escapeYamlDoubleQuoted(meta.canonicalUrl),
    tags: yamlTagSequence(meta.tags),
    tag_list: escapeYamlDoubleQuoted((meta.tags || []).join(", "))
  };
  return map;
}

/** Basic (Free) frontmatter: exactly title, source, clipped_at. */
export function buildBasicFrontmatter(meta: ClippedMetadata): string {
  return [
    "---",
    `title: "${escapeYamlDoubleQuoted(meta.title)}"`,
    `source: "${escapeYamlDoubleQuoted(meta.source)}"`,
    `clipped_at: "${escapeYamlDoubleQuoted(meta.clippedAt)}"`,
    "---"
  ].join("\n");
}

function stripFences(template: string): string {
  const lines = template.replace(/\r\n?/g, "\n").split("\n");
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();
  if (lines.length >= 2 && lines[0].trim() === "---" && lines[lines.length - 1].trim() === "---") {
    lines.shift();
    lines.pop();
  }
  return lines.join("\n");
}

/**
 * Renders a custom frontmatter template.
 * Scalar placeholders are expected inside double quotes (`title: "{{title}}"`).
 * `{{tags}}` expands to an unquoted YAML flow sequence (`tags: {{tags}}`).
 */
export function renderFrontmatterTemplate(
  template: string,
  ctx: PlaceholderContext
): string {
  const source = (template && template.trim()) || DEFAULT_PRO_FRONTMATTER_TEMPLATE;
  const body = stripFences(source);
  const map = buildPlaceholderMap(ctx);
  const rendered = body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, rawName: string) => {
    const name = rawName.toLowerCase();
    return Object.prototype.hasOwnProperty.call(map, name) ? map[name] : "";
  });
  const trimmed = rendered.trim();
  const fallback = buildBasicFrontmatter(ctx.meta);
  if (!trimmed) return fallback;
  return `---\n${trimmed}\n---`;
}
