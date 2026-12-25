// How far the nose swings back off the mouse after first coming onto it, and how much sideslip the turn takes. Not a pass/fail test:
// a measure for tuning `feel` and `fin` in src/aircraft.js and the Instructor.   node test/bounce.mjs [id ...]   T='{"aimGain":2}' node test/bounce.mjs
// perf.mjs only counts the swing after the nose is within 1 degree, so it misses a nose that passes at 2 degrees and comes back at 5.
import { Vector3 } from 'three';
import { AIRCRAFT } from '../src/aircraft.js';
import { Aircraft } from '../src/fm.js';
import { Instructor, TUNING } from '../src/instructor.js';
const D = 180 / Math.PI, dt = 1 / 240, dir = (yaw, pitch) => new Vector3(Math.sin(yaw / D) * Math.cos(pitch / D), Math.sin(pitch / D), -Math.cos(yaw / D) * Math.cos(pitch / D));
Object.assign(TUNING, JSON.parse(process.env.T ?? '{}'));
function go(id, yaw, kmh) { // level at 2500 m, then the mouse jumps `yaw` degrees to the right and stays there
  const a = new Aircraft(AIRCRAFT[id]), i = new Instructor(); a.ctl.throttle = 1; a.engine = 1; a.spawn(new Vector3(0, 2500, 0), 0, kmh);
  for (let t = 0; t < 3; t += dt) { i.update(a, dir(0, 0), null, dt); a.step(dt); }
  const aim = dir(yaw, Math.asin(a.fwd.y) * D); let near = null, bounce = 0, slip = 0, settle = 0, low = 99;
  for (let t = 0; t < 14; t += dt) { i.update(a, aim, null, dt); a.step(dt); const e = a.fwd.angleTo(aim) * D; if (near === null && e < 3) near = t;
    if (near !== null) { low = Math.min(low, e); if (e > low + .3) bounce = Math.max(bounce, e); } slip = Math.max(slip, Math.abs(a.beta) * D); if (e > 1) settle = t; }
  return { bounce, slip, settle };
}
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(AIRCRAFT).filter(id => AIRCRAFT[id].power), /* types with an engine; the Ohka: test/ohka.mjs */ yaws = [8, 15, 30, 60, 90], speeds = [280, 350, 450];
console.log('degrees the nose comes back off the target / most sideslip / seconds until it stays within 1 degree; mouse moves of ' + yaws.join(', ') + ' deg at 350 km/h, then the mean and the worst over ' + speeds.join(', ') + ' km/h');
for (const id of ids) { let row = id.padEnd(6), sum = 0, worst = 0, n = 0;
  for (const y of yaws) for (const v of speeds) { const r = go(id, y, v); if (v === 350) row += `  ${r.bounce.toFixed(1)}/${r.slip.toFixed(0)}/${r.settle.toFixed(1)}`; sum += r.bounce; worst = Math.max(worst, r.bounce); n++; }
  console.log(row + `   mean ${(sum / n).toFixed(1)}  worst ${worst.toFixed(1)}`); }
