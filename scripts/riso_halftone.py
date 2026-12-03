"""
Turn a photo into two risograph plates: a blue plate and a pink plate,
each an amplitude-modulated dot screen at its own angle, saved as
transparent PNGs. The site stacks them with mix-blend-mode: multiply,
so they overprint violet like a real two-drum print, and can be knocked
out of register on hover.

usage: python scripts/riso_halftone.py in.jpg out_prefix [height] [cell] [crop x0,y0,x1,y1]
"""
import sys
import numpy as np
from PIL import Image, ImageFilter, ImageOps

BLUE = (48, 73, 224)
PINK = (255, 79, 163)


def screen(dark, angle_deg, cell):
    """Dot coverage (0..1 alpha) for a darkness map, AM screen at an angle."""
    h, w = dark.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    a = np.deg2rad(angle_deg)
    u = (x * np.cos(a) + y * np.sin(a)) / cell
    v = (-x * np.sin(a) + y * np.cos(a)) / cell
    du = u - np.floor(u) - 0.5
    dv = v - np.floor(v) - 0.5
    dist = np.sqrt(du * du + dv * dv)  # 0 at cell centre, ~0.707 at corner
    # Radius that gives the right ink coverage; past ~0.78 dots merge.
    r = np.sqrt(np.clip(dark, 0, 1) / np.pi) * 1.08
    edge = 0.6 / cell  # about one pixel of anti-aliasing
    return np.clip((r - dist) / edge + 0.5, 0, 1)


def plates(src, out, height=1280, cell=7.0, crop=None):
    im = Image.open(src).convert('RGB')
    im = ImageOps.exif_transpose(im)
    if crop:
        im = im.crop(crop)
    scale = height / im.height
    im = im.resize((round(im.width * scale), height), Image.LANCZOS)
    im = im.filter(ImageFilter.GaussianBlur(cell * 0.18))
    rgb = np.asarray(im).astype(np.float32) / 255.0
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    grey = 0.299 * r + 0.587 * g + 0.114 * b
    # Stretch contrast so the print has real blacks and clean paper.
    lo, hi = np.percentile(grey, 2), np.percentile(grey, 98)
    grey = np.clip((grey - lo) / max(hi - lo, 1e-3), 0, 1)
    dark = 1 - grey

    # Blue carries the drawing: highlights stay paper, shadows go solid.
    blue_dark = np.clip((dark - 0.1) / 0.9, 0, 1) ** 1.7
    # Pink carries warmth (skin, wood, sunsets) and a little of the shadow.
    warm = np.clip((r - b) * 2.2, 0, 1)
    pink_dark = np.clip(0.75 * warm * (0.35 + 0.65 * (1 - np.abs(grey - 0.55) * 1.4)) + 0.22 * np.clip((dark - 0.45) / 0.55, 0, 1), 0, 0.8)

    for name, d, ang, col, off in (('blue', blue_dark, 15, BLUE, (0, 0)), ('pink', pink_dark, 75, PINK, (3, 2))):
        a = screen(d, ang, cell)
        a = np.roll(a, off, axis=(0, 1))
        rgba = np.zeros(a.shape + (4,), np.uint8)
        rgba[..., 0], rgba[..., 1], rgba[..., 2] = col
        rgba[..., 3] = (a * 255).astype(np.uint8)
        Image.fromarray(rgba, 'RGBA').save(f'{out}-{name}.png', optimize=True)


if __name__ == '__main__':
    args = sys.argv[1:]
    crop = tuple(int(v) for v in args[4].split(',')) if len(args) > 4 else None
    plates(args[0], args[1], int(args[2]) if len(args) > 2 else 1280, float(args[3]) if len(args) > 3 else 7.0, crop)
