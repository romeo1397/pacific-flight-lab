// Turns the state of the aircraft into parameters for the synthesiser (sound-worklet.js).
import * as THREE from 'three';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), d = new THREE.Vector3(), v = new THREE.Vector3();
let ctx, node, out, state = 'off', last = {}, gunsOf = null;
export const engineOf = s => s.engine ?? { cyl: 14, blades: 3, ratio: .67, rpm: 2550 };
// constant-speed propeller: the governor holds the revs, so power mostly changes the load and only partly the pitch
export function engineState(ac) { const e = engineOf(ac.spec), p = clamp(ac.engine, 0, 1.1), rpm = Math.max(620 + (e.rpm - 620) * Math.pow(p, .55), Math.min(e.rpm * .8, ac.tas * 13)), tip = Math.hypot(rpm * e.ratio / 60 * Math.PI * (ac.spec.propDia || 0), ac.tas); /* no propeller (a jet, the Ohka): 0, not NaN. One NaN sent to the synthesiser silenced the whole game for good (reported on itch, 2026-12-28) */ return { rpm, load: p, mach: tip / 340, engine: { cyl: e.cyl, blades: e.blades, ratio: e.ratio } }; }
// A page that comes neither from localhost nor over https (a second player who opened the host's address on the network) is given no audio worklet
// by the browser. The same synthesiser then runs on the page's own thread: it is handed the few names a worklet has, and is asked for sound 1024 samples at a time.
async function onMainThread() { const g = globalThis; let Made = null; g.sampleRate = ctx.sampleRate; Object.defineProperty(g, 'currentTime', { get: () => ctx.currentTime, configurable: true }); g.AudioWorkletProcessor = class { constructor() { this.port = { onmessage: null }; } }; g.registerProcessor = (name, C) => { Made = C; };
  await import('./sound-worklet.js'); const p = new Made(), sp = ctx.createScriptProcessor(1024, 0, 2); sp.onaudioprocess = e => { const l = e.outputBuffer.getChannelData(0), r = e.outputBuffer.getChannelData(1); l.fill(0); r.fill(0); for (let i = 0; i < l.length; i += 128) p.process([], [[l.subarray(i, i + 128), r.subarray(i, i + 128)]]); };
  return { port: { postMessage: data => p.port.onmessage?.({ data }) }, connect: to => sp.connect(to) }; }
export async function startSound() {
  if (ctx) { ctx.resume(); return; } if (!window.AudioContext) return; state = 'loading'; ctx = new AudioContext(); ctx.resume();
  try { if (ctx.audioWorklet && window.AudioWorkletNode) { await ctx.audioWorklet.addModule(new URL('./sound-worklet.js', import.meta.url)); node = new AudioWorkletNode(ctx, 'flight-sound', { numberOfInputs: 0, outputChannelCount: [2] }); } else node = await onMainThread(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -12; c.ratio.value = 3; c.attack.value = .004; c.release.value = .16; out = ctx.createGain(); out.gain.value = 0; node.connect(c).connect(out).connect(ctx.destination); state = 'on'; } catch (e) { state = 'failed'; console.warn('Sound is off:', e.message); }
}
export const soundState = () => ({ state, ctx: ctx?.state, nodes: { ctx, node, out } });
export function soundEvent(type, g = 1, pan = 0, delay = 0, d, v) { node?.port.postMessage({ ev: { type, g, pan, delay, d, v } }); }
export function hearFrom(u, me, cam) { d.copy(u.ac.pos).sub(me.ac.pos); const r = Math.max(d.length(), 1); d.divideScalar(r); v.set(1, 0, 0).applyQuaternion(cam.quaternion); return { r, pan: clamp(d.dot(v), -1, 1), close: v.copy(u.ac.vel).sub(me.ac.vel).dot(d) }; }
export function updateSound(me, foes, cam, o) {
  if (!node) return; const a = me.ac, e = engineState(a), msg = { P: { rpm: e.rpm, load: e.load, mach: e.mach, tas: a.tas, ias: a.ias, sep: a.sep, g: a.n, roll: a.onGround ? clamp(a.rel / 45, 0, 1) : 0, motor: o.motor, inside: o.inside ? 1 : 0, on: o.on ? 1 : 0, eng: a.spec.power ? 1 : 0, rkt: o.rocket ?? 0 }, /* eng: 0 for an aircraft with no piston engine; rkt: the share of its rocket motors that burn, or how loud a jet is */ engine: e.engine, fire: o.fire };
  const full = a.spec.id + (o.empty ?? ''); if (gunsOf !== full) { gunsOf = full; msg.guns = a.spec.guns.filter((_, i) => !o.empty || o.empty[i] === '1').map(g => ({ rps: g.rps, big: g.dmg >= 5, pan: Math.sign(g.x) })); }
  msg.foes = foes.map(u => { const h = hearFrom(u, me, cam), s = engineState(u.ac); return { rpm: s.rpm * 340 / (340 + clamp(h.close, -230, 300)), load: s.load, mach: s.mach, gain: u.dead || !u.ac.spec.power ? 0 : clamp(38 / (h.r + 12), 0, 1.5) * (h.r > 1600 ? 0 : 1), pan: h.pan, cut: clamp(9000 / (1 + h.r / 180), 500, 9000), engine: s.engine }; });
  node.port.postMessage(msg); out.gain.setTargetAtTime(o.volume * 1.5, ctx.currentTime, .05);
}
