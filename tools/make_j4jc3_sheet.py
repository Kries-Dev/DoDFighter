#!/usr/bin/env python3
"""Build J4Jc3's 8-bit LF2 sheet (j4jc3.bmp) from the packed RGBA frames.

    python tools/make_j4jc3_sheet.py PACK.png mods/darthnox/assets [KICK.png]

PACK.png holds 21 rows x 4 cells of 120x96, already scaled (0.311 of AutoSprite's
256 px frames, ~74 px tall) and registered: feet at (60, 92) on each clip's foot
pivot (ground-standing rows on their own lowest pixel). It was cut from the AutoSprite
character "J4Jc3" (cmxayfidt00xehm3fijjps6hl) in the built-in browser; the
frame picks are ROWS in make_j4jc3.py's docstring and in git history.

Added here: row 21 the power-charge frames in a purple lightning aura, row 22 the
hurt frames frozen, row 23 the knockdown frames burning; row 24 (pictures 96-98) the
jump kick from KICK.png (one row, same cell layout: "jump kick" clip frames 5/8/12). Palette index 0 is the
transparent black; no opaque pixel is pure black.
"""
import os, sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from autosprite_to_lf2 import write_bmp

W, H, ROWS = 120, 96, 21
AURA, AURA_HOT = (175, 110, 255), (235, 215, 255)


def cells(pack):
    out = []
    for r in range(ROWS):
        out.append([pack.crop((c * W, r * H, c * W + W, r * H + H)) for c in range(4)])
    return out


def solid(img):
    a = img.getchannel('A')
    return [[a.getpixel((x, y)) >= 128 for x in range(W)] for y in range(H)]


def aura(img, phase):
    m = solid(img)
    out = img.copy()
    px = out.load()
    for y in range(H):
        for x in range(W):
            if m[y][x]:
                continue
            best = 99
            for dy in range(-4, 5):
                for dx in range(-4, 5):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < H and 0 <= xx < W and m[yy][xx]:
                        best = min(best, dx * dx + dy * dy)
            if best <= 2:
                px[x, y] = AURA_HOT + (255,) if (x + y + phase) % 2 == 0 else AURA + (255,)
            elif best <= 16 and (x + y + phase) % 2 == 0:
                px[x, y] = AURA + (255,)
    # a few rising sparks
    for k in range(8):
        x = (k * 37 + phase * 13) % (W - 20) + 10
        y = (k * 23 + phase * 31) % 60 + 10
        if not m[y][x]:
            px[x, y] = (255, 255, 255, 255)
    return out


def recolour(img, kind):
    out = img.copy()
    px = out.load()
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if a < 128:
                continue
            l = (r * 30 + g * 59 + b * 11) // 100
            if kind == 'ice':
                px[x, y] = (min(255, l // 2 + 90), min(255, l // 2 + 150), min(255, l // 3 + 200), 255)
            else:
                px[x, y] = (min(255, l // 3 + 70 + (60 if (x * 7 + y * 3) % 11 == 0 else 0)), l // 4 + 20, l // 6 + 10, 255)
    if kind == 'burn':   # flames licking up from the body
        m = solid(img)
        for y in range(1, H):
            for x in range(W):
                if m[y][x] and not m[y - 1][x] and (x * 5 + y) % 4 == 0:
                    for k in range(1, 5):
                        if y - k >= 0 and not m[y - k][x]:
                            px[x, y - k] = (255, 200 - k * 30, 40, 255) if k < 3 else (255, 120, 20, 255)
    return out


def main(pack_path, assets, kick_path=None):
    pack = Image.open(pack_path).convert('RGBA')
    rows = cells(pack)
    charge = rows[20]
    rows.append([aura(charge[i % 3], i) for i in range(4)])                 # 84-87 aura
    rows.append([recolour(rows[8][i], 'ice') for i in range(2)])            # 88-89 frozen
    rows.append([recolour(rows[9][i], 'burn') for i in range(3)])           # 92-94 burning
    if kick_path:                                                           # 96-98 jump kick
        kick = Image.open(kick_path).convert('RGBA')
        rows.append([kick.crop((c * W, 0, c * W + W, H)) for c in range(3)])
    full = Image.new('RGBA', (4 * W, len(rows) * H), (0, 0, 0, 0))
    for r, row in enumerate(rows):
        for c, im in enumerate(row):
            full.paste(im, (c * W, r * H))
    # quantise the opaque pixels to 255 colours; index 0 stays transparent
    rgb = Image.new('RGB', full.size, (0, 0, 0))
    rgb.paste(full.convert('RGB'), mask=full.getchannel('A').point(lambda v: 255 if v >= 128 else 0))
    q = rgb.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = q.getpalette()[:255 * 3]
    colours = [tuple(pal[i * 3:i * 3 + 3]) for i in range(255)]
    colours = [c if c != (0, 0, 0) else (8, 8, 8) for c in colours]
    alpha = full.getchannel('A')
    SW, SH = 4 * (W + 1), len(rows) * (H + 1)
    sheet = [[0] * SW for _ in range(SH)]
    qp, ap = q.load(), alpha.load()
    for r in range(len(rows)):
        for c in range(4):
            for y in range(H):
                for x in range(W):
                    X, Y = c * W + x, r * H + y
                    if ap[X, Y] >= 128:
                        sheet[r * (H + 1) + y][c * (W + 1) + x] = qp[X, Y] + 1
    write_bmp(os.path.join(assets, 'j4jc3.bmp'), SW, SH, [(0, 0, 0)] + colours, sheet)
    print(f'j4jc3.bmp: {SW}x{SH}, {len(rows)} rows of 4 cells {W}x{H} (row: 4  col: {len(rows)}), centre 60,92')


if __name__ == '__main__':
    if len(sys.argv) not in (3, 4):
        sys.exit(__doc__)
    main(*sys.argv[1:])
