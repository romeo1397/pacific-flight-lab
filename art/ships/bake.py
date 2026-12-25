"""Blender -b --factory-startup -P bake.py -- <ship> [--fast]: build one ship, bake soft shadows into an atlas, export it.
Everything is written to out/ (<ship>.glb, <ship>_ao.png, <ship>.json); `python3 pack.py <ship>` then puts it into the game. --fast: a rough bake for looking at shapes."""
import bpy, sys, os, json, math, time, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import ships; from kit import Kit
sid = sys.argv[sys.argv.index('--') + 1]; T0 = time.time(); D = os.path.join(H, 'out'); os.makedirs(D, exist_ok=True); FAST = '--fast' in sys.argv
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene
def material(name, img=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .75
    v = m.node_tree.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Col'; m.node_tree.links.new(v.outputs[0], b.inputs['Base Color'])
    if img: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
    return m
def export(path): bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE', export_cameras=False, export_lights=False, export_image_format='NONE')
K, extra, park, info, turrets = ships.ALL[sid](); S = 1024 if FAST else 2048; img = bpy.data.images.new('ao', S, S, is_data=True); img.generated_color = (1, 1, 1, 1); mat = material('ship', img); L = K.L
body = K.obj('Body'); body.data.materials.append(mat); objs = [body]
for d in turrets: n, pv = ships.turret_mesh(K, d); o = K.obj(n, pv); o.data.materials.append(mat); objs.append(o)
info['park'] = [[round(p[1], 2), round(p[2] - .02, 2), round(p[0] - L/2, 2), round(math.radians(p[3]), 3)] for p in park]     # the game puts real aircraft there
det = None
if K.D is not K and K.D.v: det = K.D.obj('Detail', weld=.002); det.data.materials.append(material('detail'))     # the small parts: a mesh of their own with the shadows in its vertex colours, no texture
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = body
for o in objs: o.data.uv_layers.new(name='UVMap')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0008, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); print('uv', round(time.time() - T0, 1))
blocker = []
for name, top, (x0, x1, w) in extra: K.grid(top, '808080'); o = K.obj(name, uvfn=lambda x, y, z: ((x - x0)/(x1 - x0), .5 + y/(2*w)), weld=.0005); o.data.materials.append(material('deck')); blocker.append(o)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 12 if FAST else 40; sc.cycles.use_denoising = False
try: pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 9
bpy.ops.mesh.primitive_plane_add(size=900, location=(0, 0, -K.hull.T - 6)); sea = bpy.context.object
for i, o in enumerate(objs): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', margin=4, use_clear=i == 0)
def shade(o, far=9, lo=.30, k=.74):                                            # soft shadows of a mesh without a texture: baked at its corners and multiplied into its colours
    me = o.data; a = me.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = a; w.light_settings.distance = far; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    n = len(me.loops); A = np.empty(n*4, np.float32); me.color_attributes['AO'].data.foreach_get('color', A); C = np.empty(n*4, np.float32); me.color_attributes['Col'].data.foreach_get('color', C); A = A.reshape(-1, 4); C = C.reshape(-1, 4); C[:, :3] *= np.clip(lo + k*A[:, :1], 0, 1); me.color_attributes['Col'].data.foreach_set('color', C.ravel()); me.color_attributes.remove(me.color_attributes['AO']); me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = me.color_attributes.find('Col')
if det: shade(det); print('detail', round(time.time() - T0, 1))
img.filepath_raw = f'{H}/out/{sid}_ao.png'; img.file_format = 'PNG'; img.save(); [m.node_tree.nodes.remove(n) for m in bpy.data.materials if m.use_nodes for n in list(m.node_tree.nodes) if n.type == 'TEX_IMAGE']
# deck mounts, all in one mesh at their places on the ship (plain solid shapes). uv = (mount number, 0 for the base / 1 for the part that elevates), so the game can train them with one draw call
parts, PV = ships.guns(); M = Kit(L)
for i, m in enumerate(K.mounts):
    a = math.radians({'f': 0, 'a': 180}.get(m['face'], -90*m['side'])); c, q = math.cos(a), math.sin(a); X, Y, Z = m['p'][2] + L/2, m['p'][0], m['p'][1]; m['yaw'] = round(a, 4); look = m.pop('look'); m['h'] = PV[look]
    for j, nm in enumerate(('base', 'gun')):
        G = parts[f"{look}_{nm}"]; n = len(M.v); up = PV[look] if j else 0; M.v += [(X + v[0]*c - v[1]*q, Y + v[0]*q + v[1]*c, Z + up + v[2], i, j) for v in G.v]; M.f += [[k + n for k in f] for f in G.f]; M.c += G.c; M.k += G.k
if K.mounts:
    o = M.obj('Mounts', uvfn=lambda x, y, z, i, j: (i, j), weld=.0004); o.data.materials.append(material('gun')); objs.append(o)
    if det: shade(o)                                              # the ships that have been worked over get shadows on their guns as well
if det: objs.append(det)
bpy.data.objects.remove(sea, do_unlink=True); export(f'{D}/{sid}.glb')
xs = np.linspace(0, 1, 41); hull = lambda z: [[round(K.hull.pt(t, z)[0] - L/2, 2), round(K.hull.pt(t, z)[1], 2)] for t in xs]
info.update(L=L, mounts=K.mounts, turrets=K.turrets, funnels=[[round(y, 2), z, round(x - L/2, 2), a] for x, y, z, a in K.funnels], solids=[[a[2], a[3], a[4], a[5], a[0] - L/2, a[1] - L/2] for a in K.solids], wl=hull(0), dk=[[round(K.hull.pt(t, 99)[0] - L/2, 2), round(K.hull.pt(t, 99)[1], 2), round(float(K.hull.deck(t*L)), 2)] for t in xs])
if 'deckX' in info: info['deckX'] = [v - L/2 for v in info['deckX']]
json.dump(info, open(f'{H}/out/{sid}.json', 'w')); print(sid, {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs}, 'mounts', len(K.mounts), round(time.time() - T0, 1), 's')
if '--blend' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=f'{H}/out/{sid}.blend')
