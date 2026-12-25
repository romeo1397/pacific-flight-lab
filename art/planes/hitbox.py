"""Collision volumes for hits: what a round can strike inside and on an aircraft. Boxes: part, centre, half size, roll (degrees, about the long axis, for dihedral).
Outlines follow the drawn shape; tank and spar positions are simplified (EST)."""
import math, numpy as np
TANKS = {'f14a': [('f', 8.6, 13.4, .9)], 'mig21': [('f', 5.2, 8.6, .42)], 'f4u1d': [('f', 2.6, 4.1, .5)], 'a6m2': [('w', .75, 2.1, .12, .42), ('f', 2.05, 2.55, .32)], 'a6m5': [('w', .75, 2.1, .12, .42), ('f', 2.05, 2.55, .32)], 'f6f3': [('w', .6, 1.35, .15, .55), ('f', 2.9, 4.4, .5)], 'f8f1': [('f', 2.6, 3.9, .45)], 'd4y1': [('w', .5, 1.7, .15, .55), ('w', 1.9, 3.0, .15, .45)], 'f4f3': [('f', 2.9, 4.3, .45)], 'sbd3': [('w', .55, 1.6, .15, .60), ('w', 1.75, 3.0, .15, .50)], 'd3a1': [('w', .55, 1.7, .15, .55), ('w', 1.8, 2.9, .15, .45)], 'tbf1': [('w', .85, 2.0, .15, .50), ('f', 3.6, 4.7, .45)], 'b5n2': [('w', .55, 1.7, .15, .55), ('w', 2.2, 3.4, .15, .45)],
  'g4m1': [('w', 1.15, 2.3, .12, .62), ('w', 3.75, 7.6, .12, .62)],
  'b25c': [('w', .8, 2.25, .15, .60), ('w', 3.7, 5.2, .15, .55)],
  'b17f': [('w', 1.3, 2.7, .15, .60), ('w', 4.2, 6.5, .15, .60)],
  'lancaster': [('w', 1.0, 2.6, .15, .60), ('w', 3.8, 6.7, .15, .60), ('w', 7.9, 9.8, .15, .55)],
  'b29': [('w', 1.8, 4.6, .15, .60), ('w', 6.6, 10.4, .15, .60), ('w', 12.4, 15.5, .15, .55)]}      # (g4m1) the G4M's wing was its tank: the skin itself held the fuel, from the fuselage to well outside the engines, with no rubber and no armour
def boxes(g):
    D, S0 = g.d, g.S0; out = []; r3 = lambda v: [round(float(a), 3) for a in v]
    def add(part, x0, x1, z0, z1, s0, s1, roll=0): out.append(dict(part=part, c=r3([(x0+x1)/2, (z0+z1)/2, (s0+s1)/2 - S0]), h=r3([abs(x1-x0)/2, abs(z1-z0)/2, abs(s1-s0)/2]), **({'roll': round(roll, 2)} if roll else {})))
    def body(part, s0, s1, k=.94): s = np.linspace(s0, s1, 9); w = float(np.mean(g.Wf(s)))*k; add(part, -w, w, float(np.mean(g.Bf(s)))*k, float(np.mean(g.T(s)))*k, s0, s1)
    c0, c1 = D['cock'][:2]; end = g.L; mid = (c1 + end)/2; J = D.get('jet'); NAC = D.get('engines'); J or body('fuselage_nose' if NAC else 'warhead' if D.get('solid') else 'engine', D['lip'], D['cowl']); D.get('nozzles') and not J and add('rocket', -.25, .25, -.25, .25, end - 2.2, end - .1); body('fuselage_front', D['lip'] if J else D['cowl'], c1);
    for x, z, *e in D.get('nozzles', ()) if J else (): r = D['pipe']*.8; add('engine', x - r, x + r, z - r, z + r, (e[0] if e else end) - 4.2, (e[0] if e else end) - .3)   # a jet's engine lies in the tail, one box for each
    body('fuselage_rear', c1, mid); body('fuselage_tail', mid, end - .25)
    if NAC: # engines on the wings, numbered from the left wing tip as their crews numbered them; and the men by name (spec: men)
        E = [(-e['x'], e) for e in NAC[::-1]] + [(e['x'], e) for e in NAC]
        for i, (x, e) in enumerate(E): r = e['r']*.86; add(f'engine_{i + 1}', x - r, x + r, e['z'] - r, e['z'] + r, e['lip'] + .1, e['lip'] + e['cowl'] + .25)
        s, z = D['crew'][0][:2]; add('pilot', -D.get('seat', 0) - .24, -D.get('seat', 0) + .24, z - .62, z + .14, s - .16, s + .26)
        for part, s, x, z in D.get('men', ()): add(part, x - .24, x + .24, z - .62, z + .14, s - .16, s + .26)
    for i, (s, z) in enumerate(() if NAC else D['crew']): add('pilot' if i == 0 else 'gunner' if i == len(D['crew']) - 1 and not J else 'observer', -.24, .24, z - .62, z + .14, s - .16, s + .26)
    n = max(2, len(D['crew'])); add('controls', -.12, .12, float(np.mean(g.Bf(np.linspace(c1, mid, 5))))*.5, 0, c1, mid)
    def panel(part, sx, x0, x1, f0, f1, thin=1.):
        zc = lambda x: (float(g.WB(x)) + float(g.WT(x)))/2; m = (x0 + x1)/2; c = float(g.TE(m) - g.LE(m)); a, b = float(g.LE(m)) + f0*c, float(g.LE(m)) + f1*c; t = (float(g.WT(m)) - float(g.WB(m)))/2*thin; tl = math.atan2(zc(x1) - zc(x0), x1 - x0); L = math.hypot(x1 - x0, zc(x1) - zc(x0))
        out.append(dict(part=part, c=r3([sx*m, zc(m), (a + b)/2 - S0]), h=r3([L/2, t, (b - a)/2]), roll=round(math.degrees(tl)*sx, 2)))
    xr, H = float(g.Wf((D['wing'][0][1] + D['wing'][0][2])/2))*.9, g.half; a0, a1 = D['ail'][:2]; f0, f1 = D['flap'][:2] if D.get('flap') else (0, 0)
    for sx, R in ((1, 'right'), (-1, 'left')):
        q = [xr, xr + (H - xr)*.34, xr + (H - xr)*.68, H - .12]
        for i, n in enumerate(('inner', 'mid', 'outer')): panel(f'wing_{R}_{n}', sx, q[i], q[i+1], 0, .74); i < 2 and panel(f'spar_{R}_{n}', sx, q[i], q[i+1], .28, .38, .8)
        panel(f'aileron_{R}', sx, a0, a1, .76, 1, .35); D.get('flap') and panel(f'flap_{R}', sx, f0, f1, .74, 1, .45)
        for k in TANKS.get(g.id, []): k[0] == 'w' and panel(f'tank_{R}', sx, k[1], k[2], k[3], k[3] + (k[4] - k[3]), .75)
        z = sum(D['sz'])/2; m = g.sh*.5; e = D['elev'][2]; add(f'stabilizer_{R}', sx*.15, sx*(g.sh - .1), z - .07, z + .07, float(g.SL(m)), e); add(f'elevator_{R}', sx*D['elev'][0], sx*D['elev'][1], z - .04, z + .04, e, float(g.ST(m)))
        if not D.get('gear'): continue
        s, x, zz = D['gear']['wheel']; r = D['gear']['r']; add(f'gear_{R}', sx*x - .14, sx*x + .14, zz - r, float(g.WB(x)), s - r*.8, s + r*.8)
    for k in TANKS.get(g.id, []): k[0] == 'f' and add('tank_body', -k[3], k[3], float(g.Bf(k[1]))*.8, -.05, k[1], k[2])
    z0, z1, rh = D['rud']; m = (z0 + z1)/2 + .1
    for x in ((D['twin'], -D['twin']) if D.get('twin') else (0,)): add('fin', x - .05, x + .05, z0 + .1, z1 - .05, max(float(g.FL(m)), rh - 1.2), rh); add('rudder', x - .04, x + .04, z0, z1, rh, float(g.FT(m)))      # twin: one on each end of the tailplane, both under the same two names
    return out
