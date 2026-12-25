"""Merges the baked occlusion and writes compact textures for the game."""
import os, numpy as np; from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); import sys; sys.path.insert(0, H); import geom as g; D = H + '/../../flight-lab/assets/' + g.ID; O = H + '/' + g.OUT
ao = Image.open(O + '/ao.png').convert('L').filter(ImageFilter.GaussianBlur(1.2)); a = np.asarray(ao, np.float32) / 255; a = np.clip(a * 1.05, 0, 1)
import sys; sys.path.insert(0, H); import geom as g
def patch(isl, a0, a1, b0, b1, lim): X, Y = g.sheet(isl, [a0, a1], [b0, b1]); k = 2048 / g.SHEET; q = a[int(Y[0]*k):int(Y[1]*k)+1, int(X[0]*k):int(X[1]*k)+1]; q[q < lim] = 1      # gear covers and doors sit where the bake saw an open well
patch('SP', 0, 1.45, 0, 1.45, 2); patch('WB', .28, 1.95, 1.66, 2.60, .6)
orm = np.asarray(Image.open(O + '/orm.png').resize((2048, 2048), Image.LANCZOS)).copy(); orm[..., 0] = (a * 255).astype(np.uint8); Image.fromarray(orm).save(D + '/orm.webp', quality=88, method=4)
base = np.asarray(Image.open(O + '/base.png'), np.float32); k = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((4096, 4096), Image.BICUBIC), np.float32) / 255
Image.fromarray(np.clip(base * (.72 + .28 * k)[..., None], 0, 255).astype(np.uint8)).save(D + '/base.webp', quality=90, method=4); Image.open(O + '/normal.png').save(D + '/normal.webp', quality=93, method=4); g.ID == 'a6m2' or Image.open(D + '/base.webp').resize((1024, 1024), Image.LANCZOS).save(D + '/base_s.webp', quality=86, method=4)
print({f: f'{os.path.getsize(D + "/" + f) / 1e6:.1f} MB' for f in sorted(os.listdir(D))}, 'mean AO', a.mean().round(2))
