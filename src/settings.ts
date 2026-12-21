/**
 * Plugin settings shape, defaults, and safe merging of persisted data.
 */

import {
  DEFAULT_FILENAME_PATTERN,
  DEFAULT_FOLDER,
  DEFAULT_PRO_FRONTMATTER_TEMPLATE
} from "./config";
import { createEmptyLicenseState, type LicenseState, type LicenseStatus } from "./license";
import type { ClipSettings } from "./types";

export type ClipMarkSettings = ClipSettings;

export const DEFAULT_SETTINGS: ClipMarkSettings = {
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

function sanitizeLicenseState(raw: unknown): LicenseState {
  const empty = createEmptyLicenseState();
  if (!raw || typeof raw !== "object") return empty;
  const value = raw as Partial<LicenseState>;
  const status: LicenseStatus = value.status === "active" ? "active" : "free";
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
  } as LicenseState;
}

export function mergeSettings(raw: unknown): ClipMarkSettings {
  const loaded = raw && typeof raw === "object" ? (raw as Partial<ClipMarkSettings>) : {};
  return {
    folder: typeof loaded.folder === "string" ? loaded.folder : DEFAULT_SETTINGS.folder,
    filenamePattern: typeof loaded.filenamePattern === "string" ? loaded.filenamePattern : DEFAULT_SETTINGS.filenamePattern,
    frontmatterTemplate:
      typeof loaded.frontmatterTemplate === "string" ? loaded.frontmatterTemplate : DEFAULT_SETTINGS.frontmatterTemplate,
    includeOutline: loaded.includeOutline !== false,
    includeLinks: loaded.includeLinks !== false,
    useRapidApi: loaded.useRapidApi === true,
    rapidApiKey: typeof loaded.rapidApiKey === "string" ? loaded.rapidApiKey : "",
    openAfterClip: loaded.openAfterClip !== false,
    license: sanitizeLicenseState(loaded.license)
  };
}
