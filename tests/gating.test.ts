import { describe, expect, it } from "vitest";
import {
  DEFAULT_FILENAME_PATTERN,
  DEFAULT_FOLDER,
  DEFAULT_PRO_FRONTMATTER_TEMPLATE,
  MAX_BATCH_URLS
} from "../src/config";
import { resolvePolicy } from "../src/gating";
import { makeSettings } from "./helpers";

describe("resolvePolicy — Free tier", () => {
  it("locks every Pro-only capability and uses the fixed Free defaults", () => {
    const settings = makeSettings({
      folder: "My Custom Folder",
      filenamePattern: "{{title}}",
      frontmatterTemplate: "title: {{title}}",
      includeOutline: true,
      includeLinks: true,
      useRapidApi: true,
      rapidApiKey: "rapid-key",
      openAfterClip: false
    });
    const policy = resolvePolicy(settings, false);
    expect(policy).toEqual({
      folder: DEFAULT_FOLDER,
      filenamePattern: DEFAULT_FILENAME_PATTERN,
      frontmatterTemplate: null,
      includeOutline: false,
      includeLinks: false,
      useRapidApi: false,
      allowBatch: false,
      maxBatchUrls: 1,
      openAfterClip: false
    });
  });

  it("keeps openAfterClip enabled by default", () => {
    expect(resolvePolicy(makeSettings(), false).openAfterClip).toBe(true);
  });
});

describe("resolvePolicy — Pro tier", () => {
  it("enables batch, outline, links and custom template with sensible defaults", () => {
    const policy = resolvePolicy(makeSettings(), true);
    expect(policy.folder).toBe(DEFAULT_FOLDER);
    expect(policy.filenamePattern).toBe(DEFAULT_FILENAME_PATTERN);
    expect(policy.frontmatterTemplate).toBe(DEFAULT_PRO_FRONTMATTER_TEMPLATE);
    expect(policy.includeOutline).toBe(true);
    expect(policy.includeLinks).toBe(true);
    expect(policy.allowBatch).toBe(true);
    expect(policy.maxBatchUrls).toBe(MAX_BATCH_URLS);
    expect(policy.useRapidApi).toBe(false);
  });

  it("uses custom folder, filename pattern and template", () => {
    const settings = makeSettings({
      folder: "/Research//Web/",
      filenamePattern: "{{title}} - {{domain}}",
      frontmatterTemplate: 'title: "{{title}}"',
      includeOutline: false,
      includeLinks: false
    });
    const policy = resolvePolicy(settings, true);
    expect(policy.folder).toBe("Research/Web");
    expect(policy.filenamePattern).toBe("{{title}} - {{domain}}");
    expect(policy.frontmatterTemplate).toBe('title: "{{title}}"');
    expect(policy.includeOutline).toBe(false);
    expect(policy.includeLinks).toBe(false);
  });

  it("allows an empty custom folder (vault root) and falls back to default template/pattern", () => {
    const settings = makeSettings({ folder: "", filenamePattern: "   ", frontmatterTemplate: "  " });
    const policy = resolvePolicy(settings, true);
    expect(policy.folder).toBe("");
    expect(policy.filenamePattern).toBe(DEFAULT_FILENAME_PATTERN);
    expect(policy.frontmatterTemplate).toBe(DEFAULT_PRO_FRONTMATTER_TEMPLATE);
  });

  it("turns on the Web Extract API bridge only when enabled AND a key is present", () => {
    expect(resolvePolicy(makeSettings({ useRapidApi: true, rapidApiKey: "" }), true).useRapidApi).toBe(false);
    expect(resolvePolicy(makeSettings({ useRapidApi: true, rapidApiKey: "   " }), true).useRapidApi).toBe(false);
    expect(resolvePolicy(makeSettings({ useRapidApi: false, rapidApiKey: "key" }), true).useRapidApi).toBe(false);
    expect(resolvePolicy(makeSettings({ useRapidApi: true, rapidApiKey: "key" }), true).useRapidApi).toBe(true);
  });
});
