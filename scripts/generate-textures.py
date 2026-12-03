"""Generate the analog sonar textures (painted steel, brass, paper, glass, tape).

Procedural, so they can be regenerated or tweaked without image editing:
    python3 scripts/generate-textures.py
Writes source images to public/textures/src/; the game uses WebP copies in
public/textures/ (convert with Pillow at quality 90, method 6).
Requires numpy and Pillow.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
rng = np.random.default_rng(42)
OUT = "public/textures/src/"
os.makedirs(OUT, exist_ok=True)

def fbm(h, w, octaves=6, base=4, seed=0, persistence=0.55):
    r = np.random.default_rng(seed)
    acc = np.zeros((h, w)); amp = 1.0; total = 0
    for o in range(octaves):
        gh, gw = base * 2**o, int(base * 2**o * w / h) + 1
        g = r.random((gh + 1, gw + 1))
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        acc += np.asarray(im, dtype=np.float32) / 255 * amp
        total += amp; amp *= persistence
    return acc / total

def vignette(h, w, power=2.2):
    y, x = np.mgrid[0:h, 0:w]
    d = np.sqrt(((x - w/2) / (w/2))**2 + ((y - h/2) / (h/2))**2) / np.sqrt(2)
    return np.clip(d, 0, 1) ** power

def scratches(img, n, color, alpha_range, length_range, seed, width=1):
    r = np.random.default_rng(seed)
    over = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(over)
    W, H = img.size
    for _ in range(n):
        x, y = r.random() * W, r.random() * H
        ang = r.normal(0.15, 0.6); L = r.uniform(*length_range)
        a = int(r.uniform(*alpha_range) * 255)
        pts = [(x, y)]
        for k in range(4):
            ang += r.normal(0, 0.08)
            x += np.cos(ang) * L / 4; y += np.sin(ang) * L / 4
            pts.append((x, y))
        d.line(pts, fill=color + (a,), width=width)
    return Image.alpha_composite(img.convert("RGBA"), over)

def painted_steel(w, h, paint, seed, chip_amount=0.06, name="steel"):
    mott = fbm(h, w, 6, 3, seed)
    grain = rng.normal(0, 1, (h, w)) * 0.035
    streak = fbm(h, max(8, w // 40), 3, 2, seed + 1)
    streak = np.asarray(Image.fromarray((streak * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR), np.float32) / 255
    vig = vignette(h, w)
    shade = 0.82 + (mott - 0.5) * 0.35 + grain - vig * 0.45 - (streak - 0.5) * 0.12
    # grime runs gathering at the bottom
    yy = np.linspace(0, 1, h)[:, None]
    shade -= (yy ** 3) * 0.18 * (0.6 + fbm(h, w, 4, 6, seed + 2))
    base = np.array(paint, np.float32)[None, None, :] * shade[..., None]
    # paint chips revealing dark steel, concentrated near edges
    chipn = fbm(h, w, 5, 20, seed + 3)
    edge = vignette(h, w, 1.0)
    chip = (chipn + edge * 0.35) > (1 - chip_amount)
    rim = (chipn + edge * 0.35) > (1 - chip_amount - 0.012)
    steel = np.array([26, 27, 26], np.float32)[None, None, :] * (0.8 + grain[..., None] * 3)
    out = np.where(rim[..., None] & ~chip[..., None], base * 1.18, base)
    out = np.where(chip[..., None], steel, out)
    # rust bleed below chips
    rust = np.array(Image.fromarray((chip * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)), np.float32) / 255
    rust = np.roll(rust, 5, axis=0) * 0.16 * (~chip)
    out = out * (1 - rust[..., None]) + np.array([86, 56, 34], np.float32) * rust[..., None]
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    img = scratches(img, int(w * h / 20000), (190, 190, 180), (0.04, 0.14), (8, 60), seed + 4)
    img = scratches(img, int(w * h / 30000), (10, 10, 10), (0.15, 0.35), (10, 40), seed + 5)
    img.convert("RGB").save(OUT + name + ".jpg", quality=86)

painted_steel(1440, 900, (64, 72, 63), 1, 0.03, "panel")
painted_steel(1000, 690, (86, 92, 86), 7, 0.025, "bezel")
painted_steel(420, 360, (44, 49, 45), 13, 0.02, "module")

# Brass nameplate with patina and wear
w, h = 640, 96
x = np.linspace(0, 1, w)[None, :]; yv = np.linspace(0, 1, h)[:, None]
mott = fbm(h, w, 5, 2, 21)
brush = np.asarray(Image.fromarray((rng.random((h, w)) * 255).astype(np.uint8)).resize((w // 1, h)).filter(ImageFilter.BoxBlur(0)), np.float32) / 255
brush = np.asarray(Image.fromarray((rng.random((h, 4)) * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR), np.float32) / 255
shade = 0.75 + 0.25 * np.sin(yv * np.pi) + (mott - 0.5) * 0.3 + (brush - 0.5) * 0.12
col = np.array([150, 118, 66], np.float32)[None, None, :] * (shade * 0.92)[..., None]
pat = fbm(h, w, 5, 6, 22) > 0.68
patina = np.array(Image.fromarray((pat * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), np.float32) / 255 * 0.55
col = col * (1 - patina[..., None]) + np.array([88, 120, 96], np.float32) * patina[..., None]
edge = np.minimum(np.minimum(x, 1 - x) * w, np.minimum(yv, 1 - yv) * h)
col *= (0.55 + 0.45 * np.clip(edge / 8, 0, 1))[..., None]
img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8))
img = scratches(img, 35, (225, 200, 145), (0.06, 0.2), (6, 30), 23)
img.convert("RGB").save(OUT + "brass.jpg", quality=88)

# Paper: teletype stock with fibers, yellowing, coffee ring, crease
w, h = 520, 760
fib = fbm(h, w, 6, 8, 31)
grain = rng.normal(0, 1, (h, w)) * 0.025
yel = vignette(h, w, 1.6)
shade = 0.97 + (fib - 0.5) * 0.08 + grain
paper = np.array([239, 232, 213], np.float32)[None, None, :] * shade[..., None]
paper = paper * (1 - yel[..., None] * 0.25) + np.array([196, 168, 112], np.float32) * yel[..., None] * 0.25
yy, xx = np.mgrid[0:h, 0:w]
cx, cy, r0 = 380, 560, 78
d = np.sqrt((xx - cx)**2 + (yy - cy)**2)
ring = np.exp(-((d - r0) / 3.5)**2) * 0.32 + np.exp(-((d - r0 + 6) / 7)**2) * 0.08
ring *= 0.6 + fbm(h, w, 3, 8, 32) * 0.8
ring += (d < r0) * 0.05 * fbm(h, w, 3, 4, 33)
paper = paper * (1 - ring[..., None]) + np.array([150, 104, 60], np.float32) * ring[..., None]
crease = np.exp(-((yy - 300 - (xx * 0.02)) / 1.5)**2)
paper *= (1 - crease * 0.06)[..., None]
paper += (np.exp(-((yy - 302 - (xx * 0.02)) / 1.2)**2) * 6)[..., None]
Image.fromarray(np.clip(paper, 0, 255).astype(np.uint8)).save(OUT + "paper.jpg", quality=88)

# Glass overlay: smudges, dust, fine scratches (RGBA)
w, h = 960, 640
sm = fbm(h, w, 5, 3, 41)
alpha = np.clip((sm - 0.55) * 0.35, 0, 0.09)
dust = (rng.random((h, w)) > 0.9985) * rng.uniform(0.15, 0.45, (h, w))
alpha = np.maximum(alpha, dust)
rgba = np.zeros((h, w, 4), np.uint8); rgba[..., :3] = 230; rgba[..., 3] = (alpha * 255).astype(np.uint8)
img = Image.fromarray(rgba, "RGBA")
img = scratches(img, 40, (230, 240, 235), (0.05, 0.14), (40, 220), 42)
img.save(OUT + "glass.png", optimize=True)

# Masking tape strip with torn ends (RGBA)
w, h = 300, 54
fib = fbm(h, w, 5, 3, 51)
col = np.array([214, 200, 160], np.float32)[None, None, :] * (0.9 + (fib - 0.5) * 0.2)[..., None]
a = np.full((h, w), 0.93)
for side in (0, 1):
    prof = np.cumsum(rng.normal(0, 1.2, h)); prof = (prof - prof.min()) / (np.ptp(prof) + 1e-6) * 10 + 2
    for yy_ in range(h):
        n = int(prof[yy_])
        if side == 0: a[yy_, :n] = 0
        else: a[yy_, w - n:] = 0
rgba = np.zeros((h, w, 4), np.uint8); rgba[..., :3] = np.clip(col, 0, 255).astype(np.uint8); rgba[..., 3] = (a * 255).astype(np.uint8)
Image.fromarray(rgba, "RGBA").save(OUT + "tape.png", optimize=True)
print("done")
