"""Second pass of the surface for the types whose spec has fine={...}: a skin of separate sheets instead of even hoops, and wear that sits where wear happens.
tex.py calls lines(globals()) in place of its own seams and paint(globals()) in place of its own weathering. The layout of the atlas and the file names stay as they are.
fine = dict(chip = how much paint is gone 0..1, dirt = grime 0..1, fade = sun 0..1, primer = colour under the paint, soot = strength of the exhaust stain)."""
import zlib, numpy as np; from PIL import Image; from scipy import ndimage as nd
blur = nd.gaussian_filter

def lines(T):
    g, D, N, ID, side, ring, along0, rrect, ell, Mask, V = (T[k] for k in ('g', 'D', 'N', 'ID', 'side', 'ring', 'along', 'rrect', 'ell', 'Mask', 'V')); groove, fine, rivet, fabric, holes = (T[k] for k in ('groove', 'fine', 'rivet', 'fabric', 'holes'))
    px = g.SHEET/N; w = max(.0042, 1.15*px); wf = max(.0030, .8*px); wh = max(.009, 2.0*px); off = max(.012, 2.6*px); stp = max(.024, 4.6*px); rr = max(.0018, .55*px); rs = np.random.default_rng(zlib.crc32(ID.encode())); size = float(np.clip(g.L/13, .62, 1.45)); d0 = rivet.dots; rivet.dots = lambda i, p, r=0, v=255: d0(i, p, rr, v); bolt = lambda i, p: d0(i, p, rr*1.7)
    def seam(i, p, rows=2): groove.line(i, p, w); along0(i, p, off if rows == 2 else 0, stp) if rows else None
    row = lambda i, p: along0(i, p, 0, stp*1.35)
    # fuselage: frames at uneven distances, seams at fixed shares of the way round, and here and there a sheet that runs on over the next frame. The same on both sides
    lip = D['lip']; c0, c1 = D['cock'][:2]; first = lip if D.get('solid') else D['cowl']; S = [first + .18*size if D.get('solid') else first]
    while S[-1] < g.L - .55*size: S.append(S[-1] + rs.choice((.50, .62, .78, .95, 1.15))*size)
    S = np.array(S[:-1] + [g.L - .22*size]); F = np.array((0, .11, .25, .40, .56, .71, .86, 1)); F[1:-1] += rs.uniform(-.02, .02, 6); girth = lambda s: float(g.A[g.row(s)].max() - g.A[g.row(s)].min()); Gm = max(girth(s) for s in S); keep = lambda j, s: girth(s) > .45*Gm or j % 2 == 0
    at = lambda s, f: (s, -(float(g.A[g.row(s)].min()) + f*girth(s))); run = lambda f, a, b: [at(s, f) for s in np.linspace(a, b, max(2, int((b - a)/.12) + 2))]; arc = lambda s, f0, f1: [at(s, f) for f in np.linspace(f0, f1, 14)]
    P1, P2, P3 = rs.random((len(S), 7)), rs.random((len(S), 7)), rs.random((len(S), 9)); glass = lambda s: any(a - .02 < s < b + .02 for a, b in D.get('glaze', ())); hats = []
    for k in range(len(S) - 1):
        for j in (1, 2, 3, 4, 5):
            if P3[k, j] < .20*min(1.4, size + .3) and keep(j, S[k]) and not glass(S[k]): hats.append((S[k] + (S[k+1] - S[k])*(.25 + .2*P3[k, 7]), F[j] + .035, min(.34*size, (S[k+1] - S[k])*.45), P3[k, 8] < .35))
    for i in ('FR', 'FL'):
        for k, s in enumerate(S):
            if glass(s): continue
            for j in range(7):
                if P1[k, j] < .84: seam(i, arc(s, F[j], F[j+1]))
            if k == len(S) - 1: continue
            for j in range(1, 7):
                if P2[k, j] < .80 and keep(j, s) and not glass((s + S[k+1])/2): seam(i, run(F[j], s, S[k+1]))
            n = max(1, round((S[k+1] - s)/(.34*size))); [row(i, ring(s + (S[k+1] - s)*q/n)) for q in range(1, n)]; [row(i, run((F[j] + F[j+1])/2, s + .03, S[k+1] - .03)) for j in range(1, 6) if keep(j, s) and not glass(s)]
        for s, f, a, rnd in hats: # hatches: a round cap or a cover with its screws
            x, b = at(s, f); hh = a*.62
            if rnd: fine.line(i, ell(x + a/2, b - hh/2, hh*.36, hh*.36, 40), wf); bolt(i, ell(x + a/2, b - hh/2, hh*.29, hh*.29, 9))
            else: fine.line(i, rrect(x, b - hh, x + a, b, .025*size), wf); bolt(i, [(x + a*u, b - hh*v) for u, v in ((.09, .13), (.5, .11), (.91, .13), (.09, .87), (.5, .89), (.91, .87))])
        [(groove.line(i, ring(s), w*1.3), along0(i, ring(s), off, stp)) for s in (*D.get('rings', ()), *((D['cowl'],) if D.get('solid') or D.get('jet') else ()))]
        if not D.get('solid') and not D.get('jet'): c = D['cowl']; groove.line(i, ring(c), wh); [groove.line(i, side([(c - .22, z), (c, z)]), wf*1.4) for z in np.linspace(-.55, .6, 11)]; groove.line(i, ring(c - .22), w); groove.line(i, ring(lip + .10), wf); [groove.line(i, run(f, lip + .10, c - .22), w) for f in (.22, .52, .80)]; [bolt(i, [at(s, f + e) for s in np.arange(lip + .16, c - .24, .13)]) for f in (.22, .52, .80) for e in (-.012, .012)]
        groove.line(i, [(s, -g.arc_x(s, float(g.wc(s)) + .02*size)) for s in np.linspace(c0 + .04, c1 - .04, 30)], w)      # the sill the canopy stands on
    # wings: spars, ribs, sheets of uneven width between them; covers underneath, filler caps on top
    a0, a1 = D['ail'][:2]; f0, f1 = D['flap'][:2] if D.get('flap') else (a0, a0); ailh = T['ailh']; flph = T['flph']; root = float(g.Wf(3)) if not D.get('swing') else 2.0; rib = sorted({round(v, 2) for v in D.get('ribs', ())} | {round((a + b)/2 + .12, 2) for a, b in zip(D.get('ribs', ())[:-1], D.get('ribs', ())[1:]) if b - a > .9*size}); rib = [x for x in rib if x < g.half - .25]
    rear = lambda x: float(ailh(x) if x > a0 else flph(x) if D.get('flap') and x < f1 else g.TE(x) - .12); ch = lambda x, k: float(g.LE(x)) + k*float(g.TE(x) - g.LE(x)); X = [root*.75, *rib, g.half - .3]; K = (.115, .30, .50, .66)
    for i, sd in (('WT', 3), ('WB', 4)):
        r2 = np.random.default_rng(zlib.crc32(ID.encode()) + sd); q = r2.random((len(X), 5))
        for n in range(len(X) - 1):
            for j, k in enumerate(K):
                xs = np.linspace(X[n], X[n+1], 8); p = [(x, min(ch(x, k), rear(x) - .03)) for x in xs]
                if q[n, j] < (.98 if j in (0, 2) else .72): seam(i, p)
                j < 3 and row(i, [(x, min(ch(x, (k + K[j+1])/2), rear(x) - .05)) for x in xs])
            m = max(1, round((X[n+1] - X[n])/(.26*size)))
            for u in range(m): x = X[n] + (X[n+1] - X[n])*u/m; row(i, [(x, float(g.LE(x)) + .05), (x, rear(x) - .03)]) if u else [seam(i, [(x, a), (x, min(b, rear(x) - .02))]) for a, b, z in ((float(g.LE(x)) + .02, ch(x, .115), .9), (ch(x, .115), ch(x, .30), q[n, 1]), (ch(x, .30), ch(x, .50), .1), (ch(x, .50), rear(x) - .02, q[n, 4])) if z < .92 and a < b]
            x = X[n] + (X[n+1] - X[n])*(.3 + .4*q[n, 3]); y = ch(x, .39); a = .11*size
            if x > root*.95 and (q[n, 4] < .75 if i == 'WB' else q[n, 4] < .3): fine.line(i, ell(x, y, a, a*(1.35 if i == 'WB' else 1), 44), wf); bolt(i, ell(x, y, a*.84, a*(1.18 if i == 'WB' else .84), 12))
            if x > root*.95 and i == 'WB' and q[n, 2] < .6: y = ch(x, .20); fine.line(i, rrect(x, y, x + .30*size, y + .16*size, .02), wf); bolt(i, [(x + .30*size*u, y + .16*size*v) for u in (.1, .5, .9) for v in (.14, .86)])
        XA = np.linspace(a0, a1, 30); groove.line(i, [(x, float(ailh(x))) for x in XA], wh); [groove.line(i, [(x, float(ailh(x))), (x, float(g.TE(x)))], wh*.9) for x in (a0, a1)]; xm = a0 + (a1 - a0)*.28; tb = lambda x: float(g.TE(x)) - .11*size; fine.line(i, [(a0 + .05, float(g.TE(a0 + .05))), (a0 + .05, tb(a0 + .05)), (xm, tb(xm)), (xm, float(g.TE(xm)))], w)
        for x in np.arange(a0 + .2, a1 - .05, .27*max(1, size)): (row(i, [(x, float(ailh(x)) + .05), (x, float(g.TE(x)) - .03)]) if D.get('metalctl') else fabric.line(i, [(x, float(ailh(x)) + .06), (x, float(g.TE(x)) - .02)], .012*max(1, size)))
        if D.get('flap'): XF = np.linspace(f0, f1, 20); lw = wh if i == 'WB' else w; groove.line(i, [(x, float(flph(x))) for x in XF], lw); [groove.line(i, [(x, float(flph(x))), (x, float(g.TE(x)))], lw) for x in (f0, f1, *([D['flap2']] if D.get('flap2') else []))]; [row(i, [(x, float(flph(x)) + .04), (x, float(g.TE(x)) - .03)]) for x in np.arange(f0 + .2, f1, .3*size)]
    if D.get('slat7'): x0, x1, k = D['slat7']; groove.line('WT', [(x, ch(x, k)) for x in np.linspace(x0, x1, 24)], wh)      # a leading-edge slat: a line only
    # tail
    e0, e1, eh = D['elev']; rh = D['rud'][2]; z0r, z1r = D['rud'][:2]; Xt = np.linspace(max(.25, e0), g.sh - .12*size, max(4, round(g.sh/(.62*size)) + 1))
    for i in ('ST', 'SB'):
        lim = (lambda x: float(g.ST(x)) - .03) if D.get('slab') else (lambda x: min(eh, float(g.ST(x))) - .02); fr = lambda x, k: float(g.SL(x)) + k*(lim(x) - float(g.SL(x)))
        for k in (.16, .55) if not D.get('slab') else (.14, .45, .76): seam(i, [(x, fr(x, k)) for x in Xt])
        for n, x in enumerate(Xt[1:-1]): seam(i, [(x, float(g.SL(x)) + .02), (x, fr(x, .55 if n % 2 else 1))]); row(i, [(x + .3*size/1.6, fr(x, .1)), (x + .3*size/1.6, fr(x, .98))])
        if D.get('slab'): continue
        groove.line(i, [(e0, eh), (e1, eh)], wh); xm = e0 + (e1 - e0)*.4; ts = lambda x: float(g.ST(x)) - .10*size; fine.line(i, [(e0 + .06, float(g.ST(e0 + .06))), (e0 + .06, ts(e0 + .06)), (xm, ts(xm)), (xm, float(g.ST(xm)))], w)
        for x in np.arange(e0 + .2, e1, .22*max(1, size)): row(i, [(x, eh + .05), (x, float(g.ST(x)) - .03)]) if D.get('metalctl') else fabric.line(i, [(x, eh + .06), (x, float(g.ST(x)) - .02)], .013*max(1, size))
    Zv = np.linspace(max(g.f0 + .1, float(g.T(g.L*.8)) if not D.get('twin') else g.f0 + .1), g.f1 - .12*size, max(4, round((g.f1 - g.f0)/(.5*size)) + 1))
    for i in ('VR', 'VL'):
        back = lambda z: min(rh, float(g.FT(z))) - .02 if z0r <= z <= z1r else float(g.FT(z)) - .03; fv = lambda z, k: float(g.FL(z)) + k*(back(z) - float(g.FL(z)))
        for k in (.16, .55): seam(i, V([(fv(z, k), z) for z in Zv]))
        for n, z in enumerate(Zv[1:-1]): seam(i, V([(float(g.FL(z)) + .02, z), (fv(z, .55 if n % 2 else 1), z)])); row(i, V([(fv(z + .1*size, .08), z + .1*size), (fv(z + .1*size, .97), z + .1*size)]))
        groove.line(i, V([(rh, z0r), (rh, z1r)]), wh); [groove.line(i, V([(rh, z), (float(g.FT(z)), z)]), w) for z in (z0r + .01, z1r - .01)]; zm = z0r + (z1r - z0r)*.35; tz = lambda z: float(g.FT(z)) - .11*size; fine.line(i, V([(float(g.FT(z0r + .1)), z0r + .1), (tz(z0r + .1), z0r + .1), (tz(zm), zm), (float(g.FT(zm)), zm)]), w)
        for z in np.arange(z0r + .14, z1r - .08, .2*max(1, size)): row(i, V([(rh + .05, z), (float(g.FT(z)) - .03, z)])) if D.get('metalctl') else fabric.line(i, V([(rh + .07, z), (float(g.FT(z)) - .03, z)]), .014*max(1, size))
    if 'NA' in g.ISL: # nacelles: cowl panels with their latches, the flaps at its rear edge, sheets behind
        E = D['engines']; cw = E[0]['cowl']; r = E[0]['r']; Ln = max(e['end'] - e['lip'] for e in E); hb = np.pi*r/2; nr = lambda a, u=-1, v=1: [(a, b) for b in np.linspace(u*hb, v*hb, 30)]; inl = E[0].get('inline')
        seam('NA', nr(cw), 0); groove.line('NA', nr(cw), wh*1.3); groove.line('NA', nr(.10), w); inl or (groove.line('NA', nr(cw - .26*size), w), [groove.line('NA', [(cw - .26*size, v), (cw, v)], wf*1.5) for v in np.linspace(-hb, hb, 17)])
        for v in (-.62*hb, -.12*hb, .40*hb) if not inl else (-.7*hb, -.25*hb, .15*hb, .55*hb): e_ = cw - (.26*size if not inl else 0); groove.line('NA', [(.10, v), (e_, v)], w); bolt('NA', [(a, v + s_*off*1.3) for a in np.arange(.17, e_ - .05, .15) for s_ in (1, -1)])
        if inl: [groove.line('NA', nr(a), w) for a in (cw*.45, cw*.78)]
        A = [cw + .05]
        while A[-1] < Ln - 1.1: A.append(A[-1] + rs.choice((.6, .8, 1.0, 1.2))*size*.8)
        for n, a in enumerate(A[1:]): seam('NA', nr(a, -1, 1 if n % 2 else .45))
        for j, v in enumerate((-.72, -.35, .05, .45, .8)): [seam('NA', [(a, v*hb*(1 - .35*(a - cw)/Ln)), (b, v*hb*(1 - .35*(b - cw)/Ln))]) for n, (a, b) in enumerate(zip(A[:-1], A[1:])) if (n + j) % 3]
        for a, v in ((cw + .35, -.50*hb), (cw + 1.1, .2*hb)): fine.line('NA', rrect(a, v, a + .32*size, v + .2*size, .02), wf); bolt('NA', [(a + .32*size*u, v + .2*size*z) for u in (.1, .9) for z in (.14, .86)])
    if 'NB' in g.ISL: # the pods of a twin jet: from the intake to the hot end
        o = g.ISL['NB']; hb = o[5] - .03; Ln = o[3]; nr = lambda a, u=-1, v=1: [(a, b) for b in np.linspace(u*hb, v*hb, 20)]; A = (.12, .9, 1.5, 2.4, 3.1, 4.2, 5.0, 6.1, 7.2, 8.0, 9.0, 9.9, 10.6, 11.1)
        for n, a in enumerate(A): seam('NB', nr(a, -1 if n % 3 else -.4, 1 if n % 2 else .5))
        for j, v in enumerate((-.7, -.3, .1, .5, .85)): [seam('NB', [(a, v*hb), (b, v*hb)]) for n, (a, b) in enumerate(zip(A[:-1], A[1:])) if (n + j) % 3]
        for a, v, x, y in ((1.7, -.2, .5, .28), (3.3, -.55, .7, .4), (5.3, .15, .5, .3), (6.4, -.65, .6, .34), (8.2, -.25, .55, .4)): fine.line('NB', rrect(a, v*hb, a + x, v*hb + y, .03), wf); bolt('NB', [(a + x*u, v*hb + y*z) for u in (.06, .35, .65, .94) for z in (.1, .9)])
    rivet.dots = d0

def paint(T):
    g, D, N, ID, US, SU, UK, Mask, side, ring, rrect, ell, V, text, box, rgb, lay = (T[k] for k in ('g', 'D', 'N', 'ID', 'US', 'SU', 'UK', 'Mask', 'side', 'ring', 'rrect', 'ell', 'V', 'text', 'box', 'rgb', 'lay')); Gr, Fi, Rv, Fa, Is, Ho, fabM, under, wins, Bl, Wh, Rd, In, We, Ty, Pk = (T[k] for k in ('G', 'Fi', 'Rv', 'Fa', 'Is', 'Ho', 'fabM', 'under', 'Wn', 'Bl', 'Wh', 'Rd', 'In', 'We', 'Ty', 'Pk')); f = D['fine']; JP = D['nation'] == 'jp'; JET = D.get('jet'); BARE = D.get('bare') is True
    px = g.SHEET/N; m2 = lambda m: m/px; f4 = np.float32; seed = zlib.crc32(ID.encode()) % 9999; clip = lambda a, lo=0., hi=1.: np.clip(a, lo, hi); st = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(clip((x - a)/(b - a)))
    def noise(c, sd): c = max(c, 1.6*px); n = max(2, int(g.SHEET/c)); return np.asarray(Image.fromarray(np.random.default_rng(seed + sd).random((n + 3, n + 3)).astype(f4)).resize((N, N), Image.BICUBIC))
    def fbm(c, sd, k=3): return sum(noise(c*.42**q, sd + q)*.55**q for q in range(k))/sum(.55**q for q in range(k))
    def smear(a, L, ax, back=False): # what runs off downstream (+a or +b): strongest at its source
        n = max(3, int(m2(L)/2)); o = -(n//2 - 1)*(-1 if back else 1); return nd.uniform_filter1d(nd.uniform_filter1d(a, n, axis=ax, origin=o, mode='constant'), n, axis=ax, origin=o, mode='constant')
    zero = lambda: np.zeros((N, N), f4); hz = np.zeros((N, N), bool); high = zero(); le = zero() + 9; inner = zero(); far = zero()      # high: 0 = belly, 1 = back. le: metres behind a leading edge or a lip. far: metres aft
    def grid(i): o = g.ISL[i]; x0, y0, x1, y1 = box(i); return (slice(y0, y1), slice(x0, x1)), *np.meshgrid(o[2] + (np.arange(x1 - x0) + .5)*px, o[4] + (np.arange(y1 - y0) + .5)*px)
    rows = np.linspace(0, len(g.SS) - 1, 500).astype(int); lo, hi = g.A[rows].min(1), g.A[rows].max(1)
    for i in ('FR', 'FL'): q, a, b = grid(i); hz[q] = True; l_, h_ = np.interp(a[0], g.SS[rows], lo), np.interp(a[0], g.SS[rows], hi); high[q] = clip((-b - l_)/(h_ - l_)); far[q] = a - D['lip']; le[q] = np.minimum(le[q], (a - D['lip'])*(1 if not JET or not D.get('solid') else 4) + .02)
    for i, L_ in (('WT', g.LE), ('WB', g.LE), ('ST', g.SL), ('SB', g.SL)): q, a, b = grid(i); high[q] = 1 if i[1] == 'T' else 0; le[q] = clip(b - np.asarray(L_(a[0]))[None], 0, 9); far[q] = le[q]
    for i in ('VR', 'VL'): q, a, b = grid(i); hz[q] = True; high[q] = .55; le[q] = clip(a - np.asarray(g.FL(-b[:, 0]))[:, None], 0, 9); far[q] = le[q]
    for i in ('NA', 'NB'):
        if i in g.ISL: q, a, b = grid(i); hz[q] = True; hb = g.ISL[i][5] - .03; high[q] = clip((b + hb)/(2*hb)); le[q] = clip(a, 0, 9); far[q] = a
    n1, n2, n3, n4 = fbm(1.1, 1), fbm(.28, 11), fbm(.075, 21), noise(.014, 31); G = np.maximum(Gr, .8*Fi); mk = clip(Bl + Wh + Rd + In + (Pk if Pk is not None else 0)); Wn = wins if wins is not None else zero()
    # ---- sheets: each a little different, a few replaced or painted again
    out = Mask(); X_ = np.linspace(0, g.half, 90); Xs = np.linspace(0, g.sh, 60); Zs = np.linspace(g.f0, g.f1, 60); [out.line(i, [(x, float(L_(x))) for x in xs_], .012) for i, L_, xs_ in (('WT', g.LE, X_), ('WT', g.TE, X_), ('WB', g.LE, X_), ('WB', g.TE, X_), ('ST', g.SL, Xs), ('ST', g.ST, Xs), ('SB', g.SL, Xs), ('SB', g.ST, Xs))]; [out.line(i, V([(float(L_(z)), z) for z in Zs]), .012) for i in ('VR', 'VL') for L_ in (g.FL, g.FT)]
    lab, cnt = nd.label((Gr < .22) & (out.get() < .3)); rs = np.random.default_rng(seed); area = np.bincount(lab.ravel(), minlength=cnt + 1); some = (area > 300*(N/4096)**2) & (area < .012*N*N); some[0] = False
    per = lambda v, s_=.8: blur((v*some).astype(f4)[lab], s_); one = clip(rs.standard_normal(cnt + 1), -2, 2)*some; tone = per(one); odd = per(rs.random(cnt + 1) < .05); tint = per(rs.standard_normal(cnt + 1))
    C = np.ones((N, N, 3), f4)*rgb(D['top']); mask = T['mask']; soft = lambda m: blur(m, max(1.2, .035/px))
    if D.get('camo'): C = lay(C, D['top2'], soft(mask(D['camo'])))
    C = lay(C, D['ctl'], fabM*(1 - under)); C = lay(C, D['under'], under)
    if D.get('fincol'): C = lay(C, D['fincol'], mask([(i, [(-99, -99), (99, -99), (99, 99), (-99, 99)]) for i in ('VR', 'VL')]))
    # ---- sun and touch-ups. The paint bleaches where the sky sees it, less along the seams, where the sheet is doubled
    sun = clip(.25 + .9*high)*(.35 + 1.1*st(.35, .7, n1))*(1 - .45*clip(blur(G, .03/px)*3)); lum = C @ np.array((.3, .55, .15), f4); fade = clip(sun*f['fade']*.42)[..., None]; C = C*(1 - fade) + (lum[..., None]*.55 + C*.45 + .085)*1.10*fade
    C *= (1 + (tone*.026 + odd*np.sign(tint)*.08 + (n1 - .5)*.15 + (n2 - .5)*.12 + (n4 - .5)*.05)*(.8 if not BARE else .4))[..., None]; C *= np.stack([1 + tint*.010 + (n2 - .5)*.05, np.ones_like(tint), 1 - tint*.010 - (n2 - .5)*.05], -1)
    patch = Mask(); r2 = np.random.default_rng(seed + 5); done = []   # covers riveted over holes
    for i, k in (('FR', 2), ('FL', 2), ('WT', 2), ('WB', 2)):
        o = g.ISL[i]; size = float(np.clip(g.L/13, .7, 1.4))
        for _ in range(0 if JET or ID == 'ohka' else k): u, v = r2.uniform(.35, .85), r2.uniform(-.3, .25); a = o[2] + u*(o[3] - o[2]); b = v*(o[5]) if i[0] == 'F' else float(g.LE(a)) + .45*float(g.TE(a) - g.LE(a)); done.append((i, a, b)); patch.poly(i, rrect(a, b, a + .22*size, b + .17*size, .02))
    Pa = patch.get(); C = lay(C, D.get('patch', f['primer']), Pa*.30*(1 - mk)); G = np.maximum(G, clip(blur(Pa, 1.2) - Pa*.9, 0, .3)*2)
    # ---- markings, thinner where the wind and the sun have been at them
    worn = clip(1.05 - .55*st(.60, .82, n3*.6 + n2*.4)*f['chip'] - .10*n2, .35, 1);
    if UK: C = lay(C, 'b08f28', T['ylw'].get()*.95*worn)
    C = lay(C, '26334f', Bl*.97*worn); C = lay(C, 'cfcdc2', Wh*.97*worn); C = lay(C, '8f2a20' if JP else '94281f', Rd*.96*worn); C = lay(C, '191b1d', In*.92*worn)
    if D.get('numcol') == 'yellow': C = lay(C, 'b8962c', T['yel'].get()*.94*worn)
    if Pk is not None: C = lay(C, 'b3485a', Pk*.94*worn)
    # ---- stencils
    stn = Mask(); red = Mask(); size = float(np.clip(g.L/13, .7, 1.35)); at = lambda s, z: -g.arc_z(s, z)
    if JP: T['FONT_'] = '/System/Library/Fonts/Hiragino Sans GB.ttc'
    words = dict(jp=('ノルナ', 'ココニ乗ルナ', '燃料', '持上位置'), us=('NO STEP', 'LIFT HERE', 'FUEL 100 OCT', 'GROUND HERE'), uk=('TRESTLE HERE', 'NO STEP', 'FIRST AID', 'EARTH'), su=('HE BCTABATb', 'KPOH', '24 B', 'TPAn'))[D['nation']] if not JET or SU else ('NO STEP', 'RESCUE', 'DANGER', 'GROUND HERE')
    def word(i, t, a, b, h, m, flip):
        F0 = T['FONT']; T['FONT'] = T.get('FONT_', F0)
        try: text(i, t, a, b, h, m, flip)
        finally: T['FONT'] = F0
    c0, c1 = D['cock'][:2]; L = g.L
    for i, fl in (('FR', True), ('FL', False)):
        for n, (s, z) in enumerate(((c1 + .5*size, .15), (L*.62, -.12), (L*.78, .12), (c0 - .2, -.18))): word(i, words[n % 4], s, at(s, z*size), .055*size, stn, fl); stn.line(i, side([(s - .16*size, (z - .07)*size), (s + .14*size, (z - .07)*size)]), .006*size, 200)
    for i in ('WT', 'WB'):
        for n, x in enumerate(np.linspace(float(g.Wf(3)) + .9*size, g.half*.88, 4)): word(i, words[(n + 1) % 2 if i == 'WT' else 2 + n % 2], x, float(g.TE(x)) - .34*size, .05*size, red if i == 'WT' else stn, False)
        x0 = float(g.Wf(3)) + .75*size if not D.get('swing') else 2.4; red.line('WT', [(x0, float(g.LE(x0)) + .22*size), (x0, float(g.TE(x0)) - .5*size)], max(.012, 1.4*px)) if i == 'WT' and not UK and not D.get('swing') and not D.get('nowalk') else None
    if D.get('propline'): [red.line(i, ring(D['propline']), max(.05, 2*px)) for i in ('FR', 'FL')]
    if ID == 'mig21' or JET: [red.line(i, [(s, -g.arc_x(s, float(g.wc(s)) + .07)) for s in np.linspace(c0 + .1, c1 - .1, 30)], .012) for i in ('FR', 'FL')]
    if 'NB' in g.ISL: red.line('NB', [(.35, -.5), (.35, .5), (.75, 0), (.35, -.5)], .03); red.line('NB', [(9.6, b) for b in np.linspace(-1.9, 1.9, 9)], .02)
    Sn, Re = stn.get(), red.get(); dark = float(np.mean(rgb(D['top']))) < .45; C = lay(C, 'c9c6b4' if dark else '2a2c2e', Sn*.72*worn); C = lay(C, '96342a', Re*.68*worn)
    # ---- where paint goes first: leading edges, the way in over the wing root, round the hatches and the cowl, the sill
    E = .95*np.exp(-le/(.030*size)) + .42*np.exp(-le/(.16*size)); near = blur(np.maximum(Fi, .6*Gr), .012*size/px)*2.2; E += clip(near)*.38
    for i in ('WT',): q, a, b = grid(i); x0 = float(g.Wf(3)); c = float(g.LE(x0 + .4)); d_ = float(g.TE(x0 + .4)) - c; E[q] += .52*np.exp(-((a - x0 - .35*size)/(.45*size))**2 - ((b - c - d_*.45)/(d_*.42))**2)*(0 if ID == 'ohka' else 1)
    for i in ('FR', 'FL'): q, a, b = grid(i); s_ = a[0]; sill = np.array([-g.arc_x(s, float(g.wc(s)) + .03) if c0 < s < c1 else 9 for s in s_])[None]; E[q] += .50*np.exp(-np.abs(b - sill)/(.10*size))*(np.abs(sill) < 9)
    if 'NA' in g.ISL: q, a, b = grid('NA'); cw = D['engines'][0]['cowl']; E[q] += .40*np.exp(-np.abs(a - cw)/.10) + .16*(a < cw)
    if not D.get('solid') and not JET: [E.__setitem__(q, E[q] + .32*np.exp(-np.abs(a - D['cowl'])/.10) + .10*(a < D['cowl'])) for q, a, b in (grid(i) for i in ('FR', 'FL'))]
    Fz = fbm(.046*size, 41, 4)*.66 + noise(.013*size, 51)*.34; thr = .90 - .40*clip(E, 0, 1.15)*f['chip']**.45 - .03*(n1 - .5)*f['chip']; edge = max(.010, .012); metalZ = (1 - fabM)*Is*(1 - Wn); chip = st(0, edge*2, Fz - thr)*metalZ*(f['chip'] > 0); prim = st(0, edge*2, Fz - thr + .030)*metalZ*(f['chip'] > 0)
    if BARE: prim = chip = zero()
    C = lay(C, f['primer'], prim*.80); C = lay(C, '868b8b', chip*.88)
    # ---- dirt: in the seams, blown back from them, run down the sides, thrown up at the belly
    dirt = f['dirt']; src = clip(G*1.1 + .5*Rv*st(.45, .7, n3)); air = np.where(hz, smear(src, .34*size, 1), smear(src, .34*size, 0)); gust = np.where(hz, smear(noise(.022*size, 71), .55*size, 1), smear(noise(.022*size, 71), .55*size, 0)); gust = clip((gust - .5)*5 + .5)
    rain = np.where(hz, smear(src*st(.50, .66, noise(.035*size, 81)), .30*size, 0), 0)*st(.95, .55, high); wash = clip(blur(G, .012/px)*1.3 + blur(G, max(.9, .004/px))*.55); grime = clip(wash*(.55 + .7*n2) + air*1.5*gust*(.4 + .8*n1) + rain*1.6)
    belly = st(.42, .02, high)*np.where(hz, 1, .55)*(.35 + .9*gust)*(.5 + n1); mud = zero()
    if D.get('gear') and not JET:
        w = D['gear']['wheel']; q, a, b = grid('WB'); mud[q] = np.exp(-((a - w[1])/(.55*size))**2)*st(w[0] - .2, w[0] + .5*size, b)*.9
    stain = clip(.33*dirt*belly + dirt*.5*st(.56, .80, n1*.5 + n2*.5)*.5); C = lay(C, '3a332a' if not JET else '3b3d3e', stain*(.22 if BARE else .5)); C = lay(C, '6a5a44', clip(mud*st(.38, .75, n3*.6 + gust*.4)*dirt)*.42)
    C = lay(C, '2a2622' if not BARE else '3a3834', grime*(.30 + .28*dirt)*(1 - .5*clip(In + Ty))); C *= clip(1 - .50*clip(Gr*1.1) - .38*Fi - .15*Rv - .06*Fa, .2, 1)[..., None]
    # light catches the lee side of every seam: what makes a drawn line read as an edge
    lit = clip(np.roll(blur(Gr, .8), 2, 0) - blur(Gr, .8)); C *= (1 + .22*lit)[..., None]
    # ---- exhaust and oil
    soot, oil, pale = zero(), zero(), zero()
    def plume(q, a, b, a0, b0, L_, w0, w1, bend=0., k=1.): # along +a from (a0, b0)
        d = clip((a - a0)/L_); c = b0 + bend*d; w_ = w0 + w1*d**.7; e = np.exp(-((b - c)/w_)**2)*(1 - d)**1.3*(a > a0); soot[q] = np.maximum(soot[q], k*e); pale[q] = np.maximum(pale[q], k*np.exp(-((b - c)/(w_*.55))**2)*st(.04, .16, d)*(1 - d)**1.6*(a > a0)); return None
    if not JET and not D.get('solid') and D.get('exh'):
        for i in ('FR', 'FL'): q, a, b = grid(i); plume(q, a, b, D['exh'][1] - .03, -g.arc_z(D['exh'][1] + .3, D['exh'][0]), 3.6, .07, .24, -.05); oil[q] += st(.35, 0., high[q])*np.exp(-((a - D['cowl'] - .6)/.9)**2)*(a > D['cowl'])
    if 'NA' in g.ISL:
        E_ = D['engines']; e = E_[0]; r = e['r']; q, a, b = grid('NA'); cw = e['cowl']; ang = e.get('exh', -.75); plume(q, a, b, cw - .02 if not e.get('inline') else cw*.42, np.arcsin(np.sin(ang))*g.NR/1.12, 4.2*size, .08, .30, -.10); oil[q] += st(.55, .05, high[q])*np.exp(-np.clip(a - cw, 0, 9)/1.6)*(a > cw)*1.0 + .35*(a < cw)*st(.5, .1, high[q])
        for i, k in (('WT', .55 if ang > 0 else .30), ('WB', .55 if ang > 0 else .95)): # the stain goes on over the wing behind each engine
            q, a, b = grid(i)
            for e in E_: [plume(q, b, a, float(g.LE(e['x'])) + .10*float(g.TE(e['x']) - g.LE(e['x'])), e['x'] + v*r*.95, 5.0*size, .12, .32, v*.12, k*(1 if v > 0 else .75)) for v in (1, -1)]
    if soot.any(): soot *= .42 + .95*np.where(hz, smear(noise(.03*size, 91), .8*size, 1), smear(noise(.03*size, 91), .8*size, 0)); soot = clip(soot*f.get('soot', 1.))
    oil = clip(oil*st(.50, .80, np.where(hz, smear(noise(.026*size, 95), 1.1*size, 1), 0)*1.0 + .10*n2)*1.2)*dirt; C = lay(C, '1c1916', clip(soot*.92, 0, .86)); C = lay(C, '8a8378', clip(pale*f.get('soot', 1.)*.30*st(.42, .7, n3))); C = lay(C, '17130f', oil*.72)
    hot = zero()
    if SU and JET: [hot.__setitem__(q, st(L - 1.30, L - 1.18, a)) for q, a, b in (grid(i) for i in ('FR', 'FL'))]
    if 'NB' in g.ISL: q, a, b = grid('NB'); hot[q] = st(g.ISL['NB'][3] - 1.65, g.ISL['NB'][3] - 1.55, a)
    if hot.any(): band = np.where(hz, smear(noise(.05, 97), 2.0, 0), .5); C = C*(1 - hot[..., None]) + hot[..., None]*(rgb('6b6259')*(.75 + .5*n2[..., None]) + (band[..., None] - .5)*rgb('5a4a3a')*1.6); C *= (1 - .5*clip(Gr)*hot)[..., None]
    if JET: # fluid that leaks out of the hinges and drains, and paint touched up against corrosion, in greys that never quite match
        leak = np.where(hz, smear(st(.80, .9, noise(.05, 98))*src, .9, 1), smear(st(.80, .9, noise(.05, 98))*src, .9, 0)); C = lay(C, '4a4034', clip(leak*5)*.40*dirt); tu = st(.60, .66, fbm(.35, 99)*.55 + .45*clip(blur(G, .05/px)*4))*Is; C = lay(C, f['primer'], tu*.34*(1 - mk)*(1 - hot)*(ID == 'f14a')); hand = st(.5, .78, fbm(.6, 105)*.6 + n3*.4)*st(.3, .8, high); C = lay(C, '55595b', hand*.26*dirt*(1 - hot))
    # ---- open bays, tyres, windows
    C = lay(C, '23281f', We); C = lay(C, '1c1d1f', clip(Ty)*(Ty > .8)); C = lay(C, '8a8f8c', (np.abs(Ty - .47) < .12).astype(f4))
    if wins is not None: shine = np.where(hz, st(.2, .9, high), 0); C = lay(C, '141b21', Wn*.97); C = lay(C, '46545c', Wn*shine*.35)
    # ---- shine, bare metal, relief
    rough = clip((.50 if JP else .62 if US and not ID == 'f4u1d' else .66 if UK else .46) + .10*fabM + f.get('matt', 0) + .16*grime*dirt + .26*soot - .22*oil + (n3 - .5)*.16 + (n1 - .5)*.14 + tone*.02 + .12*Rv + .10*stain - .16*sun*(.0) - .20*chip, .16, .97); metal = chip*.92 + hot*.55
    if BARE: # each sheet its own alloy and polish, brushed along the grain, dull where hands and exhaust have been
        pm = (1 - clip(Bl + Wh + Rd + In + We + Wn + Sn*.7 + Re*.7))*(1 - fabM); alloy = per(rs.random(cnt + 1) < .28, .8); grain = np.where(hz, smear(noise(.008, 111), .5, 1), smear(noise(.008, 111), .5, 0)); grain = (grain - .5)*4; C *= (1 + pm*(tone*.034 - alloy*.10 + grain*.04 - .09*st(.45, .75, n2*.5 + n1*.5)))[..., None]; C *= np.where((pm*alloy > .3)[..., None], np.array((.985, 1., 1.03), f4), np.array((1.01, 1., .985), f4)); metal = np.maximum(metal, pm*(.92 - .45*grime - .55*soot)); rough = np.where(pm > .02, rough*(1 - pm) + pm*clip(.34 + tone*.055 + alloy*.10 + .22*st(.42, .72, n2*.5 + n1*.5) + grain*.05 + .35*grime + .35*soot, .18, .9), rough)
    elif D.get('bare'): k = D['bare']*Is*(1 - mk)*(1 - .6*grime); alloy = per(rs.random(cnt + 1) < .22, .8); C *= (1 - .075*alloy*(1 - mk) + tone*.012)[..., None]; metal = np.maximum(metal, clip(k*(1 + .35*alloy))); rough = clip(rough - .06 + .10*alloy + tone*.03, .2, .95)
    rough = rough*(1 - Wn) + .07*Wn; metal = metal*(1 - Wn)*(1 - soot*.8); scale = max(1., px/.0029)      # a sheet of a big aircraft has fewer pixels: its relief is drawn deeper so that it still catches the light
    mm = 1/(px*1000); wav = blur(np.random.default_rng(seed).standard_normal((N, N)).astype(f4), .055*size/px); wav /= wav.std() + 1e-9; dent = blur(np.random.default_rng(seed + 1).standard_normal((N, N)).astype(f4), .16*size/px); dent /= dent.std() + 1e-9; quilt = blur(clip(Gr + .45*Rv), .035*size/px); ribs = blur(clip(Fa), .012*size/px)
    H = (-.80*Gr - .40*Fi - .24*Rv + 2.6*ribs*fabM - .10*chip - .05*prim + .02*(n4 - .5) + .25*Pa + one[lab].astype(f4)*.10)*scale + (.34*wav + .75*dent - 3.2*quilt)*(1 - fabM)*Is*size*(.5 if JET else 1.) - 3*blur(We, 2)
    gx = nd.sobel(H, 1)/8*mm; gy = -nd.sobel(H, 0)/8*mm; nr = np.stack([-gx*1.6, -gy*1.6, np.ones_like(gx)], -1); nr /= np.linalg.norm(nr, axis=-1, keepdims=True); u8 = lambda a: (np.clip(a, 0, 1)*255 + .5).astype(np.uint8); O = T['OUT']
    Image.fromarray(u8(C)).save(f'{O}/base.png', compress_level=1); Image.fromarray(u8(nr*.5 + .5)).save(f'{O}/normal.png', compress_level=1); Image.fromarray(u8(np.stack([np.ones_like(rough), rough, metal], -1))).save(f'{O}/orm.png', compress_level=1); print(ID, 'worn', N, 'sheets', cnt, 'bare metal %.1f%%' % (100*float((chip*Is).sum()/Is.sum())))
