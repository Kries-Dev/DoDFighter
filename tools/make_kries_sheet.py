#!/usr/bin/env python3
"""Build Kries's 8-bit LF2 sheet (kries.bmp) from the AutoSprite pack.

    python3 tools/make_kries_sheet.py art/kries/pack.webp mods/darthnox/assets

pack.webp: 19 rows x 16 frames of 96x96, every clip of AutoSprite character "Kries"
(cmxbsoc1300nleio5upu3t3dq), cut and scaled in the built-in browser (autosprite.io is blocked
from the cloud workspace). ROWS below names each clip's row and the frames picked from it.

Each clip is registered on its first frame (the Idle Lock pose): feet at (60, 92) in a
120x96 cell. 'g' frames (in the air or lying) stand on their own lowest pixel instead.
Added here: frozen and burning rows, and VANISH: him dissolving into blue-black smoke.
Also writes art/kries/cells.png (the RGBA cells before quantising) for make_kries_fx.py.
"""
import os
import sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from autosprite_to_lf2 import write_bmp

F = 96                       # pack cell
W, H, CX, CY = 120, 96, 60, 92
HEIGHT = 76                  # standing height in the game (J4Jc3 74, a squat man; Kries is tall)

# pack row of each clip (AutoSprite returns no names: identified on a contact sheet)
CLIP = dict(walk=0, rise=1, jslash=2, dash=3, jump=4, knock=5, iaido=6, straight=7, summon=8, crouch=9,
            block=10, run=11, hurt=12, sheathe=13, jkick=14, kick=15, jab=16, grab=17, idle=18)
# picture rows of kries.bmp (make_kries.py constants), 4 cells each: (clip, frame, 'g'?)
ROWS = [
    [('idle', 0), ('idle', 4), ('idle', 8), ('idle', 12)],                       # 0  IDLE
    [('walk', 3), ('walk', 6), ('walk', 9), ('walk', 12)],                       # 4  WALK
    [('run', 5), ('run', 7), ('run', 9), ('run', 11)],                           # 8  RUN
    [('jab', 4), ('jab', 6), ('jab', 9)],                                        # 12 JAB
    [('straight', 4), ('straight', 6), ('straight', 9)],                         # 16 STRAIGHT
    [('kick', 3), ('kick', 5), ('kick', 10), ('kick', 12)],                      # 20 KICK
    [('jump', 3), ('jump', 10, 'g'), ('jump', 12, 'g')],                         # 24 JUMP
    [('jkick', 5, 'g'), ('jkick', 8, 'g'), ('jkick', 12, 'g')],                  # 28 JKICK
    [('hurt', 5), ('hurt', 7), ('hurt', 10)],                                    # 32 HURT
    [('knock', 7, 'g'), ('knock', 9, 'g'), ('knock', 11, 'g'), ('knock', 14, 'g')],   # 36 FALL
    [('block', 5), ('block', 8), ('block', 11)],                                 # 40 BLOCK
    [('dash', 4), ('dash', 7), ('dash', 10)],                                    # 44 DASH
    [('iaido', 4), ('iaido', 6), ('iaido', 8), ('iaido', 12)],                   # 48 IAIDO
    [('rise', 6), ('rise', 7), ('rise', 8), ('rise', 4)],                        # 52 RISE
    [('sheathe', 4), ('sheathe', 7), ('sheathe', 10), ('sheathe', 12)],          # 56 SHEATHE
    [('summon', 3), ('summon', 5), ('summon', 8)],                               # 60 SUMMON
    [('jslash', 5), ('jslash', 6), ('jslash', 10), ('jslash', 12)],              # 64 JSLASH
    [('crouch', 6), ('crouch', 9), ('crouch', 12)],                              # 68 CROUCH
    [('jab', 5), ('jab', 8), ('grab', 11), ('grab', 13)],                        # 72 GRAB
]


def scale_of(pack):
    a = pack.crop((0, CLIP['idle'] * F, F, CLIP['idle'] * F + F)).getchannel('A')
    box = a.point(lambda v: 255 if v >= 128 else 0).getbbox()
    return HEIGHT / (box[3] - box[1])


def frame_img(pack, clip, k):
    r = CLIP[clip]
    return pack.crop((k * F, r * F, k * F + F, r * F + F))


def pivot(img):
    """(x, y) of the feet: lowest opaque row, centre of the opaque pixels in the bottom 6 rows."""
    a = img.getchannel('A').load()
    ys = [y for y in range(img.height) for x in range(img.width) if a[x, y] >= 128]
    bottom = max(ys)
    xs = [x for y in range(bottom - 5, bottom + 1) for x in range(img.width) if a[x, y] >= 128]
    return (min(xs) + max(xs)) / 2, bottom


def place(img, s, ref):
    big = img.resize((round(F * s), round(F * s)), Image.LANCZOS)
    px, py = (ref[0] * s, ref[1] * s) if ref else pivot(big)
    cell = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cell.alpha_composite(big, (round(CX - px), round(CY - py)) if True else (0, 0))
    # clean alpha: LF2 has no translucency
    a = cell.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    cell.putalpha(a)
    return cell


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
            elif kind == 'burn':
                px[x, y] = (min(255, l // 3 + 70 + (60 if (x * 7 + y * 3) % 11 == 0 else 0)), l // 4 + 20, l // 6 + 10, 255)
    if kind == 'burn':
        a = img.getchannel('A').load()
        for y in range(1, H):
            for x in range(W):
                if a[x, y] >= 128 and a[x, y - 1] < 128 and (x * 5 + y) % 4 == 0:
                    for k in range(1, 5):
                        if y - k >= 0 and a[x, y - k] < 128:
                            px[x, y - k] = (255, 200 - k * 30, 40, 255) if k < 3 else (255, 120, 20, 255)
    return out


def vanish(img, amount, seed):
    """Him dissolving into blue-black smoke: pixels turn to smoke and lift away (amount 0..1)."""
    src = img.load()
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = out.load()
    for y in range(H):
        for x in range(W):
            r, g, b, a = src[x, y]
            if a < 128:
                continue
            h = ((x * 73856093) ^ (y * 19349663) ^ seed) % 1000 / 1000
            if h < amount:                       # this pixel has gone to smoke: drift it up and back
                dy = int(6 + 16 * amount * h)
                dx = -int(10 * amount * (1 - h))
                X, Y = x + dx, y - dy
                if 0 <= X < W and 0 <= Y < H and (X + Y + seed) % 2 == 0:
                    px[X, Y] = (40, 60, 120, 255) if h < amount * 0.5 else (18, 22, 44, 255)
            else:                                # still him, but darkened and rimmed blue
                l = (r * 30 + g * 59 + b * 11) // 100
                px[x, y] = (l // 3 + 12, l // 3 + 18, l // 2 + 40, 255)
    # a blue rim where he still stands
    a = out.getchannel('A').load()
    rim = []
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if a[x, y] < 128 and any(a[x + dx, y + dy] >= 128 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                rim.append((x, y))
    for x, y in rim:
        if (x + y + seed) % 3 != 0:
            px[x, y] = (90, 170, 255, 255)
    return out


def main(pack_path, assets):
    pack = Image.open(pack_path).convert('RGBA')
    s = scale_of(pack)
    refs = {clip: pivot(frame_img(pack, clip, 0)) for clip in CLIP}
    rows = []
    for spec in ROWS:
        row = []
        for item in spec:
            clip, k = item[0], item[1]
            ground = len(item) > 2
            row.append(place(frame_img(pack, clip, k), s, None if ground else refs[clip]))
        rows.append(row)
    hurt, fall, crouch, dash = rows[8], rows[9], rows[17], rows[11]
    rows.append([recolour(hurt[0], 'ice'), recolour(hurt[1], 'ice')])                       # 76 ICE
    rows.append([recolour(fall[i], 'burn') for i in range(3)])                               # 80 BURN
    rows.append([vanish(crouch[0], 0.25, 1), vanish(dash[1], 0.55, 2),                       # 84 VANISH
                 vanish(crouch[1], 0.8, 3), vanish(crouch[1], 0.97, 4)])
    full = Image.new('RGBA', (4 * W, len(rows) * H), (0, 0, 0, 0))
    for r, row in enumerate(rows):
        for c, im in enumerate(row):
            full.paste(im, (c * W, r * H))
    os.makedirs('art/kries', exist_ok=True)
    full.save('art/kries/cells.png')
    rgb = Image.new('RGB', full.size, (0, 0, 0))
    rgb.paste(full.convert('RGB'), mask=full.getchannel('A'))
    q = rgb.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = q.getpalette()[:255 * 3]
    pal += [0] * (255 * 3 - len(pal))
    colours = [tuple(pal[i * 3:i * 3 + 3]) for i in range(255)]
    colours = [c if c != (0, 0, 0) else (8, 8, 8) for c in colours]
    alpha = full.getchannel('A').load()
    qp = q.load()
    SW, SH = 4 * (W + 1), len(rows) * (H + 1)
    sheet = [[0] * SW for _ in range(SH)]
    for r in range(len(rows)):
        for c in range(4):
            for y in range(H):
                for x in range(W):
                    X, Y = c * W + x, r * H + y
                    if alpha[X, Y] >= 128:
                        sheet[r * (H + 1) + y][c * (W + 1) + x] = qp[X, Y] + 1
    write_bmp(os.path.join(assets, 'kries.bmp'), SW, SH, [(0, 0, 0)] + colours, sheet)
    print(f'kries.bmp: {SW}x{SH}, {len(rows)} rows (scale {s:.3f} of the pack)')


if __name__ == '__main__':
    main(*sys.argv[1:])
