"""Paints one aircraft: base colour, normal and ORM. python3 tex.py <id> [size]. Panel lines come from the three-view where there is one."""
import sys, json, os, numpy as np; from PIL import Image, ImageDraw, ImageFont; from scipy import ndimage as nd
import spec, wear; H = os.path.dirname(os.path.abspath(__file__)); ID = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 4096; g = spec.Plane(ID); D = g.d; M = N*2; K = M/g.SHEET; OUT = f'{H}/out/{ID}'; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(7); mm = N/g.SHEET/1000; US = D['nation'] == 'us'; SU = D['nation'] == 'su'
class Mask:
    def __init__(s): s.im = Image.new('L', (M, M), 0); s.d = ImageDraw.Draw(s.im)
    def px(s, i, p): p = np.asarray(p, float); o = g.ISL[i]; X, Y = g.sheet(i, np.clip(p[:, 0], o[2], o[3]), np.clip(p[:, 1], o[4], o[5])); return list(zip(X*K, Y*K))
    def line(s, i, p, w=.004, v=255): s.d.line(s.px(i, p), fill=v, width=max(1, round(w*K)), joint='curve')
    def poly(s, i, p, v=255): s.d.polygon(s.px(i, p), fill=v)
    def dots(s, i, p, r=.0018, v=255):
        q = r*K
        for x, y in s.px(i, p): s.d.ellipse((x-q, y-q, x+q, y+q), fill=v)
    def get(s): return np.asarray(s.im.resize((N, N), Image.BOX), np.float32)/255
def dens(p, step=.03):
    o = [tuple(p[0])]
    for a, b in zip(p[:-1], p[1:]): n = max(1, int(np.hypot(b[0]-a[0], b[1]-a[1])/step)); o += [(a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n) for i in range(1, n+1)]
    return o
side = lambda p: [(s, -g.arc_z(s, z)) for s, z in dens(p)]; ell = lambda x, y, a, b, n=60: [(x + a*np.cos(t), y + b*np.sin(t)) for t in np.linspace(0, 2*np.pi, n)]
def rrect(x0, y0, x1, y1, r=.03): o = [(cx + r*np.cos(np.radians(a+k)), cy + r*np.sin(np.radians(a+k))) for cx, cy, a in ((x1-r, y1-r, 0), (x0+r, y1-r, 90), (x0+r, y0+r, 180), (x1-r, y0+r, 270)) for k in range(0, 91, 15)]; return o + o[:1]
def ring(s, z0=-9, z1=9): i = g.row(s); return [(s, a) for a in np.linspace(-min(g.A[i].max(), g.arc_z(s, z1)), -max(g.A[i].min(), g.arc_z(s, z0)), 50)]
def inside(P, poly): # points in polygon
    P = np.asarray(P); r = np.zeros(len(P), bool); q = np.asarray(poly, float)
    for a, b in zip(q, np.roll(q, -1, 0)): c = (a[1] > P[:, 1]) != (b[1] > P[:, 1]); r ^= c & (P[:, 0] < (b[0]-a[0])*(P[:, 1]-a[1])/(b[1]-a[1] + 1e-12) + a[0])
    return r
def runs(P, ok): # split a line where points are rejected
    o, c = [], []
    for p, k in zip(P, ok):
        if k: c.append(p)
        elif len(c) > 1: o.append(c); c = []
        else: c = []
    return o + ([c] if len(c) > 1 else [])
groove, fine, rivet, fabric, islands, holes = (Mask() for _ in range(6)); [islands.poly(k, [(o[2], o[4]), (o[3], o[4]), (o[3], o[5]), (o[2], o[5])]) for k, o in g.ISL.items()]
def along(i, p, off=.011, step=.024):
    a = np.array(p, float); d = np.hypot(*np.diff(a, axis=0).T); L = np.r_[0, np.cumsum(d)]
    if L[-1] < .1: return
    t = np.arange(step/2, L[-1], step); x, y = np.interp(t, L, a[:, 0]), np.interp(t, L, a[:, 1]); j = np.clip(np.searchsorted(L, t) - 1, 0, len(d) - 1); n = np.stack([-(a[j+1]-a[j])[:, 1], (a[j+1]-a[j])[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    for q in ((1, -1) if off else (1,)): rivet.dots(i, np.stack([x, y], 1) + q*off*n)
V = lambda p: [(s, -z) for s, z in p]; ailh = lambda x: g.hinge('ail', x); flph = (lambda x: g.hinge('flap', x)) if D.get('flap') else (lambda x: g.TE(x) - .1); eh = D['elev'][2]; rh = D['rud'][2]; a0, a1 = D['ail'][:2]; f0, f1 = D['flap'][:2] if D.get('flap') else (a0, a0); z0r, z1r = D['rud'][:2]
SF, WF, SV = [], [], []                                                   # lines for the fuselage sides, wings and tail
if D['draw']:
    J = json.load(open(f'{H}/ref/{D["draw"]}.json'))
    for w, p in J['side']:
        a = np.array(dens(p, .02)); hull = np.array([D['lip'] < s < g.L - .02 and g.Bf(s) + .012 < z < g.T(s) - .012 for s, z in a]); ex = np.zeros(len(a), bool)
        for q in D['excl']: ex |= inside(a, q)
        SF += [(w, r) for r in runs(a.tolist(), hull & ~ex)]; fin = np.array([g.f0 < z < g.f1 and float(g.FL(z)) + .02 < s < float(g.FT(z)) - .015 and z > float(g.T(s)) - .01 for s, z in a]); SV += [(w, r) for r in runs(a.tolist(), fin & ~ex)]
    for w, p in J['plan']:
        a = np.array(dens([(q[1], q[0]) for q in p], .02)); ok = np.array([.35 < x < g.half - .02 and float(g.LE(x)) + .015 < s < float(g.TE(x)) - .012 for x, s in a]); WF += [(w, r) for r in runs(a.tolist(), ok & (a[:, 0] > float(g.Wf(3)) + .04))]
        ok = np.array([.2 < x < g.sh - .02 and float(g.SL(x)) + .015 < s < float(g.ST(x)) - .012 for x, s in a]); SV += [('stab', r) for r in runs(a.tolist(), ok)]
else:                                                                     # no drawing: plausible frames, ribs and spars
    SF = [(1, dens([(s, -9), (s, 9)], .5)) for s in ()]; X = np.linspace(.7, g.half - .5, 30); WF = [(1, [(x, float(g.LE(x)) + k*float(g.TE(x) - g.LE(x))) for x in X]) for k in (.13, .33, .60)] + [(1, [(x, float(g.LE(x)) + .02), (x, float(ailh(x) if x > a0 else flph(x)) - .02)]) for x in D.get('ribs', (1.02, 1.75, 2.62, 3.5, 4.5, 5.6, 6.6))] + [(.3, rrect(x, y, x + .16, y + .12)) for x, y in D.get('hatches', ((1.3, 3.2), (3.1, 3.3), (5.1, 3.1)))]
isfab = lambda a, s: False
for i in ('FR', 'FL'):
    for w, r in SF:
        q = [(s, -g.arc_z(s, z)) for s, z in r]; small = max(np.ptp(np.array(q), axis=0)) < .30; (fine if small else groove).line(i, q, .003 if small else .0042); small or along(i, q)
    for s in np.arange(D['cowl'] + .42, g.L - .5, .42 if D['draw'] else .55): along(i, ring(s), 0, .032); D['draw'] or (D.get('jet') and round((s - D['cowl'])/.55) % 2) or groove.line(i, ring(s))
    for z in (-.42, -.12, .18): along(i, side([(D['cowl'] + .3, z*.95), (g.L*.55, z), (g.L - .7, z*.35 + .06)]), 0, .036)
    D['draw'] or [groove.line(i, side([(D['cowl'] + .1, z), (g.L*.6, z*.9), (g.L - .7, z*.4 + .05)])) for z in (-.33, .22)]
    if D.get('solid') or D.get('jet'): [(groove.line(i, ring(s)), along(i, ring(s), .011, .03)) for s in (D['cowl'], *D.get('rings', ()))]; continue
    groove.line(i, ring(D['cowl']), .010); [groove.line(i, side([(D['cowl'] - .24, z), (D['cowl'], z)]), .007) for z in np.linspace(-.55, .6, 9)]; groove.line(i, ring(D['cowl'] - .24), .006)
for i in ('WT', 'WB'):
    for w, r in WF:
        a = np.array(r); m = a.mean(0); fab = a0 < m[0] < a1 and m[1] > ailh(m[0]) + .02; circ = len(a) > 8 and max(np.ptp(a, axis=0)) < .16 and np.hypot(*(a[0] - a[-1])) < .03
        if fab: fabric.line(i, r, .012); continue
        if circ and D.get('brakes') and m[0] < f1 and m[1] > flph(m[0]): holes.poly(i, r); continue
        small = max(np.ptp(a, axis=0)) < .24
        if i == 'WB' and small: continue
        (fine if small else groove).line(i, r, .003 if small else .0042); small or along(i, r)
    for x in np.arange(.9, g.half - .35, .23): along(i, [(x, float(g.LE(x)) + .05), (x, float(ailh(x) if a0 < x < a1 else flph(x) if x < f1 else g.TE(x) - .1) - .03)], 0, .028)
    for k in (.10, .30, .55): along(i, [(x, float(g.LE(x)) + k*float(g.TE(x) - g.LE(x))) for x in np.linspace(.7, g.half - .4, 40)], 0, .03)
    X = np.linspace(a0, a1, 30); groove.line(i, [(x, float(ailh(x))) for x in X], .009); [groove.line(i, [(x, float(ailh(x))), (x, float(g.TE(x)))], .008) for x in (a0, a1)]
    for x in np.arange(a0 + .2, a1 - .05, .27): fabric.line(i, [(x, float(ailh(x)) + .06), (x, float(g.TE(x)) - .02)], .012)
    if not D.get('flap'): continue
    X = np.linspace(f0, f1, 20); q = .008 if i == 'WB' or D.get('brakes') else .004; groove.line(i, [(x, float(flph(x))) for x in X], q); [groove.line(i, [(x, float(flph(x))), (x, float(g.TE(x)))], q) for x in (f0, f1)]
for i in ('ST', 'SB'):
    for w, r in SV:
        if w == 'stab' and np.mean([q[1] for q in r]) < eh: groove.line(i, r); along(i, r)
    if D.get('slab'): [along(i, [(x, float(g.SL(x)) + k*float(g.ST(x) - g.SL(x))) for x in np.linspace(D['elev'][0] + .1, g.sh - .15, 20)], 0, .03) for k in (.2, .5, .8)]; continue   # a tailplane in one piece: no hinge line
    groove.line(i, [(D['elev'][0], eh), (D['elev'][1], eh)], .009)
    for x in np.arange(D['elev'][0] + .2, D['elev'][1], .22): along(i, [(x, float(g.SL(x)) + .05), (x, eh - .04)], 0, .03); fabric.line(i, [(x, eh + .06), (x, float(g.ST(x)) - .02)], .013)
for i in ('VR', 'VL'):
    for w, r in SV:
        if w != 'stab' and np.mean([q[0] for q in r]) < rh - .03: groove.line(i, V(r)); along(i, V(r))
    groove.line(i, V([(rh, z0r), (rh, z1r)]), .010)
    for z in np.arange(max(z0r, .55) + .12, z1r - .1, .2): fabric.line(i, V([(rh + .07, z), (float(g.FT(z)) - .03, z)]), .014); float(g.FL(z)) < rh - .3 and along(i, V([(max(float(g.FL(z)) + .05, float(g.L)*.8), z), (rh - .04, z)]), 0, .03)
if 'NA' in g.ISL: # the nacelles: the cowl's rear edge and its flaps, rings and seams behind it. Its island: a = distance aft of the lip, b = the way round (0 = the side, up = positive)
    E = D['engines']; cw = E[0]['cowl']; r = E[0]['r']; Ln = max(e['end'] - e['lip'] for e in E); hb = np.pi*r/2; nring = lambda a: [(a, v) for v in np.linspace(-hb, hb, 40)]
    groove.line('NA', nring(cw), .012); groove.line('NA', nring(cw - .28), .006); groove.line('NA', nring(.12), .005); [groove.line('NA', [(cw - .28, v), (cw, v)], .006) for v in np.linspace(-hb, hb, 15)]
    for a in np.arange(cw + .7, Ln - .4, .8): groove.line('NA', nring(a)); along('NA', nring(a))
    for v in (-.75*r, 0, .75*r): groove.line('NA', [(cw + .05, v), (Ln - .3, v*.5)]); along('NA', [(cw + .05, v), (Ln - .3, v*.5)], 0, .034)
    for a in np.arange(.3, cw - .3, .3): along('NA', nring(a), 0, .034)
if D.get('fine'): groove, fine, rivet, fabric, holes = (Mask() for _ in range(5)); wear.lines(globals())   # the second pass draws its own seams (wear.py)
wins = Mask()
for a, z0, c, z1 in D.get('windows', ()): # panes in the fuselage sides: painted, not cut
    for i in ('FR', 'FL'): q = side(rrect(a, z0, c, z1, .05)); wins.poly(i, q); groove.line(i, q, .008)
G, Fi, Rv, Fa, Is, Ho = (m.get() for m in (groove, fine, rivet, fabric, islands, holes))
if D.get('metalctl'): Fa = Fa*0   # metal on the control surfaces: no fabric ribs
# ---- colour regions
def mask(l): m = Mask(); [m.poly(i, p) for i, p in l]; return m.get()
xs = np.linspace(D['lip'] - .03, g.L + .03, 200); fabM = 0 if D.get('metalctl') else mask([(i, [(x, float(ailh(x)) + .005) for x in np.linspace(a0, a1, 24)] + [(a1, 9), (a0, 9)]) for i in ('WT', 'WB')] + [(i, [(D['elev'][0], eh + .005), (D['elev'][1], eh + .005), (D['elev'][1], 99), (D['elev'][0], 99)]) for i in ('ST', 'SB')] + [(i, V([(rh + .004, z0r), (99, z0r), (99, z1r), (rh + .004, z1r)])) for i in ('VR', 'VL')])
line = D.get('line', {'f4f3': -.34, 'sbd3': -.36, 'tbf1': -.62, 'b5n2': -.30}.get(ID)); wave = lambda s: line*(1 - .75*np.clip((s - .5*g.L)/(.5*g.L), 0, 1)) + .05*np.sin(s*2.1) + .03*np.sin(s*5.3 + 1)      # upper colour ends here on the fuselage side
under = mask([('WB', [(-9, -9), (99, -9), (99, 99), (-9, 99)]), ('SB', [(-9, -9), (99, -9), (99, 99), (-9, 99)])] + ([(i, [(s, -g.arc_z(s, wave(s))) for s in xs] + [(xs[-1], 9), (xs[0], 9)]) for i in ('FR', 'FL')] if line is not None else []) + ([('NA', [(-9, -99), (99, -99), (99, -.3*D['engines'][0]['r']), (-9, -.3*D['engines'][0]['r'])])] if 'NA' in g.ISL and D['under'] != D['top'] else [])); under = nd.gaussian_filter(under, 14*N/4096)
cow = mask([(i, [(0, -9), (D['cowl'], -9), (D['cowl'], 9), (0, 9)]) for i in ('FR', 'FL')]) if D.get('cowlcol') else np.zeros((N, N), np.float32); glare = mask([(i, [(D['cowl'], -9), (D['cock'][0] + .3, -9), (D['cock'][0] + .3, -g.arc_x(2.2, .40)), (D['cowl'], -g.arc_x(1.6, .30))]) for i in ('FR', 'FL')]) if D.get('cowlcol') else 0*cow
blue, white, red, ink, pink = (Mask() for _ in range(5)); mk = D['marks']; ONS = (US or mk.get('numside')) and not D.get('numfin'); yel = Mask()      # numfin: an army serial on the fin, numcol 'yellow'. ONS: the number stands on the fuselage side, not on the fin
def blossom(i, x, y, r): # cherry blossom: five petals with a notch in the tip of each, a small dark heart
    for k in range(5): c, s_ = np.cos(np.radians(72*k)), np.sin(np.radians(72*k)); pink.poly(i, [(x + r*(u*c - v*s_), y - r*(u*s_ + v*c)) for u, v in ((0, .12), (.20, .30), (.31, .55), (.28, .80), (.17, .95), (.07, 1), (0, .85), (-.07, 1), (-.17, .95), (-.28, .80), (-.31, .55), (-.20, .30))])
    red.poly(i, ell(x, y, r*.13, r*.13, 24))
UK = D['nation'] == 'uk'; ylw = Mask()   # RAF: red in blue on top of a night bomber's wings (nothing below), red, white, blue and a thin yellow ring on the fuselage, a flash on the fins (marks 'flash': s0, s1, z0, z1)
def roundel(i, x, y, r, c1): (ylw.poly(i, ell(x, y, r, r, 120)), blue.poly(i, ell(x, y, r*8/9, r*8/9, 120)), white.poly(i, ell(x, y, r*4/9, r*4/9, 90)), red.poly(i, ell(x, y, r*3/9, r*3/9, 90))) if c1 else (blue.poly(i, ell(x, y, r, r, 120)), red.poly(i, ell(x, y, r*.4, r*.4, 90)))
def star(i, x, y, r, up):
    if mk.get('bars'): [white.poly(i, [(x + q*r*.90, y - r*.309), (x + q*r*2., y - r*.309), (x + q*r*2., y + r*.191), (x + q*r*.90, y + r*.191)]) for q in (1, -1)]; return white.poly(i, [(x + (r if k % 2 == 0 else r*.382)*np.sin(q), y - (r if k % 2 == 0 else r*.382)*np.cos(q)) for k, q in enumerate(np.radians(np.arange(10)*36))])   # late war on sea blue: only the white of the star and its bars
    if D.get('jet'): [(blue.poly(i, [(x + q*r*.9, y - r*.31), (x + q*r*2.12, y - r*.31), (x + q*r*2.12, y + r*.31), (x + q*r*.9, y + r*.31)]), white.poly(i, [(x + q*r*.9, y - r*.25), (x + q*r*2.06, y - r*.25), (x + q*r*2.06, y + r*.25), (x + q*r*.9, y + r*.25)]), red.poly(i, [(x + q*r*.99, y - r*.083), (x + q*r*2.06, y - r*.083), (x + q*r*2.06, y + r*.083), (x + q*r*.99, y + r*.083)])) for q in (1, -1)]   # the bars with their red stripe that the star has had since 1947
    blue.poly(i, ell(x, y, r, r, 120)); a = np.radians(np.arange(10)*36 + (0 if up is None else up)); white.poly(i, [(x + (r if k % 2 == 0 else r*.382)*np.sin(q), y - (r if k % 2 == 0 else r*.382)*np.cos(q)) for k, q in enumerate(a)])
def rstar(i, x, y, r): [m_.poly(i, [(x + (r*k if j % 2 == 0 else r*k*.382)*np.sin(q), y - (r*k if j % 2 == 0 else r*k*.382)*np.cos(q)) for j, q in enumerate(np.radians(np.arange(10)*36))]) for m_, k in ((white, 1.), (red, .82))]   # a red star with a white edge
for i in (('WT',) if UK else ('WT', 'WB')) if mk.get('wing') else (): roundel(i, *mk['wing'], False) if UK else star(i, *mk['wing'], 0) if US else rstar(i, *mk['wing']) if SU else red.poly(i, ell(*mk['wing'], mk['wing'][2], 160))
for i in ('VR', 'VL') if mk.get('fin') else (): s, z, r = mk['fin']; rstar(i, s, -z, r) if SU else star(i, s, -z, r, 0)
for i in ('FR', 'FL') if mk.get('side') else ():
    s, z, r = mk['side']; a = -g.arc_z(s, z); roundel(i, s, a, r, True) if UK else star(i, s, a, r, 0) if US else red.poly(i, ell(s, a, r, r, 160)); US or UK or red.poly(i, [(s + .78, -9), (s + 1.0, -9), (s + 1.0, 9), (s + .78, 9)]) if ID != 'b5n2' and D.get('band', True) else None
for i in ('VR', 'VL') if mk.get('flash') else (): s0, s1, z0, z1 = mk['flash']; w = (s1 - s0)/24; [m_.poly(i, [(a_, -z0), (b_, -z0), (b_, -z1), (a_, -z1)]) for m_, a_, b_ in ((red, s0, s0 + 11*w), (white, s0 + 11*w, s0 + 13*w), (blue, s0 + 13*w, s1))]
FONT = '/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf'; FONT = FONT if os.path.exists(FONT) else '/System/Library/Fonts/Helvetica.ttc'
for i in ('FR', 'FL') if mk.get('blossom') else (): s, z, r = mk['blossom']; blossom(i, s, -g.arc_z(s, z), r)
def text(i, t, a, b, h, m, flip):
    f = ImageFont.truetype(FONT, 200); bb = f.getbbox(t); im = Image.new('L', (bb[2]-bb[0]+20, bb[3]-bb[1]+20), 0); ImageDraw.Draw(im).text((10-bb[0], 10-bb[1]), t, font=f, fill=255); s = h*K/(bb[3]-bb[1]); im = im.resize((round(im.width*s), round(im.height*s)), Image.LANCZOS); im = im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im; (x, y), = m.px(i, [(a, b)]); m.im.paste(255, (round(x-im.width/2), round(y-im.height/2)), im)
s, z, h = mk['num']
for i, fl in ((('FR', True), ('FL', False)) if ONS else (('VR', True), ('VL', False))): text(i, D['number'], s, -g.arc_z(s, z) if ONS else -z, h, red if SU else (red if D.get('numcol') == 'red' else white if D.get('numcol') == 'white' else ink) if ONS else yel if D.get('numcol') == 'yellow' else white if ID == 'b5n2' or D.get('numcol') == 'white' else ink if D.get('numcol') == 'black' else red, fl)
walk = Mask(); D.get('walk', True) and walk.poly('WT', [(.5, float(g.LE(.8)) + .45), (float(g.Wf(3)) + .42, float(g.LE(.8)) + .5), (float(g.Wf(3)) + .42, float(g.TE(.8)) - .5), (.5, float(g.TE(.8)) - .4)])
well = Mask(); tyre = Mask()
if D['wheelwell']: # the tyre and leg lie open or half covered under the wing when the gear is up
    x, s, r, xl = D['wheelwell']; well.poly('WB', ell(x, s, r*1.06, r*1.06)); well.poly('WB', [(min(x, xl), s - .10), (max(x, xl), s - .10), (max(x, xl), s + .10), (min(x, xl), s + .10)]); tyre.poly('WB', ell(x, s, r*.97, r*.97)); tyre.poly('WB', ell(x, s, r*.55, r*.55), 120)
elif D.get('gear') and D['gear']['kind'] == 'lift':
    s, x, z = D['gear']['up']; r = D['gear']['r']; [(well.poly(i, [(a, -g.arc_z(a, b)) for a, b in ell(s, z, r*1.05, r*1.05)]), tyre.poly(i, [(a, -g.arc_z(a, b)) for a, b in ell(s, z, r*.97, r*.97)]), tyre.poly(i, [(a, -g.arc_z(a, b)) for a, b in ell(s, z, r*.6, r*.6)], 120)) for i in ('FR', 'FL')]
bay = Mask(); [bay.line(i, side([(a, zb[0] if zb else -.93), (b, zb[0] if zb else -.93)]), .006) for a, b, w, *zb in D['bays'] for i in ('FR', 'FL')]
Bl, Wh, Rd, In, Wk, We, Ty, Ba = (m.get() for m in (blue, white, red, ink, walk, well, tyre, bay)); Pk = pink.get() if mk.get('blossom') else None; G = np.maximum(G, Ba)
Wn = wins.get() if D.get('windows') else None; rgb = lambda h: np.array([int(h[k:k+2], 16) for k in (0, 2, 4)], np.float32)/255
def lay(c, h, a): return c*(1 - a[..., None]) + rgb(h)*a[..., None]
box = lambda i: tuple(int(v*N/g.SHEET) for v in (g.ISL[i][0], g.ISL[i][1], g.ISL[i][0]+g.ISL[i][3]-g.ISL[i][2], g.ISL[i][1]+g.ISL[i][5]-g.ISL[i][4]))
if D.get('fine'): wear.paint(globals()); sys.exit()
# ---- weathering
def noise(c, sd): n = max(2, int(g.SHEET/c)); return np.asarray(Image.fromarray(np.random.default_rng(sd).random((n+3, n+3)).astype(np.float32)).resize((N, N), Image.BICUBIC))
n1, n2, n3, n4 = noise(.9, 1), noise(.18, 2), noise(.045, 3), noise(.012, 4); lab, cnt = nd.label(G < .25); tone = nd.uniform_filter((rng.random(cnt+1).astype(np.float32) - .5)[lab], 3); blur = nd.gaussian_filter
def streak(a, L, ax): n = int(L*N/g.SHEET); return nd.uniform_filter1d(a, n, axis=ax, origin=-(n//2 - 1), mode='constant')
box = lambda i: tuple(int(v*N/g.SHEET) for v in (g.ISL[i][0], g.ISL[i][1], g.ISL[i][0]+g.ISL[i][3]-g.ISL[i][2], g.ISL[i][1]+g.ISL[i][5]-g.ISL[i][4])); hz = np.zeros((N, N), bool)
for i in ('FR', 'FL', 'VR', 'VL') + (('NA',) if 'NA' in g.ISL else ()): x0, y0, x1, y1 = box(i); hz[y0:y1, x0:x1] = True
q = np.maximum(G, Fi); flow = np.where(hz, streak(q, .16, 1), streak(q, .16, 0)); grime = np.clip(blur(G, 5*N/4096)*1.5 + blur(G, 1.2*N/4096)*.5, 0, 1); streaks = np.clip(flow*2.2, 0, 1)*np.clip(n3*1.7 - .55, 0, 1); soot = np.zeros((N, N), np.float32); ez = D['exh'][0] - .03 if D.get('exh') else {'f4f3': -.66, 'sbd3': -.48, 'd3a1': -.60, 'tbf1': -.50, 'b5n2': -.42}.get(ID, 0); es = D['cowl'] + (.35 if ID in ('tbf1',) else 0)
for i in ('FR', 'FL') if D.get('exh') is not False else ():
    x0, y0, x1, y1 = box(i); S, Bq = np.meshgrid(g.ISL[i][2] + (np.arange(x1-x0)+.5)*g.SHEET/N, g.ISL[i][4] + (np.arange(y1-y0)+.5)*g.SHEET/N); d = np.clip((S - es)/2.8, 0, 1); soot[y0:y1, x0:x1] = np.where(S > es, np.exp(-((Bq + g.arc_z(es + .3, ez) - .04*d)/(.05 + .20*d**.7))**2)*(1 - d)**1.4, 0)
if 'NA' in g.ISL: x0, y0, x1, y1 = box('NA'); E0 = D['engines'][0]; S, Bq = np.meshgrid(g.ISL['NA'][2] + (np.arange(x1-x0)+.5)*g.SHEET/N, g.ISL['NA'][4] + (np.arange(y1-y0)+.5)*g.SHEET/N); d = np.clip((S - E0['cowl'])/3.2, 0, 1); soot[y0:y1, x0:x1] = np.where(S > E0['cowl'], np.exp(-((Bq - E0.get('exh', -.75)*E0['r'] + .04*d)/(.06 + .22*d**.7))**2)*(1 - d)**1.4, 0)
soot *= .55 + .7*streak(n3, .3, 1); edge = np.zeros((N, N), np.float32); x0, y0, x1, y1 = box('WT'); X, S = np.meshgrid(-.03 + (np.arange(x1-x0)+.5)*g.SHEET/N, g.ISL['WT'][4] + (np.arange(y1-y0)+.5)*g.SHEET/N); edge[y0:y1, x0:x1] = np.exp(-np.clip(S - g.LE(X[0])[None], 0, 9)/.010)*.30 + np.exp(-((X - .85)/.40)**2 - ((S - float(g.LE(.8)) - 1.4)/.8)**2)*.26; edge += blur(G, 2*N/4096)*.10
chip = np.clip((edge + (n4 - .5)*.95 + (n3 - .5)*.35 - .56)*9, 0, 1)*Is*(1 - Bl*.5)
rgb = lambda h: np.array([int(h[k:k+2], 16) for k in (0, 2, 4)], np.float32)/255
def lay(c, h, a): return c*(1 - a[..., None]) + rgb(h)*a[..., None]
C = np.ones((N, N, 3), np.float32)*rgb(D['top']); C = lay(C, D['top2'], nd.gaussian_filter(mask(D['camo']), 5*N/4096)) if D.get('camo') else C   # camo: patches of a second upper colour [(island, polygon)]; fincol: fins of another colour than the top
C = lay(C, D['ctl'], fabM*(1 - under)); C = lay(C, D['under'], under); C = lay(C, D['fincol'], mask([(i, [(-99, -99), (99, -99), (99, 99), (-99, 99)]) for i in ('VR', 'VL')])) if D.get('fincol') else C
if D.get('cowlcol'): C = lay(C, D['cowlcol'], np.maximum(cow, glare))
C *= (1 + (n1 - .5)*.10 + tone*.065 + (n2 - .5)*.05 + (n4 - .5)*.025)[..., None]; C = lay(C, '2d2f31', Wk*.75); C = lay(C, 'c9a227', ylw.get()*.95) if UK else C; C = lay(C, '26355a', Bl*.97); C = lay(C, 'dcdcd6', Wh*(.98 - .08*n2)); C = lay(C, 'a02a20', Rd*(.97 - .1*n2)); C = lay(C, '17191b', In*.93); C = lay(C, 'c9a227', yel.get()*.95) if D.get('numcol') == 'yellow' else C; C = lay(C, '23281f', We); C = lay(C, '1c1d1f', np.clip(Ty*1.0, 0, 1)*(Ty > .8)); C = lay(C, '8a8f8c', (np.abs(Ty - .47) < .12).astype(np.float32)); C = lay(C, '7a2018' if US else '0c0d0e', Ho*.92)
if Pk is not None: C = lay(C, 'bd4a5c', Pk*(.96 - .08*n2))
Wn = wins.get() if D.get('windows') else None
if Wn is not None: C = lay(C, '1a232b', Wn*.96)
dark = 1 - .28*grime*(1 - cow*.6) - .16*streaks - .55*np.clip(G*1.15, 0, 1) - .40*Fi - .15*Rv - .05*Fa; C *= np.clip(dark, .15, 1)[..., None]; C = lay(C, '24211d', np.clip(soot*.70, 0, .8)*(1 - cow)); C = lay(C, 'b9bbb8', chip*(1 - fabM)*.85)
rough = np.clip((.60 if US else .46) + .16*fabM - .06*cow + .12*grime + .25*soot + (n3 - .5)*.10 + (n1 - .5)*.08 + .1*Rv - .1*chip + .2*Wk, .2, .95); metal = chip*(1 - fabM)*.9
if Wn is not None: rough = rough*(1 - Wn) + .08*Wn; metal = metal*(1 - Wn)
if D.get('bare') is True: pm = (1 - np.clip(Bl + Wh + Rd + In + We + (Wn if Wn is not None else 0), 0, 1))*(1 - fabM); rough = rough - .2*pm; metal = np.maximum(metal, .8*pm*(1 - .4*grime)); C *= (1 + .09*tone*pm)[..., None]   # bare=True: unpainted aluminium, panels of slightly different shine; paint only in the markings, dope on the fabric
elif D.get('bare'): metal = np.clip(metal + D['bare']*Is, 0, 1); rough = np.clip(rough - .08, .2, .95)   # bare = a number: aluminium, or paint with aluminium in it (the MiG-21)
wav = blur(rng.standard_normal((N, N)).astype(np.float32), 26*N/4096)*26*N/4096*3.5; ribs = blur(np.clip(Fa, 0, 1), 7*N/4096); Hh = -.75*G - .35*Fi - .22*Rv + 2.6*ribs*fabM + .30*wav*(1 - fabM)*Is + .02*(n4 - .5) - 3*blur(We, 2)
gx = nd.sobel(Hh, 1)/8*mm; gy = -nd.sobel(Hh, 0)/8*mm; nrm = np.stack([-gx*1.6, -gy*1.6, np.ones_like(gx)], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True); u8 = lambda a: (np.clip(a, 0, 1)*255 + .5).astype(np.uint8)
Image.fromarray(u8(C)).save(f'{OUT}/base.png', compress_level=1); Image.fromarray(u8(nrm*.5 + .5)).save(f'{OUT}/normal.png', compress_level=1); Image.fromarray(u8(np.stack([np.ones_like(rough), rough, metal], -1))).save(f'{OUT}/orm.png', compress_level=1); print(ID, 'painted', N, 'panels', cnt)
