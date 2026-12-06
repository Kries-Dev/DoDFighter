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


# art/kries/pack2.webp (2 rows): the later clips
CLIP2 = dict(skick=0, stab=1)
ROWS2 = [
    [('skick', 3, 'g'), ('skick', 4, 'g'), ('skick', 9, 'g'), ('skick', 12)],      # 88 SKICK (Firzen-style run attack)
    [('stab', 8), ('stab', 10), ('stab', 13)],                                     # 92 STAB (charge: blade in the ground)
]
# art/kries/firzen_kick_sheet.png: the user's own drawing of Kries over Firzen's sprite sheet layout
# (firzen_0.bmp: 10 x 7 cells, here 150 px each). Firzen's run attack pictures and the centres of
# the frames that show them (firzen.dat 85, 71-75): the drawing follows Firzen's placement.
FIRZEN_KICK = [(17, (34, 79)), (18, (37, 86)), (19, (40, 88)), (29, (34, 96)), (39, (38, 86)), (49, (40, 79))]


def firzen_kick_cells():
    from collections import deque
    src = Image.open('art/kries/firzen_kick_sheet.png').convert('RGB')
    cw, ch = src.width / 10, src.height / 7

    def cut(n, T=14):                                  # black background: flood-fill it away from the edges
        c, r = n % 10, n // 10
        im = src.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))
        w, h = im.size
        px = im.load()
        bg = [[False] * w for _ in range(h)]
        q = deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
        while q:
            x, y = q.popleft()
            if not (0 <= x < w and 0 <= y < h) or bg[y][x] or max(px[x, y]) > T:
                continue
            bg[y][x] = True
            q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
        out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        op = out.load()
        for y in range(h):
            for x in range(w):
                if not bg[y][x]:
                    op[x, y] = px[x, y] + (255,)
        return out

    stand = cut(0).getbbox()
    s = HEIGHT / (stand[3] - stand[1])
    cells = []
    for n, (fx, fy) in FIRZEN_KICK:
        im = cut(n)
        big = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        px, py = fx * cw / 79 * s, fy * ch / 79 * s
        cell = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        cell.alpha_composite(big, (round(CX - px), round(CY - py)))
        cell.putalpha(cell.getchannel('A').point(lambda v: 255 if v >= 128 else 0))
        cells.append(cell)
    return cells


AURA_LEVELS = (7, 13, 22)    # flame height per charge level: pictures 96-97, 98-99, 100-101


def aura(img, level, phase):
    """Dark power rising off him: void-blue flames from his outline, sparks, a ground glow."""
    import math
    tall = AURA_LEVELS[level]
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    a = img.getchannel('A').load()
    px = out.load()
    cols = {}
    for x in range(W):
        top = next((y for y in range(H) if a[x, y] >= 128), None)
        if top is not None:
            cols[x] = top
    for x, top in cols.items():
        wob = 0.6 + 0.4 * math.sin(x * 0.7 + phase * 2.1) + 0.3 * math.sin(x * 1.9 - phase)
        hgt = int(tall * wob)
        for k in range(1, hgt + 1):
            y = top - k
            if 0 <= y < H and ((x + k + phase) % 2 == 0 or k < hgt * 0.5):
                f = k / max(1, hgt)
                px[x, y] = (150, 210, 255, 255) if f < 0.2 else (60, 120, 235, 255) if f < 0.55 else (34, 44, 96, 255)
    for y in range(H):                                     # side flames along his outline
        for x in range(1, W - 1):
            if a[x, y] < 128 and (a[x - 1, y] >= 128 or a[x + 1, y] >= 128) and (x * 3 + y + phase) % 3:
                px[x, y] = (60, 120, 235, 255)
    for j in range(6 + 5 * level):                         # sparks
        x = int(W / 2 + math.sin(j * 2.4 + phase) * (18 + 9 * level))
        y = int(H - 10 - (j * 7 + phase * 5) % (30 + 18 * level))
        if 0 <= x < W - 1 and 0 <= y < H:
            px[x, y] = (245, 250, 255, 255)
            px[x + 1, y] = (150, 210, 255, 255)
    for x in range(W):                                     # glow on the ground
        r = abs(x - CX) / (22 + 10 * level)
        if r < 1:
            for y in range(CY - 2, min(H, CY + 3)):
                if (x + y + phase) % 2 == 0 and px[x, y][3] == 0:
                    px[x, y] = (60, 120, 235, 255) if r < 0.6 else (34, 44, 96, 255)
    out.alpha_composite(img)
    return out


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
    """Him turning into his black shadow and thinning away (amount 0..1): flat black tones like
    the shadow object, the shape eroding, a few round black puffs drifting up and back. Clean:
    no dither."""
    from PIL import ImageDraw, ImageFilter
    a = img.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    for _ in range(round(amount * 4)):
        a = a.filter(ImageFilter.MinFilter(3))
    src = img.load()
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px, ma = out.load(), a.load()
    shade = ((6, 6, 8), (16, 16, 20), (30, 30, 36))
    for y in range(H):
        for x in range(W):
            if ma[x, y] >= 128:
                r, g, b, _ = src[x, y]
                l = (r * 30 + g * 59 + b * 11) // 100
                if amount < 0.3 and l > 150:          # first frame: his face and hair still show
                    px[x, y] = (r, g, b, 255)
                else:
                    px[x, y] = shade[0 if l < 70 else 1 if l < 150 else 2] + (255,)
    d = ImageDraw.Draw(out)
    for j in range(3 + int(amount * 4)):
        r = 3 + (j * 7 + seed) % 4
        x = 60 - 6 - j * 5 * amount - (j * 13 + seed) % 10
        y = 70 - j * 9 * amount - (j * 11 + seed) % 20
        d.ellipse([x - r, y - r, x + r, y + r], fill=shade[j % 2] + (255,))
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
    pack2 = Image.open(pack_path.replace('pack.webp', 'pack2.webp')).convert('RGBA')
    refs2 = {clip: pivot(pack2.crop((0, r * F, F, r * F + F))) for clip, r in CLIP2.items()}
    extra = []
    for spec in ROWS2:
        row = []
        for item in spec:
            clip, k = item[0], item[1]
            img = pack2.crop((k * F, CLIP2[clip] * F, k * F + F, CLIP2[clip] * F + F))
            row.append(place(img, s, None if len(item) > 2 else refs2[clip]))
        extra.append(row)
    hurt, fall, crouch, dash = rows[8], rows[9], rows[17], rows[11]
    rows.append([recolour(hurt[0], 'ice'), recolour(hurt[1], 'ice')])                       # 76 ICE
    rows.append([recolour(fall[i], 'burn') for i in range(3)])                               # 80 BURN
    rows.append([vanish(crouch[0], 0.25, 1), vanish(dash[1], 0.55, 2),                       # 84 VANISH
                 vanish(crouch[1], 0.8, 3), vanish(crouch[1], 0.97, 4)])
    rows += extra                                                                           # 88 SKICK, 92 STAB
    kneel = extra[1][2]
    rows.append([aura(kneel, 0, 0), aura(kneel, 0, 1), aura(kneel, 1, 0), aura(kneel, 1, 1)])    # 96 AURA 1, 2
    rows.append([aura(kneel, 2, 0), aura(kneel, 2, 1)])                                     # 100 AURA 3
    fk = firzen_kick_cells()
    rows += [fk[:4], fk[4:]]                                                                # 104 FKICK (6)
    # art/kries/pack3.webp (3 rows, 2026-12-06): a real run cycle (the first run glided), a jump
    # that keeps his head in the picture, the slash flurry (DvJ)
    pack3 = Image.open(pack_path.replace('pack.webp', 'pack3.webp')).convert('RGBA')

    def p3(row, k, ground=False):
        ref = pivot(pack3.crop((0, row * F, F, row * F + F)))
        return place(pack3.crop((k * F, row * F, k * F + F, row * F + F)), s, None if ground else ref)
    rows[2] = [p3(2, 1), p3(2, 2), p3(2, 3), p3(2, 4)]                                      # 8 RUN
    rows[6] = [p3(1, 4), p3(1, 7, True), p3(1, 10, True)]                                   # 24 JUMP
    fl = [p3(0, k) for k in (3, 5, 7, 8, 9, 11, 13, 15)]
    rows += [fl[:4], fl[4:]]                                                                # 112 FLURRY (8)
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
