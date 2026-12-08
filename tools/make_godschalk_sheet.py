#!/usr/bin/env python3
"""Build Godschalk's 8-bit LF2 sheet (godschalk.bmp) from the AutoSprite pack.

    python3 tools/make_godschalk_sheet.py art/godschalk_pack.png mods/darthnox/assets

The pack: 20 rows x 16 frames of 96x96, every clip of AutoSprite character "Godschalk"
(cmxdwzefa00zghl6m2xosnrkx), downloaded straight from autosprite.io (reachable from the cloud
workspace again since 2026-12-08). Same recipe as make_kries_sheet.py.
"""
import os
import sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from autosprite_to_lf2 import write_bmp
from make_kries_sheet import F, W, H, pivot, place, recolour

HEIGHT = 76
CLIP = dict(idle=0, walk=1, run=2, shoot=3, shootup=4, laser=5, milk=6, coin=7, spin=8, jump=9, jshoot=10,
            hurt=11, knock=12, block=13, crouch=14, whip=15, grab=16,
            roll=17, drink=18, toss=19)
ROWS = [
    [('idle', 0), ('idle', 4), ('idle', 8), ('idle', 12)],                      # 0 IDLE
    [('walk', 3), ('walk', 6), ('walk', 9), ('walk', 12)],                      # 4 WALK
    [('run', 2), ('run', 3), ('run', 5), ('run', 7)],                           # 8 RUN
    [('shoot', 2), ('shoot', 4), ('shoot', 6), ('shoot', 10)],                  # 12 SHOOT
    [('shootup', 3), ('shootup', 6), ('shootup', 8), ('shootup', 10)],          # 16 SHOOTUP
    [('laser', 4), ('laser', 6), ('laser', 8)],                                 # 20 LASER
    [('milk', 3), ('milk', 5), ('milk', 8), ('milk', 11)],                      # 24 MILK
    [('coin', 2), ('coin', 4), ('coin', 8), ('coin', 9)],                       # 28 COIN
    [('spin', 4), ('spin', 5), ('spin', 7), ('spin', 9)],                       # 32 SPIN
    [('jump', 3), ('jump', 6, 'g'), ('jump', 9, 'g')],                          # 36 JUMP
    [('jshoot', 4), ('jshoot', 5), ('jshoot', 7)],                              # 40 JSHOOT
    [('hurt', 7), ('hurt', 9), ('hurt', 11)],                                   # 44 HURT
    [('knock', 7, 'g'), ('knock', 9, 'g'), ('knock', 11, 'g'), ('knock', 14, 'g')],   # 48 FALL
    [('block', 4), ('block', 7), ('block', 10)],                                # 52 BLOCK
    [('crouch', 5), ('crouch', 9), ('crouch', 12)],                             # 56 CROUCH
    [('whip', 9), ('whip', 10), ('whip', 11), ('whip', 13)],                    # 60 WHIP
    [('grab', 4), ('grab', 8), ('grab', 11), ('grab', 13)],                     # 64 GRAB
]

EXTRA = [
    [('roll', 5, 'g'), ('roll', 6, 'g'), ('roll', 7, 'g'), ('roll', 8, 'g')],          # 76 ROLL
    [('roll', 9, 'g'), ('roll', 10, 'g'), ('roll', 11, 'g'), ('roll', 12)],            # 80 ROLL (up again)
    [('drink', 2), ('drink', 5), ('drink', 7), ('drink', 9)],                          # 84 DRINK
    [('toss', 4), ('toss', 6), ('toss', 9), ('toss', 10)],                             # 88 TOSS
    [('toss', 11), ('toss', 12), ('toss', 14)],                                        # 92 TOSS (throw, finish)
]



def erase_bottle(im, box=(26, 26, 50, 64)):
    """Remove the painted milk bottle next to his head (white, blue and grey outline pixels); keep
    skin, hair and the black suit."""
    px = im.load()
    for y in range(box[1], box[3]):
        for x in range(box[0], box[2]):
            r, g, b, a = px[x, y]
            if a < 128:
                continue
            light = min(r, g, b) > 150
            blue = b > r + 25 and b > g
            grey = abs(r - g) < 14 and abs(g - b) < 14 and 45 < r < 200
            if light or blue or grey:
                px[x, y] = (0, 0, 0, 0)
    for y in range(box[1], box[3]):      # and the hand that held it (nothing to hold now)
        for x in range(0, 40):
            px[x, y] = (0, 0, 0, 0)


def erase_far_arm(im, x1=47, y0=53, y1=82):
    """The hanging arm left of his torso (the raised hand at his mouth is the same arm)."""
    px = im.load()
    for y in range(y0, y1):
        for x in range(0, x1):
            px[x, y] = (0, 0, 0, 0)
    for y in range(60, y1):              # stray knuckles in front of the jacket
        for x in range(x1, x1 + 6):
            r, g, b, a = px[x, y]
            if a >= 128 and r > 150 and r > b + 40:
                px[x, y] = (0, 0, 0, 0)


def main(pack_path, assets):
    pack = Image.open(pack_path).convert('RGBA')

    def cell(clip, k):
        r = CLIP[clip]
        return pack.crop((k * F, r * F, k * F + F, r * F + F))
    idle = cell('idle', 0).getchannel('A').point(lambda v: 255 if v >= 128 else 0).getbbox()
    s = HEIGHT / (idle[3] - idle[1])
    refs = {clip: pivot(cell(clip, 0)) for clip in CLIP}
    rows = [[place(cell(item[0], item[1]), s, None if len(item) > 2 else refs[item[0]]) for item in spec]
            for spec in ROWS]
    rows.append([recolour(rows[11][0], 'ice'), recolour(rows[11][1], 'ice')])            # 68 ICE
    rows.append([recolour(rows[12][i], 'burn') for i in range(3)])                       # 72 BURN
    # 2026-12-08 round 4: a real forward roll, a drink pose with the free hand, the judo hip toss
    for spec in EXTRA:
        rows.append([place(cell(item[0], item[1]), s, None if len(item) > 2 else refs[item[0]]) for item in spec])
    for im in rows[6][2:]:               # DvA: no painted bottle (the game's own milk appears instead)
        erase_bottle(im)
    for im in rows[21]:                  # drinking: the far arm hangs AND raises (three arms): drop the hanging one
        erase_far_arm(im)
    full = Image.new('RGBA', (4 * W, len(rows) * H), (0, 0, 0, 0))
    for r, row in enumerate(rows):
        for c, im in enumerate(row):
            full.paste(im, (c * W, r * H))
    full.save('art/godschalk_cells.png')
    rgb = Image.new('RGB', full.size, (0, 0, 0))
    rgb.paste(full.convert('RGB'), mask=full.getchannel('A'))
    q = rgb.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = q.getpalette()[:255 * 3]
    pal += [0] * (255 * 3 - len(pal))
    colours = [tuple(pal[i * 3:i * 3 + 3]) for i in range(255)]
    colours = [c if c != (0, 0, 0) else (8, 8, 8) for c in colours]
    alpha, qp = full.getchannel('A').load(), q.load()
    SW, SH = 4 * (W + 1), len(rows) * (H + 1)
    sheet = [[0] * SW for _ in range(SH)]
    for r in range(len(rows)):
        for c in range(4):
            for y in range(H):
                for x in range(W):
                    X, Y = c * W + x, r * H + y
                    if alpha[X, Y] >= 128:
                        sheet[r * (H + 1) + y][c * (W + 1) + x] = qp[X, Y] + 1
    write_bmp(os.path.join(assets, 'godschalk.bmp'), SW, SH, [(0, 0, 0)] + colours, sheet)
    print(f'godschalk.bmp: {SW}x{SH}, {len(rows)} rows (scale {s:.3f})')


if __name__ == '__main__':
    main(*sys.argv[1:])
