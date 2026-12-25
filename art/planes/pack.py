"""python3 pack.py <id>: merges the baked shadows and writes the game textures (full set, and a small set for distant aircraft)."""
import os, sys, numpy as np; from PIL import Image, ImageFilter; k = sys.argv[1]; H = os.path.dirname(os.path.abspath(__file__)); O, D = f'{H}/out/{k}', f"{os.environ.get('PLANES_DST') or H + '/../../flight-lab/assets'}/{k}"   # PLANES_DST: another folder for the game files
a = np.clip(np.asarray(Image.open(O + '/ao.png').convert('L').filter(ImageFilter.GaussianBlur(1.2)), np.float32)/255*1.05, .25, 1)
import spec; g = spec.Plane(k)
if g.d.get('fine'): # the shadows were baked before the second pass: a region that was empty then has none, and shade baked where one shape stands inside another looks like dirt
    a = np.maximum(a, .50); f = a.shape[0]/g.SHEET
    for i, (x, y, u0, u1, v0, v1) in g.ISL.items():
        if i == 'NB' or g.d.get('swing') and i in ('WT', 'WB'): q = a[int((y - .1)*f):int((y + v1 - v0 + .1)*f), int((x - .1)*f):int((x + u1 - u0 + .1)*f)]; q[:] = 1 if i == 'NB' else np.maximum(q, .85)
orm = np.asarray(Image.open(O + '/orm.png').resize((2048, 2048), Image.LANCZOS)).copy(); orm[..., 0] = (a*255).astype(np.uint8); Image.fromarray(orm).resize((1024, 1024), Image.LANCZOS).save(D + '/orm.webp', quality=88, method=4)
b = np.asarray(Image.open(O + '/base.png'), np.float32); n = b.shape[0]; q = np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((n, n), Image.BICUBIC), np.float32)/255; I = Image.fromarray(np.clip(b*(.72 + .28*q)[..., None], 0, 255).astype(np.uint8)); I.save(D + '/base.webp', quality=89, method=4); I.resize((1024, 1024), Image.LANCZOS).save(D + '/base_s.webp', quality=86, method=4)
Image.open(O + '/normal.png').resize((2048, 2048), Image.LANCZOS).save(D + '/normal.webp', quality=92, method=4); print(k, {f: f'{os.path.getsize(D + "/" + f)/1e6:.2f}' for f in sorted(os.listdir(D))})
