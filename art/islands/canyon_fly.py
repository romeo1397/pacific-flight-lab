# A tail chase through the canyon, for the preview: measures the room round the path, then films it.
#   Blender --background scene.blend --python canyon_fly.py -- check | film <dir> <first> <last> | still <file> <frame>
import bpy, os, sys, numpy as np
from math import *
from mathutils import Vector, Matrix
S = .01; V = 111.0; FPS = 24; ROOT = os.environ.get('PACIFIC_WAR') or os.path.expanduser('~/Projects/pacific-war'); sc = bpy.context.scene
# x, z, height
P = [(-2620, 120, 150), (-2300, -230, 110), (-1900, -540, 82), (-1500, -648, 74), (-1080, -620, 80), (-620, -255, 88), (-310, -10, 96), (-150, 260, 112), (90, 395, 126), (350, 300, 124), (440, 20, 112), (380, -300, 98), (312, -590, 82), (195, -900, 66), (90, -1170, 62), (205, -1480, 50), (330, -1780, 58), (250, -2080, 74), (160, -2380, 90), (180, -2800, 130), (240, -3300, 190)]
def path():
    p = np.array(P, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); o = []
    for i in range(1, len(p) - 2):
        t = (np.arange(60) / 60)[:, None]; a, b, c, d = p[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    q = np.vstack(o); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; g = np.arange(0, s[-1], 4.0); q = np.stack([np.interp(g, s, q[:, k]) for k in range(3)], 1)
    w = np.exp(-.5 * (np.arange(-45, 46) / 15) ** 2); w /= w.sum(); q = np.stack([np.convolve(np.pad(q[:, k], 45, mode='reflect', reflect_type='odd'), w, 'valid') for k in range(3)], 1)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; g = np.arange(0, s[-1], V / FPS); return np.stack([np.interp(g, s, q[:, k]) for k in range(3)], 1)
Q = path(); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; A = np.gradient(T, axis=0) * FPS * V                 # acceleration, m/s2
lift = A + np.array([0, 0, 9.81]); up = lift - (lift * T).sum(1)[:, None] * T; G = np.linalg.norm(up, axis=1) / 9.81; w = np.exp(-.5 * (np.arange(-10, 11) / 5) ** 2); w /= w.sum(); up = np.stack([np.convolve(np.pad(up[:, k], 10, mode='edge'), w, 'valid') for k in range(3)], 1); up /= np.linalg.norm(up, axis=1)[:, None]
R = 1 / np.maximum(np.linalg.norm(np.stack([np.gradient(T[:, 0]), np.gradient(T[:, 1])], 1), axis=1) / (V / FPS), 1e-6)
B = lambda v: Vector((v[0], -v[1], v[2]))
def frame(i, side=0, high=0, roll=0):   # place and attitude at sample i: nose is -Y of the imported model turned to face along the path
    i = min(max(i, 0), len(Q) - 1); f = B(T[i]).normalized(); u = B(up[i]); r = f.cross(u).normalized(); u = r.cross(f); return B(Q[i]) * S + (r * side + u * high) * S, f, u, r
def check():
    dg = bpy.context.evaluated_depsgraph_get(); room = []; tips = []
    for o in sc.objects:
        if o.name in ('Trees', 'Water', 'Sea'): o.hide_viewport = True
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for i in range(len(Q)):
        p, f, u, r = frame(i); best = 9e9
        for k in range(24): a = k * pi / 12; d = r * cos(a) + u * sin(a); hit, loc, *_ = sc.ray_cast(dg, p, d); best = min(best, (loc - p).length / S if hit else 9e9)
        room.append(best); ahead = sc.ray_cast(dg, p, f, distance=1.0); tips.append(ahead[0])
    room = np.array(room); k = int(room.argmin()); print(f'path {len(Q) / FPS:.0f} s, {len(Q) * V / FPS / 1000:.1f} km at {V * 3.6:.0f} km/h'); print(f'least room round the aircraft {room.min():.0f} m at {k / FPS:.1f} s (x {Q[k, 0]:.0f}, z {Q[k, 1]:.0f}, h {Q[k, 2]:.0f}); below 30 m for {(room < 30).sum() / FPS:.1f} s'); print(f'tightest turn {R.min():.0f} m, most load {G.max():.1f} g, over 5 g for {(G > 5).sum() / FPS:.1f} s')
    for s in range(0, len(Q), FPS * 3): print(f'{s / FPS:4.0f} s  x {Q[s, 0]:6.0f} z {Q[s, 1]:6.0f} h {Q[s, 2]:4.0f}  room {room[s]:4.0f} m  {G[s]:.1f} g')
def plane(id):
    d = f'{ROOT}/flight-lab/assets/{id}/'; old = set(sc.objects); bpy.ops.import_scene.gltf(filepath=d + id + '.glb'); new = [o for o in sc.objects if o not in old]; root = bpy.data.objects.new(id, None); sc.collection.objects.link(root)
    m = bpy.data.materials.new(id); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(d + 'base.webp'); nt.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .5
    tr = bpy.data.materials.new(id + ' disc'); tr.use_nodes = True; q = next(n for n in tr.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); q.inputs['Alpha'].default_value = .16; q.inputs['Base Color'].default_value = (.12, .12, .11, 1); tr.surface_render_method = 'BLENDED'
    for o in new:
        if o.parent is None: o.parent = root
        for sl in o.material_slots:
            if sl.material and 'skin' in sl.material.name: sl.material = m
        if o.name.startswith(('Gear', 'Blades', 'TailWheel', 'Hook')): o.hide_render = True                                   # wheels up, the propeller as a disc
        if o.name.startswith('Blades'):
            c = sum((o.matrix_world @ Vector(k) for k in o.bound_box), Vector()) / 8; r = max(o.dimensions) / 2 * 1.12; bpy.ops.mesh.primitive_circle_add(vertices=48, radius=r, fill_type='NGON', location=c, rotation=(pi / 2, 0, 0)); d_ = bpy.context.object; d_.data.materials.append(tr); d_.parent = root; d_.visible_shadow = False
    root.scale = (S,) * 3; root.rotation_mode = 'QUATERNION'; return root
def cast(lead=58 / V * FPS):   # the Wildcat ahead, the Zero on its tail, the camera behind the Zero
    a, z = plane('f4f3'), plane('a6m2'); cam = sc.camera; cam.data.angle = radians(68); cam.data.clip_start = .01
    def put(i):
        for o, k, side, high in ((a, i + lead, 5 * sin(i / 23), 3 * sin(i / 31)), (z, i, 6 * sin(i / 29 + 1), -4 + 2 * sin(i / 19))):
            k0 = int(k); p, f, u, r = frame(k0, side, high); p1 = frame(k0 + 1, side, high)[0]; o.location = p.lerp(p1, k - k0); m = Matrix((r, f, u)).transposed(); o.rotation_quaternion = m.to_quaternion()
        p, f, u, r = frame(max(i - 6, 0)); e = p + u * .085; to = z.location.lerp(a.location, .42) + u * .012; eye_up = (u + Vector((0, 0, .9))).normalized(); d = (to - e).normalized(); x = d.cross(eye_up).normalized(); cam.location = e; cam.rotation_euler = Matrix((x, x.cross(d), -d)).transposed().to_euler()
    return put
def out(w, h, n): sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92; sc.eevee.taa_render_samples = n
if __name__ == '__main__' and '--' in sys.argv:
    a = sys.argv[sys.argv.index('--') + 1:]
    if a[0] == 'check': check()
    if a[0] == 'stills': put = cast(); out(1280, 720, 24); [(put(int(k)), setattr(sc.render, 'filepath', f'{a[1]}/f{k}.jpg'), bpy.ops.render.render(write_still=True)) for k in a[2:]]
    if a[0] == 'film':
        t_ = bpy.data.objects['Trees'].data; c = np.empty(len(t_.vertices) * 3, np.float32); t_.vertices.foreach_get('co', c); c = c.reshape(-1, 3) / S; line_ = Q[::12, :2] * [1, -1]; far = np.min(np.hypot(c[:, None, 0] - line_[None, :, 0], c[:, None, 1] - line_[None, :, 1]), 1) > 480
        me = bpy.data.meshes.new('Trees near'); k = c[~far] * S; me.vertices.add(len(k)); me.vertices.foreach_set('co', k.reshape(-1)); bpy.data.objects['Trees'].data = me; print('film trees', len(k)); bpy.data.lights['Sun'].shadow_maximum_resolution = .012       # trees the camera hardly sees cost most of the time
        import time; put = cast(); out(1280, 720, 8); sc.render.fps = FPS; sc.render.use_persistent_data = True; sc.frame_start, sc.frame_end = int(a[2]), int(a[3]); sc.render.filepath = a[1] + '/'; t = time.time()
        bpy.app.handlers.frame_change_pre.append(lambda *_: put(sc.frame_current)); bpy.ops.render.render(animation=True); print('film', a[2], a[3], round(time.time() - t), 's')
