/**
 * Filename / slug / folder sanitizers and pattern rendering.
 */

export interface FilenameMeta {
  title: string;
  author?: string;
  domain?: string;
  slug?: string;
}

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatDateLocal(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatTimeLocal(date: Date): string {
  return `${pad2(date.getHours())}-${pad2(date.getMinutes())}`;
}

const DIACRITICS_RE = /[\u0300-\u036f]/g;

/** URL/filename friendly slug that keeps Korean and other Unicode letters. */
export function slugify(text: string): string {
  const input = String(text ?? "").trim();
  if (!input) return "";
  let slug = input.normalize("NFKD").replace(DIACRITICS_RE, "").normalize("NFC").toLowerCase();
  slug = slug.replace(/[^\p{L}\p{N}]+/gu, "-");
  slug = slug.replace(/^-+|-+$/g, "");
  slug = Array.from(slug).slice(0, 60).join("");
  slug = slug.replace(/-+$/g, "");
  return slug;
}

const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/** Replaces ASCII control characters (U+0000–U+001F and U+007F) without a control-char regex. */
export function stripControlCharacters(value: string, replacement: string = " "): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    out += code < 32 || code === 127 ? replacement : value[i];
  }
  return out;
}

/**
 * Removes characters that are illegal in filenames on Windows/macOS/Android,
 * Obsidian link-breaking characters (# ^ [ ] |), and control characters.
 */
export function sanitizeFilename(input: string): string {
  let value = String(input ?? "").normalize("NFC");
  value = stripControlCharacters(value, " ");
  value = value.replace(/[\\/:*?"<>|#^[\]{}]/g, " ");
  value = value.replace(/\s+/g, " ").trim();
  value = value.replace(/^\.+/, "").replace(/\.+$/g, "").trim();
  value = value.replace(/\.+$/g, "").trim();
  const chars = Array.from(value);
  if (chars.length > 100) {
    value = chars.slice(0, 100).join("").trim();
    value = value.replace(/\.+$/g, "").trim();
  }
  if (!value) return "Untitled";
  if (WINDOWS_RESERVED_RE.test(value)) return `_${value}`;
  return value;
}

function dateTimeForPattern(date: Date): { date: string; time: string; datetime: string } {
  const d = formatDateLocal(date);
  const t = formatTimeLocal(date);
  return { date: d, time: t, datetime: `${d}-${t}` };
}

/**
 * Renders a filename pattern such as `{{date}}-{{slug}}`.
 * Supported placeholders: {{date}}, {{time}}, {{datetime}}, {{slug}}, {{title}}, {{domain}}, {{author}}.
 */
export function renderFilenamePattern(pattern: string, meta: FilenameMeta, date: Date): string {
  const base = (pattern && pattern.trim()) || "{{date}}-{{slug}}";
  const dt = dateTimeForPattern(date);
  const slug = meta.slug && meta.slug.trim() ? meta.slug.trim() : slugify(meta.title) || "clip";
  const values: Record<string, string> = {
    date: dt.date,
    time: dt.time,
    datetime: dt.datetime,
    slug,
    title: String(meta.title ?? "").trim(),
    domain: String(meta.domain ?? "").trim(),
    author: String(meta.author ?? "").trim()
  };
  let rendered = base.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, name: string) => {
    return values[name.toLowerCase()] ?? "";
  });
  rendered = rendered.replace(/\.md$/i, "");
  return sanitizeFilename(rendered);
}

/** Returns a unique base filename (without .md) given an existence test. */
export function makeUniqueFilename(baseName: string, exists: (fileName: string) => boolean): string {
  const clean = sanitizeFilename(baseName);
  const first = `${clean}.md`;
  if (!exists(first)) return clean;
  for (let i = 2; i <= 9999; i++) {
    const candidate = `${clean}-${i}`;
    if (!exists(`${candidate}.md`)) return candidate;
  }
  return `${clean}-${Date.now()}`;
}

/** Normalizes a vault folder path (slashes, no .., safe segments). Empty string = vault root. */
export function normalizeFolderPath(folder: string): string {
  const raw = String(folder ?? "").replace(/\\/g, "/");
  const segments = raw
    .split("/")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0 && segment !== ".");
  const safe: string[] = [];
  for (const segment of segments) {
    if (segment === "..") continue;
    const cleaned = sanitizeFilename(segment);
    if (cleaned && cleaned !== "Untitled") safe.push(cleaned);
    else if (cleaned === "Untitled") safe.push(cleaned);
  }
  return safe.join("/");
}
