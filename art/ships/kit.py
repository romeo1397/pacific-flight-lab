"""Mesh kit for whole-ship game models. Ship coordinates: x metres aft of the bow, y to starboard, z up from the waterline."""
import bpy, bmesh, math, numpy as np
lin = lambda h: tuple(((v/12.92) if v <= .04045 else ((v+.055)/1.055)**2.4) for v in (int(h[i:i+2], 16)/255 for i in (0, 2, 4)))
class Kit:
    def __init__(s, L): s.L = L; s.reset(); s.mounts = []; s.solids = []; s.funnels = []; s.turrets = []; s.lights = []; s.D = s
    def split(s): s.D = Kit(s.L); return s.D                               # from here on rails, stays and every other small part go into a mesh of their own (s.D), which the game draws only near the camera
    def reset(s): s.v = []; s.f = []; s.c = []; s.k = []
    def add(s, P, F, col, keep=0):                                         # keep: a sheet with nothing behind it, drawn as its points are ordered (anticlockwise seen from outside); everything else is turned outwards when the mesh is made
        n = len(s.v); s.v += [tuple(map(float, p)) for p in P]; one = isinstance(col, str)
        for i, f in enumerate(F): s.f.append([a + n for a in f]); s.c.append(lin(col if one else col[i])); s.k.append(keep)
    def grid(s, P, col, close=False):
        P = np.asarray(P, float); n, k = P.shape[:2]; F, C = [], []
        for i in range(n - 1):
            for j in range(k if close else k - 1): b = (j + 1) % k; F.append([i*k + j, (i+1)*k + j, (i+1)*k + b, i*k + b]); C.append(col if isinstance(col, str) else col(i, j))
        s.add(P.reshape(-1, 3), F, C)
    def prism(s, o, z0, z1, col, top=None, k=1., shift=(0, 0), solid=False):
        """Upright block from an outline [(x, y)]. k and shift scale and move the top edge."""
        o = np.asarray(o, float); c = o.mean(0); q = c + (o - c) * k + shift; n = len(o); z = lambda a, h: np.c_[a, np.broadcast_to(np.asarray(h, float), n)]
        s.add(np.vstack([z(o, z0), z(q, z1)]), [[i, (i+1) % n, n + (i+1) % n, n + i] for i in range(n)] + [list(range(n))[::-1], [n + i for i in range(n)]], [col] * n + [col, top or col])
        if solid: s.solids.append([round(float(v), 2) for v in (o[:, 0].min(), o[:, 0].max(), o[:, 1].min(), o[:, 1].max(), np.min(z0), np.max(z1))])
    def box(s, x0, x1, y0, y1, z0, z1, col, top=None, **k): s.prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, col, top, **k)
    def rod(s, p, q, r, col, r2=None, seg=6):
        p, q = np.asarray(p, float), np.asarray(q, float); d = q - p; d /= np.linalg.norm(d); u = np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); a = np.arange(seg) / seg * 2 * np.pi; ring = lambda c, R: c + R * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w)
        s.add(np.vstack([ring(p, r), ring(q, r if r2 is None else r2)]), [[i, (i+1) % seg, seg + (i+1) % seg, seg + i] for i in range(seg)] + [list(range(seg)), list(range(seg, 2*seg))], col)
    def rail(s, path, h=1.05, col='8b949b', step=3.2):
        p = np.asarray(path, float); s = s.D
        for a, b in zip(p[:-1], p[1:]):
            for k in (.5, 1.): s.rod(a + [0, 0, h*k], b + [0, 0, h*k], .022, col, seg=3)
            n = max(1, int(np.linalg.norm(b - a) / step)); [s.rod(a + (b - a)*i/n, a + (b - a)*i/n + [0, 0, h], .028, col, seg=3) for i in range(n)]
    def windows(s, a, b, z0, z1, n=0, col='10161b', frame='6b747b'):      # dark strip with frames on the wall from a to b (both x, y)
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; m = np.array([d[1], -d[0]]) / np.linalg.norm(d) * .05; s.add([(*(a+m), z0), (*(b+m), z0), (*(b+m), z1), (*(a+m), z1), (*(a-m), z0), (*(b-m), z0), (*(b-m), z1), (*(a-m), z1)], [[0,1,2,3],[7,6,5,4],[3,2,6,7],[1,0,4,5],[0,3,7,4],[2,1,5,6]], col)
        n = n or max(2, int(np.linalg.norm(d) / 1.1)); [s.D.rod((*(a + d*i/n), z0), (*(a + d*i/n), z1), .085, frame, seg=4) for i in range(n + 1)]
    def house(s, o, z0, z1, col, top, win=None, k=1., rail=True, solid=True):
        s.prism(o, z0, z1, col, top, k, solid=solid); o = np.asarray(o, float)
        if win:
            for i in win: s.windows(o[i], o[(i+1) % len(o)], z1 - 1.35, z1 - .55)
        if rail: c = o.mean(0); q = c + (o - c) * (k * .985); s.rail([(*p, z1) for p in np.vstack([q, q[:1]])])
    def funnel(s, x, y, z0, z1, a, b, rake, col, cap='15171a', n=20, lip=1.05):
        t = np.arange(n) / n * 2 * np.pi; E = lambda z, k: np.c_[x + rake * (z - z0) + a*k*np.cos(t), y + b*k*np.sin(t), np.full(n, z)]; h = z1 - z0; Z = [(z0, 1.06), (z0 + .12*h, 1.), (z0 + .80*h, 1.), (z0 + .80*h + .01, 1.), (z1 - .25, 1.), (z1 - .25, lip), (z1, lip), (z1, .86), (z1 - 1.6, .84)]
        s.grid([E(z, k) for z, k in Z], lambda i, j: col if i < 3 else cap, True); s.add(E(z1 - 1.6, .84), [list(range(n))], '050505'); s.add(E(z0, 1.06), [list(range(n))], col); s.funnels.append([round(x + rake*h, 2), y, round(z1, 2), a]); s.solids.append([x - a, x + a + rake*h, y - b, y + b, z0, z1])
        for q in (-1, 1): s.D.rod((x - a*.6, y + q*(b + .22), z0 + .2*h), (x - a*.6 + rake*.72*h, y + q*(b + .22), z1 - .3), .13, cap)
    def tripod(s, x, y, z0, z1, col, spread=2.4, r=.26, yard=5.5, top=6.):
        s.rod((x, y, z0), (x, y, z1), r, col, r*.75, 8); [s.rod((x + 1.5*spread, y + q*spread, z0), (x + .1, y + q*.1, z0 + (z1 - z0)*.86), r*.7, col, r*.5, 7) for q in (-1, 1)]; s.rod((x, y, z1), (x, y, z1 + top), r*.45, col, .05, 6); s.rod((x, y - yard, z0 + (z1 - z0)*.9), (x, y + yard, z0 + (z1 - z0)*.9), .11, col, seg=5); [s.D.rod((x, y + q*yard*.97, z0 + (z1 - z0)*.9), (x + 3, y + q*2.2, z0), .018, '20242a', seg=3) for q in (-1, 1)]
    def boat(s, x, y, z, l, col='9aa3a8', cover='6e6a5a'):
        R = []
        for t in np.linspace(0, 1, 9): w = l*.14*max(.04, math.sin(math.pi*min(1, .1 + t*.97))**.6); R.append([(x + l*t, y - w, z + l*.12), (x + l*t, y - w*.75, z + .3), (x + l*t, y, z), (x + l*t, y + w*.75, z + .3), (x + l*t, y + w, z + l*.12), (x + l*t, y, z + l*.15)])
        s.grid(R, lambda i, j: cover if j in (4, 5) else col, True); [s.box(x + l*k, x + l*k + .3, y - l*.13, y + l*.13, z - .5, z + .2, '555b60') for k in (.2, .75)]
    def disc(s, x, y, z, r, col, n=8): t = np.arange(n)/n*2*np.pi; s.add(np.c_[np.full(n, x) + r*np.cos(t), np.full(n, y), z + r*np.sin(t)], [list(range(n))], col)
    def tub(s, x, y, z, r, col, floor, h=1.1, n=12):                     # round gun platform with a splinter shield
        t = np.arange(n)/n*2*np.pi; C = lambda R, zz: np.c_[x + R*np.cos(t), y + R*np.sin(t), np.full(n, zz)]; s.grid([C(r*.75, z - .5), C(r, z), C(r, z + h), C(r - .07, z + h), C(r - .07, z + .02)], col, True); s.add(C(r - .07, z + .02), [list(range(n))], floor); s.add(C(r*.75, z - .5), [list(range(n))], col)
    def mount(s, kind, x, y, z, side, face=None, look=None): # side: -1 port, 1 starboard, 0 centre line. face: 'f' or 'a' for centre-line mounts. look: the shape in ships.guns() if it is not the one named after the kind
        s.mounts.append(dict(k=kind, p=[round(y, 2), round(z, 2), round(x - s.L/2, 2)], side=side, face=face or '', look=look or kind))
    def obox(s, o, ex, ey, ez, u0, u1, v0, v1, w0, w1, col, top=None):    # a box in axes of its own: origin o, unit vectors ex ey ez
        o, ex, ey, ez = (np.asarray(a, float) for a in (o, ex, ey, ez)); P = [o + u*ex + v*ey + w*ez for w in (w0, w1) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]; s.add(P, [[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[3,2,1,0],[4,5,6,7]], [col]*5 + [top or col])
    def rodp(s, P, r, col, r2=None, seg=5):                              # a bent rod through the points P, r at the first point and r2 at the last
        n = len(P) - 1; R = [r + ((r if r2 is None else r2) - r)*i/n for i in range(n + 1)]; [s.rod(P[i], P[i+1], R[i], col, R[i+1], seg) for i in range(n)]
    def disc2(s, c, d, r, col, n=8):                                      # a flat disc at c that faces along d
        c, d = np.asarray(c, float), np.asarray(d, float); d = d/np.linalg.norm(d); u = np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); a = np.arange(n)/n*2*np.pi; s.add(c + r*(np.cos(a)[:, None]*u + np.sin(a)[:, None]*w), [list(range(n))], col, 1)
    def plate(s, P, col, back=None):                                      # a thin sheet seen from both sides
        P = [tuple(map(float, p)) for p in P]; n = len(P); s.add(P, [list(range(n))], col); s.add(P, [list(range(n))[::-1]], back or col)
    def obj(s, name, pivot=(0, 0, 0), uvfn=None, smooth=32, weld=.003):
        me = bpy.data.meshes.new(name); T = lambda p: (p[1] - pivot[1], -(p[0] - pivot[0]), p[2] - pivot[2]); me.from_pydata([T(p) for p in s.v], [], s.f); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); cols = []
        for p in me.polygons: cols += [*s.c[p.index], 1.] * p.loop_total
        ca.data.foreach_set('color', cols)
        if uvfn: uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', np.array([uvfn(*s.v[l.vertex_index]) for l in me.loops], np.float32).ravel())
        bm = bmesh.new(); bm.from_mesh(me); kl = bm.faces.layers.int.new('keep')
        for f, k in zip(bm.faces, s.k): f[kl] = k
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if not f[kl]]); bm.faces.layers.int.remove(kl); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(me); bm.free()
        me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(smooth)); o = bpy.data.objects.new(name, me); o.location = (pivot[1], -(pivot[0] - s.L/2), pivot[2]); bpy.context.scene.collection.objects.link(o); s.reset(); return o

def curve(xs, ys):                                                         # a smooth line through the points (no overshoot): for the sheer of a deck
    xs, ys = np.asarray(xs, float), np.asarray(ys, float); d = np.diff(ys)/np.diff(xs); m = np.r_[d[0], [0 if a*b <= 0 else 2*a*b/(a + b) for a, b in zip(d[:-1], d[1:])], d[-1]]
    def f(x):
        x = float(np.clip(x, xs[0], xs[-1])); i = int(min(np.searchsorted(xs, x, 'right') - 1, len(xs) - 2)); h = xs[i+1] - xs[i]; t = (x - xs[i])/h; return float((2*t**3 - 3*t*t + 1)*ys[i] + (t**3 - 2*t*t + t)*h*m[i] + (-2*t**3 + 3*t*t)*ys[i+1] + (t**3 - t*t)*h*m[i+1])
    return f
def rr(x0, x1, y0, y1, r=0, n=4, front=None):                              # outline: rectangle with rounded corners; front = radius at the forward end
    out = []; f = r if front is None else front; ry = min(f, (y1 - y0)/2)
    for cx, cy, a, R, Ry in ((x1 - r, y1 - r, 0, r, r), (x0 + f, y1 - ry, 90, f, ry), (x0 + f, y0 + ry, 180, f, ry), (x1 - r, y0 + r, 270, r, r)):
        if R < .01: out.append((cx, cy))
        else: out += [(cx + R*math.cos(math.radians(a + 90*i/n)), cy + Ry*math.sin(math.radians(a + 90*i/n))) for i in range(n + 1)]
    return out

class Hull:
    def __init__(h, L, B, T, deck, stem, stern, ent=.42, run=.36, pe=1.15, dent=.26, dpe=.8, sk=.30, dsk=.62, flare=1.5, cut=.10, bw=None):
        """deck: function x -> height; stem/stern: overhang at the waterline; sk/dsk: how full the stern is at waterline and deck."""
        h.__dict__.update(L=L, B=B, T=T, deck=deck, stem=stem, stern=stern, ent=ent, run=run, pe=pe, dent=dent, dpe=dpe, sk=sk, dsk=dsk, flare=flare, cut=cut, bw=bw or B)
    def plan(h, t, e, p, k):
        f = np.sin(np.pi/2*np.clip(t/e, 0, 1))**p; a = np.clip((t - 1 + h.run)/h.run, 0, 1); g = 1 - (1 - k)*a**2.1; q = np.clip((t - .955)/.045, 0, 1); return f * g * np.sqrt(np.clip(1 - q*q, 0, 1))
    def pt(h, t, z):
        zd = float(h.deck(t*h.L)); w = max(0., min(1., z/zd)); d = max(0., min(1., -z/h.T)); wl = float(h.plan(t, h.ent, h.pe, h.sk))*h.B/2; dk = float(h.plan(t, h.dent, h.dpe, h.dsk))*h.bw/2
        m = float(np.clip(np.sin(np.pi*np.clip(t*1.02, 0, 1))*1.35, 0, 1)); b = wl + (dk - wl)*w**h.flare if z >= 0 else wl*(1 - d**(1.5 + 6*m*m))**.6*(1 - .42*(1 - m)*d)
        x0 = h.stem*(1 - w**.85) + (h.stem*.55*d); x1 = h.L - h.stern*(1 - w) - h.cut*h.L*d**1.4; return x0 + t*(x1 - x0), b
    def at(h, x, z, q):                                                   # a point of the side (q: -1 port, 1 starboard) with its axes: the point, forward along the side, up along it, straight out
        e = .25; b = lambda X, Z: np.array([X, q*h.half(X, Z), Z]); p = b(x, z); f = b(x - e, z) - b(x + e, z); u = b(x, z + e) - b(x, z - e); f /= np.linalg.norm(f); u /= np.linalg.norm(u); n = np.cross(f, u)*q; n /= np.linalg.norm(n); return p, f, np.cross(n, f)*q, n
    def half(h, x, z):                                                    # half breadth at a station
        t = np.linspace(0, 1, 60); q = np.array([h.pt(a, z) for a in t]); return float(np.interp(x, q[:, 0], q[:, 1]))
    def build(h, K, side, deckcol, red='5e2420', boot='101214', n=78, ports=(), pcol='14181b', bootz=.55):
        ts = np.unique(np.concatenate([np.linspace(0, .08, 12), np.linspace(.08, .92, n - 26), np.linspace(.92, 1, 15), [b/h.L for b in getattr(h, 'steps', ())], [b/h.L + .0004 for b in getattr(h, 'steps', ())]])); dz = [-1, -.96, -.86, -.7, -.5, -.3, -.12]
        for q in (-1, 1):
            G = []
            for t in ts: zd = float(h.deck(t*h.L)); Z = [d*h.T for d in dz] + [-.7, bootz] + [bootz + (zd - bootz)*w for w in np.linspace(.08, 1, 9)]; G.append([(lambda x, b, z: (x, q*b, z))(*h.pt(t, z), z) for z in Z])
            K.grid(G, lambda i, j: red if j < 7 else boot if j < 8 else side if isinstance(side, str) else side(ts[i]*h.L, j))
            K.grid([[g[-1], (g[-1][0], 0, g[-1][2])] for g in G], lambda i, j: deckcol if isinstance(deckcol, str) else deckcol(ts[i]*h.L)); K.grid([[g[0], (g[0][0], 0, g[0][2])] for g in G], red)
            for z, x0, x1, st in ports:
                for x in np.arange(x0, x1, st):
                    zz = z + (float(h.deck(x)) - float(h.deck(h.L*.5)))*.6; b = h.half(x, zz); b1 = h.half(x + .4, zz); K.add([(x + .19*math.cos(a), q*(b + (b1 - b)/.4*.19*math.cos(a) + .035), zz + .19*math.sin(a)) for a in np.arange(6)/6*2*np.pi], [list(range(6))], pcol)
