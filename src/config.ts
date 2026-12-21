/**
 * ClipMark — Web to Markdown & Research Clipper
 * Central product / licensing / network configuration.
 */

export const PLUGIN_ID = "clipmark-web-clipper";
export const PLUGIN_NAME = "ClipMark - Web to Markdown Clipper";
export const PLUGIN_VERSION = "1.0.1";
export const PLUGIN_MIN_APP_VERSION = "1.5.0";
export const AUTHOR = "Ohtoson";
export const AUTHOR_URL = "https://github.com/gaiceson";

/** Gumroad product (Pro, $19 one-time lifetime license). */
export const GUMROAD_PRODUCT_PERMALINK = "clipmark-pro";
export const GUMROAD_PRODUCT_URL = `https://gaiceson.gumroad.com/l/${GUMROAD_PRODUCT_PERMALINK}`;
/**
 * Filled in after creating the Gumroad product in the task run.
 * Kept in one place so license verification and tests use the same value.
 */
export const GUMROAD_PRODUCT_ID = "JeCLNV6iPdrNDlAOojabQA==";
export const GUMROAD_VERIFY_URL = "https://api.gumroad.com/v2/licenses/verify";
export const PRO_PRICE_LABEL = "$19 one-time";

/** 7-day offline grace cache for a previously verified Pro license. */
export const OFFLINE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;
/** Re-check a stored license with Gumroad at most once every 24 hours. */
export const REVERIFY_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Optional hybrid extraction via the user's own RapidAPI key (Web Extract API). */
export const RAPIDAPI_HOST = "web-extract-api-url-to-markdown-metadata-links.p.rapidapi.com";
export const RAPIDAPI_EXTRACT_URL = `https://${RAPIDAPI_HOST}/v1/extract`;
export const RAPIDAPI_LISTING_URL = "https://rapidapi.com/ohtoson/api/web-extract-api-url-to-markdown-metadata-links";

export const DEFAULT_FOLDER = "Clippings";
export const DEFAULT_FILENAME_PATTERN = "{{date}}-{{slug}}";
export const MAX_BATCH_URLS = 50;
export const MAX_EXTRACTED_LINKS = 200;
export const MAX_OUTLINE_ITEMS = 200;
export const MAX_FRONTMATTER_DESCRIPTION = 500;

export const DEFAULT_PRO_FRONTMATTER_TEMPLATE = [
  'title: "{{title}}"',
  'source: "{{source}}"',
  'clipped_at: "{{clipped_at}}"',
  'author: "{{author}}"',
  'published: "{{published}}"',
  'description: "{{description}}"',
  'site: "{{site_name}}"',
  'reading_time: "{{reading_time}}"',
  'image: "{{image}}"',
  'tags: {{tags}}'
].join("\n");
