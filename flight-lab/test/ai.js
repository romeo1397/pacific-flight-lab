// Do the AI pilots stay out of the scenery, and do their attacks arrive? In the browser console: (await import('./test/ai.js')).run()
// The duels and the bombing scores are measured without pictures in test/ai.mjs; this file checks what only the real world has: islands, rocks, ships, flak.
import './view.js';
const L = window.__lab, V = L.cam.position.constructor, D = Math.PI / 180, nap = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
const ship = k => L.fleet.find(s => s.id === k), LEVELS = ['rookie', 'regular', 'veteran', 'ace'];
const park = u => { u.ac.spawn(new V(30000, 2500, 30000), 0, 300); u.ai.passive = true; u.ai.station = null; }; // out of the way
function fresh(id, level) { L.RULES.skill = level; L.RULES.harm = 'off'; L.repairAll(); L.pick(id, 0); L.begin('air'); L.foes.forEach(park); return L.foes; }
const head = (from, to) => Math.atan2(to[0] - from[0], -(to[1] - from[1])) / D;
// a fighter is sent after a target on the far side of something solid, starting low. Returns how it ended and the least room it had
export async function chase(id, level, from, to, alt = 120, sec = 80) {
  const [u] = fresh(id, level), a = u.ac, me = L.me.ac; L.placeFoe(u, 0); a.spawn(new V(from[0], alt, from[1]), head(from, to), 300); u.ai.aim.copy(a.fwd); u.ai.passive = false;
  let least = 1e9, near = 1e9, t = 0; const hold = () => { me.pos.set(to[0], alt + 60, to[1]); me.vel.set(0, 0, -70); me.crashed = null; };
  for (; t < sec && !a.crashed && !u.dead; t += .25) { hold(); L.aim.set(0, 0, -1); L.run(.25, 60); least = Math.min(least, a.pos.y - L.W.high(a.pos.x, a.pos.z)); near = Math.min(near, Math.hypot(a.pos.x - to[0], a.pos.z - to[1])); if (near < 500) break; if (t % 10 === 0) await nap(); }
  return { id: a.spec.id, level, end: a.crashed ?? (near < 500 ? 'arrived' : 'on the way'), t: +t.toFixed(0), least: least | 0, near: near | 0 }; }
// a bomber is started behind an island, so that its way to the ship leads through it
export async function raid(bomber, level, k, from, sec = 240) {
  const id = { sbd3: 'a6m2', tbf1: 'a6m2', d3a1: 'f4f3', b5n2: 'f4f3' }[bomber]; let foes = fresh(id, level); for (let i = 0; i < 40 && foes[1].ac.spec.id !== bomber; i++) foes = fresh(id, level); // the game picks the bomber by chance
  const s = ship(k), me = L.me.ac, u = foes[1], a = u.ac, torp = a.spec.role === 'Torpedo bomber', p = [s.pos.x + from[0], s.pos.z + from[1]]; L.placeFoe(u, 1); a.spawn(new V(p[0], torp ? 200 : 2600, p[1]), head(p, [s.pos.x, s.pos.z]), a.spec.vmax * .8); u.ai.aim.copy(a.fwd); u.ai.passive = false; u.ai.ship = s; u.ai.cruise = null;
  const ai = u.ai, was = s.wreck?.dmg.state; let least = 1e9, t = 0, dropped = false; const F = L.flak; Object.assign(F, { shots: 0, bursts: 0, hits: 0, near: 0 });
  for (; t < sec && !a.crashed && !u.dead && u.ai === ai; t += .25) { me.pos.set(30000, 3000, -30000); me.vel.set(0, 0, -70); me.crashed = null; L.run(.25, 60); least = Math.min(least, a.pos.y - L.W.high(a.pos.x, a.pos.z, s)); if (!u.stores.length) dropped = true; if (ai.done) break; if (t % 10 === 0) await nap(); }
  for (let i = 0; i < 40 && (L.falling.length || L.runs.length); i++) { L.run(1, 60); await nap(); }
  return { id: a.spec.id, level, ship: s.info.name, end: a.crashed ?? (u.dead ? 'shot down' : dropped ? 'attacked' : 'no attack'), dropped, t: +t.toFixed(0), least: least | 0, state: s.wreck?.dmg.state ?? was ?? 'no hit', flak: F.hits }; }
// every way through the scenery, for every kind of pilot
const STRAIT = { 'west island, over the top': [[-1700, -600], [-6300, -600]], 'west island, across': [[-2300, 4500], [-5600, -1500]], 'north island': [[700, -5500], [700, -9350]], 'the Narrows, low': [[-1900, -5900], [-3700, -8000]], 'east island': [[1800, -4300], [5000, -4300]], volcano: [[900, 6200], [4200, 6200]] }; // the second map (menu, Map)
const WAYS = L.map === 'strait' ? STRAIT : { volcano: [[800, 5200], [-5600, 5200]], 'volcano, north to south': [[-2700, 1900], [-2700, 8600]], ridge: [[0, -3300], [-5200, -3300]], 'ridge, the long way': [[-2600, -600], [-2600, -6000]], cliff: [[3600, -5200], [-600, -5200]], 'sea stacks': [[-300, 100], [-4600, 100]], 'sea stacks, low': [[-300, -500], [-4600, 700]] };
export async function terrain(levels = LEVELS, ids = ['f4f3', 'a6m2']) { const out = []; L.dark = true;
  for (const [name, [from, to]] of Object.entries(WAYS)) for (const level of levels) for (const id of ids) { const r = await chase(id, level, from, to, /low/.test(name) ? 45 : 120, L.map === 'strait' ? 140 : 80); out.push({ way: name, ...r }); } // the second map's mountains are 700 m high: a Wildcat needs a minute and a half to get over
  L.dark = false; return out; }
export async function run() { const t = await terrain(), bad = t.filter(r => r.end !== 'arrived'); console.table(t); console.log(bad.length ? `${bad.length} of ${t.length} did not arrive` : `all ${t.length} arrived`); return { ok: !bad.length, bad }; }
Object.assign(window, { chase, raid, terrain });
