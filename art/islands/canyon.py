# The land of a third map, "Canyon" (preview): a limestone plateau cut by flooded canyons, made for low-level tail chases.
#   Blender --background --python canyon.py -- export     writes what `node make.mjs canyon` cuts up for the game; or inside Blender: exec(open('.../art/islands/canyon.py').read()); build()
# Big forms are a grid of heights (canyon/height.f32 + grid.json), as for "Strait"; the natural bridges are solid rock with a real opening (openvdb).
# Game axes: x east, z south, heights in m. In Blender X = x, Y = -z, Z = height, 1 : 100. Places and shapes are invented.
import bpy, json, os, sys, time, numpy as np
from math import *
DIR = os.path.join(os.environ.get('PACIFIC_WAR') or os.path.expanduser('~/Projects/pacific-war'), 'art', 'islands', 'canyon') + '/'
X0, X1, Z0, Z1 = -4400.0, 4400.0, -3600.0, 3600.0
OX, OZ = -180.0, 6440.0          # where its middle lies in the game: south of the airfield, under the place where a duel begins
RINGS = [(14200, 1200, 7282, 10755), (14926, 1995, 8235, 10825), (11913, -17601, 8000, 8382), (-14176, -3764, 4384, 7796), (-7451, -18286, 500, 8500), (-12377, 9542, 4979, 6252), (-2136, 14034, 3000, 3606)]   # where the ships go (see strait.py)
S = .01

# Canyons: centre line (x, z, half width at the water). Widths are for fighters: at 350-400 km/h and 5 g they turn in 200-260 m
CANYONS = {
    'main':  [(-4300, 900, 230), (-3300, 620, 160), (-2550, 40, 140), (-1900, -560, 145), (-1150, -640, 135), (-560, -200, 140), (120, 60, 170), (900, 420, 145), (1500, 720, 140), (2150, 420, 135), (2560, -260, 140), (3200, -620, 165), (4300, -760, 240)],
    'loop':  [(-1900, -560, 130), (-1760, 180, 105), (-1420, 860, 100), (-760, 1080, 100), (-200, 760, 105), (120, 60, 120)],
    'slot':  [(120, 60, 100), (330, -620, 62), (60, -1180, 55), (340, -1780, 58), (160, -2380, 75), (240, -3400, 170)],
    'south': [(120, 60, 120), (620, 900, 100), (420, 1560, 105), (760, 2150, 130), (640, 3400, 260)],
}
BOWL = (120, 60, 500)                  # x, z, radius: room for a turning fight
NEEDLE = (120, 60, 88, 345)            # the tower in its middle: x, z, radius, height
STACKS = [(1050, 2720, 62, 170), (330, 2790, 48, 120), (820, 3010, 40, 95), (1420, 2960, 70, 205), (60, 3060, 55, 150), (-420, 2850, 44, 110), (1130, 3230, 34, 80), (-3560, 1330, 60, 175), (-3780, 380, 46, 125), (-3930, 1010, 38, 90), (3700, -250, 64, 190), (3830, -1180, 50, 130), (3500, -1380, 38, 90)]
# Natural bridges: middle x, z, which canyon they cross, half opening, clear height, height of the top, half thickness, sill (0: open down to the water)
BRIDGES = [('Great Bridge', -1500, -640, 'main', 128, 168, 214, 24, 0), ('East Bridge', 2360, 100, 'main', 112, 118, 160, 19, 0), ('Loop Arch', -1090, 1010, 'loop', 84, 112, 150, 16, 0),
           ('Keyhole', 190, -920, 'slot', 47, 100, 172, 17, 24), ('Slot Arch', 220, -1500, 'slot', 52, 78, 112, 14, 0), ('South Gate', 500, 1330, 'south', 88, 138, 182, 22, 0), ('Sea Arch', 1235, 2850, None, 52, 88, 122, 17, 0)]

def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(seed):
    r = np.random.default_rng(seed); P = np.arange(256); r.shuffle(P); P = np.concatenate([P, P]); a = r.random(256) * 6.2832; G = np.stack([np.cos(a), np.sin(a)], 1).astype(np.float32); V3 = (r.random(256) * 2 - 1).astype(np.float32)
    def n(x, y):
        X = np.floor(x).astype(np.int32); Y = np.floor(y).astype(np.int32); u = (x - X).astype(np.float32); v = (y - Y).astype(np.float32); A = X & 255; B = Y & 255
        def d(i, j): h = P[P[(A + i) & 255] + ((B + j) & 255)]; return G[h, 0] * (u - i) + G[h, 1] * (v - j)
        f = lambda t: t * t * t * (t * (t * 6 - 15) + 10); U = f(u); W = f(v); return ((d(0, 0) * (1 - U) + d(1, 0) * U) * (1 - W) + (d(0, 1) * (1 - U) + d(1, 1) * U) * W) * 1.5
    def fbm(x, y, o=4):
        s = 0; a = .5
        for _ in range(o): s = s + a * n(x, y); x = x * 2.03 + 11.7; y = y * 2.03 - 5.3; a *= .5
        return s
    def n3(x, y, z):
        X, Y, Z = (np.floor(q).astype(np.int32) for q in (x, y, z)); f = lambda t: t * t * (3 - 2 * t); u, v, w = f(x - X), f(y - Y), f(z - Z); q = lambda i, j, k: V3[P[P[P[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]]
        L = lambda a, b, t: a + (b - a) * t; return L(L(L(q(0,0,0), q(1,0,0), u), L(q(0,1,0), q(1,1,0), u), v), L(L(q(0,0,1), q(1,0,1), u), L(q(0,1,1), q(1,1,1), u), v), w)
    n.fbm = fbm; n.n3 = n3; return n
N = noise(71)

def line(pts, step=20):   # a smooth curve through the points (centripetal enough at these spacings), one row every `step` metres
    p = np.array(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(p) - 2):
        n = max(2, int(np.hypot(*(p[i + 1] - p[i])[:2]) / step)); t = (np.arange(n) / n)[:, None]; a, b, c, d = p[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [p[-2][None]])
LINES = {k: line(v) for k, v in CANYONS.items()}

def wallfield(x, z):   # metres from the nearest canyon wall: below 0 inside a canyon. And the half width there
    best = np.full(x.shape, 1e9, np.float32); hw = np.full(x.shape, 150, np.float32)
    for L in LINES.values():
        for (ax, az, aw), (bx, bz, bw) in zip(L, L[1:]):
            dx, dz = bx - ax, bz - az; t = np.clip(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); w = aw + (bw - aw) * t; d = np.hypot(x - ax - dx * t, z - az - dz * t) - w; m = d < best; best = np.where(m, d, best); hw = np.where(m, w, hw)
    return best.astype(np.float32), hw.astype(np.float32)

def shape(cell):
    nx, nz = int((X1 - X0) / cell) + 1, int((Z1 - Z0) / cell) + 1; x = (X0 + np.arange(nx) * cell).astype(np.float32)[None, :].repeat(nz, 0); z = (Z0 + np.arange(nz) * cell).astype(np.float32)[:, None].repeat(nx, 1)
    c = 16; cx = np.arange(X0, X1 + 2 * c, c); cz = np.arange(Z0, Z1 + 2 * c, c); B, W = wallfield(*np.meshgrid(cx, cz))
    def up(a):
        u = (x - X0) / c; v = (z - Z0) / c; i = u.astype(int); j = v.astype(int); u = u - i; v = v - j; return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v
    s, hw = up(B), up(W); rb = np.hypot(x - BOWL[0], z - BOWL[1]); s = np.minimum(s, rb - BOWL[2])
    ang = np.arctan2(z / 2500, x / 3500); R = 1 + .10 * np.sin(3 * ang + .7) + .06 * np.sin(5 * ang + 2) + .16 * N.fbm(x / 900 + 3, z / 900, 4); coast = (R - np.hypot(x / 3350, z / 2450)) * 2300
    k = np.clip(hw / 130, .38, 1); s = np.minimum(s, np.where(coast < s, coast, s)); s = np.maximum(s, NEEDLE[2] - np.hypot(x - NEEDLE[0], z - NEEDLE[1]))
    H = 250 + 150 * N.fbm(x / 1500 + 5, z / 1500, 3) + 85 * smooth(.05, .12, N.fbm(x / 900 + 8, z / 900, 3)) + 80 * smooth(.14, .20, N.fbm(x / 760 + 1, z / 760 + 4, 3)) + 16 * N.fbm(x / 90, z / 90, 3)
    H = np.where(np.hypot(x - NEEDLE[0], z - NEEDLE[1]) < 200, NEEDLE[3] - .35 * np.hypot(x - NEEDLE[0], z - NEEDLE[1]) + 18 * N.fbm(x / 40, z / 40, 3), H)
    for sx, sz, r, h in STACKS: d = r - np.hypot(x - sx, z - sz) * (1 + .25 * np.sin(2 * np.arctan2(z - sz, x - sx) + sx)); m = d > s; s = np.where(m, d, s); H = np.where(np.hypot(x - sx, z - sz) < r * 1.7, h + 14 * N.fbm(x / 30, z / 30, 3), H)
    # the walls wander, with buttresses and gullies between them; less in the slot, which must stay open
    s = s + k * (36 * N.fbm(x / 230, z / 230 + 9, 3) + 30 * N.fbm(x / 74 + 4, z / 74, 3) + 13 * N.fbm(x / 23, z / 23 + 3, 2) + 16 * (1 - np.abs(N(x / 52 + 2, z / 52)) * 2.4)) - 4
    a = .42 + .14 * N(x / 310 + 6, z / 310); run = 78 * np.where(H < 215, .62, 1); q = np.clip(s / run, 0, 1); led = a + .05
    w = np.where(q < .34, a * (q / .34) ** .8, np.where(q < .62, a + .05 * (q - .34) / .28, led + (1 - led) * np.clip((q - .62) / .38, 0, 1) ** .75))     # lower cliff, a ledge, upper cliff
    h = H * w; st = 21 + 5 * N(x / 400, z / 400 + 1); f = h / st + .35 * N.fbm(x / 120, z / 120 + 5, 2); g = np.floor(f); step = (g + smooth(.12, .62, f - g) - .35 * N.fbm(x / 120, z / 120 + 5, 2)) * st; wall = smooth(1.0, .9, q) * smooth(0, .08, q)
    h = h + (step - h) * .82 * wall
    foot = 9 * smooth(-20, 6, s) * (1 + 1.1 * N.fbm(x / 36, z / 36, 3)); h = np.where(s > 0, np.maximum(h, 0) + foot, -13 + 9 * smooth(-60, -14, s) + 1.2 * foot)                                                     # rubble at the foot
    deep = smooth(0, -420, coast); h = np.where(h < 0, h * (1 + 1.6 * deep), h)
    return x, z, np.clip(h, -40, 640).astype(np.float32), s

def mesh(name, co, quads, tris=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.astype(np.float32).reshape(-1)); tris = np.empty((0, 3), int) if tris is None else tris
    me.loops.add(len(quads) * 4 + len(tris) * 3); me.loops.foreach_set('vertex_index', np.concatenate([quads.reshape(-1), tris.reshape(-1)]).astype(np.int32)); me.polygons.add(len(quads) + len(tris))
    me.polygons.foreach_set('loop_start', np.concatenate([np.arange(len(quads)) * 4, len(quads) * 4 + np.arange(len(tris)) * 3]).astype(np.int32)); me.update(calc_edges=True); me.shade_smooth(); return me
def grid(name, x, z, h): nz, nx = h.shape; i = np.arange(nz - 1)[:, None] * nx + np.arange(nx - 1)[None, :]; return mesh(name, np.stack([x, -z, h], -1).reshape(-1, 3) * S, np.stack([i, i + nx, i + nx + 1, i + 1], -1).reshape(-1, 4))

def bridge(b, vox=2.0, field=False):   # solid = a rock wall across the canyon, minus the opening; the wall's surface broken up by 3D noise
    import openvdb
    name, x, z, over, a, clear, top, T, sill = b
    if over: L = LINES[over]; i = int(np.argmin(np.hypot(L[:, 0] - x, L[:, 1] - z))); x, z = L[i, :2]; t = L[min(i + 2, len(L) - 1)] - L[max(i - 2, 0)]; head = atan2(t[1], t[0]); half = L[i, 2] + 95
    else: head = atan2(-110, 185) + pi / 2; half = a + 34
    U, V, W = np.meshgrid(np.arange(-half, half + vox, vox), np.arange(-16, top + 34, vox), np.arange(-T * 2.1 - 12, T * 2.1 + 12, vox), indexing='ij'); U, V, W = (q.astype(np.float32) for q in (U, V, W)); o = x * .013
    big = N.n3(U / 46 + o, V / 46, W / 46) ; mid = N.n3(U / 17, V / 11 + o, W / 17); fine = N.n3(U / 6, V / 3.6, W / 6 + o)
    e = np.abs(U) / a; thick = T * (1 + 1.5 * smooth(.55, 1.5, e) + .5 * smooth(clear * .9, -5, V) * smooth(.5, 1, e)); crown = top + 30 * smooth(.35, 1.5, e) ** 1.3 + 9 * N(U / 60 + o, U * 0 + 3) - .022 * W * W
    c = (clear + sill) / 2 if sill else 0; ry = (clear - sill) / 2 if sill else clear; lean = .10 * (V - c) * (1 if x > 0 else -1); r = (np.abs((U - lean) / a) ** 2.3 + np.abs(np.maximum(V - c, 0 if not sill else -1e9) / ry) ** 2.3) ** (1 / 2.3)
    hole = (r - 1) * min(a, ry); ledges = 2.6 * np.sin(V / 5.2 + 1.8 * big) ; d = np.maximum(np.maximum(np.abs(W) - thick - ledges, (V - crown) * .9), -hole) + 9 * big + 4.6 * mid + 1.7 * fine
    d = np.maximum(d, np.abs(U) - half + 4); at = dict(name=name, x=float(x), z=float(z), head=head, half=a, clear=clear, sill=sill, top=top, n=list(d.shape), o=[-half, -16, -T * 2.1 - 12], vox=vox)
    if field: return d, at
    g = openvdb.FloatGrid(1e3); g.copyFromArray(np.pad(d, 1, constant_values=30.0)); g.gridClass = openvdb.GridClass.LEVEL_SET; P, Tr, Q = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    P = (P - 1) * vox + np.array([-half, -16, -T * 2.1 - 12]); cu, su = -sin(head), cos(head)                                                       # u: across the canyon, w: along it
    X = x + P[:, 0] * cu + P[:, 2] * cos(head); Z = z + P[:, 0] * su + P[:, 2] * sin(head); me = mesh(name, np.stack([X, -Z, P[:, 1]], -1) * S, Q, Tr); return me, at

def export(cell=4.0):
    """What `node make.mjs canyon` needs: the heights, and for each bridge its solid as distances to the rock's face (what one flies into) and two meshes."""
    os.makedirs(DIR, exist_ok=True); x, z, h, s = shape(cell); h.tofile(DIR + 'height.f32'); json.dump({'x0': X0 + OX, 'z0': Z0 + OZ, 'cell': cell, 'nx': h.shape[1], 'nz': h.shape[0]}, open(DIR + 'grid.json', 'w')); land = h > 0; wx, wz = x[land] + OX, z[land] + OZ
    for cx, cz, r0, r1 in RINGS: q = np.hypot(wx - cx, wz - cz); gap = np.maximum(r0 - q, q - r1).min(); print('ships round', cx, cz, 'pass at', round(float(gap)), 'm', '' if gap > 450 else 'TOO NEAR')
    print('land', round(float(land.sum()) * cell * cell / 1e6, 1), 'km2, top', round(float(h.max())), 'm'); f = open(DIR + 'bridges.bin', 'wb'); info = []; at = 0
    def put(a): nonlocal at; b = a.tobytes(); b += bytes(-len(b) % 4); f.write(b); at += len(b); return at - len(b)
    for b in BRIDGES:
        d, q = bridge(b, 4.0, True); q['d'] = put(np.clip(np.round(d * 6), -127, 127).astype(np.int8)); q['lod'] = []; q['x'] += OX; q['z'] += OZ
        for v in (4.0, 8.0):
            me, _ = bridge(b, v); n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) / S; me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t)
            p = np.stack([co[:, 0] + OX - q['x'], co[:, 2], -co[:, 1] + OZ - q['z']], 1); q['lod'].append({'v': n, 'p': put((p * 64).round().astype(np.int16)), 'i': put(t.astype(np.uint32)), 't': len(t)}); bpy.data.meshes.remove(me)
        info.append(q); print(q['name'], [l['t'] // 3 for l in q['lod']], 'triangles')
    f.close(); json.dump({'bridges': info, 'lines': {k: [[round(float(p[0]) + OX, 1), round(float(p[1]) + OZ, 1), round(float(p[2]))] for p in L[::2]] for k, L in LINES.items()}, 'bowl': [BOWL[0] + OX, BOWL[1] + OZ, BOWL[2]]}, open(DIR + 'bridges.json', 'w'))

def nodes(mat):
    mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial')
    def n(t, *a, **k):
        q = nt.nodes.new(t)
        for i, v in k.items():
            if i.startswith('_'): setattr(q, i[1:], v)
        for i, v in enumerate(a):
            if v is None: continue
            if isinstance(v, bpy.types.NodeSocket): nt.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q
    return nt, out, n
def haze(nt, out, n, shader, far=300.0, col=(.52, .64, .78, 1)):   # air between the eye and the land
    d = n('ShaderNodeCameraData').outputs['View Distance']; f = n('ShaderNodeMath', d, 1 / far, _operation='MULTIPLY').outputs[0]; f = n('ShaderNodeMath', n('ShaderNodeMath', 2.71828, n('ShaderNodeMath', f, -1.0, _operation='MULTIPLY').outputs[0], _operation='POWER').outputs[0], None, _operation='MULTIPLY'); f.inputs[1].default_value = 1
    e = n('ShaderNodeEmission', col, 1.0).outputs[0]; m = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(f.outputs[0], m.inputs[0]); nt.links.new(e, m.inputs[1]); nt.links.new(shader, m.inputs[2]); nt.links.new(m.outputs[0], out.inputs[0])

def landmat():
    m = bpy.data.materials.get('Canyon rock') or bpy.data.materials.new('Canyon rock'); nt, out, n = nodes(m); g = n('ShaderNodeNewGeometry'); P = g.outputs['Position']; nz = n('ShaderNodeSeparateXYZ', g.outputs['Normal']).outputs[2]; hgt = n('ShaderNodeSeparateXYZ', P).outputs[2]
    M = lambda op, a, b=None, c=None: n('ShaderNodeMath', a, b, c, _operation=op).outputs[0]; sc = lambda v: n('ShaderNodeVectorMath', P, v, _operation='MULTIPLY').outputs[0]
    ns = lambda v, sz=1.0, det=5.0, ro=.55: (lambda q: q.outputs[0])(noise_node(nt, v, sz, det, ro)); mix = lambda f, a, b: mixc(nt, f, a, b); ss = lambda a, b, x: ramp(nt, x, a, b)
    strat = ns(sc((.35, .35, 9.0)), 1.0, 6); bands = ns(sc((.10, .10, 3.2)), 1.0, 3); streak = ns(sc((7.0, 7.0, .45)), 1.0, 5); blot = ns(P, .8, 5); fine = ns(P, 14.0, 6, .65)
    rock = mix(ss(.30, .70, strat), (.125, .080, .046, 1), (.40, .285, .170, 1)); rock = mix(M('MULTIPLY', ss(.52, .62, bands), .55), rock, (.33, .150, .070, 1)); rock = mix(M('MULTIPLY', ss(.47, .66, streak), .72), rock, (.040, .031, .024, 1)); rock = mix(M('MULTIPLY', ss(.50, .75, blot), .30), rock, (.47, .375, .255, 1))
    wet = ss(.10, .02, M('ADD', hgt, M('MULTIPLY', fine, .02))); rock = mix(wet, rock, (.06, .052, .042, 1)); green = mix(ss(.35, .65, blot), (.022, .058, .014, 1), (.075, .115, .030, 1)); green = mix(M('MULTIPLY', ss(.4, .7, fine), .5), green, (.012, .032, .008, 1))
    flat = M('ADD', nz, M('MULTIPLY', M('SUBTRACT', blot, .5), .55)); veg = M('MULTIPLY', ss(.62, .80, flat), ss(.03, .09, hgt)); col = mix(veg, rock, green); sand = M('MULTIPLY', M('MULTIPLY', ss(.80, .93, nz), ss(.055, .035, hgt)), 1.0); col = mix(sand, col, (.52, .45, .32, 1))
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .9; bump.inputs['Distance'].default_value = .075; ht = M('ADD', M('ADD', M('MULTIPLY', strat, 1.1), M('MULTIPLY', streak, .7)), M('MULTIPLY', fine, .45)); nt.links.new(ht, bump.inputs['Height'])
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .92; nt.links.new(bump.outputs[0], b.inputs['Normal']); haze(nt, out, n, b.outputs[0]); return m
def noise_node(nt, v, sz, det, ro):
    q = nt.nodes.new('ShaderNodeTexNoise'); nt.links.new(v, q.inputs['Vector']); q.inputs['Scale'].default_value = sz; q.inputs['Detail'].default_value = det; q.inputs['Roughness'].default_value = ro; return q
def ramp(nt, x, a, b):
    q = nt.nodes.new('ShaderNodeMapRange'); q.interpolation_type = 'SMOOTHSTEP'; nt.links.new(x, q.inputs[0]); flip = a > b; q.inputs[1].default_value = min(a, b); q.inputs[2].default_value = max(a, b); q.inputs[3].default_value = 1.0 if flip else 0.0; q.inputs[4].default_value = 0.0 if flip else 1.0; return q.outputs[0]
def mixc(nt, f, a, b):
    q = nt.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; I = [i for i in q.inputs if i.type == 'RGBA']
    for s, v in ((q.inputs[0], f), (I[0], a), (I[1], b)):
        if isinstance(v, bpy.types.NodeSocket): nt.links.new(v, s)
        else: s.default_value = v
    return next(o for o in q.outputs if o.type == 'RGBA')

def watermat():
    m = bpy.data.materials.get('Canyon water') or bpy.data.materials.new('Canyon water'); nt, out, n = nodes(m); P = n('ShaderNodeNewGeometry').outputs['Position']; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .22; bump.inputs['Distance'].default_value = .02; nt.links.new(noise_node(nt, P, 9.0, 6, .6).outputs[0], bump.inputs['Height'])
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(at.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .13; nt.links.new(bump.outputs[0], b.inputs['Normal']); haze(nt, out, n, b.outputs[0]); return m

def crowns(col, x, z, h, s, rock):   # trees: one low crown, placed by a node group on a cloud of points
    r = np.random.default_rng(5); cell = x[0, 1] - x[0, 0]; gz, gx = np.gradient(h, cell); sl = np.hypot(gx, gz); n = int(26e4); i = r.integers(2, h.shape[1] - 2, n * 3); j = r.integers(2, h.shape[0] - 2, n * 3); ok = (h[j, i] > 9) & (sl[j, i] < .75) & (N.fbm(x[j, i] / 160, z[j, i] / 160 + 40, 3) + r.random(n * 3) * .5 > .10); i = i[ok][:n]; j = j[ok][:n]
    co = np.stack([x[j, i] + r.random(len(i)) * cell, -z[j, i] + r.random(len(i)) * cell, h[j, i] + .8], -1) * S; me = bpy.data.meshes.new('Trees'); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.astype(np.float32).reshape(-1)); ob = bpy.data.objects.new('Trees', me); col.objects.link(ob)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=.05); c = bpy.context.object; c.name = 'Crown'
    for v in c.data.vertices: k = 1 + .25 * sin(v.co.x * 90) * cos(v.co.y * 80 + v.co.z * 60); v.co = (v.co.x * k, v.co.y * k, max(v.co.z * .8 * k, -.02))
    for u in list(c.users_collection): u.objects.unlink(c)
    col.objects.link(c); c.hide_render = True; c.hide_set(True); m = bpy.data.materials.get('Canyon leaves') or bpy.data.materials.new('Canyon leaves'); nt, out, nn = nodes(m); oi = nn('ShaderNodeNewGeometry').outputs['Position']; q = noise_node(nt, oi, 6.0, 4, .6); f = noise_node(nt, oi, 60.0, 3, .6)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(mixc(nt, ramp(nt, f.outputs[0], .3, .7), (.010, .028, .007, 1), mixc(nt, ramp(nt, q.outputs[0], .35, .65), (.032, .075, .016, 1), (.085, .125, .030, 1))), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9; haze(nt, out, nn, b.outputs[0]); c.data.materials.append(m)
    ng = bpy.data.node_groups.new('Trees', 'GeometryNodeTree'); ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); a, z_ = ng.nodes.new('NodeGroupInput'), ng.nodes.new('NodeGroupOutput'); ip, oi, rv, tp = (ng.nodes.new(t) for t in ('GeometryNodeInstanceOnPoints', 'GeometryNodeObjectInfo', 'FunctionNodeRandomValue', 'GeometryNodeMeshToPoints')); oi.inputs[0].default_value = c
    fl = [q for q in rv.inputs if q.type == 'VALUE']; fl[0].default_value = .55; fl[1].default_value = 1.5; L = ng.links.new; L(a.outputs[0], tp.inputs[0]); L(tp.outputs[0], ip.inputs['Points']); L(oi.outputs['Geometry'], ip.inputs['Instance']); L(next(q for q in rv.outputs if q.type == 'VALUE'), ip.inputs['Scale']); L(ip.outputs[0], z_.inputs[0]); mod = ob.modifiers.new('Trees', 'NODES'); mod.node_group = ng; return len(co)

def build(cell=4.0, trees=True):
    t0 = time.time(); sc = bpy.data.scenes.get('Canyon')
    if sc:
        for o in list(sc.objects): bpy.data.objects.remove(o)
    else: sc = bpy.data.scenes.new('Canyon')
    bpy.context.window.scene = sc; os.makedirs(DIR, exist_ok=True); x, z, h, s = shape(cell); h.tofile(DIR + 'height.f32'); json.dump({'x0': X0, 'z0': Z0, 'cell': cell, 'nx': h.shape[1], 'nz': h.shape[0]}, open(DIR + 'grid.json', 'w')); print('heights', h.shape, 'top', round(float(h.max())), round(time.time() - t0, 1), 's')
    rock = landmat(); ob = bpy.data.objects.new('Land', grid('Land', x, z, h)); ob.data.materials.append(rock); sc.collection.objects.link(ob); info = []
    for b in BRIDGES: me, d = bridge(b); me.materials.append(rock); sc.collection.objects.link(bpy.data.objects.new(b[0], me)); info.append(d); print(b[0], len(me.polygons), 'faces')
    json.dump(info, open(DIR + 'bridges.json', 'w'), indent=1); c = max(1, round(16 / cell)); hx, hz, hh = x[::c, ::c], z[::c, ::c], h[::c, ::c]; me = grid('Water', hx, hz, np.zeros_like(hh)); d = smooth(3, 30, -hh)[..., None]; co = np.ones(hh.shape + (4,)); co[..., :3] = np.array([.045, .235, .225]) * (1 - d) + np.array([.006, .045, .085]) * d; at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', co.reshape(-1).astype(np.float32)); wm = watermat(); me.materials.append(wm); sc.collection.objects.link(bpy.data.objects.new('Water', me))
    F = 60000; xa, xb, ya, yb = hx.min(), hx.max(), -hz.max(), -hz.min(); far = mesh('Sea', np.array([[-F, -F, 0], [F, -F, 0], [F, F, 0], [-F, F, 0], [xa, ya, 0], [xb, ya, 0], [xb, yb, 0], [xa, yb, 0]], float) * S, np.array([[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])); at = far.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.tile([.006, .045, .085, 1.], 8)); far.materials.append(wm); sc.collection.objects.link(bpy.data.objects.new('Sea', far))
    if trees: print('trees', crowns(sc.collection, x, z, h, s, rock))
    sun = bpy.data.lights.new('Sun', 'SUN'); sun.energy = 6.0; sun.angle = .009; sun.color = (1, .90, .76); so = bpy.data.objects.new('Sun', sun); so.rotation_euler = (radians(38), 0, radians(-52)); sc.collection.objects.link(so)
    w = bpy.data.worlds.get('Canyon sky') or bpy.data.worlds.new('Canyon sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputWorld'); bg = nt.nodes.new('ShaderNodeBackground'); tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(mixc(nt, ramp(nt, sp.outputs[2], .0, .42), (.50, .62, .74, 1), (.10, .235, .50, 1)), bg.inputs[0]); bg.inputs[1].default_value = .75; nt.links.new(bg.outputs[0], o.inputs[0])
    try: sc.render.engine = 'BLENDER_EEVEE'
    except TypeError: sc.render.engine = 'BLENDER_EEVEE_NEXT'
    cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.clip_start = .02; cam.data.clip_end = 1500; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [i.identifier for i in sc.view_settings.bl_rna.properties['look'].enum_items] else 'None'; sc.view_settings.exposure = .1
    print('built', round(time.time() - t0, 1), 's'); return h

def look(eye, at, fov=62):   # eye, at: game axes (x, height, z)
    from mathutils import Vector
    c = bpy.context.scene.camera; g = lambda p: Vector((p[0], -p[2], p[1])) * S; c.location = g(eye); c.rotation_euler = (g(at) - g(eye)).to_track_quat('-Z', 'Y').to_euler(); c.data.angle = radians(fov)
SHOTS = {'over': ((-2600, 2300, 3900), (150, 0, 250), 58), 'run': ((-2060, 95, -430), (-1500, 105, -640), 70), 'bowl': ((-420, 300, -330), (160, 120, 80), 74), 'slot': ((330, 70, -560), (175, 62, -930), 70), 'east': ((1980, 120, 540), (2370, 85, 90), 70), 'bay': ((1700, 130, 3500), (850, 90, 2500), 66), 'loop': ((-1480, 105, 760), (-1080, 60, 1010), 72)}
def shots(out, names=None, w=1280, h=720):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100; sc.render.image_settings.file_format = 'JPEG'; sc.eevee.taa_render_samples = 24
    for k in names or SHOTS: t = time.time(); look(*SHOTS[k]); sc.render.filepath = f'{out}/{k}.jpg'; bpy.ops.render.render(write_still=True); print(k, round(time.time() - t, 1), 's')
if bpy.app.background and '--' in sys.argv:
    a = sys.argv[sys.argv.index('--') + 1:]
    if a[0] == 'export': export(); sys.exit()
    build(float(a[0]), trees='notrees' not in a); shots(a[1], [q for q in a[2:] if q != 'notrees'] or None)
