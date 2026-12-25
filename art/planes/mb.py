"""Mesh builder shared by the aircraft scripts (taken from art/a6m2/build.py)."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix
MATS = {}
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
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bm.to_mesh(me); bm.free(); me.validate(); o = bpy.data.objects.new(name, me); o.location = pv; bpy.context.scene.collection.objects.link(o)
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

