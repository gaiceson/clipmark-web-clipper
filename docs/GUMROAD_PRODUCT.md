# ClipMark Pro — Gumroad product (created 2026-12-21 KST)

Created in the Gumroad account `gaiceson@gmail.com` (profile `마이더스손`). Existing products were not changed.

| Field | Value |
| --- | --- |
| Product name | ClipMark Pro — Web to Markdown & Research Clipper |
| Product type | Digital product (one-time purchase) |
| Price | **$19 one-time lifetime license** |
| Gumroad product id (`product_id`) | `JeCLNV6iPdrNDlAOojabQA==` |
| Gumroad short id (editor URL) | `ojldw` — https://gumroad.com/products/ojldw/edit |
| Permalink | `clipmark-pro` |
| Public page / checkout URL | https://gaiceson.gumroad.com/l/clipmark-pro |
| License keys | **Enabled** — Content → Insert → License key block added (unique key per sale) |
| Status | **Published** (2026-12-21 11:38 KST) |
| Cover | `assets/clipmark-pro-cover-1280x720.png` uploaded as the product cover |
| Thumbnail | `assets/clipmark-pro-thumbnail-600x600.png` uploaded |
| Included file | `assets/ClipMark-Pro-Quickstart.pdf` (5.3 KB) uploaded to Content |
| Evidence screenshot | `evidence/gumroad-product-page-2026-12-21.png` |

## Verification wiring in the plugin (`src/config.ts`, `src/license.ts`)

- Endpoint: `POST https://api.gumroad.com/v2/licenses/verify`
- Body: `product_id=JeCLNV6iPdrNDlAOojabQA==`, `license_key=<user key>`, `increment_uses_count=false`
- Active: `success=true` and purchase not refunded / disputed / chargebacked and no ended/failed/cancelled subscription in the past.
- Re-checked at most once every 24 h (plugin hourly tick + settings "Verify now").
- **Offline grace:** if Gumroad cannot be reached (network / server error), a previously valid Pro license stays active for up to **7 days** from the last successful verification (`OFFLINE_GRACE_MS`), then locks until the next successful verification. Refund / dispute / chargeback lock immediately.
- Checkout button in modal and settings opens `https://gaiceson.gumroad.com/l/clipmark-pro`.

## Live API check (2026-12-21 KST)

```
curl -X POST https://api.gumroad.com/v2/licenses/verify \
  -d 'product_id=JeCLNV6iPdrNDlAOojabQA==' -d 'license_key=00000000-00000000-00000000-00000000' \
  -d 'increment_uses_count=false'
→ HTTP 404 {"success":false,"message":"That license does not exist for the provided product."}
```

The public page `https://gaiceson.gumroad.com/l/clipmark-pro` returned HTTP 200 and shows `$19`, the cover image, the description, the outline/links/batch feature list, and the included Quick Start PDF.
