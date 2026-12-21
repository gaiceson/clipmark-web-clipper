# Obsidian Community directory submission record

## Release requirements (from Obsidian developer docs, checked 2026-12-21)

- Repository root: `README.md`, `LICENSE` (MIT), `manifest.json`, `main.js`, `styles.css`, `versions.json`.
- `manifest.json`: `id` must be unique, lowercase letters/hyphens, not end with `plugin`, not contain `obsidian`; description ≤250 chars ending with `.`; `minAppVersion` set; `isDesktopOnly: false` (uses only browser/WebView APIs and `requestUrl`).
- GitHub Release tag must exactly match `manifest.json` version **without a `v` prefix**: `1.0.0` / `1.0.1` (the directory explicitly rejects `v1.0.0`: *"Make sure your GitHub release doesn't use a 'v' in front of the version number, it should be '1.0.0' not 'v1.0.0'."*). Binary assets: `main.js`, `manifest.json`, `styles.css`.
- Developer policies: no obfuscation (esbuild output is unminified), no client-side telemetry, no dynamic ads, no self-updater. README discloses **Payment required for full access** (Free vs Pro $19 one-time via Gumroad) and **Network use** (user-entered URL fetch + Gumroad license verification + optional user-keyed RapidAPI Web Extract API).

## Submission route — important update (2026-12-21)

The handoff brief described the older process of forking `obsidianmd/obsidian-releases` and opening a PR that appends the plugin to `community-plugins.json`.

As of 2026-12-21 the official Obsidian developer documentation ("Submit your plugin", https://docs.obsidian.md/Plugins/Releasing/Submit+your+plugin) moved submission to the **Obsidian Community directory** at https://community.obsidian.md:

1. Sign in at https://community.obsidian.md with an Obsidian account.
2. Connect the GitHub account (`gaiceson`) under Profile → GitHub (read-only verification of repository ownership).
3. Go to **Plugins → New plugin**, enter the repository URL `https://github.com/gaiceson/clipmark-web-clipper`, choose owner **Myself**, agree to the Developer policies, and submit.
4. The directory runs an automated review (Manifest, Releases, Source code, Build verification). The scanner uses `npm run build` (`node esbuild.config.mjs` → root `main.js`).

The `obsidianmd/obsidian-releases` repository's REST pulls endpoint returns HTTP 404 (pull requests disabled; directory generated from community.obsidian.md). `community-plugins.json` on `master` is still the generated feed, but new entries are submitted through community.obsidian.md, not by PR.

## Completed steps (2026-12-21 KST)

| Step | Result |
| --- | --- |
| Obsidian account | Created with `gaiceson@gmail.com` (email activated via Gmail), stored in vault as `obsidian.md` login |
| Community profile | Username `ohtoson`, name `Ohtoson`; GitHub `gaiceson` connected (OAuth `read:user`) |
| Directory entry | **Published/listed:** https://community.obsidian.md/plugins/clipmark-web-clipper (`clipmark-web-clipper`) — Review: **Passed**, Health: **Excellent**, Current version **1.0.1**, Payments **Optional**, Platforms **Desktop, Mobile**, License **MIT** |
| GitHub repo | https://github.com/gaiceson/clipmark-web-clipper (Public, main) |
| GitHub Release `v1.0.0` (per handoff brief) | https://github.com/gaiceson/clipmark-web-clipper/releases/tag/v1.0.0 — `main.js`, `manifest.json`, `styles.css` |
| GitHub Release `1.0.0` (directory-compatible tag) | https://github.com/gaiceson/clipmark-web-clipper/releases/tag/1.0.0 — initial release tag (no `v`) |
| GitHub Release `1.0.1` (current, review fixes) | https://github.com/gaiceson/clipmark-web-clipper/releases/tag/1.0.1 — declarative settings + lint cleanup, same Free/Pro features; `main.js` (104,823 B), `manifest.json` (433 B), `styles.css` (1,551 B) |

## Automated review history

1. **Initial preview (commit `7198aeb`) — Failed.** Findings: Error *"Avoid using a 'General' heading in settings"* (`src/ui/settings-tab.ts:81`); Warnings for control characters in regex (`src/filename.ts:46`, `src/frontmatter.ts:21`), unnecessary escapes (`src/rapidapi.ts:88`, `src/url.ts:9`), unnecessary type assertion (`src/settings.ts:32`), and `getSettingDefinitions()` not implemented.
2. **Fixes in `657fd66` / `ece345a`:** renamed heading to **Clipping**, replaced control-character regexes with `stripControlCharacters()`, fixed escapes/assertion, and added full **declarative settings** (`getSettingDefinitions`, `getControlValue`, `setControlValue`) with legacy `display()` fallback for Obsidian < 1.13.
3. **Preview scan of `main` (`d5740c6`, v1.0.1 source) — Completed.** Source code section has only a **Recommendation** to drop the legacy `display()` fallback; no Errors or Warnings. Dependencies: Pass (no vulnerable dependencies).
4. **Release scan `1.0.0` cache:** The directory caches reviews per version string, so `1.0.0` kept its earlier failed review even after fixing the source/tag. A new **1.0.1** release was therefore published for a clean scan (the v1.0.0 release is retained as requested in the brief).

## Validation evidence

- `evidence/test-report-2026-12-21.json` — Vitest JSON report: **11 test files, 159/159 tests passed** (HTML→Markdown, extraction, frontmatter/YAML validity, filename sanitizer, URL parsing/validation, Free/Pro gating, Gumroad license verification + 7-day offline grace, RapidAPI bridge, batch clipping, vault writer, package/manifest policy checks).
- `evidence/smoke-built-plugin.json` — built `main.js` loaded with a mocked Obsidian module: Free single clip (3 basic frontmatter keys), Free batch blocked (`pro_required`), Pro batch of 2 URLs with custom folder/template/outline/links and duplicate-name suffix `-2`, plus declarative settings definitions (5 groups, Pro-aware disabled predicates, `setControlValue` persistence) — **PASS**.
- `evidence/live-extract-check.json` — same built `main.js` against two live public pages (Korean blog post + Wikipedia Markdown article): both clipped with outline, links, author and published date — **PASS**.
- `evidence/gumroad-product-page-2026-12-21.png`, `evidence/github-release-v1.0.0-2026-12-21.png`, `evidence/obsidian-community-entry-2026-12-21.png`.

## Final status (2026-12-21 12:19 KST)

- Release `1.0.1` scan: **Completed / Passed**. Build verification: **Pass** — *"Build reproduced the release main.js byte-for-byte"*. Network requests: Pass. Vault Write: Pass. Dependencies: Pass (no vulnerable dependencies). Code obfuscation: Pass (no obfuscation detected). Source code: no Errors or Warnings; only Recommendations (missing GitHub artifact attestations for release assets, clipboard access disclosure, and the legacy `display()` fallback kept for Obsidian < 1.13).
- Listing edited with a 934-char long description and **Payments: Optional payment** (features requiring payment described in 300 chars), then **Published**.
- Public listing verified: https://community.obsidian.md/plugins/clipmark-web-clipper — shows **Add to Obsidian**, *Review: Passed*, *Health: Excellent*, *Current version 1.0.1*, *Payments: Optional*, *Platforms: Desktop, Mobile*, *License: MIT*.
- Evidence screenshot of the public listing: `evidence/obsidian-community-entry-2026-12-21.png`.
