// Checks src/portal.js against stand-ins for the portals' kits, in node:    node tools/portal/check.mjs
// It cannot check the real kits, nor that the game calls portal.js at the right moments: only that portal.js
// passes on what it is told, in the order and with the restraint the portals ask for, and does nothing where there is no portal.
let failed = 0; const ok = (what, pass, got) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${what}${pass ? '' : ': ' + JSON.stringify(got)}`); };
const page = (portal, api, more = {}) => { globalThis.document = { querySelector: q => { const n = /name="([^"]+)"/.exec(q)?.[1]; return n === 'portal' && portal ? { content: portal } : n === 'portal-api' && api ? { content: api } : more[n] ? { content: more[n] } : null; }, createElement: () => ({}), head: { append: s => setTimeout(() => s.onerror?.()) } }; globalThis.addEventListener = () => { }; globalThis.location = { search: '?room=ABCDEF&map=strait' }; delete globalThis.PokiSDK; delete globalThis.CrazyGames; };
let n = 0; const load = async () => (await import(`../../src/portal.js?${++n}`)).portal;

// ---------- no portal: our own site
page('');
{ const p = await load(); ok('own site: no name, rooms on this site, links kept', p.name === '' && p.api === '' && p.links === true, [p.name, p.api, p.links]);
  ok('own site: init says no kit, an advertisement is over at once', await p.init() === false && await p.breakAd({ pause() { throw new Error('must not be called'); } }) === false && await p.rewardAd() === false);
  p.playStart(); p.playStop(); ok('own site: a link is made by the game itself, the room is read from the address', await p.inviteUrl({ room: 'ABCDEF' }) === null && p.inviteParam('room') === 'ABCDEF'); }

// ---------- Poki
page('poki');
{ const log = [], ads = []; globalThis.PokiSDK = { init: async () => { log.push('init'); }, gameLoadingFinished: () => log.push('loaded'), gameplayStart: () => log.push('start'), gameplayStop: () => log.push('stop'),
    commercialBreak: async onStart => { log.push('break'); onStart?.(); ads.push('shown'); }, rewardedBreak: async onStart => { log.push('reward'); onStart?.(); return true; }, shareableURL: async o => `https://poki.com/en/g/x?gdroom=${o.room}`, getURLParam: k => k === 'room' ? 'QRSTUV' : '', openExternalLink: u => log.push('out ' + u) };
  const p = await load(), held = []; ok('poki: no rooms until Poki approves the address, no links', p.api === null && p.links === false, [p.api, p.links]);
  ok('poki: init', await p.init() === true && p.ready);
  ok('poki: no advertisement before the first flight of a visit', await p.breakAd({ pause: () => held.push('pause'), resume: () => held.push('resume') }) === false && !log.includes('break') && !held.length, log);
  p.loaded(); p.loaded(); p.playStart(); p.playStart(); ok('poki: loaded once, then start once', log.join() === 'init,loaded,start', log);
  const shown = await p.breakAd({ pause: () => held.push('pause'), resume: () => held.push('resume') }); p.playStart();
  ok('poki: stop, break, start; the game held before the break and freed after it', shown === true && log.slice(3).join() === 'stop,break,start' && held.join() === 'pause,resume', [log, held]);
  p.playStop(); p.playStop(); ok('poki: stop is not said twice', log.filter(x => x === 'stop').length === 2, log);
  ok('poki: a reward is won', await p.rewardAd() === true);
  ok('poki: the invitation is Poki\'s own link and its own parameter', await p.inviteUrl({ room: 'ABCDEF' }) === 'https://poki.com/en/g/x?gdroom=ABCDEF' && p.inviteParam('room') === 'QRSTUV' && p.inviteParam('map') === 'strait');
  p.openLink('https://example.com/privacy'); ok('poki: a link out goes through Poki', log.at(-1) === 'out https://example.com/privacy', log.at(-1)); }
page('poki', 'https://pacific-flight-lab.pages.dev');
{ const p = await load(); ok('poki: rooms on, once pack.py is told the address (--api)', p.api === 'https://pacific-flight-lab.pages.dev', p.api);
  ok('poki: the kit blocked (an ad blocker): the game still starts, and every call is harmless', await p.init() === false && await p.breakAd() === false && (p.loaded(), p.playStart(), p.playStop(), p.sent.join() === 'loaded,start,stop'), p.sent); }

// ---------- CrazyGames
page('crazygames');
{ const log = [], hear = []; let answer = 'finished';
  globalThis.CrazyGames = { SDK: { init: async () => { log.push('init'); }, environment: 'local', user: { systemInfo: { locale: 'zh-CN' } },
    game: { loadingStart: () => log.push('loading'), loadingStop: () => log.push('loaded'), gameplayStart: () => log.push('start'), gameplayStop: () => log.push('stop'), happytime: () => log.push('happy'), settings: { muteAudio: false }, addSettingsChangeListener: f => hear.push(f), inviteLink: o => `https://www.crazygames.com/game/x?room=${o.room}`, getInviteParam: k => k === 'room' ? 'GHJKLM' : null },
    ad: { requestAd: (kind, on) => { log.push(kind); if (answer === 'finished') { on.adStarted(); on.adFinished(); } else on.adError({ code: 'adCooldown' }); } } } };
  const p = await load(), held = [], on = { pause: () => held.push('pause'), resume: () => held.push('resume') };
  ok('crazygames: rooms on our own server, no links', p.api === 'https://pacific-flight-lab.pages.dev' && p.links === false, [p.api, p.links]);
  p.loadStart(); ok('crazygames: what is said before the kit is up is not passed on', log.length === 0, log);
  await p.init(); p.loadStart(); p.loaded(); p.playStart(); ok('crazygames: init, loading, loaded, start', log.join() === 'init,loading,loaded,start', log);
  ok('crazygames: a midgame advertisement: stop first, the game held only while it runs', await p.breakAd(on) === true && log.slice(4).join() === 'stop,midgame' && held.join() === 'pause,resume', [log, held]);
  answer = 'error'; held.length = 0; p.playStart(); ok('crazygames: none to show (cooldown): the game is not held, and goes on', await p.breakAd(on) === false && held.length === 0, held);
  ok('crazygames: a reward that failed is not won', await p.rewardAd(on) === false);
  let muted = null; p.onMute(m => { muted = m; }); hear[0]({ muteAudio: true }); ok('crazygames: the portal asks for silence', muted === true && p.muted === true, muted);
  ok('crazygames: locale, invitation link and parameter', p.locale === 'zh-CN' && await p.inviteUrl({ room: 'ABCDEF' }) === 'https://www.crazygames.com/game/x?room=ABCDEF' && p.inviteParam('room') === 'GHJKLM'); p.happy(); ok('crazygames: happytime', log.at(-1) === 'happy'); }
page('crazygames');
{ globalThis.CrazyGames = { SDK: { init: async () => { throw new Error('sdkDisabled'); }, game: { gameplayStart() { throw new Error('sdkDisabled'); } } } }; const p = await load();
  ok('crazygames: a kit that refuses (another site\'s address): the game still starts', await p.init() === false && (p.playStart(), p.playStop(), await p.breakAd()) === false); }

// ---------- itch.io
page('itch');
{ const p = await load(); ok('itch: no kit, rooms on our own server, links kept', p.name === 'itch' && await p.init() === false && p.api === 'https://pacific-flight-lab.pages.dev' && p.links === true, [p.name, p.api, p.links]); }
page('itch', 'off');
{ const p = await load(); ok('itch: rooms off when pack.py is told --api=off', p.api === null, p.api); }
page('somewhere');
{ const p = await load(); ok('a name that is no portal of ours counts as none', p.name === '' && p.api === '', [p.name, p.api]); }

// ---------- what a copy can be packed without (pack.py --debug=off, --without=atom,ohka)
page('');
{ const p = await load(), { AIRCRAFT } = await import(`../../src/aircraft.js?${++n}`), nuke = Object.values(AIRCRAFT).some(s => s.loads.some(l => /atomic/i.test(l.name)));
  ok('own site: the test hook is allowed, nothing is left out', p.debug === true && p.without.size === 0 && !!AIRCRAFT.ohka && nuke, [p.debug, [...p.without], !!AIRCRAFT.ohka, nuke]); }
page('poki', '', { 'portal-debug': 'off', 'portal-without': 'atom ohka nonsense' });
{ const p = await load(); ok('a copy packed without them: no test hook, the two named and nothing else', p.debug === false && [...p.without].sort().join() === 'atom,ohka', [p.debug, [...p.without]]); }
page('itch', '', { 'portal-without': 'ohka' });
{ const p = await load(); ok('the Ohka alone can be left out', p.debug === true && [...p.without].join() === 'ohka', [p.debug, [...p.without]]); }

{ const { execFileSync } = await import('node:child_process'), here = new URL('../../src/aircraft.js', import.meta.url).href; // a process of its own: aircraft.js reads portal.js once, as it is first loaded
  const got = JSON.parse(execFileSync('node', ['--input-type=module', '-e', `globalThis.document = { querySelector: q => /portal-without/.test(q) ? { content: 'atom ohka' } : null }; const { AIRCRAFT } = await import(${JSON.stringify(here)}); console.log(JSON.stringify({ n: Object.keys(AIRCRAFT).length, ohka: !!AIRCRAFT.ohka, nuke: Object.values(AIRCRAFT).some(s => s.loads.some(l => /atomic/i.test(l.name))), b29: AIRCRAFT.b29.loads.length }))`], { stdio: ['ignore', 'pipe', 'ignore'] }).toString());
  ok('aircraft.js, in such a copy: no Ohka, no atomic bomb, the B-29 keeps its other loads', got.ohka === false && got.nuke === false && got.b29 >= 5 && got.n >= 20, got); }

console.log(failed ? `${failed} FAILED` : 'portal.js: all passed'); process.exit(failed ? 1 : 0);
