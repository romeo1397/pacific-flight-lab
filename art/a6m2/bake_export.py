"""Headless: Blender -b -P bake_export.py -- builds the aircraft, bakes occlusion, writes the game files."""
import bpy, sys, os, time
H = os.path.dirname(os.path.abspath(__file__)); T = time.time(); p = os.path.join(H, 'build.py'); ns = {'__file__': p, '__name__': 'build'}; exec(compile(open(p).read(), p, 'exec'), ns)
g = ns['g']; OUT = os.path.join(H, g.OUT); sc = bpy.context.scene; print('built', round(time.time() - T, 1))
if '--no-bake' not in sys.argv:
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False
    pr = bpy.context.preferences.addons['cycles'].preferences
    try: pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
    except Exception as e: print('cpu', e)
    w = bpy.data.worlds.new('ao'); sc.world = w; w.light_settings.distance = .9
    im = bpy.data.images.new('ao', 2048, 2048, float_buffer=False, is_data=True); im.generated_color = (1, 1, 1, 1)
    for m in bpy.data.materials:
        if m.use_nodes: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im if m.name == 'z_skin' else bpy.data.images.new('junk', 4, 4); m.node_tree.nodes.active = n
    for o in sc.objects: o.hide_render = o.name[:4] in ('Gear', 'Door', 'Blad', 'Spin', 'Glas', 'Cano', 'Pilo') or o.name == 'TailWheel'
    todo = [o for o in sc.objects if not o.hide_render and o.type == 'MESH' and 'z_skin' in [m.name for m in o.data.materials]]
    for i, o in enumerate(todo): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', margin=6, use_clear=i == 0)
    im.filepath_raw = os.path.join(OUT, 'ao.png'); im.file_format = 'PNG'; im.save(); print('baked', round(time.time() - T, 1))
nt = bpy.data.materials['z_skin'].node_tree; [nt.nodes.remove(n) for n in list(nt.nodes) if n.type in ('TEX_IMAGE', 'NORMAL_MAP', 'SEPARATE_COLOR')]
for m in bpy.data.materials:
    if m.use_nodes and m != bpy.data.materials['z_skin']: [m.node_tree.nodes.remove(n) for n in list(m.node_tree.nodes) if n.type == 'TEX_IMAGE']
for o in sc.objects: o.hide_render = False
dst = os.path.join(H, '../../flight-lab/assets/' + g.ID); os.makedirs(dst, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(dst, g.ID + '.glb'), export_format='GLB', export_extras=True, export_yup=True, export_texcoords=True, export_normals=True, export_apply=False, export_cameras=False, export_lights=False, use_active_scene=True); print('exported', round(time.time() - T, 1))
