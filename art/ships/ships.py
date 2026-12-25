"""The eight ships. Lengths, beams, draughts and armament follow the published figures; positions along the hull are read off photographs and simplified."""
import math, numpy as np
from kit import Kit, Hull, rr, curve
from fit import DARK, CANVAS, ROPE, BRASS, GLASS
I = np.interp
US = dict(side='46566a', up='5d6d7c', top='38444f', deck='35424f', wood='46525c', rail='7b8894', park='3f5468')
JP = dict(side='5f676a', up='6a7275', top='565d5f', deck='6b3f30', wood='8f7a58', rail='7e8689', park='8f9480')

def plane(K, x, y, z, hd, c, l=9.4, sp=12.4, fold=False):                 # a parked aircraft, a few hundred triangles
    ca, sa = math.cos(math.radians(hd)), math.sin(math.radians(hd)); W = lambda u, v, w: (x + u*ca - v*sa, y + u*sa + v*ca, z + w); lift = lambda u: 1.75 - .11*u; body = '%s' % c; dark = '1b1e22'
    R = [[W(u*l, r*math.cos(a), lift(u*l) + r*1.1*math.sin(a) + dz) for a in np.arange(8)/8*2*np.pi] for u, r, dz in ((-.30,.02,0),(-.27,.55,0),(-.12,.66,0),(.05,.58,.05),(.22,.44,.1),(.45,.22,.2),(.66,.05,.3))]; K.grid(R, lambda i, j: dark if i < 1 else body, True)
    K.grid([[W(u*l, r*math.cos(a), lift(u*l) + .42 + h*math.sin(a)) for a in np.linspace(0, np.pi, 5)] for u, r, h in ((-.10,.1,.1),(-.05,.36,.65),(.10,.38,.7),(.24,.1,.15))], '26323a')
    for q in (-1, 1):
        S = [(0, -.16, .14, 1.35, .24), (sp*.30, -.14, .10, 1.55, .17), (sp*.5, -.07, .03, 1.85, .05)]; S = S[:2] if fold else S
        K.grid([[W(a*l, q*v, w + .11*0), W((a*.6 + b*.4)*l, q*v, w + t), W(b*l, q*v, w), W((a*.6 + b*.4)*l, q*v, w - t)] for v, a, b, w, t in S], body, True)
        if fold: K.box(x + .02*l, x + .42*l, y + q*2.0 - .1, y + q*2.0 + .1, z + 1.2, z + 3.2, body) if abs(sa) < .1 else None
        K.grid([[W(a*l, q*v, 1.55), W((a + b)/2*l, q*v, 1.62), W(b*l, q*v, 1.55), W((a + b)/2*l, q*v, 1.48)] for v, a, b in ((0,.52,.66),(2.2,.57,.65))], body, True); K.rod(W(-.13*l, q*1.4, 1.5), W(-.14*l, q*1.5, .32), .09, dark, seg=5); K.rod(W(-.14*l, q*1.4, .33), W(-.14*l, q*1.6, .33), .33, dark, seg=10)
    K.grid([[W(a*l, -.05, w), W(a*l, .05, w), W(b*l, .02, w), W(b*l, -.02, w)] for a, b, w in ((.50,.67,1.4),(.60,.68,2.95))], body, True); K.rod(W(-.30*l, -1.5, 1.8 + .11*2.8), W(-.30*l, 1.5, 1.8 + .11*2.8), .07, dark, seg=4)

def flightdeck(K, x0, x1, hw, zf, col='3b4650', th=.7, n=90):              # top is its own object with its own texture
    xs = np.linspace(x0, x1, n); top = [[(x, -hw(x), zf(x)), (x, 0, zf(x)), (x, hw(x), zf(x))] for x in xs]
    K.grid([[(x, hw(x), zf(x) - .02), (x, hw(x), zf(x) - th), (x, -hw(x), zf(x) - th), (x, -hw(x), zf(x) - .02)] for x in xs], col); [K.add([(x, -hw(x), zf(x) - .02), (x, hw(x), zf(x) - .02), (x, hw(x), zf(x) - th), (x, -hw(x), zf(x) - th)], [[0,1,2,3]], col) for x in (x0, x1)]; return top
def catwalk(K, hw, z, spans, w, col, floor, gun, kinds, every=6.):
    for q, a, b in spans:
        xs = np.linspace(a, b, max(2, int((b - a)/8))); o = [(x, q*(hw(x) - .05)) for x in xs] + [(x, q*(hw(x) + w)) for x in xs[::-1]]; K.prism(o if q > 0 else o, z - .14, z, col, floor); K.rail([(x, q*(hw(x) + w), z) for x in xs], 1.2, '6d7983', 4)
        if gun:
            for x in np.arange(a + 2.5, b - 1, every): K.mount(gun, x, q*(hw(x) + w*.62), z + .05, q); K.prism(rr(x - 1.5, x + 1.5, *sorted((q*(hw(x) + w - .02), q*(hw(x) + w + .9)))), z - .14, z + 1.15, col, floor)

def turret(K, name, x, z, face, n, w, l, h, cal, bl, col, top, barb=1.4, gap=2.6, drop=2.5):
    r = w*.46; t = np.arange(24)/24*2*np.pi; K.prism(np.c_[x + r*np.cos(t), r*np.sin(t)], z - drop, z + barb, col, top, solid=True); K.turrets.append(dict(n=name, p=[0, round(z + barb, 2), round(x - K.L/2, 2)], face=face, len=round(l*.45 + bl, 1))); return dict(name=name, x=x, z=z + barb, face=face, n=n, w=w, l=l, h=h, cal=cal, bl=bl, col=col, top=top, gap=gap)
def turret_mesh(K, d):                                                    # simplified solid gun house, drawn facing forward
    x, z, w, l, h = d['x'], d['z'], d['w'], d['l'], d['h']; a, b = x - l*.45, x + l*.55; K.prism([(a, -w*.30), (a, w*.30), (a + l*.22, w*.5), (b, w*.42), (b, -w*.42), (a + l*.22, -w*.5)], z + .1, z + h, d['col'], d['top'], .93, (l*.03, 0))
    for i in range(d['n']): y = (i - (d['n'] - 1)/2)*d['gap']; K.rod((a + .6, y, z + h*.5), (a - d['bl']*.35, y, z + h*.5 + .1), d['cal']*1.05, d['col'], d['cal']*.8, 10); K.rod((a - d['bl']*.35, y, z + h*.5 + .1), (a - d['bl'], y, z + h*.5 + .25), d['cal']*.78, d['col'], d['cal']*.62, 10)
    return d['name'], (x, 0, z)

def cv6():                                                                # as in 1942. The flight deck, its height, the island's blocks and every gun stand exactly where the first model had them: parts were only added
    import fit; P = US; K = Kit(246.7); D = K.split(); deck = lambda x: float(I(x, [0, 26, 27, 212, 246.7], [12.2, 11.0, 8.6, 8.6, 9.2])); h = Hull(246.7, 25.4, 7.9, deck, 8.5, 6, ent=.44, run=.34, dent=.30, sk=.30, dsk=.72, bw=25.0); h.steps = [26, 27]; K.hull = h
    h.build(K, P['side'], P['deck'], ports=[(5.6, 24, 222, 4.2), (3.1, 40, 205, 5.6)])
    H0, H1 = 8.6, 15.4; x0, x1 = 27, 221; ws = P['side']; U, S, T, CAP = P['up'], P['side'], P['deck'], '15171a'   # hangar: solid end blocks, piers between open roller doors
    K.box(x0, x0 + 13, -11.9, 11.9, H0, H1, ws, solid=True); K.box(x1 - 10, x1, -11.9, 11.9, H0, H1, ws, solid=True)
    for q in (-1, 1):
        e = np.linspace(x0 + 13, x1 - 10, 10); K.box(e[0], e[-1], *sorted((q*11.5, q*12.1)), H0 + 5.0, H1, ws)
        for i, x in enumerate(e): K.box(x - 1.7, x + 1.7, *sorted((q*11.5, q*12.1)), H0, H0 + 5.02, ws)
        for i in (2, 3, 6): K.box(e[i], e[i+1], *sorted((q*11.55, q*11.8)), H0, H0 + 5.02, P['up']); [D.box(e[i] + 1.7, e[i+1] - 1.7, *sorted((q*11.8, q*11.84)), z, z + .07, S) for z in np.arange(H0 + .6, H0 + 5, .62)]      # closed shutters and their slats
    K.solids.append([x0, x1, -12, 12, H0, 16.5]); hw = lambda x: float(I(x, [2, 12, 34, 214, 238, 245], [9.6, 11.4, 13.1, 13.1, 11.8, 10.8])); zf = lambda x: float(I(x, [2, 232, 239, 245], [17.0, 17.0, 16.6, 15.7]))
    top = flightdeck(K, 2, 245, hw, zf); [K.box(x, x + .5, -hw(x), hw(x), 15.5, 16.35, '39444e') for x in np.arange(6, 243, 5.5)]
    for x in (5, 11, 17, 23): [K.rod((x + 1, q*min(9.5, h.half(x + 1, 11) - .4), float(deck(x))), (x, q*8.6, 15.6), .26, P['up']) for q in (-1, 1)]; K.rod((x + 1, 0, float(deck(x))), (x, -5, 15.6), .18, P['up']); K.rod((x + 1, 0, float(deck(x))), (x, 5, 15.6), .18, P['up'])
    for x in (226, 233, 240): [K.rod((x, q*7.5, 9), (x, q*8.6, 15.6), .3, P['up']) for q in (-1, 1)]
    for q in (-1, 1):                                                     # gun galleries at the four corners, a splinter shield round each
        for a, b in ((22, 42), (206, 226)): K.prism([(a, q*11), (a + 1.5, q*16.4), (b - 1.5, q*16.4), (b, q*11)], 13.6, 14.5, P['side'], P['deck']); wall(K, [(a + .45, q*12.6), (a + 1.5, q*16.35), (b - 1.5, q*16.35), (b - .45, q*12.6)], 14.5, 1.0, S); [K.mount('us5', x, q*14.7, 14.5, q, look='us5o') for x in (a + 5.5, b - 5.5)]; [K.rod((x, q*11.4, 10), (x, q*15.6, 13.6), .2, P['side']) for x in (a + 4, b - 4)]; [fit.locker(D, x, q*12.9, 14.5, U, 1.2, .6, .8) for x in (a + 8.5, a + 10, a + 11.5)]; fit.ladder(D, (a + 10, q*12.14, 14.5), (a + 10, q*12.14, 16.9), (1, 0, 0), U)
    catwalk2(K, D, hw, 16.0, [(-1, 46, 100), (-1, 104, 140), (-1, 146, 202), (1, 46, 92), (1, 152, 202)], 1.9, P['side'], P['deck'], 'l20', 'o20', 6.2)
    y0, y1 = 10.3, 16.4; d = 17.0; yc = 13.4; K.box(94, 150, 11.6, 16.6, 14.8, d, P['side'], P['deck'], solid=True)                                             # island
    K.house(rr(103, 143, y0, y1, 1, front=2.6), d, d + 3.1, P['up'], P['deck']); K.house(rr(104, 141, y0 + .2, y1 - .2, 1, front=2.6), d + 3.1, d + 6.0, P['up'], P['deck']); K.house(rr(104.5, 117, y0 + .1, y1 - .1, .6, front=2.7), d + 6., d + 8.8, P['up'], P['deck'], win=(6, 7, 8, 5, 9, 4, 10)); K.house(rr(105.5, 114.5, y0 + .7, y1 - .7, .5, front=2.2), d + 8.8, d + 11.2, P['up'], P['deck'], win=(6, 7, 8))
    stack(K, 127, d + 6, d + 16.6, 8.6, 2.75, .0, U, n=28, p=3.2, band=1.3, skirt=.6, y=yc); K.box(118, 137, y0 + .6, y1 - .6, d + 6, d + 8, P['up']); K.tripod(111, yc, d + 11.2, d + 23, P['up'], 1.5, .24, 5, 5); K.box(110, 112.6, 11.6, 15.2, d + 20, d + 21.2, P['up'], P['deck'])
    fit.bedspring(D, 110.8, yc, d + 24.2, 5.4, 4.4, U, nx=8, ny=4); D.rail([(110, 11.6, d + 21.2), (112.6, 11.6, d + 21.2), (112.6, 15.2, d + 21.2), (110, 15.2, d + 21.2), (110, 11.6, d + 21.2)], 1., P['rail'], 9); fit.ladder(D, (111.27, yc, d + 11.2), (111.27, yc, d + 20), (0, 1, 0), U, .34, .42)   # the air-search radar at the truck, the fore top
    for x, z in ((108.6, d + 11.2), (139.5, d + 9.2)): K.prism(rr(x - 1.5, x + 1.5, 11.9, 14.9, .5), z, z + 2, P['up'], P['deck']); K.rod((x, 11.0, z + 1.2), (x, 15.8, z + 1.2), .2, P['up']); [D.box(x - 1.57, x - 1.48, yc + v - .18, yc + v + .18, z + 1.1, z + 1.45, GLASS) for v in (-.6, .6)]
    K.box(137.5, 141.5, 11.6, 15.2, d + 6, d + 9.2, P['up'], P['deck'])
    for x, z in ((98.5, d), (102, d + 3.1), (145.5, d + 3.1), (149, d)): K.box(x - 2.2, x + 2.2, 11.4, 16.0, d - .1, z, P['up']) if z > d else None; K.tub(x, 13.7, z + .1, 2.35, P['up'], P['deck']); K.mount('q40', x, 13.7, z + .15, 1, 'f' if x < 120 else 'a', look='q11')
    for x, y in ((196, -10.6), (52, 10.7)): K.rod((x, y, 17), (x, y, 17.4), .1, P['up'])
    # the island's fittings: scuttles and doors, rafts on the funnel, search lights on their platforms, the funnel's partitions and pipes, a pole mast abaft it with the aerials, flag bags, halyards
    for x in np.arange(107, 141, 3.4): fit.port(D, (x, y1 + .01, d + 1.9), (1, 0, 0), (0, 0, 1), (0, 1, 0), .15, rim='73818e', seg=8); fit.port(D, (x + 1, y1 - .19, d + 4.8), (1, 0, 0), (0, 0, 1), (0, 1, 0), .15, rim='73818e', seg=8); fit.port(D, (x + 1, y0 + .19, d + 4.8), (1, 0, 0), (0, 0, 1), (0, -1, 0), .15, rim='73818e', seg=8)
    for x in np.arange(112, 140, 4.6): fit.port(D, (x, y0 - .01, d + 2.0), (1, 0, 0), (0, 0, 1), (0, -1, 0), .15, rim='73818e', seg=8)
    for x in (109.5, 122, 136): fit.door(D, (x, y0 - .01, d), (1, 0, 0), (0, -1, 0), U)
    for q in (-1, 1):
        [fit.raft(D, (x, yc + q*2.95, d + 10.0), (1, 0, 0), (0, q*.08, 1)) for x in (121.5, 125, 129, 132.5)]; D.rod((111, yc + q*4.5, d + 21.8), (115.6, yc + q*2.2, d + 9.7), .012, ROPE, seg=3); D.rod((111, yc + q*4.8, d + 21.8), (136.6, yc + q*2.9, d + 23.5), .012, DARK, seg=3); K.rod((136.6, yc, d + 23.5), (136.6, yc + q*3, d + 23.5), .07, U, .04, 5); K.box(115.0, 116.6, *sorted((yc + q*1.0, yc + q*2.6)), d + 8.8, d + 9.7, U)
        for x in (120.5, 133.5): z = d + 12.5; K.box(x - 1.2, x + 1.2, *sorted((yc + q*2.6, yc + q*3.95)), z - .12, z, U, T); D.rail([(x - 1.2, yc + q*2.8, z), (x - 1.2, yc + q*3.9, z), (x + 1.2, yc + q*3.9, z), (x + 1.2, yc + q*2.8, z)], 1., P['rail'], 9); fit.searchlight(D, x, yc + q*3.35, z, U, .42, 90*q); [D.rod((x + k, yc + q*3.9, z - .1), (x + k, yc + q*2.8, z - 1.5), .05, U, seg=4) for k in (-1, 1)]
    [D.box(127 + k*2.9 - .08, 127 + k*2.9 + .08, yc - 2.3, yc + 2.3, d + 16.0, d + 16.63, CAP) for k in (-1, 1)]; [D.rod((135.95, yc + v, d + 8), (135.95, yc + v, d + 16.2), .09, CAP, seg=5) for v in (-.5, .5)]; D.rod((118.2, yc, d + 13), (117.7, yc, d + 13.3), .08, U, .16, 6); K.rod((136.6, yc, d + 8), (136.6, yc, d + 27), .2, U, .08, 7)
    # the boat and aircraft crane abaft the island, its jib lowered aft along the deck edge
    K.box(149.9, 152.3, 13.1, 16.4, 15.85, 16.0, S, T); K.rod((151.1, 14.8, 16.0), (151.1, 14.8, 23.0), .5, U, .34, 10); K.box(150.3, 152.0, 14.0, 15.6, 17.6, 19.4, U, T); ja, jb = np.array([151.6, 14.8, 19.0]), np.array([166.0, 15.3, 22.2])
    [D.rod(ja + (0, dy, dz), jb + (0, dy*.3, dz*.3), .07, U, seg=4) for dy, dz in ((-.45, 0), (.45, 0), (0, .8))]; D.rod((151.1, 14.8, 23.0), jb + (0, 0, .3), .02, DARK, seg=3); D.rod(jb, jb - (0, 0, 3.4), .02, DARK, seg=3); D.box(jb[0] - .15, jb[0] + .15, jb[1] - .1, jb[1] + .1, jb[2] - 3.9, jb[2] - 3.4, DARK)
    for t in np.linspace(.08, .95, 9): p = ja + (jb - ja)*t; k = 1 - .7*t; D.rodp([p + (0, -.45*k, 0), p + (0, .45*k, 0), p + (0, 0, .8*k), p + (0, -.45*k, 0)], .035, U, seg=3)
    # the landing signal officer's platform with its wind screen, port side aft; two radio masts lowered outboard, starboard forward
    yl = -hw(230.4); K.box(229, 231.8, yl - 2.1, yl + .05, 16.72, 16.86, S, T); wall(K, [(229.0, yl - 2.0), (229.0, yl - .1)], 16.86, 2.0, '596066', .05); D.rodp([(231.8, yl - .1, 16.8), (234.0, yl - .1, 16.4), (234.0, yl - 2.0, 16.4), (231.8, yl - 2.0, 16.8)], .04, U, seg=3); [D.rod((231.8 + k, yl - .1, 16.8 - k*.18), (231.8 + k, yl - 2.0, 16.8 - k*.18), .02, DARK, seg=3) for k in (.5, 1., 1.5)]
    for x in (57.8, 76.4): [D.rod((x + dx, 15.4, 16.9 + dz), (x + dx*.2, 27.5, 17.7 + dz*.2), .05, U, seg=3) for dx, dz in ((-.3, 0), (.3, 0), (0, .5))]; [D.rodp([(x - .3*k, y, 16.9 + (y - 15.4)*.066), (x + .3*k, y, 16.9 + (y - 15.4)*.066), (x, y, 16.9 + (y - 15.4)*.066 + .5*k), (x - .3*k, y, 16.9 + (y - 15.4)*.066)], .025, U, seg=3) for y, k in ((17, .9), (19.5, .75), (22, .6), (24.5, .42), (27, .25))]
    # boats under their booms in the hangar openings, anchors, the forecastle's gear, rails at both ends
    for q in (-1, 1):
        for x in (60, 72, 176): fit.boat(D, x, q*13.4, 11.8, 8.5, cover=CANVAS); [(D.rod((bx, q*12.1, 14.9), (bx, q*13.7, 14.6), .09, U, seg=5), D.rod((bx, q*13.4, 14.6), (bx, q*13.4, 12.9), .015, ROPE, seg=3)) for bx in (x + 1.6, x + 6.9)]
        fit.anchor(D, h, 9.0, 8.4, q, DARK, 1.6); fit.capstan(D, 14.5, q*2.2, deck(14.5), U, .55, .9); fit.chain(D, [(9.5, q*1.5, deck(9.5)), (14.0, q*2.2, deck(14.0))], w=.22, h=.12); [fit.bitts(D, x, q*(h.half(x, deck(x)) - .9), deck(x), U) for x in (8, 20, 226, 238)]
        D.rail([(x, q*(h.half(x, deck(x)) - .2), deck(x)) for x in np.linspace(3, 25.5, 8)], 1., P['rail'], 4); D.rail([(x, q*(h.half(x, deck(x)) - .2), deck(x)) for x in np.linspace(222, 244.5, 7)], 1., P['rail'], 4)
    parts = [('Deck', top, (2, 245, 13.1))]
    k2 = []; 
    for i, (x, y) in enumerate([(232, -4.4), (232, 4.4), (223, -6.2), (223, 5.2), (213.5, -1), (205, -6), (205, 5.4), (196, -.5), (187, -6.2), (187, 5), (178, -1)]): k2.append((x, y, 17.02, 4*(-1)**i, P['park']))
    return K, parts, k2, dict(name='USS Enterprise', type='carrier', nation='USA', T=7.9, B=25.4, D=8.6, disp=25500, kn=32.5, deckZ=17.0, deckX=[2, 245], deckW=13.1), []

def akagi():                                                              # as in 1941-42. The flight deck, its height, the island, the funnel and every gun stand exactly where the first model had them: parts were only added
    import fit; P = JP; K = Kit(260.7); D = K.split(); deck = lambda x: float(I(x, [0, 44, 45, 222, 223, 260.7], [12.6, 11.2, 11.2, 11.2, 8.2, 8.6])); h = Hull(260.7, 31.3, 8.7, deck, 9.5, 7, ent=.42, run=.36, pe=1.2, dent=.32, dpe=.95, sk=.26, dsk=.60, bw=30.4); h.steps = [44, 45, 222, 223]; K.hull = h
    h.build(K, P['side'], lambda x: P['deck'] if x < 45 or x > 222 else P['top'], ports=[(8.9, 30, 236, 3.6), (6.4, 34, 236, 4.4), (3.9, 48, 210, 5.2)]); U, S, T, MAT, CAB = P['up'], P['side'], P['deck'], '8f8a78', '474d50'
    w = lambda x: float(I(x, [44, 60, 200, 222], [12.4, 14.7, 14.7, 13.2])); K.solids.append([44, 222, -14.7, 14.7, 11.2, 19]); xs = np.linspace(44, 222, 34)
    for z0, z1, dw in ((11.2, 14.9, .0), (14.9, 18.7, -.35)): K.prism([(x, w(x) + dw) for x in xs] + [(x, -w(x) - dw) for x in xs[::-1]], z0, z1, P['side'], P['top'])
    for z in (12.9, 16.6):
        for q in (-1, 1):
            for x in np.arange(52, 216, 5.4): K.box(x, x + 1.5, *sorted((q*(w(x) - .1), q*(w(x) + .05))), z - .4, z + .5, '1c2124')
    for q in (-1, 1): [K.prism([(x, q*(w(x) - .2)) for x in np.linspace(a, b, 9)] + [(x, q*(w(x) + 1.4)) for x in np.linspace(a, b, 9)[::-1]], 14.75, 14.95, P['side'], P['deck']) or K.rail([(x, q*(w(x) + 1.35), 14.95) for x in np.linspace(a, b, 9)], 1.05, P['rail'], 4) for a, b in ((48, 112), (138, 220))]
    hw = lambda x: float(I(x, [13, 24, 60, 215, 245, 259.5], [10.2, 12.8, 15.2, 15.2, 13.6, 12.2])); zf = lambda x: float(I(x, [13, 40, 110, 200, 246, 259.5], [18.7, 19.1, 19.6, 19.3, 18.8, 17.6])); top = flightdeck(K, 13, 259.5, hw, zf, '596063', .6)
    for x in np.arange(17, 43, 6.2): [K.rod((x, q*min(10.5, h.half(x, 11) - .5), float(deck(x))), (x, q*min(10.5, h.half(x, 11) - .3), 18.4), .36, P['up'], seg=8) for q in (-1, 1)]; K.box(x - .2, x + .2, -hw(x), hw(x), 17.6, 18.5, P['up'])
    for x in np.arange(227, 257, 7): [K.rod((x, q*8.6, 8.3), (x, q*10.6, 18.2), .36, P['up'], seg=8) for q in (-1, 1)]; K.box(x - .2, x + .2, -hw(x), hw(x), 17.0, 17.9, P['up'])
    K.box(222.1, 222.4, -12.6, 12.6, 8.2, 18.6, P['side'])
    # what carries the overhangs: girders under the deck, ties and braces between the pillars
    for y in (-7, 0, 7): K.rod((13.6, y, zf(13.6) - .95), (44, y, zf(44) - .95), .28, U, seg=4); [K.rod((a, y*8/7, zf(a) - .95), (b, y*8/7, zf(b) - .95), .28, U, seg=4) for a, b in ((223, 246), (246, 258.6))]
    for q in (-1, 1):
        bx = list(np.arange(17, 43, 6.2)); by = [min(10.5, h.half(x, 11) - .4) for x in bx]; [K.rod((a, q*ya, 15.3), (b, q*yb, 15.3), .15, U, seg=5) for a, b, ya, yb in zip(bx[:-1], bx[1:], by[:-1], by[1:])]; [D.rod((a, q*ya, deck(a) + .3), (b, q*yb, 15.3), .08, U, seg=4) for a, b, ya, yb in zip(bx[:-1], bx[1:], by[:-1], by[1:])]
        sx = list(np.arange(227, 257, 7)); [K.rod((a, q*9.6, 13.2), (b, q*9.6, 13.2), .15, U, seg=5) for a, b in zip(sx[:-1], sx[1:])]; [D.rod((a, q*8.7, 8.7), (b, q*9.6, 13.2), .08, U, seg=4) for a, b in zip(sx[:-1], sx[1:])]; [D.rod((a, q*9.6, 13.2), (b, q*10.5, 17.8), .08, U, seg=4) for a, b in zip(sx[:-1], sx[1:])]
    path = [(15.2, 13.4, 3.1), (18.6, 13.2, 3.1), (21.2, 11.6, 3.0), (22.6, 9.2, 2.8), (23.0, 7.4, 2.7)]; R = []                                    # big downturned funnel, starboard
    for i, (y, z, r) in enumerate(path): t = np.arange(18)/18*2*np.pi; a = math.radians((0, -14, -42, -68, -76)[i]); R.append([(125 + 8.2*math.cos(q)*(1 - .02*i), y - r*math.sin(q)*math.sin(a), z + r*math.sin(q)*math.cos(a)) for q in t])
    K.grid(R, lambda i, j: P['up'] if i < 3 else '17191b', True); K.add(R[-1], [list(range(18))], '060606'); K.funnels.append([125, 23.2, 7.0, 7.5]); K.solids.append([117, 133, 14.7, 24.5, 7, 16.5]); K.funnel(139, 16.6, 13.5, 21.2, 3.4, 1.5, .0, P['up'])
    [K.rod((x, 15.0, 5.6), (x, 20.4, 8.9), .22, U, seg=6) for x in (119.5, 125, 130.5)]                                                                # the struts under it
    K.house(rr(106, 119, -18.4, -13.6, .6, front=1.6), 14.8, 19.8, P['side'], P['deck'], rail=False); K.house(rr(107, 118, -18.0, -13.9, .6, front=1.7), 19.8, 22.8, P['up'], P['deck']); K.house(rr(107.4, 115.5, -17.9, -14, .5, front=1.8), 22.8, 25.4, P['up'], P['deck'], win=(6, 7, 8, 5, 9, 10, 4)); K.house(rr(108, 113.6, -17.5, -14.4, .5, front=1.4), 25.4, 27.8, P['up'], P['deck'], win=(6, 7, 8)); K.rod((110.4, -16, 27.8), (110.4, -16, 29.4), 1.1, P['up'], seg=10); K.rod((110.4, -18.2, 28.9), (110.4, -13.8, 28.9), .22, P['up']); K.rod((116, -16, 22.8), (116, -16, 37), .22, P['up'], .08); K.rod((116, -19.5, 33), (116, -12.5, 33), .08, P['up'])
    # the island's fittings: rolled mats lashed round the bridge against splinters, the mast's legs and upper yard, halyards, signal lamps, scuttles, a door
    for o, z in ((rr(107.4, 115.5, -17.9, -14, .5, front=1.8), 22.85), (rr(108, 113.6, -17.5, -14.4, .5, front=1.4), 25.45)): c = np.mean(o, 0); o2 = [tuple(np.array(p) + (np.array(p) - c)/np.linalg.norm(np.array(p) - c)*.16) for p in o]; wall(D, o2 + o2[:1], z, .95, MAT, .3)
    [K.rod((118.0, -16 + q*1.2, 22.8), (116.1, -16 + q*.1, 31.5), .12, U, .09, 5) for q in (-1, 1)]; D.rod((116, -17.6, 35), (116, -14.4, 35), .04, U, seg=4); fit.ladder(D, (116.25, -16, 22.8), (116.25, -16, 31), (0, 1, 0), U, .34, .42)
    for q in (-1, 1): D.rod((116, -16 + q*3.3, 33), (117.4, -16 + q*1.7, 23.8), .012, ROPE, seg=3); D.rod((116, -16 + q*1.5, 33), (117.4, -16 + q*.9, 23.8), .012, ROPE, seg=3); fit.searchlight(D, 117.0, -16 + q*1.45, 22.8, U, .28, 90*q); D.rod((116, -16 + q*.1, 34.5), (107.6, -16 + q*1.4, 27.8), .016, DARK, seg=3)
    [fit.port(D, (x, -18.41, 17.6), (1, 0, 0), (0, 0, 1), (0, -1, 0), .15, rim='7b8386', seg=8) for x in (108.2, 110.6, 113, 115.4, 117.4)]; [(fit.port(D, (x, -18.01, 21.5), (1, 0, 0), (0, 0, 1), (0, -1, 0), .15, rim='7b8386', seg=8), fit.port(D, (x, -13.89, 21.5), (1, 0, 0), (0, 0, 1), (0, 1, 0), .15, rim='7b8386', seg=8)) for x in (109, 111.5, 114, 116.5)]; fit.door(D, (112.6, -13.59, zf(112.6)), (1, 0, 0), (0, 1, 0), U)
    for q in (-1, 1):
        for x in ((76, 86, 96) if q < 0 else (82, 92, 102)): K.tub(x, q*17.2, 15.2, 2.9, P['side'], P['deck']); K.mount('jp127', x, q*17.2, 15.25, q, look='jp12o'); K.rod((x, q*14.4, 12), (x, q*17, 14.8), .3, P['side'])
        for x in (52, 59, 66, 158, 167, 176, 185): K.tub(x, q*17.0, 17.0, 1.9, P['side'], P['deck']); K.mount('jp25', x, q*17.0, 17.05, q, look='t96'); K.rod((x, q*14.4, 14.9), (x, q*16.6, 16.6), .2, P['side'])
        for x in (196, 205, 214): K.prism([(x - 3.2, q*13.4), (x - 2.0, q*16.2), (x + 2.0, q*16.2), (x + 3.2, q*13.4)], 6.0, 9.2, P['side'], P['top']); K.rod((x, q*15.4, 7.7), (x + 1, q*22.4, 8.2), .2, P['up'], .15, 8)
        # a director in its own tub abaft the midships 25 mm, struts under the side galleries, radio masts lowered outboard, the boats aft on their chocks
        K.tub(150.5, q*16.7, 17.0, 1.3, S, T); K.rod((150.5, q*14.4, 14.9), (150.5, q*16.4, 16.6), .2, S); D.rod((150.5, q*16.7, 17.0), (150.5, q*16.7, 18.0), .16, U, seg=6); D.box(150.15, 150.85, q*16.7 - .4, q*16.7 + .4, 18.0, 18.5, U)
        for a, b in ((48, 112), (138, 220)): [D.rod((x, q*(w(x) + 1.3), 14.75), (x, q*(w(x) + .02), 13.5), .07, S, seg=4) for x in np.arange(a + 1.5, b, 6.1)]; fit.ladder(D, (a + 1, q*(w(a + 1) - .3), 14.95), (a + 1, q*(w(a + 1) - .3), 18.6), (1, 0, 0), U)
        for x in (70.8, 191.0):
            y0 = q*(hw(x) + .1); z0 = zf(x) - .25; [D.rod((x + dx, y0, z0 + dz), (x + dx*.2, y0 + q*12.5, z0 + .8 + dz*.2), .05, U, seg=3) for dx, dz in ((-.3, 0), (.3, 0), (0, .5))]
            for t, k in ((.12, .9), (.33, .75), (.55, .6), (.76, .42), (.95, .25)): y = y0 + q*12.5*t; z = z0 + .8*t; D.rodp([(x - .3*k, y, z), (x + .3*k, y, z), (x, y, z + .5*k), (x - .3*k, y, z)], .025, U, seg=3)
        for x in (228, 241): fit.boat(D, x, q*8.2, deck(x) + .45, 10, col='7a8083', cover=CANVAS); fit.cradle(D, x, q*8.2, deck(x), 10, U, .7)
        # the hull: anchors and cables, the degaussing cable, rails and mooring gear at both ends
        fit.anchor(D, h, 9.5, 9.2, q, DARK, 1.5); fit.capstan(D, 16.5, q*2.6, deck(16.5), U, .6, .95); fit.chain(D, [(10.5, q*1.8, deck(10.5)), (16.0, q*2.6, deck(16.0))], w=.24, h=.13)
        for a, b, k, dz in ((6, 221.4, 46, 1.25), (224, 256, 9, 1.0)): D.rodp([(lambda t: t[0] + t[3]*.09)(h.at(x, deck(x) - dz, q)) for x in np.linspace(a, b, k)], .09, CAB, seg=4)
        D.rail([(x, q*(h.half(x, deck(x)) - .25), deck(x)) for x in np.linspace(3, 43.5, 10)], 1., P['rail'], 4); D.rail([(x, q*max(0., h.half(x, deck(x)) - .25), deck(x)) for x in (*np.linspace(224, 254, 8), 256.6, 258.4, 259.5, 260.2)], 1., P['rail'], 4); [fit.bitts(D, x, q*(h.half(x, deck(x)) - 1.0), deck(x), U) for x in (9, 22, 36, 230, 246, 255)]
    [catwalk2(K, D, hw, z, [(q, a, b)], 1.2, S, T, None, None) for q, a, b, z in ((-1, 121, 147, 18.3), (-1, 190, 221, 17.95), (1, 190, 221, 17.95), (1, 106, 116, 18.4))]   # walk ways under the deck edge where no gun tub stands
    fit.staff(D, 1.2, 0, deck(1.2), 2.6, U); fit.staff(D, 259.6, 0, deck(259.6), 3.0, U, .15)
    park = [(x, y, 18.4 if x > 246 else 18.95, 3*(-1)**i, P['park']) for i, (x, y) in enumerate([(249, -5), (249, 5.4), (239, 0), (230, -6.8), (230, 6.2), (220, -.4), (211, -7), (211, 6.6), (201, 0), (192, -6.6), (192, 6.8)])]
    return K, [('Deck', top, (13, 259.5, 15.2))], park, dict(name='IJN Akagi', type='carrier', nation='Japan', T=8.7, B=31.3, D=11.2, disp=41300, kn=31.5, deckZ=19.4, deckX=[13, 259], deckW=15.2), []

def sodak():
    P = US; K = Kit(207.3); deck = lambda x: I(x, [0, 50, 120, 207.3], [9.8, 7.4, 6.4, 6.8]); h = Hull(207.3, 33.0, 11.0, deck, 7, 4, ent=.42, run=.36, pe=1.05, dent=.34, dpe=.85, sk=.32, dsk=.58, flare=1.7); K.hull = h; h.build(K, P['side'], P['wood'], ports=[(4.6, 16, 48, 3), (4.4, 160, 196, 3.4)])
    T = [turret(K, 'T1', 48, 7.6, 'f', 3, 11.4, 13.6, 3.3, .42, 13.4, P['up'], P['deck'], .7, 3.0), turret(K, 'T2', 65, 7.0, 'f', 3, 11.4, 13.6, 3.3, .42, 13.4, P['up'], P['deck'], 4.4, 3.0), turret(K, 'T3', 157, 6.6, 'a', 3, 11.4, 13.6, 3.3, .42, 13.4, P['up'], P['deck'], .8, 3.0)]
    K.house(rr(73, 146, -12.6, 12.6, 5, front=8), 6.2, 10.0, P['side'], P['deck']); K.house(rr(76, 141, -9.6, 9.6, 3, front=6), 10.0, 13.4, P['up'], P['deck']); K.house(rr(78, 101, -6.4, 6.4, 2, front=4.5), 13.4, 17.0, P['up'], P['deck']); K.house(rr(80, 97, -5.2, 5.2, 1.5, front=4), 17, 20.2, P['up'], P['deck'], win=(6, 7, 8, 5, 9)); K.house(rr(82, 94, -4.2, 4.2, 1.5, front=3.4), 20.2, 23.2, P['up'], P['deck'], win=(6, 7, 8, 5, 9))
    K.prism(rr(85, 92.5, -2.6, 2.6, 1.6), 23.2, 34, P['up'], P['deck'], .82, solid=True); K.house(rr(84.4, 92.8, -3.5, 3.5, 1.4), 30, 31.2, P['up'], P['deck'], rail=False, solid=False); K.rod((88.6, 0, 34), (88.6, 0, 37), 1.7, P['up'], 1.5, 12); K.rod((88.6, -4.6, 36), (88.6, 4.6, 36), .35, P['up'], seg=8); K.rod((91.6, 0, 33), (91.6, 0, 47), .22, P['up'], .06); K.box(91.2, 91.4, -2.8, 2.8, 38, 42.6, '2c343c'); K.rod((91.6, -5, 43.6), (91.6, 5, 43.6), .09, P['up'])
    K.funnel(110, 0, 13.4, 29.5, 5.4, 3.6, .10, P['up']); K.house(rr(120, 137, -5, 5, 1.5), 13.4, 18.4, P['up'], P['deck']); K.prism(rr(123, 131, -2.6, 2.6, 1.2), 18.4, 25.5, P['up'], P['deck'], .85, solid=True); K.rod((127, 0, 25.5), (127, 0, 28), 1.6, P['up'], 1.4, 12); K.rod((127, -4.2, 27.2), (127, 4.2, 27.2), .33, P['up'], seg=8); K.tripod(121.5, 0, 18.4, 36, P['up'], 1.8, .24, 5, 5)
    for q in (-1, 1):
        for x, z in ((85, 10), (96.5, 13.4), (108, 10), (119.5, 13.4), (131, 10)): y = 11.0 if z < 11 else 9.2; K.rod((x, q*y, z - 3.3), (x, q*y, z + .3), 2.4, P['up'], seg=14); K.mount('us5t', x, q*y, z + .3, q)
        for x, y, z in ((77, 7, 13.4), (103, 6.4, 17.6), (117, 5.2, 18.2), (139, 6.8, 13.4), (148, 5.4, 10.6), (172, 9.2, 6.9)): K.box(x - 1.6, x + 1.6, *sorted((q*(y - 1.6), q*(y + 1.6))), z - 4.3, z, P['up']) if z > 7 else None; K.tub(x, q*y, z, 2.3, P['up'], P['deck']); K.mount('q40', x, q*y, z + .05, q)
        for x, y, z in ((30, 5, 8.6), (34, 6, 8.4), (38, 7, 8.2), (91, 12.4, 10), (102, 12.4, 10), (114, 12.4, 10), (125, 12.4, 10), (180, 9, 6.9), (184, 8.6, 6.9), (188, 8, 6.9), (192, 7.2, 6.9)): K.mount('l20', x, q*y, z, q)
        K.rail([(x, q*(h.half(x, float(deck(x))) - .25), float(deck(x))) for x in np.linspace(4, 202, 40)], 1.05, P['rail'], 4.5); K.rod((193, q*7.5, 7.6), (178, q*8.6, 7.8), .5, P['up'], seg=4); [K.boat(x, q*7.4, 14.2, 9) for x in (106, )]
    K.rod((201, 0, 6.8), (201, 0, 12), .35, P['up'], .3); K.rod((201, 0, 11), (190, 0, 15.5), .22, P['up'], .12); [K.rod((x, y, 7.6), (x + .8, y, 7.6), .5, P['deck']) for x in (20, 24) for y in (-2.4, 2.4)]
    return K, [], [], dict(name='USS South Dakota', type='battleship', nation='USA', T=11.0, B=33.0, D=6.6, disp=44519, kn=27.5), T

def haruna():
    P = JP; K = Kit(222); deck = lambda x: I(x, [0, 40, 148, 149, 222], [9.8, 7.8, 7.4, 4.9, 5.2]); h = Hull(222, 31, 9.7, deck, 7, 6, ent=.44, run=.38, pe=1.15, dent=.36, dpe=.95, sk=.22, dsk=.46, flare=1.6); h.steps = [148, 149]; K.hull = h; h.build(K, P['side'], P['wood'], ports=[(5.4, 14, 60, 2.8), (3.0, 160, 210, 3)])
    g = dict(n=2, w=9.6, l=11.4, h=3.0, cal=.40, bl=12.6, col=P['up'], top=P['top'], gap=2.9); T = [turret(K, 'T1', 45, 7.6, 'f', barb=.8, **g), turret(K, 'T2', 60, 7.6, 'f', barb=4.0, **g), turret(K, 'T3', 140, 7.4, 'a', barb=1.2, **g), turret(K, 'T4', 170, 5.0, 'a', barb=1.0, **g)]
    K.house(rr(68, 132, -10.4, 10.4, 3, front=6), 7.4, 10.4, P['side'], P['deck']); K.house(rr(70, 92, -7.4, 7.4, 2, front=5), 10.4, 14.4, P['up'], P['deck'], win=(6, 7, 8, 5, 9))
    z = 14.4                                                              # tall stacked bridge tower
    for i, (a, b, w, t) in enumerate(((71, 88, 6.4, 3.4), (72, 87, 5.0, 3.2), (71.4, 86, 5.6, 3.0), (73, 85.5, 4.4, 3.2), (72.2, 85, 4.9, 2.8), (74, 84, 3.6, 3.0), (73.2, 83.4, 4.2, 2.6), (75, 82.4, 3.0, 2.4))): K.house(rr(a, b, -w, w, 1.2, front=w*.8), z, z + t, P['up'], P['deck'], win=(6, 7, 8, 5, 9) if i in (0, 2, 4, 6) else None, rail=i % 2 == 0); z += t
    K.rod((78.6, 0, z), (78.6, 0, z + 2.4), 1.7, P['up'], 1.5, 12); K.rod((78.6, -5, z + 1.4), (78.6, 5, z + 1.4), .36, P['up'], seg=8); K.rod((83.5, 0, z), (83.5, 0, z + 10), .18, P['up'], .05); K.rod((83.5, -4.5, z + 4), (83.5, 4.5, z + 4), .08, P['up'])
    K.funnel(99, 0, 10.4, 27, 4.0, 3.2, .02, P['up']); K.funnel(118, 0, 10.4, 25.5, 3.7, 3.0, .02, P['up']); K.house(rr(106, 112, -5, 5, 1), 10.4, 14.8, P['up'], P['deck']); K.house(rr(147, 160, -4.6, 4.6, 1.5), 4.9, 11, P['up'], P['deck']); K.prism(rr(149, 156, -2.8, 2.8, 1), 11, 20.5, P['up'], P['deck'], .85, solid=True); K.rod((152.5, 0, 20.5), (152.5, 0, 22.4), 1.5, P['up'], seg=12); K.rod((152.5, -4, 21.6), (152.5, 4, 21.6), .3, P['up']); K.tripod(128.5, 0, 10.4, 33, P['up'], 2.2, .26, 6, 7); K.rod((128.5, 0, 16), (137, 0, 24), .22, P['up'], .12)
    for q in (-1, 1):
        for x in (78, 86, 94, 102, 110, 118, 126): b = h.half(x, 5.4); K.prism([(x - 2.6, q*(b - .8)), (x - 1.3, q*(b + .55)), (x + 1.3, q*(b + .55)), (x + 2.6, q*(b - .8))], 4.0, 6.6, P['side']); K.rod((x, q*b, 5.4), (x - 1.4, q*(b + 5), 5.7), .15, P['up'], .1)
        for x in (92, 104, 116): K.tub(x, q*8.6, 11.2, 2.7, P['up'], P['deck']); K.mount('jp127', x, q*8.6, 11.25, q); K.rod((x, q*8.6, 7.4), (x, q*8.6, 10.7), 1.3, P['up'], seg=10)
        for x, y, zz in ((70, 7.6, 11.6), (97, 6.6, 16.4), (103, 6.4, 16.4), (113, 6.4, 16), (119, 6.6, 16), (124, 7, 11.6), (131, 6.8, 11.6), (158, 4.4, 11.8), (182, 8, 5.2), (190, 7.2, 5.2)): K.rod((x, q*y, zz - 4.4), (x, q*y, zz), .7, P['up'], seg=8) if zz > 6 else None; K.tub(x, q*y, zz, 1.8, P['up'], P['deck']); K.mount('jp25', x, q*y, zz + .05, q)
        K.rail([(x, q*(h.half(x, float(deck(x))) - .25), float(deck(x))) for x in np.linspace(4, 147, 30)], 1.05, P['rail'], 4.5); K.rail([(x, q*(h.half(x, float(deck(x))) - .25), float(deck(x))) for x in np.linspace(150, 216, 14)], 1.05, P['rail'], 4.5); [K.boat(x, q*5.2, 11.2, 9.5) for x in (107, 122)]
    K.rod((186, 6, 6), (200, 6.4, 6.2), .5, P['up'], seg=4); return K, [], [], dict(name='IJN Haruna', type='battleship', nation='Japan', T=9.7, B=31.0, D=7.0, disp=36600, kn=30.5), T

def block(K, o, z0, top, col, tc, k=1., solid=True):                       # a house whose roof follows the sheer: top is a height or a function of x
    K.prism(o, z0, [top(p[0]) for p in o] if callable(top) else top, col, tc, k, solid=solid)
def wall(K, P, z, h, col, th=.07):                                         # a thin screen along the points P [(x, y)], standing on z (a height or a function of x)
    for a, b in zip(P[:-1], P[1:]): a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; l = np.linalg.norm(d); d /= l; za = z(a[0]) if callable(z) else z; K.obox((*a, za), (*d, ((z(b[0]) if callable(z) else z) - za)/l), (-d[1], d[0], 0), (0, 0, 1), -th/2, l + th/2, -th/2, th/2, 0, h, col)
def arc(cx, cy, r, a0, a1, n=8, ry=None): return [(cx - r*math.cos(math.radians(a)), cy + (ry or r)*math.sin(math.radians(a))) for a in np.linspace(a0, a1, n + 1)]   # points on a circle, 0 degrees = straight ahead, 90 = to starboard
def stack(K, x, z0, z1, a, b, rake, col, cap='15171a', n=24, p=2.6, band=.9, skirt=.8, y=0.):   # a flat-sided funnel: fore-and-aft half length a, half width b, dark cap, the inside dark
    t = np.arange(n)/n*2*np.pi; sq = lambda v: np.sign(v)*np.abs(v)**(2/p); E = lambda z, k, kb=None: np.c_[x + rake*(z - z0) + a*k*sq(np.cos(t)), y + b*(kb or k)*sq(np.sin(t)), np.full(n, z)]; h = z1 - z0
    Z = [(z0, 1.10, 1.22), (z0 + skirt, 1.02, 1.04), (z0 + skirt + .12, 1., 1.), (z1 - band, 1., 1.), (z1 - band + .01, 1.035, 1.05), (z1, 1.035, 1.05), (z1, .9, .84), (z1 - 1.4, .88, .82)]
    K.grid([E(*q) for q in Z], lambda i, j: col if i < 3 else cap, True); K.add(E(z1 - 1.4, .88, .82), [list(range(n))], '050505'); K.funnels.append([round(x + rake*h, 2), y, round(z1, 2), a]); K.solids.append([x - a, x + a + rake*h, y - b, y + b, z0, z1])
    for q in (-1, 1): [K.D.rod((x + rake*(z - z0) + s*a*.55, y + q*b*1.01, z), (x + rake*(z - z0) + s*a*.55 + .18, y + q*b*1.01 + q*.05, z), .022, cap, seg=3) for s in (-.2,) for z in np.arange(z0 + skirt + .5, z1 - band, .42)]   # rungs up each side

def catwalk2(K, D, hw, z, spans, w, col, floor, gun, look, every=6., rail='6d7983', reach=1.0, drop=1.7):   # the walk ways of the reworked carriers: hung on struts, each gun in a bay with a splinter shield, lockers between, rafts below the edge. Guns stand where catwalk() put them
    import fit
    for q, a, b in spans:
        xs = np.linspace(a, b, max(2, int((b - a)/8))); o = [(x, q*(hw(x) - .05)) for x in xs] + [(x, q*(hw(x) + w)) for x in xs[::-1]]; K.prism(o, z - .14, z, col, floor); D.rail([(x, q*(hw(x) + w), z) for x in xs], 1.1, rail, 4); gx = list(np.arange(a + 2.5, b - 1, every)) if gun else []
        for x in gx: yo = q*(hw(x) + w); K.mount(gun, x, q*(hw(x) + w*.62), z + .05, q, look=look); K.prism([(x - 1.5, yo - q*.05), (x - 1.25, yo + q*.8), (x + 1.25, yo + q*.8), (x + 1.5, yo - q*.05)], z - .14, z, col, floor); wall(K, [(x - 1.5, yo), (x - 1.25, yo + q*.8), (x + 1.25, yo + q*.8), (x + 1.5, yo)], z, 1.1, col)
        for x in np.arange(a + 1, b, 3.1): D.rod((x, q*(hw(x) + w - .1), z - .14), (x, q*(hw(x) - reach), z - drop), .06, col, seg=4)
        for i, x in enumerate(gx[:-1]):
            xm = x + every/2; fit.locker(D, xm, q*(hw(xm) + .45), z, col, .9, .45, .6)
            if i % 2 == 0: fit.raft(D, (xm, q*(hw(xm) + w + .2), z - .75), (1, 0, 0), (0, q*.15, 1))
        fit.ladder(D, (a + .5, q*(hw(a) + .04), z), (a + .5, q*(hw(a) + .04), z + 1.0), (1, 0, 0), col)
def fletcher():                                                            # as in mid 1943: round bridge, five twin 40 mm, both torpedo mounts on the long deck house
    import fit; P = US; K = Kit(114.8); D = K.split(); deck = curve([0, 8, 20, 36, 55, 85, 114.8], [6.9, 6.2, 5.3, 4.6, 4.05, 3.55, 3.3]); h = Hull(114.8, 12.0, 4.3, deck, 6, 3.5, ent=.50, run=.40, pe=1.25, dent=.36, dpe=.85, sk=.42, dsk=.60, flare=1.8, cut=.06); K.hull = h; h.build(K, P['side'], P['deck'], n=64, bootz=.35)
    o1 = lambda x: deck(x) + 2.55; U, S, T = P['up'], P['side'], P['deck']; edge = lambda x, d=.3: h.half(x, deck(x)) - d; B2, B3 = 9.95, 12.3
    # houses: the forward one carries No. 2 gun and the bridge, the long one amidships both funnels and the tubes, the after one Nos. 3 and 4 guns
    block(K, rr(24.6, 46.6, -3.85, 3.85, .4, front=3.85), 4.1, o1, U, T); block(K, rr(46.5, 78.6, -2.75, 2.75, .3), 3.4, o1, U, T); block(K, rr(78.5, 95.9, -3.05, 3.05, .7), 3.3, o1, U, T)
    block(K, rr(32.2, 44.7, -3.3, 3.3, .5, front=1.3), 6.6, B2, U, T); K.house(rr(36.0, 41.9, -2.85, 2.85, .4, front=2.85), B2, B3, U, T, rail=False)                                     # the level under the bridge; the wheel house with its round front
    for q in (-1, 1):
        K.box(37.6, 43.6, *sorted((q*2.8, q*4.45)), B2 - .14, B2, U, T); wall(K, [(43.6, q*4.45), (38.4, q*4.45), (37.6, q*3.9), (37.6, q*2.85)], B2, 1.15, U); [D.rod((x, q*4.3, B2 - .1), (x, q*3.84, 7.9), .05, U, seg=4) for x in (38.2, 40.6, 43.0)]   # bridge wings with their wind screens, braced to the house below
        K.tub(33.9, q*1.95, B2 + .05, 1.8, U, T); K.mount('q40', 33.9, q*1.95, B2 + .1, q, look='b40'); D.rod((37.2, q*1.9, B3), (37.2, q*1.9, B3 + 1.15), .06, U, seg=5); D.box(37.02, 37.38, q*1.9 - .22, q*1.9 + .22, B3 + 1.15, B3 + 1.4, DARK)   # the forward 40 mm side by side before the wheel house, their directors on its roof
    wall(K, arc(38.85, 0, 2.8, -90, 90, 10) + [(41.9, 2.8), (41.9, -2.8), (38.85, -2.8)], B3, 1.0, U); K.rod((38.9, 0, B3), (38.9, 0, B3 + 1.15), 1.22, U, seg=16); fit.director37(K, D, 38.9, 0, B3 + 1.15, U, T)
    for a in np.linspace(-78, 78, 9): c, sn = math.cos(math.radians(a)), math.sin(math.radians(a)); fit.port(D, (38.85 - 2.85*c, 2.85*sn, B2 + 1.5), (sn, c, 0), (0, 0, 1), (-c, sn, 0), .2, seg=8)
    # funnels, tubes, the waist 40 mm on their platform, the search light
    stack(K, 50.6, o1(50.6) - .05, 13.9, 2.3, 1.25, .05, U); stack(K, 64.6, o1(64.6) - .05, 13.5, 2.3, 1.25, .05, U); fit.tubes(D, 57.5, 0, o1(57.5), 5, U, T); fit.tubes(D, 74.5, 0, o1(74.5), 5, U, T, house=True, face='a')
    for x in (50.6, 64.6): [D.rod((x + s*2.42 + .05*k, y, o1(x) + .8), (x + s*2.42 + .05*(13.2 - o1(x)), y, 13.6 - .4*(s < 0)), .07, '15171a', seg=5) for s, y, k in ((-1, .35, 1), (-1, -.35, 1), (1, 0, 1))]; [fit.vent(D, x + s*3.3, q*1.9, o1(x), U, .55, .3) for s in (-1, 1) for q in (-1, 1)]; [K.box(x - 1.3, x + 1.3, *sorted((q*1.5, q*2.6)), o1(x) - .1, o1(x) + .75, U, T) for q in (-1, 1)]
    D.box(47.75, 48.65, -.5, .5, 11.5, 11.58, U); D.rod((48.1, -.2, 11.58), (47.75, -.2, 11.9), .1, U, .17, 6); D.rod((48.2, .25, 11.58), (48.2, .25, 12.2), .05, BRASS, seg=4)                 # siren and whistle on a bracket on the fore side of No. 1
    for q in (-1, 1): z = o1(69.5) + .4; K.box(66.1, 71.4, *sorted((q*1.2, q*3.5)), z - .25, z, U, T); K.tub(69.5, q*3.0, z, 1.65, U, T); K.mount('q40', 69.5, q*3.0, z + .05, q, look='b40'); [D.rod((x, q*4.2, deck(x)), (x, q*3.9, z - .45), .07, U, seg=5) for x in (68.5, 70.5)]; K.tub(66.9, q*3.0, z + .75, .6, U, T, h=.95, n=8); D.rod((66.9, q*3.0, z - .1), (66.9, q*3.0, z + .3), .3, U); D.rod((66.9, q*3.0, z + .75), (66.9, q*3.0, z + 1.75), .05, DARK); D.box(66.75, 67.05, q*3.0 - .2, q*3.0 + .2, z + 1.75, z + 1.95, DARK)
    K.rod((68.3, 0, o1(68.3)), (68.3, 0, 9.3), .45, U, seg=10); K.rod((68.3, 0, 9.3), (68.3, 0, 9.42), 1.05, U, seg=12); D.rail(arc(68.3, 0, 1.0, 0, 360, 8) and [(*p, 9.42) for p in arc(68.3, 0, 1.0, 0, 360, 8)], 1., P['rail'], 9); fit.searchlight(D, 68.3, 0, 9.42, U, .46, 180)
    # guns
    for x, z, f in ((19, deck(19), 'f'), (28.5, o1(28.5), 'f'), (81, o1(81), 'a'), (90.5, o1(90.5), 'a'), (101, deck(101), 'a')): K.rod((x, 0, z - .5), (x, 0, z + .2), 1.72, U, seg=18); K.mount('us5', x, 0, z + .2, 0, f, look='us5h')
    K.rod((86, 0, o1(86)), (86, 0, 8.55), 1.15, U, seg=12); K.tub(86, 0, 9.0, 1.7, U, T); K.mount('q40', 86, 0, 9.05, 0, 'a', look='b40')
    for q in (-1, 1): [K.mount('l20', x, q*(edge(x, .9) if y is None else y), z, q, look='o20') for x, y, z in ((56.3, None, deck(56.3)), (61.2, None, deck(61.2)), (66.0, None, deck(66.0)), (106, 2.45, deck(106)))]
    # mast: a pole with one yard; surface-search radar on a bracket, the air-search "bedspring" at the truck
    mx = lambda z: 43.3 + .03*(z - B2); D.rod((mx(B2), 0, B2), (mx(24.8), 0, 24.8), .21, U, .12, 8); D.rod((mx(24.8), 0, 24.8), (mx(26.9), 0, 26.9), .09, U, .05, 5); D.rod((mx(21.6), -3.4, 21.6), (mx(21.6), 3.4, 21.6), .06, U, seg=4); fit.bedspring(D, mx(25.0) - .25, 0, 24.9, 4.4, 1.45, U)
    D.rod((mx(23.2) - .9, 0, 23.2), (mx(23.2), 0, 23.2), .05, U, seg=4); fit.dish(D, (mx(23.2) - .95, 0, 23.75), (-1, 0, 0), 1.1, .5, U); D.rod((mx(23.2) - .95, 0, 23.2), (mx(23.2) - .95, 0, 23.5), .06, U, seg=4); K.rod((mx(19.4), 0, 19.4), (mx(19.4), 0, 19.5), .75, U, seg=8); fit.ladder(D, (mx(B2) + .24, 0, B2), (mx(19.4) + .24, 0, 19.4), (0, 1, 0), U, .34, .42)
    for q in (-1, 1): D.rod((mx(21.4), q*.1, 21.4), (45.6, q*3.2, B2), .016, DARK, seg=3); D.rod((mx(21.4), q*.1, 21.4), (40.2, q*2.75, B3), .016, DARK, seg=3); D.rod((mx(21.6), q*3.3, 21.6), (42.6, q*4.3, B2 + 1.), .012, ROPE, seg=3); D.rod((mx(21.6), q*2.2, 21.6), (68.3, q*.5, 11.6), .012, DARK, seg=3)   # stays, signal halyards, the aerials aft to the search-light tower
    D.rod((68.3, -.6, 11.6), (68.3, .6, 11.6), .03, U, seg=3); D.rod((68.3, 0, 9.42), (68.9, 0, 11.6), .03, U, seg=3)
    # boats in their davits abreast No. 1 funnel, rafts, the after deck with its depth charges
    for q in (-1, 1):
        y = q*4.55; fit.boat(D, 46.4, y, deck(50) + .42, 7.6, cover=CANVAS); fit.cradle(D, 46.4, y, deck(50) - .05, 7.6, U); [fit.davit(D, x, q*(edge(x, .25)), deck(x), -q, U, 3.0, .9) and D.rod((x, q*(edge(x, .25) - .9), deck(x) + 3.0), (x, y, deck(50) + 1.5), .014, ROPE, seg=3) for x in (47.5, 52.9)]
        for x, z in ((40.5, 5.9), (84.5, 4.9), (89.5, 4.85)): w = 3.87 if x < 46 else 3.07; fit.raft(D, (x, q*(w + .22), z + .35), (1, 0, 0), (0, q*.12, 1))
        for x in (81.2, 85.8, 90.4): fit.kgun(D, x, q*edge(x, .75), deck(x), q, U)
        fit.dcrack(D, 107.9, q*1.45, deck(110), U); D.rod((112.2, q*.42, deck(112) + .32), (113.5, q*.42, deck(113) + .32), .3, U, seg=8)                # stern racks, smoke generators between them
        for a, b, n in ((1.2, 45.5, 13), (54.6, 113.2, 17)): D.rail([(x, q*edge(x, .15), deck(x)) for x in np.linspace(a, b, n)], 1., P['rail'], 4)
        D.rail([(x, q*3.7, o1(x)) for x in (30.5, 32.2)], 1., P['rail'], 4); D.rail([(x, q*3.2, B2) for x in (43.6, 44.6)] + [(44.6, 0, B2)], 1., P['rail'], 4); D.rail([(x, q*2.65, o1(x)) for x in np.linspace(46.8, 67.4, 7)], 1., P['rail'], 4); D.rail([(x, q*2.95, o1(x)) for x in np.linspace(79, 95.2, 6)] + [(95.8, q*2.2, o1(95.8)), (95.8, 0, o1(95.8))], 1., P['rail'], 4)
        D.rail([(x, y, o1(x)) for x, y in arc(28.45, 0, 3.7, 0, 90*q, 6)] + [(30.5, q*3.7, o1(30.5))], 1., P['rail'], 9)
        fit.anchor(D, h, 5.2, deck(5.2) - 1.5, q, DARK, .9); fit.chain(D, [(5.6, q*1.0, deck(5.6)), (10.3, q*.75, deck(10.3))]); fit.capstan(D, 10.8, q*.75, deck(10.8), U, .3, .6)
        for x in (7.5, 15, 24, 62, 98, 109): fit.bitts(D, x, q*edge(x, .65), deck(x), U); fit.chock(D, x + 1.2, q*edge(x + 1.2, .12), deck(x + 1.2), q, U)
        for x in (29, 36.5, 43.5): fit.door(D, (x, q*3.86, deck(x)), (1, 0, 0), (0, q, 0), U)
        for x in (49, 55.5, 62.5, 72.5): fit.door(D, (x, q*2.76, deck(x)), (1, 0, 0), (0, q, 0), U)
        for x in (80.5, 87.5, 93.5): fit.door(D, (x, q*3.06, deck(x)), (1, 0, 0), (0, q, 0), U)
        for x in (26.5, 31.5, 34, 39, 41.5): fit.port(D, (x, q*3.855, o1(x) - .85), (1, 0, 0), (0, 0, 1), (0, q, 0), .17) if x > 28.5 else None
        fit.stairs(D, (46.0, q*4.25, deck(46)), (43.9, q*4.25, o1(43.9)), (0, 1, 0), U); fit.stairs(D, (98.2, q*1.9, deck(98.2)), (96.0, q*1.9, o1(96)), (0, 1, 0), U); fit.ladder(D, (44.75, q*1.7, o1(44.7)), (44.75, q*1.7, B2), (0, 1, 0), U); fit.ladder(D, (41.95, q*1.5, B2), (41.95, q*1.5, B3), (0, 1, 0), U); fit.ladder(D, (60, q*2.78, deck(60)), (60, q*2.78, o1(60)), (1, 0, 0), U)
        fit.searchlight(D, 43.0, q*4.1, B2 + .0, U, .17, 90*q); K.box(42.2, 44.2, *sorted((q*2.2, q*3.1)), B2, B2 + .95, U)                                 # signal lamp on each wing, flag bags
        a, _, _, n = h.at(104.2, 1.0, q); b = h.at(108.8, .9, q)[0]; m = (a + b)/2 + n*1.25; D.rodp([a, m - (1.3, 0, 0), m + (1.3, 0, 0), b], .07, S, seg=5); D.rod(h.at(106.5, .5, q)[0], m, .05, S, seg=4)   # propeller guard
        for x, yy in ((22.5, 1.5), (14, 1.2), (97.6, 2.3)): fit.vent(D, x, q*yy, deck(x), U); fit.locker(D, 104.2, q*1.6, deck(104), U); fit.locker(D, 16.2, q*2.3, deck(16), U, yaw=90)
        for x in (56.3, 61.2, 66.0): fit.locker(D, x + 1.3, q*edge(x, .9), deck(x), U, .7, .5, .6)
    D.box(11.6, 12.8, -.6, .6, deck(12.2), deck(12.2) + .35, U); D.box(23.2, 24.2, -.5, .5, deck(23.7), deck(23.7) + .3, U); fit.staff(D, .5, 0, deck(.5), 2.6, U); fit.staff(D, 114.2, 0, deck(114), 2.4, U, .12); D.rod((.25, 0, deck(0) - .15), (.25, 0, deck(0) + .12), .3, S, seg=7)
    fit.reel(D, 25.6, 3.2, deck(25.6), U, axis=(0, 1, 0)); fit.reel(D, 96.8, -2.4, deck(96.8), U)
    return K, [], [], dict(name='USS Fletcher', type='destroyer', nation='USA', T=4.3, B=12.0, D=4.0, disp=2500, kn=36.5, no=[10.5 - 57.4, 3.35, 1.25]), []   # no: her number on the bows (drawn by the hull's shader): metres aft of amidships, foot above the water, height

def kagero():                                                             # as in 1942: forecastle to abaft the bridge, three twin 12.7 cm gun houses, two shielded quadruple torpedo mounts with their reloads, no radar yet
    import fit; P = JP; K = Kit(118.5); D = K.split(); fc = curve([0, 9, 22, 41], [7.2, 6.3, 5.6, 5.2]); deck = lambda x: fc(x) if x < 41 else float(I(x, [41, 41.6, 118.5], [5.2, 2.9, 2.6]))
    h = Hull(118.5, 10.8, 3.8, deck, 5, 3.5, ent=.50, run=.40, pe=1.25, dent=.34, dpe=.9, sk=.42, dsk=.58, flare=1.9, cut=.06); h.steps = [41, 41.6]; K.hull = h; h.build(K, P['side'], lambda x: P['side'] if 40.99 < x < 41.62 else P['deck'], n=64, bootz=.3)   # the face of the break is steel, not linoleum
    U, S, T, G = P['up'], P['side'], P['deck'], P['top']; edge = lambda x, d=.3: h.half(x, deck(x)) - d; F1, F2, F3 = 7.6, 9.85, 12.1; CAB = '474d50'; CAP = '15171a'
    # bridge: two closed levels with a round front, the compass bridge with its band of windows, on its roof the gun director and the range finder
    block(K, rr(31.2, 41.3, -3.5, 3.5, .5, front=2.6), 5.0, F1, U, T); block(K, rr(41.0, 47.2, -2.7, 2.7, .4), 2.75, F1, U, T); block(K, rr(32.2, 43.4, -3.1, 3.1, .5, front=2.6), F1, F2, U, T); K.house(rr(32.6, 39.7, -2.9, 2.9, .4, front=2.7), F2, F3, U, G, win=range(4, 15), rail=False)
    wall(K, [(39.7, -2.85)] + arc(35.45, 0, 2.85, -90, 90, 10) + [(39.7, 2.85)], F3, .95, U); K.rod((36.3, 0, F3), (36.3, 0, F3 + 1.55), 1.0, U, seg=14); K.rod((36.3, 0, F3 + 1.55), (36.3, 0, F3 + 1.95), 1.0, U, .72, 14); [D.box(35.24, 35.36, y - .17, y + .17, F3 + .95, F3 + 1.28, GLASS) for y in (-.45, .45)]
    K.rod((38.5, 0, F3), (38.5, 0, F3 + 2.25), .62, U, seg=10); K.rod((38.5, -1.6, F3 + 1.95), (38.5, 1.6, F3 + 1.95), .2, U, seg=7); [K.rod((38.5, q*1.6, F3 + 1.95), (38.5, q*1.74, F3 + 1.95), .25, U, seg=7) for q in (-1, 1)]
    # foremast: a tripod with a look-out's nest and two yards
    K.rod((43.0, 0, F2), (43.0, 0, 21.8), .24, U, .16, 8); K.rod((43.0, 0, 21.8), (43.0, 0, 26.4), .1, U, .04, 5); [K.rod((46.5, q*2.2, F1), (43.15, q*.12, 19.2), .15, U, .11, 6) for q in (-1, 1)]; [K.rod((43.0, 0, 19.6), (43.0, q*4.4, 19.6), .1, U, .05, 5) for q in (-1, 1)]
    K.rod((43.0, 0, 15.6), (43.0, 0, 15.72), .8, U, seg=10); D.rail([(*p, 15.72) for p in arc(43.0, 0, .76, 0, 360, 8)], .95, P['rail'], 9); D.rod((43.0, -1.8, 23.2), (43.0, 1.8, 23.2), .04, U, seg=4); fit.ladder(D, (43.27, 0, F2), (43.27, 0, 15.6), (0, 1, 0), U, .34, .42)
    # funnels with their pipes, the reloads of the forward tubes in lockers either side of No. 1, both tube mounts, the 25 mm platform before No. 2
    for x, z0, z1, a, b in ((50.3, 2.8, 12.7, 3.0, 1.5), (68.6, 2.75, 11.3, 2.1, 1.3)):
        stack(K, x, z0, z1, a, b, .16, U, p=2.2, band=1.0); fx = lambda z, s: x + .16*(z - z0) + s*(a + .13); [D.rod((fx(z0 + 1.3, s), y, z0 + 1.3), (fx(z1 - .3 - .6*(s > 0), s), y, z1 - .3 - .6*(s > 0)), .075, CAP, seg=5) for s, y in ((-1, 0), (1, -.4), (1, .4))]
    fit.tubes(D, 60.5, 0, deck(60.5), 4, U, G, l=8.4, d=.68, pitch=.82, face='a', spoon=False, shield=True); fit.tubes(D, 84.5, 0, deck(84.5), 4, U, G, l=8.4, d=.68, pitch=.82, face='a', spoon=False, shield=True)
    pz = 5.55; K.box(62.6, 67.2, -4.1, 4.1, pz - .12, pz, U, G); block(K, rr(72.3, 79.8, -2.3, 2.3, .5), 2.7, 5.4, U, T); K.rod((74.0, 0, 5.4), (74.0, 0, 7.2), .5, U, seg=10); K.rod((74.0, 0, 7.2), (74.0, 0, 7.32), 1.15, U, seg=12); D.rail([(*p, 7.32) for p in arc(74.0, 0, 1.1, 0, 360, 8)], 1., P['rail'], 9); fit.searchlight(D, 74.0, 0, 7.32, U, .5, 180)
    # after house with the mainmast and No. 2 gun; the guns; the 25 mm before the bridge
    block(K, rr(89.0, 100.6, -2.6, 2.6, .8), 2.6, 5.5, U, T); K.rod((90.4, 0, 5.5), (90.4, 0, 16.2), .17, U, .1, 7); K.rod((90.4, 0, 16.2), (90.4, 0, 19.6), .07, U, .03, 5); [K.rod((89.3, q*1.9, 5.5), (90.3, q*.1, 13.6), .1, U, .08, 5) for q in (-1, 1)]; [K.rod((90.4, 0, 15.2), (90.4, q*2.2, 15.2), .07, U, .04, 5) for q in (-1, 1)]
    for x, f in ((21, 'f'), (94, 'a'), (104.5, 'a')): z = 5.5 if x == 94 else deck(x); K.rod((x, 0, z - .4), (x, 0, z + .2), 1.8, U, seg=18); K.mount('jp127', x, 0, z + .2, 0, f, look='jp127c')
    K.rod((29, 0, deck(29) - .1), (29, 0, 7.15), .8, U, seg=10); K.tub(29, 0, 7.6, 1.5, U, G); K.mount('jp25', 29, 0, 7.65, 0, 'f', look='t96'); fit.ladder(D, (29.82, 0, deck(29.8)), (29.82, 0, 7.6), (0, 1, 0), U)
    wall(K, [(15.4, -edge(15.4, .35)), (12.9, 0), (15.4, edge(15.4, .35))], deck, .7, U); fit.capstan(D, 10.6, 0, deck(10.6), U, .4, .7); D.box(17.2, 18.3, -.55, .55, deck(17.7), deck(17.7) + .3, U); D.box(24.6, 25.6, -.5, .5, deck(25), deck(25) + .3, U)
    for q in (-1, 1):
        # the signal wings of the bridge, its ports and doors
        K.box(38.6, 43.4, *sorted((q*2.9, q*3.9)), F2 - .14, F2, U, T); wall(K, [(43.4, q*3.9), (38.6, q*3.9), (38.6, q*3.0)], F2, 1.0, U); [D.rod((x, q*3.8, F2 - .1), (x, q*3.45, F1 + .1), .05, U, seg=4) for x in (39.2, 42.8)]; fit.searchlight(D, 41.6, q*3.3, F2, U, .2, 90*q); K.box(42.1, 43.2, *sorted((q*1.2, q*2.3)), F2, F2 + .85, U)
        [fit.port(D, (x, q*3.505, F1 - 1.0), (1, 0, 0), (0, 0, 1), (0, q, 0), .135, rim='7b8386', seg=8) for x in (34.6, 36.6, 38.6)]; [fit.port(D, (x, q*3.105, F2 - .95), (1, 0, 0), (0, 0, 1), (0, q, 0), .135, rim='7b8386', seg=8) for x in (34.8, 36.8, 38.8, 40.8)]; fit.door(D, (40.3, q*3.51, 5.2), (1, 0, 0), (0, q, 0), U); fit.door(D, (45.2, q*2.71, deck(45.2)), (1, 0, 0), (0, q, 0), U)
        fit.stairs(D, (43.9, q*3.15, deck(43.9)), (41.5, q*3.15, 5.2), (0, 1, 0), U); fit.ladder(D, (43.45, q*1.7, F1), (43.45, q*1.7, F2), (0, 1, 0), U); fit.ladder(D, (39.75, q*1.6, F2), (39.75, q*1.6, F3), (0, 1, 0), U)
        D.rail([(43.6, q*2.6, F1), (47.1, q*2.6, F1), (47.1, 0, F1)], 1., P['rail'], 4); D.rail([(32.4, q*3.3, F1), (38.4, q*3.4, F1)], 1., P['rail'], 4)
        D.rod((43.0, q*4.3, 19.6), (41.6, q*3.8, F2 + 1.0), .012, ROPE, seg=3); D.rod((43.0, q*2.4, 19.6), (42.6, q*2.2, F2 + .85), .012, ROPE, seg=3); D.rod((43.0, q*.1, 21.5), (33.6, q*2.3, F3 + .9), .016, DARK, seg=3); D.rod((43.0, q*4.2, 19.6), (90.4, q*2.1, 15.2), .012, DARK, seg=3)   # signal halyards, stays, the aerials aft to the mainmast
        # torpedo lockers beside No. 1 funnel, the boat under its davits, the 25 mm
        a, b = np.array([47.5, q*3.35]), np.array([56.6, q*2.95]); l = float(np.linalg.norm(b - a)); e = (*((b - a)/l), 0); n = (-e[1], e[0], 0); z = deck(52); K.obox((*a, z + .42), e, n, (0, 0, 1), 0, l, -.74, .74, 0, .92, U, G); [D.obox((*a, z), e, n, (0, 0, 1), t, t + .2, -.6, .6, 0, .44, U) for t in (1.0, 4.4, 7.8)]; [D.disc2((b[0] + .02 + k*n[0]*.36, b[1] + k*n[1]*.36, z + .88), e, .31, CAB, 8) for k in (-1, 1)]
        y = q*4.5; fit.boat(D, 41.9, y, deck(45) + .45, 6.8, col='7a8083', cover=CANVAS); fit.cradle(D, 41.9, y, deck(45), 6.8, U)
        for x in (43.3, 47.4): fit.davit(D, x, q*edge(x, .2), deck(x), -q, U, 3.0, .8); D.rod((x, q*(edge(x, .2) - .8), deck(x) + 3.0), (x, y, deck(45) + 1.5), .014, ROPE, seg=3)
        wall(K, [(62.6, q*1.2), (62.6, q*4.1), (67.2, q*4.1), (67.2, q*2.0)], pz, .95, U); [K.rod((x, q*3.8, deck(x)), (x, q*3.8, pz - .1), .09, U, seg=6) for x in (63.0, 66.8)]; K.mount('jp25', 64.7, q*2.75, pz + .02, q, look='t96'); fit.locker(D, 66.5, q*3.55, pz, U, .8, .5, .5); fit.ladder(D, (62.52, q*3.0, deck(62.5)), (62.52, q*3.0, pz), (0, 1, 0), U)
        K.tub(77.5, q*1.95, 5.95, 1.45, U, G); K.mount('jp25', 77.5, q*1.95, 6.0, q, look='t96'); D.box(79.78, 79.87, *sorted((q*.12, q*1.5)), 2.95, 4.9, CAB); fit.ladder(D, (72.25, q*1.3, deck(72.2)), (72.25, q*1.3, 5.4), (0, 1, 0), U); D.rail([(72.6, q*2.2, 5.4), (75.6, q*2.2, 5.4)], 1., P['rail'], 4)
        for x in (74, 77.5): fit.door(D, (x, q*2.31, deck(x)), (1, 0, 0), (0, q, 0), U)
        for x in (91.5, 96.5): fit.door(D, (x, q*2.61, deck(x)), (1, 0, 0), (0, q, 0), U)
        D.rail([(89.3, q*2.45, 5.5), (91.4, q*2.5, 5.5)], 1., P['rail'], 4); D.rail([(96.6, q*2.5, 5.5), (100.0, q*2.4, 5.5), (100.5, 0, 5.5)], 1., P['rail'], 4); fit.stairs(D, (102.9, q*1.8, deck(102.9)), (100.7, q*1.8, 5.5), (0, 1, 0), U) if q < 0 else fit.ladder(D, (88.95, 1.4, deck(89)), (88.95, 1.4, 5.5), (0, 1, 0), U)
        # the hull: scuttles, the degaussing cable under the deck edge, anchor, rails, mooring gear, propeller guard
        for a_, b_, dz in ((8.5, 39.5, 1.45), (13.3, 39.0, 3.3), (88.0, 112.0, 1.15)):
            for x in np.arange(a_, b_, 2.4): p, f, u, nn = h.at(x, deck(x) - dz, q); fit.port(D, p, f, u, nn, .135, rim='7b8386', seg=8)
        for a_, b_, k in ((2.5, 40.7, 15), (42.0, 116.0, 27)): D.rodp([(lambda t: t[0] + t[3]*.07)(h.at(x, deck(x) - .5, q)) for x in np.linspace(a_, b_, k)], .065, CAB, seg=4)
        fit.anchor(D, h, 5.6, deck(5.6) - 1.7, q, DARK, .9); fit.chain(D, [(6.0, q*.9, deck(6.0)), (10.2, q*.5, deck(10.2))])
        for a_, b_, k in ((1.2, 40.6, 14), (42.4, 116.6, 24)): D.rail([(x, q*edge(x, .15), deck(x)) for x in np.linspace(a_, b_, k)], 1., P['rail'], 4)
        for x in (7.5, 17, 27, 57.5, 81, 100, 110): fit.bitts(D, x, q*edge(x, .65), deck(x), U); fit.chock(D, x + 1.2, q*edge(x + 1.2, .12), deck(x + 1.2), q, U)
        a_, _, _, nn = h.at(108.2, 1.0, q); b_ = h.at(112.8, .9, q)[0]; m = (a_ + b_)/2 + nn*1.2; D.rodp([a_, m - (1.3, 0, 0), m + (1.3, 0, 0), b_], .07, S, seg=5); D.rod(h.at(110.5, .5, q)[0], m, .05, S, seg=4)
        # ventilators, lockers, the after deck: depth-charge racks, a paravane on its chocks
        fit.cowl(D, 54.9, q*.95, deck(54.9), 0, U, 1.9, .3); fit.cowl(D, 71.2, q*1.5, deck(71.2), 0, U, 2.0, .3); fit.cowl(D, 26.3, q*2.5, deck(26.3), 0, U, 1.3, .24); fit.vent(D, 16.5, q*1.7, deck(16.5), U); fit.vent(D, 87.0, q*3.3, deck(87), U); fit.locker(D, 24.6, q*2.0, deck(24.6), U); fit.locker(D, 101.6, q*2.2, deck(101.6), U)
        fit.dcrack(D, 111.3, q*1.35, deck(113), U, l=5.0, n=6); z = deck(107.6); D.rod((106.5, q*3.0, z + .6), (108.0, q*3.0, z + .6), .2, U, seg=8); D.rod((108.0, q*3.0, z + .6), (108.9, q*3.0, z + .6), .2, U, .05, 8); D.rod((106.5, q*3.0, z + .6), (106.25, q*3.0, z + .6), .2, U, .1, 8); D.plate([(108.3, q*3.0 - .45, z + .6), (108.9, q*3.0 - .45, z + .6), (108.9, q*3.0 + .45, z + .6), (108.3, q*3.0 + .45, z + .6)], U); [D.box(x, x + .12, q*3.0 - .3, q*3.0 + .3, z, z + .42, U) for x in (106.8, 107.8)]
        D.rod((109.7, 0, z + .45), (109.7, q*.75, z + 1.15), .15, U, seg=6); D.rod((109.35, q*.9, z + 1.3), (110.05, q*.9, z + 1.3), .23, '3f4548', seg=8)                                                  # one arm of the depth-charge thrower, its charge
    D.box(109.4, 110.0, -.3, .3, deck(109.7), deck(109.7) + .5, U); fit.reel(D, 26.8, -3.0, deck(26.8), U, axis=(0, 1, 0)); fit.reel(D, 103.0, 2.6, deck(103), U); fit.staff(D, .6, 0, deck(.6), 2.4, U); fit.staff(D, 117.7, 0, deck(117.7), 2.6, U, .15); [D.rod((9.7, q*.95, deck(9.7)), (9.7, q*.95, deck(9.7) + .4), .3, U, seg=8) for q in (-1, 1)]
    for x in np.arange(3.2, 116.6, 1.9):                                   # the brass strips that hold the linoleum down, across the deck
        if not 40.0 < x < 42.6: b = edge(x, .12); z = deck(x) + .012; D.add([(x - .022, -b, z), (x + .022, -b, z), (x + .022, b, z), (x - .022, b, z)], [[0, 1, 2, 3]], '866a3c', 1)
    return K, [], [], dict(name='IJN Kagero', type='destroyer', nation='Japan', T=3.8, B=10.8, D=3.6, disp=2500, kn=35.5), []

def portland():                                                           # heavy cruiser: two raked funnels, tripod foremast, forecastle deck to abaft the second funnel
    P = US; K = Kit(186); deck = lambda x: I(x, [0, 30, 112, 112.6, 186], [10.4, 8.4, 7.5, 5.1, 5.3]); h = Hull(186, 20.1, 6.9, deck, 6.5, 5, ent=.48, run=.38, pe=1.2, dent=.36, dpe=.9, sk=.34, dsk=.58, flare=1.7, cut=.07); h.steps = [112, 112.6]; K.hull = h; h.build(K, P['side'], P['wood'], n=72, ports=[(5.9, 12, 110, 3.0), (3.5, 20, 64, 3.2), (3.3, 128, 176, 3.0)], bootz=.45)
    g = dict(n=3, w=7.6, l=9.0, h=2.5, cal=.26, bl=8.6, col=P['up'], top=P['deck'], gap=1.9); T = [turret(K, 'T1', 36, 8.1, 'f', barb=.7, **g), turret(K, 'T2', 49, 7.9, 'f', barb=3.5, **g), turret(K, 'T3', 149, 5.1, 'a', barb=.8, **g)]
    K.house(rr(56, 84, -6.6, 6.6, 1.6, front=4.4), 7.3, 10.3, P['up'], P['deck']); K.house(rr(57, 76, -5.0, 5.0, 1.2, front=3.8), 10.3, 13.1, P['up'], P['deck']); K.house(rr(58, 72, -4.4, 4.4, 1, front=3.4), 13.1, 15.8, P['up'], P['deck'], win=(6, 7, 8, 5, 9)); K.house(rr(60, 70, -3.4, 3.4, .8, front=2.6), 15.8, 18.2, P['up'], P['deck'], win=(6, 7, 8))
    K.rod((63, 0, 18.2), (63, 0, 20.4), 1.3, P['up'], 1.2, 12); K.rod((63, -2.9, 19.6), (63, 2.9, 19.6), .26, P['up'], seg=8); K.tripod(70, 0, 13.1, 33, P['up'], 2.2, .27, 5.5, 5); K.prism(rr(67.6, 72.4, -2.2, 2.2, .8), 27.6, 30.2, P['up'], P['deck'], solid=False); K.box(69.8, 70.0, -2.2, 2.2, 33.6, 37, '2c343c')
    K.funnel(82, 0, 10.0, 24.6, 3.0, 2.1, .12, P['up']); K.house(rr(79.5, 90, -4.0, 4.0, 1), 7.4, 10.4, P['up'], P['deck']); K.funnel(110, 0, 9.6, 23.4, 2.9, 2.0, .12, P['up']); K.house(rr(106, 122, -4.6, 4.6, 1.2), 5.1, 10.0, P['up'], P['deck'])
    for q in (-1, 1): K.rod((97.5, q*6.4, 7.4), (97.5, q*6.4, 11.4), 1.0, P['up'], seg=10); K.box(90, 105, *sorted((q*5.7, q*7.1)), 11.4, 12.1, P['up'], P['deck']); plane(K, 98, q*6.4, 11.9, 0, P['park'], 9.4, 11, True)
    K.rod((103.5, 0, 7.4), (103.5, 0, 20), .32, P['up'], .2); K.rod((103.5, 0, 12), (93, 0, 19), .2, P['up'], .12)
    K.house(rr(123, 140, -4.4, 4.4, 1.2), 5.1, 8.4, P['up'], P['deck']); K.house(rr(125, 135, -3.2, 3.2, 1), 8.4, 12.4, P['up'], P['deck']); K.rod((133, 0, 12.4), (133, 0, 14.8), 1.3, P['up'], 1.2, 12); K.rod((133, -2.8, 14), (133, 2.8, 14), .26, P['up'], seg=8); K.tripod(127, 0, 12.4, 28, P['up'], 1.6, .22, 4.5, 4)
    for q in (-1, 1):
        for x, y, z in ((78.5, 7.7, 10.3), (87.5, 7.6, 10.3), (113.5, 7.0, 10.0), (121, 6.8, 10.0)): K.prism(rr(x - 3.2, x + 3.2, *sorted((q*(y - 3.4), q*(y + 1.6))), .6), z - .3, z, P['up'], P['deck']); K.rod((x, q*y, z - 5.0), (x, q*y, z - .2), .5, P['up'], seg=8); K.mount('us525', x, q*y, z, q); K.rail([(x - 3.1, q*(y + 1.5), z), (x + 3.1, q*(y + 1.5), z)], 1., P['rail'], 3)
        for x, y, z in ((55.5, 4.6, 10.9), (137.5, 3.0, 9.0)): K.rod((x, q*y, z - 3.6), (x, q*y, z - .4), .9, P['up'], seg=8); K.tub(x, q*y, z, 1.8, P['up'], P['deck']); K.mount('q40', x, q*y, z + .05, q)
        for x, y, z in ((66, 5.9, 10.3), (72, 5.9, 10.3), (94, 8.4, 7.5), (101, 8.4, 7.5), (162, 6.4, 5.2), (168, 5.8, 5.25), (174, 5.0, 5.3)): K.mount('l20', x, q*y, z, q)
        for a, b, n in ((4, 111, 28), (114, 182, 18)): K.rail([(x, q*(h.half(x, float(deck(x))) - .2), float(deck(x))) for x in np.linspace(a, b, n)], 1.05, P['rail'], 4.5)
        K.boat(106, q*7.2, 8.4, 8)
    K.rod((180, 0, 5.3), (180, 0, 10), .25, P['up'], .2); [K.rod((x, y, 9.0), (x + .7, y, 9.0), .45, P['deck']) for x in (16, 20) for y in (-1.8, 1.8)]
    return K, [], [], dict(name='USS Portland', type='cruiser', nation='USA', T=6.9, B=20.1, D=5.4, disp=12960, kn=32.7), T

def tone():                                                               # heavy cruiser: every turret forward of the bridge, floatplanes on the long after deck
    P = JP; K = Kit(201.6); deck = lambda x: I(x, [0, 36, 126, 126.6, 201.6], [10.0, 7.9, 7.3, 4.9, 5.0]); h = Hull(201.6, 19.4, 6.4, deck, 8, 5, ent=.48, run=.40, pe=1.2, dent=.36, dpe=.92, sk=.32, dsk=.58, flare=1.8, cut=.07); h.steps = [126, 126.6]; K.hull = h; h.build(K, P['side'], lambda x: P['deck'] if x < 126.3 else P['top'], n=74, ports=[(5.4, 12, 122, 2.8), (3.1, 60, 120, 3.0), (3.0, 134, 190, 2.8)], bootz=.4)
    g = dict(n=2, w=6.6, l=8.6, h=2.4, cal=.26, bl=8.4, col=P['up'], top=P['top'], gap=2.1); T = [turret(K, 'T1', 34, 8.0, 'f', barb=.6, **g), turret(K, 'T2', 46, 7.8, 'f', barb=3.3, **g), turret(K, 'T3', 59, 7.7, 'a', barb=.6, **g), turret(K, 'T4', 71, 7.6, 'a', barb=.6, **g)]
    K.house(rr(80, 122, -7.0, 7.0, 1.6, front=4.4), 7.2, 10.0, P['side'], P['deck']); z = 10.0
    for i, (a, b, w, t) in enumerate(((82, 98, 4.9, 2.9), (82.6, 96, 4.3, 2.8), (83.2, 94.5, 3.9, 2.7), (84.4, 93, 3.0, 2.3))): K.house(rr(a, b, -w, w, 1, front=w*.8), z, z + t, P['up'], P['deck'], win=(6, 7, 8, 5, 9) if i > 0 else None); z += t
    K.rod((87.4, 0, z), (87.4, 0, z + 2.3), 1.35, P['up'], 1.2, 12); K.rod((87.4, -3.2, z + 1.3), (87.4, 3.2, z + 1.3), .28, P['up'], seg=8); K.tripod(94, 0, 15.6, 32, P['up'], 1.7, .24, 4.6, 4)
    path = [(101.5, 10, 3.0), (102.6, 14, 2.9), (105.6, 18, 2.7), (108.6, 22, 2.5), (110.2, 24.8, 2.45)]; R = []                                     # both uptakes trunked into one funnel that leans aft
    for i, (x, zz, r) in enumerate(path): t = np.arange(20)/20*2*np.pi; R.append([(x + (r + 1.9 - .25*i)*math.cos(q), (r - .55)*math.sin(q), zz + .30*(i > 0)*r*-math.cos(q)*.6) for q in t])
    K.grid(R, lambda i, j: P['up'] if i < 3 else '17191b', True); K.add(R[-1], [list(range(20))], '060606'); K.funnels.append([110.4, 0, 24.8, 3.6]); K.solids.append([98, 113, -2.6, 2.6, 10, 24.8]); K.house(rr(113.5, 121.5, -4.2, 4.2, 1), 10, 13.4, P['up'], P['deck']); K.rod((117.5, 0, 13.4), (117.5, 0, 15.8), 1.2, P['up'], 1.1, 12); K.rod((117.5, -2.7, 15), (117.5, 2.7, 15), .24, P['up'], seg=8)
    K.tripod(127.5, 0, 4.9, 27, P['up'], 2.4, .27, 5, 5); K.rod((129, 0, 10), (143, 0, 17.5), .24, P['up'], .14)
    for q in (-1, 1):
        for x in (101, 115): K.tub(x, q*7.9, 10.4, 2.6, P['up'], P['deck']); K.mount('jp127', x, q*7.9, 10.45, q); K.rod((x, q*7.9, 6.2), (x, q*7.9, 9.9), 1.1, P['up'], seg=10)
        for x, y, zz in ((79, 5.2, 11.2), (108, 6.6, 13.4), (124.5, 5.6, 11.2)): K.rod((x, q*y, zz - 4.0), (x, q*y, zz), .6, P['up'], seg=8); K.tub(x, q*y, zz, 1.7, P['up'], P['deck']); K.mount('jp25', x, q*y, zz + .05, q)
        K.rod((137, q*7.4, 4.9), (137, q*7.4, 7.0), .9, P['up'], seg=10); K.box(129, 146, *sorted((q*6.7, q*8.1)), 7.0, 7.6, P['up'], P['top']); K.box(128, 188, *sorted((q*3.0, q*3.25)), 4.95, 5.08, P['rail'])
        for a, b, n in ((4, 125, 30), (128, 197, 18)): K.rail([(x, q*(h.half(x, float(deck(x))) - .2), float(deck(x))) for x in np.linspace(a, b, n)], 1.05, P['rail'], 4.5)
        K.boat(93, q*6.4, 10.6, 8.5)
    for x, y, a in ((138, 7.4, 0), (152, -3.6, 8), (163, 3.6, -8), (174, -3.0, 6)): plane(K, x, y, 7.4 if x < 140 else 5.0, a, P['park'], 9.6, 11, True)
    K.tub(190, 0, 6.4, 1.8, P['up'], P['deck']); K.rod((190, 0, 5), (190, 0, 6), .8, P['up']); K.mount('jp25', 190, 0, 6.45, 0, 'a'); [K.rod((x, y, 8.5), (x + .7, y, 8.5), .45, P['top']) for x in (17, 21) for y in (-1.8, 1.8)]
    return K, [], [], dict(name='IJN Tone', type='cruiser', nation='Japan', T=6.4, B=19.4, D=5.2, disp=15200, kn=35), T

def guns():                                                               # deck guns as plain solids: a base that trains and barrels that elevate. Origin = pivot
    out = {}
    def mk(name, base, gun): 
        for part, fn in (('base', base), ('gun', gun)): K = Kit(0); fn(K); out[f'{name}_{part}'] = K
    u, d, j = US['up'], US['deck'], JP['up']
    mk('us5', lambda K: (K.prism(rr(-1.5, 2.0, -1.55, 1.55, .5), .1, 2.5, u, d, .9)), lambda K: K.rod((-.8, 0, 0), (-5.6, 0, 0), .15, u, .10, 8)); mk('us5t', lambda K: K.prism(rr(-2.2, 2.6, -2.3, 2.3, .7), .1, 2.9, u, d, .92), lambda K: [K.rod((-1.4, y, 0), (-6.0, y, 0), .15, u, .10, 8) for y in (-.95, .95)])
    mk('q40', lambda K: (K.box(-.9, 1.1, -1.4, 1.4, .1, .7, u), K.box(-1.2, -1.1, -1.5, 1.5, .5, 1.5, u)), lambda K: [K.rod((.8, y, 0), (-2.5, y, 0), .055, '22272c', .04, 5) for y in (-.95, -.6, .6, .95)]); mk('l20', lambda K: (K.rod((0, 0, 0), (0, 0, 1.2), .13, u), K.box(-.5, -.44, -.55, .55, .8, 1.9, u)), lambda K: K.rod((.6, 0, 0), (-1.7, 0, 0), .05, '22272c', .035, 5))
    mk('jp127', lambda K: K.prism(rr(-1.8, 2.0, -1.9, 1.9, .6), .1, 2.4, j, JP['top'], .9), lambda K: [K.rod((-1., y, 0), (-5.4, y, 0), .15, j, .10, 8) for y in (-.7, .7)]); mk('jp25', lambda K: (K.box(-.6, .9, -.8, .8, .1, .6, j), K.box(-.7, -.63, -.9, .9, .4, 1.2, j)), lambda K: [K.rod((.7, y, 0), (-2.0, y, 0), .05, '22272c', .035, 5) for y in (-.35, 0, .35)])
    mk('us525', lambda K: (K.rod((0, 0, 0), (0, 0, 1.0), .5, u, seg=8), K.box(-.8, .9, -.9, .9, .5, 1.1, u)), lambda K: K.rod((.9, 0, 0), (-3.0, 0, 0), .15, u, .10, 8))
    # the looks of the ships that have been worked over (K.mount(..., look=)): the rules still know these mounts by their kind
    g = '22272c'; bag = '3d3f3c'
    def us5h(K):                                                           # 5 in / 38 in its enclosed single mount: slab sides, sloping face, sight hoods, hatch, doors
        R = [[(x, -w, .2), (x, -w, zt - .14), (x, -w + .14, zt), (x, w - .14, zt), (x, w, zt - .14), (x, w, .2)] for x, w, zt in ((-1.55, 1.05, 1.75), (-1.05, 1.5, 2.5), (-.75, 1.5, 2.95), (2.4, 1.5, 2.95), (2.62, 1.38, 2.8))]; K.grid(R, lambda i, j: d if j == 2 and i >= 2 else u, True); K.add(R[0], [list(range(6))], u); K.add(R[-1], [list(range(6))], u)
        K.box(-1.58, -1.5, -.2, .2, 1.05, 1.76, bag); K.obox((-1.555, 0, 1.75), (.5547, 0, .832), (0, 1, 0), (-.832, 0, .5547), 0, .95, -.2, .2, -.05, .025, bag); K.box(1.35, 2.0, -1.15, -.5, 2.9, 3.08, u); K.box(2.55, 2.95, -.4, .4, .2, .72, u)
        for q in (-1, 1): K.box(-1.3, -.9, *sorted((q*1.25, q*1.62)), 1.5, 1.88, u); K.box(1.2, 1.9, *sorted((q*1.48, q*1.545)), .5, 2.2, u); K.box(-.2, .5, *sorted((q*1.48, q*1.53)), 1.5, 1.95, u)
    def us5h_gun(K): K.rod((-1.1, 0, 0), (-2.05, 0, 0), .34, bag, .21, 8); K.rod((-1.9, 0, 0), (-2.9, 0, 0), .19, u, .165, 10); K.rod((-2.9, 0, 0), (-4.4, 0, 0), .165, u, .105, 10)
    mk('us5h', us5h, us5h_gun)
    def b40(K):                                                            # twin 40 mm: a turning platform, the carriage with its two seats, a rail round the loaders
        K.prism([(1.3*math.cos(t), 1.3*math.sin(t)) for t in np.arange(12)/12*2*np.pi], .0, .1, u, d); K.box(-.5, .55, -.4, .4, .1, .85, u)
        for q in (-1, 1): K.box(-.3, .35, *sorted((q*.4, q*.56)), .1, 1.5, u); K.box(-.05, .4, *sorted((q*.66, q*1.02)), .42, .5, g); K.box(.34, .4, *sorted((q*.66, q*1.02)), .5, .9, g); K.rod((-.35, q*.84, .5), (-.35, q*.84, 1.35), .025, g, seg=3); K.box(-.4, -.3, q*.84 - .13, q*.84 + .13, 1.3, 1.56, g)
        A = [(1.24*math.cos(t), 1.24*math.sin(t)) for t in np.radians(np.linspace(-115, 115, 7))]; [K.rod((*a, .95), (*b, .95), .022, u, seg=3) for a, b in zip(A[:-1], A[1:])]; [K.rod((*a, .1), (*a, .95), .022, u, seg=3) for a in A]
    def b40_gun(K):
        for y in (-.15, .15): K.box(-.35, .8, y - .1, y + .1, -.17, .2, g); K.rod((-.35, y, 0), (-1.2, y, 0), .075, g, .06, 6); K.rod((-1.2, y, 0), (-2.4, y, 0), .043, g, .036, 6); K.rod((-2.4, y, 0), (-2.7, y, 0), .04, g, .078, 6)
        K.box(.0, .55, -.3, .3, .2, .5, g)
    mk('b40', b40, b40_gun)
    def o20(K): K.rod((0, 0, 0), (0, 0, .85), .22, u, .1, 7); K.rod((0, 0, .85), (0, 0, 1.3), .07, u, seg=5); [K.obox((-.3, q*.09, .98), (0, q*1., 0), (1, 0, 0), (0, 0, 1), 0, .56, -.02, .02, 0, .82, u) for q in (-1, 1)]
    def o20_gun(K): K.rod((.3, 0, 0), (-.5, 0, 0), .06, g, seg=5); K.rod((-.5, 0, 0), (-1.6, 0, 0), .03, g, .022, 5); K.rod((-.02, 0, .17), (-.3, 0, .17), .15, g, seg=7); [K.rodp([(.3, q*.12, 0), (.62, q*.2, -.08), (.78, q*.2, -.3)], .02, g, seg=3) for q in (-1, 1)]
    mk('o20', o20, o20_gun)
    j2, jt, cv = JP['up'], JP['top'], '8b8878'
    def jp127c(K):                                                         # twin 12.7 cm in its closed gun house: sloped face, rounded shoulders, sight hoods, doors, a hatch, a hand rail along each side
        R = [[(x, -w, .2), (x, -w, zt - .22), (x, -w + .22, zt), (x, w - .22, zt), (x, w, zt - .22), (x, w, .2)] for x, w, zt in ((-1.95, 1.25, 1.85), (-1.55, 1.58, 2.3), (-1.0, 1.58, 2.55), (2.35, 1.58, 2.55), (2.55, 1.45, 2.4))]; K.grid(R, lambda i, j: jt if j == 2 and i >= 2 else j2, True); K.add(R[0], [list(range(6))], j2); K.add(R[-1], [list(range(6))], j2)
        K.box(.4, 1.1, -.95, -.35, 2.5, 2.66, j2); K.rod((1.6, .6, 2.5), (1.6, .6, 2.85), .13, j2, .2, 6); K.box(2.5, 2.61, -.36, .36, .3, 1.95, j2)
        for q in (-1, 1): K.box(-2.0, -1.9, q*.62 - .3, q*.62 + .3, 1.0, 1.82, bag); K.box(-1.25, -.65, *sorted((q*1.5, q*1.78)), 1.6, 2.05, j2); K.box(.3, .95, *sorted((q*1.56, q*1.62)), .45, 2.05, j2); K.rod((-.6, q*1.62, 1.3), (2.2, q*1.62, 1.3), .025, j2, seg=3)
    def jp127c_gun(K):
        for y in (-.62, .62): K.rod((-1.55, y, 0), (-2.5, y, 0), .36, cv, .2, 8); K.rod((-2.4, y, 0), (-5.6, y, 0), .17, j2, .115, 10)
    mk('jp127c', jp127c, jp127c_gun)
    def t96(K):                                                            # triple 25 mm: a cone pedestal, the cradle's cheeks, the two layers' seats and hand wheels, the sight
        K.rod((0, 0, 0), (0, 0, .55), .5, j2, .3, 8); K.box(-.35, .45, -.62, .62, .5, .62, j2); K.rod((.3, 0, 1.18), (.3, 0, 1.55), .02, g, seg=3); K.box(.28, .32, -.25, .25, 1.5, 1.62, g)
        for q in (-1, 1): K.box(-.2, .3, *sorted((q*.5, q*.62)), .6, 1.18, j2); K.box(.35, .75, *sorted((q*.62, q*1.02)), .46, .54, g); K.box(.69, .75, *sorted((q*.7, q*1.02)), .54, .9, g); K.rod((.1, q*.86, .85), (.1, q*.72, .85), .14, g, seg=6)
    def t96_gun(K):
        for y in (-.27, 0, .27): K.box(-.3, .75, y - .06, y + .06, -.1, .12, g); K.rod((-.3, y, 0), (-1.75, y, 0), .034, g, .027, 5); K.rod((-1.75, y, 0), (-1.95, y, 0), .027, g, .055, 5); K.obox((.05, y, .12), (.94, 0, .34), (0, 1, 0), (-.34, 0, .94), 0, .34, -.045, .045, 0, .3, g)
    mk('t96', t96, t96_gun)
    def us5o(K):                                                           # 5 in / 38 on its open pedestal mount: stand, the carriage's cheeks, the loaders' platform and its rail, fuze setter, two seats
        K.prism([(1.75*math.cos(t), 1.75*math.sin(t)) for t in np.arange(14)/14*2*np.pi], 0, .1, u, d); K.rod((0, 0, .1), (0, 0, .75), .62, u, .5, 10); K.box(1.05, 1.5, .45, 1.05, .1, .8, u)
        for q in (-1, 1): K.box(-.35, .75, *sorted((q*.42, q*.6)), .7, 1.85, u); K.box(.5, .95, *sorted((q*.75, q*1.1)), .62, .7, g); K.box(.89, .95, *sorted((q*.75, q*1.1)), .7, 1.05, g); K.rod((.1, q*.95, 1.25), (.1, q*.75, 1.25), .16, g, seg=6)
        A = [(1.7*math.cos(t), 1.7*math.sin(t)) for t in np.radians(np.linspace(-130, 130, 9))]; [K.rod((*a, 1.0), (*b, 1.0), .022, u, seg=3) for a, b in zip(A[:-1], A[1:])]; [K.rod((*a, .1), (*a, 1.0), .022, u, seg=3) for a in A[::2]]
    def us5o_gun(K): K.box(-.1, 1.25, -.26, .26, -.3, .3, u); K.rod((-.1, 0, 0), (-1.5, 0, 0), .27, u, .2, 8); K.rod((-1.5, 0, 0), (-4.55, 0, 0), .17, u, .1, 10); K.rod((.2, 0, .38), (-1.0, 0, .38), .1, u, seg=6)
    mk('us5o', us5o, us5o_gun)
    def q11(K):                                                            # the four-barrelled 1.1 in machine cannon: turning platform, carriage, two seats, a rail round the loaders
        K.prism([(1.45*math.cos(t), 1.45*math.sin(t)) for t in np.arange(12)/12*2*np.pi], 0, .1, u, d); K.box(-.55, .6, -.5, .5, .1, .8, u)
        for q in (-1, 1): K.box(-.3, .4, *sorted((q*.66, q*.8)), .1, 1.5, u); K.box(.0, .45, *sorted((q*.9, q*1.25)), .45, .53, g); K.box(.39, .45, *sorted((q*.9, q*1.25)), .53, .9, g)
        A = [(1.4*math.cos(t), 1.4*math.sin(t)) for t in np.radians(np.linspace(-115, 115, 7))]; [K.rod((*a, .95), (*b, .95), .022, u, seg=3) for a, b in zip(A[:-1], A[1:])]; [K.rod((*a, .1), (*a, .95), .022, u, seg=3) for a in A]
    def q11_gun(K):
        K.box(-.45, .95, -.6, .6, -.2, .22, g)
        for y in (-.45, -.15, .15, .45): K.rod((-.45, y, 0), (-1.75, y, 0), .07, g, seg=6); K.rod((-1.75, y, 0), (-2.3, y, 0), .035, g, .03, 5); K.box(.05, .5, y - .09, y + .09, .22, .55, g)
    mk('q11', q11, q11_gun)
    def jp12o(K):                                                          # twin 12 cm high-angle guns on their open mount: turning platform, stand, the cradle's cheeks, fuze setter, seats' hand wheels, a rail
        K.prism([(2.0*math.cos(t), 2.0*math.sin(t)) for t in np.arange(14)/14*2*np.pi], 0, .1, j2, jt); K.rod((0, 0, .1), (0, 0, .7), .75, j2, .6, 10); K.box(1.2, 1.7, -1.0, -.4, .1, .85, j2)
        for q in (-1, 1): K.box(-.4, .8, *sorted((q*.85, q*1.05)), .65, 1.85, j2); K.box(.6, 1.05, *sorted((q*1.15, q*1.5)), .6, .68, g); K.rod((.1, q*1.25, 1.2), (.1, q*1.05, 1.2), .17, g, seg=6)
        A = [(1.95*math.cos(t), 1.95*math.sin(t)) for t in np.radians(np.linspace(-125, 125, 9))]; [K.rod((*a, 1.0), (*b, 1.0), .022, j2, seg=3) for a, b in zip(A[:-1], A[1:])]; [K.rod((*a, .1), (*a, 1.0), .022, j2, seg=3) for a in A[::2]]
    def jp12o_gun(K):
        for y in (-.42, .42): K.box(-.1, 1.2, y - .24, y + .24, -.28, .28, j2); K.rod((-.1, y, 0), (-1.4, y, 0), .25, j2, .19, 8); K.rod((-1.4, y, 0), (-4.9, y, 0), .15, j2, .095, 10)
    mk('jp12o', jp12o, jp12o_gun)
    return out, dict(us525=1.6, us5=1.4, us5t=1.7, q40=1.2, l20=1.5, jp127=1.4, jp25=1.0, us5h=1.5, b40=1.25, o20=1.42, jp127c=1.45, t96=1.0, us5o=1.55, q11=1.25, jp12o=1.5)
ALL = dict(cv6=cv6, akagi=akagi, sodak=sodak, haruna=haruna, fletcher=fletcher, kagero=kagero, portland=portland, tone=tone)
