#!/usr/bin/env python3
"""
Regenerate all v5 2D/3D character, thumbnail, emote, avatar, mascot, collage, and fanart
assets in `repos/Momo/v5/site/img/` directly from the latest `momo-aloof.vrm` (sleek
ink-black-haired aloof Momo) and `momo-wraith.vrm` (~1.62m Chinese torn-white-linen wraith)
in `repos/Motions/site/models/` + the 3D study room (`v5/site/dev/render.html`), using
headless Playwright + SwiftShader WebGL and PIL post-processing.

Strict file ownership:
  - Only writes under `repos/Momo/v5/site/img/**` (and this script itself).
  - Never copies/commits 20MB `.vrm` binaries into `repos/Momo`.
"""
from __future__ import annotations

import base64
import contextlib
import http.server
import io
import math
import re
import socketserver
import threading
import urllib.parse
from pathlib import Path

import numpy as np
from PIL import (
    Image,
    ImageDraw,
    ImageEnhance,
    ImageFilter,
    ImageFont,
    ImageOps,
)
from playwright.sync_api import sync_playwright

TOOLS_DIR = Path(__file__).resolve().parent
MOMO_ROOT = TOOLS_DIR.parent
SITE_DIR = MOMO_ROOT / "v5" / "site"
IMG_OUT = SITE_DIR / "img"

MOTIONS_ROOT = (
    MOMO_ROOT.parent / "Motions"
    if (MOMO_ROOT.parent / "Motions" / "site" / "models" / "momo-aloof.vrm").is_file()
    else MOMO_ROOT.parent.parent / "Motions"
)
MODELS_DIR = MOTIONS_ROOT / "site" / "models"
MOTION_IMAGES = MOTIONS_ROOT / "assets" / "momo-games" / "img"
MOTION_HORROR_ASSETS = MOTIONS_ROOT / "site" / "assets" / "horror"
MOTION_IMAGE_DIRS = {
    "breach",
    "eye",
    "games",
    "phone",
    "real",
    "room",
    "scare",
    "scene",
    "vol",
    "vr",
}


# ---------------------------------------------------------------------------
# 1. Ephemeral Static Server mapping /models/* and /img/<dir>/* like server/app.py
# ---------------------------------------------------------------------------
class V5AssetHTTPHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path: str) -> str:
        rel = urllib.parse.urlsplit(path).path.lstrip("/")
        if rel == "models/momo-aloof.vrm":
            return str(MODELS_DIR / "momo-aloof.vrm")
        if rel == "models/momo-wraith.vrm":
            target = MODELS_DIR / "momo-wraith.vrm"
            return str(target if target.is_file() else MODELS_DIR / "momo-aloof.vrm")
        if rel.startswith("models/"):
            cand = MODELS_DIR / rel[len("models/") :]
            if cand.exists():
                return str(cand)
        if rel.startswith("assets/horror/"):
            cand = MOTION_HORROR_ASSETS / rel[len("assets/horror/") :]
            if cand.exists():
                return str(cand)
        parts = rel.split("/")
        if len(parts) >= 2 and parts[0] == "img" and parts[1] in MOTION_IMAGE_DIRS:
            cand = MOTION_IMAGES / "/".join(parts[1:])
            if cand.exists():
                return str(cand)
        fallback = SITE_DIR / rel
        return str(fallback)

    def log_message(self, *args) -> None:
        pass


class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


@contextlib.contextmanager
def serve_v5_stage():
    if not (MODELS_DIR / "momo-aloof.vrm").is_file():
        raise FileNotFoundError(f"Missing {MODELS_DIR / 'momo-aloof.vrm'}")
    server = ThreadedHTTPServer(("127.0.0.1", 0), V5AssetHTTPHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{port}"
    finally:
        server.shutdown()
        server.server_close()


def decode_data_url(data_url: str) -> Image.Image:
    raw = base64.b64decode(data_url.split(",", 1)[1])
    return Image.open(io.BytesIO(raw)).convert("RGBA")


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc" if bold else "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc" if bold else "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
        "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/DejaVuSans.ttf",
    ]
    for c in candidates:
        if Path(c).is_file():
            try:
                return ImageFont.truetype(c, size=size)
            except Exception:
                pass
    return ImageFont.load_default()


# ---------------------------------------------------------------------------
# 2. Hand-Crafted Vector SVGs for Host Avatars & Favicon (`img/ui/*.svg`)
# ---------------------------------------------------------------------------
def build_host_svgs(ui_dir: Path) -> list[Path]:
    """
    Craft refined vector SVG portraits matching `momo-aloof.vrm`:
      - Sleek dark ink-black long straight hair `#1f2026` (`#15161b` depth, `#2f323d` crown sheen)
      - Hime cheek-framing straight side-locks + parted blunt/swept bangs
      - Champagne-silver double-bar pearl hairpin on her right temple (viewer's left)
      - Pale porcelain oval face (`#f5ede8`) with softly rounded natural chin
      - Quiet aloof dark almond eyes (`#1b1b22`) with upper-lateral moist catchlight
      - Relaxed off-white Henley top (`#f2f3f6`) with subtle dusty-rose/slate collar (`#8d808c`)
    """

    def assemble_svg(clip_def: str, bg_def: str, bg_rect: str, eyes_layer: str, mouth_layer: str, extra_defs: str = "", skin_fill: str = "#f5ede8", blush_op: str = ".28") -> str:
        return (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">\n'
            f"<defs>{clip_def}{bg_def}{extra_defs}</defs>\n"
            '<g clip-path="url(#c)">\n'
            f"  {bg_rect}\n"
            "  <!-- Back sleek ink-black long straight hair -->\n"
            '  <path d="M13.2 64L15.0 31C15.4 17.2 22.2 10.6 32 10.6C41.8 10.6 48.6 17.2 49.0 31L50.8 64Z" fill="#181920"/>\n'
            '  <path d="M15.2 64L16.8 31.5C17.2 18.6 23.2 12.0 32 12.0C40.8 12.0 46.8 18.6 47.2 31.5L48.8 64Z" fill="#1f2026"/>\n'
            "  <!-- Study Henley tee & dusty-rose/slate ribbed collar -->\n"
            '  <path d="M15.2 64C16.8 54.6 22.6 50.6 32 50.6C41.4 50.6 47.2 54.6 48.8 64Z" fill="#f1f2f6"/>\n'
            '  <path d="M24.2 51.3C26.4 54.8 37.6 54.8 39.8 51.3L38.3 50.5C36.5 53.1 27.5 53.1 25.7 50.5Z" fill="#8e808c"/>\n'
            '  <rect x="30.7" y="53.4" width="2.6" height="9.2" rx="0.8" fill="#e5e3ea" stroke="#9b8e99" stroke-width="0.45"/>\n'
            '  <circle cx="32" cy="55.8" r="0.62" fill="#fbf9f6" stroke="#8e808c" stroke-width="0.35"/>\n'
            '  <circle cx="32" cy="59.4" r="0.62" fill="#fbf9f6" stroke="#8e808c" stroke-width="0.35"/>\n'
            "  <!-- Porcelain neck & softly rounded natural oval face -->\n"
            '  <path d="M28.8 44.5H35.2V51.8C33.8 53.0 30.2 53.0 28.8 51.8Z" fill="#e7dbd5"/>\n'
            '  <path d="M28.8 45.2C30.4 47.2 33.6 47.2 35.2 45.2V47.6C33.5 48.9 30.5 48.9 28.8 47.6Z" fill="#d9c9c2" opacity=".65"/>\n'
            f'  <path d="M20.3 31.8C20.3 22.6 25.1 18.6 32 18.6C38.9 18.6 43.7 22.6 43.7 31.8C43.7 39.7 38.5 46.1 32 46.2C25.5 46.1 20.3 39.7 20.3 31.8Z" fill="{skin_fill}"/>\n'
            "  <!-- Subtle eyebrows & muted blush -->\n"
            '  <path d="M24.2 30.8C25.8 30.3 27.9 30.3 29.5 30.7M34.5 30.7C36.1 30.3 38.2 30.3 39.8 30.8" stroke="#25262e" stroke-width="0.78" fill="none" stroke-linecap="round" opacity=".78"/>\n'
            f'  <ellipse cx="23.8" cy="38.5" rx="2.1" ry="1.05" fill="#e7b6b2" opacity="{blush_op}"/>\n'
            f'  <ellipse cx="40.2" cy="38.5" rx="2.1" ry="1.05" fill="#e7b6b2" opacity="{blush_op}"/>\n'
            '  <path d="M31.8 37.2L31.5 38.1L32.2 38.3" stroke="#ccb7b0" stroke-width="0.55" fill="none" stroke-linecap="round"/>\n'
            f"  {eyes_layer}\n"
            f"  {mouth_layer}\n"
            "  <!-- Hime straight side-locks & parted bangs -->\n"
            '  <path d="M17.2 27.5C17.2 17.8 23.0 12.0 32 12.0C41.0 12.0 46.8 17.8 46.8 27.5L46.4 61.5H43.1L42.8 33.2C41.2 30.8 36.8 29.0 31.8 25.2C29.7 28.0 28.4 30.2 27.9 31.8C27.2 29.6 27.1 27.2 27.5 24.8C24.8 27.4 22.4 30.2 21.2 33.2L20.9 61.5H17.6Z" fill="#1f2026"/>\n'
            '  <path d="M21.0 33.5L21.7 48.5H19.4L19.6 31.5ZM43.0 33.5L42.3 48.5H44.6L44.4 31.5Z" fill="#17181e"/>\n'
            "  <!-- Subtle ink-sheen crown arc -->\n"
            '  <path d="M21.2 21.0C24.2 17.8 28.2 16.6 32.0 16.6C35.8 16.6 39.8 17.8 42.8 21.0C39.6 19.3 35.8 18.4 32.0 18.4C28.2 18.4 24.4 19.3 21.2 21.0Z" fill="#323542" opacity=".62"/>\n'
            "  <!-- Champagne-silver double-bar pearl hairpin on right temple -->\n"
            '  <g transform="rotate(-13 21.8 27.5)">\n'
            '    <rect x="18.6" y="26.7" width="5.8" height="0.72" rx="0.36" fill="#d8dde6"/>\n'
            '    <rect x="18.6" y="27.8" width="5.8" height="0.68" rx="0.34" fill="#bfc6d4"/>\n'
            '    <circle cx="23.7" cy="27.3" r="0.82" fill="#fbfaf7" stroke="#9ea6b5" stroke-width="0.25"/>\n'
            '    <circle cx="22.1" cy="27.35" r="0.64" fill="#f5f4f0" stroke="#9ea6b5" stroke-width="0.22"/>\n'
            "  </g>\n"
            "</g>\n"
            "</svg>\n"
        )

    bg_grad = '<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e3e8f0"/><stop offset="100%" stop-color="#cfd7e3"/></linearGradient>'
    fav_grad = '<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e5eaf2"/><stop offset="100%" stop-color="#ced6e3"/></linearGradient>'
    x_grad = '<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#d7dde6"/><stop offset="100%" stop-color="#bcc4d0"/></linearGradient>'

    eyes_open = (
        '  <path d="M24.2 33.0C25.8 32.3 28.1 32.3 29.7 32.9M34.3 32.9C35.9 32.3 38.2 32.3 39.8 33.0" stroke="#bfa9a3" stroke-width="0.48" fill="none" stroke-linecap="round"/>\n'
        '  <path d="M23.7 34.9Q27.0 32.4 30.2 34.8Q27.0 37.0 23.7 34.9Z" fill="#faf9f8"/>\n'
        '  <path d="M33.8 34.8Q37.0 32.4 40.3 34.9Q37.0 37.0 33.8 34.8Z" fill="#faf9f8"/>\n'
        '  <ellipse cx="27.0" cy="34.8" rx="1.78" ry="1.92" fill="#1d1c22"/>\n'
        '  <ellipse cx="37.0" cy="34.8" rx="1.78" ry="1.92" fill="#1d1c22"/>\n'
        '  <ellipse cx="27.0" cy="35.3" rx="1.15" ry="0.72" fill="#3a3640" opacity=".65"/>\n'
        '  <ellipse cx="37.0" cy="35.3" rx="1.15" ry="0.72" fill="#3a3640" opacity=".65"/>\n'
        '  <circle cx="27.0" cy="34.85" r="0.88" fill="#0f0f13"/>\n'
        '  <circle cx="37.0" cy="34.85" r="0.88" fill="#0f0f13"/>\n'
        '  <circle cx="26.15" cy="34.05" r="0.62" fill="#ffffff"/>\n'
        '  <circle cx="36.15" cy="34.05" r="0.62" fill="#ffffff"/>\n'
        '  <circle cx="27.7" cy="35.6" r="0.28" fill="#ffffff" opacity=".55"/>\n'
        '  <circle cx="37.7" cy="35.6" r="0.28" fill="#ffffff" opacity=".55"/>\n'
        '  <path d="M23.5 34.9C25.1 32.7 28.6 32.6 30.3 34.7M33.7 34.7C35.4 32.6 38.9 32.7 40.5 34.9" stroke="#181920" stroke-width="1.22" fill="none" stroke-linecap="round"/>'
    )
    mouth_calm = '  <path d="M30.0 41.4Q32.0 41.95 34.0 41.4" stroke="#b27d77" stroke-width="1.05" fill="none" stroke-linecap="round"/>'

    eyes_closed = (
        '  <path d="M23.9 35.1C25.5 35.9 28.4 35.9 30.0 35.0M34.0 35.0C35.6 35.9 38.5 35.9 40.1 35.1" stroke="#1c1d24" stroke-width="1.25" fill="none" stroke-linecap="round"/>\n'
        '  <path d="M24.8 35.6L24.3 36.5M26.9 35.8L26.7 36.8M37.1 35.8L37.3 36.8M39.2 35.6L39.7 36.5" stroke="#1c1d24" stroke-width="0.65" stroke-linecap="round"/>'
    )
    mouth_closed = '  <path d="M30.2 41.4H33.8" stroke="#b27d77" stroke-width="1.0" fill="none" stroke-linecap="round"/>'

    eyes_void = (
        '  <path d="M26.4 37.3C26.1 39.8 26.7 42.1 26.2 44.8" stroke="#0b0c10" stroke-width="0.95" fill="none" stroke-linecap="round" opacity=".82"/>\n'
        '  <path d="M37.5 37.3C37.8 39.4 37.3 41.3 37.7 43.6" stroke="#0b0c10" stroke-width="0.9" fill="none" stroke-linecap="round" opacity=".78"/>\n'
        '  <ellipse cx="27.0" cy="35.0" rx="2.75" ry="2.85" fill="#050508"/>\n'
        '  <ellipse cx="37.0" cy="35.0" rx="2.75" ry="2.85" fill="#050508"/>\n'
        '  <circle cx="27.15" cy="35.1" r="0.38" fill="#eef2ff" opacity=".92"/>\n'
        '  <circle cx="36.85" cy="35.1" r="0.38" fill="#eef2ff" opacity=".92"/>'
    )
    mouth_void = '  <path d="M27.8 40.9C30.3 42.7 33.7 42.7 36.2 40.9" stroke="#7d4a49" stroke-width="1.0" fill="none" stroke-linecap="round"/>'

    written: list[Path] = []

    p_her = ui_dir / "av-her.svg"
    p_her.write_text(
        assemble_svg(
            clip_def='<clipPath id="c"><circle cx="32" cy="32" r="32"/></clipPath>',
            bg_def=bg_grad,
            bg_rect='<rect width="64" height="64" fill="url(#bg)"/>',
            eyes_layer=eyes_open,
            mouth_layer=mouth_calm,
        ),
        encoding="utf-8",
    )
    written.append(p_her)

    p_closed = ui_dir / "av-her-closed.svg"
    p_closed.write_text(
        assemble_svg(
            clip_def='<clipPath id="c"><circle cx="32" cy="32" r="32"/></clipPath>',
            bg_def=bg_grad,
            bg_rect='<rect width="64" height="64" fill="url(#bg)"/>',
            eyes_layer=eyes_closed,
            mouth_layer=mouth_closed,
        ),
        encoding="utf-8",
    )
    written.append(p_closed)

    p_x = ui_dir / "av-her_x.svg"
    p_x.write_text(
        assemble_svg(
            clip_def='<clipPath id="c"><circle cx="32" cy="32" r="32"/></clipPath>',
            bg_def=x_grad,
            bg_rect='<rect width="64" height="64" fill="url(#bg)"/>',
            eyes_layer=eyes_void,
            mouth_layer=mouth_void,
            skin_fill="#ece6e5",
            blush_op=".12",
        ),
        encoding="utf-8",
    )
    written.append(p_x)

    p_fav = ui_dir / "favicon.svg"
    p_fav.write_text(
        assemble_svg(
            clip_def='<clipPath id="c"><rect width="64" height="64" rx="15"/></clipPath>',
            bg_def=fav_grad,
            bg_rect='<rect width="64" height="64" fill="url(#bg)"/>',
            eyes_layer=eyes_open,
            mouth_layer=mouth_calm,
        ),
        encoding="utf-8",
    )
    written.append(p_fav)

    p_eye = ui_dir / "av-her-eye.svg"
    if p_eye.is_file():
        old_eye_svg = p_eye.read_text(encoding="utf-8")
        m = re.search(r"(<clipPath id=\"e1\">.*?</clipPath><image [^>]+/><clipPath id=\"e2\">.*?</clipPath><image [^>]+/>)", old_eye_svg)
        if m:
            real_eye_fragment = m.group(1)
            p_eye.write_text(
                assemble_svg(
                    clip_def='<clipPath id="c"><circle cx="32" cy="32" r="32"/></clipPath>',
                    bg_def=bg_grad,
                    bg_rect='<rect width="64" height="64" fill="url(#bg)"/>',
                    eyes_layer="  " + real_eye_fragment,
                    mouth_layer=mouth_calm,
                ),
                encoding="utf-8",
            )
            written.append(p_eye)

    return written


# ---------------------------------------------------------------------------
# 3. PIL Post-Processing Helpers (Day 0 Camcorder, Emote Accents, Fanart Media)
# ---------------------------------------------------------------------------
def apply_day0_trial_camcorder_grade(im: Image.Image) -> Image.Image:
    base = im.convert("RGB").resize((448, 252), Image.Resampling.BILINEAR).resize((640, 360), Image.Resampling.BICUBIC)
    draw = ImageDraw.Draw(base, "RGBA")

    p0 = (318, 332)
    p1 = (394, 349)
    draw.line([(p0[0] + 1, p0[1] + 3), (p1[0] + 1, p1[1] + 3)], fill=(10, 12, 18, 135), width=5)
    draw.line([p0, p1], fill=(218, 172, 48, 245), width=4)
    draw.line([(p0[0], p0[1] - 1), (p1[0], p1[1] - 1)], fill=(250, 222, 112, 195), width=1)
    draw.line([(p0[0] - 7, p0[1] - 2), p0], fill=(34, 36, 44, 245), width=2)
    draw.line([(p1[0] - 11, p1[1] - 2), (p1[0] + 2, p1[1] + 1)], fill=(45, 42, 36, 235), width=4)

    rng = np.random.default_rng(10001)
    arr = np.array(base, dtype=np.float32)
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]
    nx = (xx - w * 0.5) / (w * 0.5)
    ny = (yy - h * 0.5) / (h * 0.5)
    r = np.sqrt(nx * nx * 0.9 + ny * ny * 1.05)
    vig = np.clip(1.0 - np.clip((r - 0.48) / 0.78, 0.0, 1.0) ** 1.6 * 0.38, 0.55, 1.0)
    arr *= vig[:, :, None]

    arr[:, :, 1] *= 1.02
    arr[:, :, 2] *= 1.05
    luma_grain = rng.normal(0.0, 5.2, size=(h, w, 1)).astype(np.float32)
    chroma_grain = rng.normal(0.0, 2.4, size=(h, w, 3)).astype(np.float32)
    scan = ((yy % 2 == 0).astype(np.float32) * -1.8)[:, :, None]
    arr = np.clip(arr + luma_grain + chroma_grain + scan, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, mode="RGB")


def polish_transparent_cutout(
    im: Image.Image,
    out_size: int,
    rim_rgba: tuple[int, int, int, int] = (248, 250, 255, 175),
    rim_px: int = 2,
    boost_brightness: float = 1.16,
    boost_contrast: float = 1.08,
    feather_bottom: bool = True,
) -> Image.Image:
    arr = np.array(im.convert("RGBA"), dtype=np.float32)
    alpha = arr[:, :, 3]
    rgb = arr[:, :, :3]

    pil_rgb = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
    if boost_brightness != 1.0:
        pil_rgb = ImageEnhance.Brightness(pil_rgb).enhance(boost_brightness)
    if boost_contrast != 1.0:
        pil_rgb = ImageEnhance.Contrast(pil_rgb).enhance(boost_contrast)
    rgb = np.array(pil_rgb, dtype=np.float32)

    if feather_bottom:
        h, _ = alpha.shape
        yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
        bot_fade = np.clip((1.0 - yy) / 0.055, 0.0, 1.0)
        alpha = alpha * np.where(yy > 0.945, bot_fade, 1.0)

    clean = Image.fromarray(
        np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8),
        mode="RGBA",
    )
    clean = clean.resize((out_size, out_size), Image.Resampling.LANCZOS)

    if rim_px > 0:
        a_ch = clean.split()[3]
        dilated = a_ch.filter(ImageFilter.MaxFilter(rim_px * 2 + 1)).filter(ImageFilter.GaussianBlur(0.8))
        rim_alpha = ImageEnhance.Brightness(dilated).enhance(rim_rgba[3] / 255.0)
        rim_layer = Image.new("RGBA", (out_size, out_size), (rim_rgba[0], rim_rgba[1], rim_rgba[2], 0))
        rim_layer.putalpha(rim_alpha)
        clean = Image.alpha_composite(rim_layer, clean)

    return clean


def add_emote_badge(im: Image.Image, key: str, horror: bool = False) -> Image.Image:
    out = im.copy()
    d = ImageDraw.Draw(out, "RGBA")

    if horror:
        rng = np.random.default_rng(abs(hash(key)) % 10000 + 77)
        arr = np.array(out, dtype=np.float32)
        luma = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
        arr[:, :, 0] = arr[:, :, 0] * 0.45 + luma * 0.42
        arr[:, :, 1] = arr[:, :, 1] * 0.46 + luma * 0.44
        arr[:, :, 2] = arr[:, :, 2] * 0.52 + luma * 0.50
        h, w, _ = arr.shape
        for _ in range(5):
            y0 = int(rng.integers(24, h - 22))
            bh = int(rng.integers(2, 6))
            shift = int(rng.integers(-9, 10))
            arr[y0 : y0 + bh] = np.roll(arr[y0 : y0 + bh], shift, axis=1)
        arr[:, 2:, 0] = np.where(arr[:, 2:, 3] > 20, arr[:, :-2, 0] * 0.65 + arr[:, 2:, 0] * 0.35, arr[:, 2:, 0])
        out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGBA")
        return out

    if key == "heart":
        pts = []
        cx, cy, s = 128, 36, 13
        for deg in range(0, 360, 6):
            t = math.radians(deg)
            x = 16 * (math.sin(t) ** 3)
            y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
            pts.append((cx + x * s / 16.0, cy + y * s / 16.0))
        d.polygon(pts, fill=(234, 118, 134, 235), outline=(255, 255, 255, 230))
    elif key == "cheer":
        for (x0, y0, x1, y1) in [(16, 44, 29, 48), (20, 29, 32, 38), (33, 18, 40, 31)]:
            d.line([(x0, y0), (x1, y1)], fill=(255, 255, 255, 235), width=6)
            d.line([(x0, y0), (x1, y1)], fill=(244, 194, 78, 245), width=4)
    elif key == "sleepy":
        f1 = load_font(20, bold=True)
        f2 = load_font(26, bold=True)
        d.text((114, 28), "z", font=f1, fill=(108, 124, 156, 235), stroke_width=2, stroke_fill=(255, 255, 255, 220))
        d.text((128, 10), "Z", font=f2, fill=(84, 100, 136, 245), stroke_width=2, stroke_fill=(255, 255, 255, 225))
    elif key == "night":
        moon = Image.new("RGBA", (160, 160), (0, 0, 0, 0))
        md = ImageDraw.Draw(moon)
        md.ellipse((114, 14, 144, 44), fill=(246, 218, 126, 240))
        m_arr = np.array(moon)
        yy, xx = np.mgrid[0:160, 0:160]
        cut = ((xx - 135) ** 2 + (yy - 24) ** 2) < (13.5 ** 2)
        m_arr[cut, 3] = 0
        out = Image.alpha_composite(out, Image.fromarray(m_arr, "RGBA"))
    elif key == "cry":
        d.ellipse((122, 30, 133, 46), fill=(126, 182, 234, 225), outline=(255, 255, 255, 210))
        d.ellipse((135, 44, 144, 57), fill=(126, 182, 234, 210), outline=(255, 255, 255, 200))
    elif key == "nod":
        d.arc((18, 18, 52, 52), start=200, end=295, fill=(116, 134, 162, 220), width=3)
        d.arc((12, 12, 48, 48), start=205, end=290, fill=(146, 164, 190, 185), width=2)
    elif key == "slack":
        d.polygon([(14, 138), (6, 130), (6, 146)], fill=(108, 158, 206, 235))
        d.ellipse((12, 126, 40, 148), fill=(124, 174, 222, 240), outline=(44, 64, 92, 230), width=2)
        d.ellipse((29, 133, 33, 137), fill=(30, 36, 48, 245))
    elif key == "drink":
        for dx in (0, 11):
            d.arc((20 + dx, 22, 32 + dx, 38), start=110, end=260, fill=(228, 198, 186, 220), width=2)
            d.arc((20 + dx, 34, 32 + dx, 50), start=280, end=80, fill=(228, 198, 186, 220), width=2)
    return out


# ---------------------------------------------------------------------------
# 4. Artistic Fanart Filter Pipelines (`fa1..fa7` & `fa1_x..fa6_x`, 600x600)
# ---------------------------------------------------------------------------
def make_paper_texture(w: int, h: int, base_rgb: tuple[int, int, int], grain_amp: float = 7.0, folds: bool = False, seed: int = 1) -> np.ndarray:
    rng = np.random.default_rng(seed)
    tex = np.ones((h, w, 3), dtype=np.float32) * np.array(base_rgb, dtype=np.float32)[None, None, :]
    fine = rng.normal(0.0, grain_amp, size=(h, w, 1)).astype(np.float32)
    coarse_im = Image.fromarray(
        np.clip(128 + rng.normal(0, 28, size=(h // 6, w // 6)), 0, 255).astype(np.uint8),
        mode="L",
    ).resize((w, h), Image.Resampling.BICUBIC)
    coarse = (np.array(coarse_im, dtype=np.float32)[:, :, None] - 128.0) * (grain_amp / 22.0)
    tex += fine + coarse
    if folds:
        yy, xx = np.mgrid[0:h, 0:w]
        f1 = np.exp(-((yy - h * 0.48) ** 2) / (2 * 5.0 ** 2)) * 16.0 - np.exp(-((yy - (h * 0.48 + 4)) ** 2) / (2 * 6.0 ** 2)) * 12.0
        f2 = np.exp(-((xx - w * 0.52) ** 2) / (2 * 6.0 ** 2)) * 13.0 - np.exp(-((xx - (w * 0.52 + 4)) ** 2) / (2 * 7.0 ** 2)) * 10.0
        tex += (f1 + f2)[:, :, None]
    return np.clip(tex, 0, 255)


def stylize_fa1_crayon(render_im: Image.Image, wraith_im: Image.Image | None, horror: bool = False) -> Image.Image:
    W = 600
    wood = make_paper_texture(W, W, (148, 108, 72), grain_amp=6.0, seed=11)
    yy, xx = np.mgrid[0:W, 0:W]
    wood_streaks = np.sin(yy * 0.14 + np.sin(xx * 0.02) * 2.5) * 7.0
    wood = np.clip(wood + wood_streaks[:, :, None], 0, 255).astype(np.uint8)
    canvas = Image.fromarray(wood, "RGB")

    PW = 548
    paper_arr = make_paper_texture(PW, PW, (245, 241, 234) if not horror else (232, 228, 224), grain_amp=6.5, folds=True, seed=12)
    src = render_im.convert("RGB").resize((PW, PW), Image.Resampling.LANCZOS)
    smooth = src.filter(ImageFilter.MedianFilter(5))
    edges = ImageOps.invert(smooth.convert("L").filter(ImageFilter.FIND_EDGES)).filter(ImageFilter.GaussianBlur(0.6))
    s_arr = np.array(ImageEnhance.Color(ImageEnhance.Brightness(smooth).enhance(1.18)).enhance(1.22), dtype=np.float32)

    rng = np.random.default_rng(101 if not horror else 102)
    stipple = np.clip(0.76 + rng.normal(0.0, 0.22, size=(PW, PW, 1)), 0.22, 1.0).astype(np.float32)
    lum = (0.299 * s_arr[:, :, 0] + 0.587 * s_arr[:, :, 1] + 0.114 * s_arr[:, :, 2])[:, :, None]
    ink_weight = np.clip((242.0 - lum) / 200.0, 0.18, 0.94) * stipple
    e_arr = (np.array(edges, dtype=np.float32)[:, :, None] / 255.0)
    crayon = paper_arr * (1.0 - ink_weight) + s_arr * ink_weight
    crayon *= np.clip(0.72 + 0.28 * e_arr, 0.65, 1.0)
    paper_im = Image.fromarray(np.clip(crayon, 0, 255).astype(np.uint8), "RGB")

    d = ImageDraw.Draw(paper_im, "RGBA")
    for off in range(3):
        d.ellipse((410 + off, 54, 466 + off, 96), outline=(58, 60, 68, 175), width=3)
        d.ellipse((442 + off, 46, 502 + off, 94), outline=(58, 60, 68, 175), width=3)
    for rx in (428, 448, 468, 486):
        d.line([(rx, 102), (rx - 6, 124)], fill=(78, 134, 198, 195) if not horror else (30, 32, 38, 215), width=4)

    hpts = []
    for deg in range(0, 360, 8):
        t = math.radians(deg)
        hx = 465 + 16 * (math.sin(t) ** 3) * 1.15
        hy = 175 - (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * 1.15
        hpts.append((hx, hy))
    if not horror:
        d.polygon(hpts, fill=(232, 118, 138, 165), outline=(212, 82, 108, 220))
    else:
        d.polygon(hpts, fill=(138, 48, 56, 150), outline=(42, 22, 26, 225))
        for i in range(14):
            d.line(
                [(438 + (i % 3) * 5, 152 + i * 3), (492 - (i % 4) * 4, 158 + i * 3)],
                fill=(18, 18, 22, 210),
                width=3,
            )
        if wraith_im is not None:
            wr = wraith_im.resize((150, 225), Image.Resampling.LANCZOS)
            w_arr = np.array(wr, dtype=np.float32)
            w_arr[:, :, :3] *= 0.25
            w_arr[:, :, 3] *= 0.48
            paper_im.paste(Image.fromarray(w_arr.astype(np.uint8), "RGBA"), (62, 88), Image.fromarray(w_arr.astype(np.uint8), "RGBA"))

    rgba_sheet = paper_im.convert("RGBA").rotate(-1.6, resample=Image.Resampling.BICUBIC, expand=True)
    sx = (W - rgba_sheet.width) // 2
    sy = (W - rgba_sheet.height) // 2
    canvas.paste((24, 16, 10), (sx + 4, sy + 5), rgba_sheet.split()[3])
    canvas.paste(rgba_sheet.convert("RGB"), (sx, sy), rgba_sheet.split()[3])
    return canvas


def stylize_fa2_watercolor(render_im: Image.Image, wraith_im: Image.Image | None, horror: bool = False) -> Image.Image:
    W = 600
    paper = make_paper_texture(W, W, (246, 241, 232), grain_amp=5.0, seed=22)
    src = render_im.convert("RGB").resize((W, W), Image.Resampling.LANCZOS)

    if horror and wraith_im is not None:
        src_rgba = src.convert("RGBA")
        wr = wraith_im.resize((145, 215), Image.Resampling.LANCZOS)
        w_arr = np.array(wr, dtype=np.float32)
        w_arr[:, :, 0] *= 0.72
        w_arr[:, :, 1] *= 0.78
        w_arr[:, :, 2] *= 0.92
        w_arr[:, :, 3] *= 0.58
        wr_ghost = Image.fromarray(np.clip(w_arr, 0, 255).astype(np.uint8), "RGBA").filter(ImageFilter.GaussianBlur(0.8))
        src_rgba.alpha_composite(wr_ghost, (58, 34))
        src = src_rgba.convert("RGB")

    wash = src.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(0.75))
    wash = ImageEnhance.Brightness(ImageEnhance.Color(wash).enhance(1.12 if not horror else 0.86)).enhance(1.24 if not horror else 1.08)
    edges = src.convert("L").filter(ImageFilter.FIND_EDGES).filter(ImageFilter.GaussianBlur(0.65))

    w_arr = np.array(wash, dtype=np.float32)
    e_arr = np.clip(np.array(edges, dtype=np.float32) / 255.0 * 1.45, 0.0, 0.55)[:, :, None]
    painted = (w_arr / 255.0) * (paper * 1.03)
    painted = painted * (1.0 - e_arr * 0.52) + np.array([54, 48, 52], dtype=np.float32)[None, None, :] * (e_arr * 0.52)

    rng = np.random.default_rng(202)
    yy, xx = np.mgrid[0:W, 0:W]
    noise_low = np.array(
        Image.fromarray(np.clip(128 + rng.normal(0, 46, (42, 42)), 0, 255).astype(np.uint8), "L").resize((W, W), Image.Resampling.BICUBIC),
        dtype=np.float32,
    ) - 128.0
    margin = 26.0 + noise_low * 0.16
    dist_edge = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, W - 1 - yy))
    mask = np.clip((dist_edge - margin) / 7.5, 0.0, 1.0)[:, :, None]
    tide = np.exp(-((dist_edge - (margin + 4.0)) ** 2) / (2 * 2.4 ** 2))[:, :, None] * 0.14
    out_arr = paper * (1.0 - mask) + painted * mask * (1.0 - tide)
    out = Image.fromarray(np.clip(out_arr, 0, 255).astype(np.uint8), "RGB")

    d = ImageDraw.Draw(out, "RGBA")
    d.polygon([(226, 2), (376, 4), (373, 38), (223, 36)], fill=(218, 198, 154, 188), outline=(194, 174, 132, 160))
    return out


def stylize_fa3_pastel_sleep(render_im: Image.Image, horror: bool = False) -> Image.Image:
    """fa3 (雾里画画 · 趴着睡着了): Cozy soft-pastel & tablet gouache sketch on warm cream canvas with z Z."""
    W = 600
    bg = make_paper_texture(W, W, (246, 243, 236) if not horror else (234, 232, 230), grain_amp=3.8, seed=33)
    # Place character lower in frame (`y_offset = 104`) so warm cream sky remains open above her head for `z Z`!
    CHAR_W = 500
    rgba = render_im.convert("RGBA").resize((CHAR_W, CHAR_W), Image.Resampling.LANCZOS)
    rgb = Image.fromarray(np.array(rgba)[:, :, :3], "RGB")
    alpha = np.array(rgba)[:, :, 3].astype(np.float32) / 255.0

    paint = rgb.filter(ImageFilter.MedianFilter(5))
    paint = ImageEnhance.Brightness(ImageEnhance.Contrast(paint).enhance(1.10)).enhance(1.18 if not horror else 0.96)
    edges = rgb.convert("L").filter(ImageFilter.FIND_EDGES).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))

    p_arr = np.array(paint, dtype=np.float32)
    e_arr = np.clip(np.array(edges, dtype=np.float32) / 255.0 * 1.35, 0.0, 0.75)[:, :, None]
    char_arr = p_arr * (1.0 - e_arr * 0.65) + np.array([34, 32, 38], dtype=np.float32)[None, None, :] * (e_arr * 0.65)

    ox, oy = (W - CHAR_W) // 2, 92
    patch = bg[oy : oy + CHAR_W, ox : ox + CHAR_W]
    bg[oy : oy + CHAR_W, ox : ox + CHAR_W] = patch * (1.0 - alpha[:, :, None]) + char_arr * alpha[:, :, None]
    out = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8), "RGB")
    d = ImageDraw.Draw(out, "RGBA")

    # Hand-drawn open sketchbook & warm desk edge across bottom (`y = 486..596`)
    d.polygon([(24, 520), (576, 520), (600, 600), (0, 600)], fill=(235, 228, 216, 255))
    d.line([(16, 520), (584, 522)], fill=(54, 48, 44, 228), width=5)
    # Open notebook pages resting flat on desk in front of her sleeping arms
    d.polygon([(118, 548), (296, 544), (300, 504), (144, 506)], fill=(251, 249, 244, 252), outline=(66, 60, 56, 225), width=3)
    d.polygon([(300, 504), (456, 507), (482, 548), (296, 544)], fill=(249, 246, 240, 252), outline=(66, 60, 56, 225), width=3)
    for ly in (516, 526, 536):
        d.line([(154, ly), (280, ly - 1)], fill=(192, 188, 180, 190), width=2)
        d.line([(316, ly), (446, ly + 1)], fill=(192, 188, 180, 190), width=2)

    if not horror:
        f1 = load_font(44, bold=True)
        f2 = load_font(58, bold=True)
        d.text((406, 98), "z", font=f1, fill=(44, 46, 54, 225))
        d.text((458, 42), "Z", font=f2, fill=(36, 38, 46, 240))
    else:
        rng = np.random.default_rng(303)
        for _ in range(30):
            x0 = int(rng.integers(395, 520))
            y0 = int(rng.integers(42, 145))
            d.line([(x0, y0), (x0 + int(rng.integers(-34, 36)), y0 + int(rng.integers(-24, 26)))], fill=(18, 18, 22, 220), width=2)
    return out


def stylize_fa4_ballpoint_notebook(render_im: Image.Image, horror: bool = False) -> Image.Image:
    W = 600
    paper = make_paper_texture(W, W, (238, 236, 230), grain_amp=4.2, seed=44)
    out = Image.fromarray(paper.astype(np.uint8), "RGB")
    d = ImageDraw.Draw(out, "RGBA")

    for y in range(36, W, 28):
        d.line([(18, y), (W - 12, y - 4)], fill=(154, 178, 214, 138), width=1)
    d.line([(46, 0), (42, W)], fill=(212, 146, 152, 110), width=1)

    ink = (42, 56, 138, 215)
    d.polygon([(74, 168), (228, 156), (78, 102)], outline=ink, width=2)
    d.polygon([(114, 117), (148, 131), (156, 109), (122, 95)], outline=ink, width=2)
    cx, cy = 135, 113
    d.line([(cx, cy), (cx, cy + 52)], fill=ink, width=2)
    d.line([(cx - 4, cy + 44), (cx, cy + 52), (cx + 4, cy + 44)], fill=ink, width=2)
    d.line([(cx, cy), (cx + 18, cy - 44)], fill=ink, width=2)
    d.line([(cx + 11, cy - 39), (cx + 18, cy - 44), (cx + 20, cy - 35)], fill=ink, width=2)
    d.line([(162, 122), (198, 137)], fill=ink, width=2)

    SW = 420
    rgba = render_im.convert("RGBA").resize((SW, SW), Image.Resampling.LANCZOS)
    arr = np.array(rgba, dtype=np.float32)
    alpha = arr[:, :, 3] / 255.0
    gray = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    edges = np.array(
        Image.fromarray(gray.astype(np.uint8), "L").filter(ImageFilter.FIND_EDGES).filter(ImageFilter.GaussianBlur(0.45)),
        dtype=np.float32,
    )

    yy, xx = np.mgrid[0:SW, 0:SW]
    hatch1 = (np.sin((xx + yy * 1.15) * 1.65) > -0.15).astype(np.float32)
    hatch2 = (np.sin((xx * 1.1 - yy * 0.95) * 1.85) > 0.05).astype(np.float32)
    darkness = np.clip((215.0 - gray) / 185.0, 0.0, 1.0)
    stroke_density = (
        np.clip(edges / 72.0, 0.0, 1.0) * 0.88
        + (darkness > 0.28).astype(np.float32) * hatch1 * darkness * 0.72
        + (darkness > 0.55).astype(np.float32) * hatch2 * darkness * 0.58
    )
    stroke_density = np.clip(stroke_density * alpha, 0.0, 0.95)

    base_arr = np.array(out, dtype=np.float32)
    ox, oy = 148, 168
    patch = base_arr[oy : oy + SW, ox : ox + SW]
    pen_rgb = np.array([34.0, 46.0, 128.0], dtype=np.float32)[None, None, :]
    base_arr[oy : oy + SW, ox : ox + SW] = patch * (1.0 - stroke_density[:, :, None]) + pen_rgb * stroke_density[:, :, None]
    out = Image.fromarray(np.clip(base_arr, 0, 255).astype(np.uint8), "RGB")

    d2 = ImageDraw.Draw(out, "RGBA")
    d2.line([(165, 558), (568, 552)], fill=ink, width=2)

    if horror:
        rng = np.random.default_rng(404)
        ex_l, ey_l = ox + int(SW * 0.44), oy + int(SW * 0.43)
        ex_r, ey_r = ox + int(SW * 0.56), oy + int(SW * 0.43)
        for (cx_e, cy_e) in [(ex_l, ey_l), (ex_r, ey_r)]:
            for _ in range(38):
                dx0, dy0 = int(rng.integers(-18, 19)), int(rng.integers(-11, 12))
                dx1, dy1 = int(rng.integers(-18, 19)), int(rng.integers(-11, 12))
                d2.line([(cx_e + dx0, cy_e + dy0), (cx_e + dx1, cy_e + dy1)], fill=(14, 18, 54, 225), width=2)
            d2.ellipse((cx_e - 2, cy_e - 2, cx_e + 2, cy_e + 2), fill=(245, 248, 255, 245))
        for _ in range(45):
            d2.line(
                [(210 + int(rng.integers(-24, 25)), 325 + int(rng.integers(-16, 17))),
                 (210 + int(rng.integers(-24, 25)), 325 + int(rng.integers(-16, 17)))],
                fill=(18, 22, 68, 210),
                width=2,
            )
    return out


def stylize_fa5_laptop_sticker(render_im: Image.Image, horror: bool = False) -> Image.Image:
    W = 600
    yy, xx = np.mgrid[0:W, 0:W]
    rng = np.random.default_rng(55)

    in_laptop = xx < (420 + yy * 0.34)
    metal_grad = 138.0 - (xx * 0.075) - (yy * 0.055) + rng.normal(0.0, 2.2, size=(W, W))
    metal = np.dstack([metal_grad * 1.02, metal_grad * 0.99, metal_grad * 0.97])

    wood = make_paper_texture(W, W, (166, 124, 82), grain_amp=4.0, seed=56)
    bg_arr = np.where(in_laptop[:, :, None], metal, wood)
    bg = Image.fromarray(np.clip(bg_arr, 0, 255).astype(np.uint8), "RGB")
    bd = ImageDraw.Draw(bg, "RGBA")

    bd.line([(420, 0), (600, int((600 - 420) / 0.34))], fill=(72, 70, 68, 230), width=5)
    for (kx, ky, kw, kh) in [(-12, 8, 86, 56), (84, -4, 152, 54), (-8, 74, 72, 46), (74, 62, 102, 44), (186, 50, 86, 46)]:
        bd.rounded_rectangle((kx, ky, kx + kw, ky + kh), radius=7, fill=(28, 29, 33, 248), outline=(58, 60, 66, 220), width=2)

    st_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    momo_cut = polish_transparent_cutout(
        render_im,
        out_size=364,
        rim_rgba=(255, 255, 255, 0),
        rim_px=0,
        boost_brightness=1.18 if not horror else 1.02,
        boost_contrast=1.12,
        feather_bottom=False,
    )
    mc_arr = np.array(momo_cut)
    my, mx = np.mgrid[0:364, 0:364]
    oval_clip = (((mx - 182) / 168.0) ** 2 + ((my - 182) / 174.0) ** 2) <= 1.0
    mc_arr[:, :, 3] = np.where(oval_clip, mc_arr[:, :, 3], 0)
    momo_cut = Image.fromarray(mc_arr, "RGBA")
    st_layer.alpha_composite(momo_cut, (82, 122))

    txt_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    td = ImageDraw.Draw(txt_layer)
    font_1000 = load_font(62, bold=True)
    td.text((348, 306), "1000", font=font_1000, fill=(36, 36, 44, 255) if not horror else (24, 18, 22, 255))
    txt_layer = txt_layer.rotate(8, resample=Image.Resampling.BICUBIC, center=(420, 340))
    st_layer = Image.alpha_composite(st_layer, txt_layer)

    alpha_union = st_layer.split()[3]
    die_mask = alpha_union.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(1.4))
    die_mask = die_mask.point(lambda v: 255 if v > 48 else int(v * 4))

    shadow = Image.new("RGBA", (W, W), (20, 18, 18, 0))
    shadow.putalpha(die_mask.filter(ImageFilter.GaussianBlur(4)).point(lambda v: int(v * 0.42)))

    vinyl_white = Image.new("RGBA", (W, W), (246, 244, 240, 0))
    vinyl_white.putalpha(die_mask)

    comp = bg.convert("RGBA")
    comp = Image.alpha_composite(comp, shadow)
    comp = Image.alpha_composite(comp, vinyl_white)
    comp = Image.alpha_composite(comp, st_layer)

    spec = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    sd = ImageDraw.Draw(spec)
    sd.ellipse((158, 172, 192, 198), fill=(255, 255, 255, 118))
    spec = spec.filter(ImageFilter.GaussianBlur(4))
    comp = Image.alpha_composite(comp, spec)

    if horror:
        hd = ImageDraw.Draw(comp, "RGBA")
        hd.arc((224, 236, 304, 272), start=18, end=162, fill=(44, 24, 28, 215), width=2)

    return comp.convert("RGB")


def stylize_fa6_rain_window(render_im: Image.Image, wraith_im: Image.Image | None, horror: bool = False) -> Image.Image:
    W = 600
    inner = render_im.convert("RGB")
    in_arr = np.array(inner, dtype=np.float32)
    if not horror:
        in_arr[:, :, 0] = np.clip(in_arr[:, :, 0] * 1.24 + 22, 0, 255)
        in_arr[:, :, 1] = np.clip(in_arr[:, :, 1] * 1.14 + 12, 0, 255)
        in_arr[:, :, 2] = np.clip(in_arr[:, :, 2] * 0.92, 0, 255)
    else:
        in_arr[:, :, 0] = np.clip(in_arr[:, :, 0] * 1.05 + 8, 0, 255)
        in_arr[:, :, 1] = np.clip(in_arr[:, :, 1] * 1.02 + 6, 0, 255)
        in_arr[:, :, 2] = np.clip(in_arr[:, :, 2] * 0.98 + 8, 0, 255)

    room_view = Image.fromarray(in_arr.astype(np.uint8), "RGB").resize((420, 390), Image.Resampling.LANCZOS)
    if horror and wraith_im is not None:
        rv_rgba = room_view.convert("RGBA")
        wr = wraith_im.resize((135, 205), Image.Resampling.LANCZOS)
        wa = np.array(wr, dtype=np.float32)
        wa[:, :, :3] *= 0.55
        wa[:, :, 3] *= 0.62
        rv_rgba.alpha_composite(Image.fromarray(wa.astype(np.uint8), "RGBA"), (34, 86))
        room_view = rv_rgba.convert("RGB")

    room_view = room_view.filter(ImageFilter.MedianFilter(3))

    wall_arr = make_paper_texture(W, W, (42, 58, 78), grain_amp=5.5, seed=66)
    canvas = Image.fromarray(wall_arr.astype(np.uint8), "RGB")
    canvas.paste(room_view, (108, 78))

    d = ImageDraw.Draw(canvas, "RGBA")
    for cx in range(386, 526, 16):
        shade = 74 + ((cx // 16) % 2) * 16
        d.rectangle((cx, 78, cx + 16, 466), fill=(68, shade + 24, 78, 218))

    frame_col = (24, 30, 38, 248)
    d.rectangle((96, 0, 114, 476), fill=frame_col)
    d.rectangle((518, 0, 536, 476), fill=frame_col)
    d.rectangle((96, 68, 536, 88), fill=frame_col)
    d.rectangle((82, 462, 552, 488), fill=(30, 38, 48, 252))

    rng = np.random.default_rng(606)
    for _ in range(52):
        lx = int(rng.integers(8, 138))
        ly = int(rng.integers(14, 585))
        if ly > 475:
            lx = int(rng.integers(12, 310))
        r_leaf = int(rng.integers(12, 24))
        col = (int(rng.integers(26, 48)), int(rng.integers(46, 72)), int(rng.integers(42, 60)), 228)
        d.polygon([(lx, ly - r_leaf), (lx + r_leaf, ly), (lx, ly + r_leaf), (lx - r_leaf, ly)], fill=col)

    for _ in range(95):
        rx = int(rng.integers(12, W - 12))
        ry = int(rng.integers(0, W - 40))
        rlen = int(rng.integers(24, 96))
        d.line([(rx, ry), (rx - 1, ry + rlen)], fill=(198, 214, 232, int(rng.integers(38, 96))), width=1)

    b_arr = np.array(canvas, dtype=np.float32)
    yy, xx = np.mgrid[0:W, 0:W]
    dist = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, W - 1 - yy))
    jit = rng.normal(0.0, 2.2, size=(W, W))
    edge_m = np.clip((dist + jit - 6.0) / 4.0, 0.0, 1.0)[:, :, None]
    border_paper = make_paper_texture(W, W, (232, 229, 222), grain_amp=3.0, seed=67)
    out_arr = border_paper * (1.0 - edge_m) + b_arr * edge_m
    return Image.fromarray(np.clip(out_arr, 0, 255).astype(np.uint8), "RGB")


def stylize_fa7_empty_chair(render_im: Image.Image) -> Image.Image:
    W = 600
    src = render_im.convert("RGB")
    sw, sh = src.size
    side = sh
    left = int((sw - side) * 0.45)
    sq = src.crop((left, 0, left + side, side)).resize((W, W), Image.Resampling.LANCZOS)
    wash = sq.filter(ImageFilter.MedianFilter(3))
    wash = ImageEnhance.Contrast(ImageEnhance.Color(wash).enhance(0.92)).enhance(1.08)
    edges = sq.convert("L").filter(ImageFilter.FIND_EDGES).filter(ImageFilter.GaussianBlur(0.6))
    w_arr = np.array(wash, dtype=np.float32)
    e_arr = np.clip(np.array(edges, dtype=np.float32) / 255.0 * 0.9, 0.0, 0.35)[:, :, None]
    out_arr = w_arr * (1.0 - e_arr) + np.array([16.0, 18.0, 26.0])[None, None, :] * e_arr
    return Image.fromarray(np.clip(out_arr, 0, 255).astype(np.uint8), "RGB")


# ---------------------------------------------------------------------------
# 5. Mascot, Anniv & Collage Builders (`img/mascot/*`, `img/collage/*`, `img/dex/*`)
# ---------------------------------------------------------------------------
def build_mascot_and_anniv(
    mascot_dir: Path,
    dex_dir: Path,
    momo_poses: dict[str, Image.Image],
    wraith_poses: dict[str, Image.Image],
    eye_real_im: Image.Image,
) -> list[Path]:
    written: list[Path] = []

    def make_ghost_512(base_cutout: Image.Image, wraith_cutout: Image.Image, single_eye: bool = False, seed: int = 7) -> Image.Image:
        rng = np.random.default_rng(seed)
        w512 = polish_transparent_cutout(
            wraith_cutout,
            out_size=512,
            rim_rgba=(210, 220, 235, 90),
            rim_px=2,
            boost_brightness=1.05,
            boost_contrast=1.22,
            feather_bottom=True,
        )
        b512 = polish_transparent_cutout(
            base_cutout,
            out_size=512,
            rim_rgba=(180, 188, 200, 110),
            rim_px=2,
            boost_brightness=0.95,
            boost_contrast=1.25,
            feather_bottom=True,
        )
        ba = np.array(b512, dtype=np.float32)
        wa = np.array(w512, dtype=np.float32)
        bl = 0.299 * ba[:, :, 0] + 0.587 * ba[:, :, 1] + 0.114 * ba[:, :, 2]
        wl = 0.299 * wa[:, :, 0] + 0.587 * wa[:, :, 1] + 0.114 * wa[:, :, 2]
        out_l = bl * 0.58 + wl * 0.48
        yy = np.arange(512, dtype=np.float32)[:, None]
        scan = ((yy % 4 == 0).astype(np.float32) * -14.0) + rng.normal(0.0, 5.5, size=(512, 512))
        out_l = np.clip(out_l + scan, 0, 255)
        out_a = np.clip(np.maximum(ba[:, :, 3], wa[:, :, 3] * 0.88), 0, 255)
        ghost_im = Image.fromarray(
            np.dstack([out_l * 0.96, out_l * 0.98, np.clip(out_l * 1.04, 0, 255), out_a]).astype(np.uint8),
            "RGBA",
        )
        if single_eye:
            ey = eye_real_im.convert("RGBA").resize((92, 46), Image.Resampling.LANCZOS)
            ghost_im.alpha_composite(ey, (190, 206))
        return ghost_im

    im_normal = polish_transparent_cutout(momo_poses["normal"], 512, rim_px=4)
    p = mascot_dir / "normal.png"
    im_normal.save(p, optimize=True)
    written.append(p)

    im_normal_g = make_ghost_512(momo_poses["normal"], wraith_poses["front"], single_eye=True, seed=71)
    p = mascot_dir / "normal_ghost.png"
    im_normal_g.save(p, optimize=True)
    written.append(p)

    dex_bg = Image.new("RGB", (240, 160), (24, 25, 30))
    mg_small = im_normal_g.resize((148, 148), Image.Resampling.LANCZOS)
    dex_bg.paste(mg_small.convert("RGB"), (46, 6), mg_small.split()[3])
    p_dex_m = dex_dir / "t_mascot.jpg"
    dex_bg.save(p_dex_m, quality=88)
    written.append(p_dex_m)

    im_watch = polish_transparent_cutout(momo_poses["watch"], 512, rim_px=4)
    p = mascot_dir / "watch.png"
    im_watch.save(p, optimize=True)
    written.append(p)

    im_watch_g = make_ghost_512(momo_poses["watch"], wraith_poses["close"], single_eye=False, seed=72)
    p = mascot_dir / "watch_ghost.png"
    im_watch_g.save(p, optimize=True)
    written.append(p)

    im_col = polish_transparent_cutout(momo_poses["watch"], 512, rim_px=4)
    cd = ImageDraw.Draw(im_col, "RGBA")
    cd.polygon([(156, 186), (358, 178), (364, 252), (150, 258)], fill=(244, 240, 234, 248), outline=(180, 172, 164, 220))
    cd.polygon([(162, 191), (352, 184), (358, 246), (156, 252)], fill=(208, 192, 180, 245))
    ey_l = eye_real_im.convert("RGBA").resize((82, 38), Image.Resampling.LANCZOS).rotate(-4, expand=True, resample=Image.Resampling.BICUBIC)
    ey_r = eye_real_im.convert("RGBA").resize((78, 36), Image.Resampling.LANCZOS).rotate(3, expand=True, resample=Image.Resampling.BICUBIC)
    im_col.alpha_composite(ey_l, (170, 198))
    im_col.alpha_composite(ey_r, (268, 194))
    p = mascot_dir / "collage.png"
    im_col.save(p, optimize=True)
    written.append(p)

    im_col_g = make_ghost_512(im_col, wraith_poses["close"], single_eye=True, seed=73)
    p = mascot_dir / "collage_ghost.png"
    im_col_g.save(p, optimize=True)
    written.append(p)

    im_back = polish_transparent_cutout(momo_poses["back"], 512, rim_px=4)
    p = mascot_dir / "back.png"
    im_back.save(p, optimize=True)
    written.append(p)

    im_back_g = make_ghost_512(momo_poses["back"], wraith_poses["front"], single_eye=False, seed=74)
    p = mascot_dir / "back_ghost.png"
    im_back_g.save(p, optimize=True)
    written.append(p)

    im_off = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    od = ImageDraw.Draw(im_off, "RGBA")
    od.ellipse((288, 466, 474, 488), fill=(20, 24, 32, 42))
    od.rounded_rectangle((310, 152, 452, 318), radius=22, fill=(46, 52, 64, 255), outline=(26, 30, 38, 255), width=8)
    od.rounded_rectangle((324, 168, 438, 302), radius=14, fill=(58, 65, 78, 255))
    od.rounded_rectangle((294, 316, 468, 366), radius=16, fill=(42, 48, 58, 255), outline=(26, 30, 38, 255), width=8)
    od.rectangle((370, 366, 392, 452), fill=(36, 40, 48, 255))
    od.line([(381, 434), (308, 468)], fill=(30, 34, 42, 255), width=14)
    od.line([(381, 434), (454, 468)], fill=(30, 34, 42, 255), width=14)
    momo_small = polish_transparent_cutout(momo_poses["offline"], 300, rim_px=3)
    im_off.alpha_composite(momo_small, (12, 188))
    p = mascot_dir / "offline.png"
    im_off.save(p, optimize=True)
    written.append(p)

    im_off_g = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    wr_tall = polish_transparent_cutout(wraith_poses["full"], 450, rim_rgba=(200, 210, 225, 70), rim_px=2, feather_bottom=True)
    im_off_g.alpha_composite(wr_tall, (150, 24))
    off_arr = np.array(im_off, dtype=np.float32)
    off_l = 0.299 * off_arr[:, :, 0] + 0.587 * off_arr[:, :, 1] + 0.114 * off_arr[:, :, 2]
    off_mono = Image.fromarray(np.dstack([off_l, off_l, off_l, off_arr[:, :, 3]]).astype(np.uint8), "RGBA")
    im_off_g = Image.alpha_composite(im_off_g, off_mono)
    p = mascot_dir / "offline_ghost.png"
    im_off_g.save(p, optimize=True)
    written.append(p)

    # `anniv.jpg` & `anniv_ghost.jpg` (1600x800 RGB)
    W_AN, H_AN = 1600, 800
    rng = np.random.default_rng(1000)
    yy, xx = np.mgrid[0:H_AN, 0:W_AN]
    wall = 138.0 - 26.0 * ((xx - W_AN * 0.48) / (W_AN * 0.6)) ** 2 - 18.0 * ((yy - H_AN * 0.45) / (H_AN * 0.6)) ** 2
    floor_mask = yy > 575
    wall = np.where(floor_mask, wall - 10.0 + (yy - 575) * 0.04, wall)
    bg_an = np.dstack([wall * 1.03, wall * 1.00, wall * 0.95])
    anniv = Image.fromarray(np.clip(bg_an, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
    ad = ImageDraw.Draw(anniv, "RGBA")

    companions = [
        (165, 290, (232, 226, 214), "bear27", "27"),
        (315, 282, (226, 192, 108), "cheese", ""),
        (455, 256, (172, 180, 192), "cat", ""),
        (800, 292, (74, 84, 104), "police", ""),
        (955, 284, (176, 146, 116), "teddy", ""),
        (1105, 272, (214, 148, 96), "orange", ""),
        (1255, 286, (206, 202, 196), "faceless", ""),
    ]
    for (cx, ch, col, kind, lbl) in companions:
        by = 582
        ty = by - ch
        ad.ellipse((cx - 56, by - 12, cx + 56, by + 14), fill=(25, 22, 20, 48))
        if kind in ("bear27", "teddy"):
            ad.ellipse((cx - 48, ty - 10, cx - 18, ty + 20), fill=col + (255,))
            ad.ellipse((cx + 18, ty - 10, cx + 48, ty + 20), fill=col + (255,))
        elif kind == "cat":
            ad.polygon([(cx - 42, ty + 24), (cx - 32, ty - 12), (cx - 10, ty + 12)], fill=col + (255,))
            ad.polygon([(cx + 42, ty + 24), (cx + 32, ty - 12), (cx + 10, ty + 12)], fill=col + (255,))
        ad.rounded_rectangle((cx - 44, ty + 78, cx + 44, by - 14), radius=34, fill=col + (255,))
        ad.ellipse((cx - 52, ty, cx + 52, ty + 96), fill=col + (255,))
        ad.ellipse((cx - 38, by - 22, cx - 6, by + 4), fill=col + (255,))
        ad.ellipse((cx + 6, by - 22, cx + 38, by + 4), fill=col + (255,))
        if kind == "police":
            ad.ellipse((cx - 54, ty - 12, cx + 54, ty + 22), fill=(48, 56, 74, 255))
            ad.rectangle((cx - 44, ty + 10, cx + 44, ty + 18), fill=(214, 186, 108, 255))
        elif kind == "orange":
            ad.polygon([(cx, ty + 2), (cx + 28, ty - 14), (cx + 36, ty + 4)], fill=(116, 152, 96, 255))
        if kind != "faceless":
            ad.ellipse((cx - 22, ty + 40, cx - 10, ty + 52), fill=(32, 30, 32, 240))
            ad.ellipse((cx + 10, ty + 40, cx + 22, ty + 52), fill=(32, 30, 32, 240))
            ad.arc((cx - 10, ty + 52, cx + 10, ty + 64), start=15, end=165, fill=(44, 36, 36, 210), width=2)
        if lbl == "27":
            ad.rectangle((cx - 42, ty + 102, cx + 14, ty + 146), fill=(198, 172, 132, 255), outline=(146, 122, 88, 220))
            ad.text((cx - 33, ty + 107), "27", font=load_font(28, bold=True), fill=(58, 52, 48, 235))

    momo_full = momo_poses["full"].resize((280, 420), Image.Resampling.LANCZOS)
    ad.ellipse((625 - 60, 570, 625 + 60, 596), fill=(22, 20, 18, 56))
    anniv.alpha_composite(momo_full, (625 - 140, 586 - 412))

    an_rgb = anniv.convert("RGB").filter(ImageFilter.GaussianBlur(0.55))
    an_arr = np.array(an_rgb, dtype=np.float32)
    an_arr[:, 2:, 0] = an_arr[:, :-2, 0] * 0.55 + an_arr[:, 2:, 0] * 0.45
    an_arr = an_arr * 0.86 + 22.0
    scan_an = ((yy % 4 == 0).astype(np.float32) * -3.5)[:, :, None]
    grain_an = rng.normal(0.0, 5.8, size=(H_AN, W_AN, 3)).astype(np.float32)
    for ty_line in (138, 268):
        an_arr[ty_line : ty_line + 2] += 18.0
    an_final = Image.fromarray(np.clip(an_arr + scan_an + grain_an, 0, 255).astype(np.uint8), "RGB")
    p = mascot_dir / "anniv.jpg"
    an_final.save(p, quality=89)
    written.append(p)

    ghost_scene = Image.new("RGBA", (W_AN, H_AN), (4, 5, 7, 255))
    gd = ImageDraw.Draw(ghost_scene, "RGBA")
    for idx, (cx, ch, _col, kind, _lbl) in enumerate(companions):
        by = 582
        ty = by - ch
        inten = int(238 - idx * 18) if idx != 6 else 246
        gcol = (inten, inten, min(255, inten + 6), 245)
        gd.rounded_rectangle((cx - 44, ty + 78, cx + 44, by - 14), radius=34, fill=gcol)
        gd.ellipse((cx - 52, ty, cx + 52, ty + 96), fill=gcol)
        if kind != "faceless":
            gd.ellipse((cx - 25, ty + 36, cx - 7, ty + 56), fill=(5, 5, 8, 255))
            gd.ellipse((cx + 7, ty + 36, cx + 25, ty + 56), fill=(5, 5, 8, 255))

    mf_arr = np.array(momo_full, dtype=np.float32)
    mf_lum = 0.299 * mf_arr[:, :, 0] + 0.587 * mf_arr[:, :, 1] + 0.114 * mf_arr[:, :, 2]
    mf_spec = np.clip(65.0 + mf_lum * 1.15, 0, 255)
    momo_spec = Image.fromarray(np.dstack([mf_spec, mf_spec, mf_spec, mf_arr[:, :, 3]]).astype(np.uint8), "RGBA")
    ghost_scene.alpha_composite(momo_spec, (625 - 140, 586 - 412))

    wr_lineup = wraith_poses["full"].resize((276, 414), Image.Resampling.LANCZOS)
    wl_arr = np.array(wr_lineup, dtype=np.float32)
    wl_lum = 0.299 * wl_arr[:, :, 0] + 0.587 * wl_arr[:, :, 1] + 0.114 * wl_arr[:, :, 2]
    wl_glow = np.clip(95.0 + wl_lum * 1.35, 0, 255)
    wr_glow_im = Image.fromarray(np.dstack([wl_glow, wl_glow, np.clip(wl_glow * 1.03, 0, 255), wl_arr[:, :, 3]]).astype(np.uint8), "RGBA")
    ghost_scene.alpha_composite(wr_glow_im, (1410 - 138, 586 - 408))

    gs_rgb = ghost_scene.convert("RGB").filter(ImageFilter.GaussianBlur(1.2))
    gs_arr = np.array(gs_rgb, dtype=np.float32)
    for dy in range(1, 145):
        decay = math.exp(-dy / 48.0) * 0.42
        gs_arr[575 + dy : min(H_AN, 585 + dy)] = np.maximum(
            gs_arr[575 + dy : min(H_AN, 585 + dy)],
            gs_arr[565:575][: min(H_AN, 585 + dy) - (575 + dy)] * decay,
        )
    gs_arr[318:325] = np.roll(gs_arr[318:325], 14, axis=1)
    gs_arr[317:319] += 36.0
    gs_grain = rng.normal(0.0, 6.2, size=(H_AN, W_AN, 3)).astype(np.float32)
    anniv_ghost_final = Image.fromarray(np.clip(gs_arr + gs_grain, 0, 255).astype(np.uint8), "RGB")
    p = mascot_dir / "anniv_ghost.jpg"
    anniv_ghost_final.save(p, quality=89)
    written.append(p)

    return written


def build_stale_collage_replacements(
    collage_dir: Path,
    dex_dir: Path,
    emotes_normal: dict[str, Image.Image],
    emotes_horror: dict[str, Image.Image],
    stream_night_im: Image.Image,
    thumbs_map: dict[str, Image.Image],
    eye_real_im: Image.Image,
) -> list[Path]:
    written: list[Path] = []

    for k in ("cry", "nod", "slack"):
        base = emotes_horror[k].resize((256, 256), Image.Resampling.LANCZOS)
        arr = np.array(base, dtype=np.float32)
        lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
        yy = np.arange(256, dtype=np.float32)[:, None]
        lum = np.clip(lum + ((yy % 3 == 0).astype(np.float32) * -10.0), 0, 255)
        mono = Image.fromarray(np.dstack([lum, lum, lum, arr[:, :, 3]]).astype(np.uint8), "RGBA")
        ey = eye_real_im.convert("RGBA").resize((52, 26), Image.Resampling.LANCZOS)
        mono.alpha_composite(ey, (86, 134))
        md = ImageDraw.Draw(mono, "RGBA")
        md.line([(111, 156), (110, 206)], fill=(128, 18, 22, 230), width=3)
        p = collage_dir / f"emote_mouth_{k}.png"
        mono.save(p, optimize=True)
        written.append(p)

        if k == "cry":
            dex_em = Image.new("RGB", (240, 160), (24, 25, 29))
            m_sm = mono.resize((152, 152), Image.Resampling.LANCZOS)
            dex_em.paste(m_sm.convert("RGB"), (44, 4), m_sm.split()[3])
            p_dex = dex_dir / "t_emote.jpg"
            dex_em.save(p_dex, quality=88)
            written.append(p_dex)

    sheet = Image.new("RGBA", (1024, 1024), (250, 249, 247, 255))
    sd = ImageDraw.Draw(sheet, "RGBA")
    lbl_font = load_font(38, bold=False)
    for (ekey, pos, label) in [
        ("cheer", (110, 88), "喜"),
        ("cry_x", (564, 88), "哭"),
        ("slack_x", (336, 540), "盯"),
    ]:
        em_src = emotes_horror[ekey[:-2]] if ekey.endswith("_x") else emotes_normal[ekey]
        em_big = em_src.resize((350, 350), Image.Resampling.LANCZOS)
        if ekey == "cheer":
            eb_d = ImageDraw.Draw(em_big, "RGBA")
            eb_d.ellipse((124, 146, 226, 226), fill=(235, 222, 215, 252))
        sheet.alpha_composite(em_big, pos)
        sd.text((pos[0] + 156, pos[1] + 362), label, font=lbl_font, fill=(92, 92, 98, 240))

    sheet_rgb = sheet.convert("RGB")
    p = collage_dir / "emote_mouth.jpg"
    sheet_rgb.save(p, quality=82)
    written.append(p)
    p_th = collage_dir / "emote_mouth_thumb.jpg"
    sheet_rgb.crop((0, 180, 1024, 756)).resize((320, 180), Image.Resampling.LANCZOS).save(p_th, quality=82)
    written.append(p_th)

    orig_peek = collage_dir / "peekshot.jpg"
    if orig_peek.is_file():
        ps = Image.open(orig_peek).convert("RGBA")
        player_w, player_h = 720, 405
        new_stream = stream_night_im.convert("RGBA").resize((player_w, player_h), Image.Resampling.LANCZOS)

        right_peek = ps.crop((624, 50, 740, 455)).convert("RGBA")
        rp_arr = np.array(right_peek, dtype=np.float32)
        ramp = np.clip(np.linspace(0.0, 1.35, rp_arr.shape[1]), 0.0, 1.0)[None, :, None]
        rp_arr[:, :, 3] = 255.0 * ramp[:, :, 0]
        new_stream.alpha_composite(Image.fromarray(rp_arr.astype(np.uint8), "RGBA"), (player_w - 116, 0))

        for box in [(28, 58, 224, 86), (28, 392, 190, 448), (592, 348, 720, 422)]:
            badge = ps.crop(box)
            new_stream.paste(badge, (box[0] - 20, box[1] - 50))

        ps.paste(new_stream, (20, 50))

        vod_keys = ["d1030", "d1024", "d0869", "d0671"]
        for idx, vk in enumerate(vod_keys):
            vx = 20 + idx * 184
            vt = thumbs_map[vk].convert("RGBA").resize((172, 82), Image.Resampling.LANCZOS)
            ps.paste(vt, (vx, 558))

        av_sm = emotes_normal["nod"].resize((38, 38), Image.Resampling.LANCZOS)
        ps.alpha_composite(av_sm, (21, 467))

        buf = io.BytesIO()
        ps.convert("RGB").save(buf, format="JPEG", quality=64)
        buf.seek(0)
        ps_final = Image.open(buf).convert("RGB")
        ps_final.save(orig_peek, quality=78)
        written.append(orig_peek)

        p_pst = collage_dir / "peekshot_thumb.jpg"
        ps_final.crop((0, 24, 1024, 600)).resize((320, 180), Image.Resampling.LANCZOS).save(p_pst, quality=80)
        written.append(p_pst)

    return written


# ---------------------------------------------------------------------------
# 6. Main WebGL + PIL Asset Generation Orchestrator
# ---------------------------------------------------------------------------
INK_BLACK_INIT_JS = """async () => {
    const THREE = await import('../vendor/three/three.module.js');
    let rootScene = null;
    const origUMW = THREE.Object3D.prototype.updateMatrixWorld;
    THREE.Object3D.prototype.updateMatrixWorld = function(force) {
        if (this.isScene) rootScene = this;
        return origUMW.call(this, force);
    };
    window.STAGE.step(0);
    THREE.Object3D.prototype.updateMatrixWorld = origUMW;
    if (!rootScene) throw new Error('Could not capture Three.js scene');

    const seenTex = new Set();
    const recolorHairTex = (tex) => {
        if (!tex || !tex.image || seenTex.has(tex)) return;
        const im = tex.image;
        const w = im.width || im.naturalWidth, h = im.height || im.naturalHeight;
        if (!w || !h) return;
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(im, 0, 0);
        const id = ctx.getImageData(0, 0, w, h);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
            const luma = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];
            const n = Math.pow(Math.min(1, luma / 138), 1.04);
            d[i]   = Math.round(18 + n * 34);
            d[i+1] = Math.round(19 + n * 36);
            d[i+2] = Math.round(25 + n * 44);
        }
        ctx.putImageData(id, 0, 0);
        tex.image = cv;
        tex.needsUpdate = true;
        seenTex.add(tex);
    };

    const recolorIrisTex = (tex) => {
        if (!tex || !tex.image || seenTex.has(tex)) return;
        const im = tex.image;
        const w = im.width || im.naturalWidth, h = im.height || im.naturalHeight;
        if (!w || !h) return;
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(im, 0, 0);
        const id = ctx.getImageData(0, 0, w, h);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
            const luma = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];
            if (luma > 210) continue;
            const n = Math.pow(Math.min(1, luma / 145), 1.15);
            d[i]   = Math.round(16 + n * 44);
            d[i+1] = Math.round(16 + n * 42);
            d[i+2] = Math.round(20 + n * 48);
        }
        ctx.putImageData(id, 0, 0);
        tex.image = cv;
        tex.needsUpdate = true;
        seenTex.add(tex);
    };

    const touched = [];
    rootScene.traverse((o) => {
        if (!o.material) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
            const nm = m.name || '';
            if (/Hair_00_HAIR|HairBack_00_HAIR|FaceBrow_00_FACE/.test(nm)) {
                touched.push(nm);
                if (m.map) recolorHairTex(m.map);
                if (m.shadeMultiplyTexture) recolorHairTex(m.shadeMultiplyTexture);
                if (m.uniforms && m.uniforms.shadeColorFactor) {
                    m.uniforms.shadeColorFactor.value.setRGB(0.62, 0.64, 0.72);
                }
                m.needsUpdate = true;
            } else if (/EyeIris_00_EYE/.test(nm)) {
                if (m.map) recolorIrisTex(m.map);
                m.needsUpdate = true;
            }
        }
    });
    window.__ROOT_SCENE = rootScene;
    return [...new Set(touched)];
}"""


VOD_SHOTS: dict[str, dict] = {
    "d1030": dict(lighting="night", pose="write", t=3.0),
    "d1029": dict(lighting="night", pose="tick_todo", t=1.6, expr="soft_smile", w=0.22),
    "d1024": dict(lighting="dusk", pose="underline", t=1.6),
    "d1019": dict(lighting="night", pose="chin_rest", t=3.5),
    "d1001": dict(lighting="night", pose="small_laugh", t=0.9, expr="soft_smile", w=0.28, gaze="monitor"),
    "d0869": dict(lighting="day", pose="look_window", t=2.0),
    "d0868": dict(lighting="night", pose="think_pen_chin", t=2.2),
    "d0671": dict(lighting="dusk", pose="sip", t=2.85),
    "d0656": dict(lighting="night", pose="read_monitor", t=2.4),
    "d0655": dict(lighting="night", pose="write_fast", t=2.1),
    "d0413": dict(lighting="day", pose="write", t=5.0),
    "d0412": dict(lighting="night", pose="write_think", t=2.2),
    "extra": dict(lighting="night", pose="type_long", t=3.0, gaze="monitor"),
    "extra_day": dict(lighting="day", pose="type_long", t=3.0, gaze="monitor"),
    "afterleft": dict(lighting="night", pose="glance_camera", t=0.95, gaze="camera"),
    "afterleft_day": dict(lighting="day", pose="glance_camera", t=0.95, gaze="camera"),
    "d1032": dict(lighting="night", pose="write", t=7.0),
    "d1032_day": dict(lighting="day", pose="write", t=7.0),
}

EMOTE_SPECS: dict[str, dict] = {
    "nod": dict(
        normal=dict(pose="nod_double", t=0.45, expr="soft_smile", w=0.28, gaze="camera", pad=0.58),
        scare=dict(eyes="void", tears=False, tilt=6),
    ),
    "drink": dict(
        normal=dict(pose="sip", t=2.85, expr="relaxed", w=0.25, gaze="camera", pad=0.66),
        scare=dict(eyes="void", tears=True),
    ),
    "night": dict(
        normal=dict(pose="wave_small", t=1.18, expr="sleepy", w=0.34, gaze="camera", pad=0.66),
        scare=dict(eyes="void", tears=False, smile="wide"),
    ),
    "heart": dict(
        normal=dict(pose="finger_heart", t=1.35, expr="warm_smile", w=0.34, gaze="camera", pad=0.66),
        scare=dict(eyes="void", tears=True, smile="wide"),
    ),
    "slack": dict(
        normal=dict(pose="chin_rest", t=3.2, expr="amused", w=0.26, gaze="camera", pad=0.62),
        scare=dict(eyes="real", tears=False, tilt=-8),
    ),
    "cheer": dict(
        normal=dict(pose="fist_pump_small", t=0.85, expr="proud", w=0.32, gaze="camera", pad=0.66),
        scare=dict(eyes="void", tears=False, smile="wide"),
    ),
    "sleepy": dict(
        normal=dict(pose="rub_eyes", t=1.55, expr="sleepy", w=0.45, pad=0.64),
        scare=dict(eyes="void", tears=True, tilt=11),
    ),
    "cry": dict(
        normal=dict(pose="facepalm_soft", t=1.10, expr="sad", w=0.45, gaze="camera", pad=0.64),
        scare=dict(eyes="void", tears=True),
    ),
}


def main() -> None:
    thumbs_dir = IMG_OUT / "thumbs"
    ui_dir = IMG_OUT / "ui"
    emotes_dir = IMG_OUT / "emotes"
    mascot_dir = IMG_OUT / "mascot"
    fanart_dir = IMG_OUT / "fanart"
    collage_dir = IMG_OUT / "collage"
    dex_dir = IMG_OUT / "dex"

    for d in (thumbs_dir, ui_dir, emotes_dir, mascot_dir, fanart_dir):
        d.mkdir(parents=True, exist_ok=True)

    summary: list[Path] = []

    svg_paths = build_host_svgs(ui_dir)
    summary.extend(svg_paths)
    print(f"[1/6] Generated {len(svg_paths)} vector SVGs in v5/site/img/ui/")

    with serve_v5_stage() as base_url, sync_playwright() as pw:
        browser = pw.chromium.launch(
            headless=True,
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        page_errors: list[str] = []

        # --------------------------------------------------------------
        # Page 1: Full 3D Study Room (`bg=auto`, 1280x720)
        # --------------------------------------------------------------
        pg_room = browser.new_page(viewport={"width": 1400, "height": 900}, device_scale_factor=1.0)
        pg_room.on("pageerror", lambda e: page_errors.append(f"room:{e}"))
        pg_room.goto(f"{base_url}/dev/render.html?size=1280x720&lighting=night")
        pg_room.wait_for_function("window.READY === true", timeout=90000)
        touched_mats = pg_room.evaluate(INK_BLACK_INIT_JS)
        print(f"      Initialized 3D study room & sleek ink-black hair materials: {touched_mats}")

        thumbs_cache: dict[str, Image.Image] = {}

        for key, spec in VOD_SHOTS.items():
            durl = pg_room.evaluate("(p) => window.snap(p)", spec)
            full_im = decode_data_url(durl).convert("RGB")
            thumb_im = full_im.resize((640, 360), Image.Resampling.LANCZOS)
            out_p = thumbs_dir / f"{key}.jpg"
            thumb_im.save(out_p, quality=86, optimize=True)
            thumbs_cache[key] = thumb_im
            summary.append(out_p)

        durl_empty = pg_room.evaluate("() => window.snap({lighting:'night', shot:'empty'})")
        empty_night_full = decode_data_url(durl_empty).convert("RGB")
        d0001_im = apply_day0_trial_camcorder_grade(empty_night_full)
        p_d0001 = thumbs_dir / "d0001.jpg"
        d0001_im.save(p_d0001, quality=86, optimize=True)
        thumbs_cache["d0001"] = d0001_im
        summary.append(p_d0001)

        durl_sip = pg_room.evaluate("() => window.snap({lighting:'night', pose:'sip', t:2.85})")
        im_desync_sip = decode_data_url(durl_sip).convert("RGB").resize((640, 360), Image.Resampling.LANCZOS)
        p_dsip = thumbs_dir / "desync_27_sip.jpg"
        im_desync_sip.save(p_dsip, quality=86, optimize=True)
        summary.append(p_dsip)

        durl_stare = pg_room.evaluate(
            "() => window.snap({lighting:'night', pose:'glance_camera', t:0.95, gaze:'camera', blink:'0'})"
        )
        im_desync_stare = decode_data_url(durl_stare).convert("RGB").resize((640, 360), Image.Resampling.LANCZOS)
        p_dstare = thumbs_dir / "desync_27_stare.jpg"
        im_desync_stare.save(p_dstare, quality=86, optimize=True)
        summary.append(p_dstare)

        durl_pano_night = pg_room.evaluate("() => window.snap({lighting:'night', pose:'write', t:3.6})")
        im_pano_night = decode_data_url(durl_pano_night).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
        p_pnight = thumbs_dir / "home_pano_night.jpg"
        im_pano_night.save(p_pnight, quality=90, optimize=True)
        summary.append(p_pnight)

        durl_pano_dusk = pg_room.evaluate("() => window.snap({lighting:'dusk', pose:'write', t:4.2})")
        im_pano_dusk = decode_data_url(durl_pano_dusk).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
        p_pdusk = thumbs_dir / "home_pano_dusk.jpg"
        im_pano_dusk.save(p_pdusk, quality=90, optimize=True)
        summary.append(p_pdusk)

        fa1_raw = decode_data_url(
            pg_room.evaluate("() => window.snap({lighting:'day', pose:'read_book', t:2.4, expr:'soft_smile', w:0.32, gaze:'camera'})")
        )
        fa2_raw = decode_data_url(
            pg_room.evaluate("() => window.snap({lighting:'dusk', pose:'write', t:3.2, expr:'neutral_focus', w:0.25})")
        )
        pg_room.evaluate("() => window.STAGE.scareFace({eyes:'void', tears:false})")
        fa2_x_raw = decode_data_url(
            pg_room.evaluate("() => window.snap({lighting:'night', pose:'glance_camera', t:0.95, gaze:'camera', blink:'0'})")
        )
        pg_room.evaluate("() => window.STAGE.scareFace(null)")

        fa6_raw = decode_data_url(
            pg_room.evaluate("() => window.snap({lighting:'dusk', pose:'write_think', t:2.5})")
        )
        pg_room.evaluate("() => window.STAGE.scareFace({eyes:'void', tears:false})")
        fa6_x_raw = decode_data_url(
            pg_room.evaluate("() => window.snap({lighting:'night', pose:'glance_camera', t:0.95, gaze:'camera', blink:'0'})")
        )
        pg_room.evaluate("() => window.STAGE.scareFace(null)")

        room_errs = pg_room.evaluate("window.ERRS")
        if room_errs:
            page_errors.extend([f"room_ERRS:{x}" for x in room_errs])
        pg_room.close()
        print(f"[2/6] Generated 23 study-room thumbnails, desync proofs & panoramic plates in v5/site/img/thumbs/")

        # --------------------------------------------------------------
        # Page 2: Transparent Character Cutout Studio (`bg=none`, 1280x720)
        # --------------------------------------------------------------
        pg_cut = browser.new_page(viewport={"width": 1400, "height": 900}, device_scale_factor=1.0)
        pg_cut.on("pageerror", lambda e: page_errors.append(f"cutout:{e}"))
        pg_cut.goto(f"{base_url}/dev/render.html?size=1280x720&lighting=day&bg=none")
        pg_cut.wait_for_function("window.READY === true", timeout=90000)
        pg_cut.evaluate(INK_BLACK_INIT_JS)

        pg_cut.evaluate(
            """async () => {
            const THREE = await import('../vendor/three/three.module.js');
            const fill = new THREE.DirectionalLight(0xfff6f0, 0.52);
            fill.position.set(0.15, 1.55, 1.95);
            const backFill = new THREE.DirectionalLight(0xe4ecff, 0.65);
            backFill.position.set(0.0, 1.85, -1.85);
            window.__ROOT_SCENE.add(fill, backFill);
        }"""
        )

        emotes_normal_map: dict[str, Image.Image] = {}
        emotes_horror_map: dict[str, Image.Image] = {}

        for key, espec in EMOTE_SPECS.items():
            nspec = dict(espec["normal"], crop="head", cropsize=384, blink="0")
            pg_cut.evaluate("() => window.STAGE.scareFace(null)")
            durl_n = pg_cut.evaluate("(p) => window.snap(p)", nspec)
            raw_n = decode_data_url(durl_n)
            em_n = polish_transparent_cutout(raw_n, out_size=160, rim_px=2, boost_brightness=1.14)
            em_n = add_emote_badge(em_n, key, horror=False)
            p_en = emotes_dir / f"{key}.png"
            em_n.save(p_en, optimize=True)
            emotes_normal_map[key] = em_n
            summary.append(p_en)

            scare_arg = espec["scare"]
            pg_cut.evaluate("async (sc) => { await window.STAGE.scareFace(sc); }", scare_arg)
            durl_x = pg_cut.evaluate(
                "(p) => { window.STAGE.poseAt(p.pose, p.t, p); return window.STAGE.snapshot({width:1280, height:720, crop:window.STAGE.headBox(p.pad), cropW:384, cropH:384}); }",
                nspec,
            )
            pg_cut.evaluate("() => window.STAGE.scareFace(null)")
            raw_x = decode_data_url(durl_x)
            em_x = polish_transparent_cutout(
                raw_x,
                out_size=160,
                rim_rgba=(28, 30, 38, 165),
                rim_px=2,
                boost_brightness=0.96,
                boost_contrast=1.24,
            )
            em_x = add_emote_badge(em_x, key, horror=True)
            p_ex = emotes_dir / f"{key}_x.png"
            em_x.save(p_ex, optimize=True)
            emotes_horror_map[key] = em_x
            summary.append(p_ex)

        print(f"[3/6] Generated all 16 transparent host emotes (160x160 RGBA) in v5/site/img/emotes/")

        # Capture custom offscreen multi-angle `momo-aloof.vrm` & `momo-wraith.vrm` poses with natural VRM 1.0 arm kinematics!
        studio_blobs = pg_cut.evaluate(
            """async () => {
            const THREE = await import('../vendor/three/three.module.js');
            const { GLTFLoader } = await import('../vendor/three/addons/loaders/GLTFLoader.js');
            const { VRMLoaderPlugin, VRMUtils } = await import('@pixiv/three-vrm');

            const out = {};
            out.mascot_normal  = await window.snap({pose:'wave_small', t:1.2, expr:'soft_smile', w:0.32, gaze:'camera', blink:'0', crop:'head', cropsize:512, pad:0.78});
            out.mascot_watch   = await window.snap({pose:'glance_camera', t:0.95, expr:'neutral_focus', w:0.2, gaze:'camera', blink:'0', crop:'head', cropsize:512, pad:0.74});
            out.mascot_offline = await window.snap({pose:'chin_rest', t:3.2, expr:'sad', w:0.26, gaze:'camera', blink:'0', crop:'head', cropsize:512, pad:0.78});

            // Fanart 3 ("趴着睡着了"): use STAGE's natural IK desk posture (`sleepy_sway` / `lean_in` + closed eyes)!
            window.STAGE.poseAt('lean_in', 2.0, {expr:'sleepy', w:0.5});
            // Set closed eyes cleanly viaSTAGE's VRM expressionManager in __ROOT_SCENE
            let stageVrmScene = null;
            window.__ROOT_SCENE.traverse((o) => { if (o.name === 'VRMHumanoidRig' || (o.userData && o.userData.vrm)) stageVrmScene = o; });
            // Render `fa3_sleep` directly from `__ROOT_SCENE` with natural IK arms resting on desk!
            {
                const rStage = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
                rStage.outputColorSpace = THREE.SRGBColorSpace;
                rStage.setClearColor(0x000000, 0);
                rStage.setSize(600, 600, false);

                // Find head bone world position in __ROOT_SCENE & close eyelids via morphTargetInfluences
                let headObj = null;
                const morphMeshes = [];
                window.__ROOT_SCENE.traverse((o) => {
                    if (/head/i.test(o.name) && !headObj && o.isBone) headObj = o;
                    if (o.isSkinnedMesh && o.morphTargetDictionary && o.morphTargetDictionary['Fcl_EYE_Close'] != null) {
                        morphMeshes.push(o);
                    }
                });
                // Gently bow head down toward desk notebook for cozy sleeping posture
                let neckBone = null, headBone = null;
                window.__ROOT_SCENE.traverse((o) => {
                    if (o.isBone && o.name === 'Normalized_J_Bip_C_Neck') neckBone = o;
                    if (o.isBone && o.name === 'Normalized_J_Bip_C_Head') headBone = o;
                });
                const savedNeckQ = neckBone ? neckBone.quaternion.clone() : null;
                const savedHeadQ = headBone ? headBone.quaternion.clone() : null;
                if (neckBone) neckBone.rotation.set(0.32, 0.10, -0.14);
                if (headBone) headBone.rotation.set(0.24, 0.16, -0.22);
                window.__ROOT_SCENE.updateMatrixWorld(true);

                const savedClose = morphMeshes.map((m) => m.morphTargetInfluences[m.morphTargetDictionary['Fcl_EYE_Close']]);
                for (const m of morphMeshes) {
                    m.morphTargetInfluences[m.morphTargetDictionary['Fcl_EYE_Close']] = 1.0;
                }
                const hp = headBone ? headBone.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.32, 0.12);
                const camFa3 = new THREE.PerspectiveCamera(27, 1, 0.05, 10);
                camFa3.position.set(0.04, hp.y + 0.15, hp.z + 1.22);
                camFa3.lookAt(0.0, hp.y - 0.03, hp.z + 0.06);
                rStage.render(window.__ROOT_SCENE, camFa3);
                out.fa3_sleep = rStage.domElement.toDataURL('image/png');

                // `fa3_x_sleep`: one eye snapped wide open staring out while sleeping!
                for (const m of morphMeshes) {
                    m.morphTargetInfluences[m.morphTargetDictionary['Fcl_EYE_Close']] = 0.0;
                    if (m.morphTargetDictionary['Fcl_EYE_Close_R'] != null) {
                        m.morphTargetInfluences[m.morphTargetDictionary['Fcl_EYE_Close_R']] = 1.0;
                    }
                    if (m.morphTargetDictionary['Fcl_EYE_Surprised'] != null) {
                        m.morphTargetInfluences[m.morphTargetDictionary['Fcl_EYE_Surprised']] = 0.45;
                    }
                }
                rStage.render(window.__ROOT_SCENE, camFa3);
                out.fa3_x_sleep = rStage.domElement.toDataURL('image/png');

                // Restore morphs & head rotation, then also capture `mascot_back` directly from STAGE's natural IK seated pose!
                morphMeshes.forEach((m, idx) => {
                    m.morphTargetInfluences[m.morphTargetDictionary['Fcl_EYE_Close']] = savedClose[idx];
                    if (m.morphTargetDictionary['Fcl_EYE_Close_R'] != null) m.morphTargetInfluences[m.morphTargetDictionary['Fcl_EYE_Close_R']] = 0;
                    if (m.morphTargetDictionary['Fcl_EYE_Surprised'] != null) m.morphTargetInfluences[m.morphTargetDictionary['Fcl_EYE_Surprised']] = 0;
                });
                if (neckBone && savedNeckQ) neckBone.quaternion.copy(savedNeckQ);
                if (headBone && savedHeadQ) headBone.quaternion.copy(savedHeadQ);

                // Pose upright calm seated pose for `mascot_back` (camera behind her at -Z looking +Z -> 100% natural draped sleeves & sleek ink-black back hair!)
                window.STAGE.poseAt('settle_in', 1.5, {});
                const hpBack = headBone ? headBone.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.38, 0);
                rStage.setSize(512, 512, false);
                const camBack = new THREE.PerspectiveCamera(27, 1, 0.05, 10);
                camBack.position.set(0, hpBack.y + 0.02, hpBack.z - 1.08);
                camBack.lookAt(0, hpBack.y - 0.02, hpBack.z);
                rStage.render(window.__ROOT_SCENE, camBack);
                out.mascot_back = rStage.domElement.toDataURL('image/png');
                rStage.dispose();
            }

            // Fanart 4 (ballpoint sketch)
            out.fa4_cut = await window.snap({pose:'write_think', t:2.2, expr:'soft_smile', w:0.24, gaze:'camera', blink:'0', crop:'head', cropsize:560, pad:0.95});

            // Fanart 5 (1000-day sticker): wider shifted box so BOTH hands holding the warm ceramic cocoa mug are fully framed!
            window.STAGE.poseAt('hold_mug', 3.6, {expr:'warm_smile', w:0.34, gaze:'camera', blink:false});
            const hb5 = window.STAGE.headBox(1.18);
            const mugCrop = [hb5[0], Math.min(1 - hb5[3], hb5[1] + 0.065), hb5[2], hb5[3]];
            out.fa5_cut = window.STAGE.snapshot({width:1280, height:720, crop:mugCrop, cropW:560, cropH:560});
            await window.STAGE.scareFace({eyes:'void', tears:false});
            out.fa5_x_cut = window.STAGE.snapshot({width:1280, height:720, crop:mugCrop, cropW:560, cropH:560});
            await window.STAGE.scareFace(null);

            // Standalone VRM 1.0 / VRM 0.x loader for full-body `momo-aloof.vrm` & `momo-wraith.vrm`
            const loader = new GLTFLoader();
            loader.register((parser) => new VRMLoaderPlugin(parser));

            const lowerArmsNaturally = (vrm) => {
                const raw = (name) => vrm.humanoid.getRawBoneNode(name);
                const norm = (name) => vrm.humanoid.getNormalizedBoneNode(name);
                for (const [armName, shName] of [['leftUpperArm', 'leftShoulder'], ['rightUpperArm', 'rightShoulder']]) {
                    const sh = norm(shName), arm = norm(armName), hand = raw(armName === 'leftUpperArm' ? 'leftHand' : 'rightHand') || norm(armName === 'leftUpperArm' ? 'leftHand' : 'rightHand');
                    if (!arm || !hand) continue;
                    arm.rotation.z = 1.18; if (sh) sh.rotation.z = 0.14;
                    vrm.update(1 / 60); vrm.scene.updateMatrixWorld(true);
                    const yPos = hand.getWorldPosition(new THREE.Vector3()).y;
                    arm.rotation.z = -1.18; if (sh) sh.rotation.z = -0.14;
                    vrm.update(1 / 60); vrm.scene.updateMatrixWorld(true);
                    const yNeg = hand.getWorldPosition(new THREE.Vector3()).y;
                    const sgn = (yPos < yNeg) ? 1 : -1;
                    if (sh) sh.rotation.z = sgn * 0.16;
                    arm.rotation.z = sgn * 1.12;
                }
                for (let i = 0; i < 15; i++) vrm.update(1 / 60);
                vrm.scene.updateMatrixWorld(true);
            };

            const recolorVrmHair = (vrm) => {
                const seen = new Set();
                vrm.scene.traverse((o) => {
                    if (!o.material) return;
                    const list = Array.isArray(o.material) ? o.material : [o.material];
                    for (const m of list) {
                        if (/Hair_00_HAIR|HairBack_00_HAIR|FaceBrow_00_FACE/.test(m.name || '')) {
                            for (const tex of [m.map, m.shadeMultiplyTexture]) {
                                if (!tex || !tex.image || seen.has(tex)) continue;
                                const im = tex.image;
                                const w = im.width || im.naturalWidth, h = im.height || im.naturalHeight;
                                if (!w || !h) continue;
                                const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
                                const ctx = cv.getContext('2d'); ctx.drawImage(im, 0, 0);
                                const id = ctx.getImageData(0, 0, w, h); const d = id.data;
                                for (let i = 0; i < d.length; i += 4) {
                                    const luma = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];
                                    const n = Math.pow(Math.min(1, luma / 138), 1.04);
                                    d[i] = Math.round(18 + n * 34);
                                    d[i+1] = Math.round(19 + n * 36);
                                    d[i+2] = Math.round(25 + n * 44);
                                }
                                ctx.putImageData(id, 0, 0);
                                tex.image = cv; tex.needsUpdate = true; seen.add(tex);
                            }
                            if (m.uniforms && m.uniforms.shadeColorFactor) m.uniforms.shadeColorFactor.value.setRGB(0.62, 0.64, 0.72);
                            m.needsUpdate = true;
                        }
                    }
                });
            };

            const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
            r.outputColorSpace = THREE.SRGBColorSpace;
            r.setClearColor(0x000000, 0);

            // Full-body standing `momo-aloof.vrm` with verified lowered arms
            const aloofGltf = await loader.loadAsync('../models/momo-aloof.vrm');
            const aloof = aloofGltf.userData.vrm;
            VRMUtils.rotateVRM0(aloof);
            recolorVrmHair(aloof);
            const sc1 = new THREE.Scene();
            sc1.add(new THREE.HemisphereLight(0xf4f6fc, 0x3a3c46, 1.05));
            const dl1 = new THREE.DirectionalLight(0xfff8f2, 0.85);
            dl1.position.set(0.4, 2.1, 1.8);
            sc1.add(dl1, aloof.scene);
            lowerArmsNaturally(aloof);

            r.setSize(512, 768, false);
            const camFull = new THREE.PerspectiveCamera(27, 512 / 768, 0.05, 10);
            camFull.position.set(0, 0.86, 3.45);
            camFull.lookAt(0, 0.82, 0);
            if (aloof.expressionManager) {
                aloof.expressionManager.setValue('happy', 0.22);
                aloof.expressionManager.update();
            }
            r.render(sc1, camFull);
            out.momo_full = r.domElement.toDataURL('image/png');

            // `momo-wraith.vrm` (~1.62m Chinese torn-white-linen wraith) with verified lowered arms
            const wraithGltf = await loader.loadAsync('../models/momo-wraith.vrm');
            const wraith = wraithGltf.userData.vrm;
            VRMUtils.rotateVRM0(wraith);
            const scW = new THREE.Scene();
            scW.add(new THREE.HemisphereLight(0xd4deee, 0x1a1d24, 1.05));
            const dlW = new THREE.DirectionalLight(0xeef4ff, 0.9);
            dlW.position.set(0.3, 2.0, 1.8);
            scW.add(dlW, wraith.scene);
            lowerArmsNaturally(wraith);
            const wHead = wraith.humanoid.getNormalizedBoneNode('head').getWorldPosition(new THREE.Vector3());

            r.setSize(512, 768, false);
            const camWFull = new THREE.PerspectiveCamera(27, 512 / 768, 0.05, 10);
            camWFull.position.set(0, 0.88, 3.45);
            camWFull.lookAt(0, 0.84, 0);
            r.render(scW, camWFull);
            out.wraith_full = r.domElement.toDataURL('image/png');

            r.setSize(512, 512, false);
            const camWBust = new THREE.PerspectiveCamera(26, 1, 0.05, 10);
            camWBust.position.set(0, wHead.y - 0.02, 1.05);
            camWBust.lookAt(0, wHead.y - 0.04, 0);
            r.render(scW, camWBust);
            out.wraith_front = r.domElement.toDataURL('image/png');

            const whNode = wraith.humanoid.getNormalizedBoneNode('head');
            if (whNode) whNode.rotation.z = 0.18;
            wraith.humanoid.update();
            wraith.scene.updateMatrixWorld(true);
            camWBust.position.set(0, wHead.y, 0.82);
            camWBust.lookAt(0, wHead.y - 0.01, 0);
            r.render(scW, camWBust);
            out.wraith_close = r.domElement.toDataURL('image/png');

            r.dispose();
            return out;
        }"""
        )

        cut_errs = pg_cut.evaluate("window.ERRS")
        if cut_errs:
            page_errors.extend([f"cut_ERRS:{x}" for x in cut_errs])
        pg_cut.close()
        browser.close()

        if page_errors:
            raise RuntimeError(f"WebGL/Browser errors occurred during asset capture: {page_errors}")

    momo_poses = {
        "normal": decode_data_url(studio_blobs["mascot_normal"]),
        "watch": decode_data_url(studio_blobs["mascot_watch"]),
        "back": decode_data_url(studio_blobs["mascot_back"]),
        "offline": decode_data_url(studio_blobs["mascot_offline"]),
        "full": decode_data_url(studio_blobs["momo_full"]),
    }
    wraith_poses = {
        "full": decode_data_url(studio_blobs["wraith_full"]),
        "front": decode_data_url(studio_blobs["wraith_front"]),
        "close": decode_data_url(studio_blobs["wraith_close"]),
    }

    eye_real_path = ui_dir / "eye-real.png"
    eye_real_im = Image.open(eye_real_path).convert("RGBA") if eye_real_path.is_file() else Image.new("RGBA", (64, 32), (20, 20, 24, 255))

    mascot_paths = build_mascot_and_anniv(
        mascot_dir=mascot_dir,
        dex_dir=dex_dir,
        momo_poses=momo_poses,
        wraith_poses=wraith_poses,
        eye_real_im=eye_real_im,
    )
    summary.extend(mascot_paths)
    print(f"[4/6] Generated {len(mascot_paths)} mascot & anniversary assets using momo-aloof.vrm & momo-wraith.vrm")

    collage_paths = build_stale_collage_replacements(
        collage_dir=collage_dir,
        dex_dir=dex_dir,
        emotes_normal=emotes_normal_map,
        emotes_horror=emotes_horror_map,
        stream_night_im=im_pano_night,
        thumbs_map=thumbs_cache,
        eye_real_im=eye_real_im,
    )
    summary.extend(collage_paths)
    print(f"[5/6] Updated {len(collage_paths)} stale collage & dex character assets to sleek black-haired Momo")

    def crop_square_focus(im: Image.Image, x_bias: float = 0.5) -> Image.Image:
        w, h = im.size
        s = min(w, h)
        left = int(max(0, min(w - s, (w - s) * x_bias)))
        return im.crop((left, 0, left + s, s))

    fa1_sq = crop_square_focus(fa1_raw, 0.48)
    fa2_sq = crop_square_focus(fa2_raw, 0.44)
    fa2_x_sq = crop_square_focus(fa2_x_raw, 0.44)
    fa3_im = decode_data_url(studio_blobs["fa3_sleep"])
    fa3_x_im = decode_data_url(studio_blobs["fa3_x_sleep"])
    fa4_cut = decode_data_url(studio_blobs["fa4_cut"])
    fa5_cut = decode_data_url(studio_blobs["fa5_cut"])
    fa5_x_cut = decode_data_url(studio_blobs["fa5_x_cut"])
    fa6_sq = crop_square_focus(fa6_raw, 0.46)
    fa6_x_sq = crop_square_focus(fa6_x_raw, 0.46)

    fanart_outputs: list[tuple[str, Image.Image]] = [
        ("fa1.jpg", stylize_fa1_crayon(fa1_sq, wraith_poses["full"], horror=False)),
        ("fa1_x.jpg", stylize_fa1_crayon(crop_square_focus(fa2_x_raw, 0.48), wraith_poses["full"], horror=True)),
        ("fa2.jpg", stylize_fa2_watercolor(fa2_sq, wraith_poses["full"], horror=False)),
        ("fa2_x.jpg", stylize_fa2_watercolor(fa2_x_sq, wraith_poses["full"], horror=True)),
        ("fa3.jpg", stylize_fa3_pastel_sleep(fa3_im, horror=False)),
        ("fa3_x.jpg", stylize_fa3_pastel_sleep(fa3_x_im, horror=True)),
        ("fa4.jpg", stylize_fa4_ballpoint_notebook(fa4_cut, horror=False)),
        ("fa4_x.jpg", stylize_fa4_ballpoint_notebook(fa4_cut, horror=True)),
        ("fa5.jpg", stylize_fa5_laptop_sticker(fa5_cut, horror=False)),
        ("fa5_x.jpg", stylize_fa5_laptop_sticker(fa5_x_cut, horror=True)),
        ("fa6.jpg", stylize_fa6_rain_window(fa6_sq, wraith_poses["full"], horror=False)),
        ("fa6_x.jpg", stylize_fa6_rain_window(fa6_x_sq, wraith_poses["full"], horror=True)),
        ("fa7.jpg", stylize_fa7_empty_chair(empty_night_full)),
    ]

    for fname, fim in fanart_outputs:
        assert fim.size == (600, 600), f"Expected 600x600 for {fname}, got {fim.size}"
        p_fa = fanart_dir / fname
        fim.save(p_fa, quality=89, optimize=True)
        summary.append(p_fa)

    print(f"[6/6] Generated all {len(fanart_outputs)} fanart pieces (600x600) in v5/site/img/fanart/")

    for p in summary:
        assert p.is_file() and p.stat().st_size > 200, f"Empty or tiny output: {p}"
        if p.suffix.lower() in (".jpg", ".png"):
            im = Image.open(p)
            arr = np.array(im.convert("RGBA"), dtype=np.float32)
            rgb_std = float(arr[:, :, :3].std())
            assert rgb_std > 6.0, f"Low pixel variance ({rgb_std:.2f}) in {p}"
            if p.parent.name == "emotes":
                assert im.size == (160, 160) and im.mode == "RGBA", f"Bad emote format: {p} {im.size} {im.mode}"
                assert arr[0, 0, 3] == 0, f"Emote background not transparent: {p}"
            elif p.parent.name == "fanart":
                assert im.size == (600, 600) and im.mode == "RGB", f"Bad fanart format: {p} {im.size} {im.mode}"
            elif p.parent.name == "thumbs":
                expected = (1280, 720) if p.name.startswith("home_pano_") else (640, 360)
                assert im.size == expected and im.mode == "RGB", f"Bad thumb format: {p} {im.size} != {expected}"

    print(f"\nSUCCESS: Verified {len(summary)} regenerated v5 assets with zero WebGL/console errors!")


if __name__ == "__main__":
    main()
