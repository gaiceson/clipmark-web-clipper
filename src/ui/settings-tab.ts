/**
 * ClipMark settings tab: license activation, clip options, Pro template and hybrid extraction.
 */

import { App, PluginSettingTab, Setting } from "obsidian";
import {
  DEFAULT_FILENAME_PATTERN,
  DEFAULT_FOLDER,
  DEFAULT_PRO_FRONTMATTER_TEMPLATE,
  PRO_PRICE_LABEL,
  RAPIDAPI_LISTING_URL
} from "../config";
import { describeLicenseState } from "../license";
import type ClipMarkPlugin from "../main";

export class ClipMarkSettingTab extends PluginSettingTab {
  private readonly plugin: ClipMarkPlugin;

  constructor(app: App, plugin: ClipMarkPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    const plugin = this.plugin;
    const settings = plugin.settings;
    const isPro = plugin.isPro();
    const now = Date.now();

    containerEl.empty();
    containerEl.addClass("clipmark-settings");

    // ---- License ----
    new Setting(containerEl).setName("License").setHeading();

    const statusSetting = new Setting(containerEl)
      .setName("License status")
      .setDesc(describeLicenseState(settings.license, now));
    statusSetting.addButton((button) =>
      button.setButtonText("Verify now").onClick(async () => {
        await plugin.verifyLicense(true);
      })
    );
    statusSetting.addButton((button) =>
      button
        .setButtonText(`Buy Pro — ${PRO_PRICE_LABEL}`)
        .setCta()
        .onClick(() => plugin.openGumroad())
    );

    new Setting(containerEl)
      .setName("License key")
      .setDesc(
        `Paste the license key from your Gumroad receipt. ClipMark Pro is a ${PRO_PRICE_LABEL} lifetime license.`
      )
      .addText((text) => {
        text
          .setPlaceholder("XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX")
          .setValue(settings.license.key)
          .onChange(async (value) => {
            settings.license.key = value.trim();
            await plugin.saveSettings();
          });
        text.inputEl.addClass("clipmark-license-input");
        text.inputEl.setAttribute("autocomplete", "off");
        text.inputEl.setAttribute("spellcheck", "false");
      })
      .addButton((button) =>
        button.setButtonText("Verify").onClick(async () => {
          await plugin.verifyLicense(true);
        })
      );

    containerEl.createEl("p", {
      cls: "clipmark-setting-note",
      text: "A verified Pro license is cached for 7 days offline. If Gumroad cannot be reached, Pro stays active during that grace period; refunded, disputed or charged-back purchases lock immediately."
    });

    // ---- Clipping ----
    new Setting(containerEl).setName("Clipping").setHeading();

    new Setting(containerEl)
      .setName("Clip folder")
      .setDesc(
        isPro
          ? "Folder where clipped notes are saved. Leave empty to save in the vault root."
          : `Free clips are saved to ${DEFAULT_FOLDER}. Custom folders are a Pro feature.`
      )
      .addText((text) => {
        text
          .setPlaceholder(DEFAULT_FOLDER)
          .setValue(settings.folder)
          .setDisabled(!isPro)
          .onChange(async (value) => {
            settings.folder = value;
            await plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("Filename pattern")
      .setDesc(
        isPro
          ? "Placeholders: {{date}}, {{time}}, {{datetime}}, {{slug}}, {{title}}, {{domain}}, {{author}}."
          : `Free uses ${DEFAULT_FILENAME_PATTERN}. Custom filename patterns are a Pro feature.`
      )
      .addText((text) => {
        text
          .setPlaceholder(DEFAULT_FILENAME_PATTERN)
          .setValue(settings.filenamePattern)
          .setDisabled(!isPro)
          .onChange(async (value) => {
            settings.filenamePattern = value;
            await plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("Open note after clipping")
      .setDesc("Open the new note when a single URL is clipped.")
      .addToggle((toggle) =>
        toggle.setValue(settings.openAfterClip !== false).onChange(async (value) => {
          settings.openAfterClip = value;
          await plugin.saveSettings();
        })
      );

    // ---- Pro features ----
    new Setting(containerEl).setName("Pro features").setHeading();

    new Setting(containerEl)
      .setName("Frontmatter template")
      .setDesc(
        isPro
          ? "YAML lines for Pro clips. Put scalar placeholders in double quotes and use {{tags}} unquoted. Placeholders: {{title}}, {{source}}, {{clipped_at}}, {{date}}, {{time}}, {{slug}}, {{author}}, {{published}}, {{description}}, {{site_name}}, {{reading_time}}, {{word_count}}, {{image}}, {{domain}}, {{language}}, {{canonical}}, {{tags}}."
          : "Custom YAML frontmatter templates are a Pro feature. Free clips use title, source and clipped_at."
      )
      .addTextArea((text) => {
        text
          .setPlaceholder(DEFAULT_PRO_FRONTMATTER_TEMPLATE)
          .setValue(settings.frontmatterTemplate)
          .setDisabled(!isPro)
          .onChange(async (value) => {
            settings.frontmatterTemplate = value;
            await plugin.saveSettings();
          });
        text.inputEl.rows = 11;
        text.inputEl.cols = 42;
        text.inputEl.addClass("clipmark-template-input");
        text.inputEl.setAttribute("spellcheck", "false");
      })
      .addButton((button) =>
        button
          .setButtonText("Reset template")
          .setDisabled(!isPro)
          .onClick(async () => {
            settings.frontmatterTemplate = DEFAULT_PRO_FRONTMATTER_TEMPLATE;
            await plugin.saveSettings();
            this.display();
          })
      );

    new Setting(containerEl)
      .setName("Include outline section")
      .setDesc("Append a ## Outline section built from the page headings (Pro).")
      .addToggle((toggle) =>
        toggle.setValue(settings.includeOutline !== false).setDisabled(!isPro).onChange(async (value) => {
          settings.includeOutline = value;
          await plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("Include links section")
      .setDesc("Append a ## Links section with the links found in the article (Pro).")
      .addToggle((toggle) =>
        toggle.setValue(settings.includeLinks !== false).setDisabled(!isPro).onChange(async (value) => {
          settings.includeLinks = value;
          await plugin.saveSettings();
        })
      );

    // ---- Hybrid extraction ----
    new Setting(containerEl).setName("Hybrid extraction").setHeading();

    new Setting(containerEl)
      .setName("Use Web Extract API for complex pages")
      .setDesc(
        "Pro + optional: use your own RapidAPI key to extract JavaScript-heavy pages through Web Extract API. Requests go to web-extract-api-url-to-markdown-metadata-links.p.rapidapi.com. Its free plan includes 500 requests per month. Falls back to a direct page fetch if it fails."
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.useRapidApi === true).setDisabled(!isPro).onChange(async (value) => {
          settings.useRapidApi = value;
          await plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("RapidAPI key")
      .setDesc(
        "Your own RapidAPI key for Web Extract API. Stored locally in this plugin's data and sent only to RapidAPI when hybrid extraction is on."
      )
      .addText((text) => {
        text
          .setPlaceholder("Your RapidAPI key")
          .setValue(settings.rapidApiKey)
          .setDisabled(!isPro)
          .onChange(async (value) => {
            settings.rapidApiKey = value.trim();
            await plugin.saveSettings();
          });
        text.inputEl.type = "password";
        text.inputEl.setAttribute("autocomplete", "off");
        text.inputEl.setAttribute("spellcheck", "false");
      })
      .addButton((button) =>
        button.setButtonText("Open RapidAPI listing").onClick(() => {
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
}
