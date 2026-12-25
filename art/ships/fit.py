"""Fittings: the small parts that make a ship read as a ship close up (ladders, davits, rafts, anchors, radar, depth charges ...).
Each goes into the kit it is given: hand it a ship's K.D, the mesh the game draws only near the camera. Ship coordinates as in kit.py: x metres aft of the bow, y to starboard, z up."""
import math, numpy as np
V = lambda *a: np.array(a, float)
unit = lambda v: np.asarray(v, float)/np.linalg.norm(v)
DARK = '1d2126'; GLASS = '0e1418'; CANVAS = '6f6c5e'; RAFT = '6f7c88'; ROPE = '9a9078'; BRASS = '7d6a3a'; CHAIN = '2a2c2e'; LENS = 'b9c6ca'

def ladder(K, a, b, across, col, w=.42, step=.33, r=.02):                 # rungs between two rails, from a up to b; across: the direction of the rungs
    a, b, e = V(*a), V(*b), unit(across)*w/2; n = max(2, int(np.linalg.norm(b - a)/step)); [K.rod(a + q*e, b + q*e, r, col, seg=3) for q in (-1, 1)]; [K.rod(a + (b - a)*i/n - e, a + (b - a)*i/n + e, r*.8, col, seg=3) for i in range(1, n)]
def stairs(K, a, b, across, col, w=.7, rail=.95):                         # an inclined ladder with treads and hand rails, from a (foot) up to b (head)
    a, b, e = V(*a), V(*b), unit(across)*w/2; d = b - a; n = max(3, int(abs(d[2])/.27)); f = unit((d[0], d[1], 0))
    for q in (-1, 1): K.rod(a + q*e, b + q*e, .045, col, seg=4); K.rod(a + q*e + (0, 0, rail), b + q*e + (0, 0, rail), .02, col, seg=3); [K.rod(a + d*t + q*e, a + d*t + q*e + (0, 0, rail), .02, col, seg=3) for t in (0, .5, 1)]
    for i in range(1, n): p = a + d*i/n; K.plate([p - e - f*.11, p + e - f*.11, p + e + f*.11, p - e + f*.11], col)
def davit(K, x, y, z, q, col, h=3.1, reach=1.5, r=.09):                   # a round-bar davit that curves outboard (q) at its head; returns the head
    P = [(x, y, z), (x, y, z + h*.55)] + [(x, y + q*reach*(1 - math.cos(a)), z + h*.55 + h*.45*math.sin(a)) for a in np.radians((30, 60, 90))]; K.rodp(P, r, col, r*.7, 6); return P[-1]
def raft(K, c, u, v, col=RAFT, l=2.5, w=1.25, r=.14):                     # a life raft: an oval float with a slatted bottom. c: middle; u, v: its long and short axes
    c, u, v = V(*c), unit(u), unit(v); R = w/2 - r; e = l/2 - w/2; P = [c + u*(s*e + R*math.cos(a)) + v*R*math.sin(a) for s, a0 in ((1, -90), (-1, 90)) for a in np.radians(a0 + np.arange(5)*45)]
    [K.rod(P[i], P[(i+1) % 10], r, col, seg=5) for i in range(10)]; K.plate(P, '3c4650')
def port(K, p, f, u, n, r=.16, rim='8a949b', glass=GLASS, seg=6, proud=.03):  # a porthole on a surface: p the point, f and u two directions in the surface, n straight out
    p, f, u, n = V(*p), unit(f), unit(u), unit(n); f = f if np.dot(np.cross(f, u), n) > 0 else -f; a = np.arange(seg)/seg*2*np.pi; C = lambda R, d: [p + n*d + (f*math.cos(t) + u*math.sin(t))*R for t in a]; i, o = C(r, proud), C(r*1.45, proud*.6)
    K.add(i, [list(range(seg))], glass, 1); K.add(i + o, [[k, seg + k, seg + (k+1) % seg, (k+1) % seg] for k in range(seg)], rim, 1)
def door(K, p, f, n, col, w=.66, h=1.7, proud=.04):                       # a watertight door standing proud of the wall. p: the middle of its sill, f: along the wall, n: out of it
    p, f, n = V(*p), unit(f), unit(n); K.obox(p, f, n, (0, 0, 1), -w/2, w/2, 0, proud, .25, .25 + h, col); [K.obox(p, f, n, (0, 0, 1), -w/2 - .05, -w/2 + .02, proud*.4, proud + .05, .25 + h*k - .06, .25 + h*k + .06, col) for k in (.2, .8)]; K.obox(p, f, n, (0, 0, 1), w/2 - .14, w/2 - .08, proud, proud + .07, .25 + h*.42, .25 + h*.58, DARK)
def vent(K, x, y, z, col, h=.9, r=.22):                                   # a mushroom ventilator
    K.rod((x, y, z), (x, y, z + h), r*.6, col, seg=6); K.rod((x, y, z + h), (x, y, z + h + r*.5), r, col, r*.55, 8)
def cowl(K, x, y, z, yaw, col, h=1.3, r=.26):                             # a cowl ventilator, its mouth turned to yaw (degrees, 0 = forward)
    c, s = -math.cos(math.radians(yaw)), math.sin(math.radians(yaw)); K.rodp([(x, y, z), (x, y, z + h*.7), (x + c*r*.7, y + s*r*.7, z + h*.93), (x + c*r*1.5, y + s*r*1.5, z + h)], r*.62, col, r, 8); K.disc2((x + c*r*1.52, y + s*r*1.52, z + h), (c, s, 0), r*.85, '0b0d0f')
def locker(K, x, y, z, col, l=1.0, w=.6, h=.7, yaw=0):                    # a ready-use locker
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)); K.obox((x, y, z), (c, s, 0), (-s, c, 0), (0, 0, 1), -l/2, l/2, -w/2, w/2, 0, h, col); K.obox((x, y, z), (c, s, 0), (-s, c, 0), (0, 0, 1), -l/2 - .02, l/2 + .02, -w/2 - .02, w/2 + .02, h, h + .05, col)
def bitts(K, x, y, z, col, along=(1, 0, 0), gap=.55, h=.45, r=.13):       # a pair of mooring posts on a base plate
    e = unit(along)*gap/2; p = V(x, y, z); K.obox(p, unit(along), np.cross((0, 0, 1), unit(along)), (0, 0, 1), -gap/2 - .25, gap/2 + .25, -.2, .2, 0, .05, col); [K.rod(p + q*e, p + q*e + (0, 0, h), r, col, seg=7) or K.rod(p + q*e + (0, 0, h), p + q*e + (0, 0, h + .05), r*1.25, col, seg=7) for q in (-1, 1)]
def chock(K, x, y, z, q, col, l=.7):                                      # a closed chock at the deck edge
    [K.rod((x + s*l/2, y, z), (x + s*l/2, y + q*.04, z + .28), .07, col, seg=5) for s in (-1, 1)]; K.rod((x - l/2, y + q*.04, z + .28), (x + l/2, y + q*.04, z + .28), .06, col, seg=5)
def capstan(K, x, y, z, col, r=.42, h=.85):
    K.rod((x, y, z), (x, y, z + .12), r*1.5, col, seg=10); K.rod((x, y, z + .12), (x, y, z + h*.55), r*.72, col, r*.62, 10); K.rod((x, y, z + h*.55), (x, y, z + h), r*.8, col, r, 10)
def chain(K, P, col=CHAIN, w=.16, h=.09):                                 # anchor cable lying on the deck through the points P
    for a, b in zip(P[:-1], P[1:]): a, b = V(*a), V(*b); d = unit(b - a); K.obox(a, d, np.cross((0, 0, 1), d), (0, 0, 1), 0, np.linalg.norm(b - a), -w/2, w/2, 0, h, col)
def anchor(K, hull, x, z, q, col, size=1.):                               # a stockless anchor housed in its hawse pipe on the bow. x, z: where the pipe leaves the side
    p, f, u, n = hull.at(x, z, q); s = size; K.obox(p - u*.95*s, f, u, n, -.75*s, .75*s, -.22*s, .22*s, .02, .34*s, col)                      # the crown
    for k in (-1, 1): K.add([p - u*.85*s + f*k*.72*s + n*.04, p - u*.85*s + f*k*.34*s + n*.04, p + u*.25*s + f*k*.50*s + n*.04, p - u*.85*s + f*k*.72*s + n*.26*s, p - u*.85*s + f*k*.34*s + n*.26*s, p + u*.25*s + f*k*.50*s + n*.16*s], [[0, 1, 2], [5, 4, 3], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], col)   # the flukes, lying on the plating
    K.rod(p - u*.9*s + n*.2*s, p + u*.15*s + n*.12*s, .13*s, col, seg=6); a = np.arange(8)/8*2*np.pi; R = [[p + u*.2*s + n*d + (f*math.cos(t)*.34 + u*math.sin(t)*.46)*s*k for t in a] for k, d in ((1.25, .0), (1.2, .1*s), (.8, .1*s))]; K.grid(R, col, True); K.add(R[-1], [list(range(8))], '08090a')   # shank, and the lip of the pipe
def searchlight(K, x, y, z, col, r=.38, yaw=0, tilt=8):                   # on its fork; yaw in degrees, 0 = looking forward
    c, s, t = -math.cos(math.radians(yaw)), math.sin(math.radians(yaw)), math.radians(tilt); d = V(c*math.cos(t), s*math.cos(t), math.sin(t)); o = V(x, y, z + r*1.5); e = V(-s, c, 0)
    K.rod((x, y, z), (x, y, z + r*.5), r*.5, col, seg=6); [K.obox(o + e*q*(r + .05), e, d, np.cross(e, d), -.04, .04, -.08, .08, -r*1.05, .06, col) for q in (-1, 1)]; K.obox((x, y, z + r*.45), e, (c, s, 0), (0, 0, 1), -r - .09, r + .09, -.08, .08, 0, .07, col)
    K.rod(o - d*r*.55, o + d*r*.6, r, col, seg=10); K.rod(o - d*r*.95, o - d*r*.55, r*.55, col, r, 10); K.disc2(o + d*(r*.6 + .01), d, r*.9, LENS, 10)
def bedspring(K, x, y, z, w, h, col, nx=6, ny=2, yaw=0):                  # an air-search radar: a flat lattice on a pedestal. x y z: the middle of its lower edge
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)); e = V(s, c, 0); o = V(x, y, z); W = lambda u, v: o + e*u + (0, 0, v)
    [K.rod(W(-w/2 + w*i/nx, 0), W(-w/2 + w*i/nx, h), .03, col, seg=3) for i in range(nx + 1)]; [K.rod(W(-w/2, h*j/ny), W(w/2, h*j/ny), .035, col, seg=3) for j in range(ny + 1)]
    K.plate([W(-w/2, 0), W(w/2, 0), W(w/2, h), W(-w/2, h)], '3a4046')   # the mesh behind the dipoles, dark and seen from both sides
def dish(K, o, d, w, h, col, depth=.18, n=4):                             # a small curved reflector (surface-search or fire-control radar). o: its middle, d: where it looks
    o, d = V(*o), unit(d); e = unit(np.cross((0, 0, 1), d)); P = [[o + e*(w*(i/n - .5)) - d*depth*(1 - (2*i/n - 1)**2) + (0, 0, h*(j - .5)) for j in (0, 1)] for i in range(n + 1)]
    for i in range(n): K.plate([P[i][0], P[i+1][0], P[i+1][1], P[i][1]], col, '3a4046')
def dcrack(K, x, y, z, col, l=5.6, n=8, w=.78, drop=.35):                 # a depth-charge rack on the stern: charges lie across it and roll aft. x: its forward end, z: the deck
    Z = lambda t: z + .75 - drop*t
    for q in (-1, 1): K.rod((x, y + q*w/2, Z(0)), (x + l, y + q*w/2, Z(1)), .035, col, seg=4); K.rod((x, y + q*w/2, Z(0) + .6), (x + l, y + q*w/2, Z(1) + .6), .03, col, seg=3); [K.rod((x + l*t, y + q*w/2, z), (x + l*t, y + q*w/2, Z(t) + .6), .03, col, seg=3) for t in (0, .33, .66, 1)]
    for i in range(n): t = (i + .7)/(n + .6); K.rod((x + l*t, y - w/2 + .06, Z(t) + .27), (x + l*t, y + w/2 - .06, Z(t) + .27), .23, '3f4a55', seg=8)
def kgun(K, x, y, z, q, col):                                             # a depth-charge thrower at the deck edge with its charge on the arbor, and a rack of spares beside it
    K.box(x - .28, x + .28, y - .28, y + .28, z, z + .35, col); a = V(x, y, z + .3); b = a + (0, q*.75, .75); K.rod(a, b, .16, col, seg=7); K.rod(b + (-.38, q*.12, .12), b + (.38, q*.12, .12), .23, '3f4a55', seg=8)
    for i in range(3): K.rod((x + 1.0, y - q*(.1 + .5*i), z + .55), (x + 1.7, y - q*(.1 + .5*i), z + .55), .23, '3f4a55', seg=8)
    [K.rod((x + 1.0 + k*.7, y + q*.2, z), (x + 1.0 + k*.7, y + q*.2, z + .32), .03, col, seg=3) or K.rod((x + 1.0 + k*.7, y - q*1.35, z), (x + 1.0 + k*.7, y - q*1.35, z + .32), .03, col, seg=3) or K.rod((x + 1.0 + k*.7, y + q*.2, z + .3), (x + 1.0 + k*.7, y - q*1.35, z + .3), .03, col, seg=3) for k in (0, 1)]
def reel(K, x, y, z, col, r=.3, w=.7, axis=(1, 0, 0)):                    # a hose or wire reel on a stand
    e = unit(axis)*w/2; o = V(x, y, z + r + .12); K.rod(o - e, o + e, r*.55, ROPE, seg=7); [K.rod(o + k*e, o + k*e*1.08, r, col, seg=8) for k in (-1, 1)]; [K.rod(o + k*e*1.04, o + k*e*1.04 - (0, 0, r + .12), .03, col, seg=3) for k in (-1, 1)]
def staff(K, x, y, z, h, col, rake=0., r=.035): K.rod((x, y, z), (x + rake*h, y, z + h), r, col, r*.5, 4)
def boat(K, x, y, z, l, col='7b8792', inside='6f5f45', cover=None, beam=.27):  # an open pulling or motor boat: a real shell with thwarts (or a canvas cover). x: its bow, z: its keel
    S = []; hb = l*beam/2
    for t in np.linspace(0, 1, 9): w = hb*max(.03, math.sin(math.pi*min(1, .06 + t*.90))**.55)*(1 if t < .9 else .9); sh = l*(.135 + .05*(1 - t)**2 + .015*t*t); S.append([(x + l*t, y - w, z + sh), (x + l*t, y - w*.78, z + sh*.38), (x + l*t, y, z + (l*.05 if t < .06 else 0)), (x + l*t, y + w*.78, z + sh*.38), (x + l*t, y + w, z + sh)])
    K.grid(S, col); K.add(S[0], [[4, 3, 2, 1, 0]], col); K.add(S[-1], [[0, 1, 2, 3, 4]], col)
    if cover: K.grid([[s[0], ((s[0][0], y, s[0][2] + l*.035)), s[4]] for s in S], cover)
    else:
        K.grid([[(p[0], y + (p[1] - y)*.9, p[2] + (.04 if j == 2 else 0)) for j, p in enumerate(s)][::-1] for s in S], inside)                       # the inside of the shell
        K.grid([[s[0], (s[0][0], y + (s[0][1] - y)*.9, s[0][2])] for s in S], col); K.grid([[(s[4][0], y + (s[4][1] - y)*.9, s[4][2]), s[4]] for s in S], col)   # gunwales
        for t in (.22, .4, .58, .76): i = t*8; a, b = S[int(i)], S[int(i) + 1]; k = i - int(i); w = (a[4][1] + (b[4][1] - a[4][1])*k - y)*.9; zz = a[4][2] + (b[4][2] - a[4][2])*k - l*.035; K.box(x + l*t - .11, x + l*t + .11, y - w, y + w, zz - .03, zz, inside)
def cradle(K, x, y, z, l, col, hb=.5):                                    # the two chocks a boat rests in; z: the deck
    for t in (.25, .72): K.box(x + l*t - .12, x + l*t + .12, y - hb, y + hb, z, z + .22, col); [K.box(x + l*t - .12, x + l*t + .12, *sorted((y + q*hb*.55, y + q*hb)), z + .2, z + .5, col) for q in (-1, 1)]
def tubes(K, x, y, z, n, col, top, l=7.2, d=.62, pitch=.68, house=None, face='f', spoon=True, shield=False):   # a torpedo tube mount: n tubes side by side on a turntable. x, y: its pivot; z: the deck under it. face: which way the muzzles point at rest
    s = -1 if face == 'f' else 1; W = lambda u, v, w: (x + s*u, y + s*v, z + w); r = d/2; zc = .62 + r; w = (n - 1)*pitch/2
    K.rod(W(0, 0, 0), W(0, 0, .5), 1.25, col, seg=14); K.box(*sorted((W(-1.9, 0, 0)[0], W(1.9, 0, 0)[0])), y - w - r, y + w + r, z + .46, z + .64, col)
    for i in range(n):
        v = (i - (n - 1)/2)*pitch; K.rod(W(l*.47, v, zc), W(-l*.47, v, zc), r, col, seg=10); K.rod(W(-l*.47, v, zc), W(-l*.53, v, zc), r*1.16, col, r*1.05, 10); K.rod(W(l*.47, v, zc), W(l*.475, v, zc), r*.82, '0b0d0f', seg=10)   # the tube, its breech door, the dark mouth
        [K.rod(W(u, v, zc), W(u + .09, v, zc), r*1.1, col, seg=10) for u in (-l*.3, l*.05, l*.36)]                                                   # the bands that hold it
        if spoon: a = np.radians(np.linspace(15, 165, 5)); K.grid([[W(u, v + k*r*math.cos(t), zc + k*r*math.sin(t)) for k, A in ((1, a), (.88, a[::-1])) for t in A] for u in (l*.47, l*.47 + .85)], col, True)   # the spoon over the muzzle
    for u in (-l*.22, l*.2): K.box(*sorted((W(u - .12, 0, 0)[0], W(u + .12, 0, 0)[0])), y - w - r - .06, y + w + r + .06, z + .5, z + zc + .08, col)       # the saddles
    if shield:                                                            # the Japanese mounts: a steel house with rounded shoulders over the breech half, sight ports in its face, a door in each side
        hw = w + r + .28; zt = z + zc + r + 1.1; z0 = z + .52; X = lambda u: W(u, 0, 0)[0]; S = lambda u, dz, k=1.: [(X(u), y + v*k, zz - (dz if j else 0)) for j, (v, zz) in enumerate(((-hw, z0), (-hw, zt - .3), (-hw + .3, zt), (hw - .3, zt), (hw, zt - .3), (hw, z0)))]
        R = [S(l*.10, .5, .95), S(l*.10 - .5, 0), S(-l*.36 + .15, 0), S(-l*.36, .12, .97)]; K.grid(R, lambda i, j: top if j == 2 else col, True); K.add(R[0], [list(range(6))], col); K.add(R[-1], [list(range(6))], col)
        for q in (-1, 1): K.box(*sorted((X(l*.10 - .03), X(l*.10 + .05))), y + q*hw*.5 - .2, y + q*hw*.5 + .2, zt - 1.2, zt - .95, GLASS); K.box(*sorted((X(-l*.2), X(-l*.2 + .62))), *sorted((y + q*(hw - .01), y + q*(hw + .04))), z0 + .12, z0 + 1.5, col)
    if house: K.prism([W(-l*.12 + .95*math.cos(t)*1.25, .95*math.sin(t), 0)[:2] for t in np.arange(10)/10*2*np.pi], z + zc + r - .1, z + zc + r + 1.15, col, top, .8); K.box(*sorted((W(-l*.12 + .9, 0, 0)[0], W(-l*.12 + 1.25, 0, 0)[0])), y - .3, y + .3, z + zc + r + .45, z + zc + r + .75, GLASS)   # the trainer's blast shield, a dark sighting port in its face
def director37(K, D, x, y, z, col, top, radar=True):                      # Mk 37 gun director: a box on a ring with the range finder's arms, three hatches and the radar's two troughs on top
    K.rod((x, y, z), (x, y, z + .35), 1.38, col, seg=16); P = [(-1.55, 1.1), (-1.25, 1.28), (1.45, 1.28), (1.6, 1.05), (1.6, -1.05), (1.45, -1.28), (-1.25, -1.28), (-1.55, -1.1)]; K.prism([(x + a, y + b) for a, b in P], z + .35, z + 2.35, col, top, .93)
    K.rod((x + .55, y - 2.35, z + 1.55), (x + .55, y + 2.35, z + 1.55), .21, col, seg=8); [K.rod((x + .55, y + q*2.35, z + 1.55), (x + .55, y + q*2.48, z + 1.55), .25, col, seg=8) for q in (-1, 1)]
    [D.box(x + a - .28, x + a + .28, y + b - .28, y + b + .28, z + 2.3, z + 2.47, col) for a, b in ((-.75, -.62), (-.75, .62), (.6, 0))]; [D.box(x - 1.62, x - 1.52, y + b - .2, y + b + .2, z + 1.35, z + 1.7, GLASS) for b in (-.6, 0, .6)]
    if radar:
        D.rod((x - .3, y, z + 2.35), (x - .3, y, z + 2.95), .09, col, seg=5); a = np.radians(np.linspace(-62, 62, 5))
        for q in (-1, 1): G = [[(x - .3 - .5*math.cos(t) + .42, y + q*.5 + u, z + 3.4 + .62*math.sin(t)*1.45) for t in a] for u in (-.46, .46)]; [D.plate([G[0][i], G[0][i+1], G[1][i+1], G[1][i]], col, '3a4046') for i in range(4)]
        D.rod((x - .3, y - 1.0, z + 3.4), (x - .3, y + 1.0, z + 3.4), .05, col, seg=4); [D.rod((x - .32, y + v, z + 2.52), (x - .32, y + v, z + 4.28), .035, col, seg=3) for v in (-.96, -.04, .04, .96)]
