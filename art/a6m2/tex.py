"""Paints the A6M2 atlas: base colour, normal and ORM (occlusion / roughness / metal). Usage: python3 tex.py [size]"""
import sys, json, os, numpy as np, geom as g
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
N = int(sys.argv[1]) if len(sys.argv) > 1 else 4096; SS = 2; M = N * SS; K = M / g.SHEET; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), g.OUT); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7); mm = N / g.SHEET / 1000              # final pixels per millimetre
class Mask:
    def __init__(s): s.im = Image.new('L', (M, M), 0); s.d = ImageDraw.Draw(s.im)
    def px(s, isl, pts): X, Y = g.sheet(isl, np.array([p[0] for p in pts]), np.array([p[1] for p in pts])); return list(zip(X * K, Y * K))
    def line(s, isl, pts, w=.004, v=255): s.d.line(s.px(isl, pts), fill=v, width=max(1, round(w * K)), joint='curve')
    def poly(s, isl, pts, v=255): s.d.polygon(s.px(isl, pts), fill=v)
    def dots(s, isl, pts, r=.0018, v=255):
        for x, y in s.px(isl, pts): q = r * K; s.d.ellipse((x-q, y-q, x+q, y+q), fill=v)
    def get(s): return np.asarray(s.im.resize((N, N), Image.BOX), np.float32) / 255
def dens(p, step=.03):
    o = [p[0]]
    for a, b in zip(p[:-1], p[1:]): n = max(1, int(np.hypot(b[0]-a[0], b[1]-a[1]) / step)); o += [(a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n) for i in range(1, n+1)]
    return o
side = lambda p: [(s, -float(g.arc_of_z(s, z))) for s, z in dens(p)]           # side-view line (s, z) -> atlas
top = lambda p: [(s, -float(g.arc_of_x(s, x))) for s, x in dens(p)]            # top-view line (s, x) -> atlas
def ell(cx, cy, rx, ry, n=40): t = np.linspace(0, 2*np.pi, n); return list(zip(cx + rx*np.cos(t), cy + ry*np.sin(t)))
def rrect(x0, y0, x1, y1, r=.03):
    o = []
    for cx, cy, a in ((x1-r, y1-r, 0), (x0+r, y1-r, 90), (x0+r, y0+r, 180), (x1-r, y0+r, 270)): o += [(cx + r*np.cos(np.radians(a+k)), cy + r*np.sin(np.radians(a+k))) for k in range(0, 91, 15)]
    return o + o[:1]
ring = lambda s, z0=-9, z1=9: [(s, a) for a in np.linspace(-float(g.arc_of_z(s, min(z1, g.F_T(s) if s > 1.45 else 9))), -float(g.arc_of_z(s, max(z0, -9))), 40)]

groove, fine, rivet, fabric, islands = Mask(), Mask(), Mask(), Mask(), Mask()
for k, o in g.ISL.items(): islands.poly(k, [(o[2], o[4]), (o[3], o[4]), (o[3], o[5]), (o[2], o[5])])
def along(isl, p, off=.011, step=.024):     # a rivet row on both sides of a seam
    a = np.array(p, float); d = np.hypot(*np.diff(a, axis=0).T); L = np.concatenate([[0], np.cumsum(d)])
    if L[-1] < .08: return
    t = np.arange(step / 2, L[-1], step); x, y = np.interp(t, L, a[:, 0]), np.interp(t, L, a[:, 1]); i = np.clip(np.searchsorted(L, t) - 1, 0, len(d) - 1); n = np.stack([-(a[i+1]-a[i])[:, 1], (a[i+1]-a[i])[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    for sgn in ((1, -1) if off else (1,)): rivet.dots(isl, np.stack([x, y], 1) + sgn * off * n)
# ---- fuselage
seams = [ring(1.875), ring(2.57, z1=.53), ring(3.37, z1=.53), ring(4.5), ring(8.0, z0=.09, z1=.297), side([(8.0,.09),(8.18,-.24)]), side([(4.5,.327),(5.3,.30),(6,.255),(6.72,.205)]), side([(4.59,.577),(6,.46),(6.97,.377)]),
         side([(4.5,0),(8.06,-.04)]), side([(4.5,-.28),(5.2,-.27),(6.59,-.22),(6.59,-.35),(5.5,-.45),(4.7,-.495)]), side([(6.6,-.285),(8.13,-.175)]), side([(8.16,-.19),(8.45,-.178)]), side([(1.46,.525),(1.87,.53),(2.1,.53)]), side([(1.46,0),(1.875,0)]), side([(6.82,.461),(6.97,.377),(7.33,.28)]),
         side(rrect(2.105,.47,2.41,.675,.03)[:-1]+rrect(2.105,.47,2.41,.675,.03)[:1])]
detail = [side(ell(2.19,.545,.055,.022)), side(rrect(2.25,.288,2.37,.357,.033)), side(ell(2.28,.322,.018,.018)), side(rrect(3.66,.275,3.825,.345,.034)), side(ell(3.90,.45,.019,.019)), side(ell(3.90,.41,.008,.008)), side(ell(2.52,.50,.018,.018)), side(rrect(3.24,.46,3.33,.525,.01)),
          side([(s, .135+.148*np.sin(a)) for s, a in ((7.52+.89*np.cos(t), t) for t in np.linspace(0, 2*np.pi, 60))])]
cowl = [ring(.665), side([(.55,.115),(.65,.13),(1.235,.13)]), side([(.66,-.45),(1.235,-.45)])]
flapcuts = [side([(1.235,z),(1.45,z)]) for z in (.55,.44,.31,.18,.05,-.09,-.23,-.35,-.46)]
for isl in ('FR', 'FL'):
    for p in seams: groove.line(isl, p); along(isl, p)
    for p in detail: fine.line(isl, p, .003)
    for p in cowl: groove.line(isl, p); along(isl, p, .012, .05)
    groove.line(isl, ring(1.235), .006); groove.line(isl, ring(1.452), .010)
    for p in flapcuts: groove.line(isl, p, .007)
    for s in np.arange(2.05, 8.0, .34):       # frames under the skin
        if min(abs(s - np.array([2.57, 3.37, 4.5]))) > .06: along(isl, ring(s, z1=.52 if 2.5 < s < 4.2 else 9), 0, .03)
    for z in (-.42, -.14, .16, .43): along(isl, side([(1.95, z * .98), (4.45, z)]), 0, .04)
    for z in (-.33, -.12, .12, .36): along(isl, side([(4.55, z), (7.9, z * .45 + .02)]), 0, .04)
# ---- wings, both faces
PL = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'panel_lines.json')))
ailx = lambda p: all(g.ail_h(q[0]) - .012 < q[1] for q in p) and p[0][0] > 2.27
for isl in ('WT', 'WB'):
    for p in PL['wing']:
        if ailx(p): fabric.line(isl, p, .012); continue
        a = np.array(p); small = np.ptp(a[:, 0]) < .25 and np.ptp(a[:, 1]) < .16
        if isl == 'WB' and (small or (a[:, 0].max() < 2.1 and a[:, 1].max() < 2.52)): continue
        (fine if small else groove).line(isl, p, .003 if small else .004); (not small) and along(isl, p, .011, .024)
    for x in np.arange(.85, 5.7, .21): along(isl, [(x, float(g.W_LE(x)) + .05), (x, float(g.ail_h(x) if x > 2.27 else g.flp_h(x)) - .03)], 0, .028)
    X = np.linspace(2.27, g.TIP[0], 30); groove.line(isl, [(x, float(g.ail_h(x))) for x in X], .008)
    for x in (2.27, g.TIP[0]): groove.line(isl, [(x, float(g.ail_h(x))), (x, float(g.W_TE(x)))], .008)
    fl = [(x, float(g.flp_h(x))) for x in (.66, 1.5, 2.27)]; groove.line(isl, fl, .003 if isl == 'WT' else .008)
    groove.line(isl, [(.66, 3.69), (.66, 4.24)], .003 if isl == 'WT' else .008); isl == 'WT' and groove.line(isl, [(x, float(g.W_TE(x)) - .04) for x in (.7, 2.27)], .003)
for x in (2.42, 3.9): groove.poly('WT', [(x-.028, float(g.ail_h(x))-.03), (x+.028, float(g.ail_h(x))-.03), (x+.012, float(g.ail_h(x))+.1), (x-.012, float(g.ail_h(x))+.1)], 60)
for p in (rrect(1.86,2.62,2.02,2.98), rrect(1.86,3.0,2.02,3.17), rrect(2.75,2.62,2.95,2.9), rrect(4.3,2.65,4.42,2.8), ell(1.2,2.85,.05,.05), ell(1.2,3.05,.03,.03)): fine.line('WB', p, .003)
# ---- tail
for isl in ('ST', 'SB'):
    for p in PL['stab']:
        a = np.array(p)
        if a[:, 1].min() > g.EL_H: fabric.line(isl, p, .012)
        else: groove.line(isl, p); along(isl, p)
    groove.line(isl, [(.33, 7.752), (2.27, 7.752)], .009)
    for x in np.arange(.55, 2.1, .2): along(isl, [(x, float(g.S_LE(x)) + .04), (x, 7.73)], 0, .03)
V = lambda p: [(s, -z) for s, z in p]
for isl in ('VR', 'VL'):
    for p in ([(7.33,.53),(7.975,1.387)], [(7.04,.58),(7.33,.53),(7.33,.28)], [(7.54,1.22),(7.735,1.065)], [(7.33,.495),(8.112,.492)]): groove.line(isl, V(p)); along(isl, V(p))
    groove.line(isl, V([(8.12,.297),(8.106,1.387),(7.98,1.387),(7.98,1.66)]), .009); groove.line(isl, V([(8.11,.303),(8.84,.303)]), .009)
    for z in (.47,.695,.91,1.145,1.35): fabric.line(isl, V([(8.19, z), (float(g.N_TE(z)) - .03, z)]), .014)
    for z in (.42, .75, .95, 1.15, 1.3): along(isl, V([(float(g.N_LE(z)) + .05, z), (8.08, z)]), 0, .03)
G, Fi, Rv, Fa, Is = (m.get() for m in (groove, fine, rivet, fabric, islands)); print('lines done')

# ---- region masks and markings
def mask(isl_pts): m = Mask(); [m.poly(i, p) for i, p in isl_pts]; return m.get()
cowlM = mask([(i, [(.48,-.985),(1.452,-.985),(1.452,.925),(.48,.925)]) for i in ('FR','FL')])
X = np.linspace(2.275, g.TIP[0] - .005, 24); ailP = [(x, float(g.ail_h(x))+.004) for x in X] + [(x, 4.0) for x in X[::-1]]
fabM = mask([(i, ailP) for i in ('WT','WB')] + [(i, [(.33,7.757),(2.4,7.757),(2.4,8.15),(.33,8.15)]) for i in ('ST','SB')] + [(i, V([(8.115,.305),(8.86,.305),(8.86,1.68),(7.985,1.68),(7.985,1.39),(8.11,1.39)])) for i in ('VR','VL')])
A5 = g.ID == 'a6m5'; red, white, yellow = Mask(), Mask(), Mask(); wx, wr = (3.78, .50) if A5 else (4.15, .56)
red.poly('WT', ell(wx, 2.76, wr, wr, 160)); red.poly('WB', ell(wx, 2.76, wr, wr, 160))
for i in ('FR','FL'): red.poly(i, ell(5.02, -.03, .335, .335, 160)); A5 or red.poly(i, [(5.86,-.985),(6.16,-.985),(6.16,.925),(5.86,.925)])
if A5:      # Model 52: green over grey, white surrounds, yellow strips on the inner leading edges
    white.poly('WT', ell(wx, 2.76, wr + .075, wr + .075, 160)); [white.poly(i, ell(5.02, -.03, .41, .41, 160)) for i in ('FR','FL')]; X5 = np.linspace(.75, 2.9, 20); S5 = np.linspace(.48, 9.08, 120); bl = lambda s: .30 - .42*np.clip((s - 4.6)/3.9, 0, 1)
    for i in ('WT','WB'): yellow.poly(i, [(x, float(g.W_LE(x)) - .02) for x in X5] + [(x, float(g.W_LE(x)) + (.075 if i == 'WT' else .05)) for x in X5[::-1]])
    topM = mask([(i, [(g.ISL[i][2] - .02, g.ISL[i][4] - .015), (g.ISL[i][3] + .02, g.ISL[i][4] - .015), (g.ISL[i][3] + .02, g.ISL[i][5] + .015), (g.ISL[i][2] - .02, g.ISL[i][5] + .015)]) for i in ('WT','ST','VR','VL')] + [(i, [(s, -1.0) for s in S5] + [(s, float(bl(s))) for s in S5[::-1]]) for i in ('FR','FL')]); topM = nd.gaussian_filter(topM, 2.5*N/4096)
def text(isl, t, a, b, h, font, m, idx=0, flip=False, rot=0):   # centred at (a, b), letter height h in metres
    f = ImageFont.truetype(font, 200, index=idx); bb = f.getbbox(t); im = Image.new('L', (bb[2]-bb[0]+20, bb[3]-bb[1]+20), 0); ImageDraw.Draw(im).text((10-bb[0], 10-bb[1]), t, font=f, fill=255)
    s = h * K / (bb[3]-bb[1]); im = im.resize((max(1, round(im.width*s)), max(1, round(im.height*s))), Image.LANCZOS)
    if rot: im = im.rotate(rot, expand=True)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    (x, y), = m.px(isl, [(a, b)]); m.im.paste(255, (round(x-im.width/2), round(y-im.height/2)), im)
DIN = '/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf'; HIR = '/System/Library/Fonts/Hiragino Sans GB.ttc'; DIN = DIN if os.path.exists(DIN) else '/System/Library/Fonts/Helvetica.ttc'
for i, fl in (('VR', True), ('VL', False)): text(i, '653-117' if A5 else 'AI-101', 8.02, -.99, .20 if A5 else .235, DIN, white if A5 else red, flip=fl)
stencil = Mask()
for i, fl in (('FR', True), ('FL', False)): stencil.line(i, rrect(6.55, .02, 6.80, .13, .004), .003); [stencil.line(i, [(6.57, .035+.018*k), (6.57+.2*(.6+.4*((k*7) % 5)/5), .035+.018*k)], .004, 170) for k in range(5)]
walk = Mask(); walk.line('WT', [(.62, 3.56), (1.35, 3.50), (1.35, 2.52), (.62, 2.58)], .012)
Rd, St, Wk = red.get(), stencil.get(), walk.get(); Wh, Yl = white.get(), yellow.get(); print('markings done')

# ---- noise and dirt
def noise(cell, seed):                 # smooth value noise with cells of `cell` metres
    n = max(2, int(g.SHEET / cell)); r = np.random.default_rng(seed).random((n + 3, n + 3)).astype(np.float32); return np.asarray(Image.fromarray(r).resize((N, N), Image.BICUBIC))
n1, n2, n3, n4 = noise(.9, 1), noise(.18, 2), noise(.045, 3), noise(.012, 4)
lab, cnt = nd.label((G + Fa*0) < .25); tone = (rng.random(cnt + 1).astype(np.float32) - .5)[lab]; tone = nd.uniform_filter(tone, 3)
blur = lambda a, r: nd.gaussian_filter(a, r)
def streak(a, L, axis): n = int(L * N / g.SHEET); return nd.uniform_filter1d(a, n, axis=axis, origin=-(n // 2 - 1), mode='constant')     # smear downstream (+s)
sheetpx = lambda isl: tuple(int(v * N / g.SHEET) for v in (g.ISL[isl][0], g.ISL[isl][1], g.ISL[isl][0]+g.ISL[isl][3]-g.ISL[isl][2], g.ISL[isl][1]+g.ISL[isl][5]-g.ISL[isl][4]))
horiz = np.zeros((N, N), bool)
for i in ('FR','FL','VR','VL'): x0, y0, x1, y1 = sheetpx(i); horiz[y0:y1, x0:x1] = True
flow = np.where(horiz, streak(np.maximum(G, Fi), .16, 1), streak(np.maximum(G, Fi), .16, 0))
grime = np.clip(blur(G, 5*N/4096) * 1.5 + blur(G, 1.2*N/4096) * .5, 0, 1); streaks = np.clip(flow * 2.2, 0, 1) * np.clip(n3 * 1.7 - .55, 0, 1)
# exhaust soot behind the stacks, on the fuselage flank and across the wing root
soot = np.zeros((N, N), np.float32)
for i in ('FR','FL'):
    x0, y0, x1, y1 = sheetpx(i); s = .48 + (np.arange(x1-x0) + .5) * g.SHEET / N; b = -.985 + (np.arange(y1-y0) + .5) * g.SHEET / N; S, B = np.meshgrid(s, b); d = np.clip((S - 1.42) / 3.6, 0, 1); c = .60 + .02*d; w = .05 + .22*d**.7
    soot[y0:y1, x0:x1] = np.where(S > 1.42, np.exp(-((B - c) / w)**2) * (1 - d)**1.5, 0)
x0, y0, x1, y1 = sheetpx('WB'); xx = .28 + (np.arange(x1-x0)+.5)*g.SHEET/N; ss = 1.60 + (np.arange(y1-y0)+.5)*g.SHEET/N; XX, SSS = np.meshgrid(xx, ss); soot[y0:y1, x0:x1] = np.exp(-((XX - .42) / (.05 + .10*np.clip((SSS-1.6)/2.6, 0, 1)))**2) * np.clip(1.2 - (SSS-1.6)/3, 0, 1)
soot *= .55 + .7 * streak(n3, .3, 1) * 1.0
# paint chips: wing root walkway, leading edges, cowl seams
edge = np.zeros((N, N), np.float32); x0, y0, x1, y1 = sheetpx('WT'); ss = 1.68 + (np.arange(y1-y0)+.5)*g.SHEET/N; XX, SSS = np.meshgrid(xx[:x1-x0], ss)
le = g.W_LE(XX[0])[None, :]; edge[y0:y1, x0:x1] = np.exp(-np.clip(SSS - le, 0, 9) / .008) * .30 + np.exp(-((XX - .72)/.38)**2 - ((SSS - 3.1)/.70)**2) * .27
edge += blur(G * cowlM, 3*N/4096) * .22 - .10 * cowlM + blur(G, 2*N/4096) * .10
chip = np.clip((edge + (n4 - .5) * .95 + (n3 - .5) * .35 - .56) * 9, 0, 1) * Is

# ---- compose
rgb = lambda h: np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255
def lay(c, col, a): return c * (1 - a[..., None]) + rgb(col) * a[..., None]
C = np.ones((N, N, 3), np.float32) * rgb('a9a996'); C = lay(C, 'b3b3a6', fabM)
if A5: C = lay(C, '2b4232', topM); C = lay(C, '30483a', topM * fabM)
C = lay(C, '1b1e24', cowlM)
C *= (1 + (n1 - .5) * .07 + tone * .055 + (n2 - .5) * .035 + (n4 - .5) * .025)[..., None]
if A5: C = lay(C, 'd6d4c8', Wh * .95); C = lay(C, 'd39a22', Yl * .95 * (1 - cowlM))
C = lay(C, 'a02a20', Rd * (.97 - .10 * n2)); C = lay(C, '8f2a22', St * .8); C = lay(C, '8f2a22', Wk * .75)
dark = 1 - .30 * grime * (1 - cowlM * .6) - .16 * streaks - .55 * np.clip(G * 1.15, 0, 1) - .40 * Fi - .16 * Rv - .05 * Fa; C *= np.clip(dark, .15, 1)[..., None]
C = lay(C, '24211d', np.clip(soot * .75, 0, .8) * (1 - cowlM)); C = lay(C, 'b9bbb8', chip * (1 - fabM) * .9)
rough = np.clip(.43 + .20 * fabM - .06 * cowlM + .12 * grime + .28 * soot + (n3 - .5) * .10 + (n1 - .5) * .08 + .10 * Rv + .04 * Rd - .10 * chip, .2, .95); metal = chip * (1 - fabM) * .9
# height in millimetres -> tangent-space normal
wav = blur(rng.standard_normal((N, N)).astype(np.float32), 26 * N / 4096) * 26 * N / 4096 * 3.5
ribs = blur(np.clip(Fa, 0, 1), 7 * N / 4096)
H = -.75 * G - .35 * Fi - .22 * Rv + 2.6 * ribs * fabM + .30 * wav * (1 - fabM) * Is + .02 * (n4 - .5)
gx = nd.sobel(H, 1) / 8 * mm; gy = -nd.sobel(H, 0) / 8 * mm; k = 1.6; nrm = np.stack([-gx * k, -gy * k, np.ones_like(gx)], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
Image.fromarray(u8(C)).save(f'{OUT}/base.png'); Image.fromarray(u8(nrm * .5 + .5)).save(f'{OUT}/normal.png'); Image.fromarray(u8(np.stack([np.ones_like(rough), rough, metal], -1))).save(f'{OUT}/orm.png'); print('saved', N, 'panels', cnt, 'normal max tilt', round(float(np.degrees(np.arccos(nrm[..., 2].min()))), 1))
