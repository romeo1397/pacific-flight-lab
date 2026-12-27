// The pages of the site that are for reading (tools/site/pages.mjs): they can be written, every aircraft of the game has one in both
// languages, and each address is in sitemap.xml and llms.txt. The script itself refuses a link that leads nowhere or an aircraft without a text.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AIRCRAFT } from '../src/aircraft.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')), SITE = 'https://example.test';
let bad = 0; const ok = (name, good, note = '') => { console.log(`${good ? '  ok  ' : '  FAIL'} ${name.padEnd(34)} ${note}`); if (!good) bad++; };
try {
  execFileSync('node', [path.join(root, 'tools', 'site', 'pages.mjs'), out, SITE], { stdio: ['ignore', 'pipe', 'ignore'] });
  const all = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? walk(path.join(d, f.name)) : all.push(path.relative(out, path.join(d, f.name))); })(out);
  const pages = all.filter(f => f.endsWith('index.html')), n = Object.keys(AIRCRAFT).length, en = pages.filter(f => /^aircraft\/[^/]+\//.test(f)), zh = pages.filter(f => /^zh\/aircraft\/[^/]+\//.test(f));
  ok('an aircraft page each, twice', en.length === n && zh.length === n, `${en.length} English, ${zh.length} Chinese, ${n} aircraft`);
  const map = fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8'), llms = fs.readFileSync(path.join(out, 'llms.txt'), 'utf8');
  const missing = pages.filter(f => !map.includes(`<loc>${SITE}/${f.replace(/index\.html$/, '')}</loc>`));
  ok('every page in sitemap.xml', !missing.length && map.includes(`<loc>${SITE}/</loc>`), missing.slice(0, 3).join(' ') || `${pages.length} pages and the game`);
  ok('llms.txt names every aircraft', Object.values(AIRCRAFT).every(s => llms.includes(s.name)) && llms.includes(SITE + '/guide/'));
  const page = fs.readFileSync(path.join(out, 'zh', 'guide', 'index.html'), 'utf8');
  ok('the Chinese pages are in Chinese', /lang="zh-Hans"/.test(page) && /俯冲轰炸/.test(page) && page.includes('href="/?lang=zh"'));
  const priv = ['privacy/index.html', 'zh/privacy/index.html'].map(f => pages.includes(f) ? fs.readFileSync(path.join(out, f), 'utf8') : '');
  ok('the privacy page, twice, reached from every page', /local storage/.test(priv[0]) && /本地存储/.test(priv[1]) && !/undefined|\{CHANGED\}/.test(priv.join('')) && pages.every(f => /href="(\/zh)?\/privacy\/"/.test(fs.readFileSync(path.join(out, f), 'utf8'))));
  ok('no page names another site as its own', pages.every(f => fs.readFileSync(path.join(out, f), 'utf8').includes(`<link rel="canonical" href="${SITE}/`)));
} finally { fs.rmSync(out, { recursive: true, force: true }); }
console.log(bad ? `\n${bad} failed` : '\nall site checks passed'); process.exit(bad ? 1 : 0);
