// Everything you hear, sample by sample: cylinders firing one by one, propeller blades passing, wind, guns, thumps.
const TAU = Math.PI * 2, rnd = Math.random, cl = (v, a, b) => v < a ? a : v > b ? b : v;
class BP { // band-pass resonance
  constructor(f, q) { const w = TAU * f / sampleRate, a = Math.sin(w) / (2 * q), n = 1 + a; this.b = a / n; this.a1 = -2 * Math.cos(w) / n; this.a2 = (1 - a) / n; this.x1 = this.x2 = this.y1 = this.y2 = 0; }
  run(x) { const y = this.b * (x - this.x2) - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
const k1 = f => 1 - Math.exp(-TAU * f / sampleRate), dec = t => Math.exp(-1 / (t * sampleRate));
class Engine {
  constructor(o) { this.set(o ?? { cyl: 14, blades: 3, ratio: .67 }); this.c = this.ph = 0; this.k = 0; this.a = this.b = this.lp = this.lp2 = this.hp = this.n = 0; this.r = [new BP(96, 1.1), new BP(235, 1.5), new BP(640, 1.8), new BP(1500, 1.4)]; this.da = dec(.0009); this.db = dec(.0042); }
  set(o) { if (this.id === o.cyl * 100 + o.blades + o.ratio) return; this.id = o.cyl * 100 + o.blades + o.ratio; this.N = o.cyl; this.bl = o.blades; this.ra = o.ratio; this.k = 0; this.c = 0;
    this.amp = Array.from({ length: o.cyl }, () => .72 + .56 * rnd()); this.off = Array.from({ length: o.cyl }, () => .16 * rnd()); this.ba = Array.from({ length: o.blades }, () => .93 + .14 * rnd()); }
  run(rpm, load, mach) { // one sample
    this.c += rpm / 120 / sampleRate; if (this.c >= 1) { this.c -= 1; this.k -= this.N; }
    if (this.c * this.N >= this.k + this.off[(this.k + this.N) % this.N]) { const g = this.amp[(this.k + this.N) % this.N] * (.95 + .10 * rnd()) * (load < .12 && rnd() < .12 ? .3 : 1); this.a += g; this.b += g; this.k++; }
    this.a *= this.da; this.b *= this.db; const w = rnd() * 2 - 1; this.n += (w - this.n) * .35; let x = (this.b - this.a) + this.n * this.b * (.05 + .10 * load);
    const r = this.r; x = .45 * x + 1.5 * r[0].run(x) + 1.25 * r[1].run(x) + .40 * r[2].run(x) + .10 * load * r[3].run(x);
    this.lp += (x - this.lp) * cl(.04 + .11 * load, 0, .6); x = Math.tanh(this.lp * (.8 + .9 * load)) * (.66 + .34 * load);
    this.ph += rpm * this.ra / 60 / sampleRate; if (this.ph >= 1) this.ph -= 1; const b = this.ph * this.bl, s = Math.exp(-(.8 + 5 * cl(mach - .45, 0, .5)) * (1 - Math.cos(TAU * b))) * this.ba[b | 0];
    const p = s * (1 + .12 * this.n) * cl((mach - .12) * 1.5, .08, 1.15); x = x * .62 + p * .85; this.hp += (x - this.hp) * k28; return x - this.hp; }
}
const k28 = k1(28);
class Hit { constructor(g, f0, f1, t, nf, nt, ng, pan) { Object.assign(this, { g, f0, f1, t, ng, pan, ph: 0, s: 0, y: 0, y2: 0, kn: k1(nf), dt: dec(t), dn: dec(nt), e: 1, en: 1 }); }
  run() { this.e *= this.dt; this.en *= this.dn; this.s = Math.min(1, this.s + 1 / (.0006 * sampleRate)); this.ph += (this.f1 + (this.f0 - this.f1) * this.e * this.e) / sampleRate; this.y += (rnd() * 2 - 1 - this.y) * this.kn; this.y2 += (this.y - this.y2) * .02; return this.g * this.s * (Math.sin(TAU * this.ph) * this.e + (this.y - this.y2) * this.ng * this.en); } }
class Whizz { // something fast goes past: the pitch falls as it passes, the closer the shorter and sharper
  constructor(d, v, f0, g, pan) { Object.assign(this, { d, v, f0, g, side: pan, pan: 0, t: -3.2 * d / v, e: 1, en: 0, a: 0, b: 0, c: 0, h: 0, k: 0 }); }
  run() { this.t += 1 / sampleRate; const x = this.v * this.t, r = Math.hypot(this.d, x), u = x / r, f = this.f0 / (1 + .72 * u), w = 2 * Math.sin(Math.PI * Math.min(f, 7000) / sampleRate); if (x > 5 * this.d) this.e = 0; this.pan = cl(this.side + u * .5, -1, 1);
    const n = rnd() * 2 - 1; this.a += w * this.b; this.h = n - this.a - .16 * this.b; this.b += w * this.h; let y = this.b * .55; if (!this.k && this.t >= 0) this.k = 1; if (this.k > .001) { y += (rnd() * 2 - 1) * this.k * 2.2; this.k *= .994; } return y * this.g * Math.pow(this.d / r, 1.4); }
}
class Sim extends AudioWorkletProcessor {
  constructor() { super(); this.T = { rpm: 800, load: 0, mach: .2, tas: 0, sep: 0, g: 1, roll: 0, motor: 0, inside: 0, on: 0, ias: 0, eng: 1, rkt: 0 }; this.P = { ...this.T }; this.me = new Engine(); this.f = [0, 1].map(() => ({ e: new Engine(), T: { rpm: 2300, load: .8, mach: .6, gain: 0, pan: 0, cut: 4000 }, P: { rpm: 2300, load: .8, mach: .6, gain: 0, pan: 0, cut: 4000 }, l: 0 })); this.guns = []; this.fire = false; this.h = []; this.q = [];
    this.rk = this.rk2 = this.wl = this.wl2 = this.wr = this.wr2 = this.bz = this.gu = this.gt = this.rz = this.ol = this.or = this.mp = 0; this.bp = 0; this.dl = new Float32Array(2048); this.di = 0;
    const take = (to, from) => { for (const k in from) { const v = from[k]; if (typeof v !== 'number' || v === v && Math.abs(v) < 1e9) to[k] = v; } }; /* a number that is not one is left out: once it is in the smoothed values it stays, and nothing sounds again */
    this.port.onmessage = ({ data: d }) => { if (d.P) take(this.T, d.P); if (d.engine) this.me.set(d.engine); if (d.foes) d.foes.forEach((x, i) => { if (this.f[i]) { take(this.f[i].T, x); if (x.engine) this.f[i].e.set(x.engine); } }); if (d.guns) this.guns = d.guns.map(g => ({ ...g, t: rnd() * .04 })); if ('fire' in d) this.fire = d.fire; if (d.ev) this.q.push({ ...d.ev, at: currentTime + (d.ev.delay ?? 0) }); }; }
  event({ type, g = 1, pan = 0, d = 10, v = 300 }) { const H = (...a) => { if (this.h.length < 60) this.h.push(new Hit(...a)); }, W = (...a) => { if (this.h.length < 60) this.h.push(new Whizz(...a)); };
    if (type === 'thump') { H(.9 * g, 130, 52, .09, 500, .05, .9, pan); H(.45 * g, 260, 140, .05, 2600, .09, 1.2, pan); } // wheels touch, or gear locks
    if (type === 'chirp') H(.22 * g, 900, 620, .05, 5200, .14, 1.4, pan); if (type === 'hit') H(.40 * g, 520, 240, .035, 4200, .045, 1.8, pan);
    if (type === 'boom') { H(1.0 * g, 95, 30, .45, 700, .8, 3.6, pan); H(.6 * g, 190, 60, .12, 3200, .22, 2.4, pan); }
    if (type === 'flak') { const near = cl(1 - d / 260, 0, 1); H((.30 + .75 * near) * g, 120, 38, .10 + .10 * near, 500 + 700 * near, .16 + .22 * near, 3.2, pan); if (near > .05) { H(.95 * near * g, 420, 150, .02, 7500, .035, 2.8, pan); H(.6 * near * g, 70, 28, .22, 420, .5, 3.4, pan); } } // near: a crack, far: a dull thud
    if (type === 'whizz') W(Math.max(d, 1.5), v, 1500 + 900 * rnd(), g, pan);
    if (type === 'ping') { H(.75 * g, 230, 90, .04, 3000, .03, 2.2, pan); H(.30 * g, 1900 + 900 * rnd(), 1700, .07, 9000, .02, 1, pan); H(.22 * g, 3100 + 700 * rnd(), 3000, .05, 9000, .01, 1, -pan); } // struck
    if (type === 'rattle') for (let i = 0; i < 7; i++) this.q.push({ type: 'tick', g: g * (.4 + rnd()), pan: rnd() * 2 - 1, at: currentTime + rnd() * .16 });
    if (type === 'tick') H(.20 * g, 2600 + 2200 * rnd(), 2300, .018, 9000, .012, 2, pan);
    if (type === 'gun5') H(.55 * g, 150, 48, .10, 900, .16, 3, pan); if (type === 'guns') H(.30 * g, 260, 130, .025, 1800, .04, 2.4, pan); // ship guns, heavy and light
    if (type === 'splash') { H(.25 * g, 80, 50, .1, 2400, .55, 3, pan); } }
  shot(g) { const v = .85 + .3 * rnd(), p = g.pan * .45; this.duck = 1; g.big ? this.h.push(new Hit(.55 * v, 210, 75, .055, 1500, .075, 3.4, p), new Hit(.50 * v, 640, 300, .012, 7000, .022, 3.4, p)) : this.h.push(new Hit(.32 * v, 380, 170, .020, 2400, .034, 3.4, p), new Hit(.42 * v, 1150, 700, .007, 9500, .013, 3.2, p)); }
  process(_, [out]) {
    const L = out[0], R = out[1] ?? out[0], n = L.length, P = this.P, T = this.T, s = 1 - Math.exp(-n / (.07 * sampleRate)), sf = 1 - Math.exp(-n / (.045 * sampleRate)); for (const k in T) P[k] += (T[k] - P[k]) * (k === 'on' ? sf : s);
    for (const f of this.f) for (const k in f.P) f.P[k] += (f.T[k] - f.P[k]) * sf; for (let i = this.q.length; i--;) if (currentTime >= this.q[i].at) this.event(this.q.splice(i, 1)[0]);
    if (this.fire && P.on > .1) for (const g of this.guns) { g.t -= n / sampleRate; if (g.t <= 0) { g.t += (.97 + .06 * rnd()) / g.rps; if (this.h.length < 52) this.shot(g); } } else for (const g of this.guns) g.t = Math.max(g.t, rnd() * .02);
    this.duck = (this.duck ?? 0) * .985; const wv = cl((P.ias - 18) / 120, 0, 1.35), wg = Math.pow(wv, 1.5) * .85, wf = k1(500 + P.ias * 15), wf2 = k1(130 + P.ias * 2), ins = P.inside, cut = k1(14000 - 11800 * ins), kb = k1(120), gb = cl(Math.abs(P.g - 1) / 6, 0, 1);
    for (let i = 0; i < n; i++) {
      const e = this.me.run(P.rpm, cl(P.load, 0, 1.1), P.mach) * P.eng, a = rnd() * 2 - 1, b = rnd() * 2 - 1; this.dl[this.di] = e; const e2 = this.dl[(this.di - 170) & 2047]; this.di = (this.di + 1) & 2047;
      this.gu += (rnd() * 2 - 1 - this.gu) * .00025; const gust = 1 + 14 * this.gu; this.wl += (a - this.wl) * wf; this.wl2 += (this.wl - this.wl2) * wf2; this.wr += (b - this.wr) * wf; this.wr2 += (this.wr - this.wr2) * wf2;
      this.bp += (15 + 5 * this.gu * 20) / sampleRate; this.bz += (a - this.bz) * kb; const buf = this.bz * P.sep * 5.5 * (.45 + .55 * Math.sin(TAU * this.bp)); this.rz += (b - this.rz) * k90; const roll = this.rz * P.roll * 5;
      this.mp += (310 + 40 * P.motor) / sampleRate; const mot = P.motor * (.035 * Math.sin(TAU * this.mp) + .02 * Math.sin(TAU * this.mp * 2.98) + .03 * this.wl), w = wg * gust * (1 + .5 * gb);
      this.rk += (a + b - this.rk) * kr; this.rk2 += (this.rk - this.rk2) * kr2; const roar = (this.rk * .5 + this.rk2 * 2.6) * P.rkt; /* a powder rocket: a roar with a heavy rumble under it */
      const dk = 1 - .30 * this.duck; let l = (e * .30 + e2 * .08) * dk + (this.wl - this.wl2) * w * 1.5 + roar, r = (e * .30 - e2 * .06) * dk + (this.wr - this.wr2) * w * 1.5 + roar;
      for (const f of this.f) if (f.P.gain > .002) { const x = f.e.run(f.P.rpm, f.P.load, f.P.mach); f.l += (x - f.l) * cl(TAU * f.P.cut / sampleRate, 0, .9); l += f.l * f.P.gain * (1 - .75 * Math.max(0, f.P.pan)); r += f.l * f.P.gain * (1 + .75 * Math.min(0, f.P.pan)); }
      this.ol += (l - this.ol) * cut; this.or += (r - this.or) * cut; l = this.ol * (1 - .12 * ins) + buf + roll + mot; r = this.or * (1 - .12 * ins) + buf + roll + mot;
      for (const h of this.h) { const y = h.run(); l += y * (1 - .7 * Math.max(0, h.pan)); r += y * (1 + .7 * Math.min(0, h.pan)); }
      L[i] = Math.tanh(l * .85) * P.on; R[i] = Math.tanh(r * .85) * P.on;
    }
    this.h = this.h.filter(h => h.e > .003 || h.en > .003); return true;
  }
}
const k90 = k1(90), kr = k1(1400), kr2 = k1(140);
registerProcessor('flight-sound', Sim);
