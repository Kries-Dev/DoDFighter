#!/usr/bin/env python3
"""Draw J4Jc3's effect sheets (8-bit LF2 BMPs, palette index 0 = transparent).

    python tools/make_j4jc3_fx.py mods/darthnox/assets LF2_DIR

LF2_DIR is an unpacked LF2 v2.0a (sprite/sys/firen_flame.bmp is read from it).

  j4_hammer.bmp  the pimp hammer, 10x4 cells of 64x64 laid out like LF2's stick (scaled 4/3)
                 (weapon0.bmp): pictures 0-15 and 20-35 are the hammer turned in
                 22.5-degree steps clockwise from upright, so the stick's frame
                 data (grips, hit boxes per angle) fits it scaled by 4/3; picture 36 the
                 upright 'cane' he carries while standing and walking
  j4_bolt.bmp    the DvA lightning bolt, 4x3 cells of 180x380: 0-3 a crackle on the
                 ground (the warning), 4-7 the bolt striking with a ground burst,
                 8-10 fading. Centre: bottom middle (90, 372)
  j4_fire.bmp    Firen's breath flames (firen_flame.bmp pictures 0-17) at FIRE_SCALE
Needs Pillow.
"""
import math, os, random, sys
from PIL import Image, ImageDraw

FIRE_SCALE = 1.35

# ---------------------------------------------------------------- hammer --
HSIZE = 64                # hammer cells (the stick's are 48: a big pimp hammer)
HPAL = [(0, 0, 0), (34, 22, 44), (236, 190, 60), (170, 118, 30), (110, 72, 18), (205, 205, 220),
        (140, 140, 160), (84, 84, 104), (255, 90, 210), (160, 70, 235), (255, 255, 255), (60, 40, 70)]
OUT, GOLD, GOLD2, GOLD3, SILVER, SILVER2, SILVER3, GEM, VIOLET, WHITE, SHAFT = range(1, 12)


def hammer_upright(size=HSIZE):
    """The hammer standing up, grip at the bottom (like stick picture 0), drawn 4x then reduced.
    Designed on a 48 px grid and scaled to `size`."""
    s = 4 * size / 48
    S = lambda v: round(v * s)
    im = Image.new('P', (size * 4, size * 4), 0)
    im.putpalette(sum(HPAL, ()) + (0, 0, 0) * (256 - len(HPAL)))
    d = ImageDraw.Draw(im)
    cx = size * 2
    # shaft: twisted gold and dark bands, grip end at the bottom
    top, bottom = S(15), S(46)
    d.rectangle((cx - S(3), top, cx + S(3), bottom), fill=OUT)
    d.rectangle((cx - S(2), top, cx + S(2), bottom - S(1)), fill=GOLD2)
    step = S(4)
    for y in range(top, bottom - S(1), step):
        d.polygon([(cx - S(2), y), (cx + S(2), y + S(2)), (cx + S(2), y + S(3)), (cx - S(2), y + S(1))], fill=GOLD)
    d.rectangle((cx - S(3), bottom - S(3), cx + S(3), bottom), fill=GOLD3)      # pommel
    # head: an ornate dark-silver block with gold bands and a pink gem
    hx0, hx1, hy0, hy1 = cx - S(12), cx + S(12), S(3), S(16)
    d.rectangle((hx0 - S(1), hy0 - S(1), hx1 + S(1), hy1 + S(1)), fill=OUT)
    d.rectangle((hx0, hy0, hx1, hy1), fill=SILVER2)
    d.rectangle((hx0, hy0, hx1, hy0 + S(3)), fill=SILVER)
    d.rectangle((hx0, hy1 - S(2), hx1, hy1), fill=SILVER3)
    for x in (hx0 + S(2), hx1 - S(4)):
        d.rectangle((x, hy0, x + S(2), hy1), fill=GOLD)
    d.rectangle((hx0, hy0, hx0 + S(1), hy1), fill=SILVER3)
    d.rectangle((hx1 - S(1), hy0, hx1, hy1), fill=SILVER3)
    d.ellipse((cx - S(3), hy0 + S(3), cx + S(3), hy0 + S(9)), fill=OUT)
    d.ellipse((cx - S(2), hy0 + S(4), cx + S(2), hy0 + S(8)), fill=GEM)
    d.point((cx - S(1), hy0 + S(5)), fill=WHITE)
    for (x, y) in ((hx1 + S(2), hy0 + S(1)), (hx0 - S(3), hy0 + S(6))):
        d.line((x - S(2), y, x + S(2), y), fill=VIOLET, width=S(1))
        d.line((x, y - S(2), x, y + S(2)), fill=VIOLET, width=S(1))
    return im.resize((size, size), Image.NEAREST)


def hammer_sheet(path):
    cw = ch = HSIZE
    sheet = Image.new('P', (10 * (cw + 1), 4 * (ch + 1)), 0)
    sheet.putpalette(sum(HPAL, ()) + (0, 0, 0) * (256 - len(HPAL)))
    up = hammer_upright(cw)
    c = cw // 2
    for k in range(16):
        turned = up.rotate(-22.5 * k, resample=Image.NEAREST, center=(c, c))
        for base in (0, 20):
            i = base + k
            sheet.paste(turned, ((i % 10) * (cw + 1), (i // 10) * (ch + 1)))
    # 36: carried at his side in his back fist, tilted back 30 degrees so the shaft clears his
    # shoulder (make_j4jc3.py CARRY_TILT / CARRY_GRIP must match)
    cane = up.rotate(30, resample=Image.NEAREST, center=(c, c))
    sheet.paste(cane, ((36 % 10) * (cw + 1), (36 // 10) * (ch + 1)))
    sheet.save(path)


# ------------------------------------------------------------------ bolt --
BPAL = [(0, 0, 0), (60, 20, 110), (120, 50, 210), (175, 110, 255), (220, 190, 255), (255, 255, 255),
        (255, 240, 150), (90, 40, 150)]
B_DARK, B_VIOLET, B_LILAC, B_PALE, B_WHITE, B_GOLD, B_DEEP = range(1, 8)
BW, BH = 180, 380
BOLT_CENTER = (90, 372)


def bolt_path(seed, x0, top, bottom, spread=18):
    rnd = random.Random(seed)
    pts, x, y = [], x0, top
    while y < bottom:
        pts.append((x, y))
        y += rnd.randint(14, 30)
        x = max(18, min(BW - 18, x + rnd.randint(-spread, spread)))
    pts.append((BW // 2, bottom))
    return pts


def dither(d, pts, width, colour, phase):
    """A see-through glow: the line drawn into a mask, kept on a checkerboard."""
    mask = Image.new('1', (BW, BH), 0)
    ImageDraw.Draw(mask).line(pts, fill=1, width=width, joint='curve')
    return mask


def bolt_cell(kind, phase):
    im = Image.new('P', (BW, BH), 0)
    im.putpalette(sum(BPAL, ()) + (0, 0, 0) * (256 - len(BPAL)))
    d = ImageDraw.Draw(im)
    gx, gy = BOLT_CENTER
    if kind == 'warn':
        # a crackling ring of sparks on the ground that tightens
        r = 34 - phase * 5
        d.ellipse((gx - r, gy - r // 3, gx + r, gy + r // 3), outline=B_VIOLET, width=2)
        rnd = random.Random(phase)
        for _ in range(10 + phase * 4):
            a = rnd.random() * math.tau
            x, y = gx + math.cos(a) * r, gy + math.sin(a) * r / 3
            d.line((x, y, x + rnd.randint(-5, 5), y - rnd.randint(4, 14 + phase * 6)), fill=B_PALE if phase > 1 else B_LILAC)
        # a thin pilot spark from the sky in the last warning frame
        if phase == 3:
            d.line(bolt_path(99, gx, 0, gy, 10), fill=B_LILAC, width=1)
        return im
    fade = kind == 'fade'
    main = bolt_path(10 + phase, gx + (phase % 2) * 8 - 4, 0, gy - 4)
    branch = bolt_path(50 + phase, main[len(main) // 2][0], main[len(main) // 2][1], gy - 60, 22)
    glow = dither(d, main, 22 if not fade else 14, B_VIOLET, phase)
    px = im.load()
    gp = glow.load()
    for y in range(BH):
        for x in range(BW):
            if gp[x, y] and (x + y + phase) % 2 == 0:
                px[x, y] = B_DEEP if fade else B_VIOLET
    if not fade or phase < 2:
        d.line(main, fill=B_LILAC, width=9 if not fade else 5, joint='curve')
        d.line(main, fill=B_PALE, width=5 if not fade else 3, joint='curve')
        d.line(main, fill=B_WHITE, width=2, joint='curve')
        d.line(branch, fill=B_LILAC, width=3)
        d.line(branch, fill=B_WHITE, width=1)
    # the ground burst
    if not fade:
        rx = 70 + phase * 4
        d.ellipse((gx - rx, gy - 16, gx + rx, gy + 6), fill=B_VIOLET)
        d.ellipse((gx - rx + 12, gy - 12, gx + rx - 12, gy + 4), fill=B_PALE)
        d.ellipse((gx - 18, gy - 9, gx + 18, gy + 3), fill=B_WHITE)
        rnd = random.Random(200 + phase)
        for _ in range(16):
            a = rnd.uniform(math.pi, math.tau)
            l = rnd.randint(18, 50)
            d.line((gx, gy - 4, gx + math.cos(a) * l, gy - 4 + math.sin(a) * l * 0.8), fill=B_GOLD if rnd.random() < .3 else B_PALE)
    else:
        r = 30 - phase * 8
        if r > 0:
            d.ellipse((gx - r, gy - r // 3, gx + r, gy + 2), outline=B_VIOLET, width=2)
    return im


def bolt_sheet(path):
    cells = [bolt_cell('warn', p) for p in range(4)] + [bolt_cell('strike', p) for p in range(4)] + \
            [bolt_cell('fade', p) for p in range(3)]
    sheet = Image.new('P', (4 * (BW + 1), 3 * (BH + 1)), 0)
    sheet.putpalette(sum(BPAL, ()) + (0, 0, 0) * (256 - len(BPAL)))
    for i, c in enumerate(cells):
        sheet.paste(c, ((i % 4) * (BW + 1), (i // 4) * (BH + 1)))
    sheet.save(path)


# ------------------------------------------------------------------ fire --
def fire_sheet(path, lf2):
    src = Image.open(os.path.join(lf2, 'sprite', 'sys', 'firen_flame.bmp'))
    w, h = 59, 63
    W, H = round(w * FIRE_SCALE), round(h * FIRE_SCALE)
    sheet = Image.new('P', (6 * (W + 1), 3 * (H + 1)), 0)
    sheet.putpalette(src.getpalette())
    for i in range(18):
        c, r = i % 6, i // 6
        cell = src.crop((c * (w + 1), r * (h + 1), c * (w + 1) + w, r * (h + 1) + h))
        sheet.paste(cell.resize((W, H), Image.NEAREST), (c * (W + 1), r * (H + 1)))
    sheet.save(path)
    return W, H


def main(assets, lf2):
    hammer_sheet(os.path.join(assets, 'j4_hammer.bmp'))
    bolt_sheet(os.path.join(assets, 'j4_bolt.bmp'))
    W, H = fire_sheet(os.path.join(assets, 'j4_fire.bmp'), lf2)
    print(f'wrote j4_hammer.bmp ({HSIZE}x{HSIZE}), j4_bolt.bmp ({BW}x{BH}), j4_fire.bmp ({W}x{H})')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
