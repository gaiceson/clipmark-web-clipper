/**
 * Dependency-free HTML → Markdown converter built on the browser/WebView DOM.
 * Works on Obsidian desktop and mobile (no Node APIs).
 */

import { resolveSafeUrl } from "./url";

export interface MarkdownOptions {
  baseUrl?: string;
  preserveLinks?: boolean;
  includeImages?: boolean;
}

interface RenderContext {
  baseUrl: string;
  preserveLinks: boolean;
  includeImages: boolean;
}

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEMPLATE",
  "SVG",
  "CANVAS",
  "OBJECT",
  "EMBED",
  "FORM",
  "BUTTON",
  "INPUT",
  "SELECT",
  "TEXTAREA",
  "OPTION",
  "DIALOG",
  "LINK",
  "META",
  "HEAD",
  "TITLE"
]);

const BLOCK_TAGS = new Set([
  "ARTICLE",
  "SECTION",
  "DIV",
  "MAIN",
  "HEADER",
  "FOOTER",
  "ADDRESS",
  "FIGURE",
  "FIGCAPTION",
  "DETAILS",
  "SUMMARY",
  "DL",
  "DT",
  "DD",
  "CENTER",
  "FIELDSET",
  "LEGEND",
  "HGROUP"
]);

export function escapeMarkdownLinkText(text: string): string {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]");
}

export function formatLinkDestination(url: string): string {
  const clean = String(url ?? "").trim();
  if (/[\s()<>]/.test(clean)) {
    return `<${clean.replace(/>/g, "%3E").replace(/</g, "%3C")}>`;
  }
  return clean;
}

function codeSpan(text: string): string {
  const content = String(text ?? "").replace(/\r\n?/g, "\n").replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
  if (!content) return "";
  const matches = content.match(/`+/g);
  const longest = matches ? Math.max(...matches.map((run) => run.length)) : 0;
  const fence = "`".repeat(longest + 1);
  const needsPadding = content.startsWith("`") || content.endsWith("`") || content.startsWith(" ") || content.endsWith(" ");
  return needsPadding ? `${fence} ${content} ${fence}` : `${fence}${content}${fence}`;
}

function boundarySpaces(text: string): { lead: string; trail: string } {
  const leadMatch = text.match(/^\s+/);
  const trailMatch = text.match(/\s+$/);
  return {
    lead: leadMatch ? " " : "",
    trail: trailMatch ? " " : ""
  };
}

function wrapInline(marker: string, inner: string): string {
  const { lead, trail } = boundarySpaces(inner);
  const trimmed = inner.replace(/\s+/g, " ").trim();
  if (!trimmed) return lead || trail ? " " : "";
  return `${lead}${marker}${trimmed}${marker}${trail}`;
}

function getText(node: Node): string {
  return (node.textContent || "").replace(/\u00a0/g, " ");
}

function resolveForMarkdown(href: string | null, ctx: RenderContext): string | null {
  if (!href) return null;
  const raw = href.trim();
  if (!raw || raw.startsWith("#")) return null;
  return resolveSafeUrl(raw, ctx.baseUrl);
}

function renderTextNode(node: Node): string {
  // Collapse HTML whitespace (newlines, tabs, multiple spaces) to one space.
  return (node.nodeValue || "").replace(/\u00a0/g, " ").replace(/[\t\r\n\f ]+/g, " ");
}

function renderChildren(el: Node, ctx: RenderContext): string {
  let out = "";
  const children = Array.from(el.childNodes || []);
  for (const child of children) {
    out += renderNode(child, ctx);
  }
  return out;
}

function renderTable(table: Element, ctx: RenderContext): string {
  const rows = Array.from(table.querySelectorAll("tr")).filter((tr) => tr.closest("table") === table);
  if (rows.length === 0) return "";

  const matrix: string[][] = [];
  for (const row of rows) {
    const cells = Array.from(row.children).filter(
      (cell) => (cell.tagName === "TH" || cell.tagName === "TD") && cell.closest("tr") === row
    );
    if (cells.length === 0) continue;
    const rowValues = cells.map((cell) => {
      const inner = normalizeInline(renderChildren(cell, ctx));
      return inner.replace(/\|/g, "\\|").replace(/\n+/g, " ").trim();
    });
    matrix.push(rowValues);
  }
  if (matrix.length === 0) return "";
  const width = Math.max(...matrix.map((row) => row.length));
  const pad = (row: string[]): string[] => {
    const copy = row.slice();
    while (copy.length < width) copy.push("");
    return copy;
  };
  const header = pad(matrix[0]);
  const separator = Array.from({ length: width }, () => "---");
  const lines = [
    `| ${header.join(" | ")} |`,
    `| ${separator.join(" | ")} |`,
    ...matrix.slice(1).map((row) => `| ${pad(row).join(" | ")} |`)
  ];
  return `\n\n${lines.join("\n")}\n\n`;
}

function normalizeInline(text: string): string {
  return text.replace(/[ \t]+/g, " ").replace(/\n+/g, " ").trim();
}

function renderList(list: Element, ctx: RenderContext): string {
  const ordered = list.tagName === "OL";
  let index = 1;
  if (ordered) {
    const parsed = parseInt(list.getAttribute("start") || "1", 10);
    index = Number.isFinite(parsed) ? parsed : 1;
  }
  const items: string[] = [];
  const liElements = Array.from(list.children).filter((child) => child.tagName === "LI");

  for (const li of liElements) {
    const marker = ordered ? `${index}. ` : "- ";
    index += 1;
    const nested: Element[] = [];
    let content = "";
    for (const child of Array.from(li.childNodes)) {
      if (child.nodeType === 1) {
        const el = child as Element;
        if (el.tagName === "UL" || el.tagName === "OL") {
          nested.push(el);
          continue;
        }
        if (el.tagName === "P") {
          content += `\n\n${renderChildren(el, ctx)}\n\n`;
          continue;
        }
      }
      content += renderNode(child, ctx);
    }
    const rawLines = content
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => line.replace(/[ \t]+$/g, "").trim());
    while (rawLines.length > 0 && rawLines[0] === "") rawLines.shift();
    while (rawLines.length > 0 && rawLines[rawLines.length - 1] === "") rawLines.pop();
    // Collapse runs of blank lines inside a list item.
    const lines: string[] = [];
    for (const line of rawLines) {
      if (line === "" && lines.length > 0 && lines[lines.length - 1] === "") continue;
      lines.push(line);
    }
    const indent = " ".repeat(marker.length);
    let item: string;
    if (lines.length === 0) {
      item = marker.trimEnd();
    } else {
      item = marker + lines[0];
      for (let i = 1; i < lines.length; i++) {
        item += lines[i] === "" ? "\n" : `\n${indent}${lines[i]}`;
      }
    }
    for (const nestedList of nested) {
      const nestedMd = renderList(nestedList, ctx).trim();
      if (!nestedMd) continue;
      item += `\n${nestedMd
        .split("\n")
        .map((line) => `${indent}${line}`)
        .join("\n")}`;
    }
    items.push(item);
  }
  if (items.length === 0) return "";
  return `\n\n${items.join("\n")}\n\n`;
}

function renderPre(pre: Element, ctx: RenderContext): string {
  const codeEl = pre.querySelector("code") || pre;
  const className = codeEl.getAttribute("class") || pre.getAttribute("class") || "";
  const langMatch = className.match(/(?:language|lang)-([a-zA-Z0-9_+#.-]+)/);
  const lang = langMatch ? langMatch[1] : "";
  let content = getText(pre).replace(/\r\n?/g, "\n");
  content = content.replace(/^\n+/, "").replace(/\n+$/, "");
  if (!content && !lang) return "";
  const runs = content.match(/`+/g);
  const longest = runs ? Math.max(...runs.map((run) => run.length)) : 0;
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `\n\n${fence}${lang}\n${content}\n${fence}\n\n`;
}

function renderNode(node: Node, ctx: RenderContext): string {
  if (node.nodeType === 3) return renderTextNode(node);
  if (node.nodeType !== 1) return "";

  const el = node as Element;
  const tag = el.tagName.toUpperCase();
  if (SKIP_TAGS.has(tag)) return "";
  if (el.getAttribute("hidden") !== null || el.getAttribute("aria-hidden") === "true") return "";
  const style = (el.getAttribute("style") || "").toLowerCase().replace(/\s+/g, "");
  if (style.includes("display:none") || style.includes("visibility:hidden")) return "";

  if (/^H[1-6]$/.test(tag)) {
    const level = parseInt(tag.slice(1), 10);
    const text = normalizeInline(renderChildren(el, ctx));
    if (!text) return "";
    return `\n\n${"#".repeat(level)} ${text}\n\n`;
  }

  switch (tag) {
    case "P": {
      const inner = renderChildren(el, ctx).replace(/^\s+|\s+$/g, "");
      if (!inner.trim()) return "";
      return `\n\n${inner}\n\n`;
    }
    case "BR":
      return "\n";
    case "HR":
      return "\n\n---\n\n";
    case "STRONG":
    case "B":
      return wrapInline("**", renderChildren(el, ctx));
    case "EM":
    case "I":
      return wrapInline("*", renderChildren(el, ctx));
    case "DEL":
    case "S":
    case "STRIKE":
      return wrapInline("~~", renderChildren(el, ctx));
    case "MARK":
      return wrapInline("==", renderChildren(el, ctx));
    case "CODE":
      return codeSpan(getText(el));
    case "KBD":
      return codeSpan(getText(el));
    case "PRE":
      return renderPre(el, ctx);
    case "BLOCKQUOTE": {
      const inner = renderChildren(el, ctx)
        .replace(/\r\n?/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (!inner) return "";
      const quoted = inner
        .split("\n")
        .map((line) => (line.trim() === "" ? ">" : `> ${line}`))
        .join("\n");
      return `\n\n${quoted}\n\n`;
    }
    case "UL":
    case "OL":
      return renderList(el, ctx);
    case "LI":
      // A stray LI outside a list; render as a bullet.
      return `\n\n- ${normalizeInline(renderChildren(el, ctx))}\n\n`;
    case "A": {
      const rawInner = renderChildren(el, ctx);
      const { lead, trail } = boundarySpaces(rawInner);
      const inner = normalizeInline(rawInner);
      if (!ctx.preserveLinks) return inner ? `${lead}${inner}${trail}` : rawInner;
      const href = resolveForMarkdown(el.getAttribute("href"), ctx);
      if (!href) return inner ? `${lead}${inner}${trail}` : rawInner;
      const label = inner || escapeMarkdownLinkText(href);
      return `${lead}[${escapeMarkdownLinkText(label)}](${formatLinkDestination(href)})${trail}`;
    }
    case "IMG": {
      if (!ctx.includeImages) return "";
      const rawSrc = el.getAttribute("src") || el.getAttribute("data-src") || el.getAttribute("data-original");
      const src = resolveForMarkdown(rawSrc, ctx);
      if (!src || !/^https?:\/\//i.test(src)) return "";
      const width = parseInt(el.getAttribute("width") || "0", 10);
      const height = parseInt(el.getAttribute("height") || "0", 10);
      if ((width === 1 && height === 1) || (width === 0 && height === 0 && /pixel|tracking|spacer|blank\.gif/i.test(src))) {
        return "";
      }
      const alt = escapeMarkdownLinkText(el.getAttribute("alt") || "");
      return `![${alt}](${formatLinkDestination(src)})`;
    }
    case "PICTURE": {
      const img = el.querySelector("img");
      return img ? renderNode(img, ctx) : "";
    }
    case "TABLE":
      return renderTable(el, ctx);
    case "SUMMARY": {
      const text = normalizeInline(renderChildren(el, ctx));
      return text ? `\n\n**${text}**\n\n` : "";
    }
    case "IFRAME":
    case "VIDEO":
    case "AUDIO": {
      const srcRaw =
        el.getAttribute("src") ||
        el.querySelector("source")?.getAttribute("src") ||
        "";
      const src = resolveForMarkdown(srcRaw, ctx);
      if (!src || !/^https?:\/\//i.test(src)) return "";
      return `\n\n[Embedded media](${formatLinkDestination(src)})\n\n`;
    }
    case "DT": {
      const text = normalizeInline(renderChildren(el, ctx));
      return text ? `\n\n**${text}**\n\n` : "";
    }
    case "DD": {
      const inner = normalizeInline(renderChildren(el, ctx));
      return inner ? `\n\n${inner}\n\n` : "";
    }
    case "DIV":
    case "SECTION":
    case "ARTICLE":
    case "MAIN":
    case "HEADER":
    case "FOOTER":
    case "ASIDE":
    case "FIGURE":
    case "FIGCAPTION":
    case "DETAILS":
    case "ADDRESS":
    case "CENTER":
    case "FIELDSET":
    case "LEGEND":
    case "HGROUP":
      return `\n\n${renderChildren(el, ctx)}\n\n`;
    default: {
      if (BLOCK_TAGS.has(tag)) {
        return `\n\n${renderChildren(el, ctx)}\n\n`;
      }
      return renderChildren(el, ctx);
    }
  }
}

/**
 * Normalizes the rendered Markdown while keeping code-fence content intact.
 */
export function finalizeMarkdown(raw: string): string {
  const lines = String(raw ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let fence: string | null = null;
  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(`{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (fence === null) {
        fence = marker;
      } else if (marker.length >= fence.length) {
        fence = null;
      }
      out.push(line.replace(/[ \t]+$/g, ""));
      continue;
    }
    if (fence !== null) {
      out.push(line);
      continue;
    }
    // Keep leading indentation (nested lists) and collapse accidental double spaces.
    const indentMatch = line.match(/^[ \t]*/);
    const indent = indentMatch ? indentMatch[0] : "";
    const rest = line.slice(indent.length).replace(/[ \t]{2,}/g, " ").replace(/[ \t]+$/g, "");
    const cleaned = rest === "" ? "" : `${indent}${rest}`;
    if (cleaned === "" && out.length > 0 && out[out.length - 1] === "") continue;
    out.push(cleaned);
  }
  while (out.length > 0 && out[0].trim() === "") out.shift();
  while (out.length > 0 && out[out.length - 1].trim() === "") out.pop();
  if (out.length === 0) return "";
  return out.join("\n").trim() + "\n";
}

/** Converts an Element/Document subtree into clean Markdown. */
export function elementToMarkdown(root: Element | Document, options: MarkdownOptions = {}): string {
  const ctx: RenderContext = {
    baseUrl: options.baseUrl || "https://example.invalid/",
    preserveLinks: options.preserveLinks !== false,
    includeImages: options.includeImages !== false
  };
  const container = (root as Document).body || root;
  const raw = renderChildren(container, ctx);
  return finalizeMarkdown(raw);
}

/** Parses an HTML string with the provided DOMParser (defaults to the global one). */
export function parseHtml(html: string, parser?: DOMParser): Document {
  const ParserCtor = parser || (typeof DOMParser !== "undefined" ? new DOMParser() : undefined);
  if (!ParserCtor) {
    throw new Error("DOMParser is not available in this environment.");
  }
  const input = String(html ?? "");
  // Browsers wrap fragments automatically; linkedom (used in Node tests) does not.
  // Wrap anything without an <html> root so both environments behave the same.
  const source = /<html[\s>]/i.test(input)
    ? input
    : `<!doctype html><html><head></head><body>${input}</body></html>`;
  return ParserCtor.parseFromString(source, "text/html");
}

/** Convenience: HTML string → Markdown. */
export function htmlToMarkdown(html: string, options: MarkdownOptions & { parser?: DOMParser } = {}): string {
  const doc = parseHtml(html, options.parser);
  return elementToMarkdown(doc, options);
}

const NOISE_SELECTOR = [
  "script",
  "style",
  "noscript",
  "template",
  "svg",
  "canvas",
  "object",
  "embed",
  "iframe",
  "form",
  "button",
  "input",
  "select",
  "textarea",
  "dialog",
  "nav",
  "aside",
  "footer",
  "[hidden]",
  '[aria-hidden="true"]'
].join(",");

const NOISE_ROLES = new Set([
  "navigation",
  "banner",
  "contentinfo",
  "complementary",
  "search",
  "dialog",
  "alertdialog",
  "menu",
  "menubar",
  "toolbar"
]);

const NOISE_CLASS_RE =
  /(?:^|[\s_-])(ad|ads|advert|advertisement|sponsor|sponsored|promo|newsletter|subscribe|social|share|comments?|related|recommend(?:ed|ations)?|sidebar|breadcrumbs?|cookie|consent|popup|modal|menu|navbar|pagination|pager|toolbar|widget)(?:$|[\s_-])/i;

/**
 * Removes scripts, styles, navigation, sidebars, ads and similar boilerplate
 * in place. Keeps <header> inside <article>/<main> because it often holds the title.
 */
export function cleanDocument(doc: Document): void {
  const body = doc.body;
  if (!body) return;

  const removeAll = (selector: string): void => {
    const nodes = Array.from(doc.querySelectorAll(selector));
    for (const node of nodes) node.remove();
  };

  removeAll(NOISE_SELECTOR);

  // Site headers are noise; headers inside the article/main often carry the title, keep those.
  for (const header of Array.from(doc.querySelectorAll("header"))) {
    if (!header.closest("article, main")) header.remove();
  }

  for (const el of Array.from(doc.querySelectorAll("[role]"))) {
    const role = (el.getAttribute("role") || "").trim().toLowerCase();
    if (NOISE_ROLES.has(role) && !el.closest("article, main")) el.remove();
  }

  for (const el of Array.from(doc.querySelectorAll("[class], [id]"))) {
    if (!el.isConnected) continue;
    const tag = el.tagName.toUpperCase();
    if (tag === "BODY" || tag === "HTML" || tag === "ARTICLE" || tag === "MAIN") continue;
    const signature = `${el.getAttribute("class") || ""} ${el.getAttribute("id") || ""}`;
    if (!NOISE_CLASS_RE.test(signature)) continue;
    // Be conservative: keep large containers that likely hold the article.
    const textLength = (el.textContent || "").trim().length;
    const paragraphs = el.querySelectorAll("p").length;
    if (textLength > 1200 || paragraphs >= 3) continue;
    el.remove();
  }
}

function textScore(el: Element): number {
  const text = (el.textContent || "").trim();
  if (!text) return -1;
  let paragraphScore = 0;
  let linkScore = 0;

  const blocks = Array.from(el.querySelectorAll("p, pre, blockquote, li"));
  for (const block of blocks) {
    const length = (block.textContent || "").trim().length;
    if (block.tagName === "LI") {
      paragraphScore += Math.min(length, 120) * 0.35;
    } else if (length >= 20) {
      paragraphScore += length;
    } else {
      paragraphScore += length * 0.5;
    }
  }
  const anchors = Array.from(el.querySelectorAll("a"));
  for (const anchor of anchors) linkScore += (anchor.textContent || "").trim().length;

  const headings = el.querySelectorAll("h1, h2, h3").length;
  const linkDensity = linkScore / (text.length + 1);
  const tagBonus = el.tagName === "ARTICLE" ? 1.2 : el.tagName === "MAIN" ? 1.15 : 1;
  const score = (paragraphScore + headings * 80 + Math.min(text.length, 20000) * 0.25) *
    (1 - Math.min(linkDensity, 0.85)) *
    tagBonus;
  return score;
}

/**
 * Picks the main article element using lightweight Readability-style scoring.
 * Falls back to <body> when no strong candidate exists.
 */
export function selectMainContent(doc: Document): Element {
  const body = doc.body || doc.documentElement;
  if (!body) return doc.documentElement;

  const candidateSelectors = [
    "article",
    "main",
    '[role="main"]',
    '[itemprop="articleBody"]',
    ".post-content",
    ".article-content",
    ".entry-content",
    ".article-body",
    ".post-body",
    ".markdown-body",
    ".prose",
    ".content",
    "#content",
    ".post",
    ".entry"
  ];
  const candidates = new Set<Element>();
  for (const selector of candidateSelectors) {
    for (const el of Array.from(doc.querySelectorAll(selector))) {
      if (el !== body) candidates.add(el);
    }
  }

  const bodyTextLength = (body.textContent || "").trim().length;
  if (bodyTextLength === 0) return body;

  let best: Element | null = null;
  let bestScore = 0;
  for (const candidate of candidates) {
    const textLength = (candidate.textContent || "").trim().length;
    if (textLength < 40) continue;
    const score = textScore(candidate);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  if (!best) return body;

  const bestTextLength = (best.textContent || "").trim().length;
  // Use the candidate if it holds a meaningful share of the page's text.
  if (bestTextLength >= bodyTextLength * 0.3 || bestTextLength >= 600) {
    return best;
  }
  return body;
}
