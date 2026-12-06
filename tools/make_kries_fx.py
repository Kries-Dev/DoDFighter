#!/usr/bin/env python3
"""Art for Kries's objects (see make_kries.py), drawn procedurally.

    python3 tools/make_kries_fx.py mods/darthnox/assets

Reads art/kries/cells.png (written by make_kries_sheet.py) for the shadow and the afterimages.
Palette: blue-black darkness, ice-blue light, white cores. LF2 has no translucency, so
"see-through" is a hashed dither of the pixels.
"""
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from autosprite_to_lf2 import write_bmp
import make_kries as K

W, H = 120, 96
VOID, NAVY, BLUE, ICE, WHITE = (14, 16, 34), (34, 44, 96), (60, 120, 235), (150, 210, 255), (245, 250, 255)
VIOLET = (70, 40, 120)


def h(x, y, seed):
    return ((x * 73856093) ^ (y * 19349663) ^ (seed * 83492791)) % 1000 / 1000


def cells_png():
    im = Image.open('art/kries/cells.png').convert('RGBA')
    return lambda n: im.crop((n % 4 * W, n // 4 * H, n % 4 * W + W, n // 4 * H + H))


def solid(img):
    return img.getchannel('A').point(lambda v: 255 if v >= 128 else 0)


def rim(mask, x, y):
    a = mask.load()
    return a[x, y] < 128 and any(0 <= x + dx < mask.width and 0 <= y + dy < mask.height and a[x + dx, y + dy] >= 128
                                 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))


SHADE = ((6, 6, 8), (16, 16, 20), (30, 30, 36))      # the shadow: black, three flat tones


def silhouette(img, phase=0):
    """The shadow: his shape in flat black (three tones keep the pose readable), a pool of
    black at his feet. Clean: no dither, no outline."""
    m = solid(img)
    src, ma = img.load(), m.load()
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    px = out.load()
    for y in range(H):
        for x in range(W):
            if ma[x, y] >= 128:
                r, g, b, _ = src[x, y]
                l = (r * 30 + g * 59 + b * 11) // 100
                px[x, y] = SHADE[0 if l < 70 else 1 if l < 150 else 2] + (255,)
    d = ImageDraw.Draw(out)
    w = 22 + (phase % 3)                                 # the pool breathes a little
    d.ellipse([CXF - w, 88, CXF + w, 94], fill=SHADE[0] + (255,))
    return out


CXF = 60


GHOST_RAMP = ((8, 10, 20), (20, 26, 50), (36, 52, 96), (64, 96, 156))


def ghost(img, keep, seed):
    """An afterimage: his own picture in a dark steel-blue ramp (face, hair and coat still read),
    darker and a pixel thinner as it fades (keep 1..0). No flat blob, no dots."""
    m = solid(img)
    for _ in range(round((1 - keep) * 2)):
        m = m.filter(ImageFilter.MinFilter(3))
    src, ma = img.load(), m.load()
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    px = out.load()
    f = 0.55 + 0.45 * keep
    for y in range(H):
        for x in range(W):
            if ma[x, y] >= 128:
                r, g, b, _ = src[x, y]
                l = (r * 30 + g * 59 + b * 11) // 100
                c = GHOST_RAMP[min(3, l // 56)]
                px[x, y] = (int(c[0] * f), int(c[1] * f), int(c[2] * f), 255)
    return out


def fade(img, keep, seed=0):
    """Clean fade: the shape thins (eroded) and dims instead of dissolving into dots."""
    a = img.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    for _ in range(round((1 - keep) * 4)):
        a = a.filter(ImageFilter.MinFilter(3))
    f = 0.45 + 0.55 * keep
    rgb = img.convert('RGB').point(lambda v: int(v * f))
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    out.paste(rgb, mask=a)
    return out


def harden(img):
    """Supersampled drawing -> hard alpha at its own size."""
    a = img.getchannel('A').point(lambda v: 255 if v >= 110 else 0)
    img = img.copy()
    img.putalpha(a)
    return img


def down(big, w, h):
    return harden(big.resize((w, h), Image.LANCZOS))


def glow_arc(w, hgt, box, start, end, width, s=4, dark=True):
    """A crescent stroke: a dark outer band, blue glow, an ice body and a white core."""
    big = Image.new('RGBA', (w * s, hgt * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    bx = [v * s for v in box]
    layers = ([(VOID, 1.0), (NAVY, 0.8)] if dark else []) + [(BLUE, 0.62), (ICE, 0.42), (WHITE, 0.2)]
    for colour, f in layers:
        wd = max(1, int(width * s * f))
        d.arc(bx, start, end, fill=colour + (255,), width=wd)
    return big


def crescent(cw, ch, cx, cy, a, b, t, reveal=(-180, 180), sparkle=0):
    """A filled crescent slash, convex to the right: the outer ellipse (a, b) minus the same
    ellipse pulled back by t px. Bright white at the outer (leading) edge, ice, blue, then a
    dark navy/void trailing edge. Only angles in reveal (degrees, 0 = front) are drawn."""
    img = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    px = img.load()
    for y in range(ch):
        for x in range(cw):
            u = ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2
            v = ((x - cx + t) / a) ** 2 + ((y - cy) / b) ** 2
            if u > 1 or v <= 1:
                continue
            ang = math.degrees(math.atan2((y - cy) / b, (x - cx) / a))
            if not reveal[0] <= ang <= reveal[1]:
                continue
            d = (1 - math.sqrt(u)) * min(a, b) * 1.6          # px in from the outer edge
            if d < 1.6:
                c = WHITE
            elif d < 3.5:
                c = ICE
            elif d < 6.5:
                c = BLUE
            else:
                c = NAVY
            px[x, y] = c + (255,)
    for j in range(sparkle):
        ang = math.radians(reveal[0] + (reveal[1] - reveal[0]) * h(j, sparkle, 3))
        x, y = cx + a * math.cos(ang) * (1.02 + 0.08 * h(j, 1, 4)), cy + b * math.sin(ang)
        if 0 <= x < cw - 2 and 0 <= y < ch - 2:
            px[int(x), int(y)] = WHITE + (255,)
            px[int(x) + 1, int(y)] = ICE + (255,)
    return img


def sheet(path, cells, cw, ch, cols):
    rows = -(-len(cells) // cols)
    full = Image.new('RGBA', (cols * cw, rows * ch), (0, 0, 0, 0))
    for i, c in enumerate(cells):
        full.paste(c, (i % cols * cw, i // cols * ch))
    rgb = Image.new('RGB', full.size, (0, 0, 0))
    rgb.paste(full.convert('RGB'), mask=full.getchannel('A'))
    q = rgb.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = q.getpalette()[:255 * 3]
    pal += [0] * (255 * 3 - len(pal))
    colours = [tuple(pal[i * 3:i * 3 + 3]) for i in range(255)]
    colours = [c if c != (0, 0, 0) else (8, 8, 8) for c in colours]
    alpha, qp = full.getchannel('A').load(), q.load()
    SW, SH = cols * (cw + 1), rows * (ch + 1)
    out = [[0] * SW for _ in range(SH)]
    for i in range(len(cells)):
        ox, oy = i % cols, i // cols
        for y in range(ch):
            for x in range(cw):
                X, Y = ox * cw + x, oy * ch + y
                if alpha[X, Y] >= 128:
                    out[oy * (ch + 1) + y][ox * (cw + 1) + x] = qp[X, Y] + 1
    write_bmp(path, SW, SH, [(0, 0, 0)] + colours, out)
    return full


# ------------------------------------------------------------------------------------------
def shadow_cells(cell):
    idle = [silhouette(cell(p), k) for k, p in enumerate(K.IDLE)]
    acts = [silhouette(cell(K.STAB[2]), 7), silhouette(cell(K.SHEATHE[3]), 8), silhouette(cell(K.SUMMON[1]), 9)]
    gone = [fade(silhouette(cell(K.IDLE[0]), 10 + k), keep, k) for k, keep in enumerate((0.6, 0.3, 0.1))]
    return idle + acts + gone


def ghost_cells(cell):
    out = []
    for i, p in enumerate(K.GHOST_SRC):
        out += [ghost(cell(p), keep, i * 3 + k) for k, keep in enumerate((0.8, 0.5, 0.22))]
    return out


def gust_cells():
    cw, ch, cx, cy = 160, 100, 120, 70
    out = []
    for k in range(5):                                   # wind gust: streaks fanning back from him
        s = 4
        big = Image.new('RGBA', (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(big)
        grow = (k + 1) / 5
        for j in range(9):
            y = cy - 50 + j * 8 + int(4 * math.sin(j * 1.7 + k))
            x1 = cx - 10 - int(h(j, k, 1) * 12)
            x0 = x1 - int((40 + 70 * h(j, 2, 3)) * grow)
            col = WHITE if j % 3 == 0 else ICE if j % 3 == 1 else BLUE
            d.line([(x0 * s, y * s), (x1 * s, (y - 2) * s)], fill=col + (255,), width=s * (2 if j % 3 == 0 else 1))
        r = 14 + 22 * grow                                # a swirl of air
        d.arc([(cx - 30 - r) * s, (cy - 24 - r) * s, (cx - 30 + r) * s, (cy - 24 + r) * s], 120, 300,
              fill=ICE + (255,), width=2 * s)
        img = down(big, cw, ch)
        out.append(fade(img, 1.0 - k * 0.17, k) if k >= 3 else img)
    for k in range(5):                                   # dark flash: a slit of light, a ring of void
        s = 4
        big = Image.new('RGBA', (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(big)
        fx, fy = 80, 85
        r = 10 + k * 12
        d.ellipse([(fx - r * 1.3) * s, (fy - 40 - r) * s, (fx + r * 1.3) * s, (fy - 40 + r) * s],
                  outline=VOID + (255,), width=(8 - k) * s)
        d.ellipse([(fx - r * 1.3 + 4) * s, (fy - 40 - r + 4) * s, (fx + r * 1.3 - 4) * s, (fy - 40 + r - 4) * s],
                  outline=VIOLET + (255,), width=2 * s)
        if k < 3:
            hw = (6 - 2 * k)
            d.polygon([(fx * s, (fy - 92) * s), ((fx + hw) * s, (fy - 40) * s), (fx * s, fy * s),
                       ((fx - hw) * s, (fy - 40) * s)], fill=ICE + (255,))
            d.line([(fx * s, (fy - 88) * s), (fx * s, (fy - 4) * s)], fill=WHITE + (255,), width=2 * s)
        for j in range(12):
            a = j / 12 * 2 * math.pi + k
            rr = r * (1.2 + 0.5 * h(j, k, 4))
            x, y = fx + math.cos(a) * rr * 1.3, fy - 40 + math.sin(a) * rr
            d.rectangle([x * s, y * s, (x + 2) * s, (y + 2) * s], fill=(ICE if j % 2 else WHITE) + (255,))
        img = down(big, cw, ch)
        out.append(fade(img, 1.0 - max(0, k - 2) * 0.3, k + 20))
    return out


def wave_cells():
    cw, ch = 200, 120                                    # half the first version (the user, 2026-12-06)
    out = []
    for k in range(4):                                   # 0-3 the slash opening out
        g = 0.55 + 0.15 * k
        out.append(crescent(cw, ch, 60, 60, (110 * g + 20) / 2, 27 * g, (20 + 14 * g) / 2, sparkle=2 * k))
    full = out[3]
    for k in range(4):                                   # 4-7 hanging: flicker and sparks
        img = crescent(cw, ch, 60 + (k % 2), 60, 65, 27, 17, sparkle=8)
        out.append(fade(img, 0.9 if k % 2 else 1.0, k))
    for k, keep in enumerate((0.6, 0.35, 0.15)):         # 8-10 fading
        out.append(fade(full, keep, 30 + k))
    out.append(Image.new('RGBA', (cw, ch), (0, 0, 0, 0)))
    return out


def burst_cells():
    """Void Surge: a flattened ring on the ground (it is seen from above at an angle) bursting
    out from the blade: void inside, blue and white at the edge, shards of light rising."""
    cw, ch, cx, cy = 320, 220, 160, 170
    out = []
    for lv, R in enumerate((55, 95, 150)):
        for k in range(6):
            img = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
            px = img.load()
            grow = (0.35, 0.75, 1.0, 1.05, 1.08, 1.1)[k]
            r = R * grow
            ry = r * 0.36
            keep = (1, 1, 1, 0.8, 0.45, 0.2)[k]
            for y in range(int(cy - ry - 2), int(cy + ry + 3)):
                for x in range(int(cx - r - 2), int(cx + r + 3)):
                    if not (0 <= x < cw and 0 <= y < ch):
                        continue
                    d = math.hypot((x - cx) / r, (y - cy) / ry)
                    if d > 1:
                        continue
                    if d > 0.95:
                        c = WHITE
                    elif d > 0.9:
                        c = ICE
                    elif d > 0.8:
                        c = BLUE
                    elif d > 0.62:
                        c = VIOLET
                    elif d > 0.5:
                        c = VOID
                    else:
                        continue
                    px[x, y] = c + (255,)
            d = ImageDraw.Draw(img)
            n = 8 + 6 * lv
            for j in range(n):                       # pillars of light rising off the ring
                a = 2 * math.pi * j / n + lv
                x = cx + math.cos(a) * r * 0.95
                y = cy + math.sin(a) * ry * 0.95
                tall = (18 + 22 * lv) * (0.6 + 0.6 * h(j, lv, 3)) * (1.0 if k < 3 else 0.6)
                if h(j, k, 4) < keep:
                    d.line([(x, y), (x, y - tall)], fill=ICE, width=2 if lv else 1)
                    d.line([(x, y - tall * 0.3), (x, y - tall)], fill=WHITE, width=1)
            if k < 2:                                # the flash at the blade
                d.polygon([(cx, cy - 30 - 30 * lv), (cx + 5 + 2 * lv, cy - 8), (cx, cy + 4), (cx - 5 - 2 * lv, cy - 8)],
                          fill=WHITE)
            out.append(fade(img, keep) if keep < 1 else img)
    return out


def sphere_cells():
    cw = ch = 160
    cx, cy, R = 80, 90, 62
    out = []

    def orb(r, seed):
        img = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        px = img.load()
        for y in range(ch):
            for x in range(cw):
                dd = math.hypot(x - cx, (y - cy) * 1.1) / max(r, 1)
                if dd < 1:
                    c = (ICE if dd > 0.97 else BLUE if dd > 0.92 else NAVY if dd > 0.8 else VIOLET if dd > 0.55
                         else VOID)
                    px[x, y] = c + (255,)
        return img

    out += [orb(R * 0.35, 1), orb(R * 0.75, 2)]
    for k in range(4):                                   # cuts: bright lines slicing through it
        img = orb(R, 3 + k)
        s = 4
        big = Image.new('RGBA', (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(big)
        for j in range(4):
            a = math.pi * h(j, k, 11)
            L = R * (0.9 + 0.3 * h(j, k, 12))
            ox, oy = cx + (h(j, k, 13) - 0.5) * 30, cy + (h(j, k, 14) - 0.5) * 30
            p0 = ((ox - math.cos(a) * L) * s, (oy - math.sin(a) * L) * s)
            p1 = ((ox + math.cos(a) * L) * s, (oy + math.sin(a) * L) * s)
            d.line([p0, p1], fill=BLUE + (255,), width=6 * s)
            d.line([p0, p1], fill=ICE + (255,), width=3 * s)
            d.line([p0, p1], fill=WHITE + (255,), width=1 * s)
        img.alpha_composite(down(big, cw, ch))
        out.append(img)
    s = 4                                                # final: a white cross splitting the sphere
    big = Image.new('RGBA', (cw * s, ch * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    for a in (0.6, 2.5):
        p0 = ((cx - math.cos(a) * 78) * s, (cy - math.sin(a) * 78) * s)
        p1 = ((cx + math.cos(a) * 78) * s, (cy + math.sin(a) * 78) * s)
        for col, wd in ((NAVY, 14), (BLUE, 10), (ICE, 6), (WHITE, 3)):
            d.line([p0, p1], fill=col + (255,), width=wd * s)
    final = orb(R + 6, 9)
    final.alpha_composite(down(big, cw, ch))
    out.append(final)
    for k in range(4):                                   # shatter: shards flying outward
        img = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        for j in range(26):
            a = 2 * math.pi * h(j, 1, 21)
            rr = R * (0.6 + 0.25 * k + 0.3 * h(j, 2, 22))
            x, y = cx + math.cos(a) * rr, cy + math.sin(a) * rr * 0.9
            if h(j, k, 23) < 1.0 - k * 0.22:
                L = 6 - k
                d.polygon([(x, y), (x + math.cos(a) * L, y + math.sin(a) * L), (x + 2, y + 1)],
                          fill=(ICE if j % 3 else WHITE) if j % 2 else VIOLET)
        out.append(img)
    out.append(Image.new('RGBA', (cw, ch), (0, 0, 0, 0)))
    return out


def blade_cells():
    cw, ch, s = 96, 32, 4

    def blade(glow, trail=0):
        big = Image.new('RGBA', (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(big)
        y = 16
        if trail:
            for j in range(5):
                d.line([((4 - j * 0) * s, (y - 6 + j * 3) * s), ((10 + trail * 6) * s, (y - 6 + j * 3) * s)],
                       fill=(BLUE if j % 2 else ICE) + (255,), width=s)
        if glow:
            d.polygon([(18 * s, (y - 6) * s), (88 * s, (y - 2) * s), (94 * s, y * s), (88 * s, (y + 3) * s),
                       (18 * s, (y + 5) * s)], fill=BLUE + (255,))
        d.polygon([(20 * s, (y - 3) * s), (86 * s, (y - 1) * s), (92 * s, y * s), (86 * s, (y + 1) * s),
                   (20 * s, (y + 2) * s)], fill=ICE + (255,))
        d.line([(22 * s, (y - 1) * s), (88 * s, y * s)], fill=WHITE + (255,), width=s)
        d.rectangle([16 * s, (y - 7) * s, 19 * s, (y + 7) * s], fill=NAVY + (255,))          # guard
        d.rectangle([4 * s, (y - 2) * s, 16 * s, (y + 2) * s], fill=VOID + (255,))           # hilt
        d.rectangle([4 * s, (y - 2) * s, 16 * s, (y + 2) * s], outline=BLUE + (255,), width=s)
        return down(big, cw, ch)

    full = blade(True)
    out = [fade(full, 0.3, 1), fade(full, 0.65, 2), blade(False), full, blade(True, 1), blade(True, 2)]
    for k in range(3):
        img = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        for j in range(12):
            x = 20 + j * 6 + int((h(j, k, 1) - 0.5) * 6 * (k + 1))
            y = 16 + int((h(j, k, 2) - 0.5) * 8 * (k + 1))
            if h(j, k, 3) < 1 - k * 0.3:
                d.polygon([(x, y), (x + 4, y - 1), (x + 2, y + 2)], fill=ICE if j % 2 else WHITE)
        out.append(img)
    return out


def rift_cells():
    """Shadow Rush's rift along his path (300x60): a hairline, then a tear of void edged in
    light opening along it, then splinters."""
    cw, ch, cy = 300, 60, 30
    out = []

    def tear(th, glow=True):
        s4 = 4
        big = Image.new('RGBA', (cw * s4, ch * s4), (0, 0, 0, 0))
        d = ImageDraw.Draw(big)
        top, bot = [], []
        for i in range(31):
            x = 10 + i * (cw - 20) / 30
            w = th * math.sin(math.pi * i / 30) ** 0.7
            top.append((x * s4, (cy - w) * s4))
            bot.append((x * s4, (cy + w) * s4))
        if glow:
            d.polygon([(p[0], p[1] - 3 * s4) for p in top] + [(p[0], p[1] + 3 * s4) for p in reversed(bot)],
                      fill=BLUE + (255,))
            d.polygon([(p[0], p[1] - 1.5 * s4) for p in top] + [(p[0], p[1] + 1.5 * s4) for p in reversed(bot)],
                      fill=ICE + (255,))
        if th > 1:
            d.polygon(top + list(reversed(bot)), fill=VOID + (255,))
        d.line([(10 * s4, cy * s4), ((cw - 10) * s4, cy * s4)], fill=WHITE + (255,), width=s4)
        return down(big, cw, ch)

    out += [tear(0, False), tear(1), tear(6), tear(12), tear(16), tear(14)]
    for k in range(2):                                   # splinters
        img = fade(tear(10 - 4 * k), 0.6 - 0.3 * k)
        d = ImageDraw.Draw(img)
        for j in range(18):
            x = 15 + j * 15 + k * 4
            y = cy + (-1) ** j * (8 + 6 * k + j % 4)
            d.polygon([(x, y), (x + 4, y - 2), (x + 2, y + 2)], fill=ICE if j % 2 else WHITE)
        out.append(img)
    return out


def slash_cells():
    """Phantom Flurry (160x120 cells): three clean cuts (level, rising, falling) as flash /
    full arc / thinning arc, then the cross cut: two long blades of light crossing."""
    cw, ch = 160, 120
    out = []
    for angle in (0, 32, -32):
        for k in range(3):
            g = (0.7, 1.0, 1.0)[k]
            img = crescent(cw, ch, 50, 60, 64 * g, 40 * g, 14 + 6 * g, reveal=(-75, 75), sparkle=0 if k else 4)
            if k == 2:
                img = fade(img, 0.5)
            out.append(harden(img.rotate(angle, resample=Image.BICUBIC, center=(80, 60))))
    for k in range(5):
        s4 = 4
        big = Image.new('RGBA', (cw * s4, ch * s4), (0, 0, 0, 0))
        d = ImageDraw.Draw(big)
        L = (30, 70, 72, 70, 66)[k]
        for a in (0.62, 2.52):
            p0 = ((80 - math.cos(a) * L) * s4, (60 - math.sin(a) * L) * s4)
            p1 = ((80 + math.cos(a) * L) * s4, (60 + math.sin(a) * L) * s4)
            for col, wd in ((NAVY, 12), (BLUE, 8), (ICE, 5), (WHITE, 2)):
                d.line([p0, p1], fill=col + (255,), width=max(1, int(wd * (1.0 if k < 3 else 0.6))) * s4)
        img = down(big, cw, ch)
        if k == 2:
            dd = ImageDraw.Draw(img)
            for j in range(16):
                an = 2 * math.pi * j / 16
                r1, r2 = 30, 40 + (j % 3) * 6
                dd.line([(80 + math.cos(an) * r1, 60 + math.sin(an) * r1), (80 + math.cos(an) * r2, 60 + math.sin(an) * r2)],
                        fill=ICE if j % 2 else WHITE)
        if k >= 3:
            img = fade(img, 0.55 - (k - 3) * 0.3)
        out.append(img)
    return out


def main(assets):
    cell = cells_png()
    made = {}
    made['k_shadow'] = sheet(os.path.join(assets, 'k_shadow.bmp'), shadow_cells(cell), 120, 96, 4)
    made['k_ghost'] = sheet(os.path.join(assets, 'k_ghost.bmp'), ghost_cells(cell), 120, 96, 9)
    made['k_gust'] = sheet(os.path.join(assets, 'k_gust.bmp'), gust_cells(), 160, 100, 5)
    made['k_slash'] = sheet(os.path.join(assets, 'k_slash.bmp'), slash_cells(), 160, 120, 4)
    made['k_rift'] = sheet(os.path.join(assets, 'k_rift.bmp'), rift_cells(), 300, 60, 4)
    made['k_wave'] = sheet(os.path.join(assets, 'k_wave.bmp'), wave_cells(), 200, 120, 4)
    made['k_burst'] = sheet(os.path.join(assets, 'k_burst.bmp'), burst_cells(), 320, 220, 3)
    made['k_sphere'] = sheet(os.path.join(assets, 'k_sphere.bmp'), sphere_cells(), 160, 160, 4)
    made['k_blade'] = sheet(os.path.join(assets, 'k_blade.bmp'), blade_cells(), 96, 32, 3)
    for name, img in made.items():
        bg = Image.new('RGBA', img.size, (70, 70, 90, 255))
        bg.alpha_composite(img)
        bg.convert('RGB').save(f'/tmp/{name}.png')
    print('wrote', ', '.join(f'{n}.bmp' for n in made))


if __name__ == '__main__':
    main(sys.argv[1])
