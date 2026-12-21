# Obsidian Community directory submission record

## Release requirements (from Obsidian developer docs, checked 2026-12-21)

- Repository root: `README.md`, `LICENSE` (MIT), `manifest.json`, `main.js`, `styles.css`, `versions.json`.
- `manifest.json`: `id` must be unique, lowercase letters/hyphens, not end with `plugin`, not contain `obsidian`; description ≤250 chars ending with `.`; `minAppVersion` set; `isDesktopOnly: false` (uses only browser/WebView APIs and `requestUrl`).
- GitHub Release tag must exactly match `manifest.json` version **without a `v` prefix**: `1.0.0` (the directory explicitly rejects `v1.0.0`: *"Make sure your GitHub release doesn't use a 'v' in front of the version number, it should be '1.0.0' not 'v1.0.0'."*). Binary assets: `main.js`, `manifest.json`, `styles.css`.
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
| Directory entry | https://community.obsidian.md/account/plugins/clipmark-web-clipper (`clipmark-web-clipper`) |
| GitHub repo | https://github.com/gaiceson/clipmark-web-clipper (Public, main) |
| GitHub Release `1.0.0` (required by directory) | https://github.com/gaiceson/clipmark-web-clipper/releases/tag/1.0.0 — `main.js` (94,712 B), `manifest.json` (433 B), `styles.css` (1,551 B) |
| GitHub Release `v1.0.0` (per handoff brief) | https://github.com/gaiceson/clipmark-web-clipper/releases/tag/v1.0.0 — same three assets (alternate tag) |

## Validation evidence

- `evidence/test-report-2026-12-21.json` — Vitest JSON report: **11 test files, 159/159 tests passed** (HTML→Markdown, extraction, frontmatter/YAML validity, filename sanitizer, URL parsing/validation, Free/Pro gating, Gumroad license verification + 7-day offline grace, RapidAPI bridge, batch clipping, vault writer, package/manifest policy checks).
- `evidence/smoke-built-plugin.json` — built `main.js` (94,712 B) loaded with a mocked Obsidian module: Free single clip (3 basic frontmatter keys), Free batch blocked (`pro_required`), Pro batch of 2 URLs with custom folder/template/outline/links and duplicate-name suffix `-2` — **PASS**.
- `evidence/live-extract-check.json` — same built `main.js` against two live public pages (Korean blog post + Wikipedia Markdown article): both clipped with outline, links, author and published date — **PASS**.
- `evidence/gumroad-product-page-2026-12-21.png`, `evidence/github-release-v1.0.0-2026-12-21.png`, `evidence/obsidian-community-entry-2026-12-21.png`.

## Status

- Directory entry created (draft mode until published). Automated review / publishing status: see the dashboard URL above and the final report.
