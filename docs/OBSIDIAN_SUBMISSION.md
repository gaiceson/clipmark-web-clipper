# Obsidian Community directory submission record

## Release requirements (from Obsidian developer docs, checked 2026-12-21)

- Repository root: `README.md`, `LICENSE` (MIT), `manifest.json`, `main.js`, `styles.css`, `versions.json`.
- `manifest.json`: `id` must be unique, lowercase letters/hyphens, not end with `plugin`, not contain `obsidian`; description ≤250 chars ending with `.`; `minAppVersion` set; `isDesktopOnly: false` (uses only browser/WebView APIs and `requestUrl`).
- GitHub Release tag must exactly match `manifest.json` version (`1.0.0`) and include binary assets `main.js`, `manifest.json`, `styles.css`.
- Developer policies: no obfuscation (esbuild output is unminified), no client-side telemetry, no dynamic ads, no self-updater. README discloses **Payment required for full access** (Free vs Pro $19 one-time via Gumroad) and **Network use** (user-entered URL fetch + Gumroad license verification + optional user-keyed RapidAPI Web Extract API).

## Submission route — important update (2026-12-21)

The handoff brief described the older process of forking `obsidianmd/obsidian-releases` and opening a PR that appends the plugin to `community-plugins.json`.

As of 2026-12-21 the official Obsidian developer documentation ("Submit your plugin", https://docs.obsidian.md/Plugins/Releasing/Submit+your+plugin) moved submission to the **Obsidian Community directory** at https://community.obsidian.md:

1. Sign in at https://community.obsidian.md with an Obsidian account.
2. Connect the GitHub account (`gaiceson`) under Profile → GitHub (read-only verification of repository ownership).
3. Go to **Plugins → New plugin**, enter the repository URL `https://github.com/gaiceson/clipmark-web-clipper`, choose owner **Myself**, agree to the Developer policies, and submit.
4. The directory runs an automated review (Manifest, Releases, Source code, Build verification). The scanner uses `npm run build` (or `build:plugin` / `compile`); this repository's `build` script is `node esbuild.config.mjs` → root `main.js`.

The `obsidianmd/obsidian-releases` repository's REST pulls endpoint now returns HTTP 404 (pull requests disabled / directory generated from community.obsidian.md); `community-plugins.json` on `master` is still the generated directory feed, but new entries are submitted through community.obsidian.md, not by PR.

## Status

- GitHub repository + v1.0.0 release: see below (filled after publishing).
- Community directory submission: see result below.
