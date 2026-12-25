// Seven groups of ships, each steaming on its own wide circle. Each ship is one GLB (hull, turrets, flight deck, deck mounts) from art/ships.
// Rules for damage and gunfire do not live here: this file only draws, moves and answers "what is at this point?".
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { texture, parked } from './planes.js';
import { shipMaterial, holesOf } from './hull.js';
import { ground, SEA, uni, waveAt } from './world.js';
import { NOISE } from './ocean.js';
import { steer, HANDLE } from './helm.js';
const V3 = THREE.Vector3, gl = new GLTFLoader(), KN = .5144;
// A group: where its guide is at the start (at), her heading in radians (head), speed, and the radius of the circle she steams on
// (R, metres: positive turns to starboard, negative to port). ships: [model, bearing from the guide's bow in degrees, distance in metres, name].
// Every ship steams on a circle of her own round the same middle: so far abeam of the guide, her circle is that much smaller or larger (and she that much
// slower or faster: nobody may be put so far outside the guide that her class cannot make the speed); so far ahead or astern, she is that many metres
// farther along her circle or back on it, as ships in column follow in each other's wake. Her bow points the way she moves.
// A sister ship uses the model of her class under her own name. The tracks were searched for (test/tracks.js checks them): for an hour
// nobody comes within 1.5 km of land, 3.5 km of another group of his own side or 5.5 km of the enemy's, and each side keeps to its own waters:
// the Americans east and south of the islands, the Japanese west and north.
// USA, Task Force 16: five ships evenly on a 2,000 yd circle (DesRon 6 at Midway, USF 10A), the battleship close in on the quarter; after TF 16, October 1942.
// Task Force 17: a carrier with one cruiser ahead and three destroyers, no battleship. Battle line: one column, destroyers in the van, after TF 64 off Guadalcanal, November 1942.
// Japan, carrier striking force: the later one-carrier order with escorts on 2 km and 3 km circles; stations in 1942 were looser and are not documented: EST.
// Vanguard: battleships and a cruiser in line abreast ahead of the carriers, as at Santa Cruz; closer together than they were there, and the cruiser and one
// destroyer only 700 and 1300 m outside the guide: on this circle a place 2 km outside her wanted 37.6 kn and one 4 km outside 49 kn. Second carrier: with her plane guards only.
// IJN Kaga is drawn with Akagi's model until she has one of her own. Destroyer column: a fast run in line ahead.
export const GROUPS = [
  { name: 'Task Force 16', nation: 'USA', at: [5200, 1200], head: 0, kn: 27, R: 9000, ships: [['cv6', 0, 0], ['sodak', 150, 900], ['portland', 288, 1830], ['fletcher', 0, 1830], ['fletcher', 72, 1830, "USS O'Bannon"], ['fletcher', 144, 1830, 'USS Nicholas'], ['fletcher', 216, 1830, 'USS Radford']], park: [['sbd3', [0, 1, 2, 3, 4, 5]], ['tbf1', [6, 7]], ['f4f3', [8, 9, 10]]] },
  { name: 'Task Force 17', nation: 'USA', at: [10900, 10600], head: 5.15, kn: 25, R: 9500, ships: [['cv6', 0, 0, 'USS Yorktown'], ['portland', 0, 1400, 'USS Indianapolis'], ['fletcher', 120, 1500, 'USS Jenkins'], ['fletcher', 240, 1500, 'USS Taylor'], ['fletcher', 180, 1900, 'USS Strong']], park: [['f4f3', [0, 1, 2, 3, 4, 5]], ['sbd3', [6, 7, 8]], ['tbf1', [9, 10]]] },
  { name: 'Battle Line', nation: 'USA', at: [6300, -11900], head: 5.49, kn: 22, R: 8000, ships: [['sodak', 0, 0, 'USS Indiana'], ['sodak', 180, 900, 'USS Massachusetts'], ['fletcher', 0, 1100, 'USS Chevalier'], ['fletcher', 0, 1800, 'USS De Haven'], ['fletcher', 0, 2500, 'USS Saufley']] },
  { name: 'Carrier Striking Force', nation: 'Japan', at: [-8800, -1100], head: .46, kn: 27, R: -6000, ships: [['akagi', 0, 0], ['tone', 0, 3000], ['haruna', 180, 3000], ['kagero', 60, 2000], ['kagero', 120, 2000, 'IJN Nowaki'], ['kagero', 240, 2000, 'IJN Arashi'], ['kagero', 300, 2000, 'IJN Maikaze']], park: [['b5n2', [0, 1, 2, 3]], ['d3a1', [4, 5, 6, 7]], ['a6m2', [8, 9, 10]]] },
  { name: 'Vanguard Force', nation: 'Japan', at: [-7800, -13800], head: 4.79, kn: 26, R: 4500, ships: [['haruna', 0, 0, 'IJN Hiei'], ['haruna', 90, 1000, 'IJN Kirishima'], ['tone', 270, 700, 'IJN Chikuma'], ['kagero', 90, 2000, 'IJN Yukikaze'], ['kagero', 270, 1300, 'IJN Amatsukaze']] },
  { name: 'Second Carrier', nation: 'Japan', at: [-8100, 13000], head: .68, kn: 26, R: -5500, ships: [['akagi', 0, 0, 'IJN Kaga'], ['kagero', 150, 1300, 'IJN Hagikaze'], ['kagero', 210, 1300, 'IJN Tanikaze']], park: [['a6m2', [0, 1, 2, 3, 4]], ['d3a1', [5, 6, 7]], ['b5n2', [8, 9, 10]]] },
  { name: 'Destroyer Squadron', nation: 'Japan', at: [-700, 11400], head: 2.07, kn: 31, R: 3000, ships: [['kagero', 0, 0, 'IJN Kuroshio'], ['kagero', 180, 500, 'IJN Oyashio'], ['kagero', 180, 1000, 'IJN Hayashio'], ['kagero', 180, 1500, 'IJN Shiranui'], ['kagero', 180, 2000, 'IJN Tokitsukaze']] }];
export const fleet = [], home = {}; // home: the carrier of each nation
// The number a destroyer of the US Navy carries on her bows, by her name (DD-445 and so on); where it is painted comes with the model (info.no). A ship under another name carries none.
const NUMBERS = { 'USS Fletcher': 445, 'USS Radford': 446, 'USS Jenkins': 447, 'USS Nicholas': 449, "USS O'Bannon": 450, 'USS Chevalier': 451, 'USS Saufley': 465, 'USS Strong': 467, 'USS Taylor': 468, 'USS De Haven': 469 };
const T = {}, TEX = {}; let info = null, clock = 0;
// DIR: where the ships are loaded from. ?ships=next takes them from assets/ships/next/, where art/ships/pack.py --stage puts a ship that is still being worked on.
// PLAIN: the small parts of a ship (rails, ladders, boats, davits, radar: the mesh called Detail) carry their shadows in their vertex colours and have no texture; this stands in for one, so they are drawn by the hull's shader.
const DIR = /[?&]ships=next\b/.test(globalThis.location?.search ?? '') ? './assets/ships/next/' : './assets/ships/', PLAIN = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); PLAIN.needsUpdate = true;

function mountMaterial(mounts) { // trains every mount in the vertex shader: aim[i] = (extra bearing, elevation) in radians
  const n = mounts.length, at = mounts.map(m => new THREE.Vector4(m.p[0], m.p[1] + m.h, m.p[2], m.yaw)), aim = mounts.map(() => new THREE.Vector2(0, .12)), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 });
  m.onBeforeCompile = s => { s.uniforms.mAt = { value: at }; s.uniforms.mAim = { value: aim }; s.vertexShader = `uniform vec4 mAt[${n}]; uniform vec2 mAim[${n}];
    vec3 train(vec3 v, vec4 a, vec2 m, float up){ float c=cos(a.w),s=sin(a.w),e=m.y*up; vec3 r=vec3(c,0.,-s); v=v*cos(e)+cross(r,v)*sin(e)+r*dot(r,v)*(1.-cos(e)); c=cos(m.x); s=sin(m.x); return vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s); }\n` + s.vertexShader
    .replace('#include <beginnormal_vertex>', 'int mi=int(uv.x+.5); float mu=step(uv.y,.5); vec3 objectNormal=train(normal,mAt[mi],mAim[mi],mu);').replace('#include <begin_vertex>', 'vec3 transformed=mAim[mi].y>9.?vec3(0.):mAt[mi].xyz+train(position-mAt[mi].xyz,mAt[mi],mAim[mi],mu);'); };
  m.customProgramCacheKey = () => 'mount' + n; return { m, aim };
}
async function loadShip(id) { const dir = DIR, i = info[id], [g, ao, deck] = await Promise.all([gl.loadAsync(`${dir}${id}.glb`), texture(`${dir}${id}_ao.webp`), i.type === 'carrier' ? texture(`${dir}${id}_deck.webp`, true) : null]); ao.channel = 0;
  if (deck) deck.anisotropy = 16;
  g.scene.traverse(o => { if (!o.isMesh) return; const deckPart = o.material.name === 'deck'; o.userData.part = o.name === 'Mounts' ? 'mounts' : o.name === 'Detail' ? 'detail' : deckPart ? 'deck' : 'hull'; o.receiveShadow = true; if (!/^T\d/.test(o.name)) { o.geometry.translate(...o.position); o.position.set(0, 0, 0); } }); // from here on everything but the turrets is in ship coordinates
  TEX[id] = { ao, deck }; return T[id] = g.scene; }

// foam: a ribbon that follows the turning circle behind the ship
function wake(i, R) { const L = i.L, n = 150, len = 1500, US = [-1, -.78, -.6, -.45, -.3, -.15, 0, .15, .3, .45, .6, .78, 1], M = US.length, pos = [], uv = [], idx = [], z0 = i.wl[0][0] - 6; for (let a = 0; a <= n; a++) { const s = len * (a / n) ** 1.7, z = z0 + s, w = i.B * .62 + 5 + s * .24, x = R - R * Math.cos(z / R), k = R * Math.sin(z / R), c = Math.cos(z / R), q = Math.sin(z / R); for (const u of US) { pos.push(x + u * w * c, 0, k - u * w * q); uv.push(u * w, s); } if (a) for (let j = 0; j < M - 1; j++) { const p = (a - 1) * M + j; idx.push(p, p + M, p + 1, p + 1, p + M, p + M + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new V3(0, 0, len / 2), len);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...uni, ship: { value: new THREE.Vector4(L, i.B / 2, len, 1) } },
    vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\n${SEA}\nvarying vec2 v; varying float D; void main(){ v=uv; vec4 p=modelMatrix*vec4(position,1.); p.y=seaY(p.xz,distance(p.xz,cameraPosition.xz))+.12; D=distance(p.xyz,cameraPosition); gl_Position=projectionMatrix*viewMatrix*p;\n#include <logdepthbuf_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform vec4 ship; uniform float time,fogD; uniform vec3 foamC; varying vec2 v; varying float D;
      ${NOISE}
      void main(){\n#include <logdepthbuf_fragment>\n gl_FragDepth-=1.4e-3; float a=abs(v.x), s=v.y, L=ship.x, b=ship.y; float t=n(v/vec2(2.2,7.)+vec2(0.,-time*.9))*.6+n(v/vec2(.8,2.3)+vec2(3.,-time*1.6))*.4;
        float side=(1.-smoothstep(b*.9,b+3.+s*.02,a))*smoothstep(0.,12.,s)*(1.-smoothstep(L*.9,L*1.15,s))*.75;
        float st=max(s-L*.93,0.), core=(1.-smoothstep(b*.55+st*.018,b*.95+st*.035,a))*step(.01,st)*exp(-st/520.);
        float arm=b*.35+s*.17, bow=exp(-pow((a-arm)/(1.6+s*.022),2.))*exp(-s/(L*1.3))*smoothstep(0.,8.,s);
        float k=side*smoothstep(.32,.7,t)+core*(.30+.75*smoothstep(.35,.72,t))+bow*(.25+.8*smoothstep(.38,.7,t)); k*=mix(1.,.35+.9*smoothstep(.30,.66,n(v/vec2(.45,1.1)+vec2(0.,-time*2.2))*.6+n(v/vec2(.17,.36)-time*.7)*.4),exp(-D/420.)); k*=ship.w; k*=exp(-pow(D/fogD,1.7))*(1.-smoothstep(ship.z*.7,ship.z,s)); if(k<.01) discard; gl_FragColor=vec4(foamC,min(k,.92));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.renderOrder = 1; return m; }

export async function loadFleet(scene) {
  info = (await (await fetch(DIR + 'ships.json')).json()).ships; await Promise.all(Object.keys(info).map(loadShip));
  for (const G of GROUPS) for (const [id, brg, dist, name] of G.ships) { const ox = Math.sin(brg * Math.PI / 180) * dist, oz = -Math.cos(brg * Math.PI / 180) * dist, i = name ? { ...info[id], name } : info[id], o = T[id].clone(true), turrets = []; const s = { id, info: i, nation: G.nation, G, group: G.name, guide: G.ships[0][3] ?? info[G.ships[0][0]].name, ox, oz, R: G.R - ox, mesh: o, pos: new V3(), head: 0, speed: G.kn * KN * (G.R - ox) / G.R, way: 1, lag: 0, list: 0, trim: 0, sink: 0, right: new V3(), fwd: new V3(), vel: new V3(), turrets, holes: holesOf(), tex: TEX[id], looks: [], parked: [] };
    o.traverse(m => { if (!m.isMesh) return; const tur = /^T\d/.test(m.name); if (tur) turrets.push(m); if (m.name === 'Mounts') { const k = mountMaterial(i.mounts); m.material = k.m; m.frustumCulled = false; s.aim = k.aim; s.mounts = m; return; }
      const deck = m.userData.part === 'deck', fine = m.userData.part === 'detail'; m.material = shipMaterial(deck ? s.tex.deck : fine ? PLAIN : s.tex.ao, deck, tur ? holesOf() : s.holes, THREE.FrontSide, id === 'akagi' ? 'x' : 'z'); if (deck) s.deck = m; if (fine) s.detail = m; if (!tur && !fine) s.looks.push(m.material); /* the small parts are closed or have two faces: they never need their backs drawn */ });
    if (s.detail && s.mounts) s.mounts.add(s.detail); // the small parts hang on the guns' mesh, so whatever hides the guns at a distance (main.js, showDecks) hides them too
    if (i.type === 'carrier') { home[G.nation] ??= s; const by = id => i.park.filter((_, k) => G.park.find(p => p[0] === id)[1].includes(k)); for (const [t] of G.park) { const p = parked(t, by(t)); s.parked.push(p); o.add(p); } }
    s.wake = wake(i, s.R); o.add(s.wake); scene.add(o); fleet.push(s); }
  moveFleet(0); return fleet;
}
// way: share of her class's full speed left; lag: metres lost on the formation; list, trim, sink: how a damaged ship lies in the water (starboard down, stern down, metres)
export const fleetTime = t => t === undefined ? clock : (clock = t); // the ships' clock: where they are follows from it, so two machines that agree on it see the same sea
const ST = { x: 0, z: 0, h: 0, r: 0, v: 0 }; let self = null;
// What a ship that has left her station (helm.js) asks about a point of the sea t seconds from now: 0 for open water, 1 for land, and for another ship (where she
// will be then, as she goes now) within reach of it 2 if that ship is forward of the asking ship's beam and 3 if she is abaft it
const foul = (x, z, t = 0) => { if (ground(x, z) > 0) return 1; for (const o of fleet) { if (o === self || o.gone) continue; const r = (self.info.L + o.info.L) * .25 + 110, dx = o.pos.x + o.vel.x * t - x, dz = o.pos.z + o.vel.z * t - z; if (dx * dx + dz * dz < r * r) return (o.pos.x - self.pos.x) * self.fwd.x + (o.pos.z - self.pos.z) * self.fwd.z > 0 ? 2 : 3; } return 0; };
// Her place goes round its circle at the speed the formation asks of it (s.speed), with these exceptions:
// - It never goes faster than she can steam: the speed of her class times the share of it the damage has left her (way). What she loses on the formation is
//   kept in s.lag, and her place falls back along its circle by that much. way is counted here and nowhere else (it used to be taken off again in helm.js,
//   so that a slowed ship never reached her place, and was put on it with a jump when she was 3600 m from it).
// - While she has ground to make up and speed in hand, her place goes faster, never faster than the class.
// - A ship that cannot keep the formation's speed and still has way on hauls 250 m out of the line (s.out), to the outside of the turn, so that those astern
//   of her can pass; she comes back into it when she has regained her place.
// - Nobody steams through a ship that lies ahead in her water, whichever group that ship belongs to and wherever she ought to be: her place comes no nearer
//   to it than a length and 150 m, slowing down in good time, and stops if that ship has stopped. (It does not go round her: it waits until she moves or sinks.)
export function moveFleet(dt) { clock += dt; for (const s of fleet) { const G = s.G, R0 = G.R, h0 = G.head, sg = Math.sign(R0), K = HANDLE[s.info.type] ?? HANDLE.cruiser, top = (s.info.kn ?? G.kn * 1.2) * KN * s.way;
    if (G === moored) { const hs = h0 - s.oz / s.R; s.head = hs; s.right.set(Math.cos(hs), 0, Math.sin(hs)); s.fwd.set(Math.sin(hs), 0, -Math.cos(hs)); s.pos.set(G.at[0] + R0 * Math.cos(h0) - Math.cos(hs) * s.R, 0, G.at[1] + R0 * Math.sin(h0) - Math.sin(hs) * s.R); s.vel.set(0, 0, 0); s.turn = s.lag = s.out = s.astern = s.hang = s.made = 0; s.aside = false; pose(s, hs, 0, dt); continue; }
    if (top < s.speed * .98) s.aside = true; else if (s.lag < 30) s.aside = false;
    const lag0 = s.lag, C = 2 * Math.PI * Math.abs(s.R), out0 = s.out ?? 0, slide = Math.min(1.5, .1 * Math.min(top, s.speed)) * dt, out = s.out = out0 + Math.max(-slide, Math.min(slide, (s.aside ? 250 : 0) - out0)), Re = s.R + sg * out; // slide: sideways no faster than a ship under way can go
    let v = Math.max(0, Math.min(top - (s.hang ?? 0), s.speed + Math.min(s.lag / 40, s.speed * K.more))); // hang: how much slower than she can steam her place goes while she is on her way back to it (below)
    const cx = G.at[0] + R0 * Math.cos(h0), cz = G.at[1] + R0 * Math.sin(h0), hp = G.head + clock * G.kn * KN / R0 - (lag0 + s.oz) / s.R, tx = Math.sin(hp), tz = -Math.cos(hp); let free = 1e9; // cx, cz: the middle of her circle; hp: where her place would be now at the formation's pace
    for (const o of fleet) { if (o === s || o.gone) continue; const rx = o.pos.x - cx, rz = o.pos.z - cz, d2 = rx * rx + rz * rz, W = o.info.L * .35 + 40, far = Math.abs(Re) + W, near = Math.abs(Re) - W; if (d2 > far * far || d2 < near * near) continue; // not in her water: farther from her circle than half that ship's length or so
      if (o.man && o.G === G && Math.abs(o.R - s.R) < 150 && (((o.lag + o.oz - s.lag - s.oz) % C) + C) % C < C / 2) continue; // a ship off her station whose place is astern of this one has to drop back past her: each would wait for the other for ever
      const ahead = Math.atan2(Math.sin(Math.atan2(-rz * sg, -rx * sg) - hp), Math.cos(Math.atan2(-rz * sg, -rx * sg) - hp)) * Re; if (ahead > 0) free = Math.min(free, Math.max(0, o.vel.x * tx + o.vel.z * tz) + (ahead - (s.info.L + o.info.L) / 2 - 150) / 30); } // ahead: metres round the circle from her place to that ship. free: the speed that still leaves room, the other ship's own and what the gap allows
    if (free < v) v = Math.max(0, free, Math.min(v, (s.made ?? v) - .6 * dt)); s.made = v; s.lag = Math.max(0, lag0 + (s.speed - v * s.R / Re) * dt); if (dt > 0) v = Math.max(0, (s.speed - (s.lag - lag0) / dt) * Re / s.R); // she does not stop dead for a ship that cuts in ahead of her: .6 m/s a second is all the engines take off. v: the speed she makes, after all that
    const hs = G.head + clock * G.kn * KN / R0 - (s.lag + s.oz) / s.R, cs = Math.cos(hs), sn = Math.sin(hs), across = dt > 0 ? -sg * (out - out0) / dt : 0;
    ST.x = G.at[0] + R0 * Math.cos(h0) - cs * Re; ST.z = G.at[1] + R0 * Math.sin(h0) - sn * Re; ST.h = hs; ST.v = v; ST.r = v / Re; // her station: where it is, which way it points and moves, how fast, how fast it turns
    self = s; const o = steer(s, ST, dt, foul), h = s.head = o ? o.h : hs, r = s.right.set(Math.cos(h), 0, Math.sin(h)), f = s.fwd.set(Math.sin(h), 0, -Math.cos(h)); s.pos.set(o ? o.x : ST.x, 0, o ? o.z : ST.z); s.vel.copy(f).multiplyScalar(o ? o.u : v); if (!o) s.vel.addScaledVector(r, across); s.turn = o ? o.r : ST.r; // off it while she dodges (helm.js). vel: as she really moves, for whoever aims at her
    s.astern = o ? Math.max(0, (ST.x - o.x) * sn - (ST.z - o.z) * cs) : 0; s.hang = o && !s.alarm ? Math.min(s.astern / 40, s.speed * .2, top) : 0; // on her way back and astern of her place: it goes that much slower than she can, or a ship with no speed in hand would never catch it
    pose(s, h, o ? o.heel : 0, dt); } }
// how she lies in the picture: on the long waves (carriers are kept level for landings), with her list, her trim and as deep as she has sunk. heel: from her turn
function pose(s, h, heel, dt) { const f = s.fwd, r = s.right; let up = 0, pitch = 0, roll = heel; if (s.info.no) s.holes.no.value.set(NUMBERS[s.info.name] ?? 0, ...s.info.no); /* by her name of the moment: a chapter may rename her */ if (s.info.type !== 'carrier') {
    const l = s.info.L * .33, w = s.info.B * .5, at = (z, x) => waveAt(s.pos.x + f.x * z + r.x * x, s.pos.z + f.z * z + r.z * x), a = at(l, 0), b = at(-l, 0), m = at(0, 0), k = 1 - Math.exp(-dt * (s.info.type === 'destroyer' ? 1.6 : .7)); up = (a + b + m) / 3; s.ride ??= [0, 0, 0]; const R = s.ride; R[0] += (up * .8 - R[0]) * k; R[1] += (Math.atan2(a - b, 2 * l) * .8 - R[1]) * k; R[2] += (Math.atan2(at(0, -w) - at(0, w), 2 * w) * .55 - R[2]) * k; up = R[0]; pitch = R[1]; roll += R[2]; }
  s.mesh.position.copy(s.pos).setY(up - s.sink); s.mesh.rotation.set(s.trim + pitch, -h, -s.list - roll, 'YXZ'); s.wake.material.uniforms.ship.value.w = s.G === moored ? 0 : Math.max(0, s.way * 1.3 - .3) * (Math.abs(s.list) > .5 || s.sink > s.info.D ? 0 : 1); }
// One group may lie still (a chapter of a legend: a fleet caught at its moorings): its ships are where the group began, bows as they were then, and neither move nor dodge.
// Where they lie follows from the group alone, not from the clock, so a flight taken up again finds them in the same place.
let moored = null; export const moor = G => { moored = G ?? null; };

// height of whatever part of a ship is above this point of the sea, 0 for open water. Local axes: x starboard, z aft
const lerpAt = (t, z, k) => { let a = 0, b = t.length - 1; if (z < t[0][0] || z > t[b][0]) return 0; while (b - a > 1) { const m = a + b >> 1; if (t[m][0] <= z) a = m; else b = m; } return t[a][k] + (t[b][k] - t[a][k]) * (z - t[a][0]) / (t[b][0] - t[a][0]); };
export const hullAt = (i, z) => [lerpAt(i.dk, z, 1), lerpAt(i.dk, z, 2)]; // half width and height of the main deck
export function topAt(i, lx, lz) { const a = Math.abs(lx); let h = 0;
  if (a < lerpAt(i.dk, lz, 1)) h = lerpAt(i.dk, lz, 2); if (i.deckZ && a < i.deckW && lz > i.deckX[0] && lz < i.deckX[1]) h = i.deckZ; for (const b of i.solids) if (lx > b[0] && lx < b[1] && lz > b[4] && lz < b[5]) h = Math.max(h, b[3]); return h; }
export function heightAt(s, x, z) { const dx = x - s.pos.x, dz = z - s.pos.z; if (s.gone || dx * dx + dz * dz > (s.info.L * .55) ** 2) return 0; const lx = dx * s.right.x + dz * s.right.z, lz = -(dx * s.fwd.x + dz * s.fwd.z), h = topAt(s.info, lx, lz); return h && Math.max(0, h * Math.cos(s.list) - s.sink - lx * Math.sin(s.list) - lz * Math.sin(s.trim)); }
// the ship whose side is at this point of the waterline: [ship, x starboard, z aft]
export function sideAt(x, z) { for (const s of fleet) { const dx = x - s.pos.x, dz = z - s.pos.z; if (s.gone || dx * dx + dz * dz > (s.info.L * .55) ** 2) continue; const lx = dx * s.right.x + dz * s.right.z, lz = -(dx * s.fwd.x + dz * s.fwd.z); if (Math.abs(lx) < lerpAt(s.info.wl, lz, 1) + .3) return [s, lx, lz]; } return null; }
export const shipAt = (x, z) => { for (const s of fleet) { const h = heightAt(s, x, z); if (h) return [s, h]; } return null; };
export const surface = (x, z) => { let h = ground(x, z); for (const s of fleet) h = Math.max(h, heightAt(s, x, z)); return h; }; // land, decks or sea
surface.vel = (x, z) => { for (const s of fleet) { const dx = x - s.pos.x, dz = z - s.pos.z; if (dx * dx + dz * dz < 2e4 && heightAt(s, x, z)) return s.vel; } return null; };
export function deckSpot(nation, z = 30) { const s = home[nation]; return s && { ship: s, pos: new V3().copy(s.pos).addScaledVector(s.fwd, -z).setY(s.info.deckZ) }; }
