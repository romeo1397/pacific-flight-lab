"""Builds the A6M2 Model 21 in Blender from geom.py. Run inside Blender: exec(open(path).read(), {'__file__': path})"""
import bpy, bmesh, sys, os, math, numpy as np
from mathutils import Vector, Matrix, Quaternion
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import importlib, geom as g; importlib.reload(g)
S0 = 2.5; NAME = 'A6M2'
for sc in [s for s in bpy.data.scenes if s.name == NAME]:
    for o in list(sc.objects): bpy.data.objects.remove(o, do_unlink=True)
scene = bpy.data.scenes.get(NAME) or bpy.data.scenes.new(NAME); bpy.context.window.scene = scene
for d in (bpy.data.meshes, bpy.data.materials):
    for m in list(d):
        if m.users == 0 or (d is bpy.data.materials and m.name.startswith('z_')): d.remove(m)
B = lambda s, x, z: np.stack(np.broadcast_arrays(np.asarray(x, float), -(np.asarray(s, float) - S0), np.asarray(z, float)), -1)

# ---------------- materials
def mat(name, col, rough=.5, metal=0., alpha=1., emit=0):
    m = bpy.data.materials.new('z_' + name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    c = [((v/12.92) if v <= .04045 else ((v+.055)/1.055)**2.4) for v in (int(col[i:i+2], 16)/255 for i in (0, 2, 4))]
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Alpha'].default_value = alpha
    if emit: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    if alpha < 1: m.surface_render_method = 'BLENDED'
    m.diffuse_color = (*c, alpha); m.use_backface_culling = alpha == 1; return m
def skin_mat():
    m = mat('skin', 'a9a996', .45); nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); L = nt.links
    def img(f, data):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(HERE, g.OUT, f), check_existing=True); n.image.reload(); n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return n
    L.new(img('base.png', False).outputs[0], b.inputs['Base Color']); nm = nt.nodes.new('ShaderNodeNormalMap'); L.new(img('normal.png', True).outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
    sp = nt.nodes.new('ShaderNodeSeparateColor'); L.new(img('orm.png', True).outputs[0], sp.inputs[0]); L.new(sp.outputs[1], b.inputs['Roughness']); L.new(sp.outputs[2], b.inputs['Metallic']); return m
MATS = dict(skin=skin_mat(), paint=mat('paint', '2b4232' if g.ID == 'a6m5' else 'a9a996', .45), under=mat('under', 'a9a996', .45), cowl=mat('cowl', '1b1e24', .4), dark=mat('dark', '0b0c0d', .9), green=mat('cockpit', '5c6650', .6), aotake=mat('aotake', '40655f', .55, 0), alu=mat('alu', 'b4b7b8', .32, .95), steel=mat('steel', '6f7276', .4, .9),
  engine=mat('engine', '3a3c3f', .5, .7), exhaust=mat('exhaust', '4a3a30', .7, .6), tire=mat('tire', '17181a', .88), bladeback=mat('bladeback', '3a2018', .6), red=mat('red', '9e2a20', .5), leather=mat('leather', '4a3222', .7), cloth=mat('cloth', '6b5a3c', .85), skinface=mat('face', 'b98a68', .6), white=mat('white', 'd9d6cc', .8),
  black=mat('black', '2c2e31', .6), glass=mat('glass', 'cfe0e2', .04, 0, .16), lampr=mat('lampr', 'd0261a', .2, 0, 1, .6), lampg=mat('lampg', '1c9a78', .2, 0, 1, .6))

# ---------------- mesh builder
class MB:
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.m = []; s.n = 0; s.mats = []
    def mi(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def grid(s, P, UV=None, m='skin', ref=None, flip=None):
        """P: (n, k, 3) points. The whole grid is flipped so its normals point away from ref (a point, or a function of the face centres)."""
        P = np.asarray(P, float); n, k = P.shape[:2]; i = np.arange(n * k).reshape(n, k); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); p = P.reshape(-1, 3)
        if flip is None:
            c = p[q].mean(1); nn = np.cross(p[q[:, 2]] - p[q[:, 0]], p[q[:, 3]] - p[q[:, 1]]); r = ref(c) if callable(ref) else np.asarray(ref if ref is not None else p.mean(0)); flip = (nn * (c - r)).sum() < 0
        if flip: q = q[:, ::-1]
        U = np.zeros((n * k, 2)) if UV is None else np.asarray(UV, float).reshape(-1, 2); M = s.mi(m) if isinstance(m, str) else None; mm = m if M is None else None
        for j, a in enumerate(q): s.f.append((a + s.n).tolist()); s.uv += U[a].tolist(); s.m.append(M if mm is None else s.mi(mm(j // (k - 1), j % (k - 1))))
        s.v += p.tolist(); s.n += n * k
    def poly(s, P, m='skin', UV=None, d=None):
        P = np.asarray(P, float); idx = list(range(len(P)))
        if d is not None:
            nn = sum(np.cross(P[i] - P[0], P[i+1] - P[0]) for i in range(1, len(P) - 1))
            if np.dot(nn, d) < 0: idx = idx[::-1]
        U = np.zeros((len(P), 2)) if UV is None else np.asarray(UV); s.f.append([i + s.n for i in idx]); s.uv += U[idx].tolist(); s.m.append(s.mi(m)); s.v += P.tolist(); s.n += len(P)
    def tube(s, pts, r, m, seg=12, cap=True, ry=None):
        pts = np.asarray(pts, float); r = np.broadcast_to(r, len(pts)); t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.array([0, 0, 1.]) if abs(t[0][2]) < .9 else np.array([1., 0, 0]); a = np.linspace(0, 2*np.pi, seg + 1); R = []
        for p, d, q in zip(pts, t, r): u = np.cross(d, up); u /= np.linalg.norm(u); w = np.cross(u, d); R.append(p + q * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w * (ry or 1)))
        s.grid(np.array(R), None, m, ref=lambda c: pts[np.argmin(((c[:, None] - pts[None]) ** 2).sum(-1), 1)] if len(pts) > 2 else pts[0] + ((c - pts[0]) @ t[0])[:, None] * t[0])
        if cap: s.poly(R[0][:-1], m, d=-t[0]); s.poly(R[-1][:-1], m, d=t[-1])
    def lathe(s, prof, axis, origin, m, seg=32, a0=0, ref=None):
        """prof: (distance along the axis, radius)"""
        ax = np.asarray(axis, float); ax /= np.linalg.norm(ax); u = np.cross(ax, [0, 0, 1.] if abs(ax[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); w = np.cross(ax, u); a = np.linspace(0, 2*np.pi, seg + 1) + a0; o = np.asarray(origin, float)
        s.grid(np.array([o + d * ax + r * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w) for d, r in prof]), None, m, ref=ref if ref is not None else (lambda c: o + ((c - o) @ ax)[:, None] * ax))
    def plate(s, P, thick, m, m2=None, UV=None):          # flat outline with thickness
        P = np.asarray(P, float); n = sum(np.cross(P[i] - P[0], P[i+1] - P[0]) for i in range(1, len(P) - 1)); n = n / np.linalg.norm(n) * thick
        s.poly(P + n, m, UV, d=n); s.poly(P, m2 or m, UV, d=-n); Q = np.vstack([P, P[:1]]); s.grid(np.stack([Q, Q + n]), None, m2 or m, ref=P.mean(0) + n / 2)
    def ball(s, c, r, m, seg=16, k=10): t = np.linspace(-np.pi/2, np.pi/2, k); a = np.linspace(0, 2*np.pi, seg + 1); r = np.broadcast_to(np.asarray(r, float), 3); s.grid(np.array([np.stack([np.cos(q)*np.cos(a)*r[0], np.cos(q)*np.sin(a)*r[1], np.full_like(a, np.sin(q)*r[2])], -1) for q in t]) + np.asarray(c, float), None, m, ref=c)
    def strip(s, pts, nrm, w, t, m):                      # flat bar that hugs a surface
        p = np.asarray(pts, float); nrm = np.broadcast_to(np.asarray(nrm, float), p.shape); d = np.gradient(p, axis=0); u = np.cross(d, nrm); u /= np.linalg.norm(u, axis=1, keepdims=True); n = nrm / np.linalg.norm(nrm, axis=1, keepdims=True)
        s.grid(np.stack([p - u*w/2 - n*t, p - u*w/2 + n*t, p + u*w/2 + n*t, p + u*w/2 - n*t, p - u*w/2 - n*t], 1), None, m, ref=lambda c: p[np.argmin(((c[:, None] - p[None]) ** 2).sum(-1), 1)])
    def obj(s, name, pivot=(0, 0, 0), smooth=38, weld=1e-4, parent=None, **props):
        me = bpy.data.meshes.new(name); pv = np.asarray(pivot, float); me.from_pydata((np.asarray(s.v) - pv).tolist(), [], s.f); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(s.uv, np.float32).ravel()); me.polygons.foreach_set('material_index', s.m)
        for m in s.mats: me.materials.append(MATS[m])
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); o.location = pv; scene.collection.objects.link(o)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(smooth))
        for k, v in props.items(): o[k] = v
        if parent: o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted()
        return o
def cut(o, cutter):
    m = o.modifiers.new('cut', 'BOOLEAN'); m.object = cutter; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.material_mode = 'TRANSFER'; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); o.modifiers.clear(); old = o.data; o.data = me; bpy.data.meshes.remove(old)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(38))
axisref = lambda z=0.: (lambda c: np.stack([c[:, 0]*0, c[:, 1], c[:, 0]*0 + z], -1))
SIDES = (1, -1); vec = lambda v: [float(a) for a in v]
glv = lambda v: [float(v[0]), float(v[2]), float(-v[1])]          # Blender vector -> glTF vector

# ---------------- fuselage
hull = MB(); ST = np.unique(np.round(np.concatenate([[1.452,1.462,1.475,1.5,1.54,1.6], np.arange(1.7, 7.9, .1), np.arange(7.9, 8.85, .05), [8.82,8.86,8.9,8.94,8.98,9.02,9.05]]), 4)); TH = np.linspace(-np.pi/2, np.pi/2, 45)
for sx in SIDES:
    P = []; U = []
    for s in ST: x, z = g.fsec(s, TH); x[0] = x[-1] = 0; P.append(B(s, sx * x, z)); U.append(g.uv('FR' if sx > 0 else 'FL', np.full(len(TH), s), -g.arc(s, TH, g.fsec)))
    hull.grid(P, U, 'skin', ref=axisref())
for s, m, d in ((ST[0], 'dark', 1), (ST[-1], 'paint', -1)): x, z = g.fsec(s, TH); hull.poly(B(s, np.concatenate([x, -x[1:-1][::-1]]), np.concatenate([z, z[1:-1][::-1]])), m, d=[0, d, 0])
hull = hull.obj('Hull')
def box(name, ring0, ring1, m):                                     # closed cutter from two outlines
    b = MB(); a, c = np.asarray(ring0, float), np.asarray(ring1, float); b.poly(a, m, d=a.mean(0) - c.mean(0)); b.poly(c, m, d=c.mean(0) - a.mean(0)); b.grid(np.stack([np.vstack([a, a[:1]]), np.vstack([c, c[:1]])]), None, m, ref=(a.mean(0) + c.mean(0)) / 2); return b.obj(name)
sill = [(2.46, .27), (2.56, .296), (3.40, .300), (3.50, .29)]; ringat = lambda z, k: B([s for s, x in sill] + [s for s, x in sill[::-1]], [x * k for s, x in sill] + [-x * k for s, x in sill[::-1]], z)
tub = box('cut_tub', ringat(-.30, 1.12), ringat(1.0, .90), 'green'); cut(hull, tub)
PIV = np.array([1.75, S0 - 2.07, -.30]); WC = B(1.95, 1.75, -1.50); LEG = np.linalg.norm(WC - PIV); RET = PIV + LEG * np.array([-.9904, -.090, -.105])      # wheel centre down and retracted
# leg cover, inner door and well all come from one outline, laid out in the retracted position: k along the leg, y across it
DN = (WC - PIV) / LEG; UPV = (RET - PIV) / LEG; RAX = np.cross(DN, UPV); RAX /= np.linalg.norm(RAX); RAN = math.acos(float(DN @ UPV)); M3 = lambda ax, a: np.array(Matrix.Rotation(a, 3, Vector(ax))); FWR = M3(RAX, RAN) @ np.array([0, 1., 0])
CWK = g.P([[-.035,.125],[.10,.135],[.45,.150],[.80,.165],[.90,.185],[.96,.225],[1.04,.272],[1.12,.300],[1.206,.311],[1.30,.297]]); KE = 1.30; WR = .312
wellw = lambda k: max(float(CWK(k)) + .005 if k <= KE else 0, math.sqrt(max(0, WR**2 - (k - LEG)**2)))
retp = lambda k, y: PIV + UPV * k + FWR * y
wells = {}
for sx in SIDES:
    ks = np.concatenate([[-.042], np.linspace(.1, .9, 6), np.linspace(.94, KE, 10), LEG + WR * np.sin(np.linspace(math.asin((KE + .004 - LEG) / WR), np.pi/2, 14))]); a = [retp(k, wellw(k)) for k in ks] + [retp(k, -wellw(k)) for k in ks[::-1][1:]]; a = np.array(a) * [sx, 1, 1]; lo, hi = a.copy(), a.copy(); lo[:, 2] = -.9; hi[:, 2] = -.285 + (np.abs(a[:, 0]) - .55) * .056; wells[sx] = (box('cut_well', lo, hi, 'aotake'),)
for sx in SIDES: cut(hull, wells[sx][0])
parts = [hull]
XE = g.P([[1.74,.56],[1.83,.557],[2.0,.585],[2.4,.632],[3.0,.660],[3.3,.671],[3.7,.668],[4.24,.664],[4.30,.630],[4.40,.575],[4.50,.516],[4.60,.452],[4.70,.380],[4.80,.300],[4.90,.200],[4.94,.150]]); EZ = float(g.wing(.664, 1., -1)[1])
hullx = lambda s, z: float(np.interp(z, g.fsec(s, TH)[1], g.fsec(s, TH)[0]))
def edgez(s): return float(g.wing(.664, (s - g.W_LE(.664)) / (g.W_TE(.664) - g.W_LE(.664)), -1)[1]) if s < g.W_TE(.664) else float(np.interp(s, [4.235, 4.5, 4.94], [EZ, -.503, -.515]))
TM = lambda s: (.664 - hullx(4.235, EZ)) * max(0., 1 - (s - 4.235) / .705)              # how far the fairing still stands off the hull
def tailx(s): return float(XE(s)) if s < 4.235 else hullx(s, edgez(s)) + TM(s)
BX = lambda s: .664 if s < 4.235 else tailx(s)
SINK = lambda s: .016 * min(1., max(0., (s - 4.50) / .44))
def belly(s, x): xe = BX(s); q = np.clip(np.abs(x) / xe, 0, 1); a = float(g.F_B(s)) - .003 + SINK(s); e = edgez(s) - .002 + SINK(s); return a + (e - a) * (q * .55 + .45 * q * q)
b = MB(); SB = np.concatenate([np.linspace(1.735, 1.95, 7), np.linspace(2.02, 4.2, 23), np.linspace(4.235, 4.94, 14)]); QX = np.linspace(-1, 1, 25)
bot = np.array([B(s, QX * BX(s), belly(s, QX * BX(s))) for s in SB]); topg = bot + [0, 0, .018]; b.grid(bot, [g.uv('WB', .285 + np.abs(QX * BX(s)) * .565, np.full(25, min(s, 4.36))) for s in SB], 'skin', ref=lambda c: c + [0, 0, 1]); b.grid(topg, None, 'under', ref=lambda c: c - [0, 0, 1])
e = np.concatenate([np.stack([bot[0], topg[0]], 1)[:-1], np.stack([bot[:, -1], topg[:, -1]], 1)[:-1], np.stack([bot[-1], topg[-1]], 1)[::-1][:-1], np.stack([bot[:, 0], topg[:, 0]], 1)[::-1]]); b.grid(e, None, 'under', ref=[0, S0 - 3.2, -.5]); bel = b.obj('Belly', weld=2e-5); [cut(bel, wells[q][0]) for q in SIDES]; parts.append(bel)

# ---------------- wings
for sx in SIDES:
    R = 'R' if sx > 0 else 'L'; T18 = np.linspace(0, 1, 17) ** 1.75; pt = lambda x, f, d: B(*(lambda sz: (sz[0], sx * x, sz[1]))(g.wing(x, f, d))); wuv = lambda i, x, f: g.uv(i, np.full(np.shape(f), x), g.W_LE(x) + f * (g.W_TE(x) - g.W_LE(x)))
    def solid(xs, hf, full, cove, name):
        up, lo, uu, ul, wall, inner = [], [], [], [], [], []
        for x in xs:
            h = hf(x); fu = np.unique(np.concatenate([T18 * h, [h + (1-h)*t for t in (.33, .66, 1)]])) if (full or cove) else T18 * h; fl = fu if full else T18 * h
            up.append(pt(x, fu, 1)); uu.append(wuv('WT', x, fu)); lo.append(pt(x, fl, -1)); ul.append(wuv('WB', max(x, .66), fl))
            if cove: fi = np.array([h, h + (1-h)*.5, h + (1-h)*.86, 1]); inner.append(pt(x, fi, 1) - np.array([0, 0, 1]) * np.array([.012, .010, .004, 0])[:, None])
        up, lo = np.array(up), np.array(lo); mid = lambda c: np.stack([c[:, 0], c[:, 1], np.interp(np.abs(c[:, 0]), [0, 6], [-.40, .14])], -1); b = MB(); b.grid(up, uu, 'skin', ref=mid); b.grid(lo, ul, 'skin', ref=mid)
        if cove: inner = np.array(inner); b.grid(inner, None, 'aotake', ref=mid, flip=None); b.f[-(len(xs)-1)*3:] = [f[::-1] for f in b.f[-(len(xs)-1)*3:]]; w = np.stack([lo[:, -1], inner[:, 0]], 1); b.grid(w, None, 'dark', ref=np.array([w[:, :, 0].mean(), w[:, :, 1].mean() + 1, w[:, :, 2].mean()])); ends = lambda i: np.vstack([up[i], inner[i][::-1][1:], lo[i][::-1][:-1]])
        elif not full: w = np.stack([lo[:, -1], up[:, -1]], 1); b.grid(w, None, 'dark', ref=np.array([w[:, :, 0].mean(), w[:, :, 1].mean() + 1, w[:, :, 2].mean()])); ends = lambda i: np.vstack([up[i], lo[i][::-1][:-1]])
        else: ends = lambda i: np.vstack([up[i], lo[i][::-1][1:-1]])
        b.poly(ends(0), 'paint', d=[-sx, 0, 0]); b.poly(ends(-1), 'paint', d=[sx, 0, 0]); return b.obj(name, weld=2e-5)
    fh = lambda x: float((g.flp_h(max(x, .66)) - g.W_LE(x)) / (g.W_TE(x) - g.W_LE(x))); ah = lambda x: float((g.ail_h(x) - g.W_LE(x)) / (g.W_TE(x) - g.W_LE(x)))
    inn = solid(np.concatenate([[.45, .56], np.linspace(.66, 2.27, 12)]), fh, False, True, 'Wing_in'); [cut(inn, c) for c in wells[sx]]; parts.append(inn)
    parts.append(solid(np.linspace(2.27, g.TIP[0], 20), ah, False, False, 'Wing_out')); parts.append(solid(g.TIP[0] + (g.TIP[1] - g.TIP[0]) * np.sin(np.linspace(0, np.pi/2, 16)), ah, True, False, 'Wing_tip'))
    # aileron
    def flapper(xs, hf, nose, name, axis_sign=1, isl=('WT', 'WB'), p=pt, u=wuv, gap=.0045):
        b = MB(); up, lo, uu, ul, ns = [], [], [], [], []
        for x in xs: h = hf(x) + gap / float(g.W_TE(x) - g.W_LE(x)); f = h + (1 - h) * np.linspace(0, 1, 8); a, c = p(x, f, 1), p(x, f, -1); up.append(a); lo.append(c); uu.append(u(isl[0], x, f)); ul.append(u(isl[1], x, f)); t = np.linspace(0, np.pi, 6); m = (a[0] + c[0]) / 2; ns.append(m + (a[0] - m) * np.cos(t)[:, None] + np.array([0, nose, 0]) * np.sin(t)[:, None])
        up, lo, ns = map(np.array, (up, lo, ns)); mid = (up.mean((0, 1)) + lo.mean((0, 1))) / 2; ref = lambda c: np.stack([c[:, 0], c[:, 1]*0 + mid[1], np.interp(c[:, 0]*np.sign(mid[0] or 1), sorted([abs(ns[0].mean(0)[0]), abs(ns[-1].mean(0)[0])]), [ns[i].mean(0)[2] for i in ((0, -1) if abs(ns[0].mean(0)[0]) < abs(ns[-1].mean(0)[0]) else (-1, 0))])], -1)
        b.grid(up, uu, 'skin', ref=ref); b.grid(lo, ul, 'skin', ref=ref); b.grid(ns, None, 'paint', ref=ref)
        for i, d in ((0, -1), (-1, 1)): b.poly(np.vstack([ns[i][::-1], up[i][1:], lo[i][::-1][:-1]]), 'paint', d=(up[-1].mean(0) - up[0].mean(0)) * d)
        h0, h1 = ns[0].mean(0) - [0, nose*.6, 0], ns[-1].mean(0) - [0, nose*.6, 0]; ax = (h1 - h0) / np.linalg.norm(h1 - h0) * axis_sign; return b, h0, ax
    b, h0, ax = flapper(np.linspace(2.279, g.TIP[0] - .008, 20), ah, .012, 'Aileron', sx); parts.append(b.obj('Aileron' + R, h0, weld=2e-5, axis=glv(ax)))
    # split flap: lower skin with a ribbed inner face
    b = MB(); xs = np.linspace(.665, 2.264, 9); lo, li, ul = [], [], []
    for x in xs: h = fh(x) + .0018; f = h + (1-h)*np.linspace(0, .995, 6); q = pt(x, f, -1); lo.append(q); ul.append(wuv('WB', x, f)); li.append(q + np.array([0, 0, 1]) * (np.array([.010, .012, .012, .010, .006, .001])[:, None]))
    lo, li = np.array(lo), np.array(li); c0 = lo.mean((0, 1)); b.grid(lo, ul, 'skin', ref=c0 + [0, 0, 5]); b.grid(li, None, 'aotake', ref=c0 - [0, 0, 5]); b.grid(np.stack([lo[:, 0], li[:, 0]], 1), None, 'aotake', ref=c0)
    for i in (0, -1): b.grid(np.stack([lo[i], li[i]]), None, 'aotake', ref=c0)
    for i in range(1, 8): b.tube(li[i][:-1] + [0, 0, .008], .008, 'aotake', 6)
    ax = lo[-1, 0] - lo[0, 0]; ax = ax / np.linalg.norm(ax) * sx; parts.append(b.obj('Flap' + R, lo[0, 0], axis=glv(ax)))
    # wing root fillet
    RR = g.P([[1.83,.004],[2.1,.035],[2.6,.085],[3.2,.15],[3.8,.235],[4.24,.285],[4.5,.215],[4.7,.125],[4.85,.045],[4.94,.004]]); hx = lambda s, z: float(np.interp(z, g.fsec(s, TH)[1], g.fsec(s, TH)[0]))
    P, U, Lw = [], [], []
    for s in np.concatenate([np.linspace(1.83, 4.22, 26), np.linspace(4.24, 4.94, 18)]):
        xe = tailx(s); f = min(1., (s - g.W_LE(xe)) / (g.W_TE(xe) - g.W_LE(xe))); ze = float(g.wing(xe, f, 1)[1]) + .001 if s < 4.235 else edgez(s) + .001; zb = ze + (float(RR(s)) if s < 4.235 else float(RR(4.235)) * max(0., 1 - (s - 4.235) / .705) ** 1.25); xb = hx(s, zb) - .003; k = .6
        p0, p3 = np.array([xe, ze]), np.array([xb, zb]); p1 = p0 + [-(xe - xb) * k, -.05 * (xe - xb)]; zz = zb - (zb - ze) * k; p2 = np.array([max(hx(s, zz), xb) if zz < 0 else hx(s, zz), zz]); t = np.linspace(0, 1, 11)[:, None]; q = (1-t)**3*p0 + 3*(1-t)**2*t*p1 + 3*(1-t)*t*t*p2 + t**3*p3; P.append(B(s, sx * (q[:, 0] - SINK(s)), q[:, 1] + SINK(s) * .5)); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))]); U.append(g.uv('WT', np.maximum(.30, xe - L), np.full(11, s)))
    b = MB(); b.grid(P, U, 'skin', ref=lambda c: c - np.array([sx * -.3, 0, .9])*-0 - np.array([sx*.4, 0, .9])); parts.append(b.obj('Fillet', weld=1e-5))

    # ---------------- tail surfaces
    sp = lambda x, f, d: B(*(lambda sz: (sz[0], sx * x, sz[1]))(g.stab(x, f, d))); suv = lambda i, x, f: g.uv(i, np.full(np.shape(f), x), g.S_LE(x) + f * (g.S_TE(x) - g.S_LE(x))); eh = lambda x: float((g.EL_H - g.S_LE(x)) / (g.S_TE(x) - g.S_LE(x)))
    for xs, full in ((np.linspace(0.02, 2.27, 14), False), (2.27 + .067 * np.sin(np.linspace(0, np.pi/2, 9)), True)):
        b = MB(); F = lambda x: T18 if full else T18 * eh(x); up, lo = np.array([sp(x, F(x), 1) for x in xs]), np.array([sp(x, F(x), -1) for x in xs]); ref = lambda c: np.stack([c[:, 0], c[:, 1], g.S_Z(np.abs(c[:, 0]))], -1); b.grid(up, [suv('ST', x, F(x)) for x in xs], 'skin', ref=ref); b.grid(lo, [suv('SB', x, F(x)) for x in xs], 'skin', ref=ref)
        if not full: w = np.stack([lo[:, -1], up[:, -1]], 1); b.grid(w, None, 'paint', ref=w.mean((0, 1)) + [0, 1, 0])
        b.poly(np.vstack([up[-1], lo[-1][::-1][1:]]), 'paint', d=[sx, 0, 0]); b.poly(np.vstack([up[0], lo[0][::-1][1:]]), 'paint', d=[-sx, 0, 0]); parts.append(b.obj('Stab', weld=2e-5))
    sW = (g.W_LE, g.W_TE); g.W_LE, g.W_TE = g.S_LE, g.S_TE
    b, h0, ax = flapper(np.linspace(.335, 2.264, 12), eh, .010, 'Elevator', sx, ('ST', 'SB'), sp, suv, .0045); parts.append(b.obj('Elevator' + R, h0, weld=2e-5, axis=glv(ax))); g.W_LE, g.W_TE = sW
fp = lambda z, f, d: B(g.fin(z, f, d)[0], g.fin(z, f, d)[1], z); fuv = lambda i, z, f: g.uv(i, g.N_LE(z) + f * (g.N_TE(z) - g.N_LE(z)), np.full(np.shape(f), -z)); T18 = np.linspace(0, 1, 17) ** 1.75
def finpart(zs, h): 
    b = MB(); F = lambda z: T18 * float((h - g.N_LE(z)) / (g.N_TE(z) - g.N_LE(z))); s1, s2 = np.array([fp(z, F(z), 1) for z in zs]), np.array([fp(z, F(z), -1) for z in zs]); b.grid(s1, [fuv('VR', z, F(z)) for z in zs], 'skin', ref=axisref()); b.grid(s2, [fuv('VL', z, F(z)) for z in zs], 'skin', ref=axisref()); w = np.stack([s1[:, -1], s2[:, -1]], 1); b.grid(w, None, 'paint', ref=w.mean((0, 1)) + [0, 1, 0])
    for i, d in ((0, -1), (-1, 1)): b.poly(np.vstack([s1[i], s2[i][::-1][1:]]), 'paint', d=[0, 0, d])
    return b
parts.append(finpart(np.concatenate([np.linspace(.28, .6, 9), np.linspace(.7, g.RUD_Z, 8)]), g.RUD_H).obj('Fin', weld=2e-5)); parts.append(finpart(g.RUD_Z + (1.625 - g.RUD_Z) * np.sin(np.linspace(0, np.pi/2, 9)), g.RUD_HORN).obj('Fin_top', weld=2e-5))
rb = MB()
for zs, h in ((np.linspace(g.RUD_B, g.RUD_Z, 10), g.RUD_H + .008), (g.RUD_Z + .004 + (1.655 - g.RUD_Z) * np.sin(np.linspace(0, np.pi/2, 14)), g.RUD_HORN + .008)):
    F = lambda z: float((h - g.N_LE(z)) / (g.N_TE(z) - g.N_LE(z))) + (1 - float((h - g.N_LE(z)) / (g.N_TE(z) - g.N_LE(z)))) * np.linspace(0, 1, 9); s1, s2 = np.array([fp(z, F(z), 1) for z in zs]), np.array([fp(z, F(z), -1) for z in zs]); t = np.linspace(0, np.pi, 6)
    ns = np.array([(a[0] + c[0])/2 + (a[0] - c[0])/2 * np.cos(t)[:, None] + np.array([0, .012, 0]) * np.sin(t)[:, None] for a, c in zip(s1, s2)]); rb.grid(s1, [fuv('VR', z, F(z)) for z in zs], 'skin', ref=axisref()); rb.grid(s2, [fuv('VL', z, F(z)) for z in zs], 'skin', ref=axisref()); rb.grid(ns, None, 'paint', ref=ns.mean((0, 1)) - [0, .5, 0])
    for i, d in ((0, -1), (-1, 1)): rb.poly(np.vstack([ns[i][::-1], s1[i][1:], s2[i][::-1][:-1]]), 'paint', d=[0, 0, d])
rb.plate(B([8.755,8.792,8.835,8.812], 0.004, [.555,.545,.395,.37]), .006, 'paint'); parts.append(rb.obj('Rudder', B(g.RUD_H, 0, .3), weld=2e-5, axis=[0., 1., 0.]))

# ---------------- cowling and engine
b = MB(); CT = np.linspace(-np.pi/2, np.pi/2, 91); CS = np.concatenate([[.500,.502,.506,.513,.522,.535,.55,.575,.6,.64], np.arange(.7, 1.22, .06), [1.235]]); trough = lambda s, x, z: .030 * np.exp(-((np.abs(x) - .218) / .026) ** 2) * (z > 0) * np.clip((s - .60) / .10, 0, 1)
for sx in SIDES:
    P, U = [], []
    for s in CS: x, z = g.csec(s, CT); k = 1 - trough(s, x, z) / np.hypot(x, z); x, z = x*k, z*k; x[0] = x[-1] = 0; P.append(B(s, sx*x, z)); U.append(g.uv('FR' if sx > 0 else 'FL', np.full(91, s), -g.arc(s, CT, g.csec)))
    b.grid(P, U, 'skin', ref=axisref()); P, U = [], []
    for s, dr in ((1.238, -.002), (1.30, .001), (1.40, .010), (1.458, .017)): x, z = g.csec(s, CT); k = 1 + (dr - trough(s, x, z)) / np.hypot(x, z); x, z = x*k, z*k; x[0] = x[-1] = 0; P.append(B(s, sx*x, z)); U.append(g.uv('FR' if sx > 0 else 'FL', np.full(91, min(s, 1.45)), -g.arc(s, CT, g.csec)))
    P = np.array(P); b.grid(P, U, 'skin', ref=axisref()); I = P[::-1] * [.985, 1, .985]; b.grid(np.concatenate([P[-1:], I]), None, 'dark', ref=axisref(), flip=None); b.f[-90*4:] = [f[::-1] for f in b.f[-90*4:]]
b.lathe([(S0-.500, .3925), (S0-.499, .384), (S0-.504, .375), (S0-.52, .370), (S0-.56, .372), (S0-.64, .42), (S0-.75, .52), (S0-1.2, .545)], [0,1,0], [0,0,0], 'cowl', 72); n = 71*0; k0 = 72*7; b.f[-k0:] = [f[::-1] for f in b.f[-k0:]]
def scoop(prof, half, ztop, m, uvf, face):                            # rounded chin; prof: (s, z bottom)
    P, U = [], []
    for s, zb in prof: h = max(.012, ztop(s) - zb); r = min(.07, h * .8); a = np.linspace(0, np.pi/2, 6); X = np.concatenate([[half], half - r + r*np.cos(a), (half - r) * np.linspace(1, -1, 5)[1:-1], -(half - r) - r*np.sin(a), [-half]]); Z = np.concatenate([[ztop(s)], zb + r - r*np.sin(a), [zb]*3, zb + r - r*np.cos(a), [ztop(s)]]); P.append(B(s, X, Z)); U.append(uvf(s, X))
    P = np.array(P); b.grid(P, U, m, ref=lambda c: np.stack([c[:, 0]*0, c[:, 1], c[:, 0]*0 + np.array([ztop(S0 - y) for y in c[:, 1]])], -1))
    if face: b.poly(P[0] + [0, -.012, 0], 'dark', d=[0, 1, 0])
cz = lambda s: -float(g.C_R(min(s, 1.45))) + .06
scoop([(.515,-.445),(.525,-.475),(.55,-.526),(.6,-.572),(.7,-.622),(.8,-.645),(1.0,-.652),(1.15,-.650),(1.24,-.644)], .165, cz, 'skin', lambda s, X: g.uv('FR', np.full(len(X), s), .60 + X * .5), False); b.poly(B(.508, [-.15,-.05,-.05,-.15], [-.34,-.34,-.47,-.42]), 'dark', d=[0,1,0]); b.poly(B(.508, [.15,.05,.05,.15], [-.34,-.34,-.47,-.42]), 'dark', d=[0,1,0])
scoop([(1.275,-.752),(1.30,-.757),(1.45,-.747),(1.6,-.727),(1.75,-.688),(1.88,-.638),(1.98,-.592)], .150, lambda s: -.50, 'skin', lambda s, X: g.uv('FR', np.full(len(X), s + .4), .55 + X * .5), True)
for sx in SIDES:
    if g.ID == 'a6m5': # separate ejector stubs round the back of the cowl
        for q in (-58, -36, -12, 14, 38): c_, k_ = math.cos(math.radians(q)), math.sin(math.radians(q)); p = B([1.38, 1.50, 1.68], [sx*v*c_ for v in (.535, .575, .58)], [v*k_ for v in (.535, .575, .58)]); b.tube(p, [.036, .034, .032], 'exhaust', 10, False); b.tube(p[1:] + [0, .001, 0], [.027, .026], 'dark', 10, True)
        continue
    p = B([1.20, 1.32, 1.42, 1.50], [sx*v for v in (.24, .285, .31, .325)], [-.45, -.485, -.51, -.525]); b.tube(p, [.052, .054, .052, .050], 'exhaust', 16, False); b.tube(p[1:] + [0, .001, 0], [.044, .043, .042], 'dark', 16, True)
parts.append(b.obj('Cowl', weld=2e-5))
b = MB()
for row, s in ((0, .70), (1, .90)):
    for i in range(7):
        a = (i + .5 * row) / 7 * 2 * np.pi + .22; d = np.array([math.sin(a), 0, math.cos(a)]); prof = [(.17, .060)]
        for k in range(9): r = .235 + k * .022; prof += [(r, .060), (r + .001, .082), (r + .009, .082), (r + .010, .060)]
        prof += [(.44, .078), (.50, .078), (.515, .060), (.516, .0)]; b.lathe(prof, d, B(s, 0, 0), 'engine', 16)
        t = np.array([math.cos(a), 0, -math.sin(a)])
        for q in (-1, 1): b.tube([B(s, 0, 0) + d*.19 + t*.045*q + [0, .05, 0], B(s, 0, 0) + d*.49 + t*.055*q + [0, .055, 0]], .009, 'alu', 7, False)
b.lathe([(S0-.50, .02), (S0-.50, .12), (S0-.52, .15), (S0-.58, .19), (S0-.66, .215), (S0-1.0, .215)], [0,1,0], [0,0,0], 'steel', 32); b.lathe([(S0-.575, .225), (S0-.565, .235), (S0-.575, .245), (S0-.585, .235), (S0-.575, .225)], [0,1,0], [0,0,0], 'black', 32, ref=lambda c: c * [0, 0, 0] + np.stack([c[:, 0], c[:, 0]*0, c[:, 2]], -1) / np.hypot(c[:, 0], c[:, 2])[:, None] * .235 + [0, S0-.575, 0]); b.lathe([(S0-1.0, 0.), (S0-1.0, .56)], [0,1,0], [0,0,0], 'dark', 40, ref=[0, S0-1.5, 0]); parts.append(b.obj('Engine', smooth=30))

# ---------------- propeller
HUB = B(.40, 0, 0); b = MB(); b.lathe([(.40-s, r) for s, r in ((0,.0005),(.004,.040),(.01,.063),(.03,.101),(.06,.131),(.1,.159),(.15,.184),(.2,.202),(.25,.215),(.3,.226),(.38,.235),(.485,.240),(.487,.22),(.488,.0))], [0,1,0], HUB, 'alu', 40); parts.append(b.obj('Spinner', HUB))
bl = MB(); RS = np.array([.16,.24,.32,.42,.52,.62,.72,.82,.92,1.02,1.12,1.20,1.235,1.27,1.305,1.36,1.40,1.425,1.44,1.449]); CH = g.P([[.16,.085],[.24,.11],[.32,.155],[.42,.20],[.52,.230],[.7,.247],[.9,.236],[1.1,.198],[1.3,.150],[1.38,.122],[1.425,.08],[1.449,.022]]); TK = g.P([[.16,.080],[.24,.066],[.32,.048],[.5,.032],[.8,.020],[1.2,.011],[1.45,.004]]); f = np.linspace(0, 1, 9) ** 1.3
for i in range(3):
    a = i / 3 * 2 * np.pi; up = np.array([math.sin(a), 0, math.cos(a)]); rt = np.array([math.cos(a), 0, -math.sin(a)]); fw = np.array([0, 1., 0]); F, K = [], []
    for r in RS: be = math.atan2(3.55, 2 * np.pi * r) if r > .3 else math.atan2(3.55, 2 * np.pi * .3) + (.3 - r) * .8; c, t = float(CH(r)), float(TK(r)); cd = rt * math.cos(be) + fw * math.sin(be); nn = fw * math.cos(be) - rt * math.sin(be); y = g.naca_t(f) * 2; F.append(HUB + up*r + ((.35 - f)*c)[:, None]*cd + (y*t*.62)[:, None]*nn); K.append(HUB + up*r + ((.35 - f)*c)[:, None]*cd - (y*t*.38)[:, None]*nn)
    stripe = lambda j, k, base: 'red' if j in (11, 13) else base; F, K = np.array(F), np.array(K); m = lambda c: HUB + ((c - HUB) @ up)[:, None] * up + (((c - HUB) @ rt)[:, None] * rt + ((c - HUB) @ fw)[:, None] * fw) * .0
    n0 = F.shape[0] * F.shape[1]; bl.grid(F, None, lambda j, k: stripe(j, k, 'alu'), ref=lambda c: c - fw); bl.grid(K, None, lambda j, k: 'bladeback', ref=lambda c: c + fw)
parts.append(bl.obj('Blades', HUB, smooth=50))

# ---------------- canopy
cw = g.P([[2.42,.325],[2.74,.336],[3.0,.337],[3.5,.331],[4.1,.320],[4.25,.330],[4.4,.310],[4.55,.250],[4.66,.150],[4.722,.02]]); ct = g.P([[2.60,.962],[2.74,1.004],[3.0,1.020],[3.25,1.012],[3.5,.985],[3.86,.905],[4.2,.812],[4.45,.718],[4.6,.662],[4.722,.617]]); cb = g.P([[2.4,.528],[4.12,.528],[4.2,.497],[4.35,.510],[4.5,.545],[4.62,.585],[4.722,.612]])
def hoop(s, n=25, k=1.0):                                         # canopy cross-section, right sill over the top to the left sill
    w, t, bz = float(cw(s)), float(ct(s)), float(cb(s)); h = max(t - bz, .003); xs, zs = w*.655, bz + h*.755; a = np.linspace(0, 1, 9)[:-1]; A = np.stack([w + (xs - w)*a**1.05, bz + (zs - bz)*a], 1); q = np.linspace(0, 1, (n - 1)//2 - 7)[:, None]; p0, p2 = np.array([xs, zs]), np.array([0, t]); p1 = np.array([xs*.72, t - h*.01]); C = (1-q)**2*p0 + 2*(1-q)*q*p1 + q*q*p2; R = np.vstack([A, C]); L = R[::-1][1:] * [-1, 1]; return np.vstack([R, L]) * [k, 1]
hp = lambda s: B(s, *hoop(s).T); cen = lambda c: np.stack([c[:, 0]*0, c[:, 1], c[:, 0]*0 + .62], -1); gl = MB(); fr = MB(); out = lambda p: p - np.stack([p[:, 0]*0, p[:, 1], p[:, 0]*0 + .6], -1)
gl.grid([hp(s) for s in np.linspace(2.74, 3.485, 9)], None, 'glass', ref=cen); gl.grid([hp(s)*[1.004, 1, 1] for s in np.linspace(3.485, 4.47, 11)], None, 'glass', ref=cen)
bar = lambda p, w=.030, t=.006, m='paint': fr.strip(p, out(np.asarray(p)), w * .74, t, m)
for s, w in ((2.752,.034), (3.11,.026), (3.455,.030), (3.505,.030), (3.87,.026), (4.22,.040)): bar(hp(s), w)
nh = len(hoop(3)); mi = nh // 2; sh = 8                               # index of the crown and of the shoulder
for i in (0, sh, nh-1-sh, nh-1): bar([hp(s)[i] for s in np.linspace(2.742, 4.46, 28)], .030 if i in (0, nh-1) else .026)
bar([hp(s)[mi] for s in np.linspace(2.742, 3.46, 12)], .022); capg = np.array([hp(s) for s in np.concatenate([[4.455], np.linspace(4.48, 4.722, 9)])]); fr.grid(capg * [1.006, 1, 1.002], None, 'paint', ref=cen)
Hf = hp(2.752); hr, hs_, ht = Hf[0], Hf[sh], Hf[mi]; edge = [Hf[i] for i in range(sh, mi + 1)]
for sx in SIDES:
    f = np.array([sx, 1, 1]); P0, P1, P2, Q = B(2.175,.124,.678)*f, B(2.560,.113,.947)*f, B(2.49,.326,.532)*f, B(2.620,.222,.880)*f; e = [q*f for q in edge]; T = B(2.575, 0, .953)
    gl.poly([P0, P2, Q, P1], 'glass', d=[sx, .6, .5]); gl.poly([P2, hr*f, e[0], Q], 'glass', d=[sx, .1, .3])
    top = [Q + (P1 - Q)*t for t in np.linspace(0, 1, 4)] + [P1 + (T - P1)*t for t in np.linspace(0, 1, 4)[1:]]; ei = np.array([[np.interp(np.linspace(0, 1, len(top)), np.linspace(0, 1, len(e)), np.array(e)[:, k])] for k in range(3)])[:, 0].T; gl.grid(np.stack([top, ei]), None, 'glass', ref=[0, S0 - 2.7, .5])
    seg = lambda a, c, w=.026: fr.strip(np.linspace(a, c, 3), out(np.linspace(a, c, 3)), w * .74, .005, 'paint'); seg(P0, P1, .024); seg(P0, P2, .030); seg(P2, Q, .024); seg(Q, P1, .022); seg(Q, e[0], .024); seg(P2, hr*f, .030); seg(P1, np.array(ei[3]), .022)
    # filler between windscreen frame and deck
    fr.poly([P0, P2, B(2.49, sx*.30, .50), B(2.175, sx*.13, .64)], 'paint', d=[sx, 1, 0])
C0, C1 = B(2.175,.124,.678), B(2.56,.113,.947); m = np.array([-1, 1, 1]); gl.poly([C0, C0*m, C1*m, C1], 'glass', d=[0, 1, .8]); seg(C0, C0*m, .026); seg(C1, C1*m, .022)
parts.append(fr.obj('CanopyFrame', smooth=40)); parts.append(gl.obj('Glass', smooth=50))

# ---------------- cockpit
b = MB(); b.poly(B(2.53, [-.29,.29,.31,.22,-.22,-.31], [.10,.10,.42,.60,.60,.42]), 'black', d=[0,-1,0]); b.poly(B(2.515, [-.29,.29,.31,.22,-.22,-.31], [.10,.10,.42,.60,.60,.42]), 'black', d=[0,1,0])
for x, z, r in ((0,.44,.050),(-.12,.45,.043),(.12,.45,.043),(-.22,.40,.034),(.22,.40,.034),(0,.31,.043),(-.11,.32,.040),(.11,.32,.040),(-.21,.29,.034),(.21,.29,.034),(-.06,.20,.032),(.06,.20,.032)): b.lathe([(0, r), (.012, r), (.013, r*.86), (.006, r*.84), (.006, 0)], [0,-1,0], B(2.531, x, z), 'steel', 18); b.lathe([(.0075, r*.82), (.0076, 0)], [0,-1,0], B(2.531, x, z), 'dark', 18, ref=B(2.4, x, z)); b.plate(B(2.542, [x-.003, x+.003, x+.002+r*.5, x-.002+r*.5], [z, z, z+r*.55, z+r*.55]), .001, 'white')
b.plate(B([2.50,2.50,2.62,2.62], [-.055,.055,.055,-.055], .615), .05, 'black'); b.plate(B([2.60,2.60,2.54,2.54], [-.045,.045,.045,-.045], [.68,.68,.78,.78]), .004, 'glass')
seat = [(3.02,-.10),(3.32,-.12),(3.44,.42)]; b.grid(np.array([[B(s, x, z)[()] for s, z in seat] for x in (-.19, .19)]), None, 'alu', ref=[0, S0-3.1, 5.]); b.grid(np.array([[B(s, x, z - .012)[()] for s, z in seat] for x in (-.19, .19)]), None, 'alu', ref=[0, S0-3.3, -5.])
for x in (-.19, .19): b.plate(B([3.02,3.32,3.44,3.36,3.10], x, [-.10,-.12,.42,.10,.03]), .01, 'alu')
b.tube(B([2.86,2.80,2.78], 0, [-.28,-.02,.20]), .013, 'steel', 8); b.tube(B([2.78,2.78], 0, [.18,.30]), .019, 'black', 8); b.tube(B([3.47,3.47,3.47,3.47], [-.17,-.09,.09,.17], [.50,.86,.86,.50]), .014, 'paint', 8); b.plate(B([3.46,3.46,3.46,3.46], [-.09,.09,.09,-.09], [.60,.60,.74,.74]), .03, 'leather')
for x in (-.32, .32): b.plate(B([2.62,3.3,3.3,2.62], x*.93, [.22,.22,.36,.36]), .03, 'black')
parts.append(b.obj('Cockpit', smooth=30)); b = MB()
b.ball(B(3.24, 0, .24), [.20, .13, .26], 'cloth'); b.ball(B(3.22, 0, .47), [.23, .11, .10], 'cloth'); b.ball(B(3.17, 0, .62), [.062, .07, .07], 'white'); b.ball(B(3.155, 0, .765), [.083, .098, .112], 'skinface', 20, 14); b.ball(B(3.175, 0, .785), [.098, .105, .112], 'leather', 20, 14); b.ball(B(3.085, .036, .80), [.036, .024, .028], 'black'); b.ball(B(3.085, -.036, .80), [.036, .024, .028], 'black'); b.strip([B(3.10, .11*math.cos(a), .80) - [0, .10*abs(math.cos(a))**2, 0] for a in np.linspace(0, np.pi, 9)], [0, 1, 0], .03, .004, 'black')
for x in (-1, 1): b.tube(B([3.22,3.05,2.84], [x*.21, x*.25, x*.05], [.44,.22,.22]), [.055,.05,.038], 'cloth', 10); b.ball(B(2.80, x*.03, .24), .045, 'leather'); b.tube(B([3.16,2.88,2.66], [x*.10,x*.13,x*.12], [-.02,.06,-.20]), [.08,.075,.055], 'cloth', 10)
parts.append(b.obj('Pilot', smooth=60))

# ---------------- fittings
b = MB(); w = np.array([[4.300, 4.225],[4.215, 4.160]]); b.tube(B([4.262, 4.13], 0, [.78, 1.53]), [.042, .016], 'paint', 10, ry=.34); b.tube(B([4.135, 7.99], 0, [1.515, 1.632]), .0028, 'black', 5, False); b.tube(B([1.44, 1.80, 1.81, 2.06], -4.84, [.06, .06, .06, .075]), [.008, .008, .016, .018], 'alu', 8)
for sx in SIDES: b.ball(B(2.40, sx*5.86, .148) if g.ID == 'a6m2' else B(float(g.W_LE(5.36)) + .045, sx*5.36, float(g.wing(5.36, .03, 1)[1]) - .012), [.055, .085, .022], 'lampr' if sx < 0 else 'lampg', 12, 8); b.tube(B([1.79, 1.86], sx*1.945, [-.215, -.22]), .022, 'dark', 12)
b.ball(B(9.05, 0, -.066), [.014, .03, .02], 'white', 10, 8); b.tube(B([7.08, 7.60, 7.68], 0, [-.385, -.335, -.33]), .013, 'steel', 8); b.tube(B([7.68, 7.74, 7.75, 7.71], 0, [-.33, -.345, -.375, -.39]), .014, 'steel', 8)
if g.ID == 'a6m5': [b.tube(B([1.42, 1.86], sx*1.945, [-.212, -.22]), .021, 'steel', 8) for sx in SIDES]      # the long barrels of the Type 99-2
parts.append(b.obj('Fittings', smooth=50)); b = MB(); tc = B(8.56, 0, -.382)
for x in (-.04, .04): b.plate(B([8.40, 8.47, 8.585, 8.54], x - .003, [-.20, -.20, -.40, -.40]), .006, 'steel')
b.lathe([(-.026,.020),(-.028,.045),(-.024,.060),(0,.066),(.024,.060),(.028,.045),(.026,.020)], [1,0,0], tc, 'tire', 20); b.tube([tc - [.045,0,0], tc + [.045,0,0]], .012, 'steel', 8); parts.append(b.obj('TailWheel', B(8.42, 0, -.20), axis=[1., 0., 0.]))
# ---------------- main gear
for sx in SIDES:
    R = 'R' if sx > 0 else 'L'; f = np.array([sx, 1, 1]); pv, wc = PIV * f, WC * f; d = (wc - pv) / LEG; b = MB(); ins = np.array([-sx, 0, 0])
    b.tube([pv, pv + d*.70], [.052, .048], 'black', 14); b.tube([pv + d*.68, pv + d*1.06], .033, 'alu', 12); b.tube([pv + d*1.02, pv + d*1.10 + ins*.01, pv + d*LEG + ins*.02], [.042, .040, .034], 'black', 12); b.tube([wc + ins*.12, wc - ins*.05], .028, 'steel', 12)
    fw = np.array([0, 1., 0]); b.tube([pv + d*.64 - fw*.05, pv + d*.84 - fw*.13, pv + d*1.04 - fw*.05], [.014, .018, .014], 'steel', 7); ww = wc + ins * .02
    ww = wc + ins*.115; b.lathe([(-.055,.205),(-.080,.235),(-.085,.265),(-.070,.290),(-.040,.302),(-.010,.302),(-.008,.298),(.008,.298),(.010,.302),(.040,.302),(.070,.290),(.085,.265),(.080,.235),(.055,.205)], [1,0,0], ww, 'tire', 40); b.lathe([(-.055,.206),(-.050,.190),(-.030,.17),(-.035,.07),(-.055,.06),(-.055,.0)], [1,0,0], ww, 'alu', 32, ref=ww + [1.,0,0]); b.lathe([(.055,.206),(.050,.190),(.030,.17),(.035,.07),(.055,.06),(.055,.0)], [1,0,0], ww, 'alu', 32, ref=ww - [1.,0,0])
    # leg cover: a piece of the lower wing skin, turned down with the leg
    low = lambda x, s_: float(belly(s_, x)) if x < .664 else float(g.wing(x, (s_ - g.W_LE(x)) / (g.W_TE(x) - g.W_LE(x)), -1)[1]); wbuv = lambda x, s_: g.uv('WB', x if x > .664 else .285 + x * .565, s_)
    def panel(ks, hw, dz):
        P, U = [], []
        for k in ks:
            for y in np.linspace(-1, 1, 9): q = retp(k, y * hw(k)); st = S0 - q[1]; P.append([q[0], q[1], low(q[0], st) - dz]); U.append(wbuv(q[0], st))
        return np.array(P).reshape(len(ks), 9, 3), np.array(U, float).reshape(len(ks), 9, 2)
    BACK = M3(RAX, -RAN); down = lambda P: ((P - PIV) @ BACK.T + PIV) * f
    q, U = panel(np.concatenate([[-.035], np.linspace(.1, .8, 6), np.linspace(.88, KE, 9)]), lambda k: float(CWK(k)), .001); c0 = down(q.mean((0, 1)) + [0, 0, 4]); c1 = down(q.mean((0, 1)) - [0, 0, 4]); qi = q + [0, 0, .010]; b.grid(down(q), U, 'skin', ref=c0); b.grid(down(qi), None, 'aotake', ref=c1); rim = lambda G: np.vstack([G[0], G[1:, -1], G[-1][::-1][1:], G[:, 0][::-1][1:]]); b.grid(np.stack([down(rim(q)), down(rim(qi))]), None, 'aotake', ref=down(q.mean((0, 1))))
    for k in (.25, .62): b.tube([pv + d*k, pv + d*k - ins*.075], .014, 'steel', 6)
    r = (RET * f - pv) / LEG; ax = np.cross(d, r); an = math.acos(np.dot(d, r)); parts.append(b.obj('Gear' + R, pv, axis=glv(ax / np.linalg.norm(ax)), angle=an))
    # inner door, hinged near the centre line
    b = MB(); q, U = panel(np.linspace(KE + .005, LEG + WR + .008, 6), lambda k: .300, .0035); q = q * f; mc = q.mean((0, 1)); qi = q + [0, 0, .010]; b.grid(q, U, 'skin', ref=mc + [0, 0, 4]); b.grid(qi, None, 'aotake', ref=mc - [0, 0, 4]); b.grid(np.stack([rim(q), rim(qi)]), None, 'aotake', ref=mc); hx_ = q[-1, -1] - q[-1, 0]; hx_ = -hx_ / np.linalg.norm(hx_) * np.sign(hx_[1]); parts.append(b.obj('Door' + R, q[-1, 4], axis=glv(hx_), angle=-1.45 * sx))
for o in [o for o in scene.objects if o.name.startswith('cut_')]: bpy.data.objects.remove(o, do_unlink=True)

# ---------------- join the parts that never move
static = [o for o in scene.objects if o.name.split('.')[0] in ('Hull','Wing_in','Wing_out','Wing_tip','Belly','Fillet','Stab','Fin','Fin_top','Cowl','Engine','Fittings','Cockpit')]
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in static]; bpy.context.view_layer.objects.active = next(o for o in static if o.name.startswith('Hull')); bpy.ops.object.join(); body = bpy.context.view_layer.objects.active; body.name = 'Body'; bpy.ops.object.select_all(action='DESELECT')
tri = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in scene.objects if o.type == 'MESH'}; print('triangles', sum(tri.values()), tri)
