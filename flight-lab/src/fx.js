// Fire, smoke, sparks and spray. Each particle is written once when it is born; the vertex shader moves it from there,
// so thousands of them cost the processor nothing. Positions are world coordinates.
import * as THREE from 'three';
import { uni } from './world.js';
import { VDEPTH, VDEPTH_PARS } from './ocean.js';
const N = 12000, HALF = N / 2, // two rings: short-lived sparks and trails must never push out the smoke that lasts
  data = new Float32Array(N * 16), buf = new THREE.InstancedInterleavedBuffer(data, 16, 1); buf.setUsage(THREE.DynamicDrawUsage);
export const SMOKE = 0, SPARK = 1, SPRAY = 2, FLASH = 3, RING = 4, TRACER = 5; // tracer: shade 0 red (American), 1 pale yellow (Japanese); drag is the round's own, and it falls as a round does
let quick = 0, slow = HALF, lo = N, hi = 0, light = null, lit = 0, mesh = null; const U = { ...uni, wind: { value: new THREE.Vector3(1.5, 0, 1) } };
// p, v: Vector3; life s; s0, s1: size in m; heat 0..1.6 (how long it glows); drag 1/s; rise m/s; shade 0 black .. 1 white
export function emit(kind, p, v, life, s0, s1, heat, drag, rise, shade, delay = 0) { const at = life < 4 ? quick : slow, o = at * 16; data[o] = p.x; data[o + 1] = p.y; data[o + 2] = p.z; data[o + 3] = uni.time.value + delay; data[o + 4] = v.x; data[o + 5] = v.y; data[o + 6] = v.z; data[o + 7] = life; data[o + 8] = s0; data[o + 9] = s1; data[o + 10] = heat; data[o + 11] = Math.random(); data[o + 12] = drag; data[o + 13] = rise; data[o + 14] = shade; data[o + 15] = kind; lo = Math.min(lo, at); hi = Math.max(hi, at + 1); life < 4 ? quick = (quick + 1) % HALF : slow = HALF + (slow + 1 - HALF) % HALF; return at; }
// a particle can be put out before its time: a tracer whose round has hit something. emit() says which one it is, born() when it began; if another has taken its place since, nothing happens
export const born = at => data[at * 16 + 3];
export function quench(at, t0) { const o = at * 16; if (data[o + 3] !== t0) return; data[o + 7] = Math.max(uni.time.value - t0, 1e-3); lo = Math.min(lo, at); hi = Math.max(hi, at + 1); }
export function buildFx(scene) {
  const quad = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); for (let i = 0; i < N; i++) data[i * 16 + 3] = -1e6; ['a0', 'a1', 'a2', 'a3'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = N;
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `#include <common>\n${VDEPTH_PARS}\nattribute vec4 a0,a1,a2,a3; uniform float time; uniform vec3 wind,sunDir; varying vec2 u; varying vec4 k; varying vec3 L; varying float D,kind,seed;
      void main(){ float t=time-a0.w, q=t/a1.w; kind=a3.w; seed=a2.w; u=position.xy; if(t<0.||q>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float d=max(a3.x,.01), e=(1.-exp(-d*t))/d; vec3 vel=a1.xyz*exp(-d*t), p=a0.xyz+a1.xyz*e+(vec3(0.,a3.y,0.)+wind*step(kind,.5))*(t-e); if(kind==5.){ p.y-=9.81*(t-e)/d; vel.y-=9.81*(1.-exp(-d*t))/d; } else if(kind==1.||kind==2.){ p.y-=4.9*t*t; vel.y-=9.8*t; }
        float s=mix(a2.x,a2.y,1.-exp(-3.2*q)); k=vec4(q,a2.z,a3.z,t); vec4 mv; vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),Z=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); L=vec3(dot(sunDir,X),dot(sunDir,Y),dot(sunDir,Z));
        if(kind==4.) mv=viewMatrix*vec4(p+vec3(position.x,0.,position.y)*s,1.);
        else { mv=viewMatrix*vec4(p,1.); if(kind==1.||kind==5.){ vec3 w=(viewMatrix*vec4(vel,0.)).xyz; vec2 a=length(w.xy)>.01?normalize(w.xy):vec2(1.,0.); float wide=kind==5.?.003:.0011, thick=max(s,-mv.z*wide); mv.xy+=a*position.x*max(s+length(w.xy)*(kind==5.?.009:.022),kind==5.?thick:0.)+vec2(-a.y,a.x)*position.y*thick; /* a tracer coming straight at the eye, or going straight away, is still a point of light */ } else { float r=(seed-.5)*(1.+t*.25)*3.; mat2 m=mat2(cos(r),sin(r),-sin(r),cos(r)); mv.xy+=position.xy*s; u=position.xy; k.w=r; } }
        D=length(mv.xyz); gl_Position=projectionMatrix*mv; ${VDEPTH} }`, /* depth from the corners: smoke and fire cover each other many times over, and a pixel behind a wing is now never worked out */
    fragmentShader: `#include <common>\nvarying vec2 u; varying vec4 k; varying vec3 L; varying float D,kind,seed; uniform float time,fogD; uniform vec3 hor,zen,sunC,sunDir;
      float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float q=k.x, r=length(u), a; vec3 c;
        if(kind==3.){ a=pow(max(1.-r,0.),2.)*(1.-q)*(1.-q); c=mix(vec3(3.,1.3,.4),vec3(9.,7.5,5.5),a); }
        else if(kind==4.){ a=smoothstep(.62,.95,r)*(1.-smoothstep(.95,1.,r))*(1.-q)*.75; c=vec3(.95,.97,1.)*hor*1.3; }
        else if(kind==5.){ /* a tracer: a white-hot thread in a glow of its own colour, brightest at the head. It lights about 80 m from the gun, flickers, and dies as the compound burns out */ float y=abs(u.y), x=u.x*.5+.5, tip=1.-smoothstep(.8,1.,x), on=smoothstep(.03,.1,k.w)*(1.-smoothstep(.88,1.,q))*(.8+.2*sin(k.w*97.+seed*50.))*mix(1.,.6,smoothstep(300.,2500.,D));
          float core=exp(-y*y*55.)*pow(x,1.4)*tip, halo=exp(-y*y*3.6)*pow(x,.6)*tip; a=clamp(max(halo,core),0.,1.)*on; c=mix(vec3(1.25,.06,.025),vec3(1.3,.85,.2),k.z)*(1.+.8*core)+vec3(1.3,1.,.6)*core*core; } /* kept low enough that the film curve leaves the colour in: brighter, and red turns cream */
        else if(kind==1.){ a=(1.-smoothstep(.2,1.,abs(u.y)))*smoothstep(-1.,.6,u.x)*(1.-q*q); c=mix(vec3(5.,2.6,.9),vec3(2.2,.45,.06),q); }
        else { if(r>1.) discard; vec2 p=mat2(cos(k.w),sin(k.w),-sin(k.w),cos(k.w))*u; float o=seed*61., f=n(p*1.7+o)*.5+n(p*3.6+o+q*1.6)*.3+n(p*7.8+o*2.-q*2.2)*.2, e=r+(f-.5)*.95; a=smoothstep(1.,.35,e)*(1.-smoothstep(.70,1.,r));
          vec3 N=normalize(vec3(u+(f-.5)*.9,sqrt(max(1.-r*r,.02)))); float day=clamp(dot(hor,vec3(.4)),.15,1.), wrap=clamp(dot(N,L)*.55+.45,0.,1.); vec3 amb=mix(zen,hor,.55+.45*u.y)*.62; c=(amb+sunC*1.05*wrap*(.45+.55*day))*k.z*(.62+.75*f);
          if(kind==2.){ a*=(1.-q)*.85; }
          else { float T=k.y*exp(-q*7.)*(1.30-e)*(.12+2.5*f*f); c=mix(c,mix(vec3(.85,.10,.01),mix(vec3(2.9,.95,.13),vec3(6.5,4.4,2.0),smoothstep(.80,1.35,T)),smoothstep(.22,.80,T)),smoothstep(.09,.36,T)); a*=smoothstep(0.,.03,q)*pow(1.-q,1.25)*.93; } }
        if(a<.006) discard; vec3 V=hor; c=mix(c,V,kind==3.||kind==5.?0.:1.-exp(-pow(D/fogD,1.7))); gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` })); mesh.frustumCulled = false; mesh.renderOrder = 6; scene.add(mesh);
  light = new THREE.PointLight(0xffa860, 0, 700, 2); scene.add(light);
}
export function flash(p, power) { light.position.copy(p); lit = Math.max(lit, power); }
export function updateFx(dt) { lit *= Math.exp(-dt * 5.5); if (light) light.intensity = lit < 40 ? 0 : lit; if (hi > lo) { if (buf.updateRanges.length > 24) { buf.clearUpdateRanges(); lo = 0; hi = N; } buf.addUpdateRange(lo * 16, (hi - lo) * 16); /* the renderer clears the list once it has sent them */ buf.needsUpdate = true; lo = N; hi = 0; } }

// ---------- ready-made effects. e: equivalent explosive in kg, up: main direction, base: velocity of the ship underneath
const R = Math.random, d = new THREE.Vector3(), o = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const cone = (up, open) => { do d.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); while (d.lengthSq() > 1 || d.lengthSq() < .01); return d.normalize().lerp(up, 1 - open).normalize(); };
export function fireball(p, e, base, up = UP, dirt = .12) {
  const s = Math.cbrt(e), k = s / 6.2; emit(FLASH, p, base, .16, s * 2.2, s * 5.5, 1, 0, 0, 1); emit(RING, o.copy(p).addScaledVector(UP, .6), base, .32, s * .6, s * 9, 0, 0, 0, 1); flash(o.copy(p).addScaledVector(up, 4 + s), 26000 * k * k);
  for (let i = 0; i < 26; i++) { cone(up, .72); const v = (18 + 34 * R()) * Math.sqrt(k) * 1.3; emit(SMOKE, o.copy(p).addScaledVector(d, s * .25 * R()), d.multiplyScalar(v).add(base), 1.6 + 2.4 * R(), s * .30, s * (1.0 + .8 * R()), 1.5, 3.4, 5 + 5 * R(), .10 + dirt * R()); } // the ball itself
  for (let i = 0; i < 22; i++) { cone(up, .45); const v = (10 + 46 * R()) * Math.sqrt(k); emit(SMOKE, p, d.multiplyScalar(v).add(base), 7 + 9 * R(), s * .35, s * (1.8 + 1.9 * R()), .8, 1.7, 3.5 + 5 * R(), .05 + dirt * R(), .05 * R()); } // the column it leaves
  for (let i = 0; i < 10; i++) { cone(UP, 1); d.y = Math.abs(d.y) * .12; emit(SMOKE, p, d.normalize().multiplyScalar((22 + 26 * R()) * Math.sqrt(k)).add(base), 2.6 + 2 * R(), s * .22, s * 1.25, .25, 2.4, .8, .30 + .2 * R()); } // skirt of dust along the deck
  const m = Math.round(70 * Math.min(k, 2.2)); for (let i = 0; i < m; i++) { cone(up, .8); emit(SPARK, p, d.multiplyScalar((25 + 75 * R() * R()) * Math.sqrt(k)).add(base), .7 + 2.1 * R() * R(), .05 + .06 * R(), .03, 1, .35, 0, 1); }
}
export function mushroom(p, s, base) { // a magazine going up: a pillar of fire that rolls into a cloud hundreds of metres high
  for (let i = 0; i < 90; i++) { const q = R(), an = R() * 6.283, w = s * (.10 + .55 * q * q); d.set(Math.cos(an) * w * (.5 + R()), s * (1.0 + 3.6 * q), Math.sin(an) * w * (.5 + R())).add(base); emit(SMOKE, p, d, 16 + 16 * R(), s * .28, s * (1.0 + 1.1 * q), 1.9 - .8 * q, .95, 5 + 7 * q, .04 + .06 * R(), R() * .7); }
  for (let i = 0; i < 40; i++) { const an = R() * 6.283; d.set(Math.cos(an), .10 * R(), Math.sin(an)).multiplyScalar(s * (2.2 + 1.8 * R())).add(base); emit(SMOKE, p, d, 5 + 4 * R(), s * .3, s * 1.2, .35, 1.7, 1, .4 + .3 * R()); } for (let i = 0; i < 160; i++) { cone(UP, .7); emit(SPARK, p, d.multiplyScalar(s * (2 + 5 * R())).add(base), 1.5 + 3.5 * R(), .10, .05, 1, .22, 0, 1); } flash(o.copy(p).setY(p.y + s), 5e5); }
export function column(p, e, base) { // a burst in the water next to the hull
  const s = Math.cbrt(e); emit(RING, o.copy(p).setY(.8), base, .5, s, s * 7, 0, 0, 0, 1); for (let i = 0; i < 44; i++) { cone(UP, .16 + .22 * R()); emit(SPRAY, o.copy(p).add({ x: (R() - .5) * s, y: 0, z: (R() - .5) * s }), d.multiplyScalar((12 + 30 * R()) * Math.sqrt(s / 6.2)), 2.6 + 2.8 * R(), s * .28, s * (1 + .9 * R()), 0, .32, 0, .85 + .2 * R()); }
  for (let i = 0; i < 14; i++) { cone(UP, 1); d.y = .15; emit(SMOKE, p, d.multiplyScalar(14 + 10 * R()), 3 + 2 * R(), s * .4, s * 1.7, 0, 1.6, 1, 1); } }
export function trail(from, p, v, size, hot, dt) { // a ribbon of smoke behind something that flies: evenly spaced, however fast it goes
  const n = Math.min(4, Math.floor(from.distanceTo(p) / (size * .6) + R())); for (let i = 0; i < n; i++) { const k = (i + R()) / n; emit(SMOKE, o.copy(from).lerp(p, k), d.copy(v).multiplyScalar(.10), 1.8 + 2.6 * R(), size * (.42 + .25 * R()), size * (1.3 + .7 * R()), hot * (.6 + .6 * R()), 1.5, 1.4, .06 + .08 * R(), -dt * (1 - k)); } }
export function burn(p, v, size, dt, bank) { // a standing fire: call every frame, bank collects the fraction of a particle left over
  bank.n += dt * (10 + size * 1.6); while (bank.n > 1) { bank.n--; o.set(p.x + (R() - .5) * size * .9, p.y + R() * size * .15, p.z + (R() - .5) * size * .9); d.copy(v).multiplyScalar(.75); d.y += 3 + 4 * R(); const f = R() < .55; f ? emit(SMOKE, o, d, .9 + .8 * R(), size * .24, size * .55, 1.7, 1, 3 + 3 * R(), .05) : emit(SMOKE, o, d, 11 + 11 * R(), size * .36, size * (2.6 + 2.2 * R()), .32, .45, 4.5 + 3 * R(), .03 + .05 * R()); if (R() < .10) emit(SPARK, o, d.set((R() - .5) * 6, 6 + 9 * R(), (R() - .5) * 6).add(v), 1.2 + R(), .05, .03, 1, .8, 5, 1); } }
