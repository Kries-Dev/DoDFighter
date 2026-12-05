"""Preview J4Jc3 holding his hammer, placed exactly the way base/game/weapons.lua places a held item.

    python3 tools/preview_j4_hold.py OUT.png [frame ...]

Reads mods/darthnox/assets/j4jc3.txt/.bmp and j4_hammer.txt/.bmp. Draws each fighter frame with
the hammer (behind him when the wpoint says cover 1), facing right and left.
"""
import re
import sys
from PIL import Image, ImageDraw

A = 'mods/darthnox/assets/'


def frames(path):
    text = open(path, encoding='latin-1').read()
    out = {}
    for m in re.finditer(r'<frame> (\d+) (\S+)(.*?)<frame_end>', text, re.S):
        body = m.group(3)
        f = {'name': m.group(2)}
        for key in ('pic', 'centerx', 'centery'):
            f[key] = int(re.search(rf'\b{key}: (-?\d+)', body).group(1))
        w = re.search(r'wpoint:(.*?)wpoint_end', body, re.S)
        if w:
            f['wpoint'] = {k: int(v) for k, v in re.findall(r'(\w+): (-?\d+)', w.group(1))}
        out[int(m.group(1))] = f
    return out


def sheet(path, w, h, cols):
    im = Image.open(path).convert('P')
    rgba = im.convert('RGBA')
    px = im.load()
    data = rgba.load()
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y] == 0:
                data[x, y] = (0, 0, 0, 0)

    def cell(n):
        c, r = n % cols, n // cols
        return rgba.crop((c * (w + 1), r * (h + 1), c * (w + 1) + w, r * (h + 1) + h))
    return cell


def compose(fighter, fcell, hammer, hcell, n, facing_right=True):
    f = fighter[n]
    point = f['wpoint']
    canvas = Image.new('RGBA', (200, 150), (58, 58, 74, 255))
    hx, hy = 100, 125                      # holder x_int, y_int (feet)
    body = fcell(f['pic'])
    bx = hx - f['centerx'] if facing_right else hx - (body.width - f['centerx'])
    if not facing_right:
        body = body.transpose(Image.FLIP_LEFT_RIGHT)
    by = hy - f['centery']
    if facing_right:
        x = hx - f['centerx'] + point['x']
    else:
        x = f['centerx'] - point['x'] + hx
    y = hy - f['centery'] + point['y']
    own = hammer[point['weaponact']]
    pic = hcell(own['pic'])
    other = own['wpoint']
    if facing_right:
        wx = own['centerx'] - other['x'] + x
        left = wx - own['centerx']
    else:
        wx = other['x'] - own['centerx'] + x
        left = wx - (pic.width - own['centerx'])
        pic = pic.transpose(Image.FLIP_LEFT_RIGHT)
    wy = own['centery'] - other['y'] + y
    top = wy - own['centery']
    if point.get('cover', 0):
        canvas.alpha_composite(pic, (left, top))
        canvas.alpha_composite(body, (bx, by))
    else:
        canvas.alpha_composite(body, (bx, by))
        canvas.alpha_composite(pic, (left, top))
    return canvas


def main(out, numbers):
    fighter = frames(A + 'j4jc3.txt')
    hammer = frames(A + 'j4_hammer.txt')
    fcell = sheet(A + 'j4jc3.bmp', 120, 96, 4)
    hcell = sheet(A + 'j4_hammer.bmp', 64, 64, 10)
    numbers = [n for n in numbers if n in fighter and 'wpoint' in fighter[n]]
    strip = Image.new('RGBA', (200 * len(numbers), 320), (40, 40, 52, 255))
    d = ImageDraw.Draw(strip)
    for i, n in enumerate(numbers):
        strip.paste(compose(fighter, fcell, hammer, hcell, n, True), (i * 200, 18))
        strip.paste(compose(fighter, fcell, hammer, hcell, n, False), (i * 200, 170))
        d.text((i * 200 + 6, 3), f'{n} {fighter[n]["name"]}', fill=(240, 230, 120))
    strip.convert('RGB').resize((strip.width * 2 // 2, strip.height)).save(out)


if __name__ == '__main__':
    nums = [int(a) for a in sys.argv[2:]] or [0, 5, 9, 110, 210, 20, 21, 22, 35, 36]
    main(sys.argv[1], nums)
