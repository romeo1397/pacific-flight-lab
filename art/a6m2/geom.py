"""A6M2 Model 21 geometry, in metres. s = station aft of the spinner tip, x = right, z = up from the thrust line.
Numbers were measured from Kaboldy's three-view (Wikimedia Commons, CC BY-SA 3.0), scaled to 12.00 m span and 9.06 m length."""
import os, numpy as np
ID = os.environ.get('ZERO', 'a6m2'); OUT = 'out' if ID == 'a6m2' else 'out_' + ID      # ZERO=a6m5 builds the Model 52 from the same drawing: clipped round tips, green paint, separate exhaust stubs

class Pchip:
    def __init__(s, x, y):
        s.x = np.asarray(x, float); s.y = np.asarray(y, float); h = np.diff(s.x); d = np.diff(s.y) / h; m = np.zeros(len(s.x))
        for i in range(1, len(s.x) - 1):
            if d[i-1] * d[i] > 0: w1 = 2*h[i] + h[i-1]; w2 = h[i] + 2*h[i-1]; m[i] = (w1 + w2) / (w1 / d[i-1] + w2 / d[i])
        m[0] = d[0]; m[-1] = d[-1]; s.m = m
    def __call__(s, v):
        v = np.clip(np.asarray(v, float), s.x[0], s.x[-1]); i = np.clip(np.searchsorted(s.x, v) - 1, 0, len(s.x) - 2); h = s.x[i+1] - s.x[i]; t = (v - s.x[i]) / h
        return (1+2*t)*(1-t)**2*s.y[i] + t*(1-t)**2*h*s.m[i] + t*t*(3-2*t)*s.y[i+1] + t*t*(t-1)*h*s.m[i+1]
def P(t): a = np.array(t, float); return Pchip(a[:, 0], a[:, 1])

# ---- fuselage: half width, top, bottom, height of the widest point
F_W = P([[1.40,.540],[1.46,.553],[1.9,.553],[2.4,.543],[3,.530],[3.5,.520],[4,.510],[4.5,.499],[5,.469],[5.5,.439],[6,.399],[6.5,.351],[7,.302],[7.5,.252],[8,.198],[8.2,.172],[8.5,.114],[8.8,.062],[9.0,.030],[9.05,.022]])
F_T = P([[1.40,.548],[1.46,.572],[1.5,.592],[1.6,.609],[1.9,.632],[2.17,.677],[2.4,.697],[2.6,.703],[3,.700],[3.5,.685],[4,.655],[4.4,.632],[4.72,.615],[5,.597],[5.5,.563],[6,.526],[6.5,.484],[7,.440],[7.5,.392],[7.9,.340],[8.12,.297],[8.5,.297],[8.82,.297],[8.9,.180],[9.0,.010],[9.05,-.045]])
F_B = P([[1.40,-.520],[1.46,-.548],[1.6,-.566],[1.9,-.588],[2.4,-.603],[3,-.602],[3.5,-.594],[4,-.583],[4.5,-.567],[5,-.546],[5.5,-.517],[6,-.481],[6.5,-.438],[7,-.388],[7.5,-.332],[8,-.264],[8.2,-.236],[8.45,-.190],[8.72,-.152],[9.0,-.098],[9.05,-.090]])
F_C = P([[1.4,0],[4.5,0],[6,.012],[7,.024],[8,.036],[8.5,.05],[8.8,.06],[9.0,-.045],[9.05,-.068]])
C_R = P([[.500,.392],[.505,.425],[.52,.452],[.55,.494],[.6,.533],[.7,.568],[.8,.582],[.95,.584],[1.1,.578],[1.235,.568],[1.45,.560]])   # cowl radius
def fsec(s, th):
    """point on the fuselage skin; th = -90 deg (keel) .. +90 deg (spine), right-hand side"""
    c, k = np.cos(th), np.sin(th); w, t, b, m = F_W(s), F_T(s), F_B(s), F_C(s)
    e = 1.0 - .06 * np.clip((s - 6.5) / 2, 0, 1)
    return w * np.abs(c) ** e, np.where(k >= 0, m + (t - m) * k, m + (m - b) * k)
def csec(s, th):
    r = C_R(s); k = np.sin(th); return r * np.cos(th), r * k * np.where(k > 0, 1 + .035 * np.clip((s - .6) / .5, 0, 1), 1)
_TH = np.linspace(-np.pi/2, np.pi/2, 181)
def _arc(sec, s):
    x, z = sec(s, _TH); d = np.hypot(np.diff(x), np.diff(z)); a = np.concatenate([[0], np.cumsum(d)]); return a - np.interp(0, _TH, a)
def arc(s, th, sec=None): sec = sec or (csec if s < 1.45 else fsec); return np.interp(th, _TH, _arc(sec, s))
def arc_of_z(s, z, sec=None): sec = sec or (csec if s < 1.45 else fsec); x, zz = sec(s, _TH); return np.interp(np.interp(z, zz, _TH), _TH, _arc(sec, s))
def arc_of_x(s, x, sec=None):   # upper half
    sec = sec or (csec if s < 1.45 else fsec); xx, zz = sec(s, _TH[90:]); return np.interp(np.interp(x, xx[::-1], _TH[90:][::-1]), _TH, _arc(sec, s))

# ---- wing
W = np.array([[0,1.665,4.36],[.4,1.697,4.283],[.7,1.721,4.23],[1,1.743,4.178],[1.5,1.779,4.091],[2,1.815,4.004],[2.36,1.841,3.941],[3,1.887,3.830],[3.5,1.923,3.742],[4,1.959,3.655],[4.5,1.995,3.568],[5,2.031,3.481],[5.2,2.049,3.441],[5.35,2.08,3.395],[5.45,2.111,3.353],[5.55,2.152,3.303],[5.65,2.202,3.244],[5.72,2.243,3.195],[5.79,2.292,3.14],[5.85,2.345,3.086],[5.9,2.406,3.026],[5.94,2.47,2.96],[5.97,2.539,2.892],[5.985,2.588,2.842],[5.997,2.66,2.77]])
TIP = (5.49, 5.997)      # where the rounded tip begins and ends
if ID == 'a6m5':        # 11.00 m span: the same rounded tip, half a metre further in (by eye, no drawing of this mark here)
    _k = W[:, 0] >= 5.2; _l = lambda x: np.stack([2.031 + .072*(x - 5), 3.481 - .1745*(x - 5)], -1); _x = 4.75 + (W[_k, 0] - 5.2)*(.75/.797); W = np.vstack([W[W[:, 0] < 4.7], np.c_[_x, _l(_x) + (W[_k, 1:] - _l(W[_k, 0]))*1.112]]); TIP = (5.02, 5.5)
W_LE, W_TE = Pchip(W[:,0], W[:,1]), Pchip(W[:,0], W[:,2])
WZ = np.array([[0,-.602,-.20],[.7,-.520,-.150],[1,-.484,-.130],[1.5,-.425,-.096],[2,-.365,-.062],[3,-.246,.007],[4,-.127,.075],[5,-.007,.143],[5.3,.028,.163],[5.5,.052,.174],[5.65,.072,.178],[5.8,.094,.175],[5.9,.109,.168],[5.95,.117,.162],[5.997,.134,.147]])
if ID == 'a6m5': WZ = np.vstack([WZ[WZ[:, 0] < 5.1], [[5.15,.014,.149],[5.28,.037,.149],[5.38,.0585,.1435],[5.44,.0735,.1355],[5.48,.086,.128],[5.5,.1015,.1145]]])
W_B, W_T = Pchip(WZ[:,0], WZ[:,1]), Pchip(WZ[:,0], WZ[:,2]); TWIST = P([[0,2.0],[.7,2.0],[2.3,1.6],[6,-.5]])
def naca_t(f): f = np.clip(f, 0, 1); return 5 * (.2969*np.sqrt(f) - .126*f - .3516*f**2 + .2843*f**3 - .1036*f**4)      # half thickness for t = 1
def camber(f): p, m = .25, .018; return np.where(f < p, m/p**2*(2*p*f - f*f), m/(1-p)**2*((1-2*p) + 2*p*f - f*f))
_f = np.linspace(0, 1, 101)
def wing(x, f, side):
    """x = distance from centreline, f = chord fraction, side = +1 upper / -1 lower -> (s, z)"""
    le, te = W_LE(x), W_TE(x); c = te - le; tw = np.radians(TWIST(x)); lo, hi = W_B(x), W_T(x)
    t = .145
    for _ in range(6):
        u = (camber(_f) + t*naca_t(_f))*c - _f*c*np.tan(tw); l = (camber(_f) - t*naca_t(_f))*c - _f*c*np.tan(tw); t *= (hi - lo) / max(1e-6, u.max() - l.min())
    z0 = hi - u.max(); return le + f*c, z0 + (camber(f) + side*t*naca_t(f))*c - f*c*np.tan(tw)
AIL = (2.27, 5.49); FLP = (.66, 2.27)
def ail_h(x): return 3.650 + (x - 2.27) * (3.180 - 3.650) / 3.22
def flp_h(x): return 3.682 + (x - .7) * (3.507 - 3.682) / 1.57

# ---- tail
ST = np.array([[0,6.62,8.14],[.35,6.707,8.13],[.6,6.801,8.102],[1,6.94,8.058],[1.5,7.112,8.002],[1.9,7.25,7.957],[2.0,7.285,7.942],[2.05,7.302,7.929],[2.1,7.32,7.91],[2.15,7.343,7.884],[2.2,7.376,7.849],[2.25,7.42,7.804],[2.29,7.467,7.757],[2.32,7.514,7.712],[2.338,7.56,7.668]])
S_LE, S_TE = Pchip(ST[:,0], ST[:,1]), Pchip(ST[:,0], ST[:,2]); ELE = (.33, 2.27); EL_H = 7.752
S_Z = P([[0,.118],[.6,.143],[2.34,.190]]); S_H = P([[0,.076],[.35,.070],[.6,.062],[1,.056],[1.5,.047],[2,.036],[2.2,.028],[2.3,.017],[2.338,.006]])    # centre, half thickness
def stab(x, f, side): c = S_TE(x) - S_LE(x); return S_LE(x) + f*c, S_Z(x) + side*S_H(x)*naca_t(f)/.5
FN = np.array([[.28,6.70,8.826],[.40,6.79,8.828],[.44,6.83,8.818],[.47,6.868,8.775],[.5,6.941,8.767],[.55,7.006,8.753],[.6,7.048,8.739],[.8,7.205,8.684],[1,7.362,8.629],[1.2,7.519,8.574],[1.35,7.636,8.532],[1.42,7.691,8.507],[1.48,7.740,8.473],[1.53,7.794,8.432],[1.57,7.848,8.388],[1.6,7.9,8.346],[1.625,7.955,8.3],[1.645,8.016,8.248],[1.655,8.059,8.205],[1.660,8.10,8.16]])
N_LE, N_TE = Pchip(FN[:,0], FN[:,1]), Pchip(FN[:,0], FN[:,2]); N_H = P([[.28,.070],[.5,.062],[1.05,.050],[1.4,.040],[1.55,.032],[1.62,.020],[1.66,.006]])
RUD_H, RUD_B, RUD_HORN, RUD_Z = 8.112, .305, 7.980, 1.387
def fin(z, f, side): c = N_TE(z) - N_LE(z); return N_LE(z) + f*c, side*N_H(z)*naca_t(f)/.5

# ---- atlas: a 9.95 m square sheet. island: origin on the sheet, then the (a, b) range; b runs down the sheet
SHEET = 9.95
ISL = {
 'FR': (.03, .03, .48, 9.08, -.985, .925), 'FL': (.03, 1.96, .48, 9.08, -.985, .925),                      # a = s, b = -arc from the widest point
 'WT': (.03, 3.89, .28, 6.02, 1.68, 4.58), 'WB': (.03, 6.81, .28, 6.02, 1.60, 4.38),                   # a = x, b = s
 'ST': (5.84, 3.88, 0, 2.36, 6.60, 8.15), 'SB': (5.84, 5.46, 0, 2.36, 6.60, 8.15),
 'VR': (5.84, 7.05, 6.78, 8.86, -1.68, -.26), 'VL': (5.84, 8.49, 6.78, 8.86, -1.68, -.26),             # a = s, b = -z
 'GD': (8.30, 3.90, 0, 1.45, 0, .75), 'SP': (8.30, 4.75, 0, 1.45, 0, 1.45),                            # gear covers, plain paint
}
def sheet(isl, a, b): o = ISL[isl]; return o[0] + np.asarray(a) - o[2], o[1] + np.asarray(b) - o[4]
def uv(isl, a, b): X, Y = sheet(isl, a, b); return np.stack([X / SHEET, 1 - Y / SHEET], -1)
