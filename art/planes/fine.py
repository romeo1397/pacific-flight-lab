"""Second pass of the shape for the types whose spec has fine={...}: what is seen of an aircraft from ten metres away. build.py calls it.
Crew and seats, engines with their cylinders, cowl flaps, intakes, exhausts, wheels, lights, aerials. Everything fixed goes into one more node, 'Details'; nothing is renamed or moved.
Guns stay the plain tubes they were."""
import math, numpy as np
TAU = 2*math.pi
def init(T):
    globals().update({k: T[k] for k in ('B', 'MB', 'mat', 'put', 'g', 'D', 'ID', 'SIDES', 'NAC', 'SEAT', 'JET', 'US', 'spec')}); global SZ, JP, UK; SZ = float(np.clip(g.L/13, .65, 1.4)); JP = D['nation'] == 'jp'; UK = D['nation'] == 'uk'
    lo = lambda h, k: ''.join(f'{int(int(h[i:i+2], 16)*k):02x}' for i in (0, 2, 4)); mat('inside', lo(D['inside'], .72 if not JET else .5), .75); mat('seat', '3b4038' if not JET else '26282a', .8); mat('vest', 'a5832f' if US or UK else '5d5140', .8); mat('strap', 'b9b09a', .85); mat('navr', 'a01812', .15); mat('navg', '0f7a3c', .15); mat('lamp', 'dfe6e6', .08, .3); mat('fins', '55585b', .45, .75); mat('case', '777b7c', .42, .6); mat('hub', '8b8f90', .45, .6); mat('gold', '6f6a58', .35, .5); mat('duct', 'a9adab', .6); mat('burnt', '4a4038', .5, .6)
def oplate(b, P, t, m, out, m2=None): # a plate whose face m looks towards `out`
    P = np.asarray(P, float); n = sum(np.cross(P[i] - P[0], P[i+1] - P[0]) for i in range(1, len(P) - 1)); b.plate(P if n @ np.asarray(out, float) > 0 else P[::-1], t, m, m2)
def person(b, s, z, face=1, x=0):
    q = lambda f, y, h: (lambda u: B(u, x + y, max(z + h, float(g.Bf(min(max(u, .02), g.L - .02)))*.93 + .07) if 0 < u < g.L else z + h))(s - f*face); h_ = z - .80 < float(g.Bf(min(max(s - .5*face, .02), g.L - .02))); a = np.linspace(0, TAU, 13); ring = lambda f, h, w, d: B(s - (f + d*np.sin(a))*face, x + w*np.cos(a), z + h); mid = lambda c: np.stack([c[:, 0]*0 + x, c[:, 1]*0 + q(0, 0, 0)[1], c[:, 2]], -1)
    suit = 'vest' if not JET else 'seat'; b.grid([ring(.0, -.10, .045, .05), ring(0, -.145, .13, .07), ring(0, -.18, .19, .085)], None, 'cloth', ref=mid); b.grid([ring(0, -.18, .19, .085), ring(.015, -.27, .185, .115), ring(.015, -.40, .165, .115), ring(0, -.56, .16, .11), ring(0, -.66, .18, .13)], None, 'cloth', ref=mid)
    b.grid([ring(.012, -.165, .12, .098), ring(.022, -.27, .15, .125), ring(.022, -.42, .14, .122)], None, suit, ref=mid)            # life vest
    for v in SIDES: b.tube([q(0, v*.18, -.20), q(.06, v*.24, -.40), q(.24, v*.15, -.44), q(.34, v*.07, -.40)], [.055, .05, .042, .036], 'cloth', 7); b.ball(q(.36, v*.06, -.39), .042, 'leather', 7, 5); P = np.array([q(-.02, v*.085, -.135), q(.105, v*.08, -.18), q(.150, v*.075, -.28), q(.148, v*.055, -.42)]); b.strip(P, P - mid(P), .035, .004, 'strap'); b.tube([q(.05, v*.09, -.62), q(.42, v*.13, -.56), q(.50 if not h_ else .30, v*.13, -.80)], [.085, .07, .055], 'cloth', 7)
    b.ball(q(.018, 0, -.005), [.070, .085, .100], 'face', 12, 8); hm = 'white' if JET and US else 'leather' if not JET else 'case'; k = 1.12 if JET else 1.0; b.ball(q(-.018, 0, .022), [.086*k, .098*k, .104*k], hm, 14, 9)
    if JET: b.ball(q(.030, 0, .034), [.078, .078, .062], 'black', 12, 7); b.tube([q(.075, 0, -.055), q(.115, 0, -.075), q(.12, .03, -.20), q(.10, .08, -.30)], [.036, .028, .014, .014], 'black', 7)
    else: [b.ball(q(-.012, v*.082, -.012), [.022, .036, .038], 'leather', 8, 5) for v in SIDES]; [b.ball(q(.066, v*.032, .052), [.029, .018, .024], 'glass' if False else 'black', 8, 5) for v in SIDES]; P = np.array([q(.10*math.cos(t) - .018, .092*math.sin(t), .052) for t in np.linspace(-2.6, 2.6, 13)]); b.strip(P, P - q(-.018, 0, .052), .016, .003, 'strap')
    if JP: b.tube([q(.05, -.05, -.115), q(.065, 0, -.125), q(.05, .05, -.115)], .026, 'white', 6)
def seat(b, s, z, x=0, face=1, eject=False):
    q = lambda f, y, h: B(s - f*face, x + y, z + h); w = .20; back = B(s + face, 0, 0) - B(s, 0, 0); fwd = -back
    oplate(b, [q(-.15, -w, -.72), q(-.15, w, -.72), q(-.20, w, -.12), q(-.20, w*.6, .02), q(-.20, -w*.6, .02), q(-.20, -w, -.12)], .03, 'seat', fwd); oplate(b, [q(-.13, -w*.8, -.66), q(-.13, w*.8, -.66), q(-.17, w*.8, -.16), q(-.17, -w*.8, -.16)], .02, 'leather', fwd); oplate(b, [q(-.15, -w, -.70), q(-.15, w, -.70), q(.28, w, -.66), q(.28, -w, -.66)], .04, 'seat', [0, 0, 1])
    b.ball(q(-.17, 0, .02), [.09, .035, .065], 'leather', 10, 6); [b.tube([q(-.18, v*w*.9, -.70), q(-.22, v*w*.9, -.10)], .014, 'steel', 5) for v in SIDES]; [oplate(b, [q(-.15, v*w, -.70), q(.26, v*w, -.66), q(.20, v*w, -.50), q(-.16, v*w, -.42)], .012, 'seat', [v, 0, 0]) for v in SIDES]
    if eject: b.grid([[q(-.20 + u, v, h) for v, u in ((-.13, 0), (-.13, .09), (.13, .09), (.13, 0), (-.13, 0))] for h in (-.10, .10, .20)], None, 'black', ref=q(-.16, 0, .05)); oplate(b, [q(-.20, -.13, .20), q(-.11, -.13, .20), q(-.11, .13, .20), q(-.20, .13, .20)], .008, 'black', [0, 0, 1]); [b.tube([q(-.10, v*.05, .205), q(-.06, v*.06, .235), q(-.06, 0, .245)], .009, 'tip', 5) for v in SIDES]; [b.tube([q(-.24, v*.11, -.8), q(-.27, v*.11, .16)], .02, 'case', 6) for v in SIDES]
def radial(b, s, x, z, ri, n=9, light=False): # one row of finned cylinders seen through the cowl's mouth, a second one dark behind it
    o = B(s, x, z); f = B(s - 1, x, z) - o; sg = 6 if light else 8; b.lathe([(-.10, ri*.36), (.02, ri*.36), (.05, ri*.31), (.10, ri*.27), (.12, ri*.16), (.20, ri*.13), (.21, 0)], f, o, 'case', 18 if light else 24)
    [b.ball(o + f*.055 + np.array([math.cos(t), 0, math.sin(t)])*ri*.30, .012*ri/.5, 'steel', 5, 3) for t in np.arange(n)*TAU/n + .2] if not light else None
    for k in range(n):
        t = TAU*k/n + math.pi/2; d = np.array([math.cos(t), 0, math.sin(t)]); c = o + f*.0; r0, r1 = ri*.33, ri*.965; R = ri*.135*(9/n)**.45; m = 5 if light else 7; pr = [(r0, R*.72)]
        for j in range(m): a = r0 + (r1 - r0)*(.10 + .72*j/m); e = (r1 - r0)*.72/m; pr += [(a, R), (a + e*.45, R), (a + e*.55, R*.80), (a + e*.95, R*.80)] if not light else [(a, R), (a + e*.55, R*.80)]
        pr += [(r0 + (r1 - r0)*.84, R*1.08), (r1 - .01, R*.98), (r1, R*.5)]; b.lathe(pr, d, c, 'fins', sg); u = np.cross(d, f); [b.tube([o + f*.075 + d*ri*.33 + u*v*R*.35, o + f*(R*.75) + d*ri*.90 + u*v*R*.55], .011*ri/.5, 'steel', 4, cap=False) for v in SIDES]
        t += math.pi/n; d = np.array([math.cos(t), 0, math.sin(t)]); b.tube([o - f*.16 + d*ri*.3, o - f*.16 + d*ri*.96], R*.95, 'engine', 6, cap=False)
    P = np.array([o + f*.10 + np.array([math.cos(t), 0, math.sin(t)])*ri*.44 for t in np.linspace(0, TAU, 25)]); b.tube(P, .010*ri/.5, 'gold', 4, cap=False)
def wheel(b, s, x, z, r, w, sx):
    c = B(s, sx*x, z); b.lathe([(-w*.40, r*.56), (-w*.47, r*.64), (-w*.50, r*.76), (-w*.46, r*.88), (-w*.36, r*.955), (-w*.20, r*.99), (-w*.19, r*.975), (-w*.15, r*.975), (-w*.14, r), (w*.14, r), (w*.15, r*.975), (w*.19, r*.975), (w*.20, r*.99), (w*.36, r*.955), (w*.46, r*.88), (w*.50, r*.76), (w*.47, r*.64), (w*.40, r*.56)], (1, 0, 0), c, 'tire', 30)
    for v in SIDES:
        b.lathe([(v*w*.42, r*.575), (v*w*.44, r*.54), (v*w*.30, r*.50), (v*w*.33, r*.24), (v*w*.46, r*.20), (v*w*.48, r*.10), (v*w*.48, 0)], (1, 0, 0), c, 'hub', 24, ref=c)
        for t in np.arange(6)*TAU/6 if r > .24 else (): b.lathe([(v*w*.330, r*.075), (v*w*.331, 0)], (1, 0, 0), c + np.array([0, math.cos(t), math.sin(t)])*r*.37, 'dark', 8, ref=c - [v, 0, 0])
def leg(b, p, c, off, r): # on a main leg: the bright sliding part, the scissor links, the brake pipe
    p, c, off = (np.asarray(v, float) for v in (p, c, off)); a, e = p*.42 + (c + off)*.58, c + off + [0, 0, .08]; b.tube([a, e], .036*SZ, 'lamp', 10); b.lathe([(-.03, .06*SZ), (.03, .06*SZ)], e - a, a, 'case', 12); f = np.array([0, .11*SZ, 0]); m = (a + e)/2 + f
    for u in (a, e): [b.tube([u + [v*.03, .03, 0], m + [v*.01, 0, 0]], .012*SZ, 'steel', 5) for v in SIDES]
    b.tube([p + [.03, -.05, -.05], a + [.05, -.06, 0], (a + e)/2 + [.07, -.09, 0], e + [.05, -.06, .0], c + off*.6], .009*SZ, 'black', 5, cap=False)
def scoop(b, s0, s1, x, z, w, h, m, up=0, mouth='dark', e=.75): # an air intake with a rounded lip that runs out into the skin behind it. up: how far its tail rises
    a = np.linspace(0, TAU, 21); S = lambda v, k: np.sign(v)*np.abs(v)**k; ring = lambda s, k, zz: B(s, x + w*k*S(np.cos(a), e), zz + h*k*S(np.sin(a), e)); L = s1 - s0; R = [ring(s0, .93, z), ring(s0 + .03*SZ, 1.0, z), ring(s0 + L*.15, 1.05, z), ring(s0 + L*.4, 1.03, z + up*.15), ring(s0 + L*.7, .8, z + up*.55), ring(s1, .30, z + up)]; ctr = lambda c: np.stack([c[:, 0]*0 + x, c[:, 1], np.interp(-c[:, 1], [-R[0][0, 1], -R[-1][0, 1]], [z, z + up])], -1)
    b.grid(R, None, m, ref=ctr); b.grid([ring(s0, .93, z), ring(s0 - .012, .87, z), ring(s0 + .02, .80, z)], None, m, ref=lambda c: ctr(c) + (c - ctr(c))*.0 - [0, 1, 0]); b.grid([ring(s0 + .02, .80, z), ring(s0 + .22*SZ, .76, z)], None, mouth, ref=lambda c: 2*c - ctr(c)); b.poly(ring(s0 + .22*SZ, .76, z)[:-1], 'dark', d=[0, 1, 0])
def flaps(b, pt, s, L, n, a0, a1, lift, m): # cowl flaps a little open: pt(s, angle, extra radius)
    A = np.linspace(a0, a1, n + 1)
    for u, v in zip(A[:-1], A[1:]): e = (v - u)*.06; P = [pt(s, u + e, .004), pt(s, v - e, .004), pt(s + L, v - e, lift), pt(s + L, u + e, lift)]; c = np.mean(P, 0); oplate(b, P, .007, m((u + v)/2), c - pt(s + L/2, (u + v)/2 + math.pi, 0), 'dark')
def roof(b, full, SC): # a cabin roof of metal over the crew, with a pane on each side of the middle left open
    s0, s1, k = D['roof']; S = [s for s in SC if s0 - .001 <= s <= s1 + .001]; P = np.array([full(s)[k:25-k] for s in S]); c = lambda q: q - [0, 0, 1]; b.grid(P + [0, 0, .010], None, 'paint', ref=c)
    for i in (0, -1): b.grid(np.stack([P[i] + [0, 0, -.012], P[i] + [0, 0, .010]]), None, 'paint', ref=P.mean((0, 1)))
    for v in (0, -1): b.grid(np.stack([P[:, v] + [0, 0, -.012], P[:, v] + [0, 0, .010]]), None, 'paint', ref=P.mean((0, 1)))
def petals(b, s, x, z, r, L, n=16, w=1.): # the jet pipe's adjustable mouth: plates that overlap, burnt in different tones, and what is seen inside
    for k in range(n): t0, t1 = TAU*k/n, TAU*(k + 1)/n; q = lambda u, t, rr: B(u, x + rr*math.cos(t), z + rr*math.sin(t)); oplate(b, [q(s, t0 + .02, r*1.03*w), q(s, t1 - .02, r*1.03*w), q(s + L, t1 - .035, r*.89*w), q(s + L, t0 + .035, r*.89*w)], .012, 'exhaust' if k % 2 else 'burnt', [math.cos((t0 + t1)/2), 0, math.sin((t0 + t1)/2)], 'dark')
    o = B(s - .35, x, z); b.lathe([(0, r*.62), (.02, r*.66), (.05, r*.66), (.07, r*.62)], (0, -1, 0), o, 'fins', 20); [b.tube([o + np.array([math.cos(t), 0, math.sin(t)])*r*.12, o + np.array([math.cos(t), 0, math.sin(t)])*r*.80], .014, 'fins', 4) for t in np.arange(8)*TAU/8]

def details(T):
    W, full, SC, HUBS, zs = (T[k] for k in ('W', 'full', 'SC', 'HUBS', 'zs')); b = MB(); half = g.half; size = SZ; dark = lambda a: 'under' if math.sin(a) < -.35 and D['under'] != D['top'] else 'paint'
    cr = D['crew']; places = [(cr[0][0], cr[0][1], -SEAT)] + ([(cr[0][0], cr[0][1], SEAT)] if SEAT else []) + [(c[0], c[1], c[2] if len(c) > 2 else 0) for c in cr[1:]]
    for s, z, x in places: seat(b, s, z, x, 1, bool(JET))
    if D.get('roof'): roof(b, full, SC)
    # behind the pilot: a bulkhead with its armour, shelves and a radio, so that the glass has something in it
    s_ = places[-1 if not NAC else 0][0] + .42; c0, c1 = D['cock'][:2]
    if s_ < c1 - .12 and not NAC: w = float(g.wc(s_)); oplate(b, [B(s_, -w*.85, zs(s_) - .5), B(s_, w*.85, zs(s_) - .5), B(s_, w*.80, zs(s_) + .02), B(s_, .16, zs(s_) + (.24 if not JET else .05)), B(s_, -.16, zs(s_) + (.24 if not JET else .05)), B(s_, -w*.80, zs(s_) + .02)], .02, 'seat', [0, 1, 0])
    if NAC:
        for v in SIDES: w = float(g.wc(s_ + .1)); [b.grid([[B(s_ + .1 + ds, v*(w*.62 + dx), zs(s_) - .30 + h) for ds, dx in ((0, 0), (.34, 0), (.34, .24), (0, .24), (0, 0))] for h in (0, .26*n)], None, 'black', ref=B(s_ + .27, v*(w*.62 + .12), zs(s_) - .2)) for n in (1,)]; oplate(b, [B(s_ + .1, v*(w*.62), zs(s_) - .04), B(s_ + .44, v*(w*.62), zs(s_) - .04), B(s_ + .44, v*(w*.62 + .24), zs(s_) - .04), B(s_ + .1, v*(w*.62 + .24), zs(s_) - .04)], .01, 'seat', [0, 0, 1])
        oplate(b, [B(cr[0][0] - .62, -.13, zs(cr[0][0]) - .50), B(cr[0][0] - .62, .13, zs(cr[0][0]) - .50), B(cr[0][0] - .20, .13, zs(cr[0][0]) - .36), B(cr[0][0] - .20, -.13, zs(cr[0][0]) - .36)], .05, 'black', [0, 0, 1])      # throttles between the two
        for n in range(4): x = -.075 + .05*n; b.tube([B(cr[0][0] - .42, x, zs(cr[0][0]) - .40), B(cr[0][0] - .47, x, zs(cr[0][0]) - .24)], .009, 'steel', 5); b.ball(B(cr[0][0] - .47, x, zs(cr[0][0]) - .24), .02, 'red' if n % 2 else 'black', 6, 4)
        for s, z, x in places: # each pilot's wheel
            if s == cr[0][0] and SEAT: c = B(s - .40, x, z - .34); P = np.array([c + [.15*math.cos(t), .02*math.sin(t), .13*math.sin(t)] for t in np.linspace(-.6, math.pi + .6, 13)]); b.tube(P, .014, 'black', 6); b.tube([c, B(s - .52, x, z - .75)], .022, 'steel', 6); b.tube([P[2], P[-3]], .012, 'steel', 5)
        for a, c in D.get('glaze', ()): # the nose: a door in the bulkhead, instruments on the left, boxes on the right
            if a > 1: continue
            zf = float(g.Bf(c))*.62; mz = float(g.Mf(c)); w = float(g.Wf(c)); d = B(c - .02, 0, 0) - B(c, 0, 0); oplate(b, [B(c - .012, -.26, zf + .06), B(c - .012, .26, zf + .06), B(c - .012, .26, mz + .42*w), B(c - .012, .16, mz + .52*w), B(c - .012, -.16, mz + .52*w), B(c - .012, -.26, mz + .42*w)], .01, 'dark', d)
            for v in (-.62, .62): oplate(b, [B(c - .05, w*(v - .17), mz - .12*w), B(c - .05, w*(v + .17), mz - .12*w), B(c - .05, w*(v + .15), mz + .30*w), B(c - .05, w*(v - .15), mz + .30*w)], .05, 'black', d); [b.lathe([(0, .045*w), (.012, .045*w), (.012, 0)], d, B(c - .10, w*(v + dx), mz + dz*w), 'case', 10) for dx in (-.07, .07) for dz in (0, .17)]
            for th in (-.9, .9, 0): x_, z_ = g.sec(c - .05, np.array([th])); [b.tube([B(c - .02, v*x_[0]*.96, z_[0]*.96), B(c - .02, v*x_[0]*.70, z_[0]*.70)], .018, 'seat', 5) for v in SIDES]
    # engines on the wings
    for q in SIDES:
        for j, e in enumerate(NAC):
            x0, r, zc = q*e['x'], e['r'], e['z']; L0 = e['lip']; Lc = L0 + e['cowl']; pt = lambda s, a, k: B(s, x0 + (r*.985 + k)*math.cos(a), zc + (r*.985 + k)*math.sin(a))
            if not e.get('inline'): flaps(b, pt, Lc - .02, .20*size, 9, -.55, 1.15, .045*size, dark); flaps(b, pt, Lc - .02, .20*size, 9, math.pi - 1.15, math.pi + .55, .045*size, dark)
            zb, zt = zc - r, zc + r
            if ID == 'b17f': # the exhaust runs back along the nacelle's belly to its turbine
                P = [B(Lc - .05, x0 - .50*r, zb + .16*r), B(Lc + .5, x0 - .42*r, zb + .02), B(Lc + 1.1, x0 - .2*r, zb - .07), B(Lc + 1.55, x0, zb - .10)]; b.tube(P, [.075, .08, .085, .09], 'exhaust', 9); o = B(Lc + 1.75, x0, zb - .03); b.lathe([(0, .27), (.10, .27), (.12, .24), (.13, .10), (.10, .06), (.10, 0)], (0, 0, -1), o, 'exhaust', 22); b.lathe([(.131, .22), (.132, .11)], (0, 0, -1), o, 'fins', 22, ref=o); scoop(b, L0 + .55, Lc + .9, x0, zb - .02, r*.34, .11, 'under', .12)
            if ID == 'b29': scoop(b, L0 - .02, Lc + 1.4, x0, zb + .02, r*.62, r*.34, 'paint', .35, e=.85); [(b.lathe([(0, .26), (.07, .26), (.09, .22), (.09, .10), (.06, .05), (.06, 0)], (v, 0, -.35), B(Lc + 1.0, x0 + v*r*.80, zc - .34*r), 'exhaust', 20)) for v in SIDES]
            if ID == 'b25c': scoop(b, L0 + .30, Lc + .5, x0, zt + .05, r*.24, .11, 'paint', -.10); [b.tube([pt(s, a, -.02), pt(s + .16, a, .05), pt(s + .30, a, .045)], [.035, .038, .034], 'exhaust', 7) for s, a in [(L0 + .72, k) for k in (.35, .75, 1.15, 2.0, 2.4, 2.8)]]
            if ID == 'g4m1': scoop(b, L0 + .06, Lc + .45, x0, zt + .02, r*.20, .10, 'paint', -.08); scoop(b, L0 + .25, Lc + .75, x0, zb - .03, r*.33, .13, 'under', .14)
            if e.get('inline'): # Merlin: the radiator under the spinner, six exhausts a side under their glare shields
                rn = r*.62; scoop(b, L0 + .28, L0 + 2.7, x0, zc - r*.98, r*.62, r*.42, 'under', .30, e=.6); scoop(b, L0 + 1.7, L0 + 2.7, x0, zc - r*1.12, r*.24, .09, 'under', .16)
                for v in SIDES:
                    for n in range(6): s = L0 + .55 + n*.215; k = r*(.80 + .16*min(1, n/3)); b.tube([B(s, x0 + v*k*.90, zc + .24*r), B(s + .10, x0 + v*(k + .05), zc + .22*r), B(s + .20, x0 + v*(k + .065), zc + .20*r)], [.036, .040, .034], 'exhaust', 7)
                    oplate(b, [B(L0 + .45, x0 + v*r*.84, zc + .42*r), B(L0 + 1.95, x0 + v*r*1.03, zc + .42*r), B(L0 + 2.0, x0 + v*r*1.10, zc + .36*r), B(L0 + .45, x0 + v*r*.93, zc + .36*r)], .012, 'burnt', [0, 0, 1])
    if ID == 'f4u1d':
        c = D['cowl']; pt = lambda s, a, k: (lambda th: B(s, (lambda xz: math.copysign(xz[0][0] + k*abs(math.cos(a)), math.cos(a)))(g.sec(c, np.array([th]))), g.sec(c, np.array([th]))[1][0] + k*math.sin(a)))(math.asin(math.sin(a))); [flaps(b, pt, c - .02, .20, 9, *r_, .05, lambda a: 'paint') for r_ in ((-.35, 1.30), (math.pi - 1.30, math.pi + .35))]
        for v in SIDES: [b.tube([B(c - .05, v*(.40 + .08*n), -.66 + .055*n), B(c + .20, v*(.42 + .08*n), -.70 + .06*n)], [.04, .038], 'exhaust', 8) for n in range(3)]
        b.tube([B(8.35, 0, -.22), B(8.9, 0, -.34), B(9.35, 0, -.42)], [.03, .024, .024], 'steel', 7); oplate(b, [B(2.2, -.04, float(g.T1(2.2))), B(2.2, .04, float(g.T1(2.2))), B(2.2, .02, float(g.T1(2.2)) + .02), B(2.2, -.02, float(g.T1(2.2)) + .02)], .02, 'black', [0, 1, 0])
        [b.tube([B(s, v*(float(g.wc(s)) + .02), zs(s) + .012) for s in np.linspace(4.7, 5.5, 5)] + [B(6.3, v*.27, .70)], .011, 'steel', 5) for v in SIDES]      # the rails of the hood
    if ID == 'b17f' or ID == 'b25c': # slots for the oil coolers in the leading edge
        for v in SIDES: [b.poly([W(x, f, d, v) + [0, .012, 0] for x, f, d in ((x0, .010, 1), (x0 + w, .010, 1), (x0 + w, .014, -1), (x0, .014, -1))], 'dark', d=[0, 1, 0]) for x0, w in (((4.7, .42), (5.3, .42)) if ID == 'b17f' else ((4.3, .5),))]
    # jets
    if JET:
        for x, z, *e in D['nozzles']: petals(b, (e[0] if e else g.L) - .01, x, z, D['pipe'], .42*(1 if ID == 'f14a' else .60), 18, 1. if ID == 'f14a' else 1.05)
        up = lambda s, h, l, x=0.: oplate(b, [B(s, x, float(g.T(s)) - .03), B(s + l, x, float(g.T(s + l)) - .03), B(s + l*.95, x, float(g.T(s)) + h), B(s + l*.45, x, float(g.T(s)) + h)], .012, 'paint', [1, 0, 0]); dn = lambda s, h, l, x=0.: oplate(b, [B(s, x, float(g.Bf(s)) + .03), B(s + l, x, float(g.Bf(s + l)) + .03), B(s + l*.95, x, float(g.Bf(s)) - h), B(s + l*.45, x, float(g.Bf(s)) - h)], .012, 'paint', [1, 0, 0])
        [up(s, .16, .22) for s in ((7.6, 9.2) if ID == 'f14a' else (6.4,))]; [dn(s, .15, .2) for s in ((5.6, 6.6) if ID == 'f14a' else (4.6, 9.6))]
        t2 = T['t2']
        if t2: x, z = g.sec(t2 + .005, np.linspace(.0, np.pi/2, 22), float(g.T2(t2))); P = B(t2 - .012, np.r_[x, -x[:-1][::-1]], np.r_[z, z[:-1][::-1]]); b.tube(P, .028, 'paint', 7, cap=False)
        s = D['cock'][0] + .55; w = .10; z = float(g.tc(s)) - .22; oplate(b, [B(s, -w, z - .06), B(s, w, z - .06), B(s + .16, w, z + .13), B(s + .16, -w, z + .13)], .004, 'glass', [0, 1, .6]); [b.tube([B(s, v*w, z - .10), B(s + .16, v*w, z + .13)], .006, 'black', 4) for v in SIDES]
        if ID == 'mig21': [b.tube([W(x, 1., 1, v) + [0, .02, 0], W(x, 1., 1, v) + [0, -.16, -.01]], .004, 'black', 4) for v in SIDES for x in (2.4, 2.8, 3.2, 3.5)]; [oplate(b, [W(x, .10, 1, v), W(x, .92, 1, v), W(x, .92, 1, v) + [0, 0, .07], W(x, .16, 1, v) + [0, 0, .07]], .008, 'paint', [v, 0, 0]) for v in SIDES for x in (2.9,)]
        if ID == 'f14a': # the duct behind each intake: pale walls, a ramp that comes down from above; the arrester hook
            n = D['nac'][0]
            for v in SIDES:
                R = [[B(n[0] + ds + D['rake']*(1 - k)/2*(1 if ds < .02 else .6), v*(n[1] + u*n[3]*.93), n[2] + k*n[4]*.93) for u, k in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))] for ds in (0., .9, 1.9)]; b.grid(R, None, 'duct', ref=lambda c: 2*c - np.stack([c[:, 0]*0 + v*n[1], c[:, 1], c[:, 0]*0 + n[2]], -1)); b.poly(np.array(R[-1])[:-1], 'dark', d=[0, 1, 0]); oplate(b, [B(n[0] + .25, v*(n[1] - n[3]*.88), n[2] + n[4]*.86), B(n[0] + .25, v*(n[1] + n[3]*.88), n[2] + n[4]*.86), B(n[0] + 1.7, v*(n[1] + n[3]*.88), n[2] + n[4]*.25), B(n[0] + 1.7, v*(n[1] - n[3]*.88), n[2] + n[4]*.25)], .02, 'fins', [0, 1, -1])
            b.tube([B(15.9, 0, -.30), B(17.4, 0, -.36), B(18.3, 0, -.30)], [.05, .045, .05], 'case', 8)
    # lights, probe, aerials, hinge brackets
    if ID != 'ohka':
        for v in SIDES:
            m = 'navg' if v > 0 else 'navr'
            if not D.get('swing'): c = (W(half - .06*size, .30, 1, v) + W(half - .06*size, .30, -1, v))/2; b.ball(c, [.035*size, .10*size, .030*size], m, 10, 6)
            else: b.ball(B(8.9, v*(1.40 + .62), -.30), [.03, .12, .05], m, 10, 6)
            a0, a1 = D['ail'][:2]; T_ = float; [oplate(b, [W(x, h - .05, -1, v), W(x, h + .07, -1, v) - [0, 0, .0], W(x, h + .05, -1, v) - [0, 0, .045*size], W(x, h - .02, -1, v) - [0, 0, .05*size]], .02, 'under', [v, 0, 0]) for x in ([a0 + .15, (a0 + a1)/2, a1 - .15] if not D.get('swing') else []) for h in [T['frac']('ail', x)]]
        if not JET: x = half*(.60 if NAC else .72); c = W(x, .002, 1, -1); c = c + [0, -.012, -.02]; b.lathe([(-.03, .10*size), (.018, .098*size), (.03, .085*size)], (0, 1, 0), c, 'steel', 16); b.lathe([(.022, .086*size), (.045, .05*size), (.05, 0)], (0, 1, 0), c, 'lamp', 16)
        if not JET: x = half*.82; c = (W(x, .03, 1, -1) + W(x, .03, -1, -1))/2; b.tube([c, c + [0, .32*size, -.01], c + [0, .62*size, -.01]], [.016*size, .012*size, .010*size], 'steel', 6)
        b.ball(B(float(g.FL(g.f1*.6 + g.f0*.4)) if D.get('twin') else g.L - .02, 0, float(g.Mf(g.L)) if not D.get('twin') else float(g.T(float(g.FL(g.f1*.6 + g.f0*.4))))), [.025, .04, .025], 'lamp', 8, 5) if not JET else None
    for h in D['mast'][:1]:
        t = B(h[2], 0, h[3] - .02); zf = g.f1 - .06*size; ends = [B(float(g.FL(zf)) + .05, v*D['twin'], zf) for v in SIDES] if D.get('twin') else [B(float(g.FL(zf)) + .05, 0, zf)]
        for e in ends: P = np.array([t + (e - t)*u - [0, 0, .10*size*4*u*(1 - u)] for u in np.linspace(0, 1, 5)]); b.tube(P, .0035*size, 'black', 3, cap=False); b.ball(P[-1] + (P[-2] - P[-1])*.12, .018, 'white', 6, 4)
    loop = dict(b17f=(2.9, -1), b25c=(9.6, -1), b29=(4.4, -1), lancaster=(6.6, 1), g4m1=(7.4, 1)).get(ID) # the direction finder's housing
    if loop: s, u = loop; z = float(g.T(s) if u > 0 else g.Bf(s)); b.tube([B(s, 0, z - u*.03), B(s, 0, z + u*.14)], .035, 'paint' if u > 0 else 'under', 8); b.ball(B(s, 0, z + u*.24), [.10, .21, .11], 'black' if UK or JP else 'paint', 14, 8)
    put(b, 'Details', smooth=42)
