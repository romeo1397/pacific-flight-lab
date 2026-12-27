"""Third pass, the F4U-1D Corsair only: the parts people know it by, in place of the plain ones build.py and fine.py make for every type.
Air intakes sunk into the bent wing, doors over the wheels, cowl flaps cut from the skin, a proper propeller hub, undercarriage, windscreen, exhausts.
It is a whole aircraft for the game's picture: the guns are six dark openings in the wing and nothing more."""
import math, bpy, numpy as np, mb
TAU = 2*math.pi; se = lambda v, e: np.sign(v)*np.abs(v)**e
INTAKE = (1.00, .345, .098); BAY = (1.40, 2.28, 2.70, 4.54); SPLIT = 1.84      # middle, half width, half height; x0, x1, s0, s1 and where the two doors meet
def init(T): globals().update({k: T[k] for k in ('B', 'MB', 'mat', 'put', 'g', 'D', 'SIDES', 'objs', 'fine', 'spec')}); mat('bay', '585f38', .8); mat('exhaust', '2b2522', .6, .5); mat('chrome', 'b9bdbf', .18, .9); mat('mirror', 'dfe6ea', .03, 1.); mat('ring', '15181b', .5); mat('alu', '8d9294', .38, .75)
def late(T): globals().update({k: T[k] for k in ('W', 'wu')})
def sect(s, th, side, k=0.): # a point on the fuselage, k metres off its skin
    x, z = g.sec(s, np.asarray(th, float)); m = float(g.Mf(s)); n = np.stack([x, z - m], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return B(s, side*(x + k*n[..., 0]), z + k*n[..., 1])
def suv(s, th, side): return g.uv('FR' if side > 0 else 'FL', np.full(len(th), min(max(s, D['lip']), g.L)), -np.interp(th, g.TH, g.A[g.row(s)]))
def shell(b, P, U, t, inner, edge, centre): # a sheet with a thickness: P (n, k, 3) outside, t metres inwards towards `centre`
    P = np.asarray(P, float); c = centre(P.reshape(-1, 3)).reshape(P.shape); d = c - P; d /= np.linalg.norm(d, axis=-1, keepdims=True); Q = P + d*t; b.grid(P, U, 'skin' if U is not None else edge, ref=centre); b.grid(Q, None, inner, ref=lambda q: 2*q - centre(q)); m = P.mean((0, 1))
    for a, e in ((P[0], Q[0]), (P[-1], Q[-1]), (P[:, 0], Q[:, 0]), (P[:, -1], Q[:, -1])): b.grid(np.stack([a, e]), None, edge, ref=m)
def carve(o, b): c = b.obj('cutter', smooth=30); bpy.context.view_layer.update(); mb.cut(o, c); bpy.data.objects.remove(c, do_unlink=True)
def nose(x, h, sx): # the point on the front of the wing h above or below its leading edge
    f = np.linspace(0, 1, 80)**2*.12; P = W(x, f, 1 if h >= 0 else -1, sx); dz = np.abs(P[:, 2] - P[0, 2]); return np.array([np.interp(abs(h), dz, P[:, i]) for i in range(3)])
def mouth(a, k=1.): xm, hw, hh = INTAKE; return xm + hw*k*se(np.cos(a), .62), hh*k*se(np.sin(a), .75)
# ---- wing: holes for the intake and for the wheel
def wing(o, sx):
    a = np.linspace(0, TAU, 45); x, h = mouth(a); le = np.array([W(v, 0., 1, sx).reshape(3) for v in x]); b = MB(); ring = lambda dy, k: np.stack([sx*(INTAKE[0] + (x - INTAKE[0])*k), le[:, 1]*0 + le[:, 1].mean() + dy, le[:, 2] + h*k], -1); mid = lambda c: np.stack([c[:, 0]*0 + sx*INTAKE[0], c[:, 1], np.interp(np.abs(c[:, 0]), np.sort(x[:23]), le[:23, 2][np.argsort(x[:23])])], -1)
    b.grid([ring(.2, 1), ring(-.05, 1)], None, 'paint', ref=mid); b.grid([ring(-.05, 1), ring(-.42, .92)], None, 'dark', ref=mid); b.poly(ring(.2, 1)[:-1], 'dark', d=[0, 1, 0]); b.poly(ring(-.42, .92)[:-1], 'ring', d=[0, -1, 0]); carve(o, b)
    x0, x1, s0, s1 = BAY; X = np.linspace(x0, x1, 7); S = np.linspace(s0, s1, 9); fr = lambda x, s: (s - float(g.LE(x)))/float(g.TE(x) - g.LE(x)); top = np.array([[W(v, fr(v, s), 1, sx) - [0, 0, .045] for v in X] for s in S]).reshape(9, 7, 3); low = top.copy(); low[..., 2] = -1.5; b = MB(); c = np.array([sx*(x0 + x1)/2, top[..., 1].mean(), -1.15])
    b.grid(top, None, 'bay', ref=c); b.grid(low, None, 'bay', ref=c)
    for i, j in ((0, slice(None)), (-1, slice(None)), (slice(None), 0), (slice(None), -1)): b.grid(np.stack([top[i, j], low[i, j]]), None, 'bay', ref=c)
    carve(o, b); R = 'R' if sx > 0 else 'L'
    for name, xa, xb in (('Door', x1, SPLIT + .003), ('Door2', x0, SPLIT - .003)): # each half hangs from the outer edge of the bay; at rest it is shut
        X = np.linspace(xa, xb, 5); P = np.array([[W(v, fr(v, s), -1, sx).reshape(3) for v in X] for s in np.linspace(s0 + .004, s1 - .004, 11)]); U = np.array([[wu('WB', v, np.array(fr(v, s))).reshape(2) for v in X] for s in np.linspace(s0 + .004, s1 - .004, 11)]); b = MB(); shell(b, P, U, .014, 'bay', 'paint', lambda c: c + [0, 0, 1])
        for i in (1, 3, 5, 7, 9): q = P[i] + [0, 0, .018]; b.strip(q[:-1], np.array([[0, 0, 1.]]), .03, .008, 'bay')
        ax = P[-1, 0] - P[4, 0]; ax /= np.linalg.norm(ax); v = P[5, -1] - P[5, 0]; ax = ax if np.cross(ax, v)[2] < 0 else -ax; put(b, name + R, smooth=40, pivot=P[5, 0], axis=mb.vec(np.array(mb.glv(ax))), angle=1.48)
# ---- undercarriage: one strong leg, the wheel beside it
def leg(b, p, c, off, r, w, sx):
    p, c, off = (np.asarray(v, float) for v in (p, c, off)); e = c + off; up = p - e; up /= np.linalg.norm(up); L = np.linalg.norm(p - e); at = lambda k, x=0, y=0: e + up*L*k + np.array([x, y, 0]); s = -np.sign(off[0])
    b.tube([p - [.24, 0, 0], p + [.24, 0, 0]], .048, 'alu', 12); b.lathe([(-.10, .078), (-.09, .088), (.09, .088), (.10, .078)], (1, 0, 0), p, 'alu', 16)
    b.lathe([(0, .060), (.0, .080), (.03, .084), (.05, .074), (L*.46, .078), (L*.47, .092), (L*.50, .092), (L*.51, .07)], up, at(.44), 'alu', 18); b.tube([at(.10), at(.46)], .050, 'chrome', 16); b.lathe([(-.075, .045), (-.07, .070), (.05, .074), (.09, .054)], up, at(.03), 'alu', 16)
    b.tube([e + [-s*.03, 0, 0], c + [s*w*.40, 0, 0]], .036, 'alu', 12); b.lathe([(.0, .15), (.02, .165), (.05, .165), (.055, .06)], (-s, 0, 0), c - [s*w*.36, 0, 0], 'ring', 22)                     # axle, brake drum
    k = at(.27, 0, -.17)
    for q, m in ((at(.44, 0, -.06), k), (at(.06, 0, -.05), k)): [b.tube([q + [v*.045, 0, 0], m + [v*.018, 0, 0]], .015, 'alu', 6) for v in SIDES]                                                       # scissors
    b.tube([k - [.03, 0, 0], k + [.03, 0, 0]], .02, 'alu', 8); [b.tube([at(.62, v*.05, -.05), p + [v*.10, -.50, .02]], .024, 'alu', 8) for v in SIDES]; b.tube([p + [-.12, -.50, .02], p + [.12, -.50, .02]], .026, 'alu', 8)      # drag link
    b.tube([p + [.06, .05, -.03], at(.75, .07, .06), at(.45, .08, .06), at(.27, .05, .11), at(.08, .06, .05), e + [0, .05, -.02]], .009, 'black', 6, cap=False); [b.strip(np.array([at(h) + np.array([math.cos(t), math.sin(t), 0])*.080 for t in np.linspace(0, TAU, 13)]), np.array([[math.cos(t), math.sin(t), 0] for t in np.linspace(0, TAU, 13)]), .02, .004, 'steel') for h in (.60, .80)]
def tail(b, s, z, r, ps, pz):
    a, w = B(ps, 0, pz), B(s, 0, z); m = a*.42 + w*.58 + [0, 0, .06]; b.tube([a - [.09, 0, 0], a + [.09, 0, 0]], .030, 'alu', 10); b.tube([a, m], [.044, .036], 'alu', 12); b.tube([a + [0, -.12, .06], m], .022, 'chrome', 8)
    for q in SIDES: b.tube([m, m + [q*.085, 0, -.02], w + [q*.085, 0, .06], w + [q*.085, 0, 0]], [.030, .028, .022, .022], 'alu', 8)
    b.tube([w - [.095, 0, 0], w + [.095, 0, 0]], .018, 'steel', 8)
# ---- propeller: a domed hub with a clamp round every blade root; broad blades
def prop(HUB, lip):
    b = MB(); b.lathe([(-.47, 0), (-.468, .030), (-.455, .058), (-.43, .080), (-.39, .094), (-.34, .099), (-.235, .100), (-.23, .116), (-.205, .118), (-.20, .102), (-.15, .104), (-.14, .128), (-.10, .140), (.05, .140), (.08, .11), (.10, .062), (lip - .2, .055)], (0, -1, 0), HUB, 'alu', 28)
    N = D.get('blades', 3); Q = [TAU*k/N + math.pi/2 for k in range(N)]; U = [np.array([math.cos(q), 0, math.sin(q)]) for q in Q]
    for u in U: o = HUB + [0, .03, 0]; b.lathe([(.08, .078), (.16, .080), (.165, .096), (.205, .098), (.21, .086), (.235, .086), (.24, .094), (.27, .094), (.275, .074)], u, o, 'alu', 18); [b.ball(o + u*.187 + np.array([0, v*.10, 0]), .014, 'steel', 6, 4) for v in SIDES]
    put(b, 'Spinner', pivot=HUB, smooth=40); b = MB(); Rp = D['dia']/2; rr = np.r_[.24/Rp, .17, .22, np.linspace(.28, .95, 13), .965, .985, .995, 1.]*Rp; f = lambda x, y: np.interp(rr/Rp, x, y)
    ch = f([.1, .15, .22, .32, .45, .62, .80, .92, .965, .985, .995, 1], [.062, .068, .100, .142, .166, .176, .166, .136, .108, .080, .050, .010]); tk = f([.1, .15, .22, .35, .6, 1], [.062, .060, .044, .026, .015, .004]); pt = np.radians(f([0, .2, .5, .75, 1], [60, 53, 35, 25, 18])); a = np.linspace(0, TAU, 17)
    for q, u in zip(Q, U):
        v = np.array([-math.sin(q), 0, math.cos(q)]); n = np.array([0, 1., 0]); o = HUB + [0, .03, 0]; G = np.array([o + u*r + (np.cos(a)*c)[:, None]*(v*math.cos(p) - n*math.sin(p)) + (np.sin(a)*np.where(np.sin(a) > 0, 1.25, .55)*t)[:, None]*(n*math.cos(p) + v*math.sin(p)) for r, c, t, p in zip(rr, ch, tk, pt)]); c = lambda w: o + ((w - o) @ u)[:, None]*u
        k = int(np.searchsorted(rr, .945*Rp)); b.grid(G[:k+1], None, 'prop', ref=c); b.grid(G[k:], None, 'tip', ref=c)
    put(b, 'Blades', pivot=HUB, smooth=50)
# ---- everything fixed that is not skin
def details(b, T):
    zs, c, tc = T['zs'], D['cowl'], lambda s: float(g.tc(s)); deg = np.radians
    for q in SIDES: # cowl flaps: cut from the skin, so that they carry its paint; a dark gap under them
        A = deg(np.linspace(-32, 78, 11)); mid = lambda P: np.stack([P[:, 0]*0, P[:, 1], P[:, 0]*0], -1); b.grid([sect(s, deg(np.linspace(-86, 80, 34)), q, .003) for s in (c - .01, c + .15)], None, 'dark', ref=mid)
        for u, v in zip(A[:-1], A[1:]): e = (v - u)*.028; th = np.linspace(u + e, v - e, 5); R = [(c - .035, .005), (c + .05, .012), (c + .125, .024), (c + .20, .042)]; shell(b, [sect(c, th, q, k) - [0, s - c, 0] for s, k in R], [suv(s, th, q) for s, _ in R], .007, 'dark', 'paint', mid)
        for n, th in enumerate((-47, -58, -69)): # exhausts: three stubs a side, open at the end
            P = [sect(c - .02, deg(th), q, -.075), sect(c + .07, deg(th), q, -.022), sect(c + .16, deg(th), q, .012), sect(c + .25, deg(th - 1), q, .022)]; b.tube(P, [.036, .040, .040, .038], 'exhaust', 14, cap=False); d = P[-1] - P[-2]; d /= np.linalg.norm(d); b.lathe([(0, .038), (.002, .033), (-.12, .032), (-.12, 0)], d, P[-1], 'dark', 14, ref=P[-1] + d*3)
        # the rim of the air intake and the vanes in it
        a = np.linspace(0, TAU, 45); x, h = mouth(a, 1.0); P = np.array([nose(v, w_, q) for v, w_ in zip(x, h)]); t = np.roll(P[:-1], -1, 0) - np.roll(P[:-1], 1, 0); t = np.vstack([t, t[:1]]); t /= np.linalg.norm(t, axis=1, keepdims=True); o = P - np.stack([q*np.full(45, INTAKE[0]) + (P[:, 0] - q*INTAKE[0])*.7, P[:, 1]*0 + P[:, 1], np.interp(np.abs(P[:, 0]), [.6, 1.4], [nose(.66, 0, q)[2], nose(1.34, 0, q)[2]])], -1); o -= (o*t).sum(1)[:, None]*t; o /= np.linalg.norm(o, axis=1, keepdims=True); w_ = np.cross(t, o); r_ = np.linspace(0, TAU, 9); b.grid(np.array([p + .013*(math.cos(1.)*0 + np.cos(r_)[:, None]*o_ + np.sin(r_)[:, None]*n_) for p, o_, n_ in zip(P, o, w_)]), None, 'paint', ref=lambda c_: P[np.argmin(((c_[:, None] - P[None])**2).sum(-1), 1)])
        for v in (.80, .93, 1.07, 1.20): l = nose(v, 0, q); hh = INTAKE[2]*.90; fine.oplate(b, [l + [0, -.045, hh*.96], l + [0, -.20, hh], l + [0, -.20, -hh], l + [0, -.045, -hh*.96]], .007, 'seat', [1, 0, 0])
        # wing: the line where it folds, the plain gun openings, the oil cooler's outlet
        for d in (1, -1):
            F = np.linspace(.004, .70, 15); L = W(2.62, F, d, q); N = np.stack([L[:, 0]*0, L[:, 1]*0, L[:, 0]*0 + d], -1); N[0] = [0, 1, 0]; N[1] = [0, .5, d*.8]; b.strip(L + [0, 0, d*.004], N, .034, .004, 'paint')
        for x_ in (2.86, 3.06, 3.26): l = W(x_, 0., 1, q).reshape(3); b.lathe([(-.03, .034), (.006, .031), (.010, .026), (-.012, .024)], (0, 1, 0), l, 'paint', 14); b.lathe([(.004, .026), (.0045, 0)], (0, 1, 0), l, 'dark', 14, ref=l - [0, 1, 0])
        fr = lambda x_, s: (s - float(g.LE(x_)))/float(g.TE(x_) - g.LE(x_)); lo = lambda x_, s, dz: W(x_, np.array(fr(x_, s)), -1, q).reshape(3) - [0, 0, dz]; b.poly([lo(.80, 3.55, .003), lo(1.20, 3.55, .003), lo(1.20, 3.86, .003), lo(.80, 3.86, .003)], 'dark', d=[0, 0, -1]); fine.oplate(b, [lo(.80, 3.50, .004), lo(1.20, 3.50, .004), lo(1.20, 3.78, .055), lo(.80, 3.78, .055)], .008, 'paint', [0, 0, -1], 'dark')
    F = [W(x_, 0., 1, 1).reshape(3) + [0, .012, 0] for x_ in (3.62, 3.70, 3.98, 4.06)]; b.tube(F, [.004, .020, .020, .004], 'paint', 4)                                                         # the small wedge on the right wing that cured its sudden stall
    # windscreen: sight and mirror; the frame at the front of the hood, handles, and the rails it slides on
    s = D['hoops'][0]; m = B(s + .05, 0, tc(s) - .055); b.lathe([(-.012, .02), (-.008, .062), (.006, .064), (.010, .056)], (0, -1, 0), m, 'black', 18); b.lathe([(.0102, .056), (.011, 0)], (0, -1, 0), m, 'mirror', 18, ref=m + [0, 1, 0])
    p = D['cock'][0] + .40; z = zs(p) + .10; fine.oplate(b, [B(p - .06, -.05, z), B(p - .06, .05, z), B(p + .10, .05, z), B(p + .10, -.05, z)], .07, 'black', [0, 0, 1]); fine.oplate(b, [B(p + .03, -.042, z + .075), B(p + .03, .042, z + .075), B(p - .05, .042, z + .19), B(p - .05, -.042, z + .19)], .004, 'glass', [0, -1, .6]); b.tube([B(p + .06, 0, z + .06), B(p + .06, 0, z + .095)], .026, 'ring', 12)
    for q in SIDES: P = np.array([B(v, q*(float(g.wc(min(v, 5.5))) + .02 if v < 5.5 else np.interp(v, [5.5, 6.35], [float(g.wc(5.5)) + .02, .285])), (zs(v) if v < 5.5 else float(np.interp(v, [5.5, 6.35], [zs(5.5), .70]))) + .014) for v in np.r_[np.linspace(4.62, 5.5, 6), 5.8, 6.1, 6.35]]); b.tube(P, .009, 'paint', 6)
    # arrester hook, stowed along the belly
    zb = lambda v: float(g.Bf(v)); b.tube([B(8.30, 0, zb(8.30) + .02), B(8.45, 0, zb(8.45) - .045), B(9.0, 0, zb(9.0) - .06), B(9.72, 0, zb(9.72) - .075)], [.030, .030, .026, .024], 'alu', 10); b.tube([B(9.70, 0, zb(9.72) - .075), B(9.80, 0, zb(9.8) - .09), B(9.83, 0, zb(9.8) - .15), B(9.78, 0, zb(9.8) - .19)], [.026, .032, .030, .014], 'ring', 9)
