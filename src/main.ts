/**
 * ClipMark — Web to Markdown & Research Clipper
 * Obsidian plugin entry point.
 */

import { Notice, Plugin, TFile, requestUrl } from "obsidian";
import {
  GUMROAD_PRODUCT_ID,
  GUMROAD_PRODUCT_URL,
  GUMROAD_VERIFY_URL,
  PLUGIN_VERSION
} from "./config";
import {
  clipBatch,
  type ClipDeps,
  type FetchPageResponse
} from "./clipper";
import {
  applyLicenseVerification,
  describeLicenseState,
  isLicenseActive,
  shouldReverify,
  verifyGumroadLicense,
  type LicenseHttpResponse,
  type LicenseRequest
} from "./license";
import { extractWithRapidApi } from "./rapidapi";
import { mergeSettings, type ClipMarkSettings } from "./settings";
import type {
  ClipAndSaveSummary,
  ExtractedDocument,
  FailedClip,
  SavedClip
} from "./types";
import { ClipModal } from "./ui/modals";
import { ClipMarkSettingTab } from "./ui/settings-tab";
import { parseUrlList } from "./url";
import { writeClipNote } from "./vault-writer";

export default class ClipMarkPlugin extends Plugin {
  settings!: ClipMarkSettings;
  settingTab: ClipMarkSettingTab | null = null;

  async onload(): Promise<void> {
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
      }, 60 * 60 * 1000)
    );

    this.app.workspace.onLayoutReady(() => {
      void this.maybeReverifyLicense();
    });
  }

  async loadSettings(): Promise<void> {
    this.settings = mergeSettings(await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  isPro(): boolean {
    return isLicenseActive(this.settings.license, Date.now());
  }

  openGumroad(): void {
    window.open(GUMROAD_PRODUCT_URL, "_blank", "noopener,noreferrer");
  }

  private licenseFetcher = async (request: LicenseRequest): Promise<LicenseHttpResponse> => {
    try {
      const response = await requestUrl({
        url: request.url,
        method: request.method,
        headers: request.headers,
        body: request.body,
        throw: false
      });
      let json: unknown = undefined;
      try {
        json = JSON.parse(response.text);
      } catch {
        json = undefined;
      }
      return { status: response.status, text: response.text, json };
    } catch {
      return { status: 0 };
    }
  };

  async verifyLicense(manual: boolean = false): Promise<boolean> {
    const key = this.settings.license.key;
    if (!key.trim()) {
      if (manual) new Notice("ClipMark: enter your Gumroad license key first.");
      return false;
    }
    const now = Date.now();
    const result = await verifyGumroadLicense(key, this.licenseFetcher, now, {
      productId: GUMROAD_PRODUCT_ID,
      verifyUrl: GUMROAD_VERIFY_URL
    });
    this.settings.license = applyLicenseVerification(this.settings.license, key, result, now);
    await this.saveSettings();
    const tab = this.settingTab as unknown as { update?: () => void; display?: () => void } | null;
    if (tab) {
      if (typeof tab.update === "function") tab.update();
      else if (typeof tab.display === "function") tab.display();
    }
    if (manual) {
      if (this.isPro()) {
        new Notice(
          this.settings.license.offline
            ? "ClipMark: Gumroad could not be reached. Pro stays active during the 7-day offline grace period."
            : "ClipMark Pro is active. Thank you!"
        );
      } else {
        new Notice(`ClipMark: ${describeLicenseState(this.settings.license, now)}`);
      }
    }
    return this.isPro();
  }

  async maybeReverifyLicense(): Promise<void> {
    const now = Date.now();
    if (shouldReverify(this.settings.license, now)) {
      await this.verifyLicense(false);
    }
  }

  private async fetchPage(url: string): Promise<FetchPageResponse> {
    const response = await requestUrl({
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

  private async rapidExtract(url: string, apiKey: string): Promise<ExtractedDocument> {
    return extractWithRapidApi(
      url,
      apiKey,
      async (request) => {
        const response = await requestUrl({
          url: request.url,
          method: request.method,
          headers: request.headers,
          body: request.body,
          throw: false
        });
        let json: unknown = undefined;
        try {
          json = JSON.parse(response.text);
        } catch {
          json = undefined;
        }
        return { status: response.status, text: response.text, json };
      },
      new Date()
    );
  }

  async clipAndSave(
    urls: string[],
    onProgress?: (current: number, total: number, url: string) => void
  ): Promise<ClipAndSaveSummary> {
    const deps: ClipDeps = {
      fetchPage: (url) => this.fetchPage(url),
      rapidExtract: (url, apiKey) => this.rapidExtract(url, apiKey),
      now: () => new Date(),
      isPro: this.isPro(),
      settings: this.settings
    };

    const batch = await clipBatch(urls, deps, onProgress);
    const succeeded: SavedClip[] = [];
    const failed: FailedClip[] = [];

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
          new Notice(`ClipMark: ${outcome.result.warnings[0]}`);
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
      if (file instanceof TFile) {
        try {
          await this.app.workspace.getLeaf(false).openFile(file);
        } catch {
          // Opening the note is a convenience; saving already succeeded.
        }
      }
    }

    return { succeeded, failed };
  }

  async clipFromClipboard(): Promise<void> {
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      new Notice('ClipMark: could not read the clipboard. Use "Clip web page from URL" instead.');
      return;
    }
    const urls = parseUrlList(text);
    if (urls.length === 0) {
      new Notice("ClipMark: no valid URL found on the clipboard.");
      return;
    }
    const summary = await this.clipAndSave(urls);
    if (summary.failed.length > 0) {
      new Notice(`ClipMark: ${summary.failed[0].error}`);
      return;
    }
    if (summary.succeeded.length === 1) {
      new Notice(`ClipMark: saved ${summary.succeeded[0].path}`);
    } else if (summary.succeeded.length > 1) {
      new Notice(`ClipMark: saved ${summary.succeeded.length} notes.`);
    }
  }
}
