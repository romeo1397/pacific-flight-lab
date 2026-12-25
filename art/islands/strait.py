# The land of the second map, "Strait", shaped in Blender. Run inside Blender:
#   import os; exec(open(os.path.expanduser('~/Projects/pacific-war/art/islands/strait.py')).read())      (PACIFIC_WAR names the project's folder when it is somewhere else)
# It makes the big forms only: three mountain islands round the atoll, a volcano and a few islets. It writes them as a grid of heights
# (strait/height.f32 + strait/grid.json) and shows a coarse copy in the scene "Strait". `node make.mjs strait` then lets rain carve the
# grid, bakes the shading and cuts it into the tiles the game loads; view() below shows that result in Blender again.
# Game axes: x east, z south, heights in m. In Blender: X = x, Y = -z, Z = height. Places and shapes are invented.
import bpy, json, os, numpy as np

DIR = os.path.join(os.environ.get('PACIFIC_WAR') or os.path.expanduser('~/Projects/pacific-war'), 'art', 'islands', 'strait') + '/'
X0, X1, Z0, Z1, CELL = -6000.0, 5200.0, -9400.0, 9400.0, 8.0
NX, NZ = int((X1 - X0) / CELL) + 1, int((Z1 - Z0) / CELL) + 1

# Mountain ranges: a spine of points (x, z, height of the crest, half width), from one cape to the other
RANGES = {
    'west':  [(-3300, 7300, 110, 650), (-3700, 5600, 400, 1000), (-4100, 3600, 600, 1250), (-3700, 1500, 500, 1100), (-4000, -600, 690, 1300), (-4400, -2800, 540, 1200), (-3900, -4800, 420, 1000), (-3300, -6200, 200, 700)],
    'north': [(-2300, -7700, 190, 620), (-900, -7900, 470, 1000), (700, -7600, 590, 1150), (2200, -7900, 370, 900), (3300, -7300, 150, 560)],
    'east':  [(3500, -5600, 170, 560), (3350, -4300, 410, 800), (3100, -3000, 230, 540)],
}
CONES = [(2500, 6200, 1000, 430)]                                    # volcano: x, z, radius, height of the rim
ISLETS = [(-2600, 8300, 300, 62), (-1900, 8750, 190, 34), (2100, 2700, 300, 6), (-1500, -5400, 170, 40), (4300, -7900, 210, 46)]  # x, z, radius, height
CUTS = [((-2800, -6950), (0.83, 0.55), 1500, 230), ((3400, -6450), (0.99, 0.12), 1300, 240)]  # passages kept open: middle, direction, half length, half width
# where the ships go (centre x, z, least and greatest radius of each group's ring, from src/ships.js): land keeps 450 m away
RINGS = [(14200, 1200, 7282, 10755), (14926, 1995, 8235, 10825), (11913, -17601, 8000, 8382), (-14176, -3764, 4384, 7796), (-7451, -18286, 500, 8500), (-12377, 9542, 4979, 6252), (-2136, 14034, 3000, 3606)]

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def noise(seed):
    r = np.random.default_rng(seed); P = np.arange(256); r.shuffle(P); P = np.concatenate([P, P]); a = r.random(256) * 6.2832; G = np.stack([np.cos(a), np.sin(a)], 1)
    def n(x, y):
        X = np.floor(x).astype(np.int64); Y = np.floor(y).astype(np.int64); u = x - X; v = y - Y; a_ = X & 255; b_ = Y & 255
        def d(i, j):
            g = G[P[P[(a_ + i) & 255] + ((b_ + j) & 255)]]; return g[..., 0] * (u - i) + g[..., 1] * (v - j)
        f = lambda t: t * t * t * (t * (t * 6 - 15) + 10); U = f(u); V = f(v)
        return ((d(0, 0) * (1 - U) + d(1, 0) * U) * (1 - V) + (d(0, 1) * (1 - U) + d(1, 1) * U) * V) * 1.5
    def fbm(x, y, o=5):
        s = 0; a = .5
        for _ in range(o): s = s + a * n(x, y); x = x * 2.03 + 11.7; y = y * 2.03 - 5.3; a *= .5
        return s
    def ridge(x, y, o=5):
        s = 0; a = .5; w = 1
        for _ in range(o):
            v = 1 - np.abs(n(x, y)); v = v * v * w; s = s + a * v; w = np.clip(v * 1.6, 0, 1); x = x * 2.07 + 3.1; y = y * 2.07 + 8.9; a *= .5
        return s
    n.fbm = fbm; n.ridge = ridge; return n

def shape():
    N = noise(71); x = (X0 + np.arange(NX) * CELL)[None, :].repeat(NZ, 0); z = (Z0 + np.arange(NZ) * CELL)[:, None].repeat(NX, 1)
    wx = x + 240 * N.fbm(x / 950 + 3, z / 950, 4); wz = z + 240 * N.fbm(x / 950, z / 950 + 17, 4)          # the coast wanders
    wide = 1 + .30 * N.fbm(x / 720 + 9, z / 720, 4) + .10 * N.fbm(x / 170, z / 170 + 4, 3)
    r1 = N.ridge(x / 1150 + 2, z / 1150 + 5, 5); r2 = N.ridge(x / 420 + 7, z / 420, 4); h = np.full(x.shape, -40.0)
    for name, pts in RANGES.items():
        best = np.full(x.shape, 9.0); top = np.zeros(x.shape); wid = np.full(x.shape, 1000.0)   # far from every spine: deep sea
        for (ax, az, ah, aw), (bx, bz, bh, bw) in zip(pts, pts[1:]):
            dx, dz = bx - ax, bz - az; t = np.clip(((wx - ax) * dx + (wz - az) * dz) / (dx * dx + dz * dz), 0, 1); W = aw + (bw - aw) * t
            d = np.hypot(wx - ax - dx * t, wz - az - dz * t) / (W * wide); m = d < best; best = np.where(m, d, best); top = np.where(m, ah + (bh - ah) * t, top); wid = np.where(m, W, wid)
        f = 1 - best                                                                                           # 1 on the spine, 0 at the shore
        up = smooth(.10, 1.0, f) ** 1.25; land = 2.5 + 16 * smooth(0, .16, f) + top * up * (.50 + .62 * r1) + 70 * r2 * smooth(.15, .6, f)   # a low shore, then the mountain; spurs from the ridged noise
        h = np.maximum(h, np.where(f > 0, land, f * wid * .10))
    for cx, cz, R, H in CONES:                                                                                 # a cone with a crater open to the south-east
        a = np.arctan2(z - cz, x - cx); r = np.hypot(x - cx, z - cz); Rr = R * (1 + .10 * np.sin(3 * a + 1) + .25 * N.fbm(x / 400 + 1, z / 400, 4)); f = 1 - r / Rr
        rim = np.exp(-((r - .30 * R) / (.20 * R)) ** 2); gap = smooth(-.2, .6, np.cos(a - .8)); cone = 3 + H * (.42 * smooth(0, 1, f) ** 1.6 + .58 * rim * (1 - .75 * gap)) * (.8 + .4 * r2)
        h = np.maximum(h, np.where(f > 0, cone, f * R * .10))
    for cx, cz, R, H in ISLETS:
        r = np.hypot(wx - cx, wz - cz); Rr = R * (1 + .35 * N.fbm(x / 160 + cx, z / 160, 3)); f = 1 - r / Rr
        h = np.maximum(h, np.where(f > 0, 1.5 + H * smooth(0, .8, f) * (.7 + .5 * r2), f * R * .12))
    for (mx, mz), (ux, uz), L, Wd in CUTS:                                                                     # the passages between the islands stay open
        l = np.hypot(ux, uz); ux, uz = ux / l, uz / l; s = (x - mx) * ux + (z - mz) * uz; d = np.abs(-(x - mx) * uz + (z - mz) * ux)
        k = smooth(Wd * 1.9, Wd * .7, d + 60 * N.fbm(x / 210, z / 210 + 2, 3)) * smooth(L, L * .7, np.abs(s)); h = h * (1 - k) + np.minimum(h, -14) * k
    for cx, cz, r0, r1_ in RINGS:                                                                              # nothing where the ships go
        r = np.hypot(x - cx, z - cz); k = smooth(r0 - 700, r0 - 450, r) * smooth(r1_ + 700, r1_ + 450, r); h = h * (1 - k) + np.minimum(h, -30) * k
    k = smooth(2300, 1900, np.hypot(x, z / 1.25)); h = h * (1 - k) + np.minimum(h, -20) * k                   # and nothing on the atoll in the middle
    e = np.minimum(np.minimum(np.arange(NX)[None, :], NX - 1 - np.arange(NX)[None, :]), np.minimum(np.arange(NZ)[:, None], NZ - 1 - np.arange(NZ)[:, None])) * CELL
    h = np.where(e < 200, np.minimum(h, -40 + (h + 40) * e / 200), h)                                          # sea at the edge of the grid
    return np.clip(h, -40, 790).astype(np.float32)

def view(h, name='Strait land', step=3):
    """A coarse copy of the heights as a mesh in the scene "Strait", coloured by height and slope."""
    sc = bpy.data.scenes.get('Strait') or bpy.data.scenes.new('Strait'); bpy.context.window.scene = sc
    hs = np.maximum(h[::step, ::step], -3).astype(np.float64); nz, nx = hs.shape; c = CELL * step
    xs = X0 + np.arange(nx) * c; ys = -(Z0 + np.arange(nz) * c); co = np.empty((nz, nx, 3)); co[..., 0] = xs[None, :]; co[..., 1] = ys[:, None]; co[..., 2] = hs
    i = np.arange(nz - 1)[:, None] * nx + np.arange(nx - 1)[None, :]; quads = np.stack([i, i + nx, i + nx + 1, i + 1], -1).reshape(-1, 4)
    old = bpy.data.objects.get(name)
    if old: m_old = old.data; bpy.data.objects.remove(old); bpy.data.meshes.remove(m_old)
    me = bpy.data.meshes.new(name); me.vertices.add(nz * nx); me.vertices.foreach_set('co', co.reshape(-1)); me.loops.add(len(quads) * 4); me.loops.foreach_set('vertex_index', quads.reshape(-1).astype(np.int32))
    me.polygons.add(len(quads)); me.polygons.foreach_set('loop_start', (np.arange(len(quads)) * 4).astype(np.int32))   # each face's length follows from where the next one starts
    me.update(calc_edges=True); me.validate()
    gz, gx = np.gradient(hs, c); sl = np.hypot(gx, gz); col = np.empty((nz, nx, 4)); col[..., 3] = 1
    sea = hs <= 0; sand = (hs > 0) & (hs < 4); rock = sl > .9
    col[..., :3] = np.where(sea[..., None], [.05, .22, .34], np.where(sand[..., None], [.76, .70, .52], np.where(rock[..., None], [.36, .33, .30], [.16, .34, .13])))
    col[..., :3] *= (.75 + .5 * np.clip((-gx * .6 + gz * .6) + .5, 0, 1))[..., None]                         # a little light from the north-west, to read the relief
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', col.reshape(-1))
    mat = bpy.data.materials.get('Strait land') or bpy.data.materials.new('Strait land'); mat.use_nodes = True; nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); at = next((n for n in nt.nodes if n.type == 'VERTEX_COLOR'), None) or nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
    nt.links.new(at.outputs['Color'], bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = .9
    ob = bpy.data.objects.new(name, me); ob.data.materials.append(mat); sc.collection.objects.link(ob); ob.scale = (.01, .01, .01)   # 1 : 100, so that it sits inside the viewport's usual clipping distances
    me.shade_smooth(); return ob

def run():
    os.makedirs(DIR, exist_ok=True); h = shape(); h.tofile(DIR + 'height.f32'); json.dump({'x0': X0, 'z0': Z0, 'cell': CELL, 'nx': NX, 'nz': NZ}, open(DIR + 'grid.json', 'w'))
    land = h > 0; print('grid', NX, 'x', NZ, 'land', round(float(land.sum()) * CELL * CELL / 1e6, 1), 'km2, top', round(float(h.max())), 'm'); view(h); return h

def carved():
    """After `node make.mjs strait`: show the grid as the rain left it."""
    h = np.fromfile(DIR + 'carved.f32', np.float32).reshape(NZ, NX); view(h); return h
