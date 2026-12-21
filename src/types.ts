/**
 * Shared types for ClipMark.
 */

import type { LicenseState } from "./license";

export interface OutlineItem {
  level: number;
  text: string;
}

export interface ExtractedLink {
  text: string;
  href: string;
  external: boolean;
}

export interface ClippedMetadata {
  title: string;
  source: string;
  clippedAt: string;
  siteName: string;
  author: string;
  published: string;
  description: string;
  image: string;
  readingTime: number;
  wordCount: number;
  language: string;
  canonicalUrl: string;
  domain: string;
  slug: string;
  tags: string[];
}

export interface ExtractedDocument {
  metadata: ClippedMetadata;
  markdownBody: string;
  outline: OutlineItem[];
  links: ExtractedLink[];
  warnings: string[];
}

export interface ClipResult {
  url: string;
  fileName: string;
  folder: string;
  noteMarkdown: string;
  metadata: ClippedMetadata;
  bodyMarkdown: string;
  outlineMarkdown: string;
  linksMarkdown: string;
  source: "direct" | "rapidapi";
  warnings: string[];
}

export interface ClipSettings {
  folder: string;
  filenamePattern: string;
  frontmatterTemplate: string;
  includeOutline: boolean;
  includeLinks: boolean;
  useRapidApi: boolean;
  rapidApiKey: string;
  openAfterClip: boolean;
  license: LicenseState;
}

export interface SavedClip {
  url: string;
  path: string;
}

export interface FailedClip {
  url: string;
  code: string;
  error: string;
}

export interface ClipAndSaveSummary {
  succeeded: SavedClip[];
  failed: FailedClip[];
}
