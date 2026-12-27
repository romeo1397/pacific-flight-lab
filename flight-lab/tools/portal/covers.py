#!/usr/bin/env python3
"""The three covers CrazyGames asks for, cut from one picture so that they match:
landscape 1920x1080, portrait 800x1200, square 800x800, each with the game's title and nothing else
(https://docs.crazygames.com/requirements/game-covers/ : no borders, no logos, no words but the title).

  python3 tools/portal/covers.py PICTURE [--title "Pacific Flight Lab"] [--focus 0.54,0.50] [--out dist-portal/media/crazygames]

PICTURE is a photo-mode picture (P, then Enter): wide, with the aircraft and the ship near the focus.
--focus is where the eye should rest, as fractions of the picture's width and height; every crop is laid round it.
Needs Pillow. The fonts are macOS's own (DIN Condensed Bold); another machine falls back to Pillow's default.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SIZES = {'landscape-1920x1080': (1920, 1080), 'portrait-800x1200': (800, 1200), 'square-800x800': (800, 800)}
FONTS = ['/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf', '/System/Library/Fonts/Supplemental/Impact.ttf']
GOLD = (255, 210, 122)  # the game's own accent (#ffd27a)


def font(px):
    for f in FONTS:
        if os.path.exists(f): return ImageFont.truetype(f, px)
    return ImageFont.load_default()


def crop(im, w, h, fx, fy):  # the largest w:h piece of the picture round the focus, kept inside it
    W, H = im.size; k = min(W / w, H / h); cw, ch = round(w * k), round(h * k)
    x = min(max(round(fx * W - cw / 2), 0), W - cw); y = min(max(round(fy * H - ch / 2), 0), H - ch)
    return im.crop((x, y, x + cw, y + ch)).resize((w, h), Image.LANCZOS)


def spaced(d, xy, text, f, gap, **kw):  # text with its letters set apart; returns the width
    x, y = xy
    for c in text:
        d.text((x, y), c, font=f, **kw); x += d.textlength(c, font=f) + gap
    return x - gap - xy[0]


def width(d, text, f, gap): return sum(d.textlength(c, font=f) for c in text) + gap * (len(text) - 1)


def title(im, words):  # the title in the lower part, over a shade that grows towards the bottom edge
    w, h = im.size; lines = words.upper().split(' ', 1) if w < 1200 else [words.upper()]
    if len(lines) == 2 and len(lines[0]) > len(lines[1]) + 4: lines = [words.upper()]
    shade = Image.new('L', (1, h), 0)
    for y in range(h): shade.putpixel((0, y), round(170 * max(0, (y / h - .58) / .42) ** 1.5))
    im = Image.composite(Image.new('RGB', im.size, (6, 14, 22)), im, shade.resize(im.size))
    d = ImageDraw.Draw(im); px = round(w * (.095 if len(lines) == 1 else .17 if h > w else .145)); f = font(px); gap = px * .045  # two lines: smaller on the square, which has the least room under the aircraft
    while max(width(d, t, f, gap) for t in lines) > w * .9: px -= 2; f = font(px); gap = px * .045
    lh = round(px * .92); y = h - round(h * .055) - lh * len(lines)
    soft = Image.new('L', im.size, 0); sd = ImageDraw.Draw(soft)
    for i, t in enumerate(lines): spaced(sd, ((w - width(d, t, f, gap)) / 2, y + i * lh + px * .05), t, f, gap, fill=255)
    im = Image.composite(Image.new('RGB', im.size, (0, 0, 0)), im, soft.filter(ImageFilter.GaussianBlur(px * .09)).point(lambda v: min(255, v * 2)))
    d = ImageDraw.Draw(im)
    for i, t in enumerate(lines):
        x = (w - width(d, t, f, gap)) / 2
        spaced(d, (x, y + i * lh), t, f, gap, fill=GOLD if i == len(lines) - 1 and len(lines) > 1 else (255, 255, 255), stroke_width=max(1, px // 40), stroke_fill=(10, 20, 30))
    if len(lines) == 1:  # one line: the last word in gold, drawn over the white
        head = lines[0].rsplit(' ', 1)[0] + ' '; x = (w - width(d, lines[0], f, gap)) / 2 + width(d, head, f, gap) + gap
        spaced(d, (x, y), lines[0].rsplit(' ', 1)[1], f, gap, fill=GOLD, stroke_width=max(1, px // 40), stroke_fill=(10, 20, 30))
    return im


def main(a):
    if not a or a[0].startswith('-'): sys.exit(__doc__)
    src, words, fx, fy, out = a[0], 'Pacific Flight Lab', .5, .5, os.path.join(os.path.dirname(__file__), '../../dist-portal/media/crazygames')
    for i, v in enumerate(a[1:], 1):
        if v == '--title': words = a[i + 1]
        if v == '--focus': fx, fy = (float(n) for n in a[i + 1].split(','))
        if v == '--out': out = a[i + 1]
    im = Image.open(src).convert('RGB'); os.makedirs(out, exist_ok=True)
    for name, (w, h) in SIZES.items():
        if im.width < w or im.height < h: sys.exit(f'{src} is {im.width}x{im.height}: too small for {name}, the cover would be blurred')
        p = os.path.join(out, f'cover-{name}.png'); title(crop(im, w, h, fx, fy), words).save(p, optimize=True); print('ok  ', os.path.normpath(p), f'{os.path.getsize(p) / 1e6:.1f} MB')


if __name__ == '__main__': main(sys.argv[1:])
