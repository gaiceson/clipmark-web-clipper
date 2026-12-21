/**
 * ClipMark settings tab: license activation, clip options, Pro template and hybrid extraction.
 */

import { App, PluginSettingTab, Setting, type SettingDefinitionItem } from "obsidian";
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

  private refreshDeclarative(): void {
    const tab = this as unknown as { update?: () => void };
    if (typeof tab.update === "function") tab.update();
    else this.display();
  }

  private async resetTemplate(): Promise<void> {
    this.plugin.settings.frontmatterTemplate = DEFAULT_PRO_FRONTMATTER_TEMPLATE;
    await this.plugin.saveSettings();
    this.refreshDeclarative();
  }

  getControlValue(key: string): unknown {
    const s = this.plugin.settings;
    switch (key) {
      case "licenseKey":
        return s.license.key;
      case "folder":
        return s.folder;
      case "filenamePattern":
        return s.filenamePattern;
      case "openAfterClip":
        return s.openAfterClip !== false;
      case "frontmatterTemplate":
        return s.frontmatterTemplate;
      case "includeOutline":
        return s.includeOutline !== false;
      case "includeLinks":
        return s.includeLinks !== false;
      case "useRapidApi":
        return s.useRapidApi === true;
      case "rapidApiKey":
        return s.rapidApiKey;
      default:
        return undefined;
    }
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    const s = this.plugin.settings;
    switch (key) {
      case "licenseKey":
        s.license.key = String(value ?? "").trim();
        break;
      case "folder":
        s.folder = String(value ?? "");
        break;
      case "filenamePattern":
        s.filenamePattern = String(value ?? "");
        break;
      case "openAfterClip":
        s.openAfterClip = value !== false;
        break;
      case "frontmatterTemplate":
        s.frontmatterTemplate = String(value ?? "");
        break;
      case "includeOutline":
        s.includeOutline = value !== false;
        break;
      case "includeLinks":
        s.includeLinks = value !== false;
        break;
      case "useRapidApi":
        s.useRapidApi = value === true;
        break;
      case "rapidApiKey":
        s.rapidApiKey = String(value ?? "").trim();
        break;
      default:
        break;
    }
    await this.plugin.saveSettings();
    const tab = this as unknown as { refreshDomState?: () => void };
    if (typeof tab.refreshDomState === "function") tab.refreshDomState();
  }

  /**
   * Declarative settings definitions (Obsidian 1.13+): indexed by settings search
   * and rendered without the legacy display() fallback below.
   */
  getSettingDefinitions(): SettingDefinitionItem[] {
    const plugin = this.plugin;
    const settings = plugin.settings;
    const isPro = plugin.isPro();
    const now = Date.now();
    const proDisabled = (): boolean => !plugin.isPro();

    return [
      {
        type: "group",
        heading: "License",
        items: [
          {
            name: "License status",
            desc: describeLicenseState(settings.license, now)
          },
          {
            name: "Verify license now",
            desc: "Check your saved license key with Gumroad.",
            action: () => {
              void plugin.verifyLicense(true);
            }
          },
          {
            name: `Buy ClipMark Pro — ${PRO_PRICE_LABEL}`,
            desc: "Opens the Gumroad checkout page in your browser.",
            action: () => plugin.openGumroad()
          },
          {
            name: "License key",
            desc: `Paste the license key from your Gumroad receipt. ClipMark Pro is a ${PRO_PRICE_LABEL} lifetime license.`,
            control: {
              type: "text",
              key: "licenseKey",
              placeholder: "XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX",
              defaultValue: ""
            }
          },
          {
            name: "Offline grace",
            desc: "A verified Pro license is cached for 7 days offline. If Gumroad cannot be reached, Pro stays active during that grace period; refunded, disputed or charged-back purchases lock immediately."
          }
        ]
      },
      {
        type: "group",
        heading: "Clipping",
        items: [
          {
            name: "Clip folder",
            desc: isPro
              ? "Folder where clipped notes are saved. Leave empty to save in the vault root."
              : `Free clips are saved to ${DEFAULT_FOLDER}. Custom folders are a Pro feature.`,
            control: {
              type: "text",
              key: "folder",
              placeholder: DEFAULT_FOLDER,
              defaultValue: DEFAULT_FOLDER,
              disabled: proDisabled
            }
          },
          {
            name: "Filename pattern",
            desc: isPro
              ? "Placeholders: {{date}}, {{time}}, {{datetime}}, {{slug}}, {{title}}, {{domain}}, {{author}}."
              : `Free uses ${DEFAULT_FILENAME_PATTERN}. Custom filename patterns are a Pro feature.`,
            control: {
              type: "text",
              key: "filenamePattern",
              placeholder: DEFAULT_FILENAME_PATTERN,
              defaultValue: DEFAULT_FILENAME_PATTERN,
              disabled: proDisabled
            }
          },
          {
            name: "Open note after clipping",
            desc: "Open the new note when a single URL is clipped.",
            control: {
              type: "toggle",
              key: "openAfterClip",
              defaultValue: true
            }
          }
        ]
      },
      {
        type: "group",
        heading: "Pro features",
        items: [
          {
            name: "Frontmatter template",
            desc: isPro
              ? "YAML lines for Pro clips. Put scalar placeholders in double quotes and use {{tags}} unquoted. Placeholders: {{title}}, {{source}}, {{clipped_at}}, {{date}}, {{time}}, {{slug}}, {{author}}, {{published}}, {{description}}, {{site_name}}, {{reading_time}}, {{word_count}}, {{image}}, {{domain}}, {{language}}, {{canonical}}, {{tags}}."
              : "Custom YAML frontmatter templates are a Pro feature. Free clips use title, source and clipped_at.",
            control: {
              type: "textarea",
              key: "frontmatterTemplate",
              placeholder: DEFAULT_PRO_FRONTMATTER_TEMPLATE,
              rows: 11,
              defaultValue: DEFAULT_PRO_FRONTMATTER_TEMPLATE,
              disabled: proDisabled
            }
          },
          {
            name: "Reset frontmatter template",
            desc: "Restore the default Pro frontmatter template.",
            action: () => {
              void this.resetTemplate();
            },
            disabled: proDisabled
          },
          {
            name: "Include outline section",
            desc: "Append a ## Outline section built from the page headings (Pro).",
            control: {
              type: "toggle",
              key: "includeOutline",
              defaultValue: true,
              disabled: proDisabled
            }
          },
          {
            name: "Include links section",
            desc: "Append a ## Links section with the links found in the article (Pro).",
            control: {
              type: "toggle",
              key: "includeLinks",
              defaultValue: true,
              disabled: proDisabled
            }
          }
        ]
      },
      {
        type: "group",
        heading: "Hybrid extraction",
        items: [
          {
            name: "Use Web Extract API for complex pages",
            desc: "Pro + optional: use your own RapidAPI key to extract JavaScript-heavy pages through Web Extract API. Requests go to web-extract-api-url-to-markdown-metadata-links.p.rapidapi.com. Its free plan includes 500 requests per month. Falls back to a direct page fetch if it fails.",
            control: {
              type: "toggle",
              key: "useRapidApi",
              defaultValue: false,
              disabled: proDisabled
            }
          },
          {
            name: "RapidAPI key",
            desc: "Your own RapidAPI key for Web Extract API. Stored locally in this plugin's data and sent only to RapidAPI when hybrid extraction is on.",
            render: (setting) => {
              setting.addText((text) => {
                text
                  .setPlaceholder("Your RapidAPI key")
                  .setValue(plugin.settings.rapidApiKey)
                  .setDisabled(!plugin.isPro())
                  .onChange(async (value) => {
                    plugin.settings.rapidApiKey = value.trim();
                    await plugin.saveSettings();
                  });
                text.inputEl.type = "password";
                text.inputEl.setAttribute("autocomplete", "off");
                text.inputEl.setAttribute("spellcheck", "false");
              });
            }
          },
          {
            name: "Open Web Extract API listing",
            desc: "Opens the RapidAPI listing for Web Extract API.",
            action: () => {
              window.open(RAPIDAPI_LISTING_URL, "_blank", "noopener,noreferrer");
            }
          }
        ]
      },
      {
        type: "group",
        heading: "About",
        items: [
          {
            name: "Free vs Pro",
            desc: `Free (MIT): single-URL clipping, basic frontmatter (title, source, clipped_at), unlimited conversions. Pro (${PRO_PRICE_LABEL} lifetime license via Gumroad): batch clipping up to 50 URLs, advanced metadata (OGP, JSON-LD, author, published date, description, reading time), outline and links sections, custom frontmatter template, custom folder and filename pattern, and the optional Web Extract API bridge.`
          },
          {
            name: "Network use",
            desc: "ClipMark fetches the page URL you enter with Obsidian's requestUrl. If you save a license key, it calls api.gumroad.com to verify the license (at most once every 24 hours). If you enable hybrid extraction, it sends the URL and your RapidAPI key to RapidAPI. ClipMark has no telemetry and no dynamic ads."
          }
        ]
      }
    ];
  }

  /** Legacy fallback for Obsidian versions older than 1.13. */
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
