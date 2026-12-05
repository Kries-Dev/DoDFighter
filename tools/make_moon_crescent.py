#!/usr/bin/env python3
"""Draw DarthNox's big DvA crescent (the "moon slash") as an 8-bit LF2 sheet.

    python tools/make_moon_crescent.py OUT.bmp

4 x 2 cells of 128x112 (1px gutters, palette index 0 = transparent):
  pictures 0-3  flying: a wide crescent bulging forward and up, white-hot leading
                edge fading through cyan and blue to violet, a dithered halo that
                pulses, energy streaks along the band and sparks streaming behind
  pictures 4-7  breaking up (shards fly apart and dither away)
Matches the fighter art and the small crescent (make_crescent.py): bold navy
outline, flat shading; "glow" is a checkerboard, the only see-through LF2 has.
Registration (centre) of every cell: x 45, y 108 (bottom middle; darthnox_moves.py MOON_CX/CY).
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from autosprite_to_lf2 import write_bmp

W, H = 128, 112
CENTER = (45, 108)
OUTLINE = (24, 34, 86)
PAL = [(0, 0, 0), OUTLINE,
       (255, 255, 255),   # 2 white-hot edge
       (220, 248, 255),   # 3
       (150, 220, 255),   # 4 cyan
       (90, 168, 245),    # 5 blue
       (70, 110, 225),    # 6 deep blue
       (128, 90, 230),    # 7 violet (inner edge)
       (150, 205, 255),   # 8 halo (dithered)
       (255, 236, 160),   # 9 spark gold
       (200, 160, 255)]   # 10 pale violet halo
CIRCLE = (40.0, 60.0)
TILT = math.radians(-24)  # the bulge points forward and a little up (the flight line)


def rotate(x, y, cx, cy, a):
    dx, dy = x - cx, y - cy
    return cx + dx * math.cos(a) - dy * math.sin(a), cy + dx * math.sin(a) + dy * math.cos(a)


def band(phase):
    """Crescent mask -> shade index per pixel (0 = empty)."""
    cx, cy = CIRCLE                        # circle centre (the bulge faces +x before the tilt)
    R = 46.0
    off = 16.0 + (phase % 2)               # inner circle pushed back: thick middle, sharp tips
    r_in = 43.0
    px = [[0] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            ux, uy = rotate(x + .5, y + .5, cx, cy, -TILT)
            d_out = math.hypot(ux - cx, uy - cy)
            d_in = math.hypot(ux - (cx - off), uy - cy)
            if d_out <= R and d_in > r_in and ux >= cx - 18:
                thick = (R - d_out)                 # 0 at the leading edge
                inner = d_in - r_in                 # 0 at the trailing edge
                t = thick / max(1.0, thick + inner)
                shade = 2 if t < .16 else 3 if t < .32 else 4 if t < .52 else 5 if t < .72 else 6 if t < .88 else 7
                px[y][x] = shade
    return px


def outline(px):
    out = [row[:] for row in px]
    for y in range(H):
        for x in range(W):
            if px[y][x] == 0 and any(0 <= x + dx < W and 0 <= y + dy < H and px[y + dy][x + dx] not in (0, 8, 10)
                                     for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[y][x] = 1
    return out


def halo(out, phase, radius):
    """A checkerboard glow around the shape, alternating between pale blue and violet."""
    solid = [(x, y) for y in range(H) for x in range(W) if out[y][x] not in (0, 8, 10)]
    near = set()
    for x, y in solid:
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                if dx * dx + dy * dy <= radius * radius:
                    near.add((x + dx, y + dy))
    for x, y in near:
        if 0 <= x < W and 0 <= y < H and out[y][x] == 0 and (x + y + phase) % 2 == 0:
            out[y][x] = 8 if (x // 3 + y // 3 + phase) % 3 else 10


def streaks(out, phase):
    """Bright energy streaks running along the band (they slide each frame)."""
    cx, cy = CIRCLE
    for k in range(3):
        r = 40.0 - k * 4
        start = -70 + ((phase * 23 + k * 41) % 50)
        for a in range(start, start + 34):
            t = math.radians(a)
            x, y = cx + r * math.cos(t), cy + r * math.sin(t)
            x, y = rotate(x, y, cx, cy, TILT)
            xi, yi = int(x), int(y)
            if 0 <= xi < W and 0 <= yi < H and out[yi][xi] in (4, 5, 6):
                out[yi][xi] = 3 if k else 2


def sparks(out, phase):
    """Sparks streaming off the back of the crescent, a few gold, most white/cyan."""
    for i in range(22):
        seed = i * 97 + phase * 31
        x = 4 + (seed * 7) % 44
        y = 8 + (i * 53 + phase * 19) % (H - 20)
        colour = 9 if i % 5 == 0 else 2 if i % 2 else 4
        size = 1 + (i + phase) % 2
        for dx in range(size):
            for dy in range(size):
                if 0 <= x + dx < W and 0 <= y + dy < H and out[y + dy][x + dx] in (0, 8, 10):
                    out[y + dy][x + dx] = colour
        # a star cross on some of them
        if i % 6 == phase % 6:
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-2, 0), (2, 0)):
                xx, yy = x + dx, y + dy
                if 0 <= xx < W and 0 <= yy < H and out[yy][xx] in (0, 8, 10):
                    out[yy][xx] = 3


def flying(phase):
    out = outline(band(phase))
    streaks(out, phase)
    halo(out, phase, 3 + phase % 2)
    sparks(out, phase)
    return out


def breaking(phase, keep):
    """The crescent splits into shards that drift apart, then dithers away."""
    base = flying(phase)
    out = [[0] * W for _ in range(H)]
    spread = int((1 - keep) * 18)
    for y in range(H):
        for x in range(W):
            v = base[y][x]
            if not v:
                continue
            shard = (x // 14 + y // 14) % 4
            dx = (shard - 1.5) * spread / 1.5
            dy = ((shard % 2) - .5) * spread
            nx, ny = int(x + dx), int(y + dy)
            if 0 <= nx < W and 0 <= ny < H and ((nx * 7 + ny * 13) % 16) / 16 < keep:
                out[ny][nx] = v
    return out


def main(path):
    cells = [flying(p) for p in range(4)] + [breaking(p, k) for p, k in zip(range(4), (0.8, 0.55, 0.32, 0.12))]
    SW, SH = 4 * (W + 1), 2 * (H + 1)
    sheet = [[0] * SW for _ in range(SH)]
    for i, cell in enumerate(cells):
        ox, oy = (i % 4) * (W + 1), (i // 4) * (H + 1)
        for y in range(H):
            sheet[oy + y][ox:ox + W] = cell[y]
    write_bmp(path, SW, SH, PAL, sheet)
    print(f'{path}: {SW}x{SH}, cells {W}x{H}, row: 4  col: 2, centre {CENTER}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
