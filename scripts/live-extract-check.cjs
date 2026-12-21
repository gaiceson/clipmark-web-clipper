#!/usr/bin/env node
/**
 * Live extraction smoke: loads the built main.js with a mocked Obsidian module whose
 * requestUrl performs a real HTTP fetch, then clips a real public article through the plugin.
 */
const Module = require("node:module");
const path = require("node:path");
const fs = require("node:fs");
const { DOMParser } = require("linkedom");

class Plugin {
  constructor(app) { this.app = app; }
  addSettingTab() {} addRibbonIcon() {} addCommand() {}
  registerInterval(id) { clearInterval(id); return id; }
  async loadData() { return null; }
  async saveData() {}
}
class Notice { constructor(m) { Notice.messages.push(m); } }
Notice.messages = [];
class Modal { constructor(app) { this.app = app; } }
class PluginSettingTab { constructor(app, plugin) { this.app = app; this.plugin = plugin; } }
class Setting { setName() { return this; } setDesc() { return this; } setHeading() { return this; } addButton() { return this; } addText() { return this; } addTextArea() { return this; } addToggle() { return this; } }
class TFile { constructor(p) { this.path = p; } }

const realRequestUrl = async (req) => {
  const response = await fetch(req.url, { method: req.method || "GET", headers: req.headers || {} });
  const text = await response.text();
  const headers = {};
  response.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  return { status: response.status, headers, text };
};
const obsidianMock = { Plugin, Notice, Modal, PluginSettingTab, Setting, TFile, requestUrl: (...args) => realRequestUrl(...args) };
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "obsidian") return obsidianMock;
  return originalLoad.call(this, request, parent, isMain);
};
globalThis.DOMParser = DOMParser;
if (typeof globalThis.window === "undefined") globalThis.window = globalThis;

const ROOT = path.resolve(__dirname, "..");
const bundle = require(path.join(ROOT, "main.js"));
const ClipMarkPlugin = bundle.default || bundle;

class FakeVault {
  constructor() { this.files = new Map(); this.folders = new Set(); }
  getAbstractFileByPath(p) { if (this.files.has(p)) return new TFile(p); if (this.folders.has(p)) return { path: p }; return null; }
  async createFolder(p) { this.folders.add(p); }
  async create(p, data) { this.files.set(p, data); return new TFile(p); }
}
const app = { vault: new FakeVault(), workspace: { onLayoutReady(cb) { cb(); }, getLeaf() { return { openFile: async () => {} }; } } };

const URLS = [
  "https://blog.aiautodeck.com/2026/12/ai-api-pricing-openai-claude-gemini-2026.html",
  "https://en.wikipedia.org/wiki/Markdown"
];

(async () => {
  const plugin = new ClipMarkPlugin(app, { id: "clipmark-web-clipper", version: "1.0.0" });
  await plugin.onload();
  // Pro mode to exercise batch + outline + links + advanced metadata on real pages
  plugin.settings.license = { key: "11111111-22222222-33333333-44444444", status: "active", lastVerifiedAt: Date.now(), lastAttemptAt: Date.now(), email: "", purchaseId: "", productName: "", reason: "none", message: "", offline: false };
  plugin.settings.openAfterClip = false;
  const summary = await plugin.clipAndSave(URLS);
  const notes = [];
  for (const s of summary.succeeded) {
    const content = app.vault.files.get(s.path);
    notes.push({
      url: s.url,
      path: s.path,
      bytes: content.length,
      lines: content.split("\n").length,
      hasOutline: content.includes("## Outline"),
      hasLinks: content.includes("## Links"),
      hasAuthor: /^author: ".+"/m.test(content),
      hasPublished: /^published: ".+"/m.test(content),
      title: (content.match(/^title: "(.*)"$/m) || [])[1] || ""
    });
  }
  const report = {
    generatedAt: new Date().toISOString(),
    mode: "live-http-fetch via built main.js",
    requested: URLS,
    succeeded: summary.succeeded.length,
    failed: summary.failed,
    notes,
    result: summary.succeeded.length === URLS.length && summary.failed.length === 0 ? "PASS" : "PARTIAL"
  };
  fs.mkdirSync(path.join(ROOT, "evidence"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "evidence", "live-extract-check.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
