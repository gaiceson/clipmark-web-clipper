import { describe, expect, it, vi } from "vitest";
import {
  ensureFolder,
  joinVaultPath,
  writeClipNote,
  type VaultLike,
  type VaultPathFile
} from "../src/vault-writer";

class FakeVault implements VaultLike {
  folders = new Set<string>();
  files = new Map<string, string>();
  createFolderCalls: string[] = [];

  getAbstractFileByPath(path: string): unknown {
    if (this.folders.has(path)) return { path, type: "folder" };
    if (this.files.has(path)) return { path, type: "file" };
    return null;
  }

  async createFolder(path: string): Promise<unknown> {
    this.createFolderCalls.push(path);
    if (this.folders.has(path)) throw new Error("Folder already exists");
    this.folders.add(path);
    return { path };
  }

  async create(path: string, data: string): Promise<VaultPathFile> {
    if (this.files.has(path)) throw new Error("File already exists");
    this.files.set(path, data);
    return { path };
  }
}

describe("joinVaultPath", () => {
  it("joins normalized folder and .md name", () => {
    expect(joinVaultPath("Clippings", "note")).toBe("Clippings/note.md");
    expect(joinVaultPath("/Clippings//Sub/", "note.md")).toBe("Clippings/Sub/note.md");
    expect(joinVaultPath("", "note")).toBe("note.md");
  });
});

describe("ensureFolder", () => {
  it("creates nested folders one segment at a time and skips existing ones", async () => {
    const vault = new FakeVault();
    await ensureFolder(vault, "Clippings/Research/Web");
    expect(vault.createFolderCalls).toEqual(["Clippings", "Clippings/Research", "Clippings/Research/Web"]);
    await ensureFolder(vault, "Clippings/Research/Web/New");
    expect(vault.createFolderCalls).toEqual([
      "Clippings",
      "Clippings/Research",
      "Clippings/Research/Web",
      "Clippings/Research/Web/New"
    ]);
  });

  it("does nothing for an empty folder", async () => {
    const vault = new FakeVault();
    await ensureFolder(vault, "");
    expect(vault.createFolderCalls).toEqual([]);
  });

  it("rethrows when createFolder fails and the folder still does not exist", async () => {
    const vault: VaultLike = {
      getAbstractFileByPath: () => null,
      createFolder: vi.fn(async () => {
        throw new Error("permission denied");
      }),
      create: vi.fn()
    };
    await expect(ensureFolder(vault, "A")).rejects.toThrow("permission denied");
  });
});

describe("writeClipNote", () => {
  it("creates the folder, writes the note and returns the path", async () => {
    const vault = new FakeVault();
    const written = await writeClipNote(vault, "Research", "2026-12-21-test", "content");
    expect(written).toEqual({ path: "Research/2026-12-21-test.md", baseName: "2026-12-21-test" });
    expect(vault.files.get("Research/2026-12-21-test.md")).toBe("content");
  });

  it("avoids overwriting by appending -2, -3, ...", async () => {
    const vault = new FakeVault();
    await writeClipNote(vault, "Clippings", "note", "first");
    const second = await writeClipNote(vault, "Clippings", "note", "second");
    const third = await writeClipNote(vault, "Clippings", "note", "third");
    expect(second.path).toBe("Clippings/note-2.md");
    expect(third.path).toBe("Clippings/note-3.md");
    expect(vault.files.get("Clippings/note.md")).toBe("first");
    expect(vault.files.get("Clippings/note-2.md")).toBe("second");
    expect(vault.files.get("Clippings/note-3.md")).toBe("third");
  });

  it("writes to the vault root when folder is empty and sanitizes the base name", async () => {
    const vault = new FakeVault();
    const written = await writeClipNote(vault, "", "a/b:c", "root note");
    expect(written.path).toBe("a b c.md");
    expect(vault.folders.size).toBe(0);
  });
});
