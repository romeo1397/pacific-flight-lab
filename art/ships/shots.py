"""Blender -b --factory-startup -P shots.py -- <ship> [game|out] [tag] [views]: pictures of one ship for judging the model.
game: the GLB the game loads (flight-lab/assets/ships); out: the one bake.py has just written (art/ships/out). Pictures go to out/shot_<ship>_<tag><view>.png.
views: letters from VIEWS below, default all of them."""
import bpy, sys, os, math; from mathutils import Vector
H=os.path.dirname(os.path.abspath(__file__)); a=sys.argv[sys.argv.index('--')+1:]; sid=a[0]; src=a[1] if len(a)>1 else 'out'; tag=a[2] if len(a)>2 else ''; D=f'{H}/out' if src=='out' else f'{H}/../../flight-lab/assets/ships'
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=f'{D}/{sid}.glb'); sc=bpy.context.scene
ao=bpy.data.images.load(f'{D}/{sid}_ao.png' if src=='out' else f'{D}/{sid}_ao.webp'); ao.colorspace_settings.name='Non-Color'; deck=[f for f in (f'{D}/{sid}_deck.webp', f'{H}/../../flight-lab/assets/ships/{sid}_deck.webp') if os.path.exists(f)]; deck=bpy.data.images.load(deck[0]) if deck else None
for m in bpy.data.materials:
    if not m.use_nodes: continue
    nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value=.7; v=nt.nodes.new('ShaderNodeVertexColor'); v.layer_name='Color' if 'Color' in [c.name for o in bpy.data.objects if o.type=='MESH' for c in o.data.color_attributes] else 'Col'; x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; c=[i for i in x.inputs if i.type=='RGBA']; nt.links.new(v.outputs[0],c[0]); c[1].default_value=(1,1,1,1)
    if m.name.startswith('ship'): t=nt.nodes.new('ShaderNodeTexImage'); t.image=ao; k=nt.nodes.new('ShaderNodeMath'); k.operation='MULTIPLY_ADD'; k.inputs[1].default_value=.74 if src=='out' else 1; k.inputs[2].default_value=.30 if src=='out' else 0; nt.links.new(t.outputs[0],k.inputs[0]); nt.links.new(k.outputs[0],c[1])   # out/*.png is the raw bake: pack.py lifts it like this for the game
    if m.name.startswith('deck') and deck: t=nt.nodes.new('ShaderNodeTexImage'); t.image=deck; nt.links.new(t.outputs[0],c[1])   # the painted flight deck, as the game shows it (without the planks its shader adds)
    nt.links.new([o for o in x.outputs if o.type=='RGBA'][0],b.inputs['Base Color'])
L=max(o.dimensions.y for o in bpy.data.objects); bpy.ops.mesh.primitive_plane_add(size=3000); s=bpy.context.object; m=bpy.data.materials.new('sea'); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(.015,.05,.075,1); b.inputs['Roughness'].default_value=.25; s.data.materials.append(m)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.5,.65,.85,1); bg.inputs[1].default_value=.8; l=bpy.data.lights.new('s','SUN'); l.energy=3.6; l.angle=.01; o=bpy.data.objects.new('s',l); o.rotation_euler=(math.radians(50),0,math.radians(40)); sc.collection.objects.link(o)
c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); c.data.clip_end=5000; sc.collection.objects.link(c); sc.camera=c; sc.render.resolution_x=1500; sc.render.resolution_y=720; sc.view_settings.view_transform='AgX'
# camera place, what it looks at (both in ship lengths: x to starboard, y towards the bow, z up; 0 0 0 is amidships on the waterline), lens in mm
VIEWS=dict(a=((.62,.62,.20),(0,.02,.03),42), b=((-.40,-.10,.10),(0,.0,.05),30),            # whole ship from the starboard bow; port side amidships
  c=((.16,.52,.07),(0,.20,.06),50), d=((-.17,-.66,.09),(0,-.40,.02),50),                   # bridge and forecastle, close; the stern from the port quarter
  e=((.30,.08,.16),(0,.02,.04),55), f=((.02,.0,.75),(0,.0,0),30),                          # amidships from above the starboard beam; straight down
  g=((.10,.75,.04),(0,.30,.05),60), h=((-.34,.34,.30),(0,.05,.04),50))                     # low off the bow; the island / bridge from the port bow, from above
for k in (a[3] if len(a)>3 else 'abcdefgh'):
    p,t,f=VIEWS[k]; c.location=Vector(p)*L; c.rotation_euler=(Vector(t)*L-c.location).to_track_quat('-Z','Y').to_euler(); c.data.lens=f; sc.render.filepath=f'{H}/out/shot_{sid}_{tag}{k}.png'; bpy.ops.render.render(write_still=True)
