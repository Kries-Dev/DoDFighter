#!/usr/bin/env python3
"""Add effect versions of existing DarthNox pictures to free cells of darthnox.bmp.

    python tools/make_darthnox_fx_frames.py mods/darthnox/assets/darthnox.bmp

Reads source pictures (left untouched) and writes new pictures into cells the
sheet doesn't use yet, so it can be re-run safely:

  43  power stab (41) with aura + afterimages          -- DJA counter stab
  47  power stab (42) with aura + afterimages           -- DJA counter follow-through
  55  sword overhead (13) with the first half of a 180-degree arc
  63  sword up-forward (34) with the whole 180-degree arc, white-hot
  67  sword up-forward (34) with the arc fading (dithered)

The arc runs from low behind him, over his head, to high in front (the DvA
"moon slash"). Glows and afterimages are checkerboards (LF2 has no alpha).
Two palette slots the sheet didn't use become the glow colours.
Also writes moon.bmp next to the sheet: the arc alone (shimmer 0-3, fading 4-7), the DvA roof.
Needs Pillow.
"""
import math, sys
from PIL import Image

W, H = 120, 90
CX, CY = 71, 89
GLOW = (150, 205, 255)      # the converter's aura/trail colour
HOT = (235, 250, 255)
ARC_COLOURS = [(255, 255, 255), (220, 248, 255), (150, 220, 255), (90, 168, 245), (128, 90, 230)]
OUTLINE = (24, 34, 86)


def cell_box(i):
    c, r = i % 4, i // 4
    return c * (W + 1), r * (H + 1)


def get(im, i):
    x0, y0 = cell_box(i)
    return [[im.getpixel((x0 + x, y0 + y)) for x in range(W)] for y in range(H)]


def put(im, i, px):
    x0, y0 = cell_box(i)
    for y in range(H):
        for x in range(W):
            im.putpixel((x0 + x, y0 + y), px[y][x])


def palette_index(im, rgb, free):
    pal = im.getpalette()[:768]
    cols = [tuple(pal[k * 3:k * 3 + 3]) for k in range(256)]
    if rgb in cols[1:]:
        return cols.index(rgb, 1)
    if free:
        k = free.pop(0)
        pal[k * 3:k * 3 + 3] = list(rgb)
        im.putpalette(pal)
        return k
    # nearest existing colour (never index 0)
    return min(range(1, 256), key=lambda k: sum((a - b) ** 2 for a, b in zip(cols[k], rgb)))


def aura(px, glow, hot, radius=3, phase=0, skip=()):
    # around the body only: pixels in `skip` (existing afterimages) don't grow a glow
    solid = [(x, y) for y in range(H) for x in range(W) if px[y][x] and px[y][x] not in skip]
    out = [row[:] for row in px]
    near = {}
    for x, y in solid:
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                d = dx * dx + dy * dy
                if d <= radius * radius:
                    key = (x + dx, y + dy)
                    near[key] = min(near.get(key, 99), d)
    for (x, y), d in near.items():
        if 0 <= x < W and 0 <= y < H and out[y][x] == 0:
            if d <= 2:
                out[y][x] = hot if (x + y + phase) % 2 == 0 else glow
            elif (x + y + phase) % 2 == 0:
                out[y][x] = glow
    return out


def afterimages(px, glow, offsets=(14, 28)):
    # copies of the silhouette trailing behind; each further one is sparser
    out = [row[:] for row in px]
    for k, off in enumerate(offsets):
        for y in range(H):
            for x in range(W):
                sx = x + off
                if 0 <= sx < W and px[y][sx] and out[y][x] == 0 and (x + y) % 2 == 0 and (k == 0 or (x * 3 + y * 5) % (k + 2) == 0):
                    out[y][x] = glow
    return out


def arc(px, idx, start_deg, end_deg, fade=1.0, phase=0):
    """A thick slash arc on an ellipse around his shoulders; angles in degrees,
    180 = behind him, 270 = over his head, 360 = in front (screen y points down)."""
    out = [row[:] for row in px]
    ecx, ecy, rx, ry = CX - 6, CY - 46, 52, 38
    thick = 13
    for y in range(H):
        for x in range(W):
            dx, dy = (x + .5 - ecx) / rx, (y + .5 - ecy) / ry
            r = math.hypot(dx, dy)
            if r == 0:
                continue
            a = math.degrees(math.atan2(dy, dx)) % 360          # 180 left, 270 up, 0/360 right
            if a < 90:
                a += 360
            if not (start_deg <= a <= end_deg):
                continue
            along = (a - start_deg) / max(1, end_deg - start_deg)   # 0 at the tail, 1 at the sword
            w = thick * (0.35 + 0.65 * along) / rx                   # thin tail, thick head
            depth = (1.0 - r) / w                                    # 0 on the outer rim
            if 0 <= depth <= 1:
                if fade < 1 and ((x * 7 + y * 13) % 16) / 16 >= fade * (0.4 + 0.6 * along):
                    continue
                if px[y][x] and depth > 0.25:
                    continue                                         # the body stays in front of the inner arc
                shade = 0 if depth < .18 else 1 if depth < .38 else 2 if depth < .6 else 3 if depth < .82 else 4
                if along < 0.3 and shade < 2:
                    shade = 2                                        # the tail is cooler
                out[y][x] = idx['arc'][shade]
            elif -0.18 <= depth < 0 and out[y][x] == 0 and fade >= 1:
                out[y][x] = idx['outline']
            elif 1 < depth <= 1.6 and out[y][x] == 0 and (x + y + phase) % 2 == 0 \
                    and (fade >= 1 or ((x * 5 + y * 11) % 16) / 16 < fade):
                out[y][x] = idx['glow']
    return out


def main(path):
    im = Image.open(path)
    assert im.mode == 'P' and im.size == (484, 1911), 'unexpected sheet'
    used = set(im.getdata())
    free = [k for k in range(1, 256) if k not in used]
    idx = {'glow': palette_index(im, GLOW, free), 'hot': palette_index(im, HOT, free),
           'outline': palette_index(im, OUTLINE, free),
           'arc': [palette_index(im, c, []) for c in ARC_COLOURS]}
    stab, over, up = get(im, 42), get(im, 13), get(im, 34)
    counter = get(im, 41)
    put(im, 43, afterimages(aura(counter, idx['glow'], idx['hot']), idx['glow'], offsets=(12, 24, 36)))
    put(im, 47, afterimages(aura(stab, idx['glow'], idx['hot'], phase=1), idx['glow'], offsets=(12, 24, 36)))
    put(im, 55, arc(over, idx, 150, 280))
    put(im, 63, arc(up, idx, 150, 335))
    put(im, 67, arc(up, idx, 200, 335, fade=0.45))
    im.save(path)
    print('wrote pictures 43, 47, 55, 63, 67 into', path)
    # The moon "roof" (DvA): exactly the arc of picture 63 without the body, on a sheet with
    # the fighter's palette and cell size, so with the same centre it lies right on his slash.
    empty = [[0] * W for _ in range(H)]
    cells = [arc(empty, idx, 150, 335, phase=p % 2) for p in range(4)]
    cells += [arc(empty, idx, 150, 335, fade=f, phase=k % 2) for k, f in enumerate((0.75, 0.5, 0.3, 0.12))]
    moon = Image.new('P', (4 * (W + 1), 2 * (H + 1)), 0)
    moon.putpalette(im.getpalette())
    for i, cell in enumerate(cells):
        x0, y0 = (i % 4) * (W + 1), (i // 4) * (H + 1)
        for y in range(H):
            for x in range(W):
                moon.putpixel((x0 + x, y0 + y), cell[y][x])
    out = path.replace('darthnox.bmp', 'moon.bmp')
    moon.save(out)
    print('wrote', out, f'({W}x{H} cells, row: 4  col: 2, centre {CX},{CY})')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
