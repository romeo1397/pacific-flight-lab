#!/usr/bin/env python3
# Makes the copy of the game that is uploaded to a games portal:
#
#   python3 tools/portal/pack.py poki          dist-portal/poki/         and dist-portal/pacific-flight-lab-poki.zip
#   python3 tools/portal/pack.py crazygames    dist-portal/crazygames/   and dist-portal/pacific-flight-lab-crazygames.zip
#   python3 tools/portal/pack.py itch          dist-portal/itch/         and dist-portal/pacific-flight-lab-itch.zip
#   python3 tools/portal/pack.py all           the three of them
#   ... --api=https://pacific-flight-lab.pages.dev   or --api=off: where this copy asks for the rooms of two players (see PORTALS for what each gets otherwise)
#   ... --debug=off | --debug=on    without or with window.__lab, the hook the tests drive the game by (see PORTALS: Poki's copy never has it unless asked)
#   ... --without=atom,ohka         a copy without the atomic bomb and/or the Ohka, should a portal's review ask for it: the game's list loses them
#                                   (src/aircraft.js), and the Ohka's model is not packed. Nothing is left out unless this is given.
#
# It takes the same files tools/web.py puts on the game's own site (index.html, src/, the finished files of assets/, the parts of three.js the game loads)
# and leaves out what only that site needs: the pages for reading, sitemap.xml, llms.txt, robots.txt, _headers, 404.html, the picture for link previews,
# and functions/ (the rooms stay on our own server). In index.html it writes which portal the copy is for (<meta name="portal">, read by src/portal.js),
# adds the portal's kit (a <script> from the portal's own servers: nothing of it is downloaded here), takes out what search engines read, and where the
# portal allows no links out of the game it replaces the links under the menu by the credits, folded away inside the game.
# Nothing is sent anywhere, and nothing outside dist-portal/ is written: dist/ and the game's own files are only read.
import gzip, html, json, os, re, shutil, subprocess, sys, tempfile, zipfile

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'dist-portal')
SITE = 'https://pacific-flight-lab.pages.dev'
THREE = os.path.join(ROOT, 'node_modules', 'three')
MAP = {"./node_modules/three/build/three.module.js": "./vendor/three/build/three.module.js", "./node_modules/three/examples/jsm/": "./vendor/three/examples/jsm/"}  # as in tools/web.py
SKIP_DIRS = {'next'}  # work in progress that the game does not load (as in tools/web.py)
SKIP_FILES = {'assets/og.jpg'}  # the picture a link to our site shows: no page of a portal build names it
MARK = '.made-by-pack.py'
LEFT_OUT = {'ohka': ['ohka'], 'atom': []}  # --without: the folders of assets/ that go with each (the atomic bomb is drawn by code, src/atom.js, and has no files)
MB = 1024 * 1024

# What each portal gets. debug: has the copy window.__lab (a published game should not hand its players a console to drive it by; the other two keep it until they are tested). sdk: its kit. links: may the game lead out of itself. api: where the rooms are asked for ('off': two players over the internet is not offered).
# limits: (files, bytes in all, bytes in one file, bytes fetched before play) as the portal's own pages give them; None where they give no number.
PORTALS = {
    'poki': {'sdk': 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js', 'links': False, 'api': 'off', 'debug': 'off',  # Poki blocks every request that leaves the game until it has approved the address (Poki for Developers, Settings, CSP)
             'limits': (None, None, None, None), 'says': 'no numbers; "players tend to leave if loading takes more than 10 seconds"'},
    'crazygames': {'sdk': 'https://sdk.crazygames.com/crazygames-sdk-v3.js', 'links': False, 'api': SITE, 'debug': 'on',
                   'limits': (1500, 250 * MB, None, 50 * MB), 'says': 'at most 1,500 files, 250 MB in all, 50 MB before the first gameplayStart (20 MB to be shown on the mobile homepage); without the SDK the whole build counts: 50 MB'},
    'itch': {'sdk': None, 'links': True, 'api': SITE, 'debug': 'on',
             'limits': (1000, 500 * MB, 200 * MB, None), 'says': 'at most 1,000 files, 500 MB unpacked, 200 MB in one file, 240 characters in a path'},
}


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def copy(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst)


def tree(name, root=ROOT):
    """Every finished file under root/name, as paths from root (as tools/web.py does it)."""
    for folder, dirs, files in os.walk(os.path.join(root, name)):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and not d.startswith('.'))
        for f in sorted(files):
            if not f.startswith('.'):
                yield os.path.relpath(os.path.join(folder, f), root).replace(os.sep, '/')


def three_files():
    """The files of three.js the game loads: what its own files import, and what those import in turn (as tools/web.py does it)."""
    want, seen = ['build/three.module.js'], set()
    sources = [read(os.path.join(ROOT, 'index.html'))] + [read(os.path.join(ROOT, p)) for p in tree('src') if p.endswith('.js')]
    for text in sources:
        want += ['examples/jsm/' + m for m in re.findall(r"""['"]three/addons/([^'"]+)['"]""", text)]
    while want:
        rel = os.path.normpath(want.pop())
        if rel in seen:
            continue
        path = os.path.join(THREE, rel)
        if not os.path.isfile(path):
            sys.exit(f'three.js has no {rel}: run npm install in {ROOT}')
        seen.add(rel)
        for m in re.findall(r"""(?:from|import)\s*\(?\s*['"](\.{1,2}/[^'"]+)['"]""", read(path)):
            want.append(os.path.join(os.path.dirname(rel), m))
    return sorted(s.replace(os.sep, '/') for s in seen)


def once(page, old, new, what):
    if page.count(old) != 1:
        sys.exit(f'index.html does not have {what} exactly once ({old[:60]}): tools/portal/pack.py has to be taught the new page')
    return page.replace(old, new)


def credits_page():
    """The credits and the licences as one page of plain text inside the build: the addresses in it are text, not links."""
    parts = [('Credits', os.path.join(ROOT, 'CREDITS.md')), ('Licences in full', os.path.join(ROOT, '..', 'NOTICE.md')), ('Licence of the code (MIT)', os.path.join(ROOT, '..', 'LICENSE')),
             ('Licence of the artwork', os.path.join(ROOT, '..', 'LICENSE-ASSETS.md')), ('Licence of three.js (MIT)', os.path.join(THREE, 'LICENSE'))]
    body = ''.join(f'<h2>{html.escape(t)}</h2><pre>{html.escape(read(p))}</pre>' for t, p in parts if os.path.isfile(p))
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Credits and licences: Pacific Flight Lab</title>'
            '<style>html{background:#0b1a24;color:#eef3f2;font:13px/1.5 "Avenir Next","Helvetica Neue",sans-serif}body{margin:0;padding:12px 16px 24px}h2{font-size:15px;margin:18px 0 6px;color:#ffd27a}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;margin:0;color:#c9d6d8}</style></head>'
            f'<body>{body}</body></html>\n')


def privacy_page():
    """The privacy page of our site (tools/site/pages.mjs, text.mjs), English and then Chinese, as one page inside the build for the portals that allow no links out:
    its links become their addresses in plain text."""
    if not shutil.which('node'):
        sys.exit('node is needed to write the privacy page (tools/site/pages.mjs)')
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['node', os.path.join(ROOT, 'tools', 'site', 'pages.mjs'), tmp, SITE], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        mains = [re.search(r'<main>(.*?)</main>', read(os.path.join(tmp, *where, 'privacy', 'index.html')), flags=re.S).group(1) for where in ((), ('zh',))]
    body = ''
    for m in mains:
        m = re.sub(r'<p class="(?:crumbs|cta)">.*?</p>', '', m, flags=re.S)
        m = re.sub(r'<a\b[^>]*\bhref="(https?://[^"]+)"[^>]*>(.*?)</a>', r'\2 (\1)', m, flags=re.S)
        body += '<section>' + re.sub(r'<a\b[^>]*>(.*?)</a>', r'\1', m, flags=re.S) + '</section>'
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Privacy policy: Pacific Flight Lab</title>'
            '<style>html{background:#0b1a24;color:#e6eeee;font:14px/1.6 "Avenir Next","Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif}body{margin:0;padding:12px 16px 24px;overflow-wrap:anywhere}h1{font-size:19px;margin:6px 0 8px}'
            'h2{font-size:15px;margin:18px 0 6px;color:#ffd27a}p,li{margin:6px 0}ul{padding-left:20px}section+section{margin-top:28px;padding-top:12px;border-top:1px solid #34525f}code{font:inherit;color:#ffd27a}</style></head>'
            f'<body>{body}</body></html>\n')


def page_for(portal, api, debug='on', without=()):
    """index.html for this portal."""
    P, page = PORTALS[portal], read(os.path.join(ROOT, 'index.html'))
    for old, new in MAP.items():
        page = once(page, old, new, 'the address of three.js')
    # what search engines and link previews read: the copy on a portal is not the page they should find
    page, n = re.subn(r'<title>.*?</title>', '<title>Pacific Flight Lab</title>', page, count=1, flags=re.S)
    if n != 1:
        sys.exit('index.html has no <title>')
    for pat in (r'<link rel="canonical"[^>]*>', r'<link rel="alternate"[^>]*>', r'<meta property="og:[^"]*"[^>]*>', r'<meta name="twitter:[^"]*"[^>]*>', r'<script type="application/ld\+json">.*?</script>'):
        page = re.sub(pat + r'\n?', '', page, flags=re.S)
    tags = f'<meta name="portal" content="{portal}"><meta name="portal-api" content="{api}">' + ('<meta name="portal-debug" content="off">' if debug == 'off' else '') + (f'<meta name="portal-without" content="{" ".join(without)}">' if without else '')
    page = once(page, '<meta charset="utf-8">', '<meta charset="utf-8">' + tags, 'its <meta charset>')
    if P['sdk']:
        page = once(page, '</head>', f'<script src="{P["sdk"]}"></script></head>', '</head>')
    # the line of links under the menu: our site's pages for reading, and the credits
    foot = re.search(r'<p class="brief"[^>]*>(?:(?!</p>).)*?CREDITS\.md(?:(?!</p>).)*?</p>', page, flags=re.S)
    if not foot:
        sys.exit('index.html has no line of links with CREDITS.md under the menu: tools/portal/pack.py has to be taught the new page')
    if P['links']:
        line = foot.group(0).replace('./CREDITS.md', './credits.html')
    else:  # no way out of the game: the credits (which the licences of the artwork ask for) are folded away in the menu, in a frame of the build's own
        line = ('<details class="fold" id="credits"><summary><b>Credits and licences</b></summary><div class="in">'
                '<iframe src="./credits.html" loading="lazy" title="Credits and licences" style="display:block;width:100%;height:min(60vh,520px);box-sizing:border-box;border:1px solid #34525f;border-radius:6px;background:#0b1a24"></iframe></div></details>'
                '<details class="fold" id="privacy"><summary><b>Privacy</b></summary><div class="in">'
                '<iframe src="./privacy.html" loading="lazy" title="Privacy policy" style="display:block;width:100%;height:min(60vh,520px);box-sizing:border-box;border:1px solid #34525f;border-radius:6px;background:#0b1a24"></iframe></div></details>')
    page = page[:foot.start()] + line + page[foot.end():]
    out = re.findall(r'<a\b[^>]*\bhref="(?:https?:)?//[^"]*"', page)
    if out and not P['links']:
        sys.exit(f'{portal} allows no links out of the game, and index.html still has: ' + ', '.join(out))
    if not P['links'] and (SITE in page.replace(tags, '') or 'github.com' in page):
        sys.exit(f'{portal}: index.html still names our own site or GitHub outside the portal tags')
    return page


def js_graph(out, page):
    """The script files the page fetches by itself before anything can be clicked: its module and everything that module imports (statically), in turn."""
    imports = json.loads(re.search(r'<script type="importmap">(.*?)</script>', page, flags=re.S).group(1))['imports']
    def resolve(spec, frm):
        if spec.startswith('.'):
            return os.path.normpath(os.path.join(os.path.dirname(frm), spec)).replace(os.sep, '/')
        if spec in imports:
            return os.path.normpath(imports[spec]).replace(os.sep, '/')
        for k, v in imports.items():
            if k.endswith('/') and spec.startswith(k):
                return os.path.normpath(v + spec[len(k):]).replace(os.sep, '/')
        return None
    want, seen = [os.path.normpath(s).replace(os.sep, '/') for s in re.findall(r'<script type="module" src="([^"]+)"', page)], set()
    while want:
        rel = want.pop()
        if rel in seen or not os.path.isfile(os.path.join(out, rel)):
            continue
        seen.add(rel)
        text = read(os.path.join(out, rel))
        for spec in re.findall(r"""\b(?:import|export)\b\s*(?:[\w*${}\s,]+?\bfrom\b\s*)?["']([^"']+)["']""", text):  # not import('...'): that is fetched when it is first needed
            to = resolve(spec, rel)
            if to:
                want.append(to)
        if rel == 'src/main.js':  # the worker that keeps the clock while the page is hidden is started as the module runs
            want += [os.path.normpath(os.path.join('src', m)).replace(os.sep, '/') for m in re.findall(r"new Worker\(new URL\('([^']+)', import\.meta\.url\)", text)]
    return sorted(seen)


def startup(out, page):
    """What a first visit downloads, in the order the game asks for it. Read from the loaders in src/ (named below), not measured in a browser.
    Measured once for comparison (2026-12-26, Chrome, the itch build from a local server, menu open, ships loaded): 30.4 MB against the 28.0 MB this
    gave (A to D). The 2.4 MB between them was one more aircraft in full detail (the first enemy type), which depends on what the game puts in the air."""
    have = lambda rel: os.path.isfile(os.path.join(out, rel))
    src = lambda name: read(os.path.join(out, 'src', name))
    main, planes, islands, ships = src('main.js'), src('planes.js'), src('islands.js'), src('ships.js')
    drift = [w for w, ok in (('planes.js loadLow: <id>_lod.glb and base_s.webp', "'_lod.glb'" in planes and "'base_s.webp'" in planes),
                             ('planes.js loadFull: <id>.glb, base.webp, normal.webp, orm.webp', "'normal.webp'" in planes and "'orm.webp'" in planes),
                             ('islands.js loadIslands: assets/islands/<map>.json and .bin', "'./assets/islands/'" in islands and "'.bin'" in islands),
                             ('ships.js loadFleet: ships.json, <ship>.glb, _ao.webp, _deck.webp', "'ships.json'" in ships and '_ao.webp' in ships),
                             ('main.js: islands and all the simple aircraft are awaited before begin()', 'loadIslands(scene, MAP), loadAllLow(' in main)) if not ok]
    models = sorted(d for d in os.listdir(os.path.join(out, 'assets')) if have(f'assets/{d}/{d}_lod.glb'))
    first = (re.search(r"let choice = '(\w+)'", main) or [None, 'a6m2'])[1]
    first = first if first in models else models[0]
    a = ['index.html'] + js_graph(out, page)
    b = ['assets/islands/islands.json', 'assets/islands/islands.bin'] + [f for m in models for f in (f'assets/{m}/{m}_lod.glb', f'assets/{m}/base_s.webp')]
    c1 = [f'assets/{first}/{f}' for f in (f'{first}.glb', 'base.webp', 'normal.webp', 'orm.webp')] + ['src/sound-worklet.js']
    c2 = [f for f in tree('assets/ships', out) if f.count('/') == 2]
    stages = [('A', 'the page and its code (index.html, the game\'s modules, three.js)', a), ('B', f'awaited before the first flight can begin: the first map and the simple model of all {len(models)} aircraft', b),
              ('C', f'the first aircraft in full detail ({first}) and the sound, fetched as he starts', c1), ('D', 'the ships, fetched in the background (needed to start on the carrier)', c2)]
    missing = [f for _, _, files in stages for f in files if not have(f)]
    return stages, drift, missing


def size(out, files):
    return sum(os.path.getsize(os.path.join(out, f)) for f in files)


def squeezed(out, files):
    """The bytes if the portal's servers send text compressed and everything else as it is (scripts and JSON shrink; glb, bin and webp are counted whole)."""
    n = 0
    for f in files:
        with open(os.path.join(out, f), 'rb') as h:
            data = h.read()
        n += len(gzip.compress(data, 6)) if f.endswith(('.js', '.json', '.html', '.css')) else len(data)
    return n


def pack(portal, api, debug, without):
    P, out = PORTALS[portal], os.path.join(OUT, portal)
    if os.path.exists(out):
        if not os.path.exists(os.path.join(out, MARK)):
            sys.exit(f'{out} was not made by this script: it is left alone. Move it away and run this again.')
        shutil.rmtree(out)
    os.makedirs(out)
    open(os.path.join(out, MARK), 'w').close()
    write(os.path.join(OUT, '.gitignore'), '*\n')  # what is made here is never checked in

    page = page_for(portal, api, debug, without)
    gone = tuple(f'assets/{d}/' for w in without for d in LEFT_OUT[w])
    write(os.path.join(out, 'index.html'), page)
    write(os.path.join(out, 'credits.html'), credits_page())
    if not P['links']:  # where the game may lead nowhere, the privacy page comes along (elsewhere the menu's link goes to the one on our site)
        write(os.path.join(out, 'privacy.html'), privacy_page())
    for rel in list(tree('src')) + [r for r in tree('assets') if r not in SKIP_FILES and not r.startswith(gone or ('\0',))]:
        copy(os.path.join(ROOT, rel), os.path.join(out, rel))
    for rel in three_files():
        copy(os.path.join(THREE, rel), os.path.join(out, 'vendor', 'three', rel))
    copy(os.path.join(THREE, 'LICENSE'), os.path.join(out, 'vendor', 'three', 'LICENSE.txt'))  # with an ending, so that no portal takes it for an unknown kind of file

    left = [p for p in tree('src') if p.endswith('.js') and 'node_modules' in read(os.path.join(ROOT, p))]
    if left:
        sys.exit('these files still name node_modules, which the build does not have: ' + ', '.join(left))

    files = sorted(f for f in (list(tree('.', out))) if f != MARK)
    files = [f[2:] if f.startswith('./') else f for f in files]
    total, (big, bigname) = size(out, files), max((os.path.getsize(os.path.join(out, f)), f) for f in files)
    zpath = os.path.join(OUT, f'pacific-flight-lab-{portal}.zip')
    if os.path.exists(zpath):
        os.remove(zpath)
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for f in files:
            z.write(os.path.join(out, f), f)
    with zipfile.ZipFile(zpath) as z:
        names = z.namelist()
        if 'index.html' not in names or len(names) != len(files) or z.testzip():
            sys.exit(f'{zpath} is not right: index.html is not at its root, or files are missing')

    stages, drift, missing = startup(out, page)
    print(f'\n== {portal} ==')
    print(f'folder  {os.path.relpath(out, ROOT)}/   {len(files)} files, {total / 1e6:.1f} MB; the largest is {bigname}, {big / 1e6:.1f} MB; the longest path has {max(map(len, files))} characters')
    print(f'zip     {os.path.relpath(zpath, ROOT)}   {os.path.getsize(zpath) / 1e6:.1f} MB, index.html at its root, {len(names)} files')
    print(f'left    window.__lab (the test hook): {"kept" if debug == "on" else "taken out"}; without: {", ".join(without) or "nothing left out"}')
    print(f'portal  <meta name="portal" content="{portal}">, rooms for two players: {api}, kit: {P["sdk"] or "none"}, links out of the game: {"kept" if P["links"] else "taken out (credits folded into the menu)"}')
    print('start-up download of a first visit (an estimate: read from what index.html and src/main.js fetch as the page loads, see startup() in this file; not measured in a browser):')
    run = run2 = 0
    for key, what, fs in stages:
        fs = [f for f in fs if f not in missing]
        s, q = size(out, fs), squeezed(out, fs)
        run, run2 = run + s, run2 + q
        print(f'  {key}  {s / 1e6:6.2f} MB ({q / 1e6:5.2f} MB with scripts and JSON compressed in transit), {len(fs):3d} files: {what}')
        if key == 'B':
            menu = (run, run2)
        if key == 'C':
            play = (run, run2)
    print(f'  until the menu can be used (A + B):                        {menu[0] / 1e6:6.2f} MB ({menu[1] / 1e6:5.2f} MB compressed in transit)')
    print(f'  until he flies, if he clicks Start at once (A + B + C):    {play[0] / 1e6:6.2f} MB ({play[1] / 1e6:5.2f} MB)')
    print(f'  with the ships too, which load meanwhile (A + B + C + D):  {run / 1e6:6.2f} MB ({run2 / 1e6:5.2f} MB)   the rest, {(total - run) / 1e6:.1f} MB, is fetched only when a map or an aircraft is chosen')
    print('  not counted: the first enemy aircraft in full detail (about 2.4 MB when it was measured in a browser), and the portal\'s own kit')
    nfiles, nall, none, nplay = P['limits']
    checks = [(nfiles, len(files), 'files'), (nall, total, 'bytes in all'), (none, big, 'bytes in the largest file'), (nplay, run, 'bytes before play (A to D, uncompressed)')]
    for limit, got, what in checks:
        if limit is not None:
            print(f'  {"ok  " if got <= limit else "OVER"}  {what}: {got:,} of {limit:,} allowed')
    print(f'  {portal} says: {P["says"]}')
    if portal == 'itch' and max(map(len, files)) > 240:
        print('  OVER  a path is longer than 240 characters')
    for w in drift:
        print(f'  WARNING  the loader is no longer as this script reads it ({w}): the estimate above may be wrong')
    for f in missing:
        print(f'  WARNING  expected at start-up but not in the build: {f}')
    if "portal.js'" not in read(os.path.join(ROOT, 'src', 'main.js')):
        print('  NOT YET  src/main.js does not import ./portal.js: the kit is in the page but the game never calls it')
    for name, text in ((p, read(os.path.join(ROOT, p))) for p in tree('src') if p.endswith('.js')):
        hits = sorted(set(re.findall(r'https?://[\w./-]+', text)))
        if hits and name != 'src/portal.js':
            print(f'  note  {name} names: {", ".join(hits[:6])}{" ..." if len(hits) > 6 else ""}')
    site = os.path.join(ROOT, 'dist')
    if os.path.isdir(site):  # the same set of files as the site's own build?
        theirs = {f for d in ('src', 'assets', 'vendor') for f in tree(d, site)} - SKIP_FILES - {'vendor/three/LICENSE'}
        ours = {f for f in files if f.split('/')[0] in ('src', 'assets', 'vendor')} - {'vendor/three/LICENSE.txt'}
        diff = sorted(theirs ^ ours)
        print('  same game files as dist/ (the last tools/web.py)' if not diff else f'  note  {len(diff)} file(s) differ from dist/ (run tools/web.py again if it is old): ' + ', '.join(diff[:8]) + (' ...' if len(diff) > 8 else ''))


def main(argv):
    args = [a for a in argv if not a.startswith('--')]
    opt = lambda name: next((a.split('=', 1)[1] for a in argv if a.startswith(f'--{name}=')), None)
    api, debug, without = opt('api'), opt('debug'), opt('without')
    usage = 'usage: python3 tools/portal/pack.py <poki|crazygames|itch|all> [--api=https://the-site | --api=off] [--debug=on | --debug=off] [--without=atom,ohka]'
    if len(args) != 1 or args[0] not in (*PORTALS, 'all') or any(a.startswith('--') and a.split('=', 1)[0] not in ('--api', '--debug', '--without') for a in argv):
        sys.exit(usage)
    if api is not None and not (api == 'off' or re.fullmatch(r'https://[\w.-]+(:\d+)?', api)):
        sys.exit('--api takes an https address with no path, or off')
    if debug not in (None, 'on', 'off'):
        sys.exit('--debug takes on or off')
    without = tuple(sorted(set(w for w in (without or '').split(',') if w)))
    if any(w not in LEFT_OUT for w in without):
        sys.exit('--without takes atom, ohka or both (atom,ohka)')
    for portal in (PORTALS if args[0] == 'all' else [args[0]]):
        pack(portal, api if api is not None else PORTALS[portal]['api'], debug or PORTALS[portal]['debug'], without)


if __name__ == '__main__':
    main(sys.argv[1:])
