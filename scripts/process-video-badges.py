"""Process uploaded Dolby / HDR10+ logos into tightly cropped dark-frame badge assets.

Outputs go into public/assets/video-badges/ and a dark preview sheet is saved
to the path passed as --preview (optional).
"""

from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont


def crop_to_alpha(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    alpha = rgba.getchannel("A")
    bbox = alpha.getbbox()
    return rgba.crop(bbox) if bbox else rgba


def thicken_alpha(img: Image.Image, radius_px: int) -> Image.Image:
    """Slightly dilate alpha channel so thin subtitles (CINEMA / VISION / Atmos) stay crisp at small sizes."""
    if radius_px <= 0:
        return img
    rgba = img.convert("RGBA")
    pad = radius_px + 2
    padded = Image.new("RGBA", (rgba.width + pad * 2, rgba.height + pad * 2), (255, 255, 255, 0))
    padded.paste(rgba, (pad, pad))
    alpha = padded.getchannel("A")
    # MaxFilter size must be odd: 3 = +1px, 5 = +2px, 7 = +3px
    size = radius_px * 2 + 1
    thick = alpha.filter(ImageFilter.MaxFilter(size=size))
    # Slight smooth blend keeps curves clean instead of blocky
    soft = thick.filter(ImageFilter.GaussianBlur(radius=0.6))
    blended = soft.point(lambda p: 0 if p < 24 else min(255, int((p - 24) * 1.18)))
    out = Image.new("RGBA", padded.size, (255, 255, 255, 0))
    out.putalpha(blended)
    return out


def recolor_monochrome_to_white(src: Path, dst: Path, thicken_px: int = 0) -> tuple[int, int]:
    """Turn a black-on-transparent (or black-on-white) logo into crisp pure white RGBA."""
    img = Image.open(src).convert("RGBA")
    pixels = img.load()
    w, h = img.size

    # Detect whether corners are transparent or opaque white
    corner_alpha = img.getpixel((0, 0))[3]
    has_transparent_bg = corner_alpha < 30

    out = Image.new("RGBA", (w, h), (255, 255, 255, 0))
    op = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            if has_transparent_bg:
                # Preserve exact anti-aliased alpha, force RGB pure white
                op[x, y] = (255, 255, 255, a)
            else:
                # Luminance-derived alpha for black-on-white artwork
                lum = 0.299 * r + 0.587 * g + 0.114 * b
                new_a = int(max(0, min(255, (255.0 - lum) * (a / 255.0))))
                op[x, y] = (255, 255, 255, new_a)

    if thicken_px > 0:
        out = thicken_alpha(out, thicken_px)

    cropped = crop_to_alpha(out)
    dst.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(dst, "PNG", optimize=True)
    return cropped.size


def process_hdr10_plus(src: Path, dst: Path) -> tuple[int, int]:
    """Remove white background from HDR10+ JPEG, keep rainbow prism + crisp white HDR/+ text."""
    img = Image.open(src).convert("RGBA")
    w, h = img.size
    pixels = img.load()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    op = out.load()

    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            # Distance from pure white (255, 255, 255)
            max_c = max(r, g, b)
            min_c = min(r, g, b)
            sat = (max_c - min_c) / max_c if max_c > 0 else 0.0
            dist_white = ((255 - r) ** 2 + (255 - g) ** 2 + (255 - b) ** 2) ** 0.5

            if dist_white < 22 and sat < 0.08:
                # Pure white background -> fully transparent
                op[x, y] = (0, 0, 0, 0)
            elif sat < 0.12 and max_c < 90:
                # Black "HDR" and "+" text -> crisp pure white for dark video frames
                lum = 0.299 * r + 0.587 * g + 0.114 * b
                alpha = int(max(0, min(255, 255 - lum)))
                op[x, y] = (255, 255, 255, alpha)
            elif sat < 0.12 and max_c < 235:
                # Anti-aliased grey edge around black text -> smooth white edge
                lum = 0.299 * r + 0.587 * g + 0.114 * b
                alpha = int(max(0, min(255, (245.0 - lum) * 1.15)))
                op[x, y] = (255, 255, 255, alpha)
            else:
                # Colored rainbow prism / gradient "10" -> keep vivid color with smooth alpha
                alpha = 255 if dist_white > 48 else int(max(0, min(255, (dist_white - 22) * 9.8)))
                op[x, y] = (r, g, b, alpha)

    cropped = crop_to_alpha(out)
    dst.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(dst, "PNG", optimize=True)
    return cropped.size


def build_preview_sheet(items: list[tuple[str, Path, str]], out_path: Path) -> None:
    cw, row_h, pad = 1000, 120, 32
    header_h = 72
    total_h = header_h + len(items) * row_h + pad
    sheet = Image.new("RGBA", (cw, total_h), (14, 17, 24, 255))
    draw = ImageDraw.Draw(sheet)

    try:
        title_font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 26)
        label_font = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 19)
        sub_font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 15)
    except OSError:
        title_font = label_font = sub_font = ImageFont.load_default()

    draw.text((pad, 22), "L-MPV Video & Dolby Badge Assets (Tightly Cropped, Dark Frame Preview)", fill=(241, 245, 249, 255), font=title_font)

    for idx, (label, path, note) in enumerate(items):
        y0 = header_h + idx * row_h
        # Card background simulating dark video frame
        draw.rounded_rectangle((pad, y0 + 8, cw - pad, y0 + row_h - 8), radius=12, fill=(22, 26, 36, 255), outline=(55, 65, 81, 255), width=1)
        draw.text((pad + 24, y0 + 30), label, fill=(248, 250, 252, 255), font=label_font)
        draw.text((pad + 24, y0 + 58), note, fill=(148, 163, 184, 255), font=sub_font)

        logo = Image.open(path).convert("RGBA")
        max_h = 60
        max_w = 340
        scale = min(max_w / logo.width, max_h / logo.height)
        nw, nh = max(1, int(logo.width * scale)), max(1, int(logo.height * scale))
        resized = logo.resize((nw, nh), Image.Resampling.LANCZOS)
        lx = cw - pad - 28 - nw
        ly = y0 + (row_h - nh) // 2
        sheet.alpha_composite(resized, (lx, ly))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, "PNG")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--upload-dir", required=True)
    parser.add_argument("--out-dir", default="public/assets/video-badges")
    parser.add_argument("--preview", default="")
    args = parser.parse_args()

    up = Path(args.upload_dir)
    out = Path(args.out_dir)

    jobs = [
        ("Dolby Cinema", up / "media_1798867640214_599c2f59.png", out / "dolby-cinema.png", "mono", 4, "Video (DV) + Dolby Audio — hides duplicate codec"),
        ("Dolby Vision", up / "media_1798867656051_928e62fb.png", out / "dolby-vision.png", "mono", 1, "Dolby Vision video (non-Dolby audio)"),
        ("HDR10+", up / "media_1798867645142_0c36bac9.jpg", out / "hdr10-plus.png", "hdr10p", 0, "MediaInfo HDR10+ / SMPTE ST 2094 metadata"),
        ("Dolby Atmos (Horizontal)", up / "media_1798868276201_bfe6c343.png", out / "dolby-atmos-horizontal.png", "mono", 1, "Video + Dolby Atmos audio"),
        ("Dolby Atmos (Vertical)", up / "media_1798868276201_75b6e33e.png", out / "dolby-atmos-vertical.png", "mono", 1, "Audio-only Atmos playback (no video)"),
    ]

    preview_items: list[tuple[str, Path, str]] = []
    for label, src, dst, kind, thicken_px, note in jobs:
        if kind == "mono":
            w, h = recolor_monochrome_to_white(src, dst, thicken_px=thicken_px)
        else:
            w, h = process_hdr10_plus(src, dst)
        print(f"OK {dst.name}: {w}x{h}")
        preview_items.append((label, dst, f"{w}x{h} px  ·  {note}"))

    if args.preview:
        build_preview_sheet(preview_items, Path(args.preview))
        print(f"PREVIEW {args.preview}")


if __name__ == "__main__":
    main()
