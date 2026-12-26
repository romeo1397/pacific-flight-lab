#!/usr/bin/env python3
# Makes dist/: the files a browser needs to play the game, and nothing else, ready to be put on the game's site (see README.md, "Put your own copy on the internet").
#
#   python3 tools/web.py            then, to look at the result:  python3 tools/serve.py --rooms --root=dist 8953
#
# It copies index.html, src/, assets/ (finished files only), CREDITS.md and the parts of three.js the game really loads (into
# vendor/three, because a site does not serve a folder called node_modules), and points index.html at that copy.
# Tests, tools, notes and work in progress are left out. Nothing is sent anywhere: this only writes the folder.
import os, re, shutil, subprocess, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT = os.path.join(ROOT, 'dist')
SITE = 'https://pacific-flight-lab.pages.dev'  # where the game is played: named in robots.txt and sitemap.xml, and in index.html (canonical, og:url)
MARK = os.path.join(OUT, '.made-by-web.py')
THREE = os.path.join(ROOT, 'node_modules', 'three')
MAP = {"./node_modules/three/build/three.module.js": "./vendor/three/build/three.module.js", "./node_modules/three/examples/jsm/": "./vendor/three/examples/jsm/"}
SKIP_DIRS = {'next'}  # work in progress that the game does not load
LIMIT_FILES, LIMIT_SIZE = 20000, 25 * 1024 * 1024  # what Cloudflare Pages takes: files in a site, bytes in one file


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def copy(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst)


def tree(name):
    """Every finished file under ROOT/name, as paths from ROOT."""
    for folder, dirs, files in os.walk(os.path.join(ROOT, name)):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and not d.startswith('.'))
        for f in sorted(files):
            if not f.startswith('.'):
                yield os.path.relpath(os.path.join(folder, f), ROOT)


def three_files():
    """The files of three.js the game loads: what its own files import, and what those import in turn."""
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
    return sorted(seen)


if os.path.exists(OUT):
    if not os.path.exists(MARK):
        sys.exit(f'{OUT} was not made by this script: it is left alone. Move it away and run this again.')
    shutil.rmtree(OUT)
os.makedirs(OUT)
open(MARK, 'w').close()

page = read(os.path.join(ROOT, 'index.html'))
for old, new in MAP.items():
    if page.count(old) != 1:
        sys.exit(f'index.html does not name {old} exactly once')
    page = page.replace(old, new)
with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8') as f:
    f.write(page)

for rel in list(tree('src')) + list(tree('assets')) + ['CREDITS.md']:
    copy(os.path.join(ROOT, rel), os.path.join(OUT, rel))
for rel in three_files() + ['LICENSE']:
    copy(os.path.join(THREE, rel), os.path.join(OUT, 'vendor', 'three', rel))
with open(os.path.join(OUT, '_headers'), 'w', encoding='utf-8') as f:  # the credits open in the browser as text instead of being downloaded
    f.write('/CREDITS.md\n  Content-Type: text/plain; charset=utf-8\n/llms.txt\n  Content-Type: text/plain; charset=utf-8\n')
# For search engines: the one page there is, and a real "not found" for every other address (without 404.html the site answers them all with the game's page)
if page.count(SITE + '/') < 2:
    sys.exit(f'index.html does not name {SITE}/ as its address (canonical, og:url)')
with open(os.path.join(OUT, 'robots.txt'), 'w', encoding='utf-8') as f:
    f.write(f'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: {SITE}/sitemap.xml\n')
# The pages for reading (how to play, the aircraft, questions and answers; English and Chinese), sitemap.xml and llms.txt: tools/site/pages.mjs, which reads the game's own data
if not shutil.which('node'):
    sys.exit('node is needed to write the pages of the site (tools/site/pages.mjs)')
subprocess.run(['node', os.path.join(ROOT, 'tools', 'site', 'pages.mjs'), OUT, SITE], check=True, stderr=subprocess.DEVNULL)
with open(os.path.join(OUT, '404.html'), 'w', encoding='utf-8') as f:
    f.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Not found: Pacific Flight Lab</title></head>'
            '<body style="margin:0;height:100vh;display:grid;place-items:center;background:#0b1a24;color:#eef3f2;font:16px/1.5 sans-serif;text-align:center"><p>There is nothing at this address.<br><a href="/" style="color:#ffd27a">Pacific Flight Lab</a></p></body></html>\n')

left = [p for p in tree('src') if p.endswith('.js') and 'node_modules' in read(os.path.join(ROOT, p))]
if left:
    sys.exit('these files still name node_modules, which the site will not have: ' + ', '.join(left))

sizes = []
for folder, _, files in os.walk(OUT):
    sizes += [(os.path.getsize(os.path.join(folder, f)), os.path.relpath(os.path.join(folder, f), OUT)) for f in files]
total, (big, name) = sum(s for s, _ in sizes), max(sizes)
print(f'dist: {len(sizes)} files, {total / 1e6:.1f} MB; the largest is {name}, {big / 1e6:.1f} MB')
if len(sizes) > LIMIT_FILES or big > LIMIT_SIZE:
    sys.exit('too much for Cloudflare Pages: at most 20,000 files, none over 25 MiB')
