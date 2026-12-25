// Do the ship groups stay clear of the land and of each other? In the browser console: (await import('./test/tracks.js')).run(45)
// Follows every ship along its circle for so many minutes. Give other groups as the second argument to try a new track before it goes into ships.js.
import { GROUPS } from '../src/ships.js';
import { ground } from '../src/world.js';
const KN = .5144, RAD = Math.PI / 180;
export const where = (G, [, brg, dist], t) => { const ox = Math.sin(brg * RAD) * dist, oz = -Math.cos(brg * RAD) * dist, h = G.head + t * G.kn * KN / G.R, cx = G.at[0] + G.R * Math.cos(G.head), cz = G.at[1] + G.R * Math.sin(G.head), R = G.R - ox; return [cx - Math.cos(h) * R - Math.sin(h) * oz, cz - Math.sin(h) * R + Math.cos(h) * oz, h]; };
// how far it is from (x, z) to the nearest land, looked for out to `far` metres
const toLand = (x, z, far = 1500) => { for (let r = 0; r <= far; r += 150) for (let a = 0; a < 12; a++) if (ground(x + r * Math.cos(a * .5236), z + r * Math.sin(a * .5236)) > 0) return r; return far + 1; };
export function run(min = 45, groups = GROUPS) { const out = {}, near = {};
  for (const G of groups) { let land = 1e9, when = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let t = 0; t <= min * 60; t += 10) for (const s of G.ships) { const [x, z] = where(G, s, t), d = toLand(x, z); if (d < land) { land = d; when = t; } x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    out[G.name] = `${G.nation}, ${G.ships.length} ships: ${land > 1500 ? 'more than 1.5 km' : land + ' m'} from land${land > 1500 ? '' : ` after ${Math.round(when / 60)} min`}; between x ${Math.round(x0)}..${Math.round(x1)}, z ${Math.round(z0)}..${Math.round(z1)}`; }
  for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) { let best = 1e9, when = 0; for (let t = 0; t <= min * 60; t += 10) for (const a of groups[i].ships) for (const b of groups[j].ships) { const [ax, az] = where(groups[i], a, t), [bx, bz] = where(groups[j], b, t), d = Math.hypot(ax - bx, az - bz); if (d < best) { best = d; when = t; } }
    if (best < 6000) near[`${groups[i].name} / ${groups[j].name}`] = `${Math.round(best)} m after ${Math.round(when / 60)} min`; }
  return { groups: out, 'closer than 6 km': near }; }
// the tracks as points, for a picture: every `step` seconds
export const lines = (min = 45, step = 60, groups = GROUPS) => groups.map(G => ({ name: G.name, nation: G.nation, pts: Array.from({ length: Math.floor(min * 60 / step) + 1 }, (_, k) => where(G, G.ships[0], k * step).slice(0, 2).map(Math.round)) }));
