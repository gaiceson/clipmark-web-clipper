/**
 * Vault writing helpers: safe folder creation + unique filename resolution.
 * Uses a minimal Vault interface so it can be unit-tested without Obsidian.
 */

import { makeUniqueFilename, normalizeFolderPath } from "./filename";

export interface VaultPathFile {
  path?: string;
}

export interface VaultLike {
  getAbstractFileByPath(path: string): unknown;
  createFolder(path: string): Promise<unknown>;
  create(path: string, data: string): Promise<VaultPathFile>;
}

export async function ensureFolder(vault: VaultLike, folder: string): Promise<void> {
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
      // If another call created it concurrently, re-check before failing.
      if (!vault.getAbstractFileByPath(current)) throw error;
    }
  }
}

export function joinVaultPath(folder: string, fileName: string): string {
  const normalized = normalizeFolderPath(folder);
  const name = fileName.endsWith(".md") ? fileName : `${fileName}.md`;
  return normalized ? `${normalized}/${name}` : name;
}

export async function writeClipNote(
  vault: VaultLike,
  folder: string,
  baseName: string,
  content: string
): Promise<{ path: string; baseName: string }> {
  const normalizedFolder = normalizeFolderPath(folder);
  await ensureFolder(vault, normalizedFolder);
  const exists = (fileName: string): boolean =>
    vault.getAbstractFileByPath(joinVaultPath(normalizedFolder, fileName)) !== null &&
    vault.getAbstractFileByPath(joinVaultPath(normalizedFolder, fileName)) !== undefined;
  const uniqueBase = makeUniqueFilename(baseName, exists);
  const path = joinVaultPath(normalizedFolder, uniqueBase);
  const created = await vault.create(path, content);
  return { path: created && created.path ? created.path : path, baseName: uniqueBase };
}
