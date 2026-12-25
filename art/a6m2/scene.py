import bpy, math
from mathutils import Vector
sc = bpy.context.scene
def light():
    w = bpy.data.worlds.get('z_sky') or bpy.data.worlds.new('z_sky'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.50, .64, .82, 1); bg.inputs[1].default_value = .6
    L = bpy.data.lights.new('Sun', 'SUN'); L.energy = 3.4; L.angle = .02; o = bpy.data.objects.new('Sun', L); o.rotation_euler = (math.radians(48), math.radians(18), math.radians(150)); sc.collection.objects.link(o)
    c = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(c); sc.camera = c; c.data.clip_start = .05; sc.render.resolution_x = 1600; sc.render.resolution_y = 1000
def aim(p, t, l=50): c = sc.camera; c.location = Vector(p); c.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = l
