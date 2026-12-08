#!/usr/bin/env python3
"""Generate Godschalk (record 53) and his objects for the DoD Fighter mod.

    python3 tools/make_godschalk.py mods/darthnox/assets LF2_TXT_DIR

LF2_TXT_DIR holds decrypted LF2 data (bat.txt, jan.txt, jan_chaseh.txt): his laser is Bat's
eye laser, his chasers Jan's, his healing "angels" Jan's (as flying dollar signs).

Godschalk: a support gunman in a tuxedo with gold chains (the user, 2026-12-08). Henry's
mechanics (base 4), own inputs; takes 15% less damage (match.lua DEFENCE).
  - A: shoots a bullet (54) like Henry's arrow, twice as fast, same range (44 px a tick for
    8 ticks, ~350 px). Five in the magazine are free; then each costs 15 MP. The magazine
    refills 5 s after the last shot (objects.lua / physics.lua).
  - D>A  Laser: Bat's eye laser (stock bat_ball, 224) out of his gun, Bat's timing and cost.
  - D^A  Chasers: shoots up; two of Jan's chasing fire (stock jan_chase, 220).
  - DvA  Milk: pulls a milk bottle (stock 122) out of his jacket: 100 HP and 100 MP.
  - D^J  Money Angels: shoots in the air; Jan's healing angels as winged dollar signs (55).
  - DvJ  Coin Toss: flips a gold coin (56) in an arc; if it hits, it turns into a stone (150)
    that falls on them (objects.lua gives the coin its gravity).
  - D>J  Hip Toss: lunge, command grab, judo hip toss that slams them down (70 MP).
  - DJA  Spin Fire: spins around, three waves of bullets forward and backward.
Art: AutoSprite "Godschalk" (cmxdwzefa00zghl6m2xosnrkx), Idle Lock cmxdx136s012ahl6m9xxbr609;
tools/make_godschalk_sheet.py builds godschalk.bmp, make_godschalk_fx.py the objects.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_kries import itr, bdy, opoint, frame, pic, obj_frame, obj_header, pickup, CX, CY, BODY

ROWS = 24
CELL = (120, 96, ROWS)
IDLE, WALK, RUN = (0, 1, 2, 3), (4, 5, 6, 7), (8, 9, 10, 11)
SHOOT, SHOOTUP, LASER = (12, 13, 14, 15), (16, 17, 18, 19), (20, 21, 22)
MILK, COIN, SPIN = (24, 25, 26, 27), (28, 29, 30, 31), (32, 33, 34, 35)
JUMP, JSHOOT, HURT = (36, 37, 38), (40, 41, 42), (44, 45, 46)
FALL, BLOCK, CROUCH = (48, 49, 50, 51), (52, 53, 54), (56, 57, 58)
WHIP, GRAB, ICE, BURN = (60, 61, 62, 63), (64, 65, 66, 67), (68, 69), (72, 73, 74)
ROLL, DRINK = (76, 77, 78, 79, 80, 81, 82, 83), (84, 85, 86, 87)      # round 4 (the user, 2026-12-08)
TOSS = (88, 89, 90, 91, 92, 93, 94)
# drinking: the free hand at his mouth; the game's own bottle is drawn there (wpoint = the bottle's
# mouth at his lips + (14, -6), see HANDOFF "Item hand points")
DRINK_HAND = {85: (86, 39), 86: (86, 39), 87: (81, 39)}

BULLET, DOLLAR, COINOBJ = 54, 55, 56
COIN_SND = 'mods/darthnox/snd/coin.wav'     # a bright ding (generated), not LF2's deep 045
BAT_LASER, JAN_CHASE, MILK_ITEM, STONE = 224, 220, 122, 150
MUZZLE = (CX + 40, CY - 44)              # the gun at arm's length (SHOOT[1..2])
BULLET_SPEED, BULLET_TICKS = 44, 5       # Henry's arrow ~350 px; ours ~200 px (-20%, then -30%): 4 x 44 + 24
SHOT_SND, CLICK_SND = 'data\\\\061.wav'.replace('\\\\', '\\'), 'data\\067.wav'
LASER_MP, CHASE_MP, ANGEL_MP, COIN_MP, SPIN_MP = 132, 189, 210, 42, 105   # +50%, then -30% (the user, 2026-12-08)
TOSS_MP, TOSS_DAMAGE = 70, 70
MILK_COST = 10105                         # mp field: 10 x 1000 (100 HP) + 105 MP

MOVEMENT = [                              # Henry's
    ('walking_frame_rate', 3), ('walking_speed', 4.5), ('walking_speedz', 2.25),
    ('running_frame_rate', 3), ('running_speed', 9.5), ('running_speedz', 1.6),
    ('heavy_walking_speed', 3.7), ('heavy_walking_speedz', 1.85),
    ('heavy_running_speed', 6.2), ('heavy_running_speedz', 1.0),
    ('jump_height', -16.3), ('jump_distance', 9.0), ('jump_distancez', 3.75),
    ('dash_height', -10.0), ('dash_distance', 15.0), ('dash_distancez', 3.75),
    ('rowing_height', -2.0), ('rowing_distance', 5.0),
]
HITS = dict(Fa=235, Ua=260, Da=280, Fj=310, Uj=250, Dj=290, ja=300)
GUARD = CY - 74

SRC = {}
COORD = re.compile(r'\b(x|y): (-?\d+)')


def lf2_frame(src, n, picture, number=None, extra='', mp=None, keep_points=False, last=False):
    """LF2 frame n of src (bat, jan, henry) whole, renumbered, our picture and centre; boxes and
    points move by the difference of the centres; points are dropped unless keep_points."""
    if src not in SRC:
        SRC[src] = open(os.path.join(sys.argv[2], src + '.txt'), encoding='latin-1').read()
    m = re.search(rf'<frame> {n} (\S+)\n(.*?)<frame_end>', SRC[src], flags=re.S)
    name, body = m.group(1), m.group(2)
    if not keep_points:
        body = re.sub(r'   (wpoint|opoint):.*?\1_end:\n', '', body, flags=re.S)
    rcx, rcy = map(int, re.search(r'centerx: (\d+)  centery: (\d+)', body).groups())
    dx, dy = CX - rcx, CY - rcy
    lines = []
    for line in body.splitlines():
        if line.lstrip().startswith('pic:'):
            line = re.sub(r'pic: \d+', f'pic: {picture}', line)
            line = re.sub(r'centerx: \d+  centery: \d+', f'centerx: {CX}  centery: {CY}', line)
            line = re.sub(r'\s*mp: -?\d+', '', line)
            if mp:
                line += f'  mp: {mp}'
            if last:
                line = re.sub(r'next: \d+', 'next: 999', line)
            elif number is not None:
                line = re.sub(r'next: (\d+)', lambda q: f'next: {int(q.group(1)) - n + number}'
                              if int(q.group(1)) not in (0, 999, 1000) else q.group(0), line)
        elif 'x:' in line and 'y:' in line:
            line = COORD.sub(lambda c: f'{c.group(1)}: {int(c.group(2)) + (dx if c.group(1) == "x" else dy)}', line)
        lines.append(line)
    return f'<frame> {number if number is not None else n} {name}\n' + '\n'.join(lines) + '\n' + extra + '<frame_end>\n'


def shot(dx=MUZZLE[0], dy=MUZZLE[1], facing=0, action=0):
    return opoint(BULLET, dx, dy, action=action, facing=facing)


def wpoint(x, y):
    return (f'   wpoint:\n      kind: 1  x: {x}  y: {y}  weaponact: 0  attacking: 0  cover: 0  dvx: 0  dvy: 0  dvz: 0\n'
            '   wpoint_end:\n')


def catch(x, y, w, h, catching, caught):
    # fall 70: the engine skips weak attacks (fall < 41) on falling victims (as J4Jc3's giant swing)
    return (f'   itr:\n      kind: 3  x: {x}  y: {y}  w: {w}  h: {h}  dvx: 0  dvy: 0  fall: 70  vrest: 7  arest: 0'
            f'  bdefend: 0  injury: 0  effect: 0  catchingact: {catching} {catching}  caughtact: {caught} {caught}\n   itr_end:\n')


def cpoint(x, y, vaction, injury=0, throwvx=0, throwvy=0, throwinjury=0, cover=10):
    return (f'   cpoint:\n      kind: 1  x: {x}  y: {y}  injury: {injury}  vaction: {vaction}  aaction: 0  jaction: 0'
            f'  taction: 0  throwvx: {throwvx}  throwvy: {throwvy}  throwvz: 0  hurtable: 0  throwinjury: {throwinjury}'
            f'  decrease: 0  dircontrol: 0  cover: {cover}\n   cpoint_end:\n')


def hit(x, y, w, h, injury, dvx=3, dvy=0, fall=0, arest=6, bdefend=10, vrest=0):
    return itr(x, y, w, h, dvx=dvx, dvy=dvy, fall=fall, vrest=vrest, arest=arest, bdefend=bdefend, injury=injury)


FRAMES = [
    '# Standing, walking, running, items',
    *[pic(n, 'standing', IDLE[n], HITS) for n in range(4)],
    *[pic(5 + i, 'walking', WALK[i], HITS) for i in range(4)],
    *[pic(9 + i, 'running', RUN[i]) for i in range(3)],
    *[pic(n, 'heavy_obj_walk', WALK[i]) for i, n in enumerate((12, 13, 14, 15))],
    *[pic(n, 'heavy_obj_run', RUN[i]) for i, n in enumerate((16, 17, 18))],
    pic(19, 'heavy_stop_run', CROUCH[0]),
    *[pic(n, 'normal_weapon_atck', p) for n, p in zip((20, 21, 22, 23, 25, 26, 27, 28), WHIP * 2)],
    *[pic(n, 'jump_weapon_atck', p) for n, p in zip((30, 31, 32, 33), WHIP)],
    *[pic(n, 'run_weapon_atck', p) for n, p in zip((35, 36, 37), WHIP[1:])],
    *[pic(n, 'dash_weapon_atck', p) for n, p in zip((40, 41, 42, 43), WHIP)],
    *[pic(n, 'light_weapon_thw', p) for n, p in zip((45, 46, 47), GRAB[1:])],
    pic(50, 'heavy_weapon_thw', GRAB[1]), pic(51, 'heavy_weapon_thw', GRAB[3]),
    *[pic(n, 'sky_lgt_wp_thw', p) for n, p in zip((52, 53, 54), GRAB[1:])],
    *[pic(n, 'weapon_drink', p, extra=wpoint(*DRINK_HAND[p])) for n, p in zip((55, 56, 57, 58), (DRINK[1], DRINK[2], DRINK[3], DRINK[2]))],

    '# A: a shot (Henry\'s arrow frames, our bullet). Magazine of 5 free shots: objects.lua.',
    frame(60, 'punch', SHOOT[0], 3, 2, 61, extra=pickup()),
    frame(61, 'punch', SHOOT[1], 3, 1, 62, sound=SHOT_SND, extra=shot()),
    frame(62, 'punch', SHOOT[2], 3, 2, 63),
    frame(63, 'punch', SHOOT[3], 3, 2, 999),
    frame(65, 'punch', SHOOT[0], 3, 2, 61, extra=pickup()),
    '# close in on a dizzy foe: the pistol whip',
    frame(70, 'super_punch', WHIP[0], 3, 2, 71, dvx=3),
    frame(71, 'super_punch', WHIP[1], 3, 1, 72, sound='data\\008.wav'),
    frame(72, 'super_punch', WHIP[2], 3, 2, 73, extra=hit(CX + 4, GUARD + 4, 50, 40, 45, dvx=8, dvy=-6, fall=70, arest=12)),
    frame(73, 'super_punch', WHIP[3], 3, 3, 999),
    # in the air: the pistol whip (the user, 2026-12-08)
    frame(80, 'jump_attack', WHIP[0], 3, 1, 81),
    frame(81, 'jump_attack', WHIP[1], 3, 1, 82, sound='data\\008.wav'),
    frame(82, 'jump_attack', WHIP[2], 3, 3, 83, extra=hit(CX + 4, GUARD + 10, 50, 44, 35, dvx=6, fall=70, arest=12)),
    frame(83, 'jump_attack', WHIP[3], 3, 8, 999),
    # running: the pistol whip too (the user, 2026-12-08)
    frame(85, 'run_attack', WHIP[0], 3, 1, 86, dvx=6),
    frame(86, 'run_attack', WHIP[1], 3, 1, 87, dvx=4, sound='data\\008.wav'),
    frame(87, 'run_attack', WHIP[2], 3, 2, 88, dvx=2, extra=hit(CX + 4, GUARD + 6, 54, 44, 40, dvx=8, dvy=-5, fall=70, arest=12)),
    frame(88, 'run_attack', WHIP[3], 3, 6, 999),
    frame(90, 'dash_attack', WHIP[1], 3, 1, 91, sound='data\\008.wav'),
    frame(91, 'dash_attack', WHIP[2], 3, 12, 999, extra=hit(CX + 4, GUARD + 10, 54, 44, 45, dvx=8, fall=70, arest=20)),

    '# Air recovery, roll (Henry\'s), block, pick up, grab, held',
    pic(100, 'rowing', JUMP[1]), pic(101, 'rowing', JUMP[2]),
    # a real forward roll (was crouch pictures sliding along: the user, 2026-12-08)
    *[pic(102 + i, 'rowing', p) for i, p in enumerate((ROLL[0], ROLL[1], ROLL[2], ROLL[3], ROLL[4], ROLL[7]))],
    pic(108, 'rowing', ROLL[7]), pic(109, 'rowing', CROUCH[0]),
    pic(110, 'defend', BLOCK[1], HITS), pic(111, 'defend', BLOCK[2], HITS), pic(95, 'dash_defend', BLOCK[1]),
    pic(112, 'broken_defend', BLOCK[0]), pic(113, 'broken_defend', HURT[1]), pic(114, 'broken_defend', BLOCK[0]),
    pic(115, 'picking_light', CROUCH[0]), pic(116, 'picking_heavy', CROUCH[0]), pic(117, 'picking_heavy', CROUCH[1]),
    *[pic(120 + i, 'catching', p) for i, p in enumerate(GRAB)],
    *[pic(232 + i, 'throw_lying_man', GRAB[1 + i]) for i in range(3)],
    *[pic(n, 'picked_caught', p) for n, p in zip(range(130, 145), HURT + (FALL[0], FALL[1], FALL[2], FALL[2], FALL[3],
                                                                         FALL[1], FALL[0], FALL[1], FALL[2], FALL[2],
                                                                         FALL[3], FALL[1]))],
    *[pic(n, 'falling', p) for b in (180, 186) for n, p in zip(range(b, b + 6), FALL[:3] + (FALL[2], FALL[3], JUMP[0]))],
    pic(200, 'ice', ICE[0]), pic(201, 'ice', ICE[1]), pic(202, 'ice', ICE[0]),
    *[pic(203 + i, 'fire', p) for i, p in enumerate(BURN + (BURN[1],))],
    pic(207, 'tired', HURT[2]),
    *[pic(n, 'injured', p) for n, p in zip(range(220, 230), (HURT[0], HURT[1], HURT[1], HURT[0], HURT[0], HURT[1],
                                                             HURT[0], HURT[2], HURT[1], HURT[2]))],
    pic(230, 'lying', FALL[3]), pic(231, 'lying', FALL[3]),
    pic(210, 'jump', JUMP[0]), pic(211, 'jump', JUMP[1]), pic(212, 'jump', JUMP[2]),
    pic(213, 'dash', JUMP[1]), pic(214, 'dash', JUMP[2]), pic(216, 'dash', JUMP[2]), pic(217, 'dash', JUMP[2]),
    pic(215, 'crouch', CROUCH[0]), pic(218, 'stop_running', CROUCH[1]), pic(219, 'crouch2', CROUCH[0]),

    '# D>A  Laser: Bat\'s eye laser frames (bat 240-254), the beam out of his gun',
    *[lf2_frame('bat', 240 + k, (LASER[0], LASER[1], LASER[1], LASER[2], LASER[2], LASER[2], LASER[2], LASER[2],
                                 LASER[2], LASER[2], LASER[2], LASER[2], LASER[2], LASER[1], LASER[0])[k], 235 + k,
                mp=LASER_MP if k == 0 else None,
                extra=opoint(BAT_LASER, CX + 96, CY - 44, action=0 if k == 3 else 2) if k in (3, 5, 7, 9, 11) else '')
      for k in range(15)],

    '# D^J  Money Angels: Jan\'s healing angel frames (jan 240-250), our dollar signs',
    *[lf2_frame('jan', 240 + k, (SHOOTUP[0], SHOOTUP[1], SHOOTUP[2], SHOOTUP[2], SHOOTUP[3], SHOOTUP[2], SHOOTUP[3],
                                 SHOOTUP[2], SHOOTUP[3], SHOOTUP[1], SHOOTUP[0])[k], 250 + k,
                mp=ANGEL_MP if k == 0 else None, last=k == 9,
                extra=opoint(DOLLAR, CX + 8, CY - 92, action=50, dvy=-10) if k == 5 else '') for k in range(10)],

    '# D^A  Chasers: Jan\'s devil judgement frames (jan 260-272), two chasers out of the gun',
    *[lf2_frame('jan', 260 + k, (SHOOTUP[0], SHOOTUP[1], SHOOTUP[2], SHOOTUP[2], SHOOTUP[3], SHOOTUP[2], SHOOTUP[3],
                                 SHOOTUP[2], SHOOTUP[3], SHOOTUP[2], SHOOTUP[1], SHOOTUP[0], IDLE[0])[k], 260 + k,
                mp=CHASE_MP if k == 0 else None,
                extra=opoint(JAN_CHASE, CX + 8, CY - 92, action=50, dvy=-10) if k in (5, 7) else '') for k in range(13)],

    '# DvA  Milk: into the jacket, out comes a milk bottle (100 HP + 100 MP)',
    frame(280, 'milk', MILK[0], 3, 3, 281, mp=MILK_COST),
    frame(281, 'milk', MILK[1], 3, 4, 282),
    frame(282, 'milk', MILK[2], 3, 3, 283, sound='data\\003.wav', extra=opoint(MILK_ITEM, CX + 24, CY - 50, dvy=-4)),
    frame(283, 'milk', MILK[3], 3, 8, 999),

    '# DvJ  Coin Toss: a flick, the coin (56) flies in an arc (objects.lua gravity)',
    frame(290, 'coin_toss', COIN[0], 3, 2, 291, mp=COIN_MP),
    frame(291, 'coin_toss', COIN[1], 3, 2, 292),
    frame(292, 'coin_toss', COIN[2], 3, 1, 293, sound=COIN_SND, extra=opoint(COINOBJ, CX + 14, CY - 40, dvy=-7)),
    frame(293, 'coin_toss', COIN[3], 3, 8, 999),

    '# DJA  Spin Fire: three waves, each a fan of three bullets forward and three behind (Henry\'s\n'
    '# multi-shot fan: opoint facing 30 = three, spread in depth; 31 = three, the other way)',
    frame(300, 'spin_fire', SPIN[0], 3, 1, 301, mp=SPIN_MP),
    *[frame(301 + k, 'spin_fire', SPIN[1 + k % 3], 3, 1, 302 + k, sound=SHOT_SND,
            extra=shot(facing=30) if k % 2 == 0 else shot(CX - 40, MUZZLE[1], facing=31)) for k in range(6)],
    frame(307, 'spin_fire', SPIN[0], 3, 4, 999),

    '# D>J  Hip Toss (the user, 2026-12-08): a lunge with a command grab (catches blockers too),\n'
    '# turns in, loads them over his hip and slams them down in front of him.',
    frame(310, 'hip_toss', TOSS[0], 3, 1, 311, dvx=10, mp=TOSS_MP),
    frame(311, 'hip_toss', TOSS[0], 3, 2, 312, dvx=5, extra=catch(CX + 6, CY - 70, 46, 66, 313, 132)),
    frame(312, 'hip_toss', TOSS[1], 3, 6, 999),
    frame(313, 'hip_toss', TOSS[1], 9, 2, 314, extra=cpoint(CX + 30, CY - 32, 134)),
    frame(314, 'hip_toss', TOSS[2], 9, 2, 315, extra=cpoint(CX + 14, CY - 46, 134, cover=11)),
    frame(315, 'hip_toss', TOSS[3], 9, 2, 316, sound='data\\008.wav', extra=cpoint(CX - 2, CY - 66, 136)),
    frame(316, 'hip_toss', TOSS[4], 9, 1, 317, extra=cpoint(CX + 26, CY - 56, 136)),
    frame(317, 'hip_toss', TOSS[5], 9, 1, 318, sound='data\\010.wav',
          extra=cpoint(CX + 46, CY - 30, 181, throwvx=8, throwvy=-6, throwinjury=TOSS_DAMAGE)),
    frame(318, 'hip_toss', TOSS[6], 3, 10, 999),
]


def header():
    w, h, rows = CELL
    lines = ['<bmp_begin>', 'name: Godschalk', 'head: mods/darthnox/godschalk_f.bmp',
             'small: mods/darthnox/godschalk_s.bmp',
             f'file(0-{rows * 4 - 1}): mods/darthnox/godschalk.bmp', f'w: {w}  h: {h}  row: 4  col: {rows}']
    lines += [f'{k} {v:.6f}' if isinstance(v, float) else f'{k} {v}' for k, v in MOVEMENT]
    lines += ['<bmp_end>', '', '# Generated by tools/make_godschalk.py: edit that, not this file.', '']
    return '\n'.join(lines)


# --- bullet (54): 44 px a tick for 8 ticks; breaks on a hit --------------------------------
BULLET_C = (40, 8)
BULLET_HIT = itr(30, 3, 16, 10, dvx=4, fall=30, vrest=8, bdefend=16, injury=24, zwidth=10)


def bullet_object():
    out = [obj_header("Godschalk's bullet.", ['file(0-5): mods/darthnox/g_bullet.bmp  w: 48  h: 16  row: 2  col: 3'],
                      sound='data\\\\025.wav'.replace('\\\\', '\\'))]
    out += [obj_frame(k, 'bullet', 0 if k == 0 else 1 if k == 1 else 2 + k % 2, 3000, 0,
                      k + 1 if k < BULLET_TICKS - 1 else 1000, BULLET_C,
                      dvx=BULLET_SPEED if k < BULLET_TICKS - 1 else 24, extra=BULLET_HIT) for k in range(BULLET_TICKS)]
    out += [obj_frame(b + k, 'spark', 4 + k, st, 1, b + k + 1 if k < 1 else 1000, BULLET_C)
            for b, st in ((10, 3001), (20, 3002), (30, 3003), (40, 3004)) for k in range(2)]
    # 50: fired down and forward from the air
    out += [obj_frame(50 + k, 'bullet', 2 + k % 2, 3000, 0, 51 + k if k < BULLET_TICKS - 1 else 1000, BULLET_C,
                      dvx=36, extra=BULLET_HIT).replace('dvy: 0', 'dvy: 9', 1) for k in range(BULLET_TICKS)]
    return '\n'.join(out)


# --- money angels (55): Jan's healing angel, our dollar-sign pictures ------------------------
def dollar_object():
    if 'jan_chaseh' not in SRC:
        SRC['jan_chaseh'] = open(os.path.join(sys.argv[2], 'jan_chaseh.txt'), encoding='latin-1').read()
    body = SRC['jan_chaseh']
    body = re.sub(r'file\(0-23\): sprite\\sys\\jan_chaseh\.bmp\s+w: 81\s+h: 82\s+row: 4\s+col: 3',
                  'file(0-11): mods/darthnox/g_dollar.bmp  w: 81  h: 82  row: 4  col: 3', body)
    body = body.replace('oid: 219', f'oid: {DOLLAR}')
    return '# Godschalk\'s money angels: Jan\'s healing angel (jan_chaseh) with dollar signs.\n' \
           '# Generated by tools/make_godschalk.py.\n' + body


# --- coin (56): flies in an arc (objects.lua), turns into a stone on a hit -------------------
COIN_C = (12, 12)
COIN_HIT = itr(2, 2, 20, 20, dvx=2, fall=20, vrest=15, bdefend=16, injury=20, zwidth=12)


def coin_object():
    out = [obj_header("Godschalk's coin: an arc (objects.lua gives it gravity), a stone on a hit.",
                      ['file(0-7): mods/darthnox/g_coin.bmp  w: 24  h: 24  row: 4  col: 2'], sound=COIN_SND)]
    out += [obj_frame(k, 'coin', k % 4, 3000, 1, (k + 1) % 4, COIN_C, dvx=8, extra=COIN_HIT) for k in range(4)]
    # hit: the coin bursts and a stone drops on the spot
    out += [obj_frame(10, 'stone', 4, 3001, 1, 11, COIN_C, extra=opoint(STONE, 12, -70, dvy=2), sound='data\\010.wav')]
    out += [obj_frame(11 + k, 'stone', 5 + k, 3001, 1, 12 + k if k < 2 else 1000, COIN_C) for k in range(3)]
    out += [obj_frame(b + k, 'gone', 4 + k * 2, st, 1, b + k + 1 if k < 1 else 1000, COIN_C)
            for b, st in ((20, 3002), (30, 3003), (40, 3004)) for k in range(2)]
    return '\n'.join(out)


def main(assets, lf2):
    files = {'godschalk.txt': header() + '\n' + '\n'.join(FRAMES), 'g_bullet.txt': bullet_object(),
             'g_dollar.txt': dollar_object(), 'g_coin.txt': coin_object()}
    for name, text in files.items():
        with open(os.path.join(assets, name), 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
    print('wrote', ', '.join(files))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
