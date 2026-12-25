// The wheel of a ship (src/helm.js) on its own, in the Node arena: she dodges torpedoes, comes back to her station, keeps off the land. node test/helm.mjs
import { Vector3 } from 'three';
import { Arena, KN } from './arena.mjs';
import { STORES } from '../src/weapons.js';
import { FAR, HANDLE } from '../src/helm.js';

let bad = 0; const check = (name, ok, note = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${note ? ' (' + note + ')' : ''}`); if (!ok) bad++; };
const FOE = { ac: { spec: { nation: 'Japan' } } }, K = 't91', W = STORES[K], V = W.knots * KN;
const off = s => Math.hypot(s.pos.x - s.st.x, s.pos.z - s.st.z);
// a torpedo already in the water, `run` metres from the point where a ship that holds her course will be when it gets there, coming from `brg` degrees off her bow
function shot(w, s, brg, run) { const t = run / V, a = s.head + brg * Math.PI / 180, meet = new Vector3(s.pos.x + s.fwd.x * s.speed * t, 0, s.pos.z + s.fwd.z * s.speed * t), d = new Vector3(-Math.sin(a), 0, Math.cos(a));
  w.torps.push({ k: K, w: W, p: meet.clone().addScaledVector(d, -run), d, wet: true, extra: 0, gone: 0, by: FOE, ship: s, alt: 40, t0: w.t }); }
function trial(seed, evade, brg, run, type) { const w = new Arena({ seed, evade }), s = w.ship('USA', [0, 0], seed, 27, type && { name: type, type, L: type === 'destroyer' ? 115 : 247, B: type === 'destroyer' ? 11 : 25, D: 6 }, 0); let far = 0;
  shot(w, s, brg, run); w.run(run / V + 20, () => { far = Math.max(far, off(s)); return false; }); const hit = s.hits[0]?.hit, near = s.hits[0]?.near; w.run(400, () => { far = Math.max(far, off(s)); return false; }); return { hit, near, far, back: !s.man && off(s) < 1, s, w }; }

{ const w = new Arena({ evade: true }), s = w.ship('USA', [0, 0], 1, 27, undefined, 9000); w.run(120); check('with nothing in sight she keeps her station', !s.man && off(s) < 1e-6); }
{ const steady = [], dodge = []; for (let i = 1; i <= 8; i++) { steady.push(trial(i, false, 90 * (i % 2 ? 1 : -1), 900)); dodge.push(trial(i, true, 90 * (i % 2 ? 1 : -1), 900)); }
  check('a torpedo from the beam hits a ship that holds her course', steady.every(o => o.hit), `${steady.filter(o => o.hit).length}/8`);
  check('seen 900 m away, she turns and it misses', dodge.every(o => !o.hit), `${dodge.filter(o => o.hit).length}/8 hit`);
  check('she is back on her station within seven minutes', dodge.every(o => o.back), `farthest off it ${Math.max(...dodge.map(o => o.far)).toFixed(0)} m`);
  check('and never strays far from it', dodge.every(o => o.far < FAR + 150)); }
{ const near = []; for (let i = 1; i <= 8; i++) near.push(trial(i, true, 90, 330)); check('dropped 330 m away there is no time to turn', near.filter(o => o.hit).length >= 7, `${near.filter(o => o.hit).length}/8 hit`); }
{ const dd = [], cv = []; for (let i = 1; i <= 8; i++) { dd.push(trial(i, true, 70, 520, 'destroyer')); cv.push(trial(i, true, 70, 520)); } const n = t => t.filter(o => o.hit).length;
  check('a destroyer gets out of the way of what a carrier cannot', n(dd) < n(cv), `destroyer ${n(dd)}/8, carrier ${n(cv)}/8 hit`); }
{ const w = new Arena({ evade: true }), s = w.ship('USA', [0, 0], 0, 27, undefined, 0); s.hold = true; shot(w, s, 90, 900); w.run(70); check('a carrier taking aircraft on holds her course', !s.man && s.hits[0]?.hit === true); }
{ const turn = type => { const w = new Arena({ evade: true }), s = w.ship('USA', [0, 0], 0, 27, { name: type, type, L: 150, B: 15, D: 6 }, 0); s.alarm = { t: 20, turn: 1, hd: null }; w.run(20); return s.head * 180 / Math.PI; }, d = turn('destroyer'), b = turn('battleship');
  check('a destroyer answers her wheel faster than a battleship', d > b + 10 && b > 15, `${d.toFixed(0)} and ${b.toFixed(0)} degrees in 20 s`); check('the handling table covers every type of ship', ['carrier', 'battleship', 'cruiser', 'destroyer'].every(t => HANDLE[t])); }
{ const ground = (x, z) => x > 400 ? 5 : 0, w = new Arena({ evade: true, ground }), s = w.ship('USA', [0, 0], 0, 27, undefined, 0); let east = 0; s.alarm = { t: 90, turn: 1, hd: null }; // land to starboard, and the wheel hard over that way
  w.run(200, () => { east = Math.max(east, s.pos.x); if (s.alarm && s.man?.back > 0) s.alarm = null; return false; }); check('she turns back before the land', east < 400 && east > 50, `came within ${(400 - east).toFixed(0)} m`); w.run(200); check('and finds her station again', !s.man && off(s) < 1); }

console.log(bad ? `${bad} helm checks FAILED` : 'all helm checks passed'); process.exit(bad ? 1 : 0);
