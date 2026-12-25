"""Packs what bake.py has left in out/ for the game: shadows as WebP, the two painted flight decks, the ships' data.
  python3 pack.py <ship> ...            only writes out/<ship>_ao.webp (and out/<ship>_deck.webp for a carrier)
  python3 pack.py --stage <ship> ...    and puts these ships into flight-lab/assets/ships/next/, where the game finds them when its address ends in ?ships=next
                                        (every other ship there is a link to the game's own file): for looking at a ship before the game gets it
  python3 pack.py --install <ship> ...  and puts them into flight-lab/assets/ships/, each file written beside its place and then moved onto it,
                                        so the game never loads half a file. Only the ships named are touched."""
import json, os, sys, shutil, numpy as np; from PIL import Image, ImageDraw, ImageFont, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); O = H + '/out'; G = os.path.normpath(H + '/../../flight-lab/assets/ships'); W, Q = 4096, 512; ids = [a for a in sys.argv[1:] if not a.startswith('--')]; rng = None
def noise(w, h, a, b): return np.asarray(Image.fromarray((rng.random((b, a))*255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32)/255
def deck(sid, L, wid, base, across, lines):
    global rng; rng = np.random.default_rng(dict(cv6=4, akagi=5)[sid]); im = np.ones((Q, W, 3), np.float32)*np.array(base); X = np.arange(W)/W*L; Y = np.arange(Q)/Q*wid; tone = rng.random((400, 3000))
    if across: p = (X/.15).astype(int); q = (Y/6.5).astype(int); im *= (1 + (tone[q][:, p % 3000] - .5)*.13)[..., None]; im *= (1 - .22*((X % 1.22) < .07))[None, :, None]          # planks across the ship, tie-down strips
    else: p = (Y/.2).astype(int); q = (X/8).astype(int); im *= (1 + (tone[p % 400][:, q] - .5)*.17)[..., None]; im *= (1 - .10*((X % 8) < .06))[None, :, None]
    im *= (.80 + .40*noise(W, Q, 60, 9))[..., None]*(.90 + .2*noise(W, Q, 500, 60))[..., None]; c = np.exp(-((Y - wid/2)/(wid*.16))**2)[:, None]; land = np.exp(-((X - L*.80)/(L*.16))**2)[None]; im *= (1 - .34*c*land*(.5 + noise(W, Q, 90, 70)))[..., None]
    I = Image.fromarray(np.clip(im*255, 0, 255).astype(np.uint8)); m = Image.new('L', (W, Q), 0); d = ImageDraw.Draw(m); s = lambda x: x/L*W; t = lambda y: (y/wid + .5)*Q; lines(I, m, d, s, t); wear = (.55 + .45*noise(W, Q, 700, 90))*(np.asarray(m, np.float32)/255); I = np.asarray(I, np.float32); I = I + (np.array([214, 212, 200]) - I)*(wear*.86)[..., None]; Image.fromarray(I.astype(np.uint8)).save(f'{O}/{sid}_deck.webp', quality=88, method=4)
dark = (24, 27, 30)
def en(I, m, d, s, t):
    k = ImageDraw.Draw(I)
    for x in (50, 118, 186): k.rectangle([s(x), t(-7.3), s(x + 13.4), t(7.3)], outline=dark, width=2)
    for x in np.arange(158, 226, 7.2): k.line([s(x), t(-12), s(x), t(12)], fill=(16, 17, 18), width=1)
    for x in np.arange(8, 236, 7): d.rectangle([s(x), t(-.2), s(x + 4), t(.2)], fill=230)
    for q in (-1, 1): [d.rectangle([s(x), t(q*8.4 - .14), s(x + 4), t(q*8.4 + .14)], fill=150) for x in np.arange(8, 236, 7)]
    f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Narrow Bold.ttf', 150); n = Image.new('L', (120, 150), 0); ImageDraw.Draw(n).text((22, -14), '6', font=f, fill=215); n = n.rotate(90, expand=True).resize((int(s(15)), int(9.5/26.2*Q))); m.paste(n, (int(s(9)), int(t(-4.75))), n)
def ak(I, m, d, s, t):
    k = ImageDraw.Draw(I)
    for x, w, h in ((66, 11.8, 16), (150, 11.8, 13), (199, 12.8, 8.4)): k.rectangle([s(x), t(-h/2), s(x + w), t(h/2)], outline=(52, 42, 30), width=2)
    k.ellipse([s(12) - s(8.2), t(-8.2), s(12) + s(8.2), t(8.2)], fill=(150, 38, 28))
    for x in np.arange(172, 236, 7.8): k.line([s(x), t(-13.5), s(x), t(13.5)], fill=(30, 27, 22), width=1)
    for y in (0, -9, 9): d.rectangle([s(26), t(y - .2), s(240), t(y + .2)], fill=225)
    for i in range(9): (d.rectangle([s(239.5), t(-13.5 + i*3), s(246), t(-12 + i*3)], fill=235), k.rectangle([s(239.5), t(-12 + i*3), s(246), t(-10.5 + i*3)], fill=(148, 40, 30)))
DECKS = dict(cv6=lambda: deck('cv6', 243, 26.2, (.27, .325, .375), True, en), akagi=lambda: deck('akagi', 246.5, 30.4, (.60, .50, .35), False, ak))
def put(src, dst): shutil.copyfile(src, dst + '.part'); os.replace(dst + '.part', dst)
for s in ids:
    a = np.asarray(Image.open(f'{O}/{s}_ao.png').convert('L').filter(ImageFilter.GaussianBlur(.8)), np.float32)/255; Image.fromarray((np.clip(.30 + .74*a, 0, 1)*255).astype(np.uint8)).save(f'{O}/{s}_ao.webp', quality=82, method=4)
    if s in DECKS and '--deck' in sys.argv: DECKS[s]()   # the painted flight decks stay as the game has them unless --deck asks for new ones
to = G + '/next' if '--stage' in sys.argv else G if '--install' in sys.argv else None
if to:
    os.makedirs(to, exist_ok=True); data = json.load(open(G + '/ships.json'))
    if to != G:
        for f in os.listdir(G):
            if f.endswith(('.glb', '.webp')) and (os.path.islink(f'{to}/{f}') or not os.path.exists(f'{to}/{f}')) and f.split('.')[0].split('_')[0] not in ids: os.path.lexists(f'{to}/{f}') and os.remove(f'{to}/{f}'); os.symlink(f'../{f}', f'{to}/{f}')
        put(H + '/measure.js', to + '/measure.js')   # the tool that times a ship in the game
        if os.path.exists(to + '/ships.json'): data['ships'].update({k: v for k, v in json.load(open(to + '/ships.json'))['ships'].items() if v.get('staged')})   # ships staged earlier stay staged
    for s in ids:
        for f in (f'{s}.glb', f'{s}_ao.webp') + ((f'{s}_deck.webp',) if s in DECKS and '--deck' in sys.argv else ()): os.path.islink(f'{to}/{f}') and os.remove(f'{to}/{f}'); put(f'{O}/{f}', f'{to}/{f}')
        data['ships'][s] = dict(id=s, **json.load(open(f'{O}/{s}.json')), **(dict(staged=1) if to != G else {}))
    json.dump(data, open(to + '/ships.json.part', 'w'), separators=(',', ':')); os.replace(to + '/ships.json.part', to + '/ships.json')
    if to == G and os.path.exists(G + '/next/ships.json'):   # installed: the staged copy has done its work, the staging folder points at the game's own file again
        nx = json.load(open(G + '/next/ships.json'))
        for s in ids:
            for f in (f'{s}.glb', f'{s}_ao.webp') + ((f'{s}_deck.webp',) if s in DECKS and '--deck' in sys.argv else ()): os.path.lexists(f'{G}/next/{f}') and os.remove(f'{G}/next/{f}'); os.symlink(f'../{f}', f'{G}/next/{f}')
            nx['ships'][s] = data['ships'][s]
        json.dump(nx, open(G + '/next/ships.json.part', 'w'), separators=(',', ':')); os.replace(G + '/next/ships.json.part', G + '/next/ships.json')
    print('->', to, {f: os.path.getsize(f'{to}/{f}')//1000 for f in sorted(os.listdir(to)) if f.split('.')[0].split('_')[0] in ids})
