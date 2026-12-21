#!/usr/bin/env node
/**
 * Smoke test for the built main.js bundle.
 * Stubs the `obsidian` module and runs the actual compiled plugin (onload + clipAndSave)
 * for both Free and Pro modes against fixture HTML, then verifies the generated notes.
 */
const Module = require("node:module");
const path = require("node:path");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { DOMParser } = require("linkedom");

class Plugin {
  constructor(app, manifest) { this.app = app; this.manifest = manifest; }
  addSettingTab(tab) { this.settingTabInstance = tab; }
  addRibbonIcon() {}
  addCommand(command) { (this.commands = this.commands || []).push(command); }
  registerInterval(id) { clearInterval(id); return id; }
  async loadData() { return null; }
  async saveData() {}
}
class Notice { constructor(message) { Notice.messages.push(message); } }
Notice.messages = [];
class Modal { constructor(app) { this.app = app; this.contentEl = document.createElement("div"); } }
class PluginSettingTab { constructor(app, plugin) { this.app = app; this.plugin = plugin; } }
class Setting {
  setName() { return this; } setDesc() { return this; } setHeading() { return this; }
  addButton() { return this; } addText() { return this; } addTextArea() { return this; } addToggle() { return this; }
}
class TFile { constructor(filePath) { this.path = filePath; } }

let mockRequestUrl = async () => { throw new Error("requestUrl not configured"); };
const obsidianMock = {
  Plugin, Notice, Modal, PluginSettingTab, Setting, TFile,
  requestUrl: (...args) => mockRequestUrl(...args)
};
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "obsidian") return obsidianMock;
  return originalLoad.call(this, request, parent, isMain);
};

// Obsidian desktop/mobile provides DOM globals; provide minimal ones in Node.
globalThis.DOMParser = DOMParser;
if (typeof globalThis.window === "undefined") globalThis.window = globalThis;

const ROOT = path.resolve(__dirname, "..");
const bundleExport = require(path.join(ROOT, "main.js"));
const ClipMarkPlugin = bundleExport.default || bundleExport;

class FakeVault {
  constructor() { this.files = new Map(); this.folders = new Set(); }
  getAbstractFileByPath(p) {
    if (this.files.has(p)) return new TFile(p);
    if (this.folders.has(p)) return { path: p };
    return null;
  }
  async createFolder(p) { this.folders.add(p); }
  async create(p, data) { this.files.set(p, data); return new TFile(p); }
}
const app = {
  vault: new FakeVault(),
  workspace: {
    onLayoutReady(cb) { cb(); },
    getLeaf() { return { openFile: async () => {} }; }
  }
};

const FIXTURE_HTML = `<!doctype html><html lang="en"><head>
<title>ClipMark Smoke Test Article | Example</title>
<meta property="og:title" content="ClipMark Smoke Test Article">
<meta property="og:site_name" content="Example">
<meta property="og:description" content="Smoke test description.">
<meta property="article:published_time" content="2026-12-20T10:00:00Z">
<meta name="author" content="Jane Doe">
<meta property="article:tag" content="Obsidian">
<script type="application/ld+json">{"@type":"Article","headline":"ClipMark Smoke Test Article","author":{"name":"Jane Doe"}}</script>
</head><body>
<nav><a href="/">Home</a></nav>
<main><article><h1>ClipMark Smoke Test Article</h1>
<p>This is a <strong>real</strong> paragraph with a <a href="/guide">relative link</a> and an <a href="https://external.org/a">external link</a>.</p>
<h2>Section A</h2><p>More body text for the smoke test.</p>
<ul><li>One</li><li>Two</li></ul>
</article></main>
<aside><p>Sidebar noise</p></aside></body></html>`;

function requestUrlStub(req) {
  if (String(req.url).startsWith("https://example.com/")) {
    return Promise.resolve({
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
      text: FIXTURE_HTML
    });
  }
  if (String(req.url).includes("api.gumroad.com")) {
    return Promise.resolve({ status: 404, headers: {}, text: '{"success":false,"message":"That license does not exist for the provided product."}' });
  }
  return Promise.reject(new Error("unexpected URL " + req.url));
}

(async () => {
  mockRequestUrl = requestUrlStub;
  const plugin = new ClipMarkPlugin(app, { id: "clipmark-web-clipper", version: "1.0.0" });
  await plugin.onload();
  assert.equal(plugin.isPro(), false, "starts Free");
  assert.ok(plugin.commands.length >= 4, "expected at least 4 commands");

  // Declarative settings (Obsidian 1.13+): indexed definitions with Pro-aware disabled predicates
  const settingsTab = plugin.settingTabInstance;
  assert.ok(settingsTab && typeof settingsTab.getSettingDefinitions === "function", "settings tab provides getSettingDefinitions");
  const freeDefs = settingsTab.getSettingDefinitions();
  assert.equal(freeDefs.length, 5, "5 settings groups");
  assert.ok(!JSON.stringify(freeDefs).includes('heading":"General'), "no forbidden General heading");
  const folderDefFree = freeDefs.flatMap((g) => g.items || []).find((d) => d.control && d.control.key === "folder");
  assert.ok(folderDefFree, "folder control present");
  const freeFolderDisabled = folderDefFree.control.disabled();
  assert.equal(freeFolderDisabled, true, "folder is disabled on Free");
  assert.equal(settingsTab.getControlValue("folder"), "Clippings");

  // Free single clip
  const freeSummary = await plugin.clipAndSave(["https://example.com/guide"]);
  assert.equal(freeSummary.failed.length, 0);
  assert.equal(freeSummary.succeeded.length, 1);
  const freePath = freeSummary.succeeded[0].path;
  assert.equal(freePath, "Clippings/2026-12-21-clipmark-smoke-test-article.md");
  const freeNote = app.vault.files.get(freePath);
  assert.ok(freeNote.includes("---\ntitle: \"ClipMark Smoke Test Article\""));
  assert.ok(freeNote.includes("clipped_at:"));
  assert.ok(!freeNote.includes("author:"));
  assert.ok(!freeNote.includes("## Outline"));
  assert.ok(!freeNote.includes("## Links"));

  // Free batch is blocked
  const blocked = await plugin.clipAndSave(["https://example.com/a", "https://example.com/b"]);
  assert.equal(blocked.succeeded.length, 0);
  assert.equal(blocked.failed[0].code, "pro_required");

  // Pro: simulate verified license state (within 7-day offline grace)
  plugin.settings.license = {
    key: "11111111-22222222-33333333-44444444",
    status: "active",
    lastVerifiedAt: Date.now() - 1000,
    lastAttemptAt: Date.now() - 1000,
    email: "buyer@example.com",
    purchaseId: "p-1",
    productName: "ClipMark Pro",
    reason: "none",
    message: "Pro is active.",
    offline: false
  };
  assert.equal(plugin.isPro(), true, "Pro active via cached license");
  const proDefs = settingsTab.getSettingDefinitions();
  const folderDefPro = proDefs.flatMap((g) => g.items || []).find((d) => d.control && d.control.key === "folder");
  const proFolderDisabled = folderDefPro.control.disabled();
  assert.equal(proFolderDisabled, false, "folder is enabled on Pro");
  await settingsTab.setControlValue("folder", "Research/Web");
  assert.equal(plugin.settings.folder, "Research/Web", "setControlValue persists");

  // Pro batch clip with custom folder/template/pattern
  plugin.settings.folder = "Research/Web";
  plugin.settings.filenamePattern = "{{date}}-{{slug}}";
  const proSummary = await plugin.clipAndSave(["https://example.com/a", "https://example.com/b"]);
  assert.equal(proSummary.failed.length, 0);
  assert.equal(proSummary.succeeded.length, 2);
  assert.equal(proSummary.succeeded[0].path, "Research/Web/2026-12-21-clipmark-smoke-test-article.md");
  assert.equal(proSummary.succeeded[1].path, "Research/Web/2026-12-21-clipmark-smoke-test-article-2.md");
  const proNote = app.vault.files.get(proSummary.succeeded[0].path);
  assert.ok(proNote.includes('author: "Jane Doe"'));
  assert.ok(proNote.includes('published: "2026-12-20"'));
  assert.ok(proNote.includes("## Outline"));
  assert.ok(proNote.includes("- ClipMark Smoke Test Article"));
  assert.ok(proNote.includes("## Links"));
  assert.ok(proNote.includes("[relative link](https://example.com/guide)"));
  assert.ok(proNote.includes("[external link](https://external.org/a)"));
  assert.ok(!proNote.includes("Sidebar noise"));

  const report = {
    generatedAt: new Date().toISOString(),
    plugin: "ClipMark",
    version: JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")).version,
    bundleBytes: fs.statSync(path.join(ROOT, "main.js")).size,
    freePath,
    freeFrontmatterKeys: freeNote.split("\n").slice(1, 4).map((l) => l.split(":")[0]),
    freeBlocksBatch: blocked.failed[0].code,
    settingsGroups: freeDefs.map((g) => g.heading),
    settingsSearchReady: typeof settingsTab.getSettingDefinitions === "function",
    freeFolderDisabled,
    proFolderDisabled,
    proPaths: proSummary.succeeded.map((s) => s.path),
    proHasOutline: proNote.includes("## Outline"),
    proHasLinks: proNote.includes("## Links"),
    proHasAdvancedMetadata: proNote.includes('author: "Jane Doe"') && proNote.includes('published: "2026-12-20"'),
    sidebarNoiseRemoved: !proNote.includes("Sidebar noise"),
    commands: plugin.commands.map((c) => c.id),
    result: "PASS"
  };
  fs.mkdirSync(path.join(ROOT, "evidence"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "evidence", "smoke-built-plugin.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
