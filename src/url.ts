/**
 * URL validation, normalization, and URL-list parsing.
 */

const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

function stripTokenPunctuation(token: string): string {
  let value = token.trim();
  value = value.replace(/^[("'\[<]+/, "");
  // Strip common sentence punctuation around pasted URLs.
  value = value.replace(/[).,;:!?'"\]>]+$/g, "");
  // If the URL itself ends in a closing paren with a matching opening paren, keep it.
  if (token.includes("(") && value.endsWith(")") === false) {
    // handled below in normalizeUrl via no-op
  }
  return value;
}

/**
 * Accepts absolute http(s) URLs and bare host/path inputs (prepends https://).
 * Rejects other schemes, credentials-in-URL, whitespace, and malformed URLs.
 */
export function normalizeUrl(input: string): string | null {
  if (typeof input !== "string") return null;
  let value = input.trim();
  if (!value) return null;
  if (value.startsWith("<") && value.endsWith(">")) {
    value = value.slice(1, -1).trim();
  }
  value = value.replace(/^["']+|["']+$/g, "").trim();
  if (!value || /\s/.test(value)) return null;

  if (!SCHEME_RE.test(value)) {
    // A bare domain/path needs at least a dot (or localhost) before we assume https.
    const lowered = value.toLowerCase();
    if (!lowered.includes(".") && !lowered.startsWith("localhost")) return null;
    const hostPart = value.split(/[/?#]/)[0].split(":")[0];
    const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostPart) && hostPart.split(".").every((part) => Number(part) <= 255);
    const looksLikeHostname = /[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/u.test(hostPart) && /[\p{L}]/u.test(hostPart);
    const isLocalhost = /^localhost(?::\d+)?$/i.test(value.split(/[/?#]/)[0]);
    // Reject version numbers / decimal numbers like "2.5" that are not hostnames.
    if (!isIpv4 && !looksLikeHostname && !isLocalhost) return null;
    value = `https://${value}`;
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname) return null;
    if (parsed.username || parsed.password) return null;
    if (/\s/.test(parsed.hostname)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Extracts and normalizes all URLs from a pasted list / clipboard text.
 * Supports one-per-line, comma/semicolon separated, plain whitespace separated,
 * Markdown links `[text](https://…)`, and bare domains like example.com/post.
 */
export function parseUrlList(input: string): string[] {
  if (typeof input !== "string" || !input.trim()) return [];
  const found: string[] = [];
  const seen = new Set<string>();
  const push = (candidate: string): void => {
    const normalized = normalizeUrl(candidate);
    if (!normalized) return;
    // Fragments do not change the fetched page; strip them for clean, deduplicated URLs.
    const key = normalized.replace(/#.*$/, "");
    if (seen.has(key)) return;
    seen.add(key);
    found.push(key);
  };
  const pushBareSegment = (segment: string): void => {
    const tokens = segment
      .split(/[\s,;]+/)
      .map((token) => stripTokenPunctuation(token))
      .filter((token) => token.length > 0);
    for (const token of tokens) {
      // Skip words that clearly aren't host/path inputs.
      if (token.includes("/") || token.includes(".")) push(token);
    }
  };

  // Turn Markdown links [text](url) into bare URLs in place so original order is kept.
  const text = input.replace(/\[[^\]]*\]\(([^)\s]+)\)/g, (_match, url: string) => ` ${url} `);

  // Scan explicit http(s) URLs in order, processing bare tokens between them in place.
  const explicitRe = /https?:\/\/[^\s<>"'`]+/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = explicitRe.exec(text)) !== null) {
    pushBareSegment(text.slice(lastIndex, match.index));
    push(stripTokenPunctuation(match[0]));
    lastIndex = explicitRe.lastIndex;
  }
  pushBareSegment(text.slice(lastIndex));

  return found;
}

/** Returns the hostname with a leading www. removed. */
export function domainOf(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

/** True when `href` does not belong to the same site (subdomains are treated as internal). */
export function isExternalUrl(href: string, baseUrl: string): boolean {
  try {
    const target = new URL(href);
    const base = new URL(baseUrl);
    const targetHost = target.hostname.replace(/^www\./i, "").toLowerCase();
    const baseHost = base.hostname.replace(/^www\./i, "").toLowerCase();
    if (targetHost === baseHost) return false;
    if (targetHost.endsWith(`.${baseHost}`) || baseHost.endsWith(`.${targetHost}`)) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves an href against the page URL. Only http(s) and mailto links are allowed
 * in Markdown output; javascript:, data:, vbscript: and similar are rejected.
 */
export function resolveSafeUrl(href: string | null | undefined, baseUrl: string): string | null {
  if (!href) return null;
  const raw = href.trim();
  if (!raw) return null;
  const lowered = raw.toLowerCase();
  if (
    lowered.startsWith("javascript:") ||
    lowered.startsWith("data:") ||
    lowered.startsWith("vbscript:") ||
    lowered.startsWith("file:")
  ) {
    return null;
  }
  try {
    const resolved = new URL(raw, baseUrl);
    if (resolved.protocol === "http:" || resolved.protocol === "https:" || resolved.protocol === "mailto:") {
      return resolved.href;
    }
    return null;
  } catch {
    return null;
  }
}
