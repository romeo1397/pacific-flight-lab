// Sea, sky, clouds and an atoll airfield. Everything is generated in code.
import * as THREE from 'three';
import { smooth, clamp } from './fm.js';
import { Ocean, SEA, WATER, NOISE, waves, VDEPTH, VDEPTH_PARS } from './ocean.js';
import { islandAt, landMaterial, plantPalms, showIslands, shoal, DEPTH, field, skin, sheetAt } from './islands.js';
export const SUN = new THREE.Vector3();
const col = (r, g, b) => ({ value: new THREE.Vector3(r, g, b) });
export const uni = { sunDir: { value: SUN }, time: { value: 0 }, zen: col(0, 0, 0), hor: col(0, 0, 0), sunC: col(1, 1, 1), foamC: col(1, 1, 1), cLit: col(1, 1, 1), cDark: col(1, 1, 1), over: { value: 0 }, cover: { value: 0 }, seaH: { value: 1 }, fogD: { value: 21000 }, ...waves, ...shoal };
// zen/hor: sky overhead and at the horizon; over: closed cloud layer; cover: share of the cumulus drawn; sea: wave height in m; fog: visibility in m
// ENV: how strongly things reflect the sky. HEMI: what is left of the flat sky lamp now that the reflected sky lights them too. Together about as bright as before.
export const ENV = 1, HEMI = .55;
export const WEATHER = {
  clear: { name: 'Clear', sun: [-.45, .62, -.64], zen: [.095, .27, .56], hor: [.66, .77, .85], sunC: [1, .86, .62], light: 0xfff0d8, power: 3.1, sky: 1.5, fog: 21000, haze: 0xa9c1d2, over: 0, cover: .45, sea: .8, lit: [1.02, 1, .96], dark: [.50, .58, .66], foam: [.80, .87, .90], rain: 0 },
  cloudy: { name: 'Broken cloud', sun: [-.50, .55, -.60], zen: [.13, .28, .50], hor: [.68, .75, .80], sunC: [.9, .82, .66], light: 0xfff0dc, power: 2.5, sky: 1.55, fog: 17000, haze: 0xadbdc8, over: .25, cover: 1, sea: 1.3, lit: [.96, .96, .95], dark: [.40, .47, .55], foam: [.76, .82, .85], rain: 0 },
  storm: { name: 'Squall', sun: [-.30, .75, -.50], zen: [.15, .185, .22], hor: [.36, .41, .44], sunC: [.10, .10, .10], light: 0xd5dfe6, power: .75, sky: 1.25, fog: 6000, haze: 0x5f6c74, over: 1, cover: 1, sea: 2.6, lit: [.40, .44, .47], dark: [.17, .20, .23], foam: [.52, .57, .60], rain: 1 },
  dusk: { name: 'Sunset', sun: [-.55, .13, -.82], zen: [.09, .15, .34], hor: [.86, .50, .30], sunC: [1.3, .62, .26], light: 0xffb47a, power: 2.6, sky: .85, fog: 19000, haze: 0xb98a72, over: .1, cover: .7, sea: .7, lit: [1.05, .66, .44], dark: [.27, .25, .34], foam: [.72, .58, .52], rain: 0 },
};
const SKY = /* glsl */`
  uniform vec3 sunDir,zen,hor,sunC; uniform float over;
  vec3 skyColor(vec3 d){ float y=max(d.y,0.); vec3 c=mix(hor,zen,pow(y,.42)); float s=max(dot(d,sunDir),0.); c+=sunC*(pow(s,6.)*.10+pow(s,60.)*.22)*(1.-.8*over); return c; }`;
export { SEA };
let ocean = null; export const waveAt = (x, z) => ocean ? ocean.height(x, z, uni.time.value) : 0; // height of the long waves, for things that float
const LOGV = '#include <common>\n#include <logdepthbuf_pars_vertex>', LOGF = '#include <common>\n#include <logdepthbuf_pars_fragment>';
const FOG = 'uniform float fogD; float fogOf(float d){ return 1.-exp(-pow(d/fogD,1.7)); }';

export function runwayAt(x, z) { return Math.abs(x) < 24 && Math.abs(z) < 760; }
const edge = (x, z) => { const a = Math.atan2(z / 1.25, x), r = Math.hypot(x, z / 1.25); return r / (760 + 70 * Math.sin(3 * a + 1) + 40 * Math.sin(7 * a)); };
export function ground(x, z) { // height of the surface; 0 = sea
  if (x < -1300 || z < -1300 || z > 1300 || x > 1300) return islandAt(x, z); const F = field.t; if (F?.dug) { const u = (x - F.x0) * F.k, v = (z - F.z0) * F.k; if (u >= 0 && v >= 0 && u < F.n - 1 && v < F.n - 1 && F.dug[(v | 0) * F.n + (u | 0)]) return Math.max(0, sheetAt(F, u, v)); } /* where a bomb has dug (terra.js) */ const e = edge(x, z); if (e > 1.02) return 0;
  return Math.max(0, 4 * smooth(1.02, 0.93, e));
}
// where bushes and palms stand on the atoll: soft patches, 0..1
const h2 = (i, j) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; t = Math.imul(t ^ t >>> 13, 1274126177); return ((t ^ t >>> 16) >>> 0) / 4294967296; }, vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const thicket = (x, z) => clamp(.5 + 1.5 * (.55 * vn(x / 140, z / 140) + .3 * vn(x / 52 + 9, z / 52) + .15 * vn(x / 21, z / 21 + 5) - .5), 0, 1);
// the airfield's island as a sheet of heights, 12 m a cell: the same kind as the islands, so that bombs dig into it in the same way
export function airfield(scene, mat) { const n = 191, ext = 1150, size = ext * 2, H = new Int16Array(n * n), ao = new Uint8Array(n * n).fill(255), veg = new Uint8Array(n * n), hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
  for (let j = 0, p = 0; j < n; j++) for (let i = 0; i < n; i++, p++) { const x = (i / (n - 1) * 2 - 1) * ext, z = (j / (n - 1) * 2 - 1) * ext, e = edge(x, z); H[p] = Math.round((e > 1.02 ? -3 * smooth(1.02, 1.15, e) : ground(x, z)) / .025); const f = thicket(x, z), s = smooth(.96, .82, e) * smooth(34, 75, Math.abs(x)); veg[p] = 255 * clamp(s * (.18 + .62 * smooth(.35, .7, f) + .12 * hash(i, j)), 0, 1); }
  const t = field.t = skin({ x0: -ext, z0: -ext, size, n, k: (n - 1) / size, H, mat }, ao, veg), I = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const p = j * n + i; I.push(p, p + n, p + n + 1, p, p + n + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', t.P); g.setAttribute('normal', t.Nn); g.setAttribute('bake', t.B); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.position.set(t.x0, 0, t.z0); m.userData.box = [0, n - 1, 0, n - 1]; scene.add(m); t.root = m; t.near = [m]; t.lod = [m]; return t; }
export const props = [], strip = { mesh: null }; // what stands on the airfield, and its runway
export function buildWorld(scene, low = false) { // low: the cheaper picture (main.js, gfx)
  scene.fog = new THREE.FogExp2(0xa9c1d2, 0.000042);
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.1); sun.castShadow = !low; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 120 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xbfd8ee, 0x6b8b93, 1.5); scene.add(hemi);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(50000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: uni,
    vertexShader: `#include <common>\nvarying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w; }`, /* as far away as anything can be, and drawn after the sea and the land: only the sky that shows is worked out */
    fragmentShader: `#include <common>\nvarying vec3 d; uniform float time; ${SKY}
      ${NOISE}
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); vec3 c=skyColor(v); float s=dot(v,sunDir), s0=max(s,0.); c+=sunC*(smoothstep(.99985,.99993,s)*6.+pow(s0,2600.)*3.2+pow(s0,420.)*.9+pow(s0,48.)*.16)*(1.-over); /* the sun's disc, and the glare the eye and a lens put around it: a hard core a degree across, a bright ring of three, a veil of ten. Done here it costs no second pass over the picture, and a wing in front of the sun hides it as it should */
        if(v.y>.02){ vec2 p=v.xz/(v.y+.12)*1.5; float k=smoothstep(.52,.85,fbm(p*vec2(1.,2.2)+3.))*.42*smoothstep(.02,.25,v.y); c=mix(c,hor*1.15+.12*sunC,k*(1.-over)); if(over>.001){ float o=fbm(p*1.3+time*.004); c=mix(c,mix(hor*.62,hor*1.12,smoothstep(.25,.75,o)),over*smoothstep(.0,.22,v.y)*smoothstep(.95-over*.95,1.05-over*.6,o+.25)); } }
        gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  sky.frustumCulled = false; sky.renderOrder = 2; scene.add(sky);

  // sea: rings around the camera, fine close by and coarse far away, moved by the wave textures from ocean.js
  ocean = new Ocean(low); const seaG = new THREE.BufferGeometry(); { const RN = 250, SN = 220, P = [0, 0, 0], I = []; for (let i = 0; i < RN; i++) { const q = .8 * Math.pow(48000 / .8, i / (RN - 1)); for (let j = 0; j < SN; j++) { const a = (j + (i % 2) / 2) / SN * 2 * Math.PI; P.push(Math.cos(a) * q, 0, Math.sin(a) * q); } }
    for (let j = 0; j < SN; j++) I.push(0, 1 + (j + 1) % SN, 1 + j); for (let i = 0; i < RN - 1; i++) for (let j = 0; j < SN; j++) { const k = (j + 1) % SN, a = 1 + i * SN + j, b = 1 + i * SN + k, c = a + SN, d = b + SN; if (i % 2) I.push(a, b, d, a, d, c); else I.push(a, b, c, b, d, c); } seaG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); seaG.setIndex(I); }
  const sea = new THREE.Mesh(seaG, new THREE.ShaderMaterial({ uniforms: uni,
    vertexShader: `#include <common>\n${VDEPTH_PARS}\n${SEA} ${DEPTH}\nvarying vec3 w; varying vec2 q; void main(){ vec4 p=modelMatrix*vec4(position,1.); q=p.xz; p.xyz+=seaD(q,length(position.xz))*smoothstep(-1.,10.,depthAt(q)); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; ${VDEPTH} }`,
    fragmentShader: WATER('#include <common>', SKY, FOG + DEPTH).replace('#include <logdepthbuf_fragment>', '') }));
  sea.frustumCulled = false; sea.renderOrder = 1; /* after the land, the ships and the aircraft: the water under them is not worked out */ scene.add(sea);

  // atoll
  const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
  airfield(scene, landMaterial());
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 2048; const g = cv.getContext('2d'); g.fillStyle = '#8b8778'; g.fillRect(0, 0, 128, 2048);
  for (let i = 0; i < 5200; i++) { const v = 105 + Math.random() * 55 | 0; g.fillStyle = `rgba(${v},${v - 5},${v - 20},.33)`; g.fillRect(Math.random() * 128, Math.random() * 2048, 1 + Math.random() * 5, 2 + Math.random() * 24); }
  g.fillStyle = 'rgba(30,28,25,.28)'; g.fillRect(44, 60, 9, 1928); g.fillRect(75, 60, 9, 1928); g.fillStyle = 'rgba(238,236,226,.85)'; for (let y = 90; y < 1980; y += 72) g.fillRect(62, y, 4, 38); for (const y of [16, 2010]) for (let x = 14; x < 112; x += 14) g.fillRect(x, y, 7, 24);
  const rt = new THREE.CanvasTexture(cv); rt.colorSpace = THREE.SRGBColorSpace; rt.anisotropy = 16; const rw = new THREE.Mesh(new THREE.PlaneGeometry(48, 1520, 16, 506).rotateX(-Math.PI / 2) /* squares of 3 m: a crater takes some of them away */, new THREE.MeshStandardMaterial({ map: rt, roughness: .95 })); rw.position.y = 4.04; rw.receiveShadow = true; scene.add(rw); strip.mesh = rw;
  const box = (x, z, w, h, d, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: k, roughness: .9 })); m.position.set(x, 4 + h / 2, z); scene.add(m); props.push(m); };
  for (let i = 0; i < 4; i++) { const z = -190 + i * 95, r = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 42, 24, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x6d7361, roughness: .8 })); r.rotation.set(0, 0, Math.PI / 2); r.scale.x = .62; r.position.set(105, 4, z); scene.add(r); props.push(r); }
  box(80, 270, 9, 15, 9, 0x8d8a78); box(80, 270, 12, 4, 12, 0x4c5a55); box(-150, 90, 40, 5, 14, 0x857f69); box(-150, 125, 40, 5, 14, 0x857f69); for (const z of [-60, -30, 0]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 8, 28), new THREE.MeshStandardMaterial({ color: 0xa3a698, roughness: .7 })); t.position.set(-170, 8, z); scene.add(t); props.push(t); }
  const palms = []; for (let i = 0; i < 9000 && palms.length < 620; i++) { const x = (hash(i, 1) * 2 - 1) * 800, z = (hash(i, 2) * 2 - 1) * 1000; if (edge(x, z) > .92 || Math.abs(x) < 85 || thicket(x, z) < .5 || (Math.abs(x) < 190 && Math.abs(z) < 320)) continue; palms.push([x, ground(x, z), z]); }
  plantPalms(scene, palms);

  // clouds: soft puffs that always face the camera
  const CL = 110, PF = 16, N = CL * PF, cp = new Float32Array(N * 4), sh = new Float32Array(N); let k = 0; const R = Math.random;
  for (let i = 0; i < CL; i++) { const a = R() * 6.283, d = 1400 + 17000 * Math.sqrt(R()), cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = 1150 + R() * 900, s = 170 + R() * 330; for (let j = 0; j < PF; j++) { const u = R() * 2 - 1, v = R() * 2 - 1, y = Math.pow(R(), 1.6) * (1 - .6 * u * u); cp.set([cx + u * s * 1.7, cy + y * s * .95, cz + v * s * 1.1, s * (.5 + R() * .45) * (1 - .35 * y)], k * 4); sh[k++] = y; } }
  const cg = new THREE.InstancedBufferGeometry(); cg.index = new THREE.PlaneGeometry(2, 2).index; cg.setAttribute('position', new THREE.PlaneGeometry(2, 2).attributes.position); cg.setAttribute('puff', new THREE.InstancedBufferAttribute(cp, 4)); cg.setAttribute('lit', new THREE.InstancedBufferAttribute(sh, 1)); cg.instanceCount = N;
  const cloud = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: uni,
    vertexShader: `#include <common>\n${VDEPTH_PARS}\nattribute vec4 puff; attribute float lit; varying vec2 u; varying float l,D,s; void main(){ vec4 p=viewMatrix*vec4(puff.xyz,1.); D=length(p.xyz); p.xy+=position.xy*puff.w; u=position.xy; l=lit; s=fract(puff.x*.013+puff.z*.017); gl_Position=projectionMatrix*p; ${VDEPTH} }`, /* a puff faces the camera, so its four corners are equally far: the depth from the corners is exact */
    fragmentShader: `#include <common>\nvarying vec2 u; varying float l,D,s; uniform vec3 cLit,cDark; ${SKY} ${FOG} ${NOISE}
      void main(){ float r=length(u); if(r>1.) discard; vec2 p=u*2.1+s*40.; float t=n(p)*.55+n(p*2.3)*.3+n(p*5.1)*.15; float a=smoothstep(1.,.15,r+.62*(t-.35)); a*=a*.62; a*=smoothstep(20.,260.,D); vec3 c=mix(cDark,cLit,clamp(.28+.62*l+.33*u.y+.25*(t-.5),0.,1.)); c=mix(c,skyColor(vec3(0.,.03,1.)),fogOf(D)); if(a<.004) discard; gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  cloud.frustumCulled = false; cloud.renderOrder = 5; scene.add(cloud);
  // rain: short streaks in a box around the camera, drawn along their motion relative to it
  const RN = 2600, rp = new Float32Array(RN * 6), re = new Float32Array(RN * 2); for (let i = 0; i < RN; i++) { const a = [R(), R(), R()]; rp.set(a, i * 6); rp.set(a, i * 6 + 3); re[i * 2 + 1] = 1; } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('end', new THREE.BufferAttribute(re, 1));
  const ru = { off: { value: new THREE.Vector3() }, rel: { value: new THREE.Vector3() } }, rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: ru, vertexShader: `${LOGV}\nuniform vec3 off,rel; attribute float end; varying float a; void main(){ vec3 b=vec3(40.,30.,40.); vec3 p=(fract(position+off)-.5)*b; a=(1.-end)*(1.-smoothstep(9.,20.,length(p))); vec4 q=viewMatrix*vec4(cameraPosition+p+rel*end,1.); gl_Position=projectionMatrix*q;\n#include <logdepthbuf_vertex>\n}`, fragmentShader: `${LOGF}\nvarying float a; void main(){\n#include <logdepthbuf_fragment>\n gl_FragColor=vec4(.86,.91,.95,a*.62); }` })); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 7; scene.add(rain);
  const fall = new THREE.Vector3(3, -11, 2), was = new THREE.Vector3(), mv = new THREE.Vector3(); let power = 3;
  // What shiny things see around them: the sky of the dome above and the sea below, so that aircraft and ships reflect the same world the water does.
  // Drawn into a small cube map whenever the weather changes. The sun's disc is left out: the sun lamp makes that highlight.
  const envScene = new THREE.Scene(), envBall = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: uni, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; ${SKY}
      void main(){ vec3 v=normalize(d), c;
        if(v.y>=0.){ c=skyColor(v); c=mix(c,hor*.9,over*.65*smoothstep(0.,.25,v.y)); }
        else { float nv=-v.y, F=.02+.55*pow(1.-nv,5.), lum=dot(hor,vec3(.33))/.76*clamp(.25+sunDir.y*1.5,.3,1.); vec3 up=vec3(v.x,-v.y,v.z), body=(vec3(.0035,.030,.060)+vec3(.010,.105,.115)*.32)*lum; c=mix(body,skyColor(up),F); c+=sunC*pow(max(dot(normalize(up),sunDir),0.),24.)*.5*(1.-over); } // the sea: its own colour, the sky mirrored at a flat angle, and the glitter under the sun
        gl_FragColor=vec4(c,1.); }` })); envScene.add(envBall); let pmrem = null, envRT = null;
  return { weather(id) { const w = WEATHER[id]; SUN.set(...w.sun).normalize(); for (const [k, v] of Object.entries({ zen: w.zen, hor: w.hor, sunC: w.sunC, foamC: w.foam, cLit: w.lit, cDark: w.dark })) uni[k].value.set(...v); Object.assign(uni.over, { value: w.over }); uni.cover.value = w.cover; uni.seaH.value = w.sea; ocean.wind(5 + 5 * w.sea, .6 + .5 * w.sea); uni.fogD.value = w.fog;
      scene.fog.color.set(w.haze); scene.fog.density = .88 / w.fog; sun.color.set(w.light); sun.intensity = power = w.power; hemi.intensity = w.sky * HEMI; scene.environmentIntensity = ENV; cg.instanceCount = Math.round(CL * w.cover) * PF; rain.visible = !!w.rain; },
    reflect(renderer) { pmrem ??= new THREE.PMREMGenerator(renderer); const rt = pmrem.fromScene(envScene, .015, .1, 50); scene.environment = rt.texture; envRT?.dispose(); envRT = rt; }, // after weather(): the new sky for reflections
    sun, ocean, waves(renderer, dt) { ocean.update(renderer, uni.time.value, dt); }, // once per picture, before it is drawn
    update(dt, cam, focus) { uni.time.value += dt; showIslands(cam.position); sky.position.copy(cam.position); sea.position.set(cam.position.x, 0, cam.position.z); sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(SUN, 60);
      if (rain.visible && dt > 0) { mv.copy(cam.position).sub(was).divideScalar(dt); if (mv.lengthSq() > 9e4) mv.set(0, 0, 0); ru.rel.value.copy(fall).sub(mv).multiplyScalar(-.014); const o = ru.off.value; o.x += (fall.x * dt - (cam.position.x - was.x)) / 40; o.y += (fall.y * dt - (cam.position.y - was.y)) / 30; o.z += (fall.z * dt - (cam.position.z - was.z)) / 40; o.set(o.x % 1, o.y % 1, o.z % 1); } was.copy(cam.position); } };
}
