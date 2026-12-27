"""Blender -b --factory-startup -P build.py -- <id> [--fast]: builds one aircraft from spec.py, bakes soft shadows, exports the game files.
Whole-aircraft model for the game picture. Guns, engine and stores racks are plain solid shapes."""
import bpy, sys, os, json, math, time, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import spec, mb; from mb import MB, MATS, SIDES, glv, vec; T0 = time.time(); A = sys.argv[sys.argv.index('--')+1:]; ID = A[0]; g = spec.Plane(ID); D = g.d; US = D['nation'] == 'us'; S0 = g.S0
# What a spec may leave out or add (none of it used by the first ten types): solid = a closed nose with no engine in it, exh=False = no exhaust pipes, dia=0 = no propeller, gear=None = no wheels
# (belly = the two points it would lie on), flap=None = no flaps, twin = a fin on each end of the tailplane, this far from the middle. PLANES_DST = another folder for the game files than flight-lab/assets
# Engines on the wings (spec.py says what the keys mean): engines, glaze, turrets, windows, seat, men, frames. NAC: the nacelles of the right wing from the inside out; GL: the glass lengths of the fuselage
NAC = D.get('engines') or []; GL = D.get('glaze') or []; SEAT = D.get('seat', 0); isg = lambda s: any(a - 1e-6 <= s <= c + 1e-6 for a, c in GL)
SOLID = D.get('solid'); TWIN = D.get('twin'); JET = D.get('jet'); SW = D.get('swing'); DST = f"{os.environ.get('PLANES_DST') or H + '/../../flight-lab/assets'}/{ID}"
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene; B = lambda s, x, z: np.stack(np.broadcast_arrays(np.asarray(x, float), -(np.asarray(s, float) - S0), np.asarray(z, float)), -1); lin = lambda h: [((v/12.92) if v <= .04045 else ((v+.055)/1.055)**2.4) for v in (int(h[i:i+2], 16)/255 for i in (0, 2, 4))]
def mat(name, col, rough=.5, metal=0., alpha=1.):
    m = bpy.data.materials.new('z_' + name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*lin(col), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Alpha'].default_value = alpha
    if alpha < 1: m.surface_render_method = 'BLENDED'
    m.use_backface_culling = alpha == 1; MATS[name] = m
mat('skin', 'ffffff'); mat('paint', D['top'], .55); mat('under', D['under'], .55); mat('dark', '0b0c0d', .9); mat('inside', D['inside'], .7); mat('well', D['well'], .7); mat('steel', '6f7276', .4, .9); mat('engine', '3a3c3f', .5, .7); mat('exhaust', '4a3a30', .7, .6); mat('tire', '17181a', .88); mat('prop', D['prop'], .5, .3 if US else .8); mat('tip', 'c9a227' if US else '9e2a20', .5); mat('red', '9e2a20', .55); mat('leather', '4a3222', .7); mat('cloth', '6b5a3c', .85); mat('face', 'b98a68', .6); mat('black', '2c2e31', .6); mat('white', 'd8d8d0', .6); mat('glass', 'cfe0e2', .04, 0, .16); mat('paintcone', D.get('radome', '3f6b55'), .5)
FINE = D.get('fine'); objs = []; put = lambda b, name, **k: objs.append(b.obj(name, **k)) or objs[-1]; TH = np.linspace(-np.pi/2, np.pi/2, 41); c0, c1, cw = D['cock']; lip, cowl = D['lip'], D['cowl']
if FINE: import fine; fine.init(globals())   # the second pass (fine.py)
HERO = None
if ID == 'f4u1d': import f4u as HERO; HERO.init(globals())   # the third pass, this one type (f4u.py)
# ---- fuselage, with the cockpit left open above the sill
b = MB(); t2 = D['T2'][0][0] if D['T2'] else None; brk = [a for a, _ in D['W']] + [cowl] + [v for r in GL for v in r]; ST = np.unique(np.round(np.r_[brk, [c0 + .021, c0 + .06] if HERO else [], np.arange(lip + .3, g.L, D.get('frames', .11)), c0, c1, (t2 or c1)], 3)); ST = ST[ST <= g.L]
def ring_(s, top=None): # section points and matching texture coordinates
    th = TH
    if c0 + .02 < s < c1 - (.005 if top == 1 else .02) and (t2 is None or s < t2 + 1e-6 and top != 2): a = g.th_x(s, float(g.wc(s))) if top is None else math.acos(min(1, float(g.wc(s))/float(g.Wf(s)))); th = np.r_[np.linspace(-np.pi/2, a, 33), np.full(8, a)]
    x, z = g.sec(s, th, None if top is None else (float(g.T1(s)) if top == 1 else float(g.T2(s)))); 
    if abs(th[-1]) > 1.57: x[-1] = 0
    x[0] = 0; return x, z, th
segs = [(np.r_[ST[ST < t2 - .012], t2 - .003], 1), (ST[ST >= t2 - 1e-6], 2)] if t2 else [(ST, None)]; gb = MB(); gf = MB()
for sx in SIDES:
    for ss, tp in segs:
        Pn, U = [], []
        for s in ss: x, z, th = ring_(s, tp); Pn.append(B(s, sx*x, z)); U.append(g.uv('FR' if sx > 0 else 'FL', np.full(len(th), s), -np.interp(th, g.TH, g.A[g.row(s)])))
        if not GL: b.grid(Pn, U, 'skin', ref=lambda c: np.stack([c[:, 0]*0, c[:, 1], c[:, 0]*0], -1)); continue
        kind = [isg((ss[i] + ss[i+1])/2) for i in range(len(ss) - 1)]; i0 = 0                 # glass lengths go to a mesh of their own (gb), the skin between them stays here
        for i in range(1, len(ss)):
            if i == len(ss) - 1 or kind[i] != kind[i0]: (gb if kind[i0] else b).grid(Pn[i0:i+1], None if kind[i0] else U[i0:i+1], 'glass' if kind[i0] else 'skin', ref=lambda c: np.stack([c[:, 0]*0, c[:, 1], c[:, 0]*0 + float(g.Mf(ss[i0]))], -1)); i0 = i
x, z = g.sec(g.L, TH); b.poly(B(g.L, np.r_[x, -x[1:-1][::-1]], np.r_[z, z[1:-1][::-1]]), 'paint', d=[0, -1, 0])
if t2: x, z = g.sec(t2 + .005, np.linspace(.3, np.pi/2, 20), float(g.T2(t2))); b.poly(B(t2, np.r_[x, -x[:-1][::-1]], np.r_[z, z[:-1][::-1]]), 'seat' if FINE else 'inside', d=[0, 1, 0]); zq = np.linspace(-.6, float(g.T1(t2)) - .01, 26); X1, X2 = (lambda f: [np.interp(zq, f(t_)[1], f(t_)[0]) for t_ in (float(g.T1(t2)), float(g.T2(t2)))])(lambda t_: g.sec(t2 - (.03 if t_ < 1 else 0), np.linspace(-np.pi/2, np.pi/2, 200), t_)); [b.grid(np.stack([B(t2, q*X1, zq), B(t2, q*X2, zq)], 1), None, 'paint', ref=lambda c: c - [0, 1, 0]) for q in SIDES]
for a, c in GL: # behind the glass: a bulkhead where the skin begins again, a floor to stand on in the nose, and the bars of the frame
    nose = a < g.L/2; e = c if nose else a; x, z = g.sec(e, TH); b.poly(B(e, np.r_[x, -x[1:-1][::-1]], np.r_[z, z[1:-1][::-1]]), 'inside', d=[0, 1 if nose else -1, 0]); rad = lambda q, th: (lambda xz: B(q, xz[0], xz[1]))(g.sec(q, np.array([th]))); qs = np.array([q for q in ST if a - 1e-6 <= q <= c + 1e-6]); axis = lambda P: np.stack([P[:, 0]*0, P[:, 1], P[:, 0]*0 + np.interp(S0 - P[:, 1], [d_[0] for d_ in D['M']], [d_[1] for d_ in D['M']])], -1)
    if nose: fz = lambda q: float(g.Bf(q))*.62; fq = qs[qs > a + .35]; b.grid([B(q, np.array([-1, 1])*float(np.interp(fz(q), g.Z[g.row(q)][:91], g.X[g.row(q)][:91]))*.97, fz(q)) for q in fq], None, 'inside', ref=lambda c_: c_ - [0, 0, 1])
    for th, sides in ((np.pi/2 - 1e-3, (1,)), (-np.pi/2 + 1e-3, (1,)), (.42, SIDES), (-.42, SIDES)):
        for q in sides: P_ = np.array([rad(v, th)[0]*[q, 1, 1] for v in qs]); gf.strip(P_, P_ - axis(P_), .034, .008, 'paint')
    for v in (qs[len(qs)//3], qs[2*len(qs)//3]) if nose and len(qs) > 6 else (): x, z = g.sec(v, np.linspace(-np.pi/2, np.pi/2, 25)); P_ = B(v, np.r_[x, -x[1:-1][::-1], x[:1]], np.r_[z, z[1:-1][::-1], z[:1]]); gf.strip(P_, P_ - axis(P_), .034, .008, 'paint')
    P_ = (lambda x, z: B(e, np.r_[x, -x[1:-1][::-1], x[:1]], np.r_[z, z[1:-1][::-1], z[:1]]))(*g.sec(e, np.linspace(-np.pi/2, np.pi/2, 25))); gf.strip(P_, P_ - axis(P_), .05, .008, 'paint')
# cowl inlet, engine, cockpit tub, exhausts
cy = 0.
if not SOLID: ri = D['inlet']; w = float(g.Wf(lip)); cy = (float(g.T1(lip)) + float(g.Bf(lip)))/2; a = np.linspace(0, 2*np.pi, 41); R = lambda s, r, k=1.: B(s, r*np.cos(a), cy*k + r*np.sin(a)); xx, zz = g.sec(lip, TH); outer = B(lip, np.interp(np.arange(41), np.linspace(0, 40, 81), np.r_[xx, -xx[::-1][1:]]), np.interp(np.arange(41), np.linspace(0, 40, 81), np.r_[zz, zz[::-1][1:]]))
if not SOLID: a = np.linspace(-np.pi/2, 1.5*np.pi, 41); lipm = 'paint' if not D.get('cowlcol') else 'black'; b.grid([outer, R(lip - .022, (w + ri)/2 + .015), R(lip - .012, ri + .008), R(lip + .02, ri)], None, lipm, ref=lambda c: c - [0, 1, 0]); b.grid([R(lip + .02, ri), R(lip + .16, ri + .03), R(lip + .62, ri + .06)], None, 'dark', ref=lambda c: 2*c - (c*[0, 1, 0] + [0, 0, cy])); b.poly(R(lip + .60, ri + .06)[:-1], 'dark', d=[0, 1, 0])
if SOLID: x, z = g.sec(lip, TH); b.poly(B(lip, np.r_[x, -x[1:-1][::-1]], np.r_[z, z[1:-1][::-1]]), 'paint', d=[0, 1, 0])
put(b, 'Hull', smooth=42, weld=3e-4)
if not SOLID and not JET: b = MB(); nc = 0 if FINE else 9 if D['cyl'] == 9 else 7; FINE and fine.radial(b, lip + .24, 0, cy, ri, 9); FINE or b.lathe([(0, 0), (.02, .10), (.10, .17), (.30, .19), (.34, .10)], (0, -1, 0), B(lip + .02, 0, cy), 'engine', 20)
for k in range(0 if SOLID or JET else nc): q = 2*math.pi*k/nc + .2; d = np.array([math.cos(q), 0, math.sin(q)]); o = B(lip + .24, 0, cy); b.tube([o + d*.16, o + d*(ri*.98)], [.085, .075], 'engine', 8); b.tube([o + d*.20 + [0, .13, 0], o + d*(ri*.92) + [0, .10, 0]], .013, 'steel', 5)
if not SOLID and not JET: put(b, 'Engine', smooth=50)
if D.get('cone'): b = MB(); b.lathe(D['cone'][1], (0, -1, 0), B(D['cone'][0], 0, cy), 'paintcone', 28); put(b, 'Cone', smooth=50)   # the body that stands in a jet's air intake
es, ee = D['crew'][0][0], D['crew'][0][1] + .02; sp = next(float(q) for q in np.linspace(c0 + .08, cw, 60) if q >= es - .62 and float(g.wc(q)) >= .22)   # where the instrument panel stands
b = MB(); xf = np.linspace(sp, c1 - .06, 26); zs = lambda s: float(np.interp(float(g.wc(s)), *[v[::-1] for v in (lambda r: (r[0][r[2] > 0], r[1][r[2] > 0]))((lambda th: (*g.sec(s, th, float(g.T1(s)) if t2 else None), th))(np.linspace(.01, np.pi/2, 90)))])); fl = D['floor']; prof = [B(s, [(-float(g.wc(s)) - .004), -float(g.wc(s))*.96, -float(g.wc(s))*.9, float(g.wc(s))*.9, float(g.wc(s))*.96, float(g.wc(s)) + .004], [zs(s) + .004, zs(s) - .05, fl, fl, zs(s) - .05, zs(s) + .004]) for s in xf]; b.grid(prof, None, 'inside', ref=lambda c: c*[0, 1, 0] + [0, 0, 5], flip=None)
b.f = [f[::-1] for f in b.f] if np.cross(np.subtract(b.v[b.f[60][2]], b.v[b.f[60][0]]), np.subtract(b.v[b.f[60][3]], b.v[b.f[60][1]])) @ (np.array([0, b.v[b.f[60][0]][1], .5]) - b.v[b.f[60][0]]) < 0 else b.f
b.poly(prof[-1], 'inside', d=[0, 1, 0]); b.poly(prof[0], 'black', d=[0, -1, 0])
# hood from the panel to the windshield base, then the panel under it with its dials, side consoles, stick, sight
xs = np.linspace(-1, 1, 13); top = lambda q: max(.012, min(ee - .10, float(g.tc(q)) - .035) - zs(q)); hood = lambda q: B(q, xs*(float(g.wc(q)) + .004), zs(q) + .006 + top(q)*(1 - xs**2)**.8); b.grid(np.array([hood(q) for q in np.linspace(c0 + .012, sp + .05, 9)]), None, 'black', ref=lambda c: c*[0, 1, 0] - [0, 0, 5]); b.grid(np.array([hood(q) - [0, 0, .008] for q in np.linspace(sp - .02, sp + .05, 3)]), None, 'black', ref=lambda c: c*[0, 1, 0] + [0, 0, 9])
w = float(g.wc(sp)); zt = zs(sp) + top(sp); hd = hood(sp); b.poly(np.vstack([hd, B(sp, [w*.95, -w*.95], [zs(sp) - .36]*2)]), 'black', d=[0, -1, 0]); W2 = min(w*.86, .30); rows = [(zt - .085, (-.40, 0, .40), .040), (zt - .180, (-.78, -.27, .27, .78), .038), (zt - .270, (-.55, 0, .55), .034)]
for z, X_, rr in rows:
    for x in X_: x = x*W2; b.lathe([(0, rr), (.012, rr), (.013, rr*.86), (.006, rr*.84), (.006, 0)], [0, -1, 0], B(sp + .001, x, z), 'steel', 14); b.lathe([(.0075, rr*.82), (.0076, 0)], [0, -1, 0], B(sp + .001, x, z), 'dark', 14, ref=B(sp - .13, x, z)); q = (x*31 + z*47) % 6.28; u, v = math.cos(q), math.sin(q); b.plate(B(sp + .012, [x - .003*v, x + .003*v, x + rr*.7*u + .002*v, x + rr*.7*u - .002*v], [z + .003*u, z - .003*u, z + rr*.7*v - .002*u, z + rr*.7*v + .002*u]), .001, 'white')
for q in SIDES: xw = float(g.wc(sp + .35))*.90; b.plate(B([sp + .12, sp + .75, sp + .75, sp + .12], q*xw, [zs(sp) - .34, zs(sp) - .34, zs(sp) - .18, zs(sp) - .18]), .05, 'black'); b.tube([B(sp + .34, q*(xw - .05), zs(sp) - .20), B(sp + .30, q*(xw - .06), zs(sp) - .09)], .010, 'steel', 6)
b.tube([B(es - .30, 0, fl), B(es - .36, 0, zs(sp) - .22)], .014, 'steel', 8); b.tube([B(es - .36, 0, zs(sp) - .24), B(es - .37, 0, zs(sp) - .12)], .02, 'black', 8)
if ID in ('f4f3', 'tbf1'): z = zt; b.plate(B([sp - .01, sp - .01, sp + .09, sp + .09], [-.04, .04, .04, -.04], z + .012), .045, 'black'); b.plate(B([sp + .07, sp + .07, sp + .01, sp + .01], [-.036, .036, .036, -.036], [z + .04, z + .04, z + .125, z + .125]), .004, 'glass')
for sx in SIDES if D.get('exh') is not False and not HERO else ():
    ez = D.get('exh') or {'f4f3': (-.62, 1.60), 'sbd3': (-.50, 1.20), 'd3a1': (-.60, 1.52), 'tbf1': (-.50, 1.80), 'b5n2': (-.40, 1.62)}[ID]; i = g.row(ez[1]); x = float(np.interp(ez[0], g.Z[i][:91], g.X[i][:91])); b.tube([B(ez[1] - .22, sx*(x - .10), ez[0]), B(ez[1], sx*(x + .02), ez[0] - .01), B(ez[1] + .16, sx*(x + .05), ez[0] - .03)], [.07, .068, .062], 'exhaust', 12)
if D.get('cowlguns'): x, z, s = D['cowlguns']; [b.tube([B(s, sx*x, z), B(s + .55, sx*x, z + .0)], .016, 'black', 6) for sx in SIDES]        # muzzle tubes only
for s, x, z, h in [(m[0], 0, m[1], m) for m in D['mast']]: b.tube([B(h[0], 0, h[1] - .1), B(h[2], 0, h[3])], [.028, .014], 'paint', 8)
put(b, 'Cockpit', smooth=40)
# ---- canopy: glass, frames, crew
ec = D['ec']; PH = np.linspace(0, np.pi/2, 13); ze = lambda s: zs(min(max(s, c0 + .02), c1 - .02))
def can(s, ph): w, t, z0 = float(g.wc(s)), float(g.tc(s)), ze(s); return w*np.cos(ph)**ec, z0 + max(t - z0, .004)*np.sin(ph)**(ec + .15)
full = lambda s, k=0.: (lambda xz: B(s, np.r_[xz[0], -xz[0][::-1][1:]], np.r_[xz[1], xz[1][::-1][1:]]))(can(s, PH)); SC = np.unique(np.round(np.r_[np.linspace(c0, c1, 34), D['hoops'], [a for a, _ in D['tc']]], 3)); SC = SC[(SC >= c0) & (SC <= c1)]
b = MB(); b.grid([full(s) for s in SC], None, 'glass', ref=lambda c: c*[0, 1, 0] + [0, 0, .5]); fr = MB(); mid = lambda s: np.array([0, S0 - s, ze(s) + .1])
def bar(p, w=.026, t=.007): p = np.asarray(p); fr.strip(p, p - np.stack([p[:, 0]*0, p[:, 1], p[:, 0]*0 + ze(3) + .05], -1), w, t, 'paint')
for s in D['hoops']: bar(full(s))
for q in SIDES:
    bar([full(s)[0 if q > 0 else -1] + [0, 0, .008] for s in SC], .034)
    for r in D['rails']: bar([B(s, q*can(s, np.array([math.asin(r**(1/(ec + .15)))]))[0], can(s, np.array([math.asin(r**(1/(ec + .15)))]))[1])[0] for s in SC if c0 - .001 < s < c1 - .30], .024)
[bar([full(s)[12 + q*D['posts']] for s in SC if s <= D['hoops'][0]], .02) for q in (1, -1)] if D.get('posts') else bar([full(s)[12] for s in SC if s <= D['hoops'][0]], .02) if ID != 'f4f3' else None; put(fr, 'CanopyFrame', smooth=40)   # posts: a flat pane in the middle of the windscreen with a post on each side of it, not one down the middle
if D.get('turret'): # gunner's glazed ball, simplified
    s, z, r = D['turret']; b.ball(B(s, 0, z), [r*.92, r, r], 'glass', 20, 12); [fr.__init__() for _ in (0,)]; fr = MB()
    for q in (-.5, 0, .5): p = [B(s + r*1.01*math.cos(a), r*.93*math.sin(q), z + r*1.01*math.sin(a)*math.cos(q*.6)) for a in np.linspace(.05, math.pi - .05, 22)]; fr.strip(np.array(p), np.array(p) - B(s, 0, z), .03, .007, 'paint')
    p = [B(s + r*1.01*math.cos(a), r*.93*math.sin(a), z + .02) for a in np.linspace(0, 2*math.pi, 40)]; fr.strip(np.array(p), np.array(p) - B(s, 0, z), .05, .008, 'paint'); fr.tube([B(s + r*.7, 0, z + .16), B(s + r*1.75, 0, z + .20)], .02, 'black', 8); put(fr, 'TurretFrame', smooth=40)
put(b, 'Glass', smooth=60)
if GL: put(gb, 'GlassBody', smooth=60); put(gf, 'TurretFramesBody', smooth=40)
if D.get('turrets'): # glass domes on the fuselage with the guns that look out of them, and guns alone where the glass is the fuselage itself. They do not turn
    gt = MB(); ft = MB()
    for t in D['turrets']:
        for q in (SIDES if t.get('both') else (1,)):
            c = B(t['s'], q*t['x'], t['z']); d = np.array(t['gun'], float); d = np.array([q*d[1], -d[0], d[2]]); L_ = float(np.linalg.norm(d)); d /= L_; r = t['r']
            if r: (gt if t.get('mat', 'glass') == 'glass' else ft).ball(c, [r[1], r[0], r[2]], t.get('mat', 'glass'), 18, 10)
            if r and t.get('ring', True): P_ = np.array([c + [r[1]*1.01*math.cos(a), r[0]*1.01*math.sin(a), 0] for a in np.linspace(0, 2*math.pi, 33)]) if not t['x'] else np.array([c + [0, r[0]*1.01*math.cos(a), r[2]*1.01*math.sin(a)] for a in np.linspace(0, 2*math.pi, 33)]); ft.strip(P_, P_ - c, .05, .008, 'paint')
            for k in range(t.get('frame', 0) if r else 0): a_ = (k + .5)/t['frame']*math.pi; P_ = np.array([c + ([r[1]*1.01*math.cos(u)*math.cos(a_), r[0]*1.01*math.cos(u)*math.sin(a_), r[2]*1.01*math.sin(u)] if not t['x'] else [q*r[1]*1.01*math.sin(u), r[0]*1.01*math.cos(u)*math.cos(a_), r[2]*1.01*math.cos(u)*math.sin(a_)]) for u in np.linspace(.06, math.pi - .06, 17)]); ft.strip(P_, P_ - c, .03, .007, 'paint')
            n = t.get('n', 1); o = np.cross(d, [0, 0, 1.]); o = np.array([0, 0, 1.]) if t.get('stack') else o/np.linalg.norm(o) if np.linalg.norm(o) > .1 else np.array([1., 0, 0]); cal = t.get('cal', .016)
            for j in range(n): w_ = o*(j - (n - 1)/2)*t.get('gap', .16); ft.tube([c + w_ + d*(max(r[0], r[1])*.35 if r else 0), c + w_ + d*L_], cal, 'black', 8); ft.tube([c + w_ + d*(max(r[0], r[1])*.3 if r else 0), c + w_ + d*L_*.55], cal*1.8, 'black', 8)
    gt.n and put(gt, 'GlassTurrets', smooth=60); put(ft, 'TurretFrames', smooth=40)
def person(b, s, z, face=1, x=0): b.ball(B(s, x, z), [.085, .10, .115], 'leather', 14, 9); b.ball(B(s - .035*face, x, z - .015), [.066, .075, .085], 'face', 12, 8); b.ball(B(s + .02*face, x, z - .30), [.20, .13, .22], 'cloth', 14, 9); b.tube([B(s - .10*face, x - .05, z + .02), B(s - .10*face, x + .05, z + .02)], .028, 'black', 8); b.box = None
if FINE: person = fine.person
b = MB(); person(b, *D['crew'][0], 1, -SEAT)
if ID in ('sbd3', 'd3a1'): q = (2.05, .86, .92) if ID == 'sbd3' else (1.96, .885, .96); b.lathe([(0, 0), (0, .05), (q[2], .05), (q[2] + .02, 0)], (0, -1, 0), B(q[0], 0, q[1]), 'black', 12)   # the tube through the windshield; part of Pilot so the cockpit view hides it
put(b, 'Pilot', smooth=60); b = MB(); [person(b, s, z, -1 if i == len(D['crew']) - 2 and not JET else 1) for i, (s, z) in enumerate(D['crew'][1:])] if not NAC else [person(b, c[0], c[1], 1, c[2] if len(c) > 2 else 0) for c in D['crew'][1:]]; SEAT and person(b, *D['crew'][0], 1, SEAT); FINE and [person(b, t['s'], t['z'] + t['r'][2]*.35, math.copysign(1, -t['gun'][0])) for t in D.get('turrets', ()) if t['r'] and not t['x'] and t.get('mat', 'glass') == 'glass' and t['r'][2] > .3]; b.n and put(b, 'Crew', smooth=60)
if D.get('rear'): s, z = D['rear']; b = MB(); b.tube([B(s, 0, z), B(s + .75, 0, z + .10)], .018, 'black', 7); b.tube([B(s - .15, 0, z - .02), B(s + .12, 0, z + .02)], .035, 'black', 8); put(b, 'RearGun', smooth=50)
# ---- wings
T18 = np.linspace(0, 1, 15)**1.75; W = lambda x, f, d, sx: B(*(lambda q: (q[0], sx*x, q[1]))(g.wing(x, f, d))); wu = lambda i, x, f: g.uv(i, np.full(np.shape(f), x), g.LE(x) + f*(g.TE(x) - g.LE(x))); midw = lambda c: np.stack([c[:, 0], c[:, 1], np.interp(np.abs(c[:, 0]), [a for a, _, _ in D['wz']], [(l + h)/2 for _, l, h in D['wz']])], -1)
frac = lambda k, x: float((g.hinge(k, x) - g.LE(x))/(g.TE(x) - g.LE(x))); a0, a1 = D['ail'][:2]; f0, f1 = D['flap'][:2] if D.get('flap') else (a0, a0); brakes = D.get('brakes'); mats = lambda i: 'skin'; HERO and HERO.late(globals())
for sx in SIDES:
    R = 'R' if sx > 0 else 'L'; b = MB(); MAIN = (g.LE, g.TE, g.WB, g.WT); tabs = lambda t, e=0.: (lambda w: (spec.Pchip(w[:, 0], w[:, 1]), spec.Pchip(w[:, 0], w[:, 2]), (lambda x: MAIN[2](x) - e), (lambda x: MAIN[3](x) + e)))(np.array(t))
    if SW: g.LE, g.TE, g.WB, g.WT = tabs(SW['glove'], SW['grow'])   # a swing wing: first the glove, a little thicker than the wing that slides into it
    cuts = [(D['xr'], SW['to'], None)] if SW else [(D['xr'], f0, None)] + ([(f0, 1.72, 'flapc'), (1.72, f1, 'flap')] if brakes else [(f0, f1, 'flap')]) + [(f1, a0, None), (a0, a1, 'ail'), (a1, g.half, None)]
    for x0, x1, k in cuts:
        if x1 - x0 < .012: continue
        xs = np.linspace(x0, x1, max(3, int((x1 - x0)/(.17 if HERO and x0 < 1 else .38)) + 1)); xs = np.unique(np.r_[xs, [q for q in (g.half - .55, g.half - .35, g.half - .2, g.half - .1, g.half - .05, g.half - .02) if x0 < q < x1], [a for a, _, _ in D['wz'] if x0 < a < x1]]) if k is None else xs; up, lo, uu, ul = [], [], [], []
        for x in xs:
            h = frac(k[:4] if k == 'flapc' else k, x) - .003 if k else 1.; hu = 1. if k == 'flapc' or k == 'flap' and not brakes else h; fu = T18*h if hu == h else np.r_[T18*h, h + (1 - h)*np.array([.35, .7, 1])]; up.append(W(x, fu, 1, sx)); uu.append(wu('WT', x, fu)); lo.append(W(x, T18*h, -1, sx)); ul.append(wu('WB', x, T18*h))
        up, lo = np.array(up), np.array(lo); b.grid(up, uu, 'skin', ref=midw); b.grid(lo, ul, 'skin', ref=midw)
        if k: n = len(T18) - 1; aft = np.array([0, -1, 0]); b.grid(np.stack([up[:, n], lo[:, -1]], 1), None, 'dark' if k == 'ail' else 'well', ref=np.stack([up[:, n], lo[:, -1]]).reshape(-1, 3).mean(0) - aft)
        if k == 'flapc' or k == 'flap' and not brakes: q = up[:, len(T18)-1:] - [0, 0, .006]; b.grid(q, None, 'well', ref=lambda c: c + [0, 0, 1])
        for i, d in ((0, -sx), (-1, sx)): n = len(T18); b.poly(np.vstack([up[i][:n], lo[i][::-1][:-1] if k is None else lo[i][::-1]]) if k in (None, 'ail') or k == 'flap' and brakes else np.vstack([up[i], lo[i][::-1]]), 'paint' if k is None else 'well', d=[d, 0, 0])
    if D.get('fillet'): # root fairing behind the wing
        s0, s1, xo = D['fillet']; Pn, U = [], []; te = float(g.TE(xo))
        for s in np.linspace(s0, s1, 14):
            u = (s - s0)/(s1 - s0); k_ = 0; k = 1 - max(0., (s - te + .12)/(s1 - te + .12))**.55 if s > te - .12 else 1.; hx = float(g.Wf(s)); zi = float(g.wing(xo, min(1., (s - float(g.LE(xo)))/(te - float(g.LE(xo)))), 1)[1]) + .02*0; zi = max(zi, float(g.Bf(s))*.80); top = zi + .30*(1 - u*.6)*min(1., u*2.6)**1.5; ih = g.row(s); hxz = lambda z: float(np.interp(z, g.Z[ih], g.X[ih])); xe = hxz(zi) + (xo - hxz(zi))*k; q = np.linspace(0, 1, 7); zz = zi + (top - zi)*(1 - q)**2.2; xx = np.array([hxz(z) for z in zz]) - .01; xq = xx[0] + (xe - xx[0])*q; xq = np.maximum(xq, xx); Pn.append(B(s, sx*xq, zz)); U.append(g.uv('WT', np.clip(xq, .45, 1.2), np.full(7, min(s, te - .06))))
        Pn = np.array(Pn); b.grid(Pn, None, 'paint', ref=lambda c: c - [0, 0, 1]); low = Pn - [0, 0, .012]; b.grid(low, None, 'under', ref=lambda c: c + [0, 0, 1])
    put(b, 'Wing' + R, smooth=40); HERO and HERO.wing(objs[-1], sx)
    if SW: # then the outer wing: one piece that turns about an upright pin
        g.LE, g.TE, g.WB, g.WT = tabs(SW['panel']); b = MB(); xs = np.unique(np.r_[np.linspace(SW['from'], g.half, 18), [q for q in (g.half - .55, g.half - .35, g.half - .2, g.half - .1, g.half - .05, g.half - .02)], [a for a, _, _ in D['wz'] if SW['from'] < a < g.half]]); up = np.array([W(x, T18, 1, sx) for x in xs]); lo = np.array([W(x, T18, -1, sx) for x in xs])
        b.grid(up, [wu('WT', x, T18) for x in xs], 'skin', ref=midw); b.grid(lo, [wu('WB', x, T18) for x in xs], 'skin', ref=midw); [b.poly(np.vstack([up[i], lo[i][::-1][1:-1]]), 'paint', d=[d, 0, 0]) for i, d in ((0, -sx), (-1, sx))]; put(b, 'Swing' + R, smooth=40, pivot=B(SW['pin'][0], sx*SW['pin'][1], SW['pin'][2]), axis=[0., -1.*sx, 0.], angle=math.radians(SW['sweep'])); g.LE, g.TE, g.WB, g.WT = MAIN
    def surface(name, k, x0, x1, half=0, pz=0): # a hinged piece: half = 0 whole, +1 upper skin, -1 lower skin
        xs = np.linspace(x0 + .008, x1 - .008, 9 if x1 - x0 > 2 else 6); b = MB(); up, lo, uu, ul = [], [], [], []; fs = np.r_[0, .02, .06, .14, .3, .5, .72, .9, 1]
        for x in xs:
            h = frac(k, x) + .003; f = h + (1 - h)*fs; u, l = W(x, f, 1, sx), W(x, f, -1, sx); m = (u + l)/2; r = np.array([.55, .86, .97, 1, 1, 1, 1, 1, 1])[:, None] if not half else np.ones((9, 1)); u, l = m + (u - m)*r, m + (l - m)*r
            if half > 0: l = u - (u - l)*np.minimum(.35, .012/np.maximum(1e-4, np.linalg.norm(u - l, axis=1)))[:, None]
            if half < 0: u = l + (u - l)*np.minimum(.35, .012/np.maximum(1e-4, np.linalg.norm(u - l, axis=1)))[:, None]
            up.append(u); lo.append(l); uu.append(wu('WT', x, f)); ul.append(wu('WB', x, f))
        up, lo = np.array(up), np.array(lo); mm = (up + lo)/2; b.grid(up, uu if half >= 0 else None, 'skin' if half >= 0 else 'red' if brakes else 'well', ref=lambda c: c - [0, 0, 1]); b.grid(lo, ul if half <= 0 else None, 'skin' if half <= 0 else 'red', ref=lambda c: c + [0, 0, 1]); b.grid(np.stack([up[:, 0], lo[:, 0]], 1), None, 'paint', ref=mm[:, 3].mean(0)); [b.poly(np.vstack([up[i], lo[i][::-1]]), 'paint', d=[d, 0, 0]) for i, d in ((0, -sx), (-1, sx))]; pv = up[:, 0]*.5 + lo[:, 0]*.5; pv = up[:, 0] if half > 0 else lo[:, 0] if half < 0 else pv; ax = pv[-1] - pv[0]; ax = ax*np.sign(ax[0]); put(b, name + R, pivot=pv[0], axis=vec(np.array(glv(ax/np.linalg.norm(ax)))))
    if SW: g.LE, g.TE, g.WB, g.WT = MAIN
    SW or surface('Aileron', 'ail', a0, a1); D.get('flap') and not SW and surface('Flap', 'flap', f0, D.get('flap2', f1), -1); D.get('flap2') and not SW and surface('Flap2', 'flap', D['flap2'], f1, -1)   # flap2: the flap is in two pieces, cut here (a wing with a bend in it)
    if brakes: surface('Brake', 'flap', max(f0, 1.72), f1, 1)
    if D.get('slat'): x0, x1, s = D['slat']; b = MB(); n = 9; zl = lambda x: float(g.WB(x)) - .17; P4 = [[B(s + ds, sx*x, zl(x) + dz) for ds, dz in ((-.09, .012), (0, .02), (.09, .0), (0, -.006), (-.09, .012))] for x in np.linspace(x0, x1, n)]; b.grid(P4, None, 'paint', ref=lambda c: np.stack([c[:, 0], c[:, 1]*0 + S0 - s, np.interp(np.abs(c[:, 0]), [x0, x1], [zl(x0), zl(x1)])], -1)); pv = B(s, sx*x0, zl(x0)); ax = np.array([1, 0, sx*(zl(x1) - zl(x0))/(x1 - x0)]); put(b, 'Brake' + R, pivot=pv, axis=vec(np.array(glv(ax/np.linalg.norm(ax))))); b = MB(); [b.tube([B(s, sx*x, zl(x)), B(s + .06, sx*x, zl(x) + .24)], .016, 'paint', 6) for x in np.linspace(x0 + .15, x1 - .15, 4)]; put(b, 'SlatPost' + R)
    # tail surfaces
    e0, e1, eh = D['elev']; zc = lambda c: np.stack([c[:, 0], c[:, 1], np.interp(np.abs(c[:, 0]), [0, g.sh], D['sz'])], -1)
    if D.get('slab'): # the whole tailplane turns (the jets): one piece from e0 out, hung at the station eh
        X = np.r_[np.linspace(e0, g.sh - .3, 8), g.sh - np.array([.15, .06, .001])]; b = MB(); up, uu, lo, ul = [], [], [], []
        for x in X: s_, zu = g.stab(x, T18, 1); _, zl_ = g.stab(x, T18, -1); up.append(B(s_, sx*x, zu)); lo.append(B(s_, sx*x, zl_)); uu.append(g.uv('ST', np.full(15, x), s_)); ul.append(g.uv('SB', np.full(15, x), s_))
        b.grid(up, uu, 'skin', ref=zc); b.grid(lo, ul, 'skin', ref=zc); up, lo = np.array(up), np.array(lo); [b.poly(np.vstack([up[i], lo[i][::-1][1:-1]]), 'paint', d=[d, 0, 0]) for i, d in ((0, -sx), (-1, sx))]; put(b, 'Elevator' + R, smooth=40, pivot=B(eh, sx*e0, float(np.interp(e0, [0, g.sh], D['sz']))), axis=[1., 0., 0.]); continue
    e0, e1, eh = D['elev']; X = np.r_[np.linspace(.0, g.sh - .3, 9), g.sh - np.array([.2, .12, .06, .02, .001])]; b = MB(); up, uu, lo, ul = [], [], [], []
    for x in X: h = (eh - .003 - float(g.SL(x)))/float(g.ST(x) - g.SL(x)) if e0 < x < e1 else 1.; f = T18*min(h, 1.); s_, zu = g.stab(x, f, 1); _, zl_ = g.stab(x, f, -1); up.append(B(s_, sx*x, zu)); lo.append(B(s_, sx*x, zl_)); uu.append(g.uv('ST', np.full(15, x), s_)); ul.append(g.uv('SB', np.full(15, x), s_))
    zc = lambda c: np.stack([c[:, 0], c[:, 1], np.interp(np.abs(c[:, 0]), [0, g.sh], D['sz'])], -1); b.grid(up, uu, 'skin', ref=zc); b.grid(lo, ul, 'skin', ref=zc); up, lo = np.array(up), np.array(lo); b.grid(np.stack([up[:, -1], lo[:, -1]], 1), None, 'dark', ref=lambda c: c + [0, 1, 0]); put(b, 'Stab' + R, smooth=40)
    b = MB(); up, lo, uu, ul = [], [], [], []; xs = np.linspace(e0 + .01, e1 - .01, 9)
    for x in xs: h = (eh + .003 - float(g.SL(x)))/float(g.ST(x) - g.SL(x)); f = h + (1 - h)*np.r_[0, .04, .15, .35, .6, .85, 1]; r = np.array([.6, .95, 1, 1, 1, 1, 1]); s_, zu = g.stab(x, f, 1); _, zl_ = g.stab(x, f, -1); m = (zu + zl_)/2; up.append(B(s_, sx*x, m + (zu - m)*r)); lo.append(B(s_, sx*x, m + (zl_ - m)*r)); uu.append(g.uv('ST', np.full(7, x), s_)); ul.append(g.uv('SB', np.full(7, x), s_))
    up, lo = np.array(up), np.array(lo); b.grid(up, uu, 'skin', ref=zc); b.grid(lo, ul, 'skin', ref=zc); b.grid(np.stack([up[:, 0], lo[:, 0]], 1), None, 'paint', ref=up[:, 3].mean(0)); [b.poly(np.vstack([up[i], lo[i][::-1]]), 'paint', d=[d, 0, 0]) for i, d in ((0, -sx), (-1, sx))]; put(b, 'Elevator' + R, pivot=(up[0, 0] + lo[0, 0])/2, axis=[1., 0., 0.])
z0, z1, rh = D['rud']; Zf = np.unique(np.r_[np.linspace(g.f0, g.f1 - .25, 12), g.f1 - np.array([.18, .1, .05, .02, .001]), [z0, z1], [a for a, _, _ in D['fin']]])
def tailfin(x0, tag): # x0: how far out it stands (0 = on the centre line). A fin out on the tailplane is closed above and below as well
    b = MB(); rd = MB(); Fs = {1: ([], [], [], []), -1: ([], [], [], [])}
    for z in Zf:
        h = (rh - .003 - float(g.FL(z)))/float(g.FT(z) - g.FL(z)) if z0 <= z <= z1 else (rh - float(g.FL(z)))/float(g.FT(z) - g.FL(z)) if z < z0 else 1.; f = T18*min(1., max(.02, h))
        for q in SIDES: s_, x = g.fin(z, f, q); Fs[q][0].append(B(s_, x + x0, z)); Fs[q][1].append(g.uv('VR' if q > 0 else 'VL', s_, np.full(15, -z)))
        if z0 <= z <= z1:
            h = (rh + .003 - float(g.FL(z)))/float(g.FT(z) - g.FL(z)); f = h + (1 - h)*np.r_[0, .04, .15, .35, .6, .85, 1]
            for q in SIDES: s_, x = g.fin(z, f, q); Fs[q][2].append(B(s_, x*np.array([.6, .95, 1, 1, 1, 1, 1]) + x0, z)); Fs[q][3].append(g.uv('VR' if q > 0 else 'VL', s_, np.full(7, -z)))
    for q in SIDES: o = lambda c, q=q: c - [q, 0, 0]; b.grid(Fs[q][0], Fs[q][1], 'skin', ref=o); rd.grid(Fs[q][2], Fs[q][3], 'skin', ref=o)
    r1, r2 = np.array(Fs[1][2]), np.array(Fs[-1][2]); rd.grid(np.stack([r1[:, 0], r2[:, 0]], 1), None, 'paint', ref=r1[:, 3].mean(0)); [rd.poly(np.vstack([r1[i], r2[i][::-1]]), 'paint', d=[0, 0, d]) for i, d in ((0, -1), (-1, 1))]; u1, u2 = np.array(Fs[1][0]), np.array(Fs[-1][0]); b.grid(np.stack([u1[:, -1], u2[:, -1]], 1), None, 'dark', ref=lambda c: c + [0, 1, 0])
    if x0: [b.poly(np.vstack([u1[i], u2[i][::-1]]), 'paint', d=[0, 0, d]) for i, d in ((0, -1), (-1, 1))]
    put(b, 'Fin' + tag, smooth=40); put(rd, 'Rudder' + tag, pivot=B(rh, x0, z0), axis=[0., 1., 0.])
[tailfin(q*TWIN, 'R' if q > 0 else 'L') for q in SIDES] if TWIN else tailfin(0, '')
# ---- nacelles: a round cowl with its engine, running out to a point behind the wing. Skin on the island NA: distance aft of the lip, and the way round from the bottom to the top
for sx in SIDES:
    for j, e in enumerate(NAC):
        b = MB(); eb = MB(); x0 = sx*e['x']; r = e['r']; L0, Lc, L1 = e['lip'], e['lip'] + e['cowl'], e['end']; al = np.linspace(-np.pi, np.pi, 25); us = np.r_[L0 + e['cowl']*np.array([0, .06, .2, .45, .75, 1]), Lc + .012, Lc + (L1 - Lc)*np.linspace(.08, 1, 13)**1.15]
        def ring(u, k=1.): # k: a ring inside the skin
            v = max(0., (u - Lc)/(L1 - Lc)); rr = r*(.86 + .14*min(1., (u - L0)/(e['cowl']*.3))**.5) if u <= Lc + 1e-9 else r*.95*max(.03, (1 - v**1.9)**.8); zc = e['z'] + (e.get('zend', e['z']) - e['z'])*v**1.6 - e.get('deep', 0)*math.sin(math.pi*min(1., v*1.5))**2*r; rz = rr*(1 + e.get('deep', 0)*math.sin(math.pi*min(1., v*1.5))**2)
            if e.get('inline'): w_ = min(1., max(0., (u - L0)/(e['cowl']*.75))); ch = e.get('chin', 0)*math.sin(math.pi*min(1., max(0., (u - L0)/(e['cowl']*1.5))))**1.5; rr = r*(.52 + .43*w_**.6) if u <= Lc + 1e-9 else rr; zc -= ch*r*.5; rz = rr*(1 + ch*.5) if u <= Lc + 1e-9 else rz + ch*r*.5   # an engine in line: the cowl narrows to the spinner, the radiator hangs under it
            return B(u, x0 + sx*k*rr*np.cos(al), zc + k*rz*np.sin(al)), g.uv('NA', np.full(25, u - L0), np.arcsin(np.sin(al))*g.NR/1.12)
        R_ = [ring(u) for u in us]; ctr = lambda c: np.stack([c[:, 0]*0 + x0, c[:, 1], c[:, 0]*0 + e['z']], -1); b.grid([q[0] for q in R_], [q[1] for q in R_], 'skin', ref=ctr)
        ri = r*.70; cir = lambda u, rr: B(u, x0 + sx*rr*np.cos(al), e['z'] + rr*np.sin(al))
        if e.get('inline'): b.poly(ring(L0)[0][:-1], 'paint', d=[0, -1, 0]); q_ = ring(L0 + e['cowl']*.25)[0]; zb = float(q_[:, 2].min()); b.poly(np.array([[x0 + sx*r*.3*math.cos(t_), q_[0, 1] - .01, zb + r*.2 + r*.16*math.sin(t_)] for t_ in np.linspace(0, 2*math.pi, 13)[:-1]]), 'dark', d=[0, -1, 0])   # closed behind the spinner; the mouth of the radiator
        else: b.grid([ring(L0)[0], cir(L0 - .03, r*.80), cir(L0 - .012, ri + .01), cir(L0 + .03, ri)], None, 'paint', ref=lambda c: ctr(c) - [0, 1, 0]); b.grid([cir(L0 + .03, ri), cir(L0 + .55, ri + .05)], None, 'dark', ref=lambda c: 2*c - ctr(c)); b.poly(cir(L0 + .55, ri + .05)[:-1], 'dark', d=[0, 1, 0])
        ex = e.get('exh', -.75); b.tube([B(Lc - .15, x0 + sx*r*.80*math.cos(ex), e['z'] + r*.80*math.sin(ex)), B(Lc + .25, x0 + sx*r*.99*math.cos(ex), e['z'] + r*.99*math.sin(ex)), B(Lc + .6, x0 + sx*r*1.02*math.cos(ex), e['z'] + r*1.02*math.sin(ex) - .02)], [.06, .058, .052], 'exhaust', 10)
        put(b, f"Nacelle{'R' if sx > 0 else 'L'}{j + 1}", smooth=42); o = B(L0 + .2, x0, e['z']); (fine.radial(eb, L0 + .26, x0, e['z'], ri, 9, True) if FINE and not e.get('inline') else eb.lathe([(0, 0), (.02, .12), (.10, .20), (.26, .22), (.30, .12)], (0, -1, 0), B(L0 + .05, x0, e['z']), 'engine', 16))
        for k in range(0 if e.get('inline') or FINE else 7): q = 2*math.pi*k/7 + .2; d = np.array([math.cos(q), 0, math.sin(q)]); eb.tube([o + d*.18, o + d*(ri*.98)], [.09, .08], 'engine', 6)
        put(eb, f"Engine{'R' if sx > 0 else 'L'}{j + 1}", smooth=50)
HUBS = [B(e['lip'] - .14, q*e['x'], e['z']) for q in (-1, 1) for e in (NAC[::-1] if q < 0 else NAC)]      # where the propellers turn, from the left wing tip to the right
# ---- propeller
if HERO: HUB = B(.42, 0, 0); HERO.prop(HUB, lip)
elif D.get('dia'):
    sp, hs, hr = D['hub']; HUB = HUBS[0] if NAC else B(.42 if hs < .6 else .45, 0, cy if ID in ('f4f3',) else 0); b = MB(); hz = HUB[2]
    if D.get('spinner'): b.lathe([(-.42*u, hr*math.sqrt(max(0, 1 - u*u))) for u in np.linspace(1, 0, 12)] + [(.10, hr), (.10, .05)], (0, -1, 0), HUB, 'prop', 28)
    else: b.lathe([(-.42, 0), (-.415, .035), (-.39, .055), (-.24, .058), (-.235, .085), (-.12, .088), (-.11, hr), (.10, hr*.95), (.105, .05), (lip - .2, .05)], (0, -1, 0), HUB, 'steel', 20)
    put(b, 'Spinner', pivot=HUB); b = MB(); Rp = D['dia']/2; rr = np.r_[np.linspace(.10, .3, 4), np.linspace(.4, .97, 11), .99, 1.0]*Rp; ch = np.interp(rr/Rp, [0, .1, .22, .5, .75, .92, .98, 1], [.05, .055, .085, .125, .115, .08, .045, .012])*Rp/1.5; tk = np.interp(rr/Rp, [0, .12, .3, .6, 1], [.05, .045, .022, .012, .004]); pt = np.radians(np.interp(rr/Rp, [0, .2, .5, .75, 1], [62, 55, 34, 24, 17]))
    NB = D.get('blades', 3)
    for k in range(NB):
        q = 2*math.pi*k/NB + math.pi/2; u = np.array([math.cos(q), 0, math.sin(q)]); v = np.array([-math.sin(q), 0, math.cos(q)]); n = np.array([0, 1., 0]); a = np.linspace(0, 2*np.pi, 13); G_ = np.array([HUB + u*r + (np.cos(a)*c)[:, None]*(v*math.cos(p) - n*math.sin(p)) + (np.sin(a)*t)[:, None]*(n*math.cos(p) + v*math.sin(p)) for r, c, t, p in zip(rr, ch, tk, pt)]); b.grid(G_[:-3], None, 'prop', ref=lambda c: HUB + ((c - HUB) @ u)[:, None]*u); b.grid(G_[-4:], None, 'tip', ref=lambda c: HUB + ((c - HUB) @ u)[:, None]*u)
    put(b, 'Blades', pivot=HUB, smooth=50)
else: HUB = B(g.L, 0, float(np.mean([n[1] for n in D.get('nozzles', [(0, 0)])])))   # no propeller: the game is told where the rocket tubes end instead
# ---- undercarriage
G = D.get('gear'); info = dict(id=ID)
def wheel(b, s, x, z, r, w, sx): b.lathe([(-w/2, r*.55), (-w/2*.95, r*.80), (-w*.32, r*.97), (0, r), (w*.32, r*.97), (w/2*.95, r*.80), (w/2, r*.55)], (1, 0, 0), B(s, sx*x, z), 'tire', 28); [b.lathe([(q*w*.44, r*.60), (q*w*.40, r*.4), (q*w*.46, .06), (q*w*.46, 0)], (1, 0, 0), B(s, sx*x, z), 'steel', 20, ref=B(s, sx*x, z)) for q in SIDES]
if FINE: wheel = fine.wheel
for sx in SIDES if G else ():
    R = 'R' if sx > 0 else 'L'; s, x, z = G['wheel']; r, w = G['r'], G['w']; b = MB(); wheel(b, s, x, z, r, w, sx)
    if G['kind'] == 'fixed': # spatted, as on the Val
        z0_ = float(g.WB(x)); pr = [(z0_ + .05, 1.93, 2.35, .10), (-.95, 1.95, 2.34, .10), (-1.05, 1.93, 2.36, .11), (-1.15, 1.75, 2.62, .14), (-1.35, 1.60, 2.95, .165), (-1.55, 1.545, 3.17, .165), (-1.72, 1.57, 3.12, .15), (-1.84, 1.63, 2.85, .12)]; t = np.linspace(0, 2*np.pi, 25); f = (1 - np.cos(t))/2; b.grid([[B(a + f_*(e - a), sx*x + np.sign(math.sin(q))*sx*h*float(spec.naca(f_**.8))/.5, zz) for q, f_ in zip(t, f)] for zz, a, e, h in pr], None, 'under', ref=lambda c: np.stack([c[:, 0]*0 + sx*x, np.clip(c[:, 1], S0 - 2.7, S0 - 1.8), c[:, 2]], -1)); a, e, h = pr[-1][1:]; b.poly([B(a + f_*(e - a), sx*x + np.sign(math.sin(q))*sx*h*float(spec.naca(f_**.8))/.5, pr[-1][0]) for q, f_ in zip(t, f)][:-1], 'dark', d=[0, 0, -1]); put(b, 'Gear' + R, smooth=50); continue
    if G['kind'] == 'lift': # wheel drawn up beside the fuselage
        b.tube([B(s, sx*(x - .10), z), B(s + .02, sx*(x - .26), z + .10), B(s + .12, sx*.42, z + .80), B(s + .20, sx*.30, -.45)], [.05, .05, .045, .04], 'steel', 10); b.tube([B(s, sx*(x - .16), z + .02), B(s - .10, sx*.38, -.60)], .028, 'steel', 8); u = G['up']; d = B(u[0], sx*u[1], u[2]) - B(s, sx*x, z); put(b, 'Gear' + R, smooth=50, pivot=B(s, sx*x, z), shift=vec(glv(d))); continue
    p = np.array(B(*[G['piv'][i] for i in (0, 1, 2)])); p = p*[sx, 1, 1]; c = B(s, sx*x, z); side_ = -sx*np.sign(G['piv'][1] - x) if abs(G['piv'][1] - x) > .05 else sx; off = np.array([sx*(w/2 + .06)*(1 if G['piv'][1] > x else -1), 0, 0]); 
    if HERO: HERO.leg(b, p, c, off, r, w, sx)
    else:
        b.tube([p, p*.35 + (c + off)*.65, c + off + [0, 0, .10], c + off*.9], [.062, .055, .045, .045], 'steel', 12); b.tube([p + [0, -.32, .02], p*.4 + (c + off)*.6], .028, 'steel', 8); b.tube([c + off, c], .03, 'steel', 8); FINE and fine.leg(b, p, c, off, r)
        q = c + off*1.5; n = np.array([sx*np.sign(off[0]*sx), 0, 0]); hh = [(p[2] - .02, .15), (p[2]*.6 + z*.4, .17), (z + r*.55, .20), (z + r*.1, .17)]; P_ = [[q[0] + (p[0] - q[0])*max(0, (h - z)/(p[2] - z)), c[1] + e*wd, h] for e, l in ((1, hh), (-1, hh[::-1])) for h, wd in l]; nz = np.cross(np.subtract(P_[1], P_[0]), np.subtract(P_[-1], P_[0])); P_ = P_ if nz[0]*off[0] > 0 else P_[::-1]; b.plate(P_, .018, 'under', 'well')
    U = B(G['up'][0], sx*G['up'][1], G['up'][2]); d0, d1 = (c - p)/np.linalg.norm(c - p), (U - p)/np.linalg.norm(U - p); ax = np.cross(d0, d1); an = math.acos(float(np.clip(d0 @ d1, -1, 1)))
    if G.get('flat'): # the wheel turns a quarter turn on the way back and lies flat in the wing (Hellcat): one rotation that takes the leg aft and the axle upright
        a0 = np.array([sx, 0., 0.]); a1 = np.array([0., 0., 1.]) - d1[2]*d1; a1 /= np.linalg.norm(a1); Rm = np.stack([d1, a1, np.cross(d1, a1)], 1) @ np.stack([d0, a0, np.cross(d0, a0)], 1).T; an = math.acos(float(np.clip((np.trace(Rm) - 1)/2, -1, 1))); ax = np.array([Rm[2, 1] - Rm[1, 2], Rm[0, 2] - Rm[2, 0], Rm[1, 0] - Rm[0, 1]])
    put(b, 'Gear' + R, smooth=50, pivot=p, axis=vec(glv(ax/np.linalg.norm(ax))), angle=an)
if G: s, z, r, ps, pz = D['tail']; b = MB(); wheel(b, s, 0, z, r, r*.75, 1); HERO.tail(b, s, z, r, ps, pz) if HERO else [b.tube([B(ps, q*.03, pz + .06), B((ps + s)/2, q*.055, (pz + z)/2 + .04), B(s, q*.055, z)], .02, 'steel', 8) for q in SIDES]; put(b, 'TailWheel', pivot=B(ps, 0, pz), smooth=50, axis=[1., 0., 0.], **({'angle': D['tailang']} if D.get('tailang') else {}))   # tailang: the wheel is under the nose and folds this far forward (negative)
# ---- racks and openings
b = MB(); 
if ID == 'sbd3': b.tube([B(2.0, -.16, -.86), B(2.75, -.16, -.90)], .022, 'steel', 6); b.tube([B(2.0, .16, -.86), B(2.75, .16, -.90)], .022, 'steel', 6)
if ID == 'd3a1': b.tube([B(2.2, -.14, -.70), B(2.95, -.14, -.76)], .022, 'steel', 6); b.tube([B(2.2, .14, -.70), B(2.95, .14, -.76)], .022, 'steel', 6); s0_ = B(1.15, 0, -.62); b.grid([B(s_, np.array([-w_, -w_*.8, 0, w_*.8, w_]), np.array([-.60, z_*.5 - .33, z_, z_*.5 - .33, -.60])) for s_, w_, z_ in ((1.10, .22, -.66), (1.24, .24, -.80), (1.66, .22, -.77), (1.92, .12, -.70))], None, 'paint', ref=lambda c: c + [0, 0, .5]); b.poly(B(1.12, np.array([-.20, -.16, 0, .16, .20]), np.array([-.60, -.67, -.70, -.67, -.60])), 'dark', d=[0, 1, 0])
if ID == 'f4f3': [b.lathe([(0, .012), (.10, .012)], (0, -1, 0), B(s, sx*x, z), 'black', 8) for sx in SIDES for s, x, z in ((1.99, 1.98, .045), (2.0, 2.18, .055), (2.03, 3.06, .10))]; b.ball(B(2.55, 0, -.80), [.30, .52, .14], 'under', 16, 8)
if ID == 'tbf1': b.tube([B(4.6, 0, -1.02), B(4.6, 0, -1.42)], .018, 'paint', 6)
if ID == 'ohka': # three rocket tubes in the tail, the fuze with its vane on the nose, ring and bead sight, the lug it hangs by
    for x, z in D['nozzles']: o = B(g.L - .03, x, z); b.lathe([(0, .092), (.095, .080), (.095, .066)], (0, -1, 0), o, 'exhaust', 20); b.lathe([(.095, .066), (.05, .052), (.05, 0)], (0, -1, 0), o, 'dark', 20, ref=o + [0, -1, 0])
    b.lathe([(-.045, 0), (-.045, .016), (-.02, .024), (.012, .038)], (0, -1, 0), B(lip, 0, 0), 'steel', 14); b.plate(B(lip - .032, [-.06, .06, .06, -.06], [-.009, -.009, .009, .009]), .004, 'steel'); b.plate(B(lip - .032, [-.009, .009, .009, -.009], [-.06, -.06, .06, .06]), .004, 'steel')
    zt = float(g.T(2.42)); b.tube([B(2.42, 0, zt - .02), B(2.42, 0, zt + .075)], .006, 'black', 6); b.lathe([(.0045*math.sin(q), .036 + .0045*math.cos(q)) for q in np.linspace(0, 2*np.pi, 7)], (0, -1, 0), B(2.42, 0, zt + .111), 'black', 20); zt = float(g.T(1.95)); b.tube([B(1.95, 0, zt - .02), B(1.95, 0, zt + .105)], .005, 'black', 6); b.ball(B(1.95, 0, zt + .111), .009, 'black', 8, 5)
    zt = float(g.T(2.2)); b.plate(B([2.14, 2.26, 2.26, 2.14], 0, [zt - .02, zt - .02, zt + .05, zt + .05]) + [-.012, 0, 0], .024, 'steel')
b.n and put(b, 'Racks', smooth=40)
# ---- what the jets add, all of it from the spec: the end of the jet pipe, pylons, plain solid pieces, air brakes
b = MB(); slab_ = lambda pts, x, t, m: (lambda P: b.plate(P if sum(np.cross(P[i] - P[0], P[i+1] - P[0]) for i in range(1, len(P) - 1))[0] > 0 else P[::-1], t, m))(np.array([B(s, x - t/2, z) for s, z in pts]))
for x, z, *e in D.get('nozzles', ()) if JET else (): r = D['pipe']; o = B((e[0] if e else g.L) - .02, x, z); b.lathe([(0, r*1.01), (.40, r*.88), (.40, r*.82)], (0, -1, 0), o, 'exhaust', 28); b.lathe([(.40, r*.82), (.06, r*.66), (.06, 0)], (0, -1, 0), o, 'dark', 28, ref=o + [0, 3, 0])
for x, s0, s1, h in D.get('pylons', ()): [slab_([(s0, float(g.WB(x)) + .03), (s1, float(g.WB(x)) + .03), (s1 - .08, float(g.WB(x)) - h), (s0 + .30, float(g.WB(x)) - h)], q*x, .05, 'under') for q in SIDES]
for k, m, *a in D.get('shapes', ()):
    for q in SIDES if a[-1] else (1,): slab_(a[2], q*a[1], a[0], m) if k == 'fin' else b.tube([B(s, q*x, z) for s, x, z in a[1]], a[0], m, 10)
b.n and put(b, 'Extras', smooth=40)
for sx in SIDES if D.get('nac') else (): # an engine pod under each side: rings from the air intake (square, its lower lip standing back) to the jet pipe (round)
    N = D['nac']; a = np.linspace(0, 2*np.pi, 33); ring = lambda s, xc, zc, w, h, e, k=0: B(s + k*D.get('rake', 0)*(1 - np.sin(a))/2, sx*(xc + w*np.sign(np.cos(a))*np.abs(np.cos(a))**e), zc + h*np.sign(np.sin(a))*np.abs(np.sin(a))**e)
    b = MB(); R_ = [ring(*n, k=1 if i == 0 else 0) for i, n in enumerate(N)]; b.grid(R_, None if 'NB' not in g.ISL else [g.uv('NB', np.full(33, n[0] - N[0][0]), np.arcsin(np.sin(a))*(g.ISL['NB'][5] - .03)/(np.pi/2)) for n in N], 'paint' if 'NB' not in g.ISL else 'skin', ref=lambda c: np.stack([c[:, 0]*0 + sx*N[0][1], c[:, 1], c[:, 0]*0 + N[0][2]], -1)); FINE or b.poly(R_[0][:-1], 'dark', d=[0, 1, 0]); b.poly(R_[-1][:-1], 'dark', d=[0, -1, 0]); put(b, 'Nacelle' + ('R' if sx > 0 else 'L'), smooth=40)
for tag, pv, ax, an, t, pts in D.get('brake', ()): b = MB(); P = np.array([B(*p) for p in pts]); out = sum(np.cross(P[i] - P[0], P[i+1] - P[0]) for i in range(1, len(P) - 1)) @ (P.mean(0) - [0, P.mean(0)[1], float(g.Mf(pts[0][0]))]) > 0; b.plate(P if out else P[::-1], t, 'paint', 'red'); put(b, 'Brake' + tag, pivot=B(*pv), axis=ax, angle=an)   # painted outside, red inside
if FINE: fine.details(globals())
print(ID, 'built', round(time.time() - T0, 1), {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs if len(o.data.polygons) > 900}, 'total', sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons))
# ---- bake and export
OUT = f'{H}/out/{ID}'; os.makedirs(OUT, exist_ok=True)
if '--fast' not in A:
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = False
    try: pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
    except Exception as e: print('cpu', e)
    w = bpy.data.worlds.new('ao'); sc.world = w; w.light_settings.distance = .9; im = bpy.data.images.new('ao', 2048, 2048, is_data=True); im.generated_color = (1, 1, 1, 1); junk = bpy.data.images.new('junk', 4, 4)
    for m in MATS.values(): n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im if m.name == 'z_skin' else junk; m.node_tree.nodes.active = n
    for o in objs: o.hide_render = o.name[:4] in ('Gear', 'Blad', 'Spin', 'Glas', 'Cano', 'Pilo', 'Crew', 'Turr', 'Tail', 'Brak') and not (o.name[:4] == 'Gear' and G['kind'] == 'fixed')
    todo = [o for o in objs if not o.hide_render and 'z_skin' in [m.name for m in o.data.materials]] + [o for o in objs if o.name[:5] == 'Brake' and 'z_skin' in [m.name for m in o.data.materials]]
    for i, o in enumerate(todo): bpy.ops.object.select_all(action='DESELECT'); o.hide_render = False; o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', margin=5, use_clear=i == 0)
    im.filepath_raw = f'{OUT}/ao.png'; im.file_format = 'PNG'; im.save(); [m.node_tree.nodes.remove(n) for m in MATS.values() for n in list(m.node_tree.nodes) if n.type == 'TEX_IMAGE']
for o in objs: o.hide_render = False
dst = DST; os.makedirs(dst, exist_ok=True); bpy.ops.export_scene.gltf(filepath=f'{dst}/{ID}.glb', export_format='GLB', export_extras=True, export_yup=True, export_texcoords=True, export_normals=True, export_cameras=False, export_lights=False)
import hitbox; info['hit'] = hitbox.boxes(g)
s, x, z = G['wheel'] if G else (0, 0, 0); tw = D['tail'] if G else None; info.update(wheels=[[x, round(z - G['r'], 3), round(s - S0, 3)], [0, round(tw[1] - tw[2], 3), round(tw[0] - S0, 3)]] if G else [[round(float(v), 3) for v in (x_, g.Bf(s_), s_ - S0)] for x_, s_ in D['belly']], eye=[0, round(D['crew'][0][1] + .02, 3), round(D['crew'][0][0] - S0 - .02, 3)], hub=[0, round(float(HUB[2]), 3), round(float(-HUB[1]), 3)]); NAC and info.update(hub=[round(float(HUB[0]), 3), *info['hub'][1:]], hubs=[[round(float(v), 3) for v in (h[0], h[2], -h[1])] for h in HUBS], eye=[-SEAT, *info['eye'][1:]]); D.get('pylons') and info.update(rails=[[q*x, z_, round(s_ - S0, 3)] for x, z_, s_ in D['railpts'] for q in SIDES] if D.get('railpts') else [[q*x, round(float(g.WB(x)) - h - .07, 3), round((s0 + s1)/2 - S0, 3)] for x, s0, s1, h in D['pylons'] for q in SIDES]); SW and info.update(swing=dict(pin=[SW['pin'][1], SW['pin'][2], round(SW['pin'][0] - S0, 3)], sweep=SW['sweep'])); D.get('nozzles') and info.update(nozzles=[[x_, z_, round((e[0] if e else g.L) + .065 - S0, 3)] for x_, z_, *e in D['nozzles']]); json.dump(info, open(f'{OUT}/info.json', 'w')); print(ID, 'exported', round(time.time() - T0, 1), info)
