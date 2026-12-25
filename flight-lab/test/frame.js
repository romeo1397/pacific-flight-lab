// What one frame costs, in a handful of fixed places on the map that is loaded. In the browser console:
//   (await import('./test/frame.js')).run()
// For each place: `picture` is the time of the drawing alone (ms, waited for on the graphics card), `frame` the whole step of the game
// with its drawing (rules, flight, HUD, waves, picture), and the draw calls and triangles of that picture. Run it before and after a
// change, in a window of the same size: the numbers only compare with each other.
import { time } from './gpu.js';
const L = window.__lab, wait = ms => new Promise(r => setTimeout(r, ms));
// [name, x, z, height above what is below, heading in degrees (0 = north, towards -z), nose up or down, view (0 chase, 1 cockpit)]
const PLACES = { atoll: [['open sea, high', 9000, 9000, 1500, 300, -.1, 0], ['over the lagoon, low', 300, 600, 90, 20, -.03, 0], ['the big island, low', -3300, -5200, 120, 200, -.05, 0], ['the big island, cockpit', -3300, -5200, 120, 200, -.05, 1]],
  strait: [['open sea, high', 9000, 9000, 1500, 300, -.1, 0], ['over the lagoon, low', 300, 600, 90, 20, -.03, 0], ['west island, along the ridge', -4400, -1500, 150, 350, -.06, 0], ['west island, cockpit', -4400, -1500, 150, 350, -.06, 1], ['the Narrows, low', -2500, -6900, 60, 45, 0, 0], ['the volcano, close', 2500, 5300, 250, 180, -.1, 0]] };
export async function run(only = '') { const out = { map: L.map, size: [L.renderer.domElement.width, L.renderer.domElement.height] }; L.auto = true; L.world.weather('clear'); L.repairAll(); L.pick('sbd3', 0); L.begin('air'); L.play(true); await wait(600);
  for (const [name, x, z, up, deg, nose, view] of PLACES[L.map] ?? PLACES.atoll) { if (only && !name.includes(only)) continue; const a = L.me.ac, h = deg * Math.PI / 180, f = a.pos.clone().set(Math.sin(h), nose, -Math.cos(h)).normalize();
    L.setView(view); a.pos.set(x, Math.max(L.ground(x, z), 0) + up, z); a.vel.copy(f).multiplyScalar(90); a.quat.setFromUnitVectors(a.pos.clone().set(0, 0, -1), f); L.aim.copy(f); L.run(.5); await wait(200); L.run(.1);
    const picture = await time(() => L.renderer.render(L.scene, L.cam)), calls = L.renderer.info.render.calls, triangles = L.renderer.info.render.triangles; a.pos.set(x, Math.max(L.ground(x, z), 0) + up, z); a.vel.copy(f).multiplyScalar(90);
    out[name] = { picture, frame: await time(() => L.run(1 / 60, 60), 30), calls, triangles }; }
  L.setView(0); L.play(false); return out; }
