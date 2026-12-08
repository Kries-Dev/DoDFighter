#!/usr/bin/env python3
"""Generate Kries (record 92) and his objects for the DoD Fighter mod.

    python3 tools/make_kries.py mods/darthnox/assets LF2_TXT_DIR

LF2_TXT_DIR holds decrypted LF2 data (rudolf.txt): his D>J is Rudolf's jump sword.

Kries: the user's own character, from his cosplay: white hair, blue eyes, a long charcoal
military trench coat, a katana at his hip that comes out only for his sword moves. Speed and
power: Rudolf's movement (a little faster), every attack box +10%, takes 5% less damage
(match.lua DEFENCE). Mechanics base: Rudolf (5), own inputs only.

The black shadow is the heart of him. One per Kries (objects.lua retires the old one):
  - D>J  Shadow Rush: a long ground dash ending in a cut; the shadow stays where he left.
  - roll: no roll: he flickers forward and leaves the shadow where he stood.
  - DJA  Swap: he and his shadow trade places in a dark flash (control.lua: needs a shadow).
  - D^A  Void Surge, DvA Severed Space, DvJ Phantom Blades: the shadow does them too, where
    it stands (objects.lua spawns each effect a second time from the shadow).
Running, dashing, the rush and the step leave blue afterimages (object 98), dashes a wind gust (99).

  - D>A  Draw Cut: a lightning draw; the slash wave (94) flies ~130 px and lingers 1 s, hitting
    every 7 ticks, never knocking down.
  - D^A  Void Surge: blade into the ground, hold A to charge three levels; the burst (95) grows
    in size and damage with each level.
  - DvA  Severed Space: he flashes the blade and sheathes it; on the click a sphere of cuts (96)
    opens on the nearest enemy in front of him (objects.lua), 8 small cuts and a final one that
    knocks down.
  - DvJ  Phantom Flurry: a lunging combo of three cuts drawn in light and a cross cut that knocks
    down; the shadow throws the cross cut too.

Art: AutoSprite character "Kries" (cmxbsoc1300nleio5upu3t3dq), Idle Lock cmxbsq6eg001p111osvwqt8ov;
tools/make_kries_sheet.py builds kries.bmp, tools/make_kries_fx.py the objects' art.
Edit the tables and re-run; every Kries file here is generated.
"""
import os
import re
import sys

CX, CY = 60, 92
ROWS = 30
CELL = (120, 96, ROWS)
BODY = (CX - 18, CY - 76, 36, 76)

# Sheet pictures (make_kries_sheet.py ROWS): 4 per row
IDLE, WALK, RUN = (0, 1, 2, 3), (4, 5, 6, 7), (8, 9, 10, 11)
JAB, STRAIGHT, KICK = (12, 13, 14), (16, 17, 18), (20, 21, 22, 23)
JUMP, JKICK, HURT = (24, 25, 26), (28, 29, 30), (32, 33, 34)
FALL, BLOCK, DASH = (36, 37, 38, 39), (40, 41, 42), (44, 45, 46)
IAIDO, RISE, SHEATHE = (48, 49, 50, 51), (52, 53, 54, 55), (56, 57, 58, 59)
SUMMON, JSLASH, CROUCH = (60, 61, 62), (64, 65, 66, 67), (68, 69, 70)
GRAB, ICE, BURN = (72, 73, 74, 75), (76, 77), (80, 81, 82)
VANISH = (84, 85, 86, 87)               # dissolving into blue-black smoke (made in the sheet script)
SKICK, STAB = (88, 89, 90, 91), (92, 93, 94)
FKICK = (104, 105, 106, 107, 108, 109)
FLURRY = (112, 113, 114, 115, 116, 117, 118, 119)   # the slash flurry clip (DvJ)   # the user's drawing of Firzen's run kick (Firzen pics 17,18,19,29,39,49)       # spinning side kick; blade driven into the ground
AURA = ((96, 97), (98, 99), (100, 101))            # kneeling over the blade, charge levels 1-3

# Objects (catalog.lua)
SHADOW, WAVE, BURST, SPHERE, BLADE, GHOST, GUST = 93, 94, 95, 96, 97, 98, 99
# Afterimage sources: each one is a ghost action (3 fading frames) in k_ghost.txt
GHOST_SRC = DASH + IAIDO[2:] + (VANISH[1],) + JKICK[1:]
GHOST_ACT = {p: i * 3 for i, p in enumerate(GHOST_SRC)}
FLASH = 20                              # k_gust action: the dark flash of a swap
RIFT = 40                               # k_gust action: Shadow Rush's delayed cut along the path
SLASH_H, SLASH_UP, SLASH_DOWN, SLASH_X = 60, 70, 80, 90   # k_gust actions: Phantom Flurry's cuts
RIFT_C = (150, 30)
SLASH_C = (80, 60)
BURST_LEVEL = (0, 50, 100)              # k_burst actions: Void Surge level 1, 2, 3

DRAW_MP, SURGE_MP, SPACE_MP, RUSH_MP, BLADES_MP, SWAP_MP = 50, 75, 150, 75, 100, 25
RUSH_SPEED = 30                         # a long ground dash: ~220 px, then a dead stop
STOP = 550                              # dvx 550: velocity set to 0 (absolute encoding)
STEP_SPEED = 16

SWISH = 'data\\008.wav'
DRAW_SND = 'data\\028.wav'              # Rudolf's sword cut
LEAP_SND = 'data\\017.wav'
CLICK_SND = 'data\\027.wav'             # Rudolf's sword landing: the sheathe click
CLONE_SND = 'data\\062.wav'             # Rudolf's clone puff
BLADE_SND = 'data\\074.wav'             # Freeze's sword conjure
DARK_SND = 'data\\066.wav'

MOVEMENT = [                            # Rudolf: walk 6, run 13; Kries a touch quicker
    ('walking_frame_rate', 3), ('walking_speed', 6.0), ('walking_speedz', 2.5),
    ('running_frame_rate', 3), ('running_speed', 14.0), ('running_speedz', 1.8),
    ('heavy_walking_speed', 4.2), ('heavy_walking_speedz', 1.85),
    ('heavy_running_speed', 7.5), ('heavy_running_speedz', 1.0),
    ('jump_height', -16.3), ('jump_distance', 10.0), ('jump_distancez', 3.75),
    ('dash_height', -10.0), ('dash_distance', 19.0), ('dash_distancez', 5.0),
    ('rowing_height', -2.0), ('rowing_distance', 5.0),
]

HITS = dict(Fa=235, Ua=245, Da=260, Fj=273, Uj=0, Dj=290, ja=300)


def itr(x, y, w, h, dvx=0, dvy=0, fall=0, vrest=0, arest=0, bdefend=0, injury=0, effect=0, kind=0, zwidth=0):
    z = f'  zwidth: {zwidth}' if zwidth else ''
    return (f'   itr:\n      kind: {kind}  x: {x}  y: {y}  w: {w}  h: {h}  dvx: {dvx}  dvy: {dvy}  fall: {fall}'
            f'  vrest: {vrest}  arest: {arest}  bdefend: {bdefend}  injury: {injury}  effect: {effect}{z}\n   itr_end:\n')


def bdy(x, y, w, h):
    return f'   bdy:\n      kind: 0  x: {x}  y: {y}  w: {w}  h: {h}\n   bdy_end:\n'


def opoint(oid, x, y, action=0, kind=1, facing=0, dvx=0, dvy=0):
    return (f'   opoint:\n      kind: {kind}  x: {x}  y: {y}  action: {action}  dvx: {dvx}  dvy: {dvy}  oid: {oid}'
            f'  facing: {facing}\n   opoint_end:\n')


def pickup():
    """Rudolf's punch frames carry the item pick-up box (itr kind 2): A next to an item picks it
    up (then A with a drink drinks it). Rowing frames carry kind 7 (roll over an item: take it)."""
    return itr(CX - 19, CY - 22, 37, 24, vrest=1, kind=2)


def roll_pickup():
    return itr(CX - 3, CY - 25, 13, 25, vrest=1, kind=7)


def flurry_cut():
    """One cut of the flurry: light, quick to land again (vrest 3), keeps them in front of him."""
    return itr(CX - 4, CY - 72, 84, 66, dvx=3, fall=8, vrest=3, bdefend=16, injury=14, zwidth=14)


def ghost(picture):
    """An afterimage of this picture, left where he is (it does not move)."""
    return opoint(GHOST, CX, CY, action=GHOST_ACT[picture])


def frame(n, name, pic, state, wait, nxt, dvx=0, dvy=0, mp=0, body=True, extra='', hits=None, sound=None,
          cx=CX, cy=CY):
    head = (f'   pic: {pic}  state: {state}  wait: {wait}  next: {nxt}  dvx: {dvx}  dvy: {dvy}  dvz: 0'
            f'  centerx: {cx}  centery: {cy}')
    if mp:
        head += f'  mp: {mp}'
    if sound:
        head += f'  sound: {sound}'
    if hits:
        head += '  ' + '  '.join(f'hit_{k}: {v}' for k, v in hits.items())
    return f'<frame> {n} {name}\n{head}\n{extra}{bdy(*BODY) if body else ""}<frame_end>\n'


def pic(n, name, picture, hits=None, extra=''):
    """Picture-only frame: Rudolf's mechanics, our picture (name must be Rudolf's). An opoint
    here is kept (object_data.lua: an authored opoint replaces the base frame's)."""
    return frame(n, name, picture, 0, 0, 0, body=False, hits=hits, extra=extra)


RUDOLF_TXT = None
COORD = re.compile(r'\b(x|y): (-?\d+)')


def rudolf_frame(n, picture, extra='', dvx=None, mp=0):
    """Rudolf's frame n whole (boxes, timing, sounds), our picture and centre; boxes move by the
    difference of the centres. extra replaces its points; dvx/mp override."""
    global RUDOLF_TXT
    if len(sys.argv) < 3:              # imported for its constants (make_kries_fx.py)
        return ''
    if RUDOLF_TXT is None:
        RUDOLF_TXT = open(os.path.join(sys.argv[2], 'rudolf.txt'), encoding='latin-1').read()
    m = re.search(rf'<frame> {n} (\S+)\n(.*?)<frame_end>', RUDOLF_TXT, flags=re.S)
    name, body = m.group(1), m.group(2)
    body = re.sub(r'   (wpoint|opoint):.*?\1_end:\n', '', body, flags=re.S)
    rcx, rcy = map(int, re.search(r'centerx: (\d+)  centery: (\d+)', body).groups())
    dx, dy = CX - rcx, CY - rcy
    lines = []
    for line in body.splitlines():
        if line.lstrip().startswith('pic:'):
            line = re.sub(r'pic: \d+', f'pic: {picture}', line)
            line = re.sub(r'centerx: \d+  centery: \d+', f'centerx: {CX}  centery: {CY}', line)
            if dvx is not None:
                line = re.sub(r'dvx: -?\d+', f'dvx: {dvx}', line)
            if mp:
                line += f'  mp: {mp}'
        elif 'x:' in line and 'y:' in line:
            line = COORD.sub(lambda c: f'{c.group(1)}: {int(c.group(2)) + (dx if c.group(1) == "x" else dy)}', line)
        lines.append(line)
    return f'<frame> {n} {name}\n' + '\n'.join(lines) + '\n' + extra + '<frame_end>\n'


def punch(x, y, w, h, injury, dvx=3, dvy=0, fall=0, vrest=0, arest=6, bdefend=10):
    return itr(x, y, w, h, dvx=dvx, dvy=dvy, fall=fall, vrest=vrest, arest=arest, bdefend=bdefend, injury=injury)


GUARD = CY - 74
FRAMES = [
    '# Standing, walking, running (afterimages), item carrying',
    *[pic(n, 'standing', IDLE[n], HITS) for n in range(4)],
    *[pic(5 + i, 'walking', WALK[i], HITS) for i in range(4)],
    *[pic(9 + i, 'running', RUN[i]) for i in range(3)],             # plain run: no afterimages
    *[pic(n, 'heavy_obj_walk', WALK[i]) for i, n in enumerate((12, 13, 14, 15))],
    *[pic(n, 'heavy_obj_run', RUN[i]) for i, n in enumerate((16, 17, 18))],
    pic(19, 'heavy_stop_run', CROUCH[0]),

    '# Items: swings use his punches and kick',
    *[pic(n, 'normal_weapon_atck', p) for n, p in zip((20, 21, 22, 23, 25, 26, 27, 28),
                                                      (JAB[0], JAB[1], STRAIGHT[1], STRAIGHT[2]) * 2)],
    *[pic(n, 'jump_weapon_atck', p) for n, p in zip((30, 31, 32, 33), JKICK + (JKICK[2],))],
    *[pic(n, 'run_weapon_atck', p) for n, p in zip((35, 36, 37), (DASH[0], STRAIGHT[1], STRAIGHT[2]))],
    *[pic(n, 'dash_weapon_atck', p) for n, p in zip((40, 41, 42, 43), JKICK + (JKICK[2],))],
    *[pic(n, 'light_weapon_thw', p) for n, p in zip((45, 46, 47), GRAB[1:])],
    pic(50, 'heavy_weapon_thw', GRAB[1]), pic(51, 'heavy_weapon_thw', GRAB[3]),
    *[pic(n, 'sky_lgt_wp_thw', p) for n, p in zip((52, 53, 54), GRAB[1:])],
    *[pic(n, 'weapon_drink', p) for n, p in zip((55, 56, 57, 58), (JAB[0], JAB[1], JAB[1], JAB[0]))],

    '# Unarmed: jab, straight, a spinning roundhouse to finish; jump kick, run and dash attacks',
    frame(60, 'punch', JAB[0], 3, 1, 61, dvx=2, extra=pickup()),
    frame(61, 'punch', JAB[1], 3, 2, 62, extra=punch(CX + 6, GUARD + 12, 40, 26, 22)),
    frame(62, 'punch', JAB[2], 3, 2, 999),
    frame(65, 'punch', STRAIGHT[0], 3, 1, 66, dvx=3, extra=pickup()),
    frame(66, 'punch', STRAIGHT[1], 3, 2, 67, extra=punch(CX + 6, GUARD + 12, 44, 26, 26)),
    frame(67, 'punch', STRAIGHT[2], 3, 2, 999),
    # third hit: Rudolf's sword combo finisher, frame for frame (a light cut, the knockdown cut),
    # then he sheathes the katana with the click
    rudolf_frame(70, IAIDO[0]), rudolf_frame(71, IAIDO[1]), rudolf_frame(72, IAIDO[2]),
    rudolf_frame(73, IAIDO[1]), rudolf_frame(74, IAIDO[2]), rudolf_frame(75, IAIDO[3]),
    rudolf_frame(76, IAIDO[3]), rudolf_frame(77, SHEATHE[2]), rudolf_frame(78, SHEATHE[3]),
    rudolf_frame(79, IDLE[0]),
    frame(80, 'jump_attack', KICK[1], 3, 1, 81, body=False, extra=bdy(*BODY)),
    frame(81, 'jump_attack', KICK[2], 3, 2, 82, extra=punch(CX + 4, GUARD + 30, 48, 30, 42, dvx=6, fall=70, arest=12)),
    frame(82, 'jump_attack', KICK[3], 3, 12, 999, extra=punch(CX + 4, GUARD + 30, 48, 30, 42, dvx=6, fall=70, arest=12)),
    # run attack: Firzen's flying spin kick (firzen.dat 85, 71-75): his timing, speeds, box and
    # knockback; the hop, the turn, the leg out, the landing; damage 75% of Firzen's (55 x 1.10)
    frame(85, 'run_attack', FKICK[0], 3, 1, 86, dvx=9),
    frame(86, 'run_attack', FKICK[1], 3, 1, 87, dvx=7),
    frame(87, 'run_attack', FKICK[2], 3, 1, 88, dvx=7, sound='data\\007.wav'),
    frame(88, 'run_attack', FKICK[3], 3, 6, 89, dvx=4, extra=
          itr(CX - 29, CY - 65, 72, 26, dvx=13, dvy=-6, fall=70, vrest=10, bdefend=60, injury=55)),
    frame(89, 'run_attack', FKICK[4], 3, 2, 94, dvx=7),
    frame(94, 'run_attack', FKICK[5], 3, 2, 999, sound='data\\012.wav'),
    frame(90, 'dash_attack', JKICK[1], 3, 1, 91),
    frame(91, 'dash_attack', JKICK[2], 3, 18, 999, extra=punch(CX + 4, GUARD + 30, 50, 34, 60, dvx=10, fall=70, arest=20)),

    '# Air recovery; the roll is a shadow step: he flickers forward, the shadow stays behind',
    pic(100, 'rowing', JUMP[1]), pic(101, 'rowing', JUMP[2]),
    frame(102, 'rowing', VANISH[0], 6, 1, 103, dvx=STEP_SPEED, sound=CLONE_SND, body=False),
    frame(103, 'rowing', VANISH[1], 6, 1, 104, dvx=STEP_SPEED, body=False, extra=opoint(SHADOW, CX - STEP_SPEED, CY) + roll_pickup()),
    frame(104, 'rowing', VANISH[1], 6, 2, 105, dvx=STEP_SPEED, body=False, extra=opoint(GUST, CX - 10, CY)),
    frame(105, 'rowing', DASH[1], 6, 1, 106, dvx=STOP, body=False, extra=ghost(DASH[1])),
    frame(106, 'rowing', CROUCH[1], 6, 2, 219, body=False),
    frame(107, 'rowing', CROUCH[1], 6, 2, 219, body=False),
    pic(108, 'rowing', CROUCH[0]), pic(109, 'rowing', CROUCH[1]),

    '# Block, picking up, grab and throws, being held',
    pic(110, 'defend', BLOCK[1], HITS), pic(111, 'defend', BLOCK[2], HITS), pic(95, 'dash_defend', BLOCK[1]),
    pic(112, 'broken_defend', BLOCK[0]), pic(113, 'broken_defend', HURT[1]), pic(114, 'broken_defend', BLOCK[0]),
    pic(115, 'picking_light', CROUCH[0]), pic(116, 'picking_heavy', CROUCH[0]), pic(117, 'picking_heavy', CROUCH[1]),
    *[pic(120 + i, 'catching', p) for i, p in enumerate(GRAB)],
    *[pic(232 + i, 'throw_lying_man', GRAB[1 + i]) for i in range(3)],
    *[pic(n, 'picked_caught', p) for n, p in zip(range(130, 145), HURT + (36, 37, 38, 38, 39, 37, 36, 37, 38, 38, 39, 37))],

    '# Hit, knocked down, lying, frozen, burning; jump, dash (afterimages), crouch',
    *[pic(n, 'falling', p) for b in (180, 186) for n, p in zip(range(b, b + 6), FALL[:3] + (FALL[2], FALL[3], JUMP[0]))],
    pic(200, 'ice', ICE[0]), pic(201, 'ice', ICE[1]), pic(202, 'ice', ICE[0]),
    *[pic(203 + i, 'fire', p) for i, p in enumerate(BURN + (BURN[1],))],
    pic(207, 'tired', HURT[2]),
    *[pic(n, 'injured', p) for n, p in zip(range(220, 230), (32, 33, 33, 32, 32, 33, 32, 34, 33, 34))],
    pic(230, 'lying', FALL[3]), pic(231, 'lying', FALL[3]),
    pic(210, 'jump', JUMP[0]), pic(211, 'jump', JUMP[1]), pic(212, 'jump', JUMP[2]),
    pic(213, 'dash', DASH[1], extra=opoint(GUST, CX - 20, CY - 10)),
    pic(214, 'dash', DASH[2], extra=ghost(DASH[2])),
    pic(216, 'dash', DASH[2], extra=ghost(DASH[2])), pic(217, 'dash', DASH[2], extra=ghost(DASH[2])),
    pic(215, 'crouch', CROUCH[0]), pic(218, 'stop_running', CROUCH[1]), pic(219, 'crouch2', CROUCH[0]),

    '# D>A  Draw Cut: grip, a lightning draw; the wave (94) flies ~130 px and lingers 1 s.',
    frame(235, 'draw_cut', IAIDO[0], 3, 2, 236, mp=DRAW_MP),
    frame(236, 'draw_cut', IAIDO[1], 3, 1, 237, sound=DRAW_SND),
    frame(237, 'draw_cut', IAIDO[2], 3, 2, 238, extra=opoint(WAVE, CX + 40, CY - 40) +
          punch(CX, GUARD, 70, 60, 30, dvx=4, fall=30, arest=15)),
    frame(238, 'draw_cut', IAIDO[3], 3, 7, 239),
    frame(239, 'draw_cut', IAIDO[3], 3, 2, 999),

    '# D^A  Void Surge: he drives the blade into the ground and kneels over it, power rising.\n'
    '# Hold A to charge (physics.lua): three levels, each a bigger, harder burst (95); let go\n'
    '# (or after ~2 s at level 3) and it goes off. The shadow bursts with him (objects.lua).',
    frame(245, 'void_surge', STAB[0], 3, 2, 246, mp=SURGE_MP, sound=DRAW_SND),
    frame(246, 'void_surge', STAB[1], 3, 2, 247, sound=DARK_SND),
    frame(247, 'void_surge', AURA[0][0], 3, 4, 248),
    frame(248, 'void_surge', AURA[0][1], 3, 4, 249),
    frame(249, 'void_surge', AURA[1][0], 3, 4, 250, sound=DARK_SND),
    frame(250, 'void_surge', AURA[1][1], 3, 4, 251),
    frame(251, 'void_surge', AURA[2][0], 3, 3, 252, sound=DARK_SND),
    frame(252, 'void_surge', AURA[2][1], 3, 3, 251),
    *[frame(253 + lv, 'surge_burst', STAB[1], 3, 0, 240 + lv, sound=CLICK_SND) for lv in range(3)],
    *[frame(240 + lv, 'surge_burst', STAB[1], 3, 2, 256, extra=opoint(BURST, CX + 10, CY, action=BURST_LEVEL[lv]))
      for lv in range(3)],
    frame(256, 'surge_burst', STAB[2], 3, 6, 257),
    frame(257, 'surge_burst', CROUCH[1], 3, 3, 999),

    '# DvA  Severed Space: the blade flashes out, he sheathes it slowly; on the click the\n'
    '# sphere of cuts (96) opens on the nearest enemy ahead (objects.lua), and at his shadow.',
    frame(260, 'severed_space', IAIDO[0], 3, 3, 261, mp=SPACE_MP),
    frame(261, 'severed_space', IAIDO[2], 3, 1, 262, sound=DRAW_SND),
    frame(262, 'severed_space', SHEATHE[1], 3, 4, 263),
    frame(263, 'severed_space', SHEATHE[2], 3, 4, 264),
    frame(264, 'severed_space', SHEATHE[3], 3, 2, 265, sound=CLICK_SND, extra=opoint(SPHERE, CX + 150, CY)),
    frame(265, 'severed_space', SHEATHE[3], 3, 10, 999),

    '# D>J  Shadow Rush: a long ground dash that cuts through at the end (Rudolf\'s sword sounds);\n'
    '# the shadow stays where he started.',
    # (an opoint on the first frame of a move never fires: the move is entered by input, and only
    # frames reached by 'next' spawn. Hence the shadow on 274, the burst on 240-242.)
    frame(273, 'shadow_rush', DASH[0], 3, 1, 274, mp=RUSH_MP, sound=LEAP_SND),
    frame(274, 'shadow_rush', DASH[1], 3, 1, 275, dvx=RUSH_SPEED, body=False, extra=opoint(SHADOW, CX, CY)),
    frame(275, 'shadow_rush', DASH[1], 3, 1, 276, dvx=RUSH_SPEED, body=False, extra=opoint(GUST, CX - 20, CY - 10) +
          punch(CX - 40, GUARD, 100, 70, 45, dvx=10, dvy=-5, fall=70, arest=15)),
    frame(276, 'shadow_rush', DASH[2], 3, 1, 277, dvx=RUSH_SPEED, extra=ghost(DASH[2]) +
          punch(CX - 40, GUARD, 100, 70, 45, dvx=10, dvy=-5, fall=70, arest=15)),
    frame(277, 'shadow_rush', IAIDO[2], 3, 2, 278, dvx=8, sound=DRAW_SND, extra=ghost(IAIDO[2]) +
          punch(CX - 20, GUARD, 90, 70, 45, dvx=10, dvy=-5, fall=70, arest=15)),
    frame(278, 'shadow_rush', IAIDO[3], 3, 2, 279, dvx=STOP, extra=ghost(IAIDO[3])),
    frame(279, 'shadow_rush', IAIDO[3], 3, 9, 999, extra=opoint(GUST, CX - 150, CY - 30, action=RIFT)),

    '# DvJ  Phantom Flurry: a lunging combo of cuts, each with its slash drawn in light (k_gust\n'
    '# actions 60/70/80), and a last cross cut (action 90, it carries the knockdown) - which the\n'
    '# shadow throws too, where it stands (objects.lua).',
    frame(290, 'phantom_flurry', FLURRY[0], 3, 1, 291, mp=BLADES_MP),
    frame(291, 'phantom_flurry', FLURRY[1], 3, 1, 292, dvx=5, sound=DRAW_SND,
          extra=opoint(GUST, CX + 40, CY - 40, action=SLASH_H) + flurry_cut()),
    frame(292, 'phantom_flurry', FLURRY[2], 3, 1, 293, dvx=2),
    frame(293, 'phantom_flurry', FLURRY[3], 3, 1, 294, dvx=4, sound=SWISH,
          extra=opoint(GUST, CX + 40, CY - 44, action=SLASH_UP) + flurry_cut()),
    frame(294, 'phantom_flurry', FLURRY[4], 3, 1, 295, dvx=2),
    frame(295, 'phantom_flurry', FLURRY[5], 3, 1, 296, dvx=4, sound=DRAW_SND,
          extra=opoint(GUST, CX + 40, CY - 40, action=SLASH_DOWN) + flurry_cut()),
    frame(296, 'phantom_flurry', FLURRY[6], 3, 1, 297, dvx=2),
    frame(297, 'phantom_flurry', FLURRY[7], 3, 2, 298, dvx=3, sound=DRAW_SND,
          extra=opoint(GUST, CX + 46, CY - 40, action=SLASH_X)),
    frame(298, 'phantom_flurry', FLURRY[7], 3, 5, 299, dvx=STOP),
    frame(299, 'phantom_flurry', SHEATHE[3], 3, 6, 999, sound=CLICK_SND),

    '# DJA  Swap: he and his shadow trade places in a dark flash (needs a shadow: control.lua).',
    frame(300, 'shadow_swap', CROUCH[0], 3, 1, 301, mp=SWAP_MP),
    frame(301, 'shadow_swap', VANISH[2], 3, 1, 302, sound=DARK_SND, body=False, extra=opoint(GUST, CX, CY, action=FLASH)),
    frame(302, 'shadow_swap', VANISH[3], 3, 2, 303, body=False),
    frame(303, 'shadow_swap', VANISH[1], 3, 2, 304),
    frame(304, 'shadow_swap', CROUCH[1], 3, 3, 999),
]


def header():
    w, h, rows = CELL
    lines = ['<bmp_begin>', 'name: Kries', 'head: mods/darthnox/kries_f.bmp', 'small: mods/darthnox/kries_s.bmp',
             f'file(0-{rows * 4 - 1}): mods/darthnox/kries.bmp', f'w: {w}  h: {h}  row: 4  col: {rows}']
    lines += [f'{k} {v:.6f}' if isinstance(v, float) else f'{k} {v}' for k, v in MOVEMENT]
    lines += ['<bmp_end>', '', '# Generated by tools/make_kries.py: edit that, not this file.', '']
    return '\n'.join(lines)


def obj_header(name, files, sound='data\\020.wav'):
    return '\n'.join(['<bmp_begin>', *files, f'weapon_hit_sound: {sound}', f'weapon_drop_sound: {sound}',
                      f'weapon_broken_sound: {sound}', '<bmp_end>', '', f'# {name}',
                      '# Generated by tools/make_kries.py.', ''])


def obj_frame(n, name, picture, state, wait, nxt, c, dvx=0, extra='', sound=None, drain=0, gone=0):
    """drain: hp the object loses per frame (hit_a); at 0 hp it goes to frame gone (hit_d)."""
    s = f'  sound: {sound}' if sound else ''
    return (f'<frame> {n} {name}\n   pic: {picture}  state: {state}  wait: {wait}  next: {nxt}  dvx: {dvx}  dvy: 0'
            f'  centerx: {c[0]}  centery: {c[1]}  hit_a: {drain}  hit_d: {gone}  hit_j: 0{s}\n{extra}<frame_end>\n')


def gone_frames(picture, c):
    """Where the engine sends a ball (hit, rebound, vanish, ...): it fades away."""
    return [obj_frame(b, 'gone', picture, st, 1, 1000, c) for b, st in ((10, 3001), (20, 3002), (30, 3003), (40, 3004))]


# --- the shadow (93): his silhouette in blue-black smoke, standing where he left -----------
# pictures (make_kries_fx.py): 0-3 idle smoke, 4 blade in the ground, 5 sheathe, 6 summon, 7-9 fading
SHADOW_C = (CX, CY)
SHADOW_IDLE, SHADOW_STAB, SHADOW_SHEATHE, SHADOW_SUMMON, SHADOW_GONE = 0, 50, 60, 70, 80
SHADOW_LIFE = 15                         # x 4 ticks = 2 s (the user, 2026-12-06)


def shadow_object():
    out = [obj_header("Kries's shadow: lives 2 s, or until he makes a new one (objects.lua).",
                      ['file(0-11): mods/darthnox/k_shadow.bmp  w: 120  h: 96  row: 4  col: 3'], sound=CLONE_SND)]
    # lives 2 s: 15 frames of 4 ticks (the smoke cycling 1-3), then fades; a pose (when it copies
    # a move) holds 15 ticks and fades too
    out += [obj_frame(k, 'shadow', k if k < 4 else 1 + (k - 4) % 3, 3005, 3, k + 1 if k < SHADOW_LIFE - 1 else SHADOW_GONE,
                      SHADOW_C) for k in range(SHADOW_LIFE)]
    for base, p in ((SHADOW_STAB, 4), (SHADOW_SHEATHE, 5), (SHADOW_SUMMON, 6)):
        out += [obj_frame(base, 'shadow_act', p, 3005, 14, SHADOW_GONE, SHADOW_C)]
    out += [obj_frame(SHADOW_GONE + k, 'shadow_gone', 7 + k, 3005, 2, SHADOW_GONE + k + 1 if k < 2 else 1000,
                      SHADOW_C) for k in range(3)]
    return '\n'.join(out)


# --- afterimages (98) and the gust / dark flash (99): no hit boxes ---------------------------
def ghost_object():
    out = [obj_header("Kries's afterimages: one action per source picture, three fading frames each.",
                      [f'file(0-{len(GHOST_SRC) * 3 - 1}): mods/darthnox/k_ghost.bmp  w: 120  h: 96  row: 9  '
                       f'col: {-(-len(GHOST_SRC) * 3 // 9)}'])]
    for i, _ in enumerate(GHOST_SRC):
        out += [obj_frame(i * 3 + k, 'ghost', i * 3 + k, 3005, 1, i * 3 + k + 1 if k < 2 else 1000, (CX, CY))
                for k in range(3)]
    return '\n'.join(out)


GUST_C = (120, 70)


def gust_object():
    out = [obj_header("Kries's wind gust (dashes), dark flash (swap) and the rift of Shadow Rush.",
                      ['file(0-9): mods/darthnox/k_gust.bmp  w: 160  h: 100  row: 5  col: 2',
                       'file(10-17): mods/darthnox/k_rift.bmp  w: 300  h: 60  row: 4  col: 2',
                       'file(18-33): mods/darthnox/k_slash.bmp  w: 160  h: 120  row: 4  col: 4'])]
    out += [obj_frame(k, 'gust', k, 3005, 1, k + 1 if k < 4 else 1000, GUST_C) for k in range(5)]
    out += [obj_frame(FLASH + k, 'flash', 5 + k, 3005, 1, FLASH + k + 1 if k < 4 else 1000, (80, 85))
            for k in range(5)]
    # the rift: a hairline hangs along his path, then tears open and cuts everyone on it
    rift_hit = itr(10, 4, 280, 52, dvx=4, dvy=-9, fall=70, vrest=30, bdefend=100, injury=50, zwidth=22)
    waits = (5, 1, 1, 2, 2, 1, 1, 1)
    for k, w in enumerate(waits):
        out.append(obj_frame(RIFT + k, 'rift', 10 + k, 3006, w, RIFT + k + 1 if k < len(waits) - 1 else 1000, RIFT_C,
                             extra=rift_hit if k in (2, 3) else '',
                             sound=DRAW_SND if k == 2 else 'data\\089.wav' if k == 3 else None))
    # Phantom Flurry's cuts: a flash, the full arc, a fade (pictures 18-26); the cross cut (27-31)
    for base, first in ((SLASH_H, 18), (SLASH_UP, 21), (SLASH_DOWN, 24)):
        out += [obj_frame(base + k, 'slash', first + k, 3005, 1, base + k + 1 if k < 2 else 1000, SLASH_C)
                for k in range(3)]
    x_hit = itr(20, 10, 120, 100, dvx=8, dvy=-8, fall=70, vrest=20, bdefend=100, injury=40, zwidth=22)
    for k, w in enumerate((1, 2, 2, 1, 1)):
        out.append(obj_frame(SLASH_X + k, 'cross', 27 + k, 3006, w, SLASH_X + k + 1 if k < 4 else 1000, SLASH_C,
                             extra=x_hit if k in (1, 2) else '', sound='data\\089.wav' if k == 1 else None))
    return '\n'.join(out)


# --- D>A wave (94): flies ~130 px, then hangs 1 s, a cut every 7 ticks, no knockdown -------
WAVE_C = (60, 60)                       # the crescent's body runs from here forward ~130 px
WAVE_HIT = itr(58, 33, 70, 54, dvx=2, fall=6, vrest=7, bdefend=12, injury=14, zwidth=14)


def wave_object():
    out = [obj_header("Kries's Draw Cut wave (D>A): flies, then hangs a second; many cuts, no knockdown.",
                      ['file(0-11): mods/darthnox/k_wave.bmp  w: 200  h: 120  row: 4  col: 3'])]
    out += [obj_frame(k, 'wave', k, 3006, 1, k + 1, WAVE_C, dvx=12, extra=WAVE_HIT) for k in range(4)]    # ~100 px
    out += [obj_frame(4 + k, 'wave', 4 + (k % 4), 3006, 2, 5 + k, WAVE_C, dvx=STOP if k == 0 else 0, extra=WAVE_HIT)
            for k in range(10)]  # 30 ticks, still
    out += [obj_frame(14 + k, 'wave_fade', 8 + k, 3006, 1, 15 + k if k < 2 else 1000, WAVE_C) for k in range(3)]
    return '\n'.join(out)


# --- D^A Void Surge burst (95): a ring of void and blue light bursting out along the ground;
# level 1, 2, 3 (actions 0, 50, 100): radius 55 / 95 / 150 px, hit 35 / 55 / 85, all knock down.
BURST_C = (160, 170)
BURST_SIZE = ((55, 35, -7), (95, 55, -10), (150, 85, -13))   # radius, injury, lift


def burst_object():
    out = [obj_header("Kries's Void Surge burst (D^A): three sizes.",
                      ['file(0-17): mods/darthnox/k_burst.bmp  w: 320  h: 220  row: 3  col: 6'], sound=DARK_SND)]
    for lv, (r, injury, lift) in enumerate(BURST_SIZE):
        base = BURST_LEVEL[lv]
        hit = itr(BURST_C[0] - r, BURST_C[1] - int(r * 0.9), 2 * r, int(r * 0.9) + 10, dvx=8, dvy=lift, fall=70,
                  vrest=20, bdefend=100, injury=injury, zwidth=int(r * 0.45))
        for k in range(6):
            out.append(obj_frame(base + k, 'burst', lv * 6 + k, 3006, 1 if k < 4 else 2,
                                 base + k + 1 if k < 5 else 1000, BURST_C, extra=hit if 1 <= k <= 2 else ''))
    return '\n'.join(out)


# --- DvA sphere of cuts (96): opens on the enemy, 8 cuts, a final one that knocks down -------
SPHERE_C = (80, 130)
SPHERE_CUT = itr(10, 30, 140, 120, dvx=0, fall=4, vrest=3, bdefend=16, injury=8, zwidth=30)
SPHERE_END = itr(0, 20, 160, 140, dvx=4, dvy=-10, fall=70, vrest=20, bdefend=100, injury=45, zwidth=34)


def sphere_object():
    out = [obj_header("Kries's Severed Space (DvA): a sphere of cuts on the enemy.",
                      ['file(0-11): mods/darthnox/k_sphere.bmp  w: 160  h: 160  row: 4  col: 3'], sound=DRAW_SND)]
    out += [obj_frame(0, 'open', 0, 3006, 1, 1, SPHERE_C), obj_frame(1, 'open', 1, 3006, 1, 2, SPHERE_C)]
    out += [obj_frame(2 + k, 'cuts', 2 + k % 4, 3006, 2, 3 + k, SPHERE_C, extra=SPHERE_CUT,
                      sound=DRAW_SND if k % 3 == 0 else None) for k in range(9)]
    out += [obj_frame(11, 'final', 6, 3006, 2, 12, SPHERE_C, extra=SPHERE_END, sound='data\\089.wav')]
    out += [obj_frame(12 + k, 'shatter', 7 + k, 3006, 2, 13 + k if k < 3 else 1000, SPHERE_C) for k in range(4)]
    return '\n'.join(out)


# --- DvJ phantom blade (97): appears, hovers, flies; breaks on a hit ---------------------------
BLADE_C = (48, 16)
BLADE_SPEED = 20
BLADE_DRAIN = 16                        # hp lost per flying frame: gone after ~30 frames, ~600 px
BLADE_HIT = itr(8, 2, 84, 28, dvx=6, fall=30, vrest=0, arest=0, bdefend=16, injury=24, zwidth=14)


def blade_object():
    out = [obj_header("Kries's phantom blade (DvJ).",
                      ['file(0-8): mods/darthnox/k_blade.bmp  w: 96  h: 32  row: 3  col: 3'], sound='data\\094.wav')]
    out += [obj_frame(0, 'appear', 0, 3005, 2, 1, BLADE_C), obj_frame(1, 'appear', 1, 3005, 2, 2, BLADE_C)]
    out += [obj_frame(2 + k, 'hover', 2 + k % 2, 3005, 2, 3 + k, BLADE_C) for k in range(3)]
    # flying ball frames must stay below 10 (10/20/30/40 are where a hit, rebound or vanish sends it)
    out += [obj_frame(5 + k, 'fly', 4 + k % 2, 3000, 1, 6 + k if k < 4 else 6, BLADE_C, dvx=BLADE_SPEED,
                      extra=BLADE_HIT, sound=SWISH if k == 0 else None, drain=BLADE_DRAIN, gone=30) for k in range(5)]
    out += [obj_frame(b + k, 'break', 6 + k, st, 1, b + k + 1 if k < 2 else 1000, BLADE_C)
            for b, st in ((10, 3001), (20, 3002), (30, 3003), (40, 3004)) for k in range(3)]
    return '\n'.join(out)


def main(assets, lf2):
    files = {'kries.txt': header() + '\n' + '\n'.join(FRAMES), 'k_shadow.txt': shadow_object(),
             'k_ghost.txt': ghost_object(), 'k_gust.txt': gust_object(), 'k_wave.txt': wave_object(),
             'k_burst.txt': burst_object(), 'k_sphere.txt': sphere_object(), 'k_blade.txt': blade_object()}
    for name, text in files.items():
        with open(os.path.join(assets, name), 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
    print('wrote', ', '.join(files))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
