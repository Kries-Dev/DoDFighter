#!/usr/bin/env python3
"""Online-play test: real relay, real net_screen/net_relay, several simulated PCs in several rooms.
   python3 tools/nettest/run.py OPENLF2_DIR   (needs luajit, lua-socket and a clone of OpenLF2)"""
import subprocess, sys, os, time
here = os.path.dirname(os.path.abspath(__file__)); repo = os.path.join(here, '..', '..')
relay = subprocess.Popen([os.path.join(repo, 'tools/relay/relay-linux-amd64'), '-port', '12399'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.5)
class PC:
    def __init__(s, name, prof='a', server='127.0.0.1:12399'):
        s.name = name
        s.p = subprocess.Popen(['luajit', here + '/peer.lua', sys.argv[1], repo + '/mods/darthnox', name, prof, server], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
    def do(s, *lines):
        for l in lines: s.p.stdin.write(l + '\n')
    def out(s):
        l = s.p.stdout.readline().strip(); assert l, s.name + ' died'; return l
    def show(s): s.do('show'); a = s.out()[5:].split(' | '); return dict(action=a[0], code=a[1], page=a[2], msg=a[3], text=a[4])
    def host(s): s.do('click Host', 'wait 20'); return s.show()['code']
    def join(s, code): s.do('click Join a', 'key ' + ' '.join(str(ord(c)) for c in code.upper()), 'key 13', 'wait 90'); return s.show()
try:
    me, x, a, b, c = [PC(n) for n in ('me1', 'x2', 'a3', 'b4', 'c5')]
    c1, c2 = me.host(), a.host()
    assert len(c1) == len(c2) == 4 and c1 != c2; print('codes', c1, c2)
    assert x.join(c1.lower())['page'] == 'lobby'
    for p in (b, c): assert p.join(c2)['page'] == 'lobby'
    for p in (me, x, a, b): p.do('wait 10')
    print(me.show()['text'])
    assert '(2/8)' in me.show()['text'] and '(3/8)' in b.show()['text']
    w = PC('w'); r = w.join('ZZZZ'); assert 'No game with that code' in r['msg'] and r['page'] == 'code'; print(r['msg'])
    d = PC('d', 'q'); r = d.join(c1); assert 'differs' in r['msg']; print(r['msg'])
    for h in (me, a): h.do('wait 5', 'click Start', 'wait 20')
    for p in (x, b, c): p.do('wait 20')
    for p in (me, x, a, b, c): assert p.show()['action'] == 'network_ready', p.name
    r = PC('late').join(c1); assert 'already started' in r['msg']; print(r['msg'])
    for p in (me, x, a, b, c): p.do('play 300')
    s = {p.name: p.out() for p in (me, x, a, b, c)}; print(s)
    assert s['me1'] == s['x2'] != s['a3'] == s['b4'] == s['c5'] and 'SUM' in s['a3']
    x.p.kill(); me.do('poll'); print('room 1:', me.out())
    for p in (a, b, c): p.do('play 100')
    assert len({p.out() for p in (a, b, c)}) == 1; print('room 2 plays on')
    n = PC('n', server=''); n.do('click Host'); r = n.show(); assert r['page'] == 'address'; print(r['msg'])
    n.do('key ' + ' '.join(str(k) for k in b'127') + ' 190 48 190 48 190 49', 'key 13'); print(n.show()['text'])
    print('ALL OK')
finally: relay.kill()
