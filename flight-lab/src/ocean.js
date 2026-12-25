// The sea. A wave spectrum (JONSWAP wind sea plus a swell from another direction) is turned into moving water on the graphics card
// every frame by inverse Fourier transforms, in three patches that repeat at 1,087 m, 211 m and 37 m. They give the displacement
// of the surface, its slopes, how much slope is hidden inside one pixel (for the glitter far away) and where crests break into foam.
// Method: Tessendorf 2001 (simulating ocean water); Bruneton et al. 2010 (reflection of a rough sea).
import * as THREE from 'three';
const N = 256, SIZE = [1087, 211, 37], CUT = [.179, 1.02, 1e9], G = 9.81, LOOP = 480, TAU = 2 * Math.PI, WIND = Math.atan2(.60, .80);
export const waves = { oD: { value: [null, null, null] }, oS: { value: [null, null, null] }, rough: { value: .01 } };
// shared by every shader that touches the water. seaD: displacement at p for a mesh D metres from the camera (short waves fade out with the mesh)
export const SEA = /* glsl */`uniform sampler2D oD[3];
  vec3 seaD(vec2 p,float D){ float s=.040*D+.25; vec3 d=textureLod(oD[0],p/1087.,max(log2(s/4.25)+.6,0.)).xyz; if(D<4000.) d+=textureLod(oD[1],p/211.,max(log2(s/.824)+.6,0.)).xyz; if(D<500.) d+=textureLod(oD[2],p/37.,max(log2(s/.1445)+.6,0.)).xyz; return d*(1.-smoothstep(5000.,11000.,D)); }
  float seaY(vec2 p,float D){ return seaD(p,D).y; }`;

const VS = 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', HEAD = 'precision highp float; precision highp int; precision highp sampler2D;\n';
const pass = (uniforms, fs) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: HEAD + VS, fragmentShader: HEAD + fs, depthTest: false, depthWrite: false });
const EVOLVE = `uniform sampler2D h0; uniform float t; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
  vec2 mul(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); } vec2 im(vec2 v){ return vec2(-v.y,v.x); }
  void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int c=p.x/${N}; float L=c==0?1087.:c==1?211.:37.; ivec2 n=ivec2(p.x%${N},p.y); vec2 k=vec2(n.x<${N / 2}?n.x:n.x-${N},n.y<${N / 2}?n.y:n.y-${N})*${TAU}/L; float q=max(length(k),1e-5);
    vec4 s=texelFetch(h0,p,0); float w=floor(sqrt(${G}*q)/${TAU / LOOP}+.5)*${TAU / LOOP}, f=w*t; vec2 e=vec2(cos(f),sin(f)), h=mul(s.xy,vec2(e.x,-e.y))+mul(s.zw,e);
    vec2 dx=im(h)*k.x/q, dz=im(h)*k.y/q, xx=-h*k.x*k.x/q, zz=-h*k.y*k.y/q, xz=-h*k.x*k.y/q, sx=im(h)*k.x, sz=im(h)*k.y; // two real fields travel in one complex number
    a=vec4(dx+im(dz),h+im(xz)); b=vec4(sx+im(sz),xx+im(zz)); }`;
const FFT = `uniform sampler2D A,B; uniform float size; uniform bool across; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
  void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int off=across?(p.x/${N})*${N}:0; float i=float(across?p.x-off:p.y), e=floor(i/size)*size*.5+mod(i,size*.5); int e0=int(e+.5)+off, o0=e0+${N / 2};
    ivec2 pe=across?ivec2(e0,p.y):ivec2(p.x,e0), po=across?ivec2(o0,p.y):ivec2(p.x,o0); float g=${TAU}*i/size; vec2 w=vec2(cos(g),sin(g)); vec4 oa=texelFetch(A,po,0), ob=texelFetch(B,po,0);
    a=texelFetch(A,pe,0)+vec4(w.x*oa.x-w.y*oa.y,w.x*oa.y+w.y*oa.x,w.x*oa.z-w.y*oa.w,w.x*oa.w+w.y*oa.z); b=texelFetch(B,pe,0)+vec4(w.x*ob.x-w.y*ob.y,w.x*ob.y+w.y*ob.x,w.x*ob.z-w.y*ob.w,w.x*ob.w+w.y*ob.z); }`;
const FINISH = `uniform sampler2D A,B,was; uniform int c; uniform float chop,dt,edge; layout(location=0) out vec4 d; layout(location=1) out vec4 s;
  void main(){ ivec2 p=ivec2(gl_FragCoord.xy), q=p+ivec2(c*${N},0); vec4 a=texelFetch(A,q,0), b=texelFetch(B,q,0); float xx=1.+chop*b.z, zz=1.+chop*b.w, J=xx*zz-chop*chop*a.w*a.w; vec2 g=b.xy/vec2(max(xx,.35),max(zz,.35));
    float old=texelFetch(was,p,0).w, f=clamp((edge-J)*3.2,0.,1.); d=vec4(a.x*chop,a.z,a.y*chop,J); s=vec4(g,dot(g,g),max(old*exp(-dt*(c==0?.32:c==1?.75:1.6)),f)); }`;

function gauss(seed) { let s = seed; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()); }
const spread = new Map(), Q = s => { const k = Math.round(s * 4); let v = spread.get(k); if (v === undefined) { let a = 0; for (let i = 0; i < 180; i++) a += Math.abs(Math.cos(i / 360 * TAU)) ** (k / 2); v = 180 / (a * TAU); spread.set(k, v); } return v; }; // so that all directions add up to one
const jonswap = (w, wp, al, gm) => { const sg = w > wp ? .09 : .07; return al * G * G / w ** 5 * Math.exp(-1.25 * (wp / w) ** 4) * gm ** Math.exp(-((w - wp) ** 2) / (2 * sg * sg * wp * wp)); };

export class Ocean {
  constructor(low = false) { // low: the slopes are read with less care at a slant, which a slow graphics card feels most
    const T = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, count: 2, generateMipmaps: false }, O = { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, count: 2, generateMipmaps: true };
    this.ping = [0, 1].map(() => new THREE.WebGLRenderTarget(N * 3, N, T)); this.out = SIZE.map(() => [0, 1].map(() => { const r = new THREE.WebGLRenderTarget(N, N, O); r.textures[1].anisotropy = low ? 2 : 8; return r; })); this.flip = 0; this.fresh = true;
    this.h0 = new THREE.DataTexture(new Float32Array(N * 3 * N * 4), N * 3, N, THREE.RGBAFormat, THREE.FloatType);
    this.evolve = pass({ h0: { value: this.h0 }, t: { value: 0 } }, EVOLVE); this.fft = pass({ A: { value: null }, B: { value: null }, size: { value: 2 }, across: { value: true } }, FFT); this.finish = pass({ A: { value: null }, B: { value: null }, was: { value: null }, c: { value: 0 }, chop: { value: 1 }, dt: { value: 0 }, edge: { value: .5 } }, FINISH);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.tri = new THREE.Mesh(g, this.evolve); this.tri.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.tri); this.cam = new THREE.Camera(); this.main = [];
  }
  // wind in m/s, swell: height in m of the long waves from elsewhere
  wind(U, swell) {
    const F = 3e5, wp = Math.max(22 * (G * G / (U * F)) ** (1 / 3), .86 * G / U), /* never older than a fully grown sea */ al = .076 * (U * U / (F * G)) ** .22, ws = Math.sqrt(G * TAU / 165), rnd = gauss(77), D = this.h0.image.data, comp = []; let m0 = 0;
    const as = swell > 0 ? (() => { let m = 0; for (let w = .05; w < 3; w += .01) m += jonswap(w, ws, 1, 6) * .01; return (swell / 4) ** 2 / m; })() : 0;
    for (let c = 0; c < 3; c++) { const L = SIZE[c], dk = TAU / L, H = new Float32Array(N * N * 2), lo = c ? CUT[c - 1] : 0, hi = CUT[c];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const kx = (x < N / 2 ? x : x - N) * dk, ky = (y < N / 2 ? y : y - N) * dk, k = Math.hypot(kx, ky), a = rnd(), b = rnd(); if (k <= lo || k > hi || k < 1e-6 || x === N / 2 || y === N / 2) continue;
        const w = Math.sqrt(G * k), th = Math.atan2(ky, kx), dir = (s, t) => Q(s) * Math.abs(Math.cos((th - t) / 2)) ** (2 * Math.round(s * 4) / 4), s1 = w < wp ? 9 : Math.max(9 * (w / wp) ** -1.6, .9);
        const S = jonswap(w, wp, al, 1.8) * dir(s1, WIND) + as * jonswap(w, ws, 1, 6) * dir(24, WIND + 1.05), P = S * .5 * Math.sqrt(G / k) / k * dk * dk, A = Math.sqrt(P) / 2, i = (y * N + x) * 2; H[i] = a * A; H[i + 1] = b * A; if (c === 0 && P > 0) comp.push([A * Math.hypot(a, b), kx, ky, Math.round(w / (TAU / LOOP)) * TAU / LOOP, Math.atan2(b, a)]); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 2, j = ((N - y) % N * N + (N - x) % N) * 2, o = (y * N * 3 + x + c * N) * 4; D[o] = H[i]; D[o + 1] = H[i + 1]; D[o + 2] = H[j]; D[o + 3] = -H[j + 1]; m0 += 2 * (H[i] ** 2 + H[i + 1] ** 2); } }
    this.main = comp.sort((a, b) => b[0] - a[0]).slice(0, 90); this.h0.needsUpdate = true; this.fresh = true; this.Hs = 4 * Math.sqrt(m0); this.finish.uniforms.chop.value = 1.15; this.finish.uniforms.edge.value = Math.min(.86, .50 + .022 * U); waves.rough.value = .004 + .0011 * U; return this.Hs; }
  height(x, z, time) { const t = time % LOOP; let h = 0; for (const [a, kx, ky, w, f] of this.main) h += 2 * a * Math.cos(kx * x + ky * z - w * t + f); return h; } // the long waves only, for things that float
  update(renderer, time, dt) {
    const old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const run = (m, to) => { this.tri.material = m; renderer.setRenderTarget(to); renderer.render(this.scene, this.cam); }, [p, q] = this.ping; let a = p, b = q;
    this.evolve.uniforms.t.value = time % LOOP; run(this.evolve, a); const f = this.fft.uniforms; for (const across of [true, false]) for (let s = 2; s <= N; s *= 2) { f.A.value = a.textures[0]; f.B.value = a.textures[1]; f.size.value = s; f.across.value = across; run(this.fft, b);[a, b] = [b, a]; }
    const e = this.finish.uniforms; e.A.value = a.textures[0]; e.B.value = a.textures[1]; e.dt.value = this.fresh ? 99 : dt; this.fresh = false; const n = this.flip ^= 1; for (let c = 0; c < 3; c++) { e.c.value = c; e.was.value = this.out[c][n ^ 1].textures[1]; run(this.finish, this.out[c][n]); waves.oD.value[c] = this.out[c][n].textures[0]; waves.oS.value[c] = this.out[c][n].textures[1]; }
    renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto; }
}

// smooth noise from a small table of random numbers: one texture read instead of four hashes
const table = new Uint8Array(65536); { let s = 9; for (let i = 0; i < 65536; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; table[i] = (s ^ s >>> 13) >>> 7 & 255; } }
const nz = new THREE.DataTexture(table, 256, 256, THREE.RedFormat, THREE.UnsignedByteType); nz.wrapS = nz.wrapT = THREE.RepeatWrapping; nz.minFilter = nz.magFilter = THREE.LinearFilter; nz.needsUpdate = true; waves.nz = { value: nz };
export const noiseAt = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), t = (p, q) => table[(q & 255) * 256 + (p & 255)]; return ((t(i, j) * (1 - a) + t(i + 1, j) * a) * (1 - b) + (t(i, j + 1) * (1 - a) + t(i + 1, j + 1) * a) * b) / 255; }; // the same noise on the CPU
// Depth for what is made of small triangles (the sea, tree crowns, land far away): worked out at the corners only. The picture's depth is logarithmic
// (logarithmicDepthBuffer), and the engine's own way writes it for every pixel (gl_FragDepth), which stops the graphics card from throwing a hidden pixel
// away before it has been shaded. A shader that uses VDEPTH in place of <logdepthbuf_vertex>, and leaves <logdepthbuf_fragment> out, is only shaded where it shows,
// provided it is drawn after what covers it (renderOrder). Between corners the value is a little off: about a centimetre across a 2 m triangle 100 m away.
export const VDEPTH_PARS = 'uniform float logDepthBufFC;', VDEPTH = 'gl_Position.z=(log2(max(1e-6,1.+gl_Position.w))*logDepthBufFC-1.)*gl_Position.w;';
export const vertexDepth = s => { s.vertexShader = VDEPTH_PARS + '\n' + s.vertexShader.replace('#include <logdepthbuf_vertex>', VDEPTH); s.fragmentShader = s.fragmentShader.replace('#include <logdepthbuf_fragment>', ''); }; // the same for one of the engine's own materials, from onBeforeCompile
export const NOISE = 'uniform sampler2D nz; float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return textureLod(nz,(i+f+.5)/256.,0.).x; }';
// what the water looks like. needs skyColor(), fogOf() and the weather uniforms
export const WATER = (LOGF, SKY, FOG) => `${LOGF}\nvarying vec3 w; varying vec2 q; uniform float cover,time,seaH,rough; uniform vec3 foamC; uniform sampler2D oS[3]; ${SKY} ${FOG}
  ${NOISE}
  void main(){\n#include <logdepthbuf_fragment>\n
    vec3 V=cameraPosition-w; float D=length(V); V/=D; const mat2 r1=mat2(.788,.616,-.616,.788), r2=mat2(.36,.933,-.933,.36);
    float gust=n(q/620.+time*.012)*.6+n(q/210.-time*.02)*.4, k=mix(.72,1.22,gust); // patches of stronger and weaker wind
    vec4 a=texture2D(oS[0],q/1087.), b=texture2D(oS[1],q/211.), c=texture2D(oS[2],q/37.);
    float m=smoothstep(.35,.65,n(q/830.+9.))*smoothstep(300.,1600.,D); vec4 a2=texture2D(oS[0],r1*q/1493.+.37), b2=texture2D(oS[1],r2*q/293.+.61); a2.xy=a2.xy*r1; b2.xy=b2.xy*r2; a=mix(a,a2,m); b=mix(b,b2,m); // two scales in turn, so that no pattern repeats
    float near=1.-smoothstep(25.,170.,D); vec4 e=vec4(0.); if(near>0.){ e=texture2D(oS[2],r2*q/5.3+vec2(time*.03,0.)); e.xy=(e.xy*r2)*.55*near; e.z*=.3*near*near; }
    vec2 g=a.xy+(b.xy+c.xy)*k+e.xy; float var=max(a.z-dot(a.xy,a.xy),0.)+k*k*(max(b.z-dot(b.xy,b.xy),0.)+max(c.z-dot(c.xy,c.xy),0.))+max(e.z-dot(e.xy,e.xy),0.)+rough*k*(1.6-.6*near), sg=sqrt(var);
    vec3 N=normalize(vec3(-g.x,1.,-g.y)); float nv=dot(N,V); if(nv<.04){ N=normalize(N+V*(.04-nv)); nv=.04; }
    float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
    float cs=cover*smoothstep(.50,.78,n(q/1900.+time*.004)*.65+n(q/700.+time*.006)*.35)*(1.-over), lum=dot(hor,vec3(.33))/.76*clamp(.25+sunDir.y*1.5,.3,1.);
    vec3 R=reflect(-V,N); R.y=abs(R.y)+sg*.55; vec3 sky=skyColor(normalize(R))*(1.-.22*cs);
    float up=clamp(w.y/(1.+seaH)+.35,0.,1.6), back=pow(clamp(dot(-V,normalize(sunDir*vec3(1.,.3,1.))),0.,1.),4.)*pow(.5-.5*dot(sunDir,N),2.)*4.;
    vec3 deep=vec3(.0035,.030,.060), glow=vec3(.010,.105,.115), body=(deep+glow*(.10+.22*up*nv+.9*up*back*(1.-over)+.25*clamp(dot(N.xz,sunDir.xz),0.,1.)))*lum*(1.-.30*cs);
    vec3 col=mix(body,sky,F);
    float dep=depthAt(w.xz), shal=0.; if(dep<31.){ shal=exp(-dep*.105)*smoothstep(31.,22.,dep); float coral=smoothstep(.50,.72,n(w.xz/27.)*.6+n(w.xz/8.)*.4)*smoothstep(1.2,3.,dep); vec3 bed=mix(vec3(.50,.55,.42),vec3(.10,.13,.09),coral*.75)*exp(-dep*vec3(.46,.075,.085)); col=mix(col,mix(bed*lum*1.05*(1.-.3*cs),sky,F),min(shal*1.15,1.)); } // light coming back from the sea bed
    vec3 H=normalize(V+sunDir); vec2 gh=-H.xz/max(H.y,.05)-g; float v2=max(var*.5,.0012), D_=exp(-dot(gh,gh)/(2.*v2))/(6.2832*v2), Fh=.02+.98*pow(1.-max(dot(V,H),0.),5.); col+=sunC*min(D_*Fh/(4.*max(nv,.12)*pow(H.y,4.))*1.5,5.)*(1.-.93*over)*(1.-.85*cs);
    float f=a.w*.75+b.w*.9+c.w*.35, far=smoothstep(120.,900.,D); vec2 wd=vec2(dot(q,vec2(.8,.6)),dot(q,vec2(-.6,.8))); // whitecaps: thick where a crest breaks, lace where it has passed
    float lace=n(q/1.7)*.40+n(q/.62+7.)*.34+n(q/.21+3.)*.26, streak=n(vec2(wd.x/38.,wd.y/3.1))*.6+n(vec2(wd.x/13.,wd.y/1.1))*.4; float foam=mix(smoothstep(1.02-f*1.02,1.30-f*.80,lace+.22),f*.55,far); foam+=smoothstep(1.35,2.6,seaH)*smoothstep(.60,.86,streak)*.35*(1.-smoothstep(300.,2500.,D));
    if(dep<9.){ float wv=dep*1.15+n(w.xz/34.)*5.+n(w.xz/9.)*1.2, br=fract(wv*.16+time*.075), ln=smoothstep(.0,.10,br)*smoothstep(.55,.12,br); foam+=ln*smoothstep(6.5,1.6,dep)*(.35+.9*lace)*.9+smoothstep(.95,.05,dep)*(.45+.6*lace); } // surf rolling in
    col=mix(col,(glow*1.5+.02)*lum,clamp(f*.45,0.,.5)*(1.-F)); col=mix(col,foamC*(.62+.38*clamp(dot(N,sunDir)*1.4,0.,1.))*(1.-.35*cs),clamp(foam,0.,.93));
    
    col=mix(col,skyColor(normalize(vec3(-V.x,.015,-V.z))),fogOf(D)); gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`;
