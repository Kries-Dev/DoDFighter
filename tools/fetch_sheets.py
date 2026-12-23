#!/usr/bin/env python3
"""Download every spritesheet listed in a saved AutoSprite list_spritesheets result (URLs last 24 hours).
   python3 tools/fetch_sheets.py RESULT_FILE OUT_DIR"""
import json, subprocess, sys, os, re
t = open(sys.argv[1]).read(); d = json.JSONDecoder().raw_decode(t[t.index('{'):])[0]; out = sys.argv[2]
for i in d['items']:
    sid = i.get('id') or i.get('spritesheetId'); name = re.sub(r'\W+', '_', i.get('kind') or 'x')
    print(sid, i.get('kind'), {k: v for k, v in i.items() if 'rl' not in k and k not in ('id', 'kind')})
    for key, ext in (('sheetUrl', 'png'), ('atlasUrl', 'json')):
        p = f'{out}/{name}__{sid[-6:]}.{ext}'
        if i.get(key) and not os.path.exists(p): subprocess.run(['curl', '-sL', '-m', '180', '-o', p, i[key]])
