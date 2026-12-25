"""Blender -b --factory-startup -P lod.py -- <id>: a light copy for distant aircraft (gear up, one skin, a few thousand triangles)."""
import bpy, sys, os; k = sys.argv[-1]; H = os.path.dirname(os.path.abspath(__file__)); D = f"{os.environ.get('PLANES_DST') or H + '/../../flight-lab/assets'}/{k}"
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=f'{D}/{k}.glb'); drop = ('Gear', 'Door', 'TailW', 'Blades', 'Pilot', 'Crew', 'Cockpit', 'CanopyF', 'TurretF', 'RearG', 'Racks', 'SlatP', 'Engine', 'Spinner'); fixed = k == 'd3a1'
for o in list(bpy.data.objects):
    if o.type != 'MESH' or (o.name.startswith(drop) and not (fixed and o.name.startswith('Gear'))): bpy.data.objects.remove(o, do_unlink=True)
M = {n: bpy.data.materials.new('l_' + n) for n in ('skin', 'paint', 'dark')}
for o in bpy.data.objects:
    for s in o.material_slots: n = s.material.name; s.material = M['skin' if 'z_skin' in n else 'paint' if n.startswith(('z_paint', 'z_under')) else 'dark']
sw = [o for o in bpy.data.objects if o.name.startswith('Swing')]   # the outer wings of a swing wing stay loose pieces, each about its pin, so that the light copy can sweep them too
for o in bpy.data.objects: o.select_set(o not in sw); bpy.context.view_layer.objects.active = o if o not in sw else bpy.context.view_layer.objects.active
bpy.ops.object.join(); o = bpy.context.object; o.name = 'Lod'; n0 = len(o.data.polygons) + sum(len(q.data.polygons) for q in sw); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 3200/n0); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
for q in sw: bpy.context.view_layer.objects.active = q; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 3200/n0); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.export_scene.gltf(filepath=f'{D}/{k}_lod.glb', export_format='GLB', export_yup=True, export_normals=True, export_texcoords=True, export_cameras=False, export_lights=False, export_extras=False); print('LOD', k, n0, '->', len(o.data.polygons), os.path.getsize(f'{D}/{k}_lod.glb')//1000, 'kB')
