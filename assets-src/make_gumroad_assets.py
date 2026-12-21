#!/usr/bin/env python3
"""Generate ClipMark Pro Gumroad cover (1280x720), thumbnail (600x600) and quick-start PDF."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
ASSETS.mkdir(parents=True, exist_ok=True)
FONTS = Path("/workspace/.fonts")

EXTRA = str(FONTS / "Pretendard-ExtraBold.ttf")
BOLD = str(FONTS / "Pretendard-Bold.ttf")
SEMI = str(FONTS / "Pretendard-SemiBold.ttf")
MED = str(FONTS / "Pretendard-Medium.ttf")
REG = str(FONTS / "Pretendard-Regular.ttf")


def font(path, size):
    return ImageFont.truetype(path, size)


def vertical_gradient(w, h, top=(11, 18, 32), bottom=(30, 27, 75)):
    img = Image.new("RGB", (w, h), top)
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(top[0] + (bottom[0] - top[0]) * t)
        g = int(top[1] + (bottom[1] - top[1]) * t)
        b = int(top[2] + (bottom[2] - top[2]) * t)
        for x in range(w):
            px[x, y] = (r, g, b)
    return img


def glow(base, center, radius, color=(124, 92, 255), alpha=110):
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    d.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(*color, alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(radius // 2))
    base.alpha_composite(layer)


def draw_document_icon(draw, x, y, size, accent=(139, 92, 246), accent2=(56, 189, 248)):
    # Rounded note card
    draw.rounded_rectangle((x, y, x + size, y + size * 1.18), radius=int(size * 0.14), fill=(248, 250, 252, 255))
    # Folded corner
    fold = int(size * 0.24)
    draw.polygon(
        [(x + size - fold, y), (x + size, y + fold), (x + size - fold, y + fold)],
        fill=(203, 213, 225, 255),
    )
    # Paperclip accent (two nested arcs drawn as rounded rectangles)
    cx = x + size * 0.28
    cy = y - size * 0.10
    draw.rounded_rectangle((cx, cy, cx + size * 0.17, cy + size * 0.72), radius=int(size * 0.085), outline=(*accent, 255), width=max(6, int(size * 0.055)))
    draw.rounded_rectangle((cx + size * 0.06, cy + size * 0.10, cx + size * 0.11, cy + size * 0.58), radius=int(size * 0.03), outline=(*accent, 255), width=max(4, int(size * 0.045)))
    # Text lines on the note
    line_x = x + size * 0.17
    line_y = y + size * 0.44
    widths = [0.66, 0.52, 0.60, 0.38]
    for i, wfrac in enumerate(widths):
        yy = line_y + i * size * 0.15
        color = (*accent2, 255) if i == 0 else (71, 85, 105, 255)
        draw.rounded_rectangle(
            (line_x, yy, line_x + size * wfrac, yy + max(5, int(size * 0.05))),
            radius=3,
            fill=color,
        )
    # Markdown # accent
    draw.text((x + size * 0.16, y + size * 0.14), "#", font=font(EXTRA, int(size * 0.26)), fill=(*accent, 255))


def make_cover():
    W, H = 1280, 720
    base = vertical_gradient(W, H).convert("RGBA")
    glow(base, (1100, 80), 360, (139, 92, 246), 110)
    glow(base, (120, 660), 320, (56, 189, 248), 70)
    glow(base, (980, 600), 220, (236, 72, 153), 45)

    # Subtle grid dots
    dots = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dots)
    for gx in range(40, W, 40):
        for gy in range(40, H, 40):
            dd.ellipse((gx - 1, gy - 1, gx + 1, gy + 1), fill=(148, 163, 184, 35))
    base.alpha_composite(dots)

    draw = ImageDraw.Draw(base)
    # Card behind icon
    draw.rounded_rectangle((76, 112, 402, 606), radius=36, fill=(15, 23, 42, 150), outline=(148, 163, 184, 70), width=2)
    draw_document_icon(draw, 142, 168, 196)

    # Brand eyebrow
    draw.text((466, 96), "O B S I D I A N   P L U G I N", font=font(SEMI, 24), fill=(147, 197, 253, 255))
    draw.text((466, 144), "ClipMark Pro", font=font(EXTRA, 104), fill=(255, 255, 255, 255))
    draw.text((470, 274), "Web to Markdown &", font=font(BOLD, 54), fill=(226, 232, 240, 255))
    draw.text((470, 338), "Research Clipper", font=font(BOLD, 54), fill=(226, 232, 240, 255))

    draw.text(
        (470, 424),
        "Clean Markdown notes with YAML frontmatter, metadata,",
        font=font(REG, 27),
        fill=(203, 213, 225, 255),
    )
    draw.text(
        (470, 460),
        "outline, links and batch clipping — desktop & mobile.",
        font=font(REG, 27),
        fill=(203, 213, 225, 255),
    )

    # Feature pills
    pills = ["Batch clip", "OGP + JSON-LD", "Custom templates", "Outline & Links"]
    px = 470
    for text in pills:
        f = font(SEMI, 22)
        tw = draw.textlength(text, font=f)
        w = int(tw + 38)
        draw.rounded_rectangle((px, 520, px + w, 566), radius=23, fill=(99, 102, 241, 75), outline=(165, 180, 252, 160), width=2)
        draw.text((px + 19, 531), text, font=f, fill=(238, 242, 255, 255))
        px += w + 12
        if px > 1190:
            break

    # Price badge
    badge = "$19 one-time lifetime license"
    f = font(BOLD, 24)
    tw = draw.textlength(badge, font=f)
    bx = W - tw - 78
    draw.rounded_rectangle((bx - 20, 628, W - 48, 680), radius=26, fill=(16, 185, 129, 220))
    draw.text((bx, 640), badge, font=f, fill=(6, 40, 28, 255))

    out = ASSETS / "clipmark-pro-cover-1280x720.png"
    base.convert("RGB").save(out, "PNG", optimize=True)
    print("wrote", out)
    return base.convert("RGB")


def make_thumbnail(cover):
    # Crop/scale a clean square from the icon card + brand.
    W = H = 600
    img = vertical_gradient(W, H, (11, 18, 32), (49, 46, 129)).convert("RGBA")
    glow(img, (480, 80), 260, (139, 92, 246), 120)
    glow(img, (100, 540), 240, (56, 189, 248), 75)
    draw = ImageDraw.Draw(img)
    draw_document_icon(draw, 174, 110, 252)
    title = "ClipMark Pro"
    f = font(EXTRA, 70)
    tw = draw.textlength(title, font=f)
    draw.text(((W - tw) / 2, 430), title, font=f, fill=(255, 255, 255, 255))
    sub = "Web to Markdown Clipper"
    f2 = font(MED, 28)
    tw2 = draw.textlength(sub, font=f2)
    draw.text(((W - tw2) / 2, 520), sub, font=f2, fill=(203, 213, 225, 255))
    out = ASSETS / "clipmark-pro-thumbnail-600x600.png"
    img.convert("RGB").save(out, "PNG", optimize=True)
    print("wrote", out)


def make_quickstart_pdf():
    out = ASSETS / "ClipMark-Pro-Quickstart.pdf"
    doc = SimpleDocTemplate(
        str(out),
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title="ClipMark Pro — Quick Start & License Activation",
        author="Ohtoson",
    )
    styles = getSampleStyleSheet()
    title = ParagraphStyle("TitleX", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=24, leading=28, textColor=HexColor("#111827"), spaceAfter=4)
    sub = ParagraphStyle("SubX", parent=styles["Normal"], fontName="Helvetica", fontSize=11, leading=15, textColor=HexColor("#4b5563"), spaceAfter=14)
    h2 = ParagraphStyle("H2X", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=14, leading=18, textColor=HexColor("#4338ca"), spaceBefore=12, spaceAfter=6)
    body = ParagraphStyle("BodyX", parent=styles["Normal"], fontName="Helvetica", fontSize=10.5, leading=15, textColor=HexColor("#111827"), spaceAfter=6)
    small = ParagraphStyle("SmallX", parent=styles["Normal"], fontName="Helvetica", fontSize=9, leading=12.5, textColor=HexColor("#6b7280"))
    mono = ParagraphStyle("MonoX", parent=styles["Code"], fontName="Courier", fontSize=9.5, leading=13, textColor=HexColor("#111827"), leftIndent=8, spaceAfter=4)

    story = []
    story.append(Paragraph("ClipMark Pro", title))
    story.append(Paragraph("Web to Markdown &amp; Research Clipper for Obsidian — Quick Start &amp; License Activation", sub))

    story.append(Paragraph("1. Install the plugin", h2))
    story.append(Paragraph(
        "Download <b>main.js</b>, <b>manifest.json</b> and <b>styles.css</b> from the latest GitHub release "
        "(github.com/gaiceson/clipmark-web-clipper/releases), then copy them into "
        "<font face='Courier'>&lt;your-vault&gt;/.obsidian/plugins/clipmark-web-clipper/</font>. "
        "In Obsidian open <b>Settings → Community plugins</b> and enable <b>ClipMark - Web to Markdown Clipper</b>. "
        "On mobile, use the GitHub release or BRAT (add <font face='Courier'>gaiceson/clipmark-web-clipper</font>).", body))

    story.append(Paragraph("2. Activate ClipMark Pro", h2))
    story.append(Paragraph(
        "Your Gumroad receipt includes a unique license key. In Obsidian open <b>Settings → ClipMark</b>, paste the key into "
        "<b>License key</b> and select <b>Verify</b>. The status changes to <b>Pro active</b> and all Pro features unlock immediately.", body))
    story.append(Paragraph(
        "ClipMark verifies the key with Gumroad's License API (api.gumroad.com) at most once every 24 hours with "
        "<font face='Courier'>increment_uses_count=false</font>. A verified license is cached for <b>7 days offline</b>: if Gumroad "
        "cannot be reached, Pro stays active during that grace period. Refunded, disputed or charged-back purchases lock immediately.", body))

    story.append(Paragraph("3. Clip web pages", h2))
    story.append(Paragraph(
        "Select the scissors ribbon icon or run <b>ClipMark: Clip web page from URL</b>, paste a URL and select <b>Clip</b>. "
        "For multiple pages run <b>ClipMark: Batch clip URLs</b> (up to 50 URLs per run) or <b>ClipMark: Clip URL from clipboard</b>.", body))

    story.append(Paragraph("Pro features included with your license", h2))
    features = [
        ["Feature", "What it does"],
        ["Batch clipping", "Clip up to 50 URLs from a list or clipboard in one run"],
        ["Advanced metadata", "OGP, Twitter Card, JSON-LD, author, published date, description, reading time, tags"],
        ["Outline & Links", "Automatically appends ## Outline and ## Links sections to each note"],
        ["Custom frontmatter", "YAML template with {{placeholders}} (title, source, clipped_at, author, tags, ...)"],
        ["Custom folder & filename", "Folder path and filename pattern such as {{date}}-{{slug}}"],
        ["Hybrid extraction (optional)", "Use your own RapidAPI key for Web Extract API on JavaScript-heavy pages"],
    ]
    table = Table([[Paragraph(f"<b>{a}</b>" if i == 0 else a, body), Paragraph(f"<b>{b}</b>" if i == 0 else b, body)] for i, (a, b) in enumerate(features)], colWidths=[48 * mm, 120 * mm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), HexColor("#eef2ff")),
        ("TEXTCOLOR", (0, 0), (-1, 0), HexColor("#312e81")),
        ("GRID", (0, 0), (-1, -1), 0.4, HexColor("#d1d5db")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(table)
    story.append(Spacer(1, 8))

    story.append(Paragraph("Optional: Web Extract API bridge", h2))
    story.append(Paragraph(
        "If a page is rendered by JavaScript and the direct fetch returns little text, enable <b>Use Web Extract API for complex pages</b> "
        "in Settings → ClipMark and paste your own RapidAPI key. ClipMark sends the URL and your key only to "
        "<font face='Courier'>web-extract-api-url-to-markdown-metadata-links.p.rapidapi.com</font>. The API's free plan includes 500 requests/month "
        "(rapidapi.com/ohtoson/api/web-extract-api-url-to-markdown-metadata-links). If the request fails, ClipMark falls back to a direct page fetch.", body))

    story.append(Paragraph("Troubleshooting", h2))
    story.append(Paragraph(
        "<b>\"That license key was not recognized\"</b> — copy the full key from your Gumroad receipt and check for extra spaces. "
        "License keys are usually formatted like <font face='Courier'>XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX</font>.", body))
    story.append(Paragraph(
        "<b>Offline for more than 7 days</b> — connect to the internet and select <b>Verify now</b> in Settings → ClipMark to refresh the cache.", body))
    story.append(Paragraph(
        "<b>Page content looks empty</b> — the site may render content with JavaScript. Try the direct URL again or use the optional Web Extract API bridge.", body))

    story.append(Spacer(1, 10))
    story.append(Paragraph(
        "ClipMark is MIT-licensed open source. Pro unlocks the features above. Not affiliated with Obsidian. "
        "Product page: gaiceson.gumroad.com/l/clipmark-pro · Repository: github.com/gaiceson/clipmark-web-clipper", small))

    doc.build(story)
    print("wrote", out)


if __name__ == "__main__":
    cover = make_cover()
    make_thumbnail(cover)
    make_quickstart_pdf()
