#!/usr/bin/env python3
"""Art for Godschalk's objects (see make_godschalk.py), drawn procedurally, clean (no dither).

    python3 tools/make_godschalk_fx.py mods/darthnox/assets

g_bullet.bmp  48x16  x6: 0-1 muzzle flash + tracer, 2-3 tracer, 4-5 spark (hit)
g_dollar.bmp  81x82  x12: Jan's healing angel (jan_chaseh.bmp) remade as dollar signs:
              0 gold coin glint, 1-3 a winged gold "$" flapping, 4-7 gold sparkles, 8-11 green sparkles
g_coin.bmp    24x24  x8: 0-3 a spinning gold coin, 4-7 a gold spark burst
"""
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_kries_fx import sheet, down, harden

GOLD, GOLD_D, GOLD_L, WHITE = (238, 186, 40), (150, 100, 10), (255, 236, 130), (255, 252, 235)
GREEN, GREEN_L = (40, 170, 70), (150, 240, 160)
BRASS, ORANGE = (220, 170, 60), (255, 150, 30)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'


def bullet_cells():
    cw, ch, s = 48, 16, 4
    out = []
    for k in range(6):
        big = Image.new('RGBA', (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(big)
        y = 8
        if k < 4:
            L = 34 if k < 2 else 28                       # tracer streak behind the round
            d.line([((40 - L) * s, y * s), (40 * s, y * s)], fill=GOLD_L + (255,), width=s)
            d.line([((40 - L // 2) * s, y * s), (40 * s, y * s)], fill=WHITE + (255,), width=s)
            d.ellipse([37 * s, (y - 2) * s, 45 * s, (y + 2) * s], fill=BRASS + (255,), outline=GOLD_D + (255,), width=s)
            if k < 2:                                     # muzzle flash at the back end
                r = 6 - k * 2
                d.polygon([((6 - r) * s, y * s), (6 * s, (y - r) * s), ((6 + r) * s, y * s), (6 * s, (y + r) * s)],
                          fill=ORANGE + (255,))
                d.ellipse([(6 - r // 2) * s, (y - r // 2) * s, (6 + r // 2) * s, (y + r // 2) * s], fill=WHITE + (255,))
        else:                                             # spark
            r = 7 if k == 4 else 4
            for j in range(8):
                a = j / 8 * 2 * math.pi
                d.line([(40 * s, y * s), ((40 + math.cos(a) * r) * s, (y + math.sin(a) * r * 0.8) * s)],
                       fill=(GOLD_L if j % 2 else WHITE) + (255,), width=s)
        out.append(down(big, cw, ch))
    return out


def dollar(size, wing):
    """A gold dollar sign with a dark outline, optional little wings (wing = 0..2 flap)."""
    cw = ch = 81
    s = 4
    big = Image.new('RGBA', (cw * s, ch * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    cx, cy = 40, 44
    if wing is not None:                                  # wings: white with a gold edge
        lift = (-10, 0, 8)[wing]
        for side in (-1, 1):
            pts = [(cx + side * 8, cy - 4), (cx + side * 30, cy - 16 + lift), (cx + side * 34, cy - 6 + lift),
                   (cx + side * 24, cy + 2 + lift // 2), (cx + side * 10, cy + 4)]
            d.polygon([(x * s, y * s) for x, y in pts], fill=WHITE + (255,), outline=GOLD + (255,))
            for j in (1, 2):
                d.line([((cx + side * (10 + 7 * j)) * s, (cy - 2 + lift * j // 3) * s),
                        ((cx + side * (14 + 7 * j)) * s, (cy - 10 + lift * j // 2) * s)], fill=GOLD_L + (255,), width=s)
    font = ImageFont.truetype(FONT, size * s)
    for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2), (-2, -2), (2, 2), (-2, 2), (2, -2)):
        d.text(((cx + dx) * s, (cy + dy) * s), '$', font=font, fill=GOLD_D + (255,), anchor='mm')
    d.text((cx * s, cy * s), '$', font=font, fill=GOLD + (255,), anchor='mm')
    d.text(((cx - 1) * s, (cy - 1) * s), '$', font=font, fill=GOLD_L + (255,), anchor='mm')
    d.text((cx * s, cy * s), '$', font=ImageFont.truetype(FONT, int(size * 0.9) * s), fill=GOLD + (255,), anchor='mm')
    return harden(big.resize((cw, ch), Image.LANCZOS))


def sparkles(colour, light, k):
    cw = ch = 81
    img = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    spots = ((22, 30), (62, 34), (34, 58), (50, 48), (40, 20))
    for j, (x, y) in enumerate(spots):
        r = max(1, (4 if j % 2 else 6) - k)
        if j == 4:                                        # a little $ among the stars
            d.text((x, y), '$', font=ImageFont.truetype(FONT, 12 - k), fill=light, anchor='mm')
            continue
        d.line([(x - r, y), (x + r, y)], fill=colour)
        d.line([(x, y - r), (x, y + r)], fill=colour)
        d.point((x, y), fill=light)
    return img


def dollar_cells():
    out = [dollar(16, None)]                              # 0: a small glint where it appears
    out += [dollar(34, w) for w in (0, 1, 2)]             # 1-3: flying
    out += [sparkles(GOLD, GOLD_L, k) for k in range(4)]  # 4-7
    out += [sparkles(GREEN, GREEN_L, k) for k in range(4)]  # 8-11
    return out


def coin_cells():
    cw = ch = 24
    s = 4
    out = []
    for k in range(4):                                    # spinning: the coin narrows and turns
        w = (10, 7, 3, 7)[k]
        big = Image.new('RGBA', (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(big)
        d.ellipse([(12 - w) * s, 2 * s, (12 + w) * s, 22 * s], fill=GOLD + (255,), outline=GOLD_D + (255,), width=2 * s)
        if w > 5:
            d.ellipse([(12 - w + 3) * s, 5 * s, (12 + w - 3) * s, 19 * s], outline=GOLD_L + (255,), width=s)
            d.text((12 * s, 12 * s), '$', font=ImageFont.truetype(FONT, 11 * s), fill=GOLD_D + (255,), anchor='mm')
        else:
            d.line([(12 * s, 3 * s), (12 * s, 21 * s)], fill=GOLD_L + (255,), width=s)
        out.append(down(big, cw, ch))
    for k in range(4):                                    # the burst when it turns to stone
        img = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        r = 4 + k * 2
        for j in range(8):
            a = j / 8 * 2 * math.pi + k * 0.3
            d.line([(12 + math.cos(a) * (r - 3), 12 + math.sin(a) * (r - 3)), (12 + math.cos(a) * r, 12 + math.sin(a) * r)],
                   fill=GOLD_L if j % 2 else WHITE)
        out.append(img)
    return out


def main(assets):
    made = {
        'g_bullet': sheet(os.path.join(assets, 'g_bullet.bmp'), bullet_cells(), 48, 16, 2),
        'g_dollar': sheet(os.path.join(assets, 'g_dollar.bmp'), dollar_cells(), 81, 82, 4),
        'g_coin': sheet(os.path.join(assets, 'g_coin.bmp'), coin_cells(), 24, 24, 4),
    }
    for name, img in made.items():
        bg = Image.new('RGBA', img.size, (70, 70, 90, 255))
        bg.alpha_composite(img)
        bg.convert('RGB').save(f'/tmp/{name}.png')
    print('wrote', ', '.join(f'{n}.bmp' for n in made))


if __name__ == '__main__':
    main(sys.argv[1])
