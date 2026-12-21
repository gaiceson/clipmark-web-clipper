/**
 * Clip web page / batch clip modal (single or multiple URLs).
 */

import { Modal, Notice } from "obsidian";
import { PRO_PRICE_LABEL } from "../config";
import type ClipMarkPlugin from "../main";
import { parseUrlList } from "../url";

export class ClipModal extends Modal {
  private readonly plugin: ClipMarkPlugin;
  private readonly batch: boolean;
  private submitting = false;

  constructor(plugin: ClipMarkPlugin, batch: boolean) {
    super(plugin.app);
    this.plugin = plugin;
    this.batch = batch;
  }

  onOpen(): void {
    const { contentEl, titleEl } = this;
    titleEl.setText(this.batch ? "Batch clip URLs" : "Clip web page");
    contentEl.addClass("clipmark-modal");
    contentEl.createEl("p", {
      cls: "clipmark-modal-desc",
      text: this.batch
        ? "Paste one or more web page URLs (one per line) to clip each into a Markdown note."
        : "Paste a web page URL to save it as a clean Markdown note."
    });

    const isPro = this.plugin.isPro();
    let input: HTMLInputElement | null = null;
    let textarea: HTMLTextAreaElement | null = null;

    if (this.batch) {
      textarea = contentEl.createEl("textarea", {
        cls: "clipmark-batch-input",
        attr: {
          rows: 7,
          placeholder: "https://example.com/article-1\nhttps://example.com/article-2",
          spellcheck: "false"
        }
      });
      if (!isPro) {
        const upgrade = contentEl.createDiv({ cls: "clipmark-upgrade-note" });
        upgrade.createSpan({
          text: `Batch clipping is a ClipMark Pro feature (${PRO_PRICE_LABEL} lifetime license). Free clips one URL at a time.`
        });
        const buy = upgrade.createEl("button", { text: `Buy ClipMark Pro — ${PRO_PRICE_LABEL}` });
        buy.addEventListener("click", () => this.plugin.openGumroad());
      }
    } else {
      input = contentEl.createEl("input", {
        type: "text",
        cls: "clipmark-url-input",
        placeholder: "https://example.com/article",
        attr: { spellcheck: "false", autocomplete: "off" }
      });
    }

    const statusEl = contentEl.createDiv({ cls: "clipmark-modal-status" });
    const showStatus = (message: string, isError: boolean): void => {
      statusEl.setText(message);
      statusEl.toggleClass("clipmark-error", isError);
    };

    const buttonRow = contentEl.createDiv({ cls: "clipmark-modal-buttons" });
    const clipButton = buttonRow.createEl("button", {
      text: this.batch ? "Clip all" : "Clip",
      cls: "mod-cta"
    });
    const cancelButton = buttonRow.createEl("button", { text: "Cancel" });
    cancelButton.addEventListener("click", () => this.close());

    const submit = async (): Promise<void> => {
      if (this.submitting) return;
      const raw = this.batch ? textarea?.value || "" : input?.value || "";
      const urls = parseUrlList(raw);
      if (urls.length === 0) {
        showStatus("Enter a valid http(s) URL.", true);
        return;
      }
      this.submitting = true;
      clipButton.disabled = true;
      cancelButton.disabled = true;
      showStatus(urls.length > 1 ? `Clipping 0 of ${urls.length}…` : "Clipping…", false);
      try {
        const summary = await this.plugin.clipAndSave(urls, (current, total) => {
          if (total > 1) showStatus(`Clipping ${current} of ${total}…`, false);
        });
        if (summary.succeeded.length > 0) {
          const message =
            summary.succeeded.length === 1
              ? `Saved ${summary.succeeded[0].path}`
              : `Saved ${summary.succeeded.length} notes`;
          if (summary.failed.length === 0) {
            new Notice(`ClipMark: ${message}`);
            this.close();
            return;
          }
          const partial = `${message}, failed ${summary.failed.length}: ${summary.failed[0].error}`;
          new Notice(`ClipMark: ${partial}`);
          showStatus(partial, true);
        } else {
          const errorText = summary.failed[0]?.error || "Clipping failed.";
          new Notice(`ClipMark: ${errorText}`);
          showStatus(errorText, true);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        showStatus(`Clipping failed: ${message}`, true);
      } finally {
        this.submitting = false;
        clipButton.disabled = false;
        cancelButton.disabled = false;
      }
    };

    clipButton.addEventListener("click", () => void submit());
    if (input) {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          void submit();
        }
      });
      window.setTimeout(() => input?.focus(), 0);
    }
    if (textarea) {
      textarea.addEventListener("keydown", (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          void submit();
        }
      });
      window.setTimeout(() => textarea?.focus(), 0);
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
