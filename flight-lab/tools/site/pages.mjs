#!/usr/bin/env node
// Writes the pages of the site that are for reading rather than playing: how to play, the aircraft, dive bombing, carriers,
// two players, Midway, questions and answers, each in English and in Chinese (under /zh/), with sitemap.xml and llms.txt.
// They are what a search engine, or a language model that answers questions, can read about the game: the game's own page is a canvas.
//
//   node tools/site/pages.mjs <folder to write into> <address of the site>      (tools/web.py runs it for dist/)
//
// The aircraft's figures, names and loads come from src/aircraft.js and the Chinese from src/i18n.js, the key list from index.html,
// so the pages cannot say something else than the game. The words are in text.mjs and planes.mjs. Nothing is sent anywhere.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES, AIRCRAFT_TEXT as AT, HOME_ZH, UI, SOURCE, PRIVACY } from './text.mjs';
import { PLANES } from './planes.mjs';

const [OUT, SITE] = process.argv.slice(2);
if (!OUT || !/^https?:\/\/[^/]+$/.test(SITE ?? '')) { console.error('usage: node tools/site/pages.mjs <folder> <https://site, no slash at the end>'); process.exit(1); }
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
globalThis.localStorage ??= { getItem: () => null, setItem() {} }; // i18n.js looks for the language the player chose
const { AIRCRAFT } = await import('../../src/aircraft.js'), { GUNS } = await import('../../src/weapons.js'), i18n = await import('../../src/i18n.js');

const LANGS = ['en', 'zh'], PRE = { en: '', zh: '/zh' }, HREFLANG = { en: 'en', zh: 'zh-Hans' }, PLAY = { en: '/', zh: '/?lang=zh' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const bare = s => String(s).replace(/<[^>]+>/g, ''); // without its tags: for descriptions and structured data
const say = (lang, s) => { if (lang !== 'zh') return s; i18n.lang.now = 'zh'; const r = i18n.tr(s); i18n.lang.now = 'en'; return r; }; // the game's own Chinese for one of its texts
const wide = s => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0); // how much room a text takes: a Chinese character counts as two
const clip = (s, n) => { if (wide(s) <= n) return s; let r = ''; for (const c of s) { if (wide(r + c) > n - 1) break; r += c; } return r.replace(/[\s,;:，。；：、(（][^\s,;:，。；：、(（]*$/, '') + '…'; }; // a description no longer than a search result shows
const fill = (lang, s) => s.replaceAll('{L}', PRE[lang]).replaceAll('{PLAY}', PLAY[lang]);
const url = (lang, p) => SITE + PRE[lang] + p;

// ---------- the aircraft, as the menu sorts and describes them (main.js: CATS, catOf, gunsOf)
const KINDS = ['fighter', 'dive', 'torp', 'land', 'jet', 'special'];
const kindOf = s => s.jet ? 'jet' : s.engines || /^(Medium|Heavy) bomber$/.test(s.role) ? 'land' : s.role === 'Carrier fighter' ? 'fighter' : s.role === 'Dive bomber' ? 'dive' : s.role === 'Torpedo bomber' ? 'torp' : 'special';
const TOPIC = { fighter: 'ww2-dogfight-game', dive: 'dive-bomber-game', torp: 'torpedo-bomber-game', land: 'ww2-bomber-game', jet: 'ww2-dogfight-game', special: 'aircraft-carrier-game' };
const HOW = { // one sentence on how the kind is used, with the page that explains it
  en: { fighter: 'It is a fighter: see <a href="{L}/ww2-dogfight-game/">dogfighting</a> for how the fighters differ and how to fight in one.', dive: 'It is a dive bomber: see <a href="{L}/dive-bomber-game/">dive bombing</a> for how to put its bomb on a ship.',
    torp: 'It is a torpedo bomber: see <a href="{L}/torpedo-bomber-game/">torpedo attack</a> for how to bring it in low and where to aim.', land: 'It is a multi-engined bomber with a bombsight and gun positions you can man: see <a href="{L}/ww2-bomber-game/">bombers</a>.',
    jet: 'It is one of the two jets, a what-if kept apart from the wartime aircraft: heat-seeking missiles on Space, flares on R. See <a href="{L}/ww2-dogfight-game/">dogfighting</a>.', special: 'It has no wheels and no way back: it is let go in the air some kilometres from the enemy fleet, and the flight ends at a ship. See <a href="{L}/aircraft-carrier-game/">the carriers</a> it is aimed at.' },
  zh: { fighter: '它是战斗机：各型战斗机的差别和格斗方法见<a href="{L}/ww2-dogfight-game/">空战格斗</a>。', dive: '它是俯冲轰炸机：怎样把炸弹投到军舰上，见<a href="{L}/dive-bomber-game/">俯冲轰炸</a>。',
    torp: '它是鱼雷轰炸机：怎样低空进入、瞄向哪里，见<a href="{L}/torpedo-bomber-game/">鱼雷攻击</a>。', land: '它是多发轰炸机，有投弹镜和可以亲自操作的炮位：见<a href="{L}/ww2-bomber-game/">轰炸机</a>。',
    jet: '它是两架喷气机之一，属于假想内容，和二战飞机分开放：空格键发射红外格斗弹，R 键放热焰弹。见<a href="{L}/ww2-dogfight-game/">空战格斗</a>。', special: '它没有起落架，也没有回程：在离敌方舰队几公里的空中投放，飞行在撞上军舰时结束。它的目标见<a href="{L}/aircraft-carrier-game/">航母</a>。' } };
const planes = Object.values(AIRCRAFT).map(s => { if (!PLANES[s.id]) throw new Error(`planes.mjs has nothing for ${s.id}`); return { s, kind: kindOf(s), ...PLANES[s.id] }; });
for (const id of Object.keys(PLANES)) if (!AIRCRAFT[id]) throw new Error(`planes.mjs has ${id}, which the game does not`);
const nameOf = (lang, s) => say(lang, s.name);
const gunsOf = s => { const n = {}; for (const g of s.guns ?? []) n[GUNS[g.k].cal] = (n[GUNS[g.k].cal] ?? 0) + 1; return Object.keys(n).sort((a, b) => b - a).map(c => `${n[c]} × ${c} mm`).join(', '); };
const rearOf = (lang, s) => (s.rear ?? []).map(r => `${r.n} × ${GUNS[r.k].cal} mm (${say(lang, r.arc)})`).join(lang === 'zh' ? '；' : '; ');
const topOf = (lang, s, short) => { const T = AT[lang]; return s.top ? (short ? T.mach(s.top[2]) : T.machAt(s.top[2], Math.round(s.top[0]), s.top[1])) : short ? `${Math.round(s.vmax)} km/h` : s.vmaxAlt ? T.topAt(Math.round(s.vmax), s.vmaxAlt) : `${Math.round(s.vmax)} km/h`; };
const startOf = s => s.noGear ? 'air' : s.jet || s.engines && !s.deck ? 'runway' : s.deck ? 'deckOnly' : 'deck';

// ---------- the key list of the menu
const keys = (() => { const m = /<div class="keys">(.*?)<\/div><\/div><\/details>/s.exec(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')); if (!m) throw new Error('index.html: the key list was not found');
  const rows = [...m[1].matchAll(/<div><i>(.*?)<\/i>(.*?)<\/div>/g)].map(r => [r[1], r[2]]); if (rows.length < 20) throw new Error('index.html: the key list is shorter than it was'); return rows; })();

// ---------- a page
const out = [], made = new Set(); // what is written, and every address there is
const NAV = [...PAGES.map(p => ({ path: `/${p.slug}/`, en: p.nav[0], zh: p.nav[1] }))]; NAV.splice(1, 0, { path: '/aircraft/', en: AT.en.nav, zh: AT.zh.nav });
function page({ lang, p, title, desc, h1, lead, body, ld = [], crumbs = [], both = true }) {
  const U = UI[lang], other = lang === 'en' ? 'zh' : 'en', here = url(lang, p), full = title.includes('Pacific Flight Lab') || wide(title) > 44 ? title : `${title} | Pacific Flight Lab`; /* the name is added where the result still fits a search result's line */
  const alts = both ? LANGS.map(l => `<link rel="alternate" hreflang="${HREFLANG[l]}" href="${url(l, p)}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${url('en', p)}">` : '';
  const trail = [[U.home, PRE[lang] + '/'], ...crumbs, [bare(h1), null]];
  const lds = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map(([name, to], i) => ({ '@type': 'ListItem', position: i + 1, name, item: to ? SITE + (to === '/' ? '/' : to) : here })) }, ...ld];
  const html = `<!doctype html><html lang="${lang === 'zh' ? 'zh-Hans' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${here}">${alts}<meta name="theme-color" content="#0b1a24">
<meta property="og:type" content="article"><meta property="og:site_name" content="Pacific Flight Lab"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${here}"><meta property="og:image" content="${SITE}/assets/og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:,"><link rel="stylesheet" href="/pages.css">
${lds.map(d => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head><body><header><a class="brand" href="${lang === 'en' ? '/' : '/zh/'}">Pacific Flight Lab</a><a class="go" href="${PLAY[lang]}">${U.play}</a><nav>${NAV.map(n => `<a href="${PRE[lang]}${n.path}"${n.path === p ? ' aria-current="page"' : ''}>${n[lang]}</a>`).join('')}${both ? `<a class="lang" href="${PRE[other]}${p}" hreflang="${HREFLANG[other]}" lang="${HREFLANG[other]}">${U.other}</a>` : ''}</nav></header>
<main><p class="crumbs">${trail.map(([name, to]) => to ? `<a href="${to}">${esc(name)}</a>` : `<span>${esc(name)}</span>`).join(' › ')}</p><h1>${h1}</h1><p class="lead">${lead}</p>
${body}
<p class="cta"><a class="go big" href="${PLAY[lang]}">${U.playFree}</a></p></main>
<footer><p>${U.foot}</p><p><a href="${SOURCE}">${U.source}</a> · <a href="/CREDITS.md">${U.credits}</a> · <a href="${PRE[lang]}/privacy/">${U.privacy}</a>${both ? ` · <a href="${PRE[other]}${p}" hreflang="${HREFLANG[other]}">${U.other}</a>` : ''}</p></footer></body></html>\n`;
  out.push({ file: path.join(PRE[lang], p, 'index.html'), html, lang, p, both }); made.add(PRE[lang] + p);
}
const faqLd = faq => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: bare(a) } })) });
const planeList = (lang, kind) => `<ul class="planes">${planes.filter(a => a.kind === kind).map(a => `<li><a href="${PRE[lang]}/aircraft/${a.slug}/">${esc(nameOf(lang, a.s))}</a> <span>${esc(say(lang, a.s.note))}</span></li>`).join('')}</ul>`;
function sections(lang, list, faq) { const U = UI[lang];
  const sec = s => (s.h ? `<h2>${s.h}</h2>` : '') + (s.pre ?? []).map(x => `<p>${x}</p>`).join('') /* pre: said before the list; a part without h goes on under the last heading */ + (s.keys ? `<table class="keys"><thead><tr><th>${U.key}</th><th>${U.does}</th></tr></thead><tbody>${keys.map(([k, v]) => `<tr><td><kbd>${esc(say(lang, k))}</kbd></td><td>${esc(say(lang, v))}</td></tr>`).join('')}</tbody></table>` : '')
    + (s.ol ? `<ol>${s.ol.map(x => `<li>${x}</li>`).join('')}</ol>` : '') + (s.ul ? `<ul>${s.ul.map(x => `<li>${x}</li>`).join('')}</ul>` : '') + (s.p ?? []).map(x => `<p>${x}</p>`).join('') + (s.planes ? planeList(lang, s.planes) : '');
  return fill(lang, list.map(sec).join('\n') + (faq?.length ? `\n<h2>${U.faq}</h2><dl class="faq">${faq.map(([q, a]) => `<dt>${q}</dt><dd>${a}</dd>`).join('')}</dl>` : '')); }

// ---------- the pages of text.mjs
for (const P of PAGES) for (const lang of LANGS) { const t = P[lang]; page({ lang, p: `/${P.slug}/`, title: t.title, desc: t.desc, h1: t.h1, lead: fill(lang, t.lead), body: sections(lang, t.sections, t.faq), ld: t.faq?.length ? [faqLd(t.faq.map(([q, a]) => [q, fill(lang, a)]))] : [] }); }

// ---------- the privacy page: reached from the foot of every page and from the game's menu, not from the row of links at the top
for (const lang of LANGS) { const t = PRIVACY[lang], when = s => s.replaceAll('{CHANGED}', PRIVACY.changed[lang === 'zh' ? 1 : 0]); page({ lang, p: `/${PRIVACY.slug}/`, title: t.title, desc: t.desc, h1: t.h1, lead: t.lead, body: when(sections(lang, t.sections)) }); }

// ---------- the aircraft: the list, and a page each
for (const lang of LANGS) { const T = AT[lang];
  const rows = k => planes.filter(a => a.kind === k).map(a => `<tr><td><a href="${PRE[lang]}/aircraft/${a.slug}/">${esc(nameOf(lang, a.s))}</a></td><td>${T.sides[a.s.nation]}</td><td>${topOf(lang, a.s, true)}</td><td>${esc(say(lang, a.s.loads[0].name))}</td></tr>`).join('');
  page({ lang, p: '/aircraft/', title: T.title, desc: T.desc, h1: T.h1, lead: T.lead,
    body: KINDS.map(k => `<h2>${T.kinds[k]}</h2><div class="wide"><table><thead><tr>${T.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows(k)}</tbody></table></div>`).join('\n'),
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: T.h1, itemListElement: planes.map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: nameOf(lang, a.s), url: url(lang, `/aircraft/${a.slug}/`) })) }] });
  for (const a of planes) { const s = a.s, n = nameOf(lang, s), L = T.labels, role = say(lang, s.type ?? s.role), from = a.from[lang === 'zh' ? 1 : 0];
    const row = (k, v) => v ? `<tr><th>${k}</th><td>${v}</td></tr>` : '';
    const body = `<p class="note">${esc(say(lang, s.note))}</p>
<h2>${T.figures}</h2><div class="wide"><table class="figs"><tbody>${row(T.role, esc(role))}${row(T.from, from)}${row(T.side, T.sides[s.nation])}${row(L.top, topOf(lang, s))}${row(L.climb, s.climb ? T.climb(s.climb) : '')}${row(L.weight, T.weight(s.mass))}${row(L.span, T.metres(s.span))}${row(L.length, s.length ? T.metres(s.length) : '')}${row(L.guns, gunsOf(s) || L.none)}${row(L.rear, esc(rearOf(lang, s)))}${row(L.sight, s.sight ? esc(say(lang, s.sight)) : '')}${row(L.start, T.starts[startOf(s)])}</tbody></table></div>
<h2>${T.loads}</h2><ul>${s.loads.map(l => `<li>${esc(say(lang, l.name))}</li>`).join('')}</ul>
<h2>${T.history}</h2><p>${esc(a[lang])}</p>
<h2>${T.inGame}</h2><p>${fill(lang, HOW[lang][a.kind])}</p>
<h2>${T.others}</h2>${planeList(lang, a.kind).replace(new RegExp(`<li><a href="${PRE[lang]}/aircraft/${a.slug}/">.*?</li>`), '')}`;
    page({ lang, p: `/aircraft/${a.slug}/`, title: T.planeTitle(n), desc: clip(T.planeDesc(n, role, say(lang, s.note)), 170), h1: esc(T.planeH1(n)), lead: esc(T.planeLead(n, role, T.sides[s.nation])), body, crumbs: [[T.nav, `${PRE[lang]}/aircraft/`]] }); } }

// ---------- the Chinese front page (the English one is the game)
page({ lang: 'zh', p: '/', title: HOME_ZH.title, desc: HOME_ZH.desc, h1: HOME_ZH.h1, lead: HOME_ZH.lead, body: sections('zh', HOME_ZH.sections), both: false,
  ld: [{ '@context': 'https://schema.org', '@type': 'VideoGame', name: 'Pacific Flight Lab', url: SITE + '/zh/', description: HOME_ZH.desc, inLanguage: 'zh-Hans', genre: ['飞行模拟', '动作'], gamePlatform: 'Web browser', playMode: ['SinglePlayer', 'MultiPlayer'], isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }] });
made.add('/'); made.add('/?lang=zh'); made.add('/CREDITS.md'); made.add('/pages.css');

// ---------- every link inside the site leads somewhere
for (const o of out) for (const m of o.html.matchAll(/href="(\/[^"]*)"/g)) if (!made.has(m[1])) throw new Error(`${o.file} links to ${m[1]}, which is not written`);
for (const o of out) { const t = /<title>(.*?)<\/title>/.exec(o.html)[1], d = /name="description" content="(.*?)"/.exec(o.html)[1]; if (!t || d.length < (o.lang === 'zh' ? 30 : 50)) throw new Error(`${o.file}: no title, or a description of ${d.length} characters`); }
for (const o of out) { const f = path.join(OUT, o.file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, o.html); }

fs.writeFileSync(path.join(OUT, 'pages.css'), `html{background:#0b1a24;color:#e6eeee;font:17px/1.65 "Avenir Next","Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif;-webkit-text-size-adjust:100%}body{margin:0;overflow-wrap:break-word}
a{color:#9fd0ff}a:hover{color:#fff}header,main,footer{max-width:780px;margin:0 auto;padding:0 20px;box-sizing:border-box}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 18px;padding-top:18px;padding-bottom:12px;border-bottom:1px solid #24414d}
.brand{font-weight:700;font-size:19px;color:#eef3f2;text-decoration:none;letter-spacing:-.01em}
nav{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:4px 16px;font-size:14px}nav a{text-decoration:none;color:#b8c8cc;padding:3px 0}nav a:hover,nav a[aria-current]{color:#ffd27a}nav .lang{margin-left:auto;color:#9fd0ff}
.go{display:inline-block;background:#ffd27a;color:#0b1a24;font-weight:700;text-decoration:none;padding:7px 16px;border-radius:6px;font-size:15px}.go:hover{background:#ffe3a8;color:#0b1a24}.go.big{font-size:18px;padding:12px 26px}
.crumbs{font-size:13px;color:#93a9ae;margin:18px 0 0}.crumbs a{color:#93a9ae}
h1{font-size:30px;line-height:1.2;letter-spacing:-.01em;margin:10px 0 14px;text-wrap:balance}h2{font-size:21px;line-height:1.3;margin:34px 0 10px;color:#fff}
.lead{font-size:19px;color:#cfdcdc}.note{border-left:3px solid #ffd27a;padding:2px 0 2px 14px;color:#cfdcdc;font-style:italic}
ul,ol{padding-left:22px}li{margin:5px 0}.planes{list-style:none;padding:0}.planes li{margin:8px 0}.planes a{font-weight:600}.planes span{color:#b8c8cc;font-size:15px}
.wide{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15px}th,td{text-align:left;padding:7px 12px 7px 0;border-bottom:1px solid #24414d;vertical-align:top}thead th{color:#93a9ae;font-weight:600;font-size:13px}
.figs th{color:#b8c8cc;font-weight:400;width:42%}.figs td{font-weight:600;font-variant-numeric:tabular-nums}kbd{font:600 13px/1 "SF Mono",Menlo,monospace;background:#15303d;border:1px solid #34525f;border-radius:4px;padding:3px 6px;white-space:nowrap}
.faq dt{font-weight:700;color:#fff;margin-top:20px}.faq dd{margin:6px 0 0}.cta{margin:40px 0 10px;text-align:center}
footer{margin-top:44px;padding-top:16px;padding-bottom:36px;border-top:1px solid #24414d;font-size:13px;color:#93a9ae}footer p{margin:6px 0}
@media (max-width:520px){html{font-size:16px}h1{font-size:25px}.lead{font-size:17px}th,td{padding-right:8px}}
`);

// ---------- sitemap.xml: every page, with its other language; llms.txt: the same in a form a language model reads
const today = new Date().toISOString().slice(0, 10);
const entry = (loc, alts) => `<url><loc>${loc}</loc><lastmod>${today}</lastmod>${alts.map(([l, h]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${h}"/>`).join('')}</url>`;
const home = [[HREFLANG.en, SITE + '/'], [HREFLANG.zh, SITE + '/zh/'], ['x-default', SITE + '/']];
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[entry(SITE + '/', home), entry(SITE + '/zh/', home),
  ...out.filter(o => o.both).map(o => entry(url(o.lang, o.p), [...LANGS.map(l => [HREFLANG[l], url(l, o.p)]), ['x-default', url('en', o.p)]]))].join('\n')}\n</urlset>\n`);

const en = PAGES.map(P => `- [${P.en.h1}](${url('en', `/${P.slug}/`)}): ${P.en.desc}`).join('\n');
fs.writeFileSync(path.join(OUT, 'llms.txt'), `# Pacific Flight Lab

> Pacific Flight Lab is a free flight game about the Pacific War (1941-45) that runs in a web browser at ${SITE}/ with no download and no account. The player flies ${planes.length} aircraft, from the A6M Zero and SBD Dauntless to the B-29, against fleets of aircraft carriers, battleships, cruisers and destroyers: dive bombing, torpedo attacks, dogfights, carrier take-offs and landings. Two people can play together online. It is open source.

Facts:

- Price: free. No ads, no purchases, no accounts, nothing to install.
- Platform: desktop web browsers (Chrome, Edge, Firefox, Safari) with a mouse and keyboard. Built with three.js (WebGL).
- Players: one, or two online (peer to peer over WebRTC, by sending a link). Two-player games: Joint strike (co-operative attack on a carrier group), Duel, Carrier battle.
- Aircraft (${planes.length}): ${planes.map(a => a.s.name).join(', ')}.
- Ships: more than thirty, among them the carriers USS Enterprise, USS Yorktown, Akagi and Kaga, with battleships, cruisers and destroyers. They steam, evade, shoot back, burn and sink.
- Modes: free play; missions (carrier strike, fleet defence, island strike); careers of three real pilots in chapters (Lt. Richard H. Best at Midway, Lt. Cdr. Shigeharu Murata, Lt. Cdr. Takashige Egusa); a flying lesson of two minutes.
- Control: the player points the mouse where he wants to go and the aircraft flies itself there. Each aircraft flies on published figures (weight, wing area, power, speed); the flight is computed 240 times a second.
- Maps: an atoll, a strait and a canyon. Languages: English and Chinese.
- Licence: code MIT, artwork CC BY 4.0, six aircraft models CC BY-SA 3.0. Source: ${SOURCE}
- Author: Romeo Liu, directing AI coding assistants (Claude) that wrote the code and built the models.
- It is a sandbox of historical what-ifs and takes no side: both navies' aircraft can be flown. It has no connection with Gaijin Entertainment or War Thunder.

## Play

- [Pacific Flight Lab](${SITE}/): the game itself

## Guides

${en}

## Aircraft

- [${AT.en.h1}](${url('en', '/aircraft/')}): ${AT.en.desc}
${planes.map(a => `- [${a.s.name}](${url('en', `/aircraft/${a.slug}/`)}): ${a.s.type ?? a.s.role}. ${a.s.note}`).join('\n')}

## Chinese (中文)

- [Pacific Flight Lab：太平洋战争空战游戏](${SITE}/zh/): ${HOME_ZH.desc}

## Source

- [Source code on GitHub](${SOURCE}): the whole game, with the scripts that build its models
`);
console.log(`pages: ${out.length} written, ${planes.length} aircraft, ${keys.length} keys`);
