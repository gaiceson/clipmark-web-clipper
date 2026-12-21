/*
ClipMark — Web to Markdown & Research Clipper
Built from the TypeScript source in src/ with esbuild. No minification or obfuscation.
License: MIT (see LICENSE)
*/
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ClipMarkPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");

// src/config.ts
var PLUGIN_VERSION = "1.0.0";
var GUMROAD_PRODUCT_PERMALINK = "clipmark-pro";
var GUMROAD_PRODUCT_URL = `https://gaiceson.gumroad.com/l/${GUMROAD_PRODUCT_PERMALINK}`;
var GUMROAD_PRODUCT_ID = "JeCLNV6iPdrNDlAOojabQA==";
var GUMROAD_VERIFY_URL = "https://api.gumroad.com/v2/licenses/verify";
var PRO_PRICE_LABEL = "$19 one-time";
var OFFLINE_GRACE_MS = 7 * 24 * 60 * 60 * 1e3;
var REVERIFY_INTERVAL_MS = 24 * 60 * 60 * 1e3;
var RAPIDAPI_HOST = "web-extract-api-url-to-markdown-metadata-links.p.rapidapi.com";
var RAPIDAPI_EXTRACT_URL = `https://${RAPIDAPI_HOST}/v1/extract`;
var RAPIDAPI_LISTING_URL = "https://rapidapi.com/ohtoson/api/web-extract-api-url-to-markdown-metadata-links";
var DEFAULT_FOLDER = "Clippings";
var DEFAULT_FILENAME_PATTERN = "{{date}}-{{slug}}";
var MAX_BATCH_URLS = 50;
var MAX_EXTRACTED_LINKS = 200;
var MAX_OUTLINE_ITEMS = 200;
var MAX_FRONTMATTER_DESCRIPTION = 500;
var DEFAULT_PRO_FRONTMATTER_TEMPLATE = [
  'title: "{{title}}"',
  'source: "{{source}}"',
  'clipped_at: "{{clipped_at}}"',
  'author: "{{author}}"',
  'published: "{{published}}"',
  'description: "{{description}}"',
  'site: "{{site_name}}"',
  'reading_time: "{{reading_time}}"',
  'image: "{{image}}"',
  "tags: {{tags}}"
].join("\n");

// src/filename.ts
function pad2(value) {
  return String(value).padStart(2, "0");
}
function formatDateLocal(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
function formatTimeLocal(date) {
  return `${pad2(date.getHours())}-${pad2(date.getMinutes())}`;
}
var DIACRITICS_RE = /[\u0300-\u036f]/g;
function slugify(text) {
  const input = String(text != null ? text : "").trim();
  if (!input) return "";
  let slug = input.normalize("NFKD").replace(DIACRITICS_RE, "").normalize("NFC").toLowerCase();
  slug = slug.replace(/[^\p{L}\p{N}]+/gu, "-");
  slug = slug.replace(/^-+|-+$/g, "");
  slug = Array.from(slug).slice(0, 60).join("");
  slug = slug.replace(/-+$/g, "");
  return slug;
}
var WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
function stripControlCharacters(value, replacement = " ") {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    out += code < 32 || code === 127 ? replacement : value[i];
  }
  return out;
}
function sanitizeFilename(input) {
  let value = String(input != null ? input : "").normalize("NFC");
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
function dateTimeForPattern(date) {
  const d = formatDateLocal(date);
  const t = formatTimeLocal(date);
  return { date: d, time: t, datetime: `${d}-${t}` };
}
function renderFilenamePattern(pattern, meta, date) {
  var _a, _b, _c;
  const base = pattern && pattern.trim() || "{{date}}-{{slug}}";
  const dt = dateTimeForPattern(date);
  const slug = meta.slug && meta.slug.trim() ? meta.slug.trim() : slugify(meta.title) || "clip";
  const values = {
    date: dt.date,
    time: dt.time,
    datetime: dt.datetime,
    slug,
    title: String((_a = meta.title) != null ? _a : "").trim(),
    domain: String((_b = meta.domain) != null ? _b : "").trim(),
    author: String((_c = meta.author) != null ? _c : "").trim()
  };
  let rendered = base.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, name) => {
    var _a2;
    return (_a2 = values[name.toLowerCase()]) != null ? _a2 : "";
  });
  rendered = rendered.replace(/\.md$/i, "");
  return sanitizeFilename(rendered);
}
function makeUniqueFilename(baseName, exists) {
  const clean = sanitizeFilename(baseName);
  const first = `${clean}.md`;
  if (!exists(first)) return clean;
  for (let i = 2; i <= 9999; i++) {
    const candidate = `${clean}-${i}`;
    if (!exists(`${candidate}.md`)) return candidate;
  }
  return `${clean}-${Date.now()}`;
}
function normalizeFolderPath(folder) {
  const raw = String(folder != null ? folder : "").replace(/\\/g, "/");
  const segments = raw.split("/").map((segment) => segment.trim()).filter((segment) => segment.length > 0 && segment !== ".");
  const safe = [];
  for (const segment of segments) {
    if (segment === "..") continue;
    const cleaned = sanitizeFilename(segment);
    if (cleaned && cleaned !== "Untitled") safe.push(cleaned);
    else if (cleaned === "Untitled") safe.push(cleaned);
  }
  return safe.join("/");
}

// src/url.ts
var SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
function stripTokenPunctuation(token) {
  let value = token.trim();
  value = value.replace(/^[("'<[]+/, "");
  value = value.replace(/[).,;:!?'"\]>]+$/g, "");
  if (token.includes("(") && value.endsWith(")") === false) {
  }
  return value;
}
function normalizeUrl(input) {
  if (typeof input !== "string") return null;
  let value = input.trim();
  if (!value) return null;
  if (value.startsWith("<") && value.endsWith(">")) {
    value = value.slice(1, -1).trim();
  }
  value = value.replace(/^["']+|["']+$/g, "").trim();
  if (!value || /\s/.test(value)) return null;
  if (!SCHEME_RE.test(value)) {
    const lowered = value.toLowerCase();
    if (!lowered.includes(".") && !lowered.startsWith("localhost")) return null;
    const hostPart = value.split(/[/?#]/)[0].split(":")[0];
    const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostPart) && hostPart.split(".").every((part) => Number(part) <= 255);
    const looksLikeHostname = /[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/u.test(hostPart) && /[\p{L}]/u.test(hostPart);
    const isLocalhost = /^localhost(?::\d+)?$/i.test(value.split(/[/?#]/)[0]);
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
  } catch (e) {
    return null;
  }
}
function parseUrlList(input) {
  if (typeof input !== "string" || !input.trim()) return [];
  const found = [];
  const seen = /* @__PURE__ */ new Set();
  const push = (candidate) => {
    const normalized = normalizeUrl(candidate);
    if (!normalized) return;
    const key = normalized.replace(/#.*$/, "");
    if (seen.has(key)) return;
    seen.add(key);
    found.push(key);
  };
  const pushBareSegment = (segment) => {
    const tokens = segment.split(/[\s,;]+/).map((token) => stripTokenPunctuation(token)).filter((token) => token.length > 0);
    for (const token of tokens) {
      if (token.includes("/") || token.includes(".")) push(token);
    }
  };
  const text = input.replace(/\[[^\]]*\]\(([^)\s]+)\)/g, (_match, url) => ` ${url} `);
  const explicitRe = /https?:\/\/[^\s<>"'`]+/gi;
  let lastIndex = 0;
  let match;
  while ((match = explicitRe.exec(text)) !== null) {
    pushBareSegment(text.slice(lastIndex, match.index));
    push(stripTokenPunctuation(match[0]));
    lastIndex = explicitRe.lastIndex;
  }
  pushBareSegment(text.slice(lastIndex));
  return found;
}
function domainOf(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, "").toLowerCase();
  } catch (e) {
    return "";
  }
}
function isExternalUrl(href, baseUrl) {
  try {
    const target = new URL(href);
    const base = new URL(baseUrl);
    const targetHost = target.hostname.replace(/^www\./i, "").toLowerCase();
    const baseHost = base.hostname.replace(/^www\./i, "").toLowerCase();
    if (targetHost === baseHost) return false;
    if (targetHost.endsWith(`.${baseHost}`) || baseHost.endsWith(`.${targetHost}`)) return false;
    return true;
  } catch (e) {
    return false;
  }
}
function resolveSafeUrl(href, baseUrl) {
  if (!href) return null;
  const raw = href.trim();
  if (!raw) return null;
  const lowered = raw.toLowerCase();
  if (lowered.startsWith("javascript:") || lowered.startsWith("data:") || lowered.startsWith("vbscript:") || lowered.startsWith("file:")) {
    return null;
  }
  try {
    const resolved = new URL(raw, baseUrl);
    if (resolved.protocol === "http:" || resolved.protocol === "https:" || resolved.protocol === "mailto:") {
      return resolved.href;
    }
    return null;
  } catch (e) {
    return null;
  }
}

// src/html-to-markdown.ts
var SKIP_TAGS = /* @__PURE__ */ new Set([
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
var BLOCK_TAGS = /* @__PURE__ */ new Set([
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
function escapeMarkdownLinkText(text) {
  return String(text != null ? text : "").replace(/\s+/g, " ").trim().replace(/\[/g, "\\[").replace(/\]/g, "\\]");
}
function formatLinkDestination(url) {
  const clean = String(url != null ? url : "").trim();
  if (/[\s()<>]/.test(clean)) {
    return `<${clean.replace(/>/g, "%3E").replace(/</g, "%3C")}>`;
  }
  return clean;
}
function codeSpan(text) {
  const content = String(text != null ? text : "").replace(/\r\n?/g, "\n").replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
  if (!content) return "";
  const matches = content.match(/`+/g);
  const longest = matches ? Math.max(...matches.map((run) => run.length)) : 0;
  const fence = "`".repeat(longest + 1);
  const needsPadding = content.startsWith("`") || content.endsWith("`") || content.startsWith(" ") || content.endsWith(" ");
  return needsPadding ? `${fence} ${content} ${fence}` : `${fence}${content}${fence}`;
}
function boundarySpaces(text) {
  const leadMatch = text.match(/^\s+/);
  const trailMatch = text.match(/\s+$/);
  return {
    lead: leadMatch ? " " : "",
    trail: trailMatch ? " " : ""
  };
}
function wrapInline(marker, inner) {
  const { lead, trail } = boundarySpaces(inner);
  const trimmed = inner.replace(/\s+/g, " ").trim();
  if (!trimmed) return lead || trail ? " " : "";
  return `${lead}${marker}${trimmed}${marker}${trail}`;
}
function getText(node) {
  return (node.textContent || "").replace(/\u00a0/g, " ");
}
function resolveForMarkdown(href, ctx) {
  if (!href) return null;
  const raw = href.trim();
  if (!raw || raw.startsWith("#")) return null;
  return resolveSafeUrl(raw, ctx.baseUrl);
}
function renderTextNode(node) {
  return (node.nodeValue || "").replace(/\u00a0/g, " ").replace(/[\t\r\n\f ]+/g, " ");
}
function renderChildren(el, ctx) {
  let out = "";
  const children = Array.from(el.childNodes || []);
  for (const child of children) {
    out += renderNode(child, ctx);
  }
  return out;
}
function renderTable(table, ctx) {
  const rows = Array.from(table.querySelectorAll("tr")).filter((tr) => tr.closest("table") === table);
  if (rows.length === 0) return "";
  const matrix = [];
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
  const pad = (row) => {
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
  return `

${lines.join("\n")}

`;
}
function normalizeInline(text) {
  return text.replace(/[ \t]+/g, " ").replace(/\n+/g, " ").trim();
}
function renderList(list, ctx) {
  const ordered = list.tagName === "OL";
  let index = 1;
  if (ordered) {
    const parsed = parseInt(list.getAttribute("start") || "1", 10);
    index = Number.isFinite(parsed) ? parsed : 1;
  }
  const items = [];
  const liElements = Array.from(list.children).filter((child) => child.tagName === "LI");
  for (const li of liElements) {
    const marker = ordered ? `${index}. ` : "- ";
    index += 1;
    const nested = [];
    let content = "";
    for (const child of Array.from(li.childNodes)) {
      if (child.nodeType === 1) {
        const el = child;
        if (el.tagName === "UL" || el.tagName === "OL") {
          nested.push(el);
          continue;
        }
        if (el.tagName === "P") {
          content += `

${renderChildren(el, ctx)}

`;
          continue;
        }
      }
      content += renderNode(child, ctx);
    }
    const rawLines = content.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/[ \t]+$/g, "").trim());
    while (rawLines.length > 0 && rawLines[0] === "") rawLines.shift();
    while (rawLines.length > 0 && rawLines[rawLines.length - 1] === "") rawLines.pop();
    const lines = [];
    for (const line of rawLines) {
      if (line === "" && lines.length > 0 && lines[lines.length - 1] === "") continue;
      lines.push(line);
    }
    const indent = " ".repeat(marker.length);
    let item;
    if (lines.length === 0) {
      item = marker.trimEnd();
    } else {
      item = marker + lines[0];
      for (let i = 1; i < lines.length; i++) {
        item += lines[i] === "" ? "\n" : `
${indent}${lines[i]}`;
      }
    }
    for (const nestedList of nested) {
      const nestedMd = renderList(nestedList, ctx).trim();
      if (!nestedMd) continue;
      item += `
${nestedMd.split("\n").map((line) => `${indent}${line}`).join("\n")}`;
    }
    items.push(item);
  }
  if (items.length === 0) return "";
  return `

${items.join("\n")}

`;
}
function renderPre(pre, ctx) {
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
  return `

${fence}${lang}
${content}
${fence}

`;
}
function renderNode(node, ctx) {
  var _a;
  if (node.nodeType === 3) return renderTextNode(node);
  if (node.nodeType !== 1) return "";
  const el = node;
  const tag = el.tagName.toUpperCase();
  if (SKIP_TAGS.has(tag)) return "";
  if (el.getAttribute("hidden") !== null || el.getAttribute("aria-hidden") === "true") return "";
  const style = (el.getAttribute("style") || "").toLowerCase().replace(/\s+/g, "");
  if (style.includes("display:none") || style.includes("visibility:hidden")) return "";
  if (/^H[1-6]$/.test(tag)) {
    const level = parseInt(tag.slice(1), 10);
    const text = normalizeInline(renderChildren(el, ctx));
    if (!text) return "";
    return `

${"#".repeat(level)} ${text}

`;
  }
  switch (tag) {
    case "P": {
      const inner = renderChildren(el, ctx).replace(/^\s+|\s+$/g, "");
      if (!inner.trim()) return "";
      return `

${inner}

`;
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
      const inner = renderChildren(el, ctx).replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
      if (!inner) return "";
      const quoted = inner.split("\n").map((line) => line.trim() === "" ? ">" : `> ${line}`).join("\n");
      return `

${quoted}

`;
    }
    case "UL":
    case "OL":
      return renderList(el, ctx);
    case "LI":
      return `

- ${normalizeInline(renderChildren(el, ctx))}

`;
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
      if (width === 1 && height === 1 || width === 0 && height === 0 && /pixel|tracking|spacer|blank\.gif/i.test(src)) {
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
      return text ? `

**${text}**

` : "";
    }
    case "IFRAME":
    case "VIDEO":
    case "AUDIO": {
      const srcRaw = el.getAttribute("src") || ((_a = el.querySelector("source")) == null ? void 0 : _a.getAttribute("src")) || "";
      const src = resolveForMarkdown(srcRaw, ctx);
      if (!src || !/^https?:\/\//i.test(src)) return "";
      return `

[Embedded media](${formatLinkDestination(src)})

`;
    }
    case "DT": {
      const text = normalizeInline(renderChildren(el, ctx));
      return text ? `

**${text}**

` : "";
    }
    case "DD": {
      const inner = normalizeInline(renderChildren(el, ctx));
      return inner ? `

${inner}

` : "";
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
      return `

${renderChildren(el, ctx)}

`;
    default: {
      if (BLOCK_TAGS.has(tag)) {
        return `

${renderChildren(el, ctx)}

`;
      }
      return renderChildren(el, ctx);
    }
  }
}
function finalizeMarkdown(raw) {
  const lines = String(raw != null ? raw : "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let fence = null;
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
function elementToMarkdown(root, options = {}) {
  const ctx = {
    baseUrl: options.baseUrl || "https://example.invalid/",
    preserveLinks: options.preserveLinks !== false,
    includeImages: options.includeImages !== false
  };
  const container = root.body || root;
  const raw = renderChildren(container, ctx);
  return finalizeMarkdown(raw);
}
function parseHtml(html, parser) {
  const ParserCtor = parser || (typeof DOMParser !== "undefined" ? new DOMParser() : void 0);
  if (!ParserCtor) {
    throw new Error("DOMParser is not available in this environment.");
  }
  const input = String(html != null ? html : "");
  const source = /<html[\s>]/i.test(input) ? input : `<!doctype html><html><head></head><body>${input}</body></html>`;
  return ParserCtor.parseFromString(source, "text/html");
}
var NOISE_SELECTOR = [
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
var NOISE_ROLES = /* @__PURE__ */ new Set([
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
var NOISE_CLASS_RE = /(?:^|[\s_-])(ad|ads|advert|advertisement|sponsor|sponsored|promo|newsletter|subscribe|social|share|comments?|related|recommend(?:ed|ations)?|sidebar|breadcrumbs?|cookie|consent|popup|modal|menu|navbar|pagination|pager|toolbar|widget)(?:$|[\s_-])/i;
function cleanDocument(doc) {
  const body = doc.body;
  if (!body) return;
  const removeAll = (selector) => {
    const nodes = Array.from(doc.querySelectorAll(selector));
    for (const node of nodes) node.remove();
  };
  removeAll(NOISE_SELECTOR);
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
    const textLength = (el.textContent || "").trim().length;
    const paragraphs = el.querySelectorAll("p").length;
    if (textLength > 1200 || paragraphs >= 3) continue;
    el.remove();
  }
}
function textScore(el) {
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
  const score = (paragraphScore + headings * 80 + Math.min(text.length, 2e4) * 0.25) * (1 - Math.min(linkDensity, 0.85)) * tagBonus;
  return score;
}
function selectMainContent(doc) {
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
  const candidates = /* @__PURE__ */ new Set();
  for (const selector of candidateSelectors) {
    for (const el of Array.from(doc.querySelectorAll(selector))) {
      if (el !== body) candidates.add(el);
    }
  }
  const bodyTextLength = (body.textContent || "").trim().length;
  if (bodyTextLength === 0) return body;
  let best = null;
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
  if (bestTextLength >= bodyTextLength * 0.3 || bestTextLength >= 600) {
    return best;
  }
  return body;
}

// src/extract.ts
function collapseWhitespace(value) {
  return String(value != null ? value : "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}
function readMetaMap(doc) {
  const map = /* @__PURE__ */ new Map();
  for (const meta of Array.from(doc.querySelectorAll("meta"))) {
    const key = (meta.getAttribute("property") || meta.getAttribute("name") || meta.getAttribute("itemprop") || meta.getAttribute("http-equiv") || "").trim().toLowerCase();
    if (!key) continue;
    const content = collapseWhitespace(meta.getAttribute("content") || meta.getAttribute("value") || "");
    if (!content) continue;
    const list = map.get(key) || [];
    list.push(content);
    map.set(key, list);
  }
  return map;
}
function firstMeta(metaMap, ...keys) {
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
function allMeta(metaMap, key) {
  return metaMap.get(key.toLowerCase()) || [];
}
function flattenJsonLd(value, out = []) {
  if (Array.isArray(value)) {
    for (const item of value) flattenJsonLd(item, out);
    return out;
  }
  if (value && typeof value === "object") {
    const obj = value;
    out.push(obj);
    if (obj["@graph"]) flattenJsonLd(obj["@graph"], out);
  }
  return out;
}
function readJsonLd(doc) {
  const objects = [];
  for (const script of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    const raw = (script.textContent || "").trim();
    if (!raw) continue;
    try {
      flattenJsonLd(JSON.parse(raw), objects);
    } catch (e) {
    }
  }
  return objects;
}
function jsonLdTypes(obj) {
  const value = obj["@type"];
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.filter((v) => typeof v === "string");
  return [];
}
function isArticleJsonLd(obj) {
  const types = jsonLdTypes(obj).map((t) => t.toLowerCase());
  return types.some(
    (t) => t.endsWith("article") || ["report", "socialmediaposting", "liveblogposting", "review", "howto", "blog", "webpage"].includes(t)
  );
}
function personName(value) {
  if (typeof value === "string") return collapseWhitespace(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const name = personName(item);
      if (name) return name;
    }
    return "";
  }
  if (value && typeof value === "object") {
    const obj = value;
    if (typeof obj.name === "string") return collapseWhitespace(obj.name);
    if (obj.author) return personName(obj.author);
  }
  return "";
}
function jsonLdImage(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = jsonLdImage(item);
      if (found) return found;
    }
    return "";
  }
  if (value && typeof value === "object") {
    const obj = value;
    if (typeof obj.url === "string") return obj.url.trim();
    if (typeof obj.contentUrl === "string") return obj.contentUrl.trim();
    if (typeof obj["@id"] === "string") return String(obj["@id"]).trim();
  }
  return "";
}
function normalizeDateValue(raw) {
  const value = collapseWhitespace(raw);
  if (!value) return "";
  const isoDatePrefix = value.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/);
  if (isoDatePrefix) return isoDatePrefix[1];
  const ms = Date.parse(value);
  if (Number.isFinite(ms)) {
    try {
      return new Date(ms).toISOString().slice(0, 10);
    } catch (e) {
      return value;
    }
  }
  return value;
}
function cleanAuthor(raw) {
  let value = collapseWhitespace(raw);
  value = value.replace(/^by\s+/i, "");
  value = value.replace(/^작성자\s*[:：]?\s*/, "");
  return value;
}
function cleanTitle(rawTitle, siteName, host) {
  const raw = collapseWhitespace(rawTitle);
  if (!raw) return "";
  const siteCandidates = /* @__PURE__ */ new Set();
  if (siteName) siteCandidates.add(siteName.toLowerCase());
  if (host) {
    siteCandidates.add(host.toLowerCase());
    siteCandidates.add(host.replace(/^www\./i, "").toLowerCase());
  }
  let title = raw;
  if (/\s*[|｜]\s*/.test(title)) {
    const parts = title.split(/\s*[|｜]\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      const nonSite = parts.filter((p) => !siteCandidates.has(p.toLowerCase()));
      title = nonSite.length > 0 ? nonSite[0] : parts[0];
    }
  }
  const dashParts = title.split(/\s+(?:-|–|—|::|·)\s+/).map((p) => p.trim()).filter(Boolean);
  if (dashParts.length > 1) {
    const nonSite = dashParts.filter((p) => !siteCandidates.has(p.toLowerCase()));
    if (nonSite.length > 0 && nonSite.length < dashParts.length) {
      title = nonSite.length === 1 ? nonSite[0] : nonSite.join(" - ");
    }
  }
  return title.trim() || raw;
}
function countWords(text) {
  if (!text) return 0;
  const cjkMatches = text.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const rest = text.replace(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g, " ");
  const words = rest.trim() ? rest.trim().split(/\s+/).filter(Boolean).length : 0;
  return cjkCount + words;
}
function readingTimeMinutes(wordCount, wpm = 220) {
  if (wordCount <= 0) return 1;
  return Math.max(1, Math.round(wordCount / wpm * 10) / 10);
}
function clampText(value, max) {
  const chars = Array.from(value);
  if (chars.length <= max) return value;
  return chars.slice(0, max).join("").trimEnd() + "\u2026";
}
function extractOutline(mainEl) {
  const outline = [];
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
function extractLinks(mainEl, baseUrl) {
  const links = [];
  const seen = /* @__PURE__ */ new Set();
  for (const anchor of Array.from(mainEl.querySelectorAll("a[href]"))) {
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
function extractTags(metaMap, jsonLdObjects) {
  const rawTags = [];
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
  const expanded = [];
  for (const raw of rawTags) {
    for (const piece of String(raw).split(/[,;]/)) {
      const tag = collapseWhitespace(piece).replace(/^#+/, "").trim();
      if (tag && tag.length <= 50) expanded.push(tag);
    }
  }
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const tag of expanded) {
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= 15) break;
  }
  return out;
}
function extractDocument(html, url, options = {}) {
  var _a, _b, _c, _d, _e, _f;
  const now = options.now || /* @__PURE__ */ new Date();
  const doc = parseHtml(html, options.parser);
  const metaMap = readMetaMap(doc);
  const jsonLdObjects = readJsonLd(doc);
  const warnings = [];
  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch (e) {
      return "";
    }
  })();
  const domain = domainOf(url) || host;
  const jsonLdArticle = jsonLdObjects.find((obj) => isArticleJsonLd(obj) && (obj.headline || obj.name || obj.datePublished)) || jsonLdObjects.find((obj) => typeof obj.headline === "string") || null;
  const jsonLdTitle = jsonLdArticle && typeof jsonLdArticle.headline === "string" ? collapseWhitespace(jsonLdArticle.headline) : "";
  const jsonLdSiteName = (() => {
    if (jsonLdArticle) {
      const publisher = jsonLdArticle.publisher;
      if (typeof publisher === "string") return collapseWhitespace(publisher);
      if (publisher && typeof publisher === "object") {
        const name = publisher.name;
        if (typeof name === "string") return collapseWhitespace(name);
      }
      if (Array.isArray(publisher)) return personName(publisher);
    }
    for (const obj of jsonLdObjects) {
      const types = jsonLdTypes(obj).map((t) => t.toLowerCase());
      if (types.some((t) => ["organization", "newsmediaorganization", "website", "corporation"].includes(t))) {
        if (typeof obj.name === "string" && obj.name.trim()) return collapseWhitespace(obj.name);
      }
    }
    return "";
  })();
  const siteName = firstMeta(metaMap, "og:site_name", "application-name", "twitter:site") || jsonLdSiteName || domain;
  const ogTitle = firstMeta(metaMap, "og:title", "twitter:title");
  const docTitle = (((_a = doc.querySelector("title")) == null ? void 0 : _a.textContent) || "").trim();
  const firstH1 = collapseWhitespace(((_b = doc.querySelector("h1")) == null ? void 0 : _b.textContent) || "");
  const title = collapseWhitespace(ogTitle) || jsonLdTitle || cleanTitle(docTitle, siteName, host) || firstH1 || domain || "Untitled";
  const author = cleanAuthor(
    firstMeta(metaMap, "author", "article:author", "twitter:creator", "parsely-author") || (jsonLdArticle ? personName(jsonLdArticle.author) : "") || collapseWhitespace(((_c = doc.querySelector('[rel="author"], [itemprop="author"] [itemprop="name"], [itemprop="author"]')) == null ? void 0 : _c.textContent) || "")
  );
  const publishedRaw = firstMeta(
    metaMap,
    "article:published_time",
    "datepublished",
    "date",
    "pubdate",
    "publishdate",
    "publication_date",
    "dc.date",
    "dc.date.issued"
  ) || (jsonLdArticle && typeof jsonLdArticle.datePublished === "string" ? jsonLdArticle.datePublished : "") || ((_d = doc.querySelector("time[datetime]")) == null ? void 0 : _d.getAttribute("datetime")) || "";
  const published = normalizeDateValue(publishedRaw);
  const description = clampText(
    collapseWhitespace(
      firstMeta(metaMap, "og:description", "description", "twitter:description") || (jsonLdArticle && typeof jsonLdArticle.description === "string" ? jsonLdArticle.description : "")
    ),
    MAX_FRONTMATTER_DESCRIPTION
  );
  const rawImage = firstMeta(metaMap, "og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src") || (jsonLdArticle ? jsonLdImage(jsonLdArticle.image) : "");
  const safeImage = resolveSafeUrl(rawImage, url);
  const image = safeImage && /^https?:\/\//i.test(safeImage) ? safeImage : "";
  const canonicalRaw = ((_e = doc.querySelector('link[rel="canonical"]')) == null ? void 0 : _e.getAttribute("href")) || firstMeta(metaMap, "og:url") || url;
  const canonicalSafe = resolveSafeUrl(canonicalRaw, url);
  const canonicalUrl = canonicalSafe && /^https?:\/\//i.test(canonicalSafe) ? canonicalSafe : url;
  const language = collapseWhitespace(
    ((_f = doc.documentElement) == null ? void 0 : _f.getAttribute("lang")) || firstMeta(metaMap, "content-language") || ""
  );
  const tags = extractTags(metaMap, jsonLdObjects);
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
  const metadata = {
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

// src/frontmatter.ts
function escapeYamlDoubleQuoted(value) {
  const withoutControls = stripControlCharacters(String(value != null ? value : "").replace(/\r\n?/g, "\n"), " ");
  const text = withoutControls.replace(/\s+/g, " ").trim();
  return text.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
function formatReadingTime(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return "1 min";
  const rounded = Math.round(minutes * 10) / 10;
  if (Number.isInteger(rounded)) return `${rounded} min`;
  return `${rounded} min`;
}
function yamlTagSequence(tags) {
  const unique = [];
  const seen = /* @__PURE__ */ new Set();
  for (const raw of tags || []) {
    const tag = String(raw != null ? raw : "").replace(/^#+/, "").replace(/\s+/g, " ").trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(tag);
  }
  if (unique.length === 0) return "[]";
  return `[${unique.map((tag) => `"${escapeYamlDoubleQuoted(tag)}"`).join(", ")}]`;
}
function buildPlaceholderMap(ctx) {
  var _a, _b, _c, _d;
  const { meta, date } = ctx;
  const slug = ctx.slug && ctx.slug.trim() ? ctx.slug.trim() : meta.slug || slugify(meta.title) || "clip";
  const description = Array.from(String((_a = meta.description) != null ? _a : "").replace(/\s+/g, " ").trim()).slice(0, MAX_FRONTMATTER_DESCRIPTION).join("");
  const map = {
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
    reading_time_minutes: String((_b = meta.readingTime) != null ? _b : 0),
    word_count: String((_c = meta.wordCount) != null ? _c : 0),
    words: String((_d = meta.wordCount) != null ? _d : 0),
    image: escapeYamlDoubleQuoted(meta.image),
    domain: escapeYamlDoubleQuoted(meta.domain),
    language: escapeYamlDoubleQuoted(meta.language),
    canonical: escapeYamlDoubleQuoted(meta.canonicalUrl),
    tags: yamlTagSequence(meta.tags),
    tag_list: escapeYamlDoubleQuoted((meta.tags || []).join(", "))
  };
  return map;
}
function buildBasicFrontmatter(meta) {
  return [
    "---",
    `title: "${escapeYamlDoubleQuoted(meta.title)}"`,
    `source: "${escapeYamlDoubleQuoted(meta.source)}"`,
    `clipped_at: "${escapeYamlDoubleQuoted(meta.clippedAt)}"`,
    "---"
  ].join("\n");
}
function stripFences(template) {
  const lines = template.replace(/\r\n?/g, "\n").split("\n");
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();
  if (lines.length >= 2 && lines[0].trim() === "---" && lines[lines.length - 1].trim() === "---") {
    lines.shift();
    lines.pop();
  }
  return lines.join("\n");
}
function renderFrontmatterTemplate(template, ctx) {
  const source = template && template.trim() || DEFAULT_PRO_FRONTMATTER_TEMPLATE;
  const body = stripFences(source);
  const map = buildPlaceholderMap(ctx);
  const rendered = body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, rawName) => {
    const name = rawName.toLowerCase();
    return Object.prototype.hasOwnProperty.call(map, name) ? map[name] : "";
  });
  const trimmed = rendered.trim();
  const fallback = buildBasicFrontmatter(ctx.meta);
  if (!trimmed) return fallback;
  return `---
${trimmed}
---`;
}

// src/gating.ts
var FREE_POLICY_DEFAULTS = {
  folder: DEFAULT_FOLDER,
  filenamePattern: DEFAULT_FILENAME_PATTERN
};
function resolvePolicy(settings, isPro) {
  var _a, _b, _c;
  if (!isPro) {
    return {
      folder: FREE_POLICY_DEFAULTS.folder,
      filenamePattern: FREE_POLICY_DEFAULTS.filenamePattern,
      frontmatterTemplate: null,
      includeOutline: false,
      includeLinks: false,
      useRapidApi: false,
      allowBatch: false,
      maxBatchUrls: 1,
      openAfterClip: settings.openAfterClip !== false
    };
  }
  const folder = normalizeFolderPath(settings.folder);
  const filenamePattern = String((_a = settings.filenamePattern) != null ? _a : "").trim() || DEFAULT_FILENAME_PATTERN;
  const frontmatterTemplate = String((_b = settings.frontmatterTemplate) != null ? _b : "").trim() || DEFAULT_PRO_FRONTMATTER_TEMPLATE;
  return {
    folder,
    filenamePattern,
    frontmatterTemplate,
    includeOutline: settings.includeOutline !== false,
    includeLinks: settings.includeLinks !== false,
    useRapidApi: settings.useRapidApi === true && String((_c = settings.rapidApiKey) != null ? _c : "").trim().length > 0,
    allowBatch: true,
    maxBatchUrls: MAX_BATCH_URLS,
    openAfterClip: settings.openAfterClip !== false
  };
}

// src/clipper.ts
function clampLine(value, max = 120) {
  return String(value != null ? value : "").replace(/\s+/g, " ").trim().slice(0, max);
}
function buildOutlineSection(outline) {
  if (!outline || outline.length === 0) return "";
  const baseLevel = Math.min(...outline.map((item) => item.level));
  const lines = outline.map((item) => {
    const indent = "  ".repeat(Math.max(0, Math.min(item.level - baseLevel, 5)));
    return `${indent}- ${clampLine(item.text, 200)}`;
  });
  return `## Outline

${lines.join("\n")}`;
}
function buildLinksSection(links) {
  if (!links || links.length === 0) return "";
  const seen = /* @__PURE__ */ new Set();
  const lines = [];
  for (const link of links) {
    if (!link || !link.href) continue;
    const key = link.href.replace(/#.*$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    const label = escapeMarkdownLinkText(clampLine(link.text || key, 120));
    lines.push(`- [${label}](${formatLinkDestination(link.href)})`);
  }
  if (lines.length === 0) return "";
  return `## Links

${lines.join("\n")}`;
}
function buildClipResult(url, extracted, policy, date, source = "direct", warnings = []) {
  var _a;
  const title = extracted.metadata.title || "Untitled";
  const slug = extracted.metadata.slug || slugify(title) || "clip";
  const metadata = {
    ...extracted.metadata,
    source: url,
    clippedAt: date.toISOString(),
    slug
  };
  const frontmatter = policy.frontmatterTemplate ? renderFrontmatterTemplate(policy.frontmatterTemplate, { meta: metadata, date, slug }) : buildBasicFrontmatter(metadata);
  const outlineMarkdown = policy.includeOutline ? buildOutlineSection(extracted.outline) : "";
  const linksMarkdown = policy.includeLinks ? buildLinksSection(extracted.links) : "";
  const bodyMarkdown = String((_a = extracted.markdownBody) != null ? _a : "").trim();
  const parts = [frontmatter, bodyMarkdown, outlineMarkdown, linksMarkdown].filter((part) => part && part.trim());
  const noteMarkdown = `${parts.join("\n\n").trim()}
`;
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
    warnings: [...extracted.warnings || [], ...warnings]
  };
}
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
async function clipUrl(urlInput, deps) {
  var _a, _b;
  const normalized = normalizeUrl(urlInput);
  if (!normalized) {
    return {
      ok: false,
      url: String(urlInput != null ? urlInput : ""),
      code: "invalid_url",
      error: "Enter a valid http(s) URL."
    };
  }
  const date = deps.now();
  const policy = resolvePolicy(deps.settings, deps.isPro);
  const warnings = [];
  let extracted = null;
  let source = "direct";
  if (policy.useRapidApi && deps.rapidExtract) {
    try {
      extracted = await deps.rapidExtract(normalized, String((_a = deps.settings.rapidApiKey) != null ? _a : "").trim());
      source = "rapidapi";
    } catch (error) {
      warnings.push(
        `Web Extract API failed (${errorMessage(error)}); used a direct page fetch instead.`
      );
    }
  }
  if (!extracted) {
    let response;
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
    const contentType = String((_b = response.contentType) != null ? _b : "").trim();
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
function normalizeUrlList(input) {
  if (typeof input === "string") return parseUrlList(input);
  const urls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const entry of input || []) {
    for (const parsed of parseUrlList(String(entry != null ? entry : ""))) {
      const key = parsed.replace(/#.*$/, "");
      if (seen.has(key)) continue;
      seen.add(key);
      urls.push(parsed);
    }
  }
  return urls;
}
async function clipBatch(input, deps, onProgress) {
  const urls = normalizeUrlList(input);
  if (urls.length === 0) {
    const failure = {
      ok: false,
      url: "",
      code: "no_urls",
      error: "No valid http(s) URLs were found."
    };
    return { outcomes: [failure], succeeded: [], failed: [failure] };
  }
  const policy = resolvePolicy(deps.settings, deps.isPro);
  if (urls.length > 1 && !policy.allowBatch) {
    const failure = {
      ok: false,
      url: "",
      code: "pro_required",
      error: "Batch clipping is a ClipMark Pro feature. Upgrade to ClipMark Pro ($19 lifetime) in Settings \u2192 ClipMark."
    };
    return { outcomes: [failure], succeeded: [], failed: [failure] };
  }
  const limit = policy.allowBatch ? MAX_BATCH_URLS : 1;
  if (urls.length > limit) {
    const failure = {
      ok: false,
      url: "",
      code: "too_many_urls",
      error: `ClipMark can clip up to ${limit} URLs per batch.`
    };
    return { outcomes: [failure], succeeded: [], failed: [failure] };
  }
  const outcomes = [];
  const succeeded = [];
  const failed = [];
  for (let i = 0; i < urls.length; i++) {
    onProgress == null ? void 0 : onProgress(i + 1, urls.length, urls[i]);
    const outcome = await clipUrl(urls[i], deps);
    outcomes.push(outcome);
    if (outcome.ok) succeeded.push(outcome);
    else failed.push(outcome);
  }
  return { outcomes, succeeded, failed };
}

// src/license.ts
var LICENSE_MESSAGES = {
  none: "Pro is active.",
  missing_key: "Enter your Gumroad license key to activate Pro.",
  invalid_key: "That license key was not recognized for ClipMark Pro. Check the key on your Gumroad receipt and try again.",
  product_mismatch: "That license key belongs to a different product.",
  refunded: "This purchase was refunded, so Pro is no longer active.",
  disputed: "This purchase is under dispute, so Pro is locked.",
  chargebacked: "This purchase was charged back, so Pro is locked.",
  subscription_ended: "This membership has ended, so Pro is locked.",
  subscription_failed: "This membership could not be renewed, so Pro is locked.",
  subscription_cancelled: "This membership has been cancelled, so Pro is locked.",
  network_error: "Could not reach Gumroad to verify the license. Check your connection and try again.",
  server_error: "Gumroad could not verify the license right now. Try again in a moment.",
  invalid_response: "Gumroad returned an unexpected response. Try again in a moment.",
  offline_grace_expired: "Gumroad could not be reached for more than 7 days. Connect to the internet and verify again."
};
function createEmptyLicenseState() {
  return {
    key: "",
    status: "free",
    lastVerifiedAt: 0,
    lastAttemptAt: 0,
    email: "",
    purchaseId: "",
    productName: "",
    reason: "missing_key",
    message: LICENSE_MESSAGES.missing_key,
    offline: false
  };
}
function normalizeLicenseKey(key) {
  return String(key != null ? key : "").trim().toUpperCase();
}
function buildLicenseVerifyBody(key, productId) {
  return [
    `product_id=${encodeURIComponent(productId)}`,
    `license_key=${encodeURIComponent(normalizeLicenseKey(key))}`,
    "increment_uses_count=false"
  ].join("&");
}
function parseTime(value) {
  if (value === null || value === void 0 || value === "") return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    return value < 1e12 ? value * 1e3 : value;
  }
  const ms = Date.parse(String(value));
  return Number.isFinite(ms) ? ms : null;
}
function toResult(outcome, reason, now, httpStatus, extra = {}) {
  return {
    outcome,
    reason,
    checkedAt: now,
    email: "",
    purchaseId: "",
    productName: "",
    message: LICENSE_MESSAGES[reason],
    endsAt: null,
    httpStatus,
    ...extra
  };
}
function evaluateGumroadResponse(data, httpStatus, now, expectedProductId = GUMROAD_PRODUCT_ID) {
  var _a;
  if (httpStatus === 0) {
    return toResult("network_error", "network_error", now, 0);
  }
  if (httpStatus >= 500 || httpStatus === 429) {
    const extra = {};
    if (data && typeof data === "object") {
      const message = data.message;
      if (typeof message === "string" && message.trim()) extra.message = message.trim();
    }
    return toResult("server_error", "server_error", now, httpStatus, extra);
  }
  if (httpStatus === 404) {
    const message = data && typeof data === "object" && typeof data.message === "string" ? String(data.message) : "";
    return toResult("invalid_key", "invalid_key", now, httpStatus, message ? { message } : {});
  }
  if (httpStatus >= 400) {
    return toResult("invalid_key", "invalid_key", now, httpStatus);
  }
  if (!data || typeof data !== "object") {
    return toResult("invalid_response", "invalid_response", now, httpStatus);
  }
  const payload = data;
  if (payload.success !== true) {
    if (typeof payload.message === "string" && payload.message.trim().toLowerCase().includes("does not exist")) {
      return toResult("invalid_key", "invalid_key", now, httpStatus);
    }
    if (payload.message !== void 0) {
      return toResult("invalid_key", "invalid_key", now, httpStatus, {
        message: String(payload.message)
      });
    }
    return toResult("invalid_response", "invalid_response", now, httpStatus);
  }
  const purchase = payload.purchase;
  if (!purchase || typeof purchase !== "object") {
    return toResult("invalid_response", "invalid_response", now, httpStatus);
  }
  const purchaseProductId = typeof purchase.product_id === "string" ? purchase.product_id.trim() : "";
  if (expectedProductId && purchaseProductId && purchaseProductId !== expectedProductId) {
    return toResult("invalid_key", "product_mismatch", now, httpStatus);
  }
  const baseExtra = {
    email: typeof purchase.email === "string" ? purchase.email.trim() : "",
    purchaseId: purchase.id !== void 0 && purchase.id !== null ? String(purchase.id) : "",
    productName: typeof purchase.product_name === "string" ? purchase.product_name.trim() : ""
  };
  if (purchase.refunded === true || purchase.refunded && typeof purchase.refunded === "string" && purchase.refunded !== "false") {
    return toResult("revoked", "refunded", now, httpStatus, baseExtra);
  }
  if (purchase.disputed === true) {
    return toResult("revoked", "disputed", now, httpStatus, baseExtra);
  }
  if (purchase.chargebacked === true) {
    return toResult("revoked", "chargebacked", now, httpStatus, baseExtra);
  }
  const endedAt = parseTime(purchase.subscription_ended_at);
  if (endedAt !== null && endedAt <= now) {
    return toResult("revoked", "subscription_ended", now, httpStatus, baseExtra);
  }
  const failedAt = parseTime(purchase.subscription_failed_at);
  if (failedAt !== null && failedAt <= now) {
    return toResult("revoked", "subscription_failed", now, httpStatus, baseExtra);
  }
  const cancelledAt = parseTime(purchase.subscription_cancelled_at);
  if (cancelledAt !== null && cancelledAt <= now) {
    return toResult("revoked", "subscription_cancelled", now, httpStatus, baseExtra);
  }
  const futureEnd = (_a = [endedAt, cancelledAt].filter((value) => value !== null && value > now).sort((a, b) => a - b)[0]) != null ? _a : null;
  return toResult("active", "none", now, httpStatus, {
    ...baseExtra,
    endsAt: futureEnd
  });
}
async function verifyGumroadLicense(key, fetcher, now, options = {}) {
  var _a, _b;
  const normalizedKey = normalizeLicenseKey(key);
  if (!normalizedKey) {
    return toResult("missing_key", "missing_key", now, 0);
  }
  const productId = (_a = options.productId) != null ? _a : GUMROAD_PRODUCT_ID;
  const verifyUrl = (_b = options.verifyUrl) != null ? _b : GUMROAD_VERIFY_URL;
  const request = {
    url: verifyUrl,
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: buildLicenseVerifyBody(normalizedKey, productId)
  };
  let response;
  try {
    response = await fetcher(request);
  } catch (e) {
    return toResult("network_error", "network_error", now, 0);
  }
  if (!response || typeof response.status !== "number" || response.status === 0) {
    return toResult("network_error", "network_error", now, 0);
  }
  let data = response.json;
  if (data === void 0 && typeof response.text === "string" && response.text.trim()) {
    try {
      data = JSON.parse(response.text);
    } catch (e) {
      data = void 0;
    }
  }
  if (response.status >= 500 || response.status === 429) {
    return evaluateGumroadResponse(data, response.status, now, productId);
  }
  if (response.status === 200 && data === void 0) {
    return toResult("invalid_response", "invalid_response", now, response.status);
  }
  return evaluateGumroadResponse(data, response.status, now, productId);
}
function applyLicenseVerification(previous, key, result, now) {
  const prev = previous != null ? previous : createEmptyLicenseState();
  const normalizedKey = normalizeLicenseKey(key);
  if (!normalizedKey) {
    return {
      ...createEmptyLicenseState(),
      lastAttemptAt: now
    };
  }
  if (result.outcome === "active") {
    return {
      key: normalizedKey,
      status: "active",
      lastVerifiedAt: result.checkedAt || now,
      lastAttemptAt: now,
      email: result.email || prev.email || "",
      purchaseId: result.purchaseId || prev.purchaseId || "",
      productName: result.productName || prev.productName || "",
      reason: "none",
      message: LICENSE_MESSAGES.none,
      offline: false
    };
  }
  const sameKey = prev.key === normalizedKey;
  if (result.outcome === "network_error" || result.outcome === "server_error") {
    const withinGrace = sameKey && prev.status === "active" && prev.lastVerifiedAt > 0 && now - prev.lastVerifiedAt <= OFFLINE_GRACE_MS;
    if (withinGrace) {
      return {
        ...prev,
        key: normalizedKey,
        status: "active",
        lastAttemptAt: now,
        offline: true,
        reason: result.reason,
        message: result.outcome === "network_error" ? "Could not reach Gumroad. Pro stays active during the 7-day offline grace period." : "Gumroad could not verify the license right now. Pro stays active during the 7-day offline grace period."
      };
    }
    const expiredGrace = sameKey && prev.status === "active" && prev.lastVerifiedAt > 0 && now - prev.lastVerifiedAt > OFFLINE_GRACE_MS;
    return {
      key: normalizedKey,
      status: "free",
      lastVerifiedAt: sameKey ? prev.lastVerifiedAt : 0,
      lastAttemptAt: now,
      email: "",
      purchaseId: "",
      productName: "",
      offline: false,
      reason: expiredGrace ? "offline_grace_expired" : result.reason,
      message: expiredGrace ? LICENSE_MESSAGES.offline_grace_expired : result.message
    };
  }
  return {
    key: normalizedKey,
    status: "free",
    lastVerifiedAt: sameKey ? prev.lastVerifiedAt : 0,
    lastAttemptAt: now,
    email: "",
    purchaseId: "",
    productName: "",
    offline: false,
    reason: result.reason,
    message: result.message
  };
}
function isLicenseActive(state, now) {
  if (!state || state.status !== "active") return false;
  if (!state.lastVerifiedAt || state.lastVerifiedAt <= 0) return false;
  return now - state.lastVerifiedAt <= OFFLINE_GRACE_MS;
}
function licenseGraceUntil(state) {
  if (!state.lastVerifiedAt) return 0;
  return state.lastVerifiedAt + OFFLINE_GRACE_MS;
}
function shouldReverify(state, now, intervalMs = REVERIFY_INTERVAL_MS) {
  if (!state) return false;
  if (!normalizeLicenseKey(state.key)) return false;
  if (!state.lastAttemptAt) return true;
  return now - state.lastAttemptAt >= intervalMs;
}
function describeLicenseState(state, now) {
  if (!state || !normalizeLicenseKey(state.key)) {
    return "Free \u2014 no license key saved.";
  }
  if (isLicenseActive(state, now)) {
    const who = state.email ? ` (${state.email})` : "";
    if (state.offline) {
      const until = new Date(licenseGraceUntil(state)).toISOString().slice(0, 10);
      return `Pro active \u2014 offline grace until ${until}. Reconnect to verify.`;
    }
    return `Pro active${who}. Lifetime license.`;
  }
  if (state.status === "active") {
    return `Free \u2014 offline grace expired. ${LICENSE_MESSAGES.offline_grace_expired}`;
  }
  return `Free \u2014 ${state.message || LICENSE_MESSAGES[state.reason] || LICENSE_MESSAGES.invalid_key}`;
}

// src/rapidapi.ts
function collapse(value) {
  return String(value != null ? value : "").replace(/\s+/g, " ").trim();
}
function normalizeDate(raw) {
  const value = collapse(raw);
  if (!value) return "";
  const isoDatePrefix = value.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/);
  if (isoDatePrefix) return isoDatePrefix[1];
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : value;
}
function stripInlineMarkdown(text) {
  return collapse(
    text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/(\*\*|__|~~|==|\*|_|`)/g, "")
  );
}
function parseOutlineFromMarkdown(markdown) {
  const outline = [];
  let fence = null;
  for (const line of String(markdown != null ? markdown : "").replace(/\r\n?/g, "\n").split("\n")) {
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
function parseLinksFromMarkdown(markdown, baseUrl) {
  const links = [];
  const seen = /* @__PURE__ */ new Set();
  const re = /\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;
  let match;
  while ((match = re.exec(String(markdown != null ? markdown : ""))) !== null) {
    const rawHref = match[2].replace(/[.,;:!?]+$/g, "");
    const safe = resolveSafeUrl(rawHref, baseUrl);
    if (!safe || !/^https?:\/\//i.test(safe)) continue;
    const key = safe.replace(/#.*$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    const text = collapse(match[1]).replace(/\\([[\]])/g, "$1") || key;
    links.push({
      text: text.slice(0, 120),
      href: key,
      external: isExternalUrl(key, baseUrl)
    });
    if (links.length >= MAX_EXTRACTED_LINKS) break;
  }
  return links;
}
function extractErrorMessage(data, fallback) {
  if (data && typeof data === "object") {
    const obj = data;
    const error = obj.error;
    if (error && typeof error === "object") {
      const message = error.message;
      if (typeof message === "string" && message.trim()) return message.trim();
    }
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message.trim();
  }
  return fallback;
}
async function extractWithRapidApi(url, apiKey, fetcher, now = /* @__PURE__ */ new Date(), options = {}) {
  var _a, _b, _c;
  const key = String(apiKey != null ? apiKey : "").trim();
  if (!key) throw new Error("Web Extract API key is missing.");
  const host = (_a = options.host) != null ? _a : RAPIDAPI_HOST;
  const endpoint = (_b = options.endpoint) != null ? _b : RAPIDAPI_EXTRACT_URL;
  const body = JSON.stringify({
    url,
    include_links: true,
    include_raw_meta: false,
    max_chars: 2e5
  });
  let response;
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
  let data = response == null ? void 0 : response.json;
  if (data === void 0 && typeof (response == null ? void 0 : response.text) === "string" && response.text.trim()) {
    try {
      data = JSON.parse(response.text);
    } catch (e) {
      data = void 0;
    }
  }
  if (!response || response.status < 200 || response.status >= 300) {
    const msg = extractErrorMessage(data, `HTTP ${response ? response.status : 0}`);
    throw new Error(`Web Extract API returned HTTP ${response ? response.status : 0}: ${msg}`);
  }
  if (!data || typeof data !== "object") {
    throw new Error("Web Extract API returned an unexpected response.");
  }
  const payload = data;
  if (payload.ok !== true) {
    throw new Error(`Web Extract API error: ${extractErrorMessage(payload, "unknown error")}`);
  }
  const metadataObj = payload.metadata && typeof payload.metadata === "object" ? payload.metadata : {};
  const og = metadataObj.og && typeof metadataObj.og === "object" ? metadataObj.og : {};
  const jsonLd = Array.isArray(metadataObj.json_ld) ? metadataObj.json_ld : [];
  const domain = domainOf(url) || (() => {
    try {
      return new URL(url).hostname.replace(/^www\./i, "");
    } catch (e) {
      return "";
    }
  })();
  const title = collapse(payload.title) || collapse(og.title) || collapse((_c = jsonLd[0]) == null ? void 0 : _c.headline) || domain || "Untitled";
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
  const warnings = [];
  if (markdownBody) markdownBody += "\n";
  else warnings.push("Web Extract API returned no readable article content.");
  const plainText = collapse(payload.text || markdownBody);
  const rawWordCount = Number(payload.word_count);
  const wordCount = Number.isFinite(rawWordCount) && rawWordCount > 0 ? Math.round(rawWordCount) : countWords(plainText);
  const rawReadingTime = Number(payload.reading_time_minutes);
  const readingTime = Number.isFinite(rawReadingTime) && rawReadingTime > 0 ? Math.round(rawReadingTime * 10) / 10 : readingTimeMinutes(wordCount);
  const tags = [];
  const seenTags = /* @__PURE__ */ new Set();
  const pushTag = (value) => {
    const tag = collapse(value).replace(/^#+/, "");
    if (!tag || tag.length > 50) return;
    const k = tag.toLowerCase();
    if (seenTags.has(k)) return;
    seenTags.add(k);
    tags.push(tag);
  };
  for (const obj of jsonLd) {
    if (!obj || typeof obj !== "object") continue;
    const keywords = obj.keywords;
    if (typeof keywords === "string") keywords.split(/[,;]/).forEach(pushTag);
    else if (Array.isArray(keywords)) keywords.forEach(pushTag);
  }
  for (const tagValue of [og["article:tag"], metadataObj.tags].flat()) {
    if (Array.isArray(tagValue)) tagValue.forEach(pushTag);
    else if (typeof tagValue === "string") tagValue.split(/[,;]/).forEach(pushTag);
  }
  const outline = parseOutlineFromMarkdown(markdownBody);
  const links = [];
  const seenLinks = /* @__PURE__ */ new Set();
  if (Array.isArray(payload.links)) {
    for (const item of payload.links) {
      if (!item || typeof item !== "object") continue;
      const obj = item;
      if (obj.type && obj.type !== "link") continue;
      const hrefRaw = typeof obj.href === "string" ? obj.href : "";
      const safeHref = resolveSafeUrl(hrefRaw, url);
      if (!safeHref || !/^https?:\/\//i.test(safeHref)) continue;
      const key2 = safeHref.replace(/#.*$/, "");
      if (seenLinks.has(key2)) continue;
      seenLinks.add(key2);
      const text = collapse(obj.text) || key2;
      links.push({
        text: text.slice(0, 120),
        href: key2,
        external: obj.is_external === true || isExternalUrl(key2, url)
      });
      if (links.length >= MAX_EXTRACTED_LINKS) break;
    }
  }
  if (links.length === 0) {
    links.push(...parseLinksFromMarkdown(markdownBody, url));
  }
  const slug = slugify(title) || slugify(domain) || "clip";
  const metadata = {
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

// src/settings.ts
var DEFAULT_SETTINGS = {
  folder: DEFAULT_FOLDER,
  filenamePattern: DEFAULT_FILENAME_PATTERN,
  frontmatterTemplate: DEFAULT_PRO_FRONTMATTER_TEMPLATE,
  includeOutline: true,
  includeLinks: true,
  useRapidApi: false,
  rapidApiKey: "",
  openAfterClip: true,
  license: createEmptyLicenseState()
};
function sanitizeLicenseState(raw) {
  const empty = createEmptyLicenseState();
  if (!raw || typeof raw !== "object") return empty;
  const value = raw;
  const status = value.status === "active" ? "active" : "free";
  return {
    key: typeof value.key === "string" ? value.key : "",
    status,
    lastVerifiedAt: typeof value.lastVerifiedAt === "number" && Number.isFinite(value.lastVerifiedAt) ? value.lastVerifiedAt : 0,
    lastAttemptAt: typeof value.lastAttemptAt === "number" && Number.isFinite(value.lastAttemptAt) ? value.lastAttemptAt : 0,
    email: typeof value.email === "string" ? value.email : "",
    purchaseId: typeof value.purchaseId === "string" ? value.purchaseId : "",
    productName: typeof value.productName === "string" ? value.productName : "",
    reason: typeof value.reason === "string" ? value.reason : empty.reason,
    message: typeof value.message === "string" ? value.message : empty.message,
    offline: value.offline === true
  };
}
function mergeSettings(raw) {
  const loaded = raw && typeof raw === "object" ? raw : {};
  return {
    folder: typeof loaded.folder === "string" ? loaded.folder : DEFAULT_SETTINGS.folder,
    filenamePattern: typeof loaded.filenamePattern === "string" ? loaded.filenamePattern : DEFAULT_SETTINGS.filenamePattern,
    frontmatterTemplate: typeof loaded.frontmatterTemplate === "string" ? loaded.frontmatterTemplate : DEFAULT_SETTINGS.frontmatterTemplate,
    includeOutline: loaded.includeOutline !== false,
    includeLinks: loaded.includeLinks !== false,
    useRapidApi: loaded.useRapidApi === true,
    rapidApiKey: typeof loaded.rapidApiKey === "string" ? loaded.rapidApiKey : "",
    openAfterClip: loaded.openAfterClip !== false,
    license: sanitizeLicenseState(loaded.license)
  };
}

// src/ui/modals.ts
var import_obsidian = require("obsidian");
var ClipModal = class extends import_obsidian.Modal {
  constructor(plugin, batch) {
    super(plugin.app);
    this.submitting = false;
    this.plugin = plugin;
    this.batch = batch;
  }
  onOpen() {
    const { contentEl, titleEl } = this;
    titleEl.setText(this.batch ? "Batch clip URLs" : "Clip web page");
    contentEl.addClass("clipmark-modal");
    contentEl.createEl("p", {
      cls: "clipmark-modal-desc",
      text: this.batch ? "Paste one or more web page URLs (one per line) to clip each into a Markdown note." : "Paste a web page URL to save it as a clean Markdown note."
    });
    const isPro = this.plugin.isPro();
    let input = null;
    let textarea = null;
    if (this.batch) {
      textarea = contentEl.createEl("textarea", {
        cls: "clipmark-batch-input",
        attr: {
          rows: 7,
          placeholder: "https://example.com/article-1\nhttps://example.com/article-2",
          spellcheck: "false"
        }
      });
      if (!isPro) {
        const upgrade = contentEl.createDiv({ cls: "clipmark-upgrade-note" });
        upgrade.createSpan({
          text: `Batch clipping is a ClipMark Pro feature (${PRO_PRICE_LABEL} lifetime license). Free clips one URL at a time.`
        });
        const buy = upgrade.createEl("button", { text: `Buy ClipMark Pro \u2014 ${PRO_PRICE_LABEL}` });
        buy.addEventListener("click", () => this.plugin.openGumroad());
      }
    } else {
      input = contentEl.createEl("input", {
        type: "text",
        cls: "clipmark-url-input",
        placeholder: "https://example.com/article",
        attr: { spellcheck: "false", autocomplete: "off" }
      });
    }
    const statusEl = contentEl.createDiv({ cls: "clipmark-modal-status" });
    const showStatus = (message, isError) => {
      statusEl.setText(message);
      statusEl.toggleClass("clipmark-error", isError);
    };
    const buttonRow = contentEl.createDiv({ cls: "clipmark-modal-buttons" });
    const clipButton = buttonRow.createEl("button", {
      text: this.batch ? "Clip all" : "Clip",
      cls: "mod-cta"
    });
    const cancelButton = buttonRow.createEl("button", { text: "Cancel" });
    cancelButton.addEventListener("click", () => this.close());
    const submit = async () => {
      var _a;
      if (this.submitting) return;
      const raw = this.batch ? (textarea == null ? void 0 : textarea.value) || "" : (input == null ? void 0 : input.value) || "";
      const urls = parseUrlList(raw);
      if (urls.length === 0) {
        showStatus("Enter a valid http(s) URL.", true);
        return;
      }
      this.submitting = true;
      clipButton.disabled = true;
      cancelButton.disabled = true;
      showStatus(urls.length > 1 ? `Clipping 0 of ${urls.length}\u2026` : "Clipping\u2026", false);
      try {
        const summary = await this.plugin.clipAndSave(urls, (current, total) => {
          if (total > 1) showStatus(`Clipping ${current} of ${total}\u2026`, false);
        });
        if (summary.succeeded.length > 0) {
          const message = summary.succeeded.length === 1 ? `Saved ${summary.succeeded[0].path}` : `Saved ${summary.succeeded.length} notes`;
          if (summary.failed.length === 0) {
            new import_obsidian.Notice(`ClipMark: ${message}`);
            this.close();
            return;
          }
          const partial = `${message}, failed ${summary.failed.length}: ${summary.failed[0].error}`;
          new import_obsidian.Notice(`ClipMark: ${partial}`);
          showStatus(partial, true);
        } else {
          const errorText = ((_a = summary.failed[0]) == null ? void 0 : _a.error) || "Clipping failed.";
          new import_obsidian.Notice(`ClipMark: ${errorText}`);
          showStatus(errorText, true);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        showStatus(`Clipping failed: ${message}`, true);
      } finally {
        this.submitting = false;
        clipButton.disabled = false;
        cancelButton.disabled = false;
      }
    };
    clipButton.addEventListener("click", () => void submit());
    if (input) {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          void submit();
        }
      });
      window.setTimeout(() => input == null ? void 0 : input.focus(), 0);
    }
    if (textarea) {
      textarea.addEventListener("keydown", (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          void submit();
        }
      });
      window.setTimeout(() => textarea == null ? void 0 : textarea.focus(), 0);
    }
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/settings-tab.ts
var import_obsidian2 = require("obsidian");
var ClipMarkSettingTab = class extends import_obsidian2.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  refreshDeclarative() {
    const tab = this;
    if (typeof tab.update === "function") tab.update();
    else this.display();
  }
  async resetTemplate() {
    this.plugin.settings.frontmatterTemplate = DEFAULT_PRO_FRONTMATTER_TEMPLATE;
    await this.plugin.saveSettings();
    this.refreshDeclarative();
  }
  getControlValue(key) {
    const s = this.plugin.settings;
    switch (key) {
      case "licenseKey":
        return s.license.key;
      case "folder":
        return s.folder;
      case "filenamePattern":
        return s.filenamePattern;
      case "openAfterClip":
        return s.openAfterClip !== false;
      case "frontmatterTemplate":
        return s.frontmatterTemplate;
      case "includeOutline":
        return s.includeOutline !== false;
      case "includeLinks":
        return s.includeLinks !== false;
      case "useRapidApi":
        return s.useRapidApi === true;
      case "rapidApiKey":
        return s.rapidApiKey;
      default:
        return void 0;
    }
  }
  async setControlValue(key, value) {
    const s = this.plugin.settings;
    switch (key) {
      case "licenseKey":
        s.license.key = String(value != null ? value : "").trim();
        break;
      case "folder":
        s.folder = String(value != null ? value : "");
        break;
      case "filenamePattern":
        s.filenamePattern = String(value != null ? value : "");
        break;
      case "openAfterClip":
        s.openAfterClip = value !== false;
        break;
      case "frontmatterTemplate":
        s.frontmatterTemplate = String(value != null ? value : "");
        break;
      case "includeOutline":
        s.includeOutline = value !== false;
        break;
      case "includeLinks":
        s.includeLinks = value !== false;
        break;
      case "useRapidApi":
        s.useRapidApi = value === true;
        break;
      case "rapidApiKey":
        s.rapidApiKey = String(value != null ? value : "").trim();
        break;
      default:
        break;
    }
    await this.plugin.saveSettings();
    const tab = this;
    if (typeof tab.refreshDomState === "function") tab.refreshDomState();
  }
  /**
   * Declarative settings definitions (Obsidian 1.13+): indexed by settings search
   * and rendered without the legacy display() fallback below.
   */
  getSettingDefinitions() {
    const plugin = this.plugin;
    const settings = plugin.settings;
    const isPro = plugin.isPro();
    const now = Date.now();
    const proDisabled = () => !plugin.isPro();
    return [
      {
        type: "group",
        heading: "License",
        items: [
          {
            name: "License status",
            desc: describeLicenseState(settings.license, now)
          },
          {
            name: "Verify license now",
            desc: "Check your saved license key with Gumroad.",
            action: () => {
              void plugin.verifyLicense(true);
            }
          },
          {
            name: `Buy ClipMark Pro \u2014 ${PRO_PRICE_LABEL}`,
            desc: "Opens the Gumroad checkout page in your browser.",
            action: () => plugin.openGumroad()
          },
          {
            name: "License key",
            desc: `Paste the license key from your Gumroad receipt. ClipMark Pro is a ${PRO_PRICE_LABEL} lifetime license.`,
            control: {
              type: "text",
              key: "licenseKey",
              placeholder: "XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX",
              defaultValue: ""
            }
          },
          {
            name: "Offline grace",
            desc: "A verified Pro license is cached for 7 days offline. If Gumroad cannot be reached, Pro stays active during that grace period; refunded, disputed or charged-back purchases lock immediately."
          }
        ]
      },
      {
        type: "group",
        heading: "Clipping",
        items: [
          {
            name: "Clip folder",
            desc: isPro ? "Folder where clipped notes are saved. Leave empty to save in the vault root." : `Free clips are saved to ${DEFAULT_FOLDER}. Custom folders are a Pro feature.`,
            control: {
              type: "text",
              key: "folder",
              placeholder: DEFAULT_FOLDER,
              defaultValue: DEFAULT_FOLDER,
              disabled: proDisabled
            }
          },
          {
            name: "Filename pattern",
            desc: isPro ? "Placeholders: {{date}}, {{time}}, {{datetime}}, {{slug}}, {{title}}, {{domain}}, {{author}}." : `Free uses ${DEFAULT_FILENAME_PATTERN}. Custom filename patterns are a Pro feature.`,
            control: {
              type: "text",
              key: "filenamePattern",
              placeholder: DEFAULT_FILENAME_PATTERN,
              defaultValue: DEFAULT_FILENAME_PATTERN,
              disabled: proDisabled
            }
          },
          {
            name: "Open note after clipping",
            desc: "Open the new note when a single URL is clipped.",
            control: {
              type: "toggle",
              key: "openAfterClip",
              defaultValue: true
            }
          }
        ]
      },
      {
        type: "group",
        heading: "Pro features",
        items: [
          {
            name: "Frontmatter template",
            desc: isPro ? "YAML lines for Pro clips. Put scalar placeholders in double quotes and use {{tags}} unquoted. Placeholders: {{title}}, {{source}}, {{clipped_at}}, {{date}}, {{time}}, {{slug}}, {{author}}, {{published}}, {{description}}, {{site_name}}, {{reading_time}}, {{word_count}}, {{image}}, {{domain}}, {{language}}, {{canonical}}, {{tags}}." : "Custom YAML frontmatter templates are a Pro feature. Free clips use title, source and clipped_at.",
            control: {
              type: "textarea",
              key: "frontmatterTemplate",
              placeholder: DEFAULT_PRO_FRONTMATTER_TEMPLATE,
              rows: 11,
              defaultValue: DEFAULT_PRO_FRONTMATTER_TEMPLATE,
              disabled: proDisabled
            }
          },
          {
            name: "Reset frontmatter template",
            desc: "Restore the default Pro frontmatter template.",
            action: () => {
              void this.resetTemplate();
            },
            disabled: proDisabled
          },
          {
            name: "Include outline section",
            desc: "Append a ## Outline section built from the page headings (Pro).",
            control: {
              type: "toggle",
              key: "includeOutline",
              defaultValue: true,
              disabled: proDisabled
            }
          },
          {
            name: "Include links section",
            desc: "Append a ## Links section with the links found in the article (Pro).",
            control: {
              type: "toggle",
              key: "includeLinks",
              defaultValue: true,
              disabled: proDisabled
            }
          }
        ]
      },
      {
        type: "group",
        heading: "Hybrid extraction",
        items: [
          {
            name: "Use Web Extract API for complex pages",
            desc: "Pro + optional: use your own RapidAPI key to extract JavaScript-heavy pages through Web Extract API. Requests go to web-extract-api-url-to-markdown-metadata-links.p.rapidapi.com. Its free plan includes 500 requests per month. Falls back to a direct page fetch if it fails.",
            control: {
              type: "toggle",
              key: "useRapidApi",
              defaultValue: false,
              disabled: proDisabled
            }
          },
          {
            name: "RapidAPI key",
            desc: "Your own RapidAPI key for Web Extract API. Stored locally in this plugin's data and sent only to RapidAPI when hybrid extraction is on.",
            render: (setting) => {
              setting.addText((text) => {
                text.setPlaceholder("Your RapidAPI key").setValue(plugin.settings.rapidApiKey).setDisabled(!plugin.isPro()).onChange(async (value) => {
                  plugin.settings.rapidApiKey = value.trim();
                  await plugin.saveSettings();
                });
                text.inputEl.type = "password";
                text.inputEl.setAttribute("autocomplete", "off");
                text.inputEl.setAttribute("spellcheck", "false");
              });
            }
          },
          {
            name: "Open Web Extract API listing",
            desc: "Opens the RapidAPI listing for Web Extract API.",
            action: () => {
              window.open(RAPIDAPI_LISTING_URL, "_blank", "noopener,noreferrer");
            }
          }
        ]
      },
      {
        type: "group",
        heading: "About",
        items: [
          {
            name: "Free vs Pro",
            desc: `Free (MIT): single-URL clipping, basic frontmatter (title, source, clipped_at), unlimited conversions. Pro (${PRO_PRICE_LABEL} lifetime license via Gumroad): batch clipping up to 50 URLs, advanced metadata (OGP, JSON-LD, author, published date, description, reading time), outline and links sections, custom frontmatter template, custom folder and filename pattern, and the optional Web Extract API bridge.`
          },
          {
            name: "Network use",
            desc: "ClipMark fetches the page URL you enter with Obsidian's requestUrl. If you save a license key, it calls api.gumroad.com to verify the license (at most once every 24 hours). If you enable hybrid extraction, it sends the URL and your RapidAPI key to RapidAPI. ClipMark has no telemetry and no dynamic ads."
          }
        ]
      }
    ];
  }
  /** Legacy fallback for Obsidian versions older than 1.13. */
  display() {
    const { containerEl } = this;
    const plugin = this.plugin;
    const settings = plugin.settings;
    const isPro = plugin.isPro();
    const now = Date.now();
    containerEl.empty();
    containerEl.addClass("clipmark-settings");
    new import_obsidian2.Setting(containerEl).setName("License").setHeading();
    const statusSetting = new import_obsidian2.Setting(containerEl).setName("License status").setDesc(describeLicenseState(settings.license, now));
    statusSetting.addButton(
      (button) => button.setButtonText("Verify now").onClick(async () => {
        await plugin.verifyLicense(true);
      })
    );
    statusSetting.addButton(
      (button) => button.setButtonText(`Buy Pro \u2014 ${PRO_PRICE_LABEL}`).setCta().onClick(() => plugin.openGumroad())
    );
    new import_obsidian2.Setting(containerEl).setName("License key").setDesc(
      `Paste the license key from your Gumroad receipt. ClipMark Pro is a ${PRO_PRICE_LABEL} lifetime license.`
    ).addText((text) => {
      text.setPlaceholder("XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX").setValue(settings.license.key).onChange(async (value) => {
        settings.license.key = value.trim();
        await plugin.saveSettings();
      });
      text.inputEl.addClass("clipmark-license-input");
      text.inputEl.setAttribute("autocomplete", "off");
      text.inputEl.setAttribute("spellcheck", "false");
    }).addButton(
      (button) => button.setButtonText("Verify").onClick(async () => {
        await plugin.verifyLicense(true);
      })
    );
    containerEl.createEl("p", {
      cls: "clipmark-setting-note",
      text: "A verified Pro license is cached for 7 days offline. If Gumroad cannot be reached, Pro stays active during that grace period; refunded, disputed or charged-back purchases lock immediately."
    });
    new import_obsidian2.Setting(containerEl).setName("Clipping").setHeading();
    new import_obsidian2.Setting(containerEl).setName("Clip folder").setDesc(
      isPro ? "Folder where clipped notes are saved. Leave empty to save in the vault root." : `Free clips are saved to ${DEFAULT_FOLDER}. Custom folders are a Pro feature.`
    ).addText((text) => {
      text.setPlaceholder(DEFAULT_FOLDER).setValue(settings.folder).setDisabled(!isPro).onChange(async (value) => {
        settings.folder = value;
        await plugin.saveSettings();
      });
    });
    new import_obsidian2.Setting(containerEl).setName("Filename pattern").setDesc(
      isPro ? "Placeholders: {{date}}, {{time}}, {{datetime}}, {{slug}}, {{title}}, {{domain}}, {{author}}." : `Free uses ${DEFAULT_FILENAME_PATTERN}. Custom filename patterns are a Pro feature.`
    ).addText((text) => {
      text.setPlaceholder(DEFAULT_FILENAME_PATTERN).setValue(settings.filenamePattern).setDisabled(!isPro).onChange(async (value) => {
        settings.filenamePattern = value;
        await plugin.saveSettings();
      });
    });
    new import_obsidian2.Setting(containerEl).setName("Open note after clipping").setDesc("Open the new note when a single URL is clipped.").addToggle(
      (toggle) => toggle.setValue(settings.openAfterClip !== false).onChange(async (value) => {
        settings.openAfterClip = value;
        await plugin.saveSettings();
      })
    );
    new import_obsidian2.Setting(containerEl).setName("Pro features").setHeading();
    new import_obsidian2.Setting(containerEl).setName("Frontmatter template").setDesc(
      isPro ? "YAML lines for Pro clips. Put scalar placeholders in double quotes and use {{tags}} unquoted. Placeholders: {{title}}, {{source}}, {{clipped_at}}, {{date}}, {{time}}, {{slug}}, {{author}}, {{published}}, {{description}}, {{site_name}}, {{reading_time}}, {{word_count}}, {{image}}, {{domain}}, {{language}}, {{canonical}}, {{tags}}." : "Custom YAML frontmatter templates are a Pro feature. Free clips use title, source and clipped_at."
    ).addTextArea((text) => {
      text.setPlaceholder(DEFAULT_PRO_FRONTMATTER_TEMPLATE).setValue(settings.frontmatterTemplate).setDisabled(!isPro).onChange(async (value) => {
        settings.frontmatterTemplate = value;
        await plugin.saveSettings();
      });
      text.inputEl.rows = 11;
      text.inputEl.cols = 42;
      text.inputEl.addClass("clipmark-template-input");
      text.inputEl.setAttribute("spellcheck", "false");
    }).addButton(
      (button) => button.setButtonText("Reset template").setDisabled(!isPro).onClick(async () => {
        settings.frontmatterTemplate = DEFAULT_PRO_FRONTMATTER_TEMPLATE;
        await plugin.saveSettings();
        this.display();
      })
    );
    new import_obsidian2.Setting(containerEl).setName("Include outline section").setDesc("Append a ## Outline section built from the page headings (Pro).").addToggle(
      (toggle) => toggle.setValue(settings.includeOutline !== false).setDisabled(!isPro).onChange(async (value) => {
        settings.includeOutline = value;
        await plugin.saveSettings();
      })
    );
    new import_obsidian2.Setting(containerEl).setName("Include links section").setDesc("Append a ## Links section with the links found in the article (Pro).").addToggle(
      (toggle) => toggle.setValue(settings.includeLinks !== false).setDisabled(!isPro).onChange(async (value) => {
        settings.includeLinks = value;
        await plugin.saveSettings();
      })
    );
    new import_obsidian2.Setting(containerEl).setName("Hybrid extraction").setHeading();
    new import_obsidian2.Setting(containerEl).setName("Use Web Extract API for complex pages").setDesc(
      "Pro + optional: use your own RapidAPI key to extract JavaScript-heavy pages through Web Extract API. Requests go to web-extract-api-url-to-markdown-metadata-links.p.rapidapi.com. Its free plan includes 500 requests per month. Falls back to a direct page fetch if it fails."
    ).addToggle(
      (toggle) => toggle.setValue(settings.useRapidApi === true).setDisabled(!isPro).onChange(async (value) => {
        settings.useRapidApi = value;
        await plugin.saveSettings();
      })
    );
    new import_obsidian2.Setting(containerEl).setName("RapidAPI key").setDesc(
      "Your own RapidAPI key for Web Extract API. Stored locally in this plugin's data and sent only to RapidAPI when hybrid extraction is on."
    ).addText((text) => {
      text.setPlaceholder("Your RapidAPI key").setValue(settings.rapidApiKey).setDisabled(!isPro).onChange(async (value) => {
        settings.rapidApiKey = value.trim();
        await plugin.saveSettings();
      });
      text.inputEl.type = "password";
      text.inputEl.setAttribute("autocomplete", "off");
      text.inputEl.setAttribute("spellcheck", "false");
    }).addButton(
      (button) => button.setButtonText("Open RapidAPI listing").onClick(() => {
        window.open(RAPIDAPI_LISTING_URL, "_blank", "noopener,noreferrer");
      })
    );
    containerEl.createEl("p", {
      cls: "clipmark-setting-note",
      text: `Free (MIT): single-URL clipping, basic frontmatter (title, source, clipped_at), unlimited conversions. Pro (${PRO_PRICE_LABEL} lifetime license via Gumroad): batch clipping up to 50 URLs, advanced metadata (OGP, JSON-LD, author, published date, description, reading time), outline and links sections, custom frontmatter template, custom folder and filename pattern, and the optional Web Extract API bridge.`
    });
    containerEl.createEl("p", {
      cls: "clipmark-setting-note",
      text: "Network use: ClipMark fetches the page URL you enter with Obsidian's requestUrl. If you save a license key, it calls api.gumroad.com to verify the license (at most once every 24 hours). If you enable hybrid extraction, it sends the URL and your RapidAPI key to RapidAPI. ClipMark has no telemetry and no dynamic ads."
    });
  }
};

// src/vault-writer.ts
async function ensureFolder(vault, folder) {
  const normalized = normalizeFolderPath(folder);
  if (!normalized) return;
  const segments = normalized.split("/");
  let current = "";
  for (const segment of segments) {
    current = current ? `${current}/${segment}` : segment;
    if (vault.getAbstractFileByPath(current)) continue;
    try {
      await vault.createFolder(current);
    } catch (error) {
      if (!vault.getAbstractFileByPath(current)) throw error;
    }
  }
}
function joinVaultPath(folder, fileName) {
  const normalized = normalizeFolderPath(folder);
  const name = fileName.endsWith(".md") ? fileName : `${fileName}.md`;
  return normalized ? `${normalized}/${name}` : name;
}
async function writeClipNote(vault, folder, baseName, content) {
  const normalizedFolder = normalizeFolderPath(folder);
  await ensureFolder(vault, normalizedFolder);
  const exists = (fileName) => vault.getAbstractFileByPath(joinVaultPath(normalizedFolder, fileName)) !== null && vault.getAbstractFileByPath(joinVaultPath(normalizedFolder, fileName)) !== void 0;
  const uniqueBase = makeUniqueFilename(baseName, exists);
  const path = joinVaultPath(normalizedFolder, uniqueBase);
  const created = await vault.create(path, content);
  return { path: created && created.path ? created.path : path, baseName: uniqueBase };
}

// src/main.ts
var ClipMarkPlugin = class extends import_obsidian3.Plugin {
  constructor() {
    super(...arguments);
    this.settingTab = null;
    this.licenseFetcher = async (request) => {
      try {
        const response = await (0, import_obsidian3.requestUrl)({
          url: request.url,
          method: request.method,
          headers: request.headers,
          body: request.body,
          throw: false
        });
        let json = void 0;
        try {
          json = JSON.parse(response.text);
        } catch (e) {
          json = void 0;
        }
        return { status: response.status, text: response.text, json };
      } catch (e) {
        return { status: 0 };
      }
    };
  }
  async onload() {
    await this.loadSettings();
    this.settingTab = new ClipMarkSettingTab(this.app, this);
    this.addSettingTab(this.settingTab);
    this.addRibbonIcon("scissors", "ClipMark: clip web page", () => {
      new ClipModal(this, false).open();
    });
    this.addCommand({
      id: "clip-web-page",
      name: "Clip web page from URL",
      callback: () => {
        new ClipModal(this, false).open();
      }
    });
    this.addCommand({
      id: "batch-clip-urls",
      name: "Batch clip URLs",
      callback: () => {
        new ClipModal(this, true).open();
      }
    });
    this.addCommand({
      id: "clip-from-clipboard",
      name: "Clip URL from clipboard",
      callback: () => {
        void this.clipFromClipboard();
      }
    });
    this.addCommand({
      id: "verify-pro-license",
      name: "Verify Pro license",
      callback: () => {
        void this.verifyLicense(true);
      }
    });
    this.registerInterval(
      window.setInterval(() => {
        void this.maybeReverifyLicense();
      }, 60 * 60 * 1e3)
    );
    this.app.workspace.onLayoutReady(() => {
      void this.maybeReverifyLicense();
    });
  }
  async loadSettings() {
    this.settings = mergeSettings(await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  isPro() {
    return isLicenseActive(this.settings.license, Date.now());
  }
  openGumroad() {
    window.open(GUMROAD_PRODUCT_URL, "_blank", "noopener,noreferrer");
  }
  async verifyLicense(manual = false) {
    const key = this.settings.license.key;
    if (!key.trim()) {
      if (manual) new import_obsidian3.Notice("ClipMark: enter your Gumroad license key first.");
      return false;
    }
    const now = Date.now();
    const result = await verifyGumroadLicense(key, this.licenseFetcher, now, {
      productId: GUMROAD_PRODUCT_ID,
      verifyUrl: GUMROAD_VERIFY_URL
    });
    this.settings.license = applyLicenseVerification(this.settings.license, key, result, now);
    await this.saveSettings();
    const tab = this.settingTab;
    if (tab) {
      if (typeof tab.update === "function") tab.update();
      else if (typeof tab.display === "function") tab.display();
    }
    if (manual) {
      if (this.isPro()) {
        new import_obsidian3.Notice(
          this.settings.license.offline ? "ClipMark: Gumroad could not be reached. Pro stays active during the 7-day offline grace period." : "ClipMark Pro is active. Thank you!"
        );
      } else {
        new import_obsidian3.Notice(`ClipMark: ${describeLicenseState(this.settings.license, now)}`);
      }
    }
    return this.isPro();
  }
  async maybeReverifyLicense() {
    const now = Date.now();
    if (shouldReverify(this.settings.license, now)) {
      await this.verifyLicense(false);
    }
  }
  async fetchPage(url) {
    const response = await (0, import_obsidian3.requestUrl)({
      url,
      method: "GET",
      headers: {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.1",
        "User-Agent": `Mozilla/5.0 (compatible; ClipMark/${PLUGIN_VERSION}; +https://github.com/gaiceson/clipmark-web-clipper)`
      },
      throw: false
    });
    const headers = response.headers || {};
    const contentType = headers["content-type"] || headers["Content-Type"] || "";
    return { status: response.status, text: response.text || "", contentType };
  }
  async rapidExtract(url, apiKey) {
    return extractWithRapidApi(
      url,
      apiKey,
      async (request) => {
        const response = await (0, import_obsidian3.requestUrl)({
          url: request.url,
          method: request.method,
          headers: request.headers,
          body: request.body,
          throw: false
        });
        let json = void 0;
        try {
          json = JSON.parse(response.text);
        } catch (e) {
          json = void 0;
        }
        return { status: response.status, text: response.text, json };
      },
      /* @__PURE__ */ new Date()
    );
  }
  async clipAndSave(urls, onProgress) {
    const deps = {
      fetchPage: (url) => this.fetchPage(url),
      rapidExtract: (url, apiKey) => this.rapidExtract(url, apiKey),
      now: () => /* @__PURE__ */ new Date(),
      isPro: this.isPro(),
      settings: this.settings
    };
    const batch = await clipBatch(urls, deps, onProgress);
    const succeeded = [];
    const failed = [];
    for (const outcome of batch.outcomes) {
      if (!outcome.ok) {
        failed.push({ url: outcome.url, code: outcome.code, error: outcome.error });
        continue;
      }
      try {
        const written = await writeClipNote(
          this.app.vault,
          outcome.result.folder,
          outcome.result.fileName,
          outcome.result.noteMarkdown
        );
        succeeded.push({ url: outcome.url, path: written.path });
        if (outcome.result.warnings.length > 0) {
          new import_obsidian3.Notice(`ClipMark: ${outcome.result.warnings[0]}`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failed.push({
          url: outcome.url,
          code: "write_error",
          error: `Could not save the note: ${message}`
        });
      }
    }
    if (succeeded.length === 1 && this.settings.openAfterClip !== false) {
      const file = this.app.vault.getAbstractFileByPath(succeeded[0].path);
      if (file instanceof import_obsidian3.TFile) {
        try {
          await this.app.workspace.getLeaf(false).openFile(file);
        } catch (e) {
        }
      }
    }
    return { succeeded, failed };
  }
  async clipFromClipboard() {
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch (e) {
      new import_obsidian3.Notice('ClipMark: could not read the clipboard. Use "Clip web page from URL" instead.');
      return;
    }
    const urls = parseUrlList(text);
    if (urls.length === 0) {
      new import_obsidian3.Notice("ClipMark: no valid URL found on the clipboard.");
      return;
    }
    const summary = await this.clipAndSave(urls);
    if (summary.failed.length > 0) {
      new import_obsidian3.Notice(`ClipMark: ${summary.failed[0].error}`);
      return;
    }
    if (summary.succeeded.length === 1) {
      new import_obsidian3.Notice(`ClipMark: saved ${summary.succeeded[0].path}`);
    } else if (summary.succeeded.length > 1) {
      new import_obsidian3.Notice(`ClipMark: saved ${summary.succeeded.length} notes.`);
    }
  }
};
