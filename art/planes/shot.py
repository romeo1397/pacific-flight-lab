import bpy, sys, os, math; from mathutils import Vector
H=os.path.dirname(os.path.abspath(__file__)); a=sys.argv[sys.argv.index('--')+1:]; k=a[0]
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=f"{os.environ.get('PLANES_DST') or H + '/../../flight-lab/assets'}/{k}/{k}.glb"); sc=bpy.context.scene
for m in bpy.data.materials:
    if m.name.startswith('z_skin'):
        nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{H}/out/{k}/base.png'); nt.links.new(t.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.5
        n=nt.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load(f'{H}/out/{k}/normal.png'); n.image.colorspace_settings.name='Non-Color'; q=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0],q.inputs['Color']); nt.links.new(q.outputs[0],b.inputs['Normal']); r=nt.nodes.new('ShaderNodeTexImage'); r.image=bpy.data.images.load(f'{H}/out/{k}/orm.png'); r.image.colorspace_settings.name='Non-Color'; e=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(r.outputs[0],e.inputs[0]); nt.links.new(e.outputs[1],b.inputs['Roughness']); nt.links.new(e.outputs[2],b.inputs['Metallic'])
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.55,.68,.85,1); bg.inputs[1].default_value=.9; l=bpy.data.lights.new('s','SUN'); l.energy=3.2; o=bpy.data.objects.new('s',l); o.rotation_euler=(math.radians(45),0,math.radians(35)); sc.collection.objects.link(o)
c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera=c; sc.render.resolution_x=900; sc.render.resolution_y=600; sc.view_settings.view_transform='AgX'
for i,(p,t,f) in enumerate([((9,10,4.2),(0,-1,0),42),((-7,-13,5),(0,-1.2,0),42),((8,7,-6),(0,-1,0),42),((3.6,4.2,2.2),(0,.3,.35),45)]):
    s={'tbf1':1.25,'ohka':.6,'mig21':1.3,'f14a':1.9,'g4m1':2.05,'b25c':1.75,'b17f':2.6,'lancaster':2.6,'b29':3.5}.get(k,1); c.location=Vector(p)*s; c.rotation_euler=(Vector(t)*s-c.location).to_track_quat('-Z','Y').to_euler(); c.data.lens=f; sc.render.filepath=f'{H}/out/{k}/s{i}.png'; bpy.ops.render.render(write_still=True)
