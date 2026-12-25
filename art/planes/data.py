"""python3 data.py: collects what the game needs to know about each aircraft model (wheels, eye point, racks, collision boxes) into flight-lab/src/models.js.
Boxes use game axes: x right, y up, z aft, metres from the model origin. The Zero's come from its own drawing data in art/a6m2/geom.py."""
import json, os, sys, types, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import hitbox, spec, importlib.util
q = importlib.util.spec_from_file_location('zero', H + '/../a6m2/geom.py'); z = importlib.util.module_from_spec(q); q.loader.exec_module(z)
S0 = 2.5; zd = dict(lip=.55, cowl=1.45, cock=(2.17, 4.4, 2.6), crew=[(3.1, .78)], wing=[(0, 1.665, 4.36)], ail=(2.27, 5.49), flap=(.66, 2.27), sz=(.14, .15), elev=(.33, 2.27, 7.752), rud=(.305, 1.63, 8.112), gear=dict(wheel=(1.95, 1.75, -1.44), r=.30))
R = lambda f, g: (lambda s: np.where(np.asarray(s) < 1.42, f(np.maximum(s, .5)), g(s)))
zero = types.SimpleNamespace(id='a6m2', d=zd, S0=S0, L=9.06, half=6.0, sh=2.338, Wf=R(z.C_R, z.F_W), T=R(z.C_R, z.F_T), Bf=R(lambda s: -z.C_R(s), z.F_B), WB=z.W_B, WT=z.W_T, LE=z.W_LE, TE=z.W_TE, SL=z.S_LE, ST=z.S_TE, FL=z.N_LE, FT=z.N_TE)
def racks(g, S0, x): # where stores hang: under the belly near the balance point, under the wing outside the wheels
    s = float(g.LE(x) + .42*(g.TE(x) - g.LE(x))); return dict(belly=[0, round(float(g.Bf(S0 + .1)), 3), .1], wing=[x, round(float(g.WB(x)), 3), round(s - S0, 3)])
out = {'a6m2': dict(wheels=[[1.75, -1.72, -.55], [0, -.40, 6.06]], eye=[0, .80, .60], hub=[0, 0, -2.1], racks=racks(zero, S0, 2.75), hit=hitbox.boxes(zero))}
os.environ['ZERO'] = 'a6m5'; q = importlib.util.spec_from_file_location('zero5', H + '/../a6m2/geom.py'); z5 = importlib.util.module_from_spec(q); q.loader.exec_module(z5); del os.environ['ZERO']      # the Model 52: the same drawing with clipped tips
zero5 = types.SimpleNamespace(**dict(vars(zero), id='a6m5', d=dict(zd, ail=(2.27, z5.TIP[0])), half=5.5, WB=z5.W_B, WT=z5.W_T, LE=z5.W_LE, TE=z5.W_TE)); out['a6m5'] = dict(out['a6m2'], racks=racks(zero5, S0, 2.75), hit=hitbox.boxes(zero5))
for k, x in (('f4f3', 2.7), ('sbd3', 2.55), ('d3a1', 4.75), ('tbf1', 0), ('b5n2', 0), ('f6f3', 1.25), ('f8f1', 2.75), ('d4y1', 0), ('ohka', 0), ('f4u1d', 1.25), ('mig21', 1.55), ('f14a', 2.75), ('g4m1', 0), ('b25c', 0), ('b17f', 0), ('lancaster', 0), ('b29', 0)):
    i = json.load(open(f'{H}/out/{k}/info.json')); g = spec.Plane(k); i.pop('id'); i['hit'] = hitbox.boxes(g); i['racks'] = racks(g, g.S0, x or 1.0); out[k] = i
KIN = dict(f4f4='f4f3', sbd5='sbd3', tbm3='tbf1', d3a2='d3a1', b5n1='b5n2', a6m3='a6m2', f6f5='f6f3', d4y2='d4y1') # types that fly in another type's model (flight-lab/src/aircraft.js: model)
open(H + '/../../flight-lab/src/models.js', 'w').write('// Made by art/planes/data.py - do not edit by hand. Metres; x right, y up, z aft of the model origin. roll = tilt of a wing box in degrees (positive: right wing tip up).\nexport const MODELS = {\n' + ''.join(f"  {k}: {json.dumps(v, separators=(',', ':'))},\n" for k, v in out.items()) + '};\n// types that fly in another type\'s model\nfor (const [a, b] of Object.entries(' + json.dumps(KIN, separators=(',', ':')) + ')) MODELS[a] = MODELS[b];\n')
for k, v in out.items(): print(k, len(v['hit']), v['racks'], [b for b in v['hit'] if b['part'] in ('engine', 'wing_right_mid')])
