// Searches instructor gains: quick to arrive, little swing past the target, same settings for every aircraft.
process.env.SWEEP = '1';
const { snap } = await import('./perf.mjs'); const { TUNING } = await import('../src/instructor.js');
const cases = [[2, 0], [5, 0], [0, 4], [0, 10], [0, -8], [12, 4], [30, 0], [90, 0], [150, 0], [0, -60]], base = { ...TUNING };
const score = (o) => { Object.assign(TUNING, base, o); let s = 0; for (const id of ['a6m2', 'f4f3']) for (const [y, p] of cases) { const r = snap(id, y, p); s += (r.reach ?? 25) + 0.8 * (r.settle - (r.reach ?? 0)) + 1.5 * Math.max(0, r.over - 1) + (r.tail > 0.5 ? 3 : 0); } return s; };
let best = { ...base }, bs = score({}); console.log('start', bs.toFixed(1));
const R = { aimGain: [1.6, 4.5], rollGain: [2, 8], bankStart: [0.5, 4], bankFull: [5, 16], bankSpeed: [50, 130], rudderAssist: [0.5, 2.6], pathPitch: [-0.6, 0.8] };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; const T = Date.now();
for (let n = 0; Date.now() - T < 45000; n++) { const o = {}; for (const k in R) { const [a, b] = R[k]; o[k] = n < 40 ? a + rnd() * (b - a) : Math.min(b, Math.max(a, best[k] + (rnd() + rnd() - 1) * (b - a) * 0.18)); } if (o.bankFull < o.bankStart + 2) continue; const s = score(o); if (s < bs) { bs = s; best = o; console.log(n, s.toFixed(1), JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)); } }
