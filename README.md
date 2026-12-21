# ClipMark - Web to Markdown Clipper

ClipMark turns any web page URL into a clean, research-ready Markdown note inside your vault. Paste a URL and ClipMark fetches the page, strips navigation, ads, scripts and sidebars, picks the main article, converts it to Markdown, and adds YAML frontmatter.

- **Free**: unlimited single-URL clipping, clean article conversion, basic YAML frontmatter (`title`, `source`, `clipped_at`). Works on desktop and mobile (`isDesktopOnly: false`).
- **Pro ($19 one-time lifetime license)**: batch clipping, advanced metadata, outline and links sections, custom frontmatter template, custom folder and filename pattern, and an optional hybrid Web Extract API bridge.

## Payment required for full access

ClipMark is **freemium**. The core plugin is free and open source (MIT). **Payment is required for full access to the Pro features.**

| | Free | Pro — $19 one-time lifetime license |
| --- | --- | --- |
| Single-URL clipping | Unlimited | Unlimited |
| Clean article → Markdown | ✓ | ✓ |
| Basic YAML frontmatter (`title`, `source`, `clipped_at`) | ✓ | ✓ |
| Batch clip (clipboard or list, up to 50 URLs) | — | ✓ |
| Advanced metadata (OGP, Twitter Card, JSON-LD, author, published date, description, reading time, tags) | — | ✓ |
| Auto-generated `## Outline` and `## Links` sections | — | ✓ |
| Custom YAML frontmatter template | — | ✓ |
| Custom folder and filename pattern (`{{date}}-{{slug}}`, etc.) | — | ✓ |
| Optional hybrid extraction with your own RapidAPI key (Web Extract API) | — | ✓ |
| License re-check with 7-day offline grace cache | — | ✓ |

**Buy ClipMark Pro ($19 one-time):** https://gaiceson.gumroad.com/l/clipmark-pro

After purchase, Gumroad shows a license key on the receipt. Open **Settings → ClipMark**, paste the key into **License key**, and select **Verify**. Pro features unlock immediately.

- License verification uses Gumroad's public License API (`https://api.gumroad.com/v2/licenses/verify`) with `increment_uses_count=false`, so periodic checks never inflate your usage count.
- A verified Pro license is cached for **7 days offline**. If Gumroad cannot be reached (network or server error), Pro stays active during that grace period. Refunded, disputed or charged-back purchases lock immediately.
- ClipMark checks the stored license at most once every 24 hours in the background.

## Network use

ClipMark does not include client-side telemetry, analytics, dynamic ads, or self-updaters. It makes network requests only for the following, using Obsidian's `requestUrl` (so it works on desktop and mobile):

1. **The page URL you enter** — fetched to convert that web page into Markdown. No other data is sent.
2. **Gumroad license verification** — when you save a license key (at most once every 24 hours), ClipMark sends the key and product ID to `https://api.gumroad.com/v2/licenses/verify` to confirm your Pro license.
3. **Optional hybrid extraction (off by default)** — if you enable **Use Web Extract API for complex pages** and enter your own RapidAPI key, ClipMark sends the URL and your RapidAPI key to `https://web-extract-api-url-to-markdown-metadata-links.p.rapidapi.com/v1/extract` (RapidAPI's Web Extract API, running on a Cloudflare Worker). This is useful for JavaScript-heavy pages that do not include article text in their initial HTML. If the request fails, ClipMark falls back to a direct page fetch. Your RapidAPI key is stored locally in the plugin's `data.json`.

ClipMark does not send your vault contents or notes anywhere. No account is required to use the Free features.

## Usage

1. Select the ribbon icon (**scissors**) or run the command **ClipMark: Clip web page from URL**.
2. Paste a URL and select **Clip**. ClipMark saves the note to `Clippings` (Free) or your configured folder (Pro) and opens it.
3. Other commands:
   - **ClipMark: Batch clip URLs** — paste a list of URLs, one per line (Pro; up to 50 URLs per run).
   - **ClipMark: Clip URL from clipboard** — clips the URL currently on your clipboard.
   - **ClipMark: Verify Pro license** — re-checks your saved license key with Gumroad.

### Filename pattern placeholders (Pro)

`{{date}}`, `{{time}}`, `{{datetime}}`, `{{slug}}`, `{{title}}`, `{{domain}}`, `{{author}}`. Default: `{{date}}-{{slug}}`.

### Frontmatter template placeholders (Pro)

`{{title}}`, `{{source}}`, `{{clipped_at}}`, `{{date}}`, `{{time}}`, `{{slug}}`, `{{author}}`, `{{published}}`, `{{description}}`, `{{site_name}}` (or `{{site}}`), `{{reading_time}}`, `{{word_count}}`, `{{image}}`, `{{domain}}`, `{{language}}`, `{{canonical}}`, `{{tags}}`, `{{tag_list}}`.

Put scalar placeholders in double quotes, for example `title: "{{title}}"`. Use `{{tags}}` unquoted to expand to a YAML list (`tags: {{tags}}` → `tags: ["ai", "research"]`).

## Installation

### From the Obsidian Community directory (after review)

Open **Settings → Community plugins → Browse**, search for **ClipMark**, and select **Install**, then **Enable**.

### Manual / beta install (BRAT or manual)

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release: https://github.com/gaiceson/clipmark-web-clipper/releases/tag/1.0.0
2. Copy them into `<your-vault>/.obsidian/plugins/clipmark-web-clipper/`.
3. In Obsidian, enable **ClipMark - Web to Markdown Clipper** under **Settings → Community plugins**.

With [BRAT](https://github.com/TfTHacker/obsidian42-brat), add `gaiceson/clipmark-web-clipper`.

## Privacy

ClipMark runs locally in Obsidian. The only third-party requests are the ones listed under **Network use** above. Stored settings (including an optional license key and RapidAPI key) live in `.obsidian/plugins/clipmark-web-clipper/data.json` inside your vault.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Ohtoson.

"ClipMark" is not affiliated with or endorsed by Obsidian. Obsidian is a trademark of Dynalist Inc.

## Development

```bash
npm install
npm run typecheck
npm test          # Vitest unit/integration suite (159 tests)
npm run smoke     # loads the built main.js with a mocked Obsidian module and clips a fixture end-to-end
npm run smoke:live # optional: same built bundle against two live public web pages (needs internet)
npm run build     # esbuild -> main.js (not minified, not obfuscated)
```

Source is TypeScript under `src/`; tests are under `tests/`. The production bundle `main.js` is generated by `esbuild` with no minification or obfuscation, so it can be reviewed directly.
