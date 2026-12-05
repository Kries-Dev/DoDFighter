#!/usr/bin/env python3
"""Write J4Jc3's data files: j4jc3.txt and his objects.

    python tools/make_j4jc3.py mods/darthnox/assets LF2_TXT_DIR

LF2_TXT_DIR holds decrypted LF2 data (weapon0.txt, firen_flame.txt): the hammer
copies the stick's frames, the fire breath copies Firen's breath flames.

J4Jc3 (record 88): a short, bulky bald man in a purple pimp suit with gold-framed
sunglasses. Slower than everyone, hits harder (+15%, object_data.lua) and takes
15% less damage (match.lua DEFENCE). Generic mechanics from Mark (32).

  D>A  headbutt dash: he charges head first (like Mark's body slam), knocks down
  DvA  lightning: fist to the sky, then a bolt (j4_bolt, object 90) strikes the
       ground ahead of him after a short warning crackle; it launches everyone
       around the impact (zwidth: depth too)
  D^A  giant swing: a command grab (catches anyone, even blocking); he spins
       them around twice and hurls them away (they hit whoever they land on)
  D>J  fire breath: one big breath (Firen's flames, 35% larger, object 91)
  DvJ  pimp hammer: conjures his hammer into his hand (object 89, a light weapon
       built on LF2's stick: same 200 hp, but heavy hits that knock down, with the
       stone's thud)
  DJA  power charge: 1 s in a purple aura, costs 50 HP, then calls an ally Jack
       (LF2's Jack, 33) with 150 HP (objects.lua sets the HP)

Art: AutoSprite character "J4Jc3" (cmxayfidt00xehm3fijjps6hl), every clip from his
"Idle Lock" pose (cmxaygxkp00ugz2shluridasp), cut and scaled (0.311) in the
browser, sheet built by tools/make_j4jc3_sheet.py; effects by tools/make_j4jc3_fx.py.
Edit the tables and re-run; the whole of j4jc3.txt is generated.
"""
import math
import os, re, sys

if __name__ == '__main__' and len(sys.argv) != 3:
    sys.exit(__doc__)

ABSOLUTE = 550
CX, CY = 60, 92
CELL = (120, 96, 25)
BODY = (CX - 21, CY - 74, 42, 74)

# Sheet pictures (row * 4 + column), see make_j4jc3_sheet.py
IDLE, WALK, RUN = (0, 1, 2, 3), (4, 5, 6, 7), (8, 9, 10, 11)
JAB, HOOK, UPPER = (12, 13, 14), (16, 17, 18), (20, 21, 22)
JUMP, STOMP, HURT = (24, 25, 26), (28, 29, 30), (32, 33, 34)
FALL, BLOCK, ROLL = (36, 37, 38, 39), (40, 41, 42), (44, 45, 46, 47)
GRAB, TOSS, HEAD = (48, 49, 50, 51), (52, 53, 54), (56, 57, 58)
LIGHT, SWING, BREATH = (60, 61, 62), (64, 65, 66, 67), (68, 69, 70)
SUMMON, OVER, CHARGE = (72, 73, 74), (76, 77, 78), (80, 81, 82)
AURA, ICE, BURN = (84, 85, 86, 87), (88, 89), (92, 93, 94)
KICK = (96, 97, 98)                     # jump kick (AutoSprite "jump kick" 5/8/12)
PUNCH_DAMAGE = 0.5                       # the punch combo was too strong (user, 2026-12-05)

DUST = 204                               # LF2's henry_wind: Monk's palm dust
HAMMER, BOLT, FIRE = 89, 90, 91          # his objects (catalog.lua)
JACK = 33                                # LF2's Jack, the ally
HEADBUTT_MP, BOLT_MP, SWING_MP, FIRE_MP, HAMMER_MP = 60, 100, 75, 100, 100
SUMMON_COST = 10000                      # mp field: 10000 = 100 HP, 0 MP (hp_radix 1000, hp_unit 10)
HEADBUTT_SPEED = 12
GRAB_REACH_UP = 160                      # giant swing grab box reaches this high: jumping and launched foes too
BOLT_AHEAD = 110                         # px in front of him

THUD = 'data\\010.wav'                   # the stone's thud
SWISH = 'data\\008.wav'
CHARGE_SND = 'data\\018.wav'             # Julian's charge-up
CLONE_SND = 'data\\062.wav'              # Rudolf's clone puff
HAMMER_SND = 'data\\074.wav'             # Freeze's sword conjure
BOLT_SND = 'data\\089.wav'               # the big blast

MOVEMENT = [                             # slow and heavy (Mark: walk 4.4, run 9.0)
    ('walking_frame_rate', 3), ('walking_speed', 3.6), ('walking_speedz', 1.9),
    ('running_frame_rate', 3), ('running_speed', 7.6), ('running_speedz', 1.2),
    ('heavy_walking_speed', 3.4), ('heavy_walking_speedz', 1.8),
    ('heavy_running_speed', 7.0), ('heavy_running_speedz', 1.1),
    ('jump_height', -12.5), ('jump_distance', 6.5), ('jump_distancez', 2.5),
    ('dash_height', -9.5), ('dash_distance', 12.0), ('dash_distancez', 3.2),
    ('rowing_height', -2.0), ('rowing_distance', 4.5),
]

HITS = dict(Fa=235, Ua=270, Da=260, Fj=290, Uj=0, Dj=300, ja=310)


def itr(x, y, w, h, dvx=0, dvy=0, fall=0, vrest=0, arest=0, bdefend=0, injury=0, effect=0, kind=0, zwidth=0):
    z = f'  zwidth: {zwidth}' if zwidth else ''
    return (f'   itr:\n      kind: {kind}  x: {x}  y: {y}  w: {w}  h: {h}  dvx: {dvx}  dvy: {dvy}  fall: {fall}'
            f'  vrest: {vrest}  arest: {arest}  bdefend: {bdefend}  injury: {injury}  effect: {effect}{z}\n   itr_end:\n')


def bdy(x, y, w, h):
    return f'   bdy:\n      kind: 0  x: {x}  y: {y}  w: {w}  h: {h}\n   bdy_end:\n'


def frame(n, name, pic, state, wait, nxt, dvx=0, dvy=0, mp=0, body=True, extra='', hits=None, sound=None):
    head = (f'   pic: {pic}  state: {state}  wait: {wait}  next: {nxt}  dvx: {dvx}  dvy: {dvy}  dvz: 0'
            f'  centerx: {CX}  centery: {CY}')
    if mp:
        head += f'  mp: {mp}'
    if sound:
        head += f'  sound: {sound}'
    if hits:
        head += '  ' + '  '.join(f'hit_{k}: {v}' for k, v in hits.items())
    return f'<frame> {n} {name}\n{head}\n{extra}{bdy(*BODY) if body else ""}<frame_end>\n'


def pic(n, name, picture, hits=None):
    """Picture-only frame: Mark's mechanics, our picture (name must be Mark's)."""
    return frame(n, name, picture, 0, 0, 0, body=False, hits=hits)


def dust():
    """Monk's shockwave-palm dust (stock henry_wind, action 20: the sandy burst, no hit box),
    kicked up behind his feet and drifting back, as Monk spawns it."""
    return opoint(DUST, CX - 16, CY - 36, action=20, facing=1).replace('dvx: 0', 'dvx: -3')


def opoint(oid, x, y, action=0, kind=1, facing=0):
    return f'   opoint:\n      kind: {kind}  x: {x}  y: {y}  action: {action}  dvx: 0  dvy: 0  oid: {oid}  facing: {facing}\n   opoint_end:\n'


def catch(x, y, w, h, catching, caught):
    # fall 70: the engine skips weak attacks (fall < 41) on victims who are falling, so a
    # fall-0 grab could never take someone knocked into the air
    return (f'   itr:\n      kind: 3  x: {x}  y: {y}  w: {w}  h: {h}  dvx: 0  dvy: 0  fall: 70  vrest: 7  arest: 0'
            f'  bdefend: 0  injury: 0  effect: 0  catchingact: {catching} {catching}  caughtact: {caught} {caught}\n   itr_end:\n')


def cpoint(x, y, vaction, injury=0, throwvx=0, throwvy=0, throwinjury=0, cover=10):
    return (f'   cpoint:\n      kind: 1  x: {x}  y: {y}  injury: {injury}  vaction: {vaction}  aaction: 0  jaction: 0'
            f'  taction: 0  throwvx: {throwvx}  throwvy: {throwvy}  throwvz: 0  hurtable: 0  throwinjury: {throwinjury}'
            f'  decrease: 0  dircontrol: 0  cover: {cover}\n   cpoint_end:\n')


MARK_TXT = None                         # set in main(): decrypted mark.txt
COORD = re.compile(r'\b(x|y): (-?\d+)')


def mark_frame(n, picture, injury=1.0):
    """Mark's frame n whole (boxes, points, timing), with our picture and centre: boxes and
    points move by the difference of the centres; attack boxes do `injury` times the damage."""
    global MARK_TXT
    if MARK_TXT is None:   # FRAMES is built on import: the LF2 text folder is the 2nd argument
        MARK_TXT = open(os.path.join(sys.argv[2], 'mark.txt'), encoding='latin-1').read()
    m = re.search(rf'<frame> {n} (\S+)\n(.*?)<frame_end>', MARK_TXT, flags=re.S)
    name, body = m.group(1), m.group(2)
    mcx, mcy = map(int, re.search(r'centerx: (\d+)  centery: (\d+)', body).groups())
    dx, dy = CX - mcx, CY - mcy
    lines = []
    for line in body.splitlines():
        if line.lstrip().startswith('pic:'):
            line = re.sub(r'pic: \d+', f'pic: {picture}', line)
            line = re.sub(r'centerx: \d+  centery: \d+', f'centerx: {CX}  centery: {CY}', line)
        elif 'x:' in line and 'y:' in line:
            line = COORD.sub(lambda c: f'{c.group(1)}: {int(c.group(2)) + (dx if c.group(1) == "x" else dy)}', line)
            line = re.sub(r'injury: (\d+)', lambda i: f'injury: {round(int(i.group(1)) * injury)}', line)
        lines.append(line)
    return f'<frame> {n} {name}\n' + '\n'.join(lines) + '\n<frame_end>\n'


KICK_LAUNCH = -15                        # Mark's jump kick lifts by dvy -9: his launches higher


def kick(n, picture):
    """Mark's jump kick frame n with our picture, launching higher."""
    return re.sub(r'dvy: -9 ', f'dvy: {KICK_LAUNCH} ', mark_frame(n, picture))


def wpoint(x, y, act, attacking=0, cover=0):
    return (f'   wpoint:\n      kind: 1  x: {x}  y: {y}  weaponact: {act}  attacking: {attacking}  cover: {cover}  dvx: 0  dvy: 0  dvz: 0\n'
            '   wpoint_end:\n')


# How he carries the hammer between swings. j4_hammer.txt 36 is the hammer tilted back 30
# degrees, gripped low on the shaft, drawn over him (cover 0) so the shaft visibly runs into his
# back fist at his hip, then up past his back shoulder to the head behind him. (Drawn behind him,
# the shaft vanished behind his arm and the hammer looked loose: in-game screenshot 2026-12-06.)
# BACK_HAND is that fist per sheet picture (cell coordinates, he faces right on the sheet).
# Blocking he raises it in front of him in both fists (37: upright, gripped mid-shaft).
CARRY, GUARD = 36, 37
BACK_HAND = {0: (42, 66), 1: (42, 66), 2: (42, 66), 3: (42, 66),
             4: (31, 62), 5: (47, 62), 6: (31, 64), 7: (43, 59),
             8: (29, 58), 9: (46, 56), 10: (29, 52), 11: (46, 54),
             24: (37, 62), 25: (33, 48), 26: (33, 48)}
GUARD_HAND = (82, 44)


def cane_pic(n, name, picture, hand, hits=None):
    if hand == 'block':
        point = wpoint(*GUARD_HAND, GUARD, cover=1)
    else:
        point = wpoint(*BACK_HAND[picture], CARRY)
    return frame(n, name, picture, 0, 0, 0, body=False, hits=hits, extra=point)


# The two-handed overhead slam: (picture, hand point, hammer frame) per pose. Hammer frames
# 20 + k are the hammer turned k x 22.5 degrees forward (20 upright, 24 level out front,
# 26 head down in front, 34 leaning back over his shoulder).
SLAM_BACK = (OVER[0], (37, 22), 34)       # back fist raised by his head, hammer leaning back
SLAM_TOP = (STOMP[0], (72, 19), 20)       # both fists over his head, hammer straight up
SLAM_DOWN = (TOSS[2], (88, 44), 24)       # arms out front, hammer level: coming down
SLAM_HIT = (STOMP[2], (82, 60), 26)       # squatting, fists low in front, head on the ground


def slam_frame(n, name, pose, wait, nxt, attacking=0, **kw):
    picture, hand, act = pose
    return frame(n, name, picture, 3, wait, nxt, extra=wpoint(*hand, act, attacking), **kw)


def swing(first, name, attacking, waits, end_next=999, run=False):
    """A slow two-handed overhead slam (his own frames): back, over his head, down, the
    impact with the head on the ground, a heavy recovery.
    attacking selects the weapon's strength entry (1 normal, 2 jump, 3 run, 4 dash)."""
    w_back, w_top, w_down, w_hit, w_end = waits
    return [
        slam_frame(first, name, SLAM_BACK, w_back, first + 1, dvx=4 if run else 0),
        slam_frame(first + 1, name, SLAM_TOP, w_top, first + 2),
        slam_frame(first + 2, name, SLAM_DOWN, w_down, first + 3, attacking, sound=SWISH),
        slam_frame(first + 3, name, SLAM_HIT, w_hit, first + 4, attacking),
        slam_frame(first + 4, name, SLAM_HIT, w_end, end_next),
    ]


def head_box():   # the bald head out front, chest high
    return itr(CX + 2, CY - 80, 46, 56, dvx=14, dvy=-6, fall=70, vrest=20, bdefend=60, injury=60)


# Giant swing: where the victim hangs as he spins (x, y, their pose, drawn in front/behind)
SPIN = [(CX + 40, CY - 34, 134, 10), (CX + 12, CY - 52, 136, 11), (CX - 40, CY - 34, 134, 11), (CX + 12, CY - 46, 136, 10)]

FRAMES = [
    '# Standing, walking, running (inputs live on standing, walking and defend)',
    *[cane_pic(n, 'standing', IDLE[n], 'idle', HITS) for n in range(4)],
    *[cane_pic(5 + i, 'walking', WALK[i], 'walk', HITS) for i in range(4)],
    cane_pic(9, 'running', RUN[0], 'run'), cane_pic(10, 'running', RUN[1], 'run'), cane_pic(11, 'running', RUN[2], 'run'),
    *[pic(n, 'heavy_obj_walk', SUMMON[0]) for n in (12, 13, 14, 15)],
    *[pic(n, 'heavy_obj_run', SUMMON[0]) for n in (16, 17, 18)],
    pic(19, 'heavy_stop_run', SUMMON[0]),

    '# Swinging an item (the hammer above all): a big, slow overhead chop, ~0.8 s',
    *swing(20, 'normal_weapon_atck', 1, (5, 5, 1, 3, 8)),
    *swing(25, 'normal_weapon_atck', 1, (5, 5, 1, 3, 8)),
    *swing(30, 'jump_weapon_atck', 2, (3, 3, 1, 2, 4)),
    *swing(40, 'dash_weapon_atck', 4, (3, 3, 1, 2, 6)),
    slam_frame(35, 'run_weapon_atck', SLAM_TOP, 4, 36, dvx=6),
    slam_frame(36, 'run_weapon_atck', SLAM_DOWN, 1, 37, 3, dvx=4, sound=SWISH),
    slam_frame(37, 'run_weapon_atck', SLAM_HIT, 8, 999, 3),
    *[pic(n, name, p) for n, name, p in ((45, 'light_weapon_thw', TOSS[0]), (46, 'light_weapon_thw', TOSS[1]),
                                         (47, 'light_weapon_thw', TOSS[2]), (50, 'heavy_weapon_thw', TOSS[0]),
                                         (51, 'heavy_weapon_thw', TOSS[1]), (52, 'sky_lgt_wp_thw', TOSS[0]),
                                         (53, 'sky_lgt_wp_thw', TOSS[1]), (54, 'sky_lgt_wp_thw', TOSS[2]))],
    *[pic(n, 'weapon_drink', p) for n, p in zip((55, 56, 57, 58), (JAB[0], JAB[1], JAB[1], JAB[0]))],

    '# Punch combo and run attack: Mark\'s own frames at PUNCH_DAMAGE (the +15% still applies),\n'
    '# the third hit (super punch) is his uppercut; jump/dash attack = Mark\'s kick.',
    mark_frame(60, JAB[0], PUNCH_DAMAGE), mark_frame(61, JAB[1], PUNCH_DAMAGE),
    mark_frame(65, HOOK[0], PUNCH_DAMAGE), mark_frame(66, HOOK[1], PUNCH_DAMAGE),
    mark_frame(70, UPPER[0], PUNCH_DAMAGE), mark_frame(71, UPPER[1], PUNCH_DAMAGE),
    mark_frame(72, UPPER[2], PUNCH_DAMAGE), mark_frame(73, UPPER[2], PUNCH_DAMAGE), mark_frame(74, IDLE[0], PUNCH_DAMAGE),
    *[mark_frame(n, p, PUNCH_DAMAGE) for n, p in zip(range(85, 90), (HEAD[0], HEAD[1], HEAD[2], HEAD[2], HEAD[0]))],
    mark_frame(80, KICK[0]), kick(81, KICK[1]), kick(82, KICK[2]),
    pic(90, 'dash_attack', KICK[1]), pic(91, 'dash_attack', KICK[2]),

    '# Roll, block, picking up, grab and jab, throws, being held',
    *[pic(n, 'rowing', p) for n, p in zip(range(100, 110), (ROLL[1], ROLL[2], ROLL[0], ROLL[1], ROLL[2], ROLL[3],
                                                            ROLL[0], ROLL[3], ROLL[1], ROLL[3]))],
    cane_pic(110, 'defend', BLOCK[1], 'block', HITS), cane_pic(111, 'defend', BLOCK[2], 'block', HITS), pic(95, 'dash_defend', BLOCK[1]),
    pic(112, 'broken_defend', BLOCK[0]), pic(113, 'broken_defend', HURT[1]), pic(114, 'broken_defend', BLOCK[0]),
    pic(115, 'picking_light', JUMP[0]), pic(116, 'picking_heavy', JUMP[0]), pic(117, 'picking_heavy', SUMMON[0]),
    *[pic(120 + i, 'catching', p) for i, p in enumerate(GRAB + (GRAB[3],))],
    *[pic(232 + i, 'throw_lying_man', TOSS[i]) for i in range(3)],
    *[pic(n, 'picked_caught', p) for n, p in zip(range(130, 145), HURT + (36, 37, 38, 38, 39, 37, 36, 37, 38, 38, 39, 37))],

    '# Hit, knocked down, lying, frozen, burning; jump, dash, crouch',
    *[pic(n, 'falling', p) for base in (180, 186) for n, p in zip(range(base, base + 6), FALL[:3] + (FALL[2], FALL[3], JUMP[0]))],
    pic(200, 'ice', ICE[0]), pic(201, 'ice', ICE[1]), pic(202, 'ice', ICE[0]),
    *[pic(203 + i, 'fire', p) for i, p in enumerate(BURN + (BURN[1],))],
    pic(207, 'tired', HURT[2]),
    *[pic(n, 'injured', p) for n, p in zip(range(220, 230), (32, 33, 33, 32, 32, 33, 32, 34, 33, 34))],
    pic(230, 'lying', FALL[3]), pic(231, 'lying', FALL[3]),
    cane_pic(210, 'jump', JUMP[0], 'jump'), cane_pic(211, 'jump', JUMP[1], 'jump'), cane_pic(212, 'jump', JUMP[2], 'jump'),
    cane_pic(213, 'dash', JUMP[2], 'jump'), cane_pic(214, 'dash', JUMP[2], 'jump'),
    cane_pic(215, 'crouch', JUMP[0], 'jump'), cane_pic(218, 'stop_running', JUMP[0], 'jump'), cane_pic(219, 'crouch2', JUMP[0], 'jump'),

    '# D>A  Headbutt dash: head lowered, he charges ~145 px; the head hits and knocks down.',
    frame(235, 'headbutt', HEAD[0], 3, 2, 236, mp=HEADBUTT_MP),
    frame(236, 'headbutt', HEAD[1], 3, 2, 237, dvx=HEADBUTT_SPEED, sound='data\\003.wav', extra=head_box() + dust()),
    frame(237, 'headbutt', HEAD[2], 3, 2, 238, dvx=HEADBUTT_SPEED, extra=head_box() + dust()),
    frame(238, 'headbutt', HEAD[1], 3, 2, 239, dvx=HEADBUTT_SPEED, sound='data\\004.wav', extra=head_box() + dust()),
    frame(239, 'headbutt', HEAD[2], 3, 2, 240, dvx=HEADBUTT_SPEED, extra=head_box() + dust()),
    frame(240, 'headbutt', HEAD[0], 3, 5, 999),

    '# DvA  Lightning: fist up, then he points down; the bolt (object 90) lands BOLT_AHEAD\n'
    '# in front of him after a ~12-tick crackle on the spot. Slow start, but he recovers at once.',
    frame(260, 'lightning', LIGHT[0], 3, 4, 261, mp=BOLT_MP),
    frame(261, 'lightning', LIGHT[1], 3, 8, 262, sound=CHARGE_SND),
    frame(262, 'lightning', LIGHT[2], 3, 2, 263, extra=opoint(BOLT, CX + BOLT_AHEAD, CY)),
    frame(263, 'lightning', LIGHT[2], 3, 1, 999),   # he is free again while the bolt comes down: combo it

    '# D^A  Giant swing: a command grab; two turns with them, then a hurl.',
    frame(270, 'giant_swing', GRAB[0], 3, 2, 271, mp=SWING_MP),
    frame(271, 'giant_swing', GRAB[1], 3, 2, 272, extra=catch(CX + 4, CY - GRAB_REACH_UP, 52, GRAB_REACH_UP - 4, 273, 132)),
    frame(272, 'giant_swing', GRAB[0], 3, 5, 999),
    *[frame(273 + k, 'giant_swing', SWING[k % 3], 9, 2, 274 + k, sound=SWISH if k % 4 == 0 else None,
            extra=cpoint(SPIN[k % 4][0], SPIN[k % 4][1], SPIN[k % 4][2], cover=SPIN[k % 4][3])) for k in range(8)],
    frame(281, 'giant_swing', SWING[3], 9, 2, 282, sound=SWISH,
          extra=cpoint(CX + 40, CY - 40, 181, throwvx=20, throwvy=-8, throwinjury=50)),
    frame(282, 'giant_swing', SWING[3], 3, 6, 999, body=False),

    '# D>J  Fire breath: one big breath like Firen\'s, flames 35% larger (object 91, two of them).',
    frame(290, 'fire_breath', BREATH[0], 3, 3, 291, mp=FIRE_MP),
    frame(291, 'fire_breath', BREATH[1], 3, 2, 292, sound='data\\070.wav'),
    frame(292, 'fire_breath', BREATH[2], 3, 2, 293, sound='data\\071.wav', extra=opoint(FIRE, CX + 18, CY - 56)),
    frame(293, 'fire_breath', BREATH[1], 3, 2, 294),
    frame(294, 'fire_breath', BREATH[2], 3, 3, 295, extra=opoint(FIRE, CX + 18, CY - 56)),
    frame(295, 'fire_breath', BREATH[0], 3, 6, 999),

    '# DvJ  Pimp hammer: hand up, a fist closes on the handle (opoint kind 2 = into his hand).',
    frame(300, 'pimp_hammer', SUMMON[0], 3, 2, 301, mp=HAMMER_MP, sound=HAMMER_SND),
    frame(301, 'pimp_hammer', SUMMON[0], 3, 3, 302),
    frame(302, 'pimp_hammer', SUMMON[1], 3, 2, 303),
    frame(303, 'pimp_hammer', SUMMON[2], 3, 3, 999, extra=opoint(HAMMER, CX + 18, CY - 40, action=35, kind=2)),

    '# DJA  Power charge: ~1 s in a purple aura (50 HP), then Jack (LF2\'s, 150 HP) joins him.',
    frame(310, 'power_charge', CHARGE[0], 3, 2, 311, mp=SUMMON_COST, sound=CHARGE_SND),
    *[frame(311 + k, 'power_charge', AURA[k % 4], 3, 4, 312 + k) for k in range(6)],
    frame(317, 'power_charge', CHARGE[2], 3, 2, 318, sound=CLONE_SND, extra=opoint(JACK, CX + 50, CY)),
    frame(318, 'power_charge', IDLE[0], 3, 6, 999),
]


def header():
    w, h, rows = CELL
    lines = ['<bmp_begin>', 'name: J4Jc3', 'head: mods/darthnox/j4jc3_f.bmp', 'small: mods/darthnox/j4jc3_s.bmp',
             f'file(0-{rows * 4 - 1}): mods/darthnox/j4jc3.bmp', f'w: {w}  h: {h}  row: 4  col: {rows}']
    lines += [f'{k} {v:.6f}' if isinstance(v, float) else f'{k} {v}' for k, v in MOVEMENT]
    lines += ['<bmp_end>', '', '# Generated by tools/make_j4jc3.py: edit that, not this file.', '']
    return '\n'.join(lines)


def obj_header(name, files, sounds=('data\\020.wav',) * 3, extra=''):
    return '\n'.join(['<bmp_begin>', *files, f'weapon_hit_sound: {sounds[0]}', f'weapon_drop_sound: {sounds[1]}',
                      f'weapon_broken_sound: {sounds[2]}'] + ([extra] if extra else []) +
                     ['<bmp_end>', '', f'# {name}', '# Generated by tools/make_j4jc3.py.', ''])


BOLT_C = (90, 372)
BOLT_AOE = itr(-20, 284, 220, 100, dvx=3, dvy=-18, fall=70, vrest=40, bdefend=100, injury=60, zwidth=40)


def bolt_object():
    out = [obj_header("J4Jc3's lightning bolt (DvA): a crackle on the ground, then the strike.",
                      ['file(0-11): mods/darthnox/j4_bolt.bmp  w: 180  h: 380  row: 4  col: 3'])]

    def f(n, name, picture, wait, nxt, extra='', sound=None):
        s = f'  sound: {sound}' if sound else ''
        return (f'<frame> {n} {name}\n   pic: {picture}  state: 3006  wait: {wait}  next: {nxt}  dvx: 0  dvy: 0'
                f'  centerx: {BOLT_C[0]}  centery: {BOLT_C[1]}  hit_a: 0  hit_d: 0  hit_j: 0{s}\n{extra}<frame_end>\n')
    out += [f(n, 'crackle', n, 2, n + 1) for n in range(4)]
    out += [f(4 + k, 'strike', 4 + k, 1, 5 + k, extra=BOLT_AOE, sound=BOLT_SND if k == 0 else None) for k in range(4)]
    out += [f(8 + k, 'fade', 8 + k, 1, 9 + k if k < 2 else 1000) for k in range(3)]
    # where a ball can be sent (hit, rebound, vanish): it simply fades
    for base, st in ((10, 3001), (20, 3002), (30, 3003), (40, 3004)):
        out.append(f'<frame> {base} gone\n   pic: 10  state: {st}  wait: 1  next: 1000  dvx: 0  dvy: 0'
                   f'  centerx: {BOLT_C[0]}  centery: {BOLT_C[1]}  hit_a: 0  hit_d: 0  hit_j: 0\n<frame_end>\n')
    return '\n'.join(out)


FIRE_SCALE = 1.35
SCALED = ('x', 'y', 'w', 'h', 'centerx', 'centery')


def scale_line(line):
    def s(m):
        key, val = m.group(1), m.group(2)
        v = int(val)
        if key in SCALED:
            v = round(v * FIRE_SCALE)
        elif key == 'dvx' and 'pic:' in line:
            v = round(v * 1.2)
        return f'{key}: {v}'
    return re.sub(r'\b(x|y|w|h|centerx|centery|dvx): (-?\d+)', s, line)


def fire_object(lf2):
    text = open(os.path.join(lf2, 'firen_flame.txt'), encoding='latin-1').read()
    frames = re.findall(r'<frame> (\d+) .*?<frame_end>', text, flags=re.S)
    keep = []
    for m in re.finditer(r'<frame> (\d+) .*?<frame_end>', text, flags=re.S):
        n = int(m.group(1))
        if n < 50 or 100 <= n <= 104:
            keep.append('\n'.join(scale_line(l) for l in m.group(0).splitlines()))
    w, h = round(59 * FIRE_SCALE), round(63 * FIRE_SCALE)
    head = obj_header("J4Jc3's fire breath (D>J): Firen's breath flames (firen_flame.dat 0-31, 100-104), 35% larger.",
                      [f'file(0-17): mods/darthnox/j4_fire.bmp  w: {w}  h: {h}  row: 6  col: 3'],
                      sounds=('data\\068.wav',) * 3)
    return head + '\n'.join(keep) + '\n'


HAMMER_STRENGTH = """<weapon_strength_list>
   entry: 1 normal
     dvx: 9  fall: 70  vrest: 15  bdefend: 60  injury: 70
   entry: 2 jump
     dvx: 12  fall: 70  vrest: 15  bdefend: 60  injury: 80
   entry: 3 run
     dvx: 14  fall: 70  vrest: 15  bdefend: 60  injury: 85
   entry: 4 dash
     dvx: 14  fall: 70  vrest: 15  bdefend: 60  injury: 90
<weapon_strength_list_end>
"""


CARRY_TILT = 30                          # make_j4jc3_fx.py picture 36: the hammer tilted back this far
CARRY_GRIP = (round(32 + 23 * math.sin(math.radians(CARRY_TILT))),    # 23 px below the middle of the
              round(32 + 23 * math.cos(math.radians(CARRY_TILT))))    # upright shaft: low, by the pommel
HSCALE = 64 / 48                         # the hammer is drawn a third bigger than the stick


def hscale(line):
    return re.sub(r'\b(x|y|w|h|centerx|centery): (-?\d+)', lambda m: f'{m.group(1)}: {round(int(m.group(2)) * HSCALE)}', line)


def hammer_object(lf2):
    text = open(os.path.join(lf2, 'weapon0.txt'), encoding='latin-1').read()
    body = text.split('<bmp_end>', 1)[1]
    body = '\n'.join(hscale(l) for l in body.splitlines())
    # 36: carried at his side, tilted back, gripped low; 37: raised upright to guard, gripped mid-shaft
    f20 = re.search(r'<frame> 20 on_hand.*?<frame_end>', body, flags=re.S).group(0)

    def held(n, pic, x, y):
        f = re.sub(r'<frame> 20 ', f'<frame> {n} ', f20)
        f = re.sub(r'pic: \d+', f'pic: {pic}', f)
        f = re.sub(r'centerx: \d+  centery: \d+', f'centerx: {x}  centery: {y}', f)
        return re.sub(r'(kind: 2  x: )\d+(  y: )\d+', rf'\g<1>{x}\g<2>{y}', f)
    body = body.rstrip() + '\n' + held(36, 36, *CARRY_GRIP) + '\n' + held(37, 20, 32, 38) + '\n'
    body = re.sub(r'<weapon_strength_list>.*?<weapon_strength_list_end>\n?', HAMMER_STRENGTH, body, flags=re.S)
    body = body.replace('data\\011.wav', THUD)
    head = obj_header("J4Jc3's pimp hammer (DvJ): LF2's stick frames, heavy knockdown hits, the stone's thud.",
                      ['file(0-39): mods/darthnox/j4_hammer.bmp  w: 64  h: 64  row: 10  col: 4', 'weapon_hp: 200',
                       'weapon_drop_hurt: 45'], sounds=(THUD, THUD, 'data\\094.wav'))
    return head + body.lstrip('\n')


def main(assets, lf2):
    with open(os.path.join(assets, 'j4jc3.txt'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(header() + '\n' + '\n'.join(FRAMES))
    for name, text in (('j4_bolt.txt', bolt_object()), ('j4_fire.txt', fire_object(lf2)), ('j4_hammer.txt', hammer_object(lf2))):
        with open(os.path.join(assets, name), 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
    print('wrote j4jc3.txt, j4_bolt.txt, j4_fire.txt, j4_hammer.txt')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
