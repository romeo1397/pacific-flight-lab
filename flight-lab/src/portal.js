// The game on somebody else's site: a games portal (Poki, CrazyGames, itch.io). One set of calls for the game to make everywhere;
// on the game's own site, and wherever the portal's kit did not load (an ad blocker, no network), every one of them does nothing.
//
// Which portal this copy is for is written into the packed index.html by tools/portal/pack.py, never guessed from the address:
//   <meta name="portal" content="poki">             '' (no tag: our own site) | poki | crazygames | itch
//   <meta name="portal-api" content="off">          where the rooms for two players are asked for: a URL, or off (no rooms in this copy)
//   <meta name="portal-debug" content="off">        this copy has no window.__lab (the hook the tests drive the game by): pack.py --debug=off, and always for Poki
//   <meta name="portal-without" content="atom ohka"> this copy has no atomic bomb and/or no Ohka: pack.py --without=atom,ohka (aircraft.js takes them out of its list)
// The portal's kit (SDK) comes from the portal's own servers when the page loads: pack.py puts its <script> into the page, and init() fetches it
// itself if the tag is not there. Nothing of it is kept in this repository.
//
//   await portal.init()                 once, before anything else of the game (it never throws; a kit that does not answer in 8 s is not waited for)
//   portal.loadStart()                  the game starts fetching its files           (CrazyGames: loadingStart)
//   portal.loaded()                     the menu can be used                         (Poki: gameLoadingFinished; CrazyGames: loadingStop)
//   portal.playStart() / playStop()     he flies / he does not (menu, pause, down)   (gameplayStart / gameplayStop; never the same one twice in a row)
//   await portal.breakAd({ pause, resume })   a natural break just before he flies again: resolves true if an advertisement was shown, false at once otherwise
//   await portal.rewardAd({ pause, resume })  an advertisement he asked for: resolves true only if he earned the reward
//   await portal.inviteUrl({ room, map })     a link another player can open on the portal (null: make the link from this page's own address)
//   portal.inviteParam('room')          what such a link carried ('' if none): on a portal the game sits in a frame and location.search is not the link
//   portal.name, portal.links (false: no links that leave the game), portal.api ('' here | 'https://…' | null: two players over the internet is off),
//   portal.debug (false: no window.__lab), portal.without (a Set of 'atom', 'ohka': what this copy leaves out),
//   portal.muted + portal.onMute(f) (CrazyGames can ask for silence), portal.locale, portal.openLink(url), portal.happy(), portal.sent (what was told, for tests)
//
// The game calls these from src/main.js (search it for `portal.`). What each portal asks for is in its own developer pages.
const SITE = 'https://pacific-flight-lab.pages.dev';
const KIT = { poki: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js', crazygames: 'https://sdk.crazygames.com/crazygames-sdk-v3.js' };
const meta = n => { try { return document.querySelector(`meta[name="${n}"]`)?.content?.trim() ?? ''; } catch { return ''; } }; // no page (a test in node): no portal
const asked = meta('portal').toLowerCase(), name = asked === 'poki' || asked === 'crazygames' || asked === 'itch' ? asked : '';
const api = (() => { if (!name) return ''; const a = meta('portal-api'); if (/^off$/i.test(a)) return null; if (/^https:\/\/[\w.-]+(:\d+)?$/.test(a)) return a; return name === 'poki' ? null : SITE; })(); // Poki lets nothing leave the game until it has approved the address (Settings, CSP)
const debug = !/^off$/i.test(meta('portal-debug')), without = new Set(meta('portal-without').toLowerCase().split(/[\s,]+/).filter(w => w === 'atom' || w === 'ohka'));

let begun = null, ready = false, playing = false, busy = false, played = false, told = false, quiet = false;
const sent = [], hearers = new Set();
const note = what => { sent.push(what); if (sent.length > 60) sent.shift(); };
const safe = f => { try { return f(); } catch (e) { console.warn('portal:', e?.message ?? e); } };
const poki = () => name === 'poki' && ready ? globalThis.PokiSDK ?? null : null;
const crazy = () => name === 'crazygames' && ready ? globalThis.CrazyGames?.SDK ?? null : null;
const there = () => name === 'poki' ? !!globalThis.PokiSDK : name === 'crazygames' ? !!globalThis.CrazyGames?.SDK : false;
const fetchKit = url => new Promise((yes, no) => { const s = document.createElement('script'); s.src = url; s.onload = yes; s.onerror = () => no(new Error('the kit did not load')); document.head.append(s); });
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('the kit did not answer')), ms))]);
const hush = on => { on = !!on; if (on === quiet) return; quiet = on; for (const f of hearers) safe(() => f(on)); };

// what the kit was not there to hear is said once it is: that loading is over, and that he is flying
function caughtUp() { ready = true; if (told) tell('loaded'); if (playing) tell('start');
  const c = crazy(); if (c) safe(() => { hush(c.game.settings?.muteAudio); c.game.addSettingsChangeListener(s => hush(s?.muteAudio)); }); }
function tell(what) { const p = poki(), c = crazy();
  if (what === 'loading') safe(() => c?.game.loadingStart());
  if (what === 'loaded') safe(() => p ? p.gameLoadingFinished() : c?.game.loadingStop());
  if (what === 'start') safe(() => p ? p.gameplayStart() : c?.game.gameplayStart());
  if (what === 'stop') safe(() => p ? p.gameplayStop() : c?.game.gameplayStop()); }

// One advertisement. Poki: the game is stopped and silenced before the call, whether or not one comes (its start is not always told).
// CrazyGames: only when one really starts. Either way `resume` is called exactly when `pause` was.
async function advert(kind, on) { const p = poki(), c = crazy(); if (!p && !c || busy) return { shown: false, won: false };
  if (playing) portal.playStop(); /* the order both portals ask for: stop, advertisement, start */ busy = true; note(kind); let shown = false, won = false, held = false;
  const hold = () => { if (!held) { held = true; safe(() => on.pause?.()); } }, free = () => { if (held) { held = false; safe(() => on.resume?.()); } };
  try { if (p) { hold(); const r = await (kind === 'reward' ? p.rewardedBreak(() => { shown = true; }) : p.commercialBreak(() => { shown = true; })); won = kind === 'reward' && r === true; }
    else await new Promise(done => c.ad.requestAd(kind === 'reward' ? 'rewarded' : 'midgame', { adStarted: () => { shown = true; hold(); }, adFinished: () => { won = kind === 'reward'; done(); }, adError: () => done() })); /* adError: none to show, a blocker, too soon after the last: the game goes on */
  } catch (e) { console.warn('portal:', e?.message ?? e); } finally { free(); busy = false; }
  return { shown, won }; }

export const portal = {
  name, api, site: SITE, sent, debug, without,
  links: name === '' || name === 'itch', // Poki and CrazyGames: nothing in the game may lead out of it
  get ready() { return ready; }, get busy() { return busy; }, get playing() { return playing; }, get muted() { return quiet; },
  get locale() { return safe(() => crazy()?.user.systemInfo?.locale) ?? ''; }, // CrazyGames says which language the player reads; '' elsewhere
  init() { return begun ??= (async () => { if (!KIT[name]) return false;
    // while he flies, the keys and the wheel must not move the portal's own page under the game's frame (Poki asks for this in so many words)
    addEventListener('keydown', e => { if (playing && /^(Arrow(Up|Down|Left|Right)| |PageUp|PageDown)$/.test(e.key)) e.preventDefault(); }); addEventListener('wheel', e => { if (playing) e.preventDefault(); }, { passive: false });
    try { if (!there()) await within(fetchKit(KIT[name]), 8000); const up = name === 'poki' ? globalThis.PokiSDK.init() : globalThis.CrazyGames.SDK.init(); up.then(caughtUp, () => { }); await within(up, 8000); }
    catch (e) { console.warn('portal: playing without the kit:', e?.message ?? e); } return ready; })(); },
  loadStart() { note('loading'); tell('loading'); },
  loaded() { if (told) return; told = true; note('loaded'); tell('loaded'); },
  playStart() { if (playing || busy) return; playing = played = true; note('start'); tell('start'); },
  playStop() { if (!playing) return; playing = false; note('stop'); tell('stop'); },
  // Before he flies again (a new flight, back in the air after going down, the next battle), not before the first flight of a visit and not on the way to the menu.
  async breakAd(on = {}) { if (name === 'poki' && !played) return false; return (await advert('break', on)).shown; },
  async rewardAd(on = {}) { return (await advert('reward', on)).won; },
  async inviteUrl(o = {}) { const p = poki(), c = crazy(); try { if (p) return await p.shareableURL(o); if (c) return c.game.inviteLink(o) ?? null; } catch (e) { console.warn('portal:', e?.message ?? e); } return null; },
  inviteParam(k) { const p = poki(), c = crazy(); let v = null; if (p) v = safe(() => p.getURLParam(k)); else if (c) v = safe(() => c.game.getInviteParam(k)); if (v) return String(v); try { return new URLSearchParams(location.search).get(k) ?? ''; } catch { return ''; } },
  onMute(f) { hearers.add(f); if (quiet) safe(() => f(true)); return () => hearers.delete(f); },
  openLink(url) { const p = poki(); if (p?.openExternalLink) return void safe(() => p.openExternalLink(url)); safe(() => window.open(url, '_blank', 'noopener')); }, // Poki: links out only through its own call, and only where it has agreed to one (a privacy page)
  happy() { safe(() => crazy()?.game.happytime()); }, // CrazyGames: a great moment (a carrier sunk, a chapter won), seldom
};
export default portal;
