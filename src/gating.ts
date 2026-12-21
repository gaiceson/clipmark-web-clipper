/**
 * Free vs Pro feature gating. All gating decisions live here so they are easy to test.
 */

import {
  DEFAULT_FILENAME_PATTERN,
  DEFAULT_FOLDER,
  DEFAULT_PRO_FRONTMATTER_TEMPLATE,
  MAX_BATCH_URLS
} from "./config";
import { normalizeFolderPath } from "./filename";
import type { ClipSettings } from "./types";

export interface EffectivePolicy {
  folder: string;
  filenamePattern: string;
  /** null = Free basic frontmatter (title, source, clipped_at only). */
  frontmatterTemplate: string | null;
  includeOutline: boolean;
  includeLinks: boolean;
  useRapidApi: boolean;
  allowBatch: boolean;
  maxBatchUrls: number;
  openAfterClip: boolean;
}

export const FREE_POLICY_DEFAULTS = {
  folder: DEFAULT_FOLDER,
  filenamePattern: DEFAULT_FILENAME_PATTERN
} as const;

/**
 * Free:
 *  - single URL clipping, unlimited conversions
 *  - basic frontmatter (title, source, clipped_at)
 *  - fixed Clippings folder and {{date}}-{{slug}} filename
 * Pro:
 *  - batch clipping (up to MAX_BATCH_URLS per run)
 *  - advanced metadata + outline & links sections
 *  - custom frontmatter template, folder and filename pattern
 *  - optional hybrid Web Extract API through the user's RapidAPI key
 */
export function resolvePolicy(settings: ClipSettings, isPro: boolean): EffectivePolicy {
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
  const filenamePattern = String(settings.filenamePattern ?? "").trim() || DEFAULT_FILENAME_PATTERN;
  const frontmatterTemplate =
    String(settings.frontmatterTemplate ?? "").trim() || DEFAULT_PRO_FRONTMATTER_TEMPLATE;
  return {
    folder,
    filenamePattern,
    frontmatterTemplate,
    includeOutline: settings.includeOutline !== false,
    includeLinks: settings.includeLinks !== false,
    useRapidApi: settings.useRapidApi === true && String(settings.rapidApiKey ?? "").trim().length > 0,
    allowBatch: true,
    maxBatchUrls: MAX_BATCH_URLS,
    openAfterClip: settings.openAfterClip !== false
  };
}
