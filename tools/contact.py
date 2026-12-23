#!/usr/bin/env python3
"""Contact sheet: python3 tools/contact.py OUT.png COLS CELL SHEET.png[:every] ..."""
import json, sys
from PIL import Image, ImageDraw
out, cols, cell = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); ims = []
for a in sys.argv[4:]:
    f, _, e = a.partition(':'); e = int(e or 1); s = Image.open(f).convert('RGBA'); d = json.load(open(f[:-3] + 'json'))
    for n, k in enumerate(sorted(d['frames'], key=int)):
        if n % e: continue
        r = d['frames'][k]; ims.append((n, s.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h'])).resize((cell, cell), Image.LANCZOS)))
    while len(ims) % cols: ims.append(None)
W = Image.new('RGB', (cols * cell, cell * (len(ims) // cols)), (104, 112, 130)); g = ImageDraw.Draw(W)
for i, q in enumerate(ims):
    if q: x, y = i % cols * cell, i // cols * cell; W.paste(q[1], (x, y), q[1]); g.text((x + 4, y + 3), str(q[0]), fill='yellow')
W.save(out); print(W.size)
