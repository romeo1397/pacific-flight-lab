// Turns a recording into the numbers we tune against: roll rate by speed, turn rate by speed, G, AoA, acceleration.
// Usage: node tools/wt-report.mjs data/wt/<file>.jsonl
import { readFileSync } from 'node:fs';
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => JSON.parse(l)); const keys = Object.keys(rows[0].s), find = re => keys.find(k => re.test(k));
const K = { ias: find(/^IAS/i), tas: find(/^TAS/i), alt: find(/^H,/), aoa: find(/^AoA/i), ny: find(/^Ny/), wx: find(/^Wx/i), vy: find(/^Vy/i), ail: find(/^aileron/i), thr: find(/^throttle/i), flap: find(/^flaps/i), gear: find(/^gear/i), brake: find(/^airbrake/i) };
const missing = Object.entries(K).filter(([, v]) => !v).map(([k]) => k); if (missing.length) console.log('Fields not found:', missing.join(', '), '\nAvailable:', keys.join(' | '));
const v = (r, k) => K[k] ? +r.s[K[k]] : NaN, bin = x => Math.round(x / 50) * 50, roll = {}, pull = {}; let maxA = 0;
for (const r of rows) { const b = bin(v(r, 'ias')); if (Math.abs(v(r, 'ail')) > 90) (roll[b] ??= []).push(Math.abs(v(r, 'wx'))); (pull[b] ??= []).push([v(r, 'ny'), v(r, 'aoa')]); maxA = Math.max(maxA, v(r, 'aoa') || 0); }
const top = a => a.sort((x, y) => y - x)[Math.floor(a.length * .1)]; console.log(`${rows.length} samples, ${(rows.at(-1).t - rows[0].t).toFixed(0)} s`);
console.log('\nRoll rate at full aileron (deg/s)'); for (const b in roll) if (roll[b].length > 5) console.log(`  ${b} km/h  ${top(roll[b]).toFixed(0)}  (${roll[b].length} samples)`);
console.log('\nHardest pull by speed'); for (const b in pull) { const p = pull[b].sort((x, y) => y[0] - x[0])[Math.floor(pull[b].length * .02)]; if (pull[b].length > 20) console.log(`  ${b} km/h  ${p[0].toFixed(1)} G at ${p[1].toFixed(1)} deg AoA, turn ${(Math.sqrt(Math.max(0, p[0] ** 2 - 1)) * 9.81 / (b / 3.6) * 57.3 || 0).toFixed(0)} deg/s`); }
console.log(`\nHighest AoA ${maxA.toFixed(1)} deg`);
