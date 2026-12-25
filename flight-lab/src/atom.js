// The picture of the atomic explosion: a ball of fire that rolls itself into a mushroom cloud, the column under it, the wall of mist that runs out over the sea,
// the ring of the shock front and the light of it all on the water. Only what is seen: what it does to ships and aircraft is in main.js (atom, shock, atoms).
// The cloud is a real volume: one box, and for every pixel a ray that walks through a shape (a ring that turns over, a stem, a skirt) roughened with 3D noise.
// It steps far where there is nothing and stops where the cloud is thick, so it costs about as much as the sky. Lengths in the shaders: km for 15 kt (metres / 1000 s).
import * as THREE from 'three';
import { uni } from './world.js';
const N = 64, ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
let tex = null, making = null, first = null;
function* billows() { // 3D noise that repeats: r = round heaps on three scales, g = the same finer, for the surface
  const out = new Uint8Array(N * N * N * 2), oct = [4, 8, 16, 32].map(c => ({ c, p: Float32Array.from({ length: c * c * c * 3 }, Math.random) })), v = [0, 0, 0, 0];
  for (let z = 0, o = 0; z < N; z++) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 2) {
      for (let k = 0; k < 4; k++) { const { c, p } = oct[k], X = x / N * c, Y = y / N * c, Z = z / N * c, ix = X | 0, iy = Y | 0, iz = Z | 0; let best = 9;
        for (let c2 = iz - 1; c2 <= iz + 1; c2++) for (let b = iy - 1; b <= iy + 1; b++) for (let a = ix - 1; a <= ix + 1; a++) { const i = (((c2 + c) % c) * c + (b + c) % c) * c * 3 + ((a + c) % c) * 3, dx = a + p[i] - X, dy = b + p[i + 1] - Y, dz = c2 + p[i + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
        v[k] = Math.max(0, 1 - Math.sqrt(best)); }
      out[o] = 255 * Math.min(1, v[0] * .62 + v[1] * .27 + v[2] * .13); out[o + 1] = 255 * Math.min(1, v[1] * .30 + v[2] * .42 + v[3] * .28); } yield; }
  tex = new THREE.Data3DTexture(out, N, N, N); tex.format = THREE.RGFormat; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true; }
const noise = () => { while (!tex) if (making.next().done) break; return tex; };
const HEADG = /* glsl */`precision highp float; precision highp sampler3D; uniform sampler3D N3; uniform vec3 sunDir,zen,hor,cLit,cDark,sunC,C; uniform float fogD,T,H,R,S,M,W,Hd,Bs,Bk,K,A,wet; varying vec3 w;
  float haze(float D){ return 1.-exp(-pow(D/fogD,1.7)); } vec3 fire(float k){ float q=clamp(k,0.,1.); return vec3(1.,.15+.62*q*q,.015+.62*q*q*q)*18.*k*k*k; }`;
const CLOUD = /* glsl */`${HEADG} uniform float logDepthBufFC; uniform mat4 vp;
  float sm(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
  // d: distance to the cloud's surface (below 0 inside). part: 0 head, 1 stem, 2 what runs out over the sea. nz: the noise there
  float cloud(vec3 p,bool fine,out float part,out float nz){
    p.xz-=vec2(.0011,.0007)*T*smoothstep(.3,4.,p.y); float r=length(p.xz), y=p.y-H, a=.57*R*M, b=R-a, far=.55*R; vec2 q=vec2(r-a,y/(1.-.20*M));
    float d=length(q)-b; d=sm(d,(length(vec2(r/.92,(y-.20*R*M)/.84))-R*.80)*.84,.22*R+.001); nz=.5; part=0.;
    if(d<far){ float g=W*smoothstep(0.,.55*R,r), c=cos(g), s=sin(g); vec2 o=vec2(c*q.x-s*q.y,s*q.x+c*q.y); vec3 n=vec3(p.xz/max(r,1e-4)*(a+o.x),o.y).xzy/R*.60+C*.37; n.y-=T*.0035; nz=texture(N3,n).r; float big=texture(N3,n*.43+.17).r; d-=R*(.70*(nz-.42)+.42*(big-.45)); if(fine){ float g2=texture(N3,n*2.3+.3).r; d-=R*(.20*(g2-.42)+.07*(texture(N3,n*5.1).g-.42)); nz=nz*.62+g2*.38; } }
    // the stem: wide at the foot, wide again where it goes into the head
    float up=H-.15*R, e=.11+.07*M+.08*smoothstep(0.,60.,T)+.34*exp(-p.y/.16)*(1.-exp(-T*.2))+.07*sin(p.y*2.3+C.x)*M+.55*R*pow(smoothstep(up-1.25*R,up+.15*R,p.y),2.2), ds=max((length(p.xz+.10*M*vec2(sin(p.y*1.9+1.),cos(p.y*1.5)))-e)*.85,p.y-min(Hd,up+.2*R));
    if(ds<.24){ float n=texture(N3,vec3(p.x,p.y*.8-Hd*.45,p.z)*.80+C*.71).r; ds-=.42*(n-.42)*(.5+.6*e/.2); if(fine){ float g2=texture(N3,vec3(p.x,p.y-Hd*.6,p.z)*2.3).r; ds-=.12*(g2-.42); n=n*.6+g2*.4; } if(ds<d){ part=1.; nz=n; } } d=sm(d,ds,.10*R+.001);
    if(Bk>.01){ float g=(r-Bs)/.34, h=.03+.20*exp(-g*g), db=max((p.y-h)*.8,max(r-Bs-.16,Bs-.62-r+.5*exp(-T*.05))*.6); /* the ring leaves clear water behind it */ if(db<.22){ float n=texture(N3,p*vec3(1.05,1.3,1.05)+vec3(0.,-T*.012,0.)).r; db-=.36*(n-.44); if(fine){ float g2=texture(N3,p*2.9+.2).r; db-=.10*(g2-.42); n=n*.6+g2*.4; } if(db<d){ part=2.; nz=n; } } d=min(d,db); }
    return d; }
  void main(){ vec3 eye=(cameraPosition-C)/S, v=normalize(w-cameraPosition); vec3 lo=vec3(-B.x,0.,-B.x), hi=vec3(B.x,B.y,B.x), i0=(lo-eye)/v, i1=(hi-eye)/v, mn=min(i0,i1), mx=max(i0,i1); float t=max(max(mn.x,max(mn.y,mn.z)),0.), end=min(mx.x,min(mx.y,mx.z)); if(end<=t) discard;
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), st=max(.018,.034*R), al=0., hit=-1., sh=1., part,nz,p2,n2; int k=0; vec3 c=vec3(0.); vec3 lit=cLit*1.10, dark=cDark*.50; t+=j*st;
    for(int i=0;i<STEPS;i++){ if(t>end||al>.965) break; vec3 p=eye+v*t; float d=cloud(p,true,part,nz);
      if(d>=0.){ k=0; t+=max(d*.62,st*.55); continue; }
      float edge=part>1.5?.05:part>.5?.035:.05*R, dens=smoothstep(0.,edge,-d)*(part>1.5?9.*Bk:part>.5?24.:mix(60.,17./max(R,.25),smoothstep(0.,6.,T)));
      if(k==0){ float q=.13*R+.03, o1=cloud(p+sunDir*q,false,p2,n2), o2=al<.7?cloud(p+sunDir*q*2.8,false,p2,n2):o1; sh=exp(-2.3*clamp(-o1/q+.45,0.,1.6)-1.2*clamp(-o2/q+.2,0.,2.)); } k=k==1?0:k+1; float cre=smoothstep(.26,.60,nz), alt=clamp((p.y-H)/R*.5+.5,0.,1.);
      float head=part<.5?1.:part<1.5?smoothstep(H-1.25*R,H-.35*R,p.y):0.; // where the stem has gone into the head it is of the same smoke
      vec3 tint=part>1.5?mix(vec3(.66,.55,.42),vec3(.93,.95,.97),wet):mix(mix(vec3(.56,.44,.33),vec3(.72,.68,.64),wet),mix(vec3(.50,.28,.18),vec3(.88,.82,.77),smoothstep(8.,55.,T)),head); // the head is brown with burnt air before it whitens
      vec3 s=mix(dark*(.40+.60*cre)*(.65+.60*(part>.5?.55:alt)),lit,sh*(.45+.55*cre))*tint;
      if(K>.002){ vec3 f=p-vec3(0.,H,0.); float far=dot(f,f); s+=vec3(1.,.40,.10)*tint*K*K*11.*(.3+.7*cre)*.14/(far+.14); if(head>.5) s+=fire(K*(.42+.45*clamp(-d/(.35*R),0.,1.)+1.05*(1.-cre)*(1.15-.55*alt))); else if(part<1.5) s+=fire(K*.62*(1.-cre)*smoothstep(H-2.2*R,H-.4*R,p.y)); }
      float a=1.-exp(-dens*st); c+=(1.-al)*a*s; al+=(1.-al)*a; if(hit<0.&&al>.25) hit=t; t+=st; }
    al*=A; c*=A; if(al<.004) discard; if(hit<0.) hit=min(t,end); vec3 P=eye+v*hit; float D=hit*S, z=(vp*vec4(P*S+C,1.)).w; float f=haze(D)*(1.-.75*clamp(K*1.3,0.,1.)); gl_FragColor=vec4(mix(c/max(al,1e-4),hor,f),al);
    gl_FragDepth=log2(1.+z)*logDepthBufFC*.5;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// On the water: the line of the shock front, the churned sea behind it, the fire mirrored in it, the shadow of the cloud
const SEA = /* glsl */`${HEADG}
  void main(){ vec2 p=(w-C).xz/S; float r=length(p), D=distance(w,cameraPosition); vec3 v=(w-cameraPosition)/D; float n=texture(N3,vec3(p*1.9,T*.02)).g, m=texture(N3,vec3(p*7.,T*.05+.4)).g, n0=texture(N3,vec3(p*.7,.2)).r;
    float F=sqrt(max(pow(.25+.34*T,2.)-H0*H0,0.)), x=(r-F)/(.035+.012*F), rim=F>0.?exp(-x*x)*step(r,F+.2)*(.55+.9*n):0., churn=F>0.?smoothstep(F,F-.9,r)*exp(-max(F-r,0.)*.55)*(.25+.9*n*n):0., life=exp(-F*.42); float white=(rim*.95+churn*.42*wet)*life;
    vec3 b=vec3(0.,H,0.)-vec3(p.x,0.,p.y); float q=length(b); vec3 nn=normalize(vec3((n-.42)*.42+(m-.42)*.5,1.,(n0-.42)*.4+(m-.42)*.4)); float sp=pow(max(dot(reflect(v,nn),b/q),0.),34.), glow=K*K*(R*R*9.)*(.05*b.y/(q*q*q)+.9*sp/(q+.35)*mix(.12,1.,wet)); vec3 add=vec3(1.,.45+.4*K,.12+.5*K*K)*glow*2.6;
    vec2 sd=p+sunDir.xz/max(sunDir.y,.2)*H*vec2(1.); float shade=.42*(1.-smoothstep(.45*R,1.25*R,length(sd)+(n0-.45)*.5*R))*smoothstep(4.,22.,T)*clamp(sunC.r,0.,1.);
    float out1=1.-smoothstep(E*.7,E,r), f=1.-haze(D); white=clamp(white,0.,.9); vec3 foam=mix(cDark,cLit,.62); add*=out1*f; float a=(white+shade*(1.-white))*out1*f*A; vec3 c=foam*white*out1*f*A; if(a+add.r<.003) discard;
    gl_FragColor=vec4(c+add,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.a=a;
  }`;
// The moment after the front has passed the damp air behind it turns to mist for a few seconds: a thin white dome that opens and is gone
const DOME = /* glsl */`${HEADG} varying vec3 nw;
  void main(){ vec3 p=(w-C)/S; float D=distance(w,cameraPosition), e=1.-abs(dot(normalize(nw),(w-cameraPosition)/D)), n=texture(N3,vec3(nw.xz*.9,p.y*1.3)).r, band=smoothstep(.02,.22,p.y)*(1.-smoothstep(.75,1.55,p.y+.5*n)); float a=(.10+.75*pow(e,2.2))*band*(.45+.9*n)*A; if(a<.004) discard;
    gl_FragColor=vec4(mix(mix(cDark,cLit,.80)+vec3(1.,.5,.2)*K*K*1.6,hor,haze(D)),min(a,.85));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const VERT = `#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 w,nw; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; nw=normalize(position); gl_Position=projectionMatrix*viewMatrix*p;\n#include <logdepthbuf_vertex>\n}`;
const GLARE = /* glsl */`${HEADG} varying vec3 nw; void main(){ float r=length(nw.xy), D=distance(C+vec3(0.,H*S,0.),cameraPosition), g=pow(max(1.-r,0.),3.)*.22+pow(max(1.-r,0.),7.)*.55; vec3 c=mix(vec3(1.,.34,.08),vec3(1.,.86,.66),clamp(K*K*.7,0.,1.))*g*K*K*(1.-.7*haze(D)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`;
const CARD = `#include <common>\n#include <logdepthbuf_pars_vertex>\nuniform vec3 C; uniform float H,R,S; varying vec3 w,nw; void main(){ nw=vec3(position.xy,0.); vec4 p=viewMatrix*vec4(C+vec3(0.,H*S,0.),1.); p.xyz*=1.-min(R*S*1.4/length(p.xyz),.8); p.xy+=position.xy*(R*3.4+.6)*S*(1.-min(R*S*1.4/length(p.xyz),.6)); w=p.xyz; gl_Position=projectionMatrix*p;\n#include <logdepthbuf_vertex>\n}`;
const own = () => { const u = {}; for (const k of ['T', 'H', 'R', 'S', 'M', 'W', 'Hd', 'Bs', 'Bk', 'K', 'A', 'wet', 'E', 'H0']) u[k] = { value: 0 }; return { ...u, C: { value: new THREE.Vector3() }, B: { value: new THREE.Vector2() }, vp: { value: new THREE.Matrix4() }, N3: { value: null } }; };
const mat = (u, frag, more, steps) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: VERT, defines: steps ? { STEPS: steps } : {}, ...more,
  fragmentShader: frag.replace('varying vec3 w;', `varying vec3 w; uniform vec2 B; uniform float E,H0;${steps ? '' : '\n#include <logdepthbuf_pars_fragment>\n'}`).replace('void main(){', steps ? 'void main(){' : 'void main(){\n#include <logdepthbuf_fragment>\n') });
const box = new THREE.BoxGeometry(2, 1, 2).translate(0, .5, 0), disc = new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), ball = new THREE.SphereGeometry(1, 64, 32), card = new THREE.PlaneGeometry(2, 2);
export const RISE = .045, rise = t => 190 / RISE * (1 - Math.exp(-RISE * t)); // m the head has climbed after t s, for 15 kt
export class Atom { // p: where it went off, s: cube root of the yield against 15 kt, floor: height of the ground or sea under it
  constructor(p, s, floor, wet, low) { const u = this.u = own(), all = { ...uni, ...u }; Object.assign(this, { s, floor, top: p.y, h: (p.y - floor) / 1000 / s }); u.S.value = 1000 * s; u.wet.value = wet ? 1 : 0; u.H0.value = this.h; u.C.value.set(p.x, floor, p.z); u.E.value = 7; u.N3.value = tex;
    this.g = new THREE.Group(); this.g.position.copy(u.C.value); const add = (geo, m, o) => { const x = new THREE.Mesh(geo, m); x.renderOrder = o; x.frustumCulled = false; this.g.add(x); return x; };
    this.sea = add(disc, mat(all, SEA, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), -3); this.dome = add(ball, mat({ ...all, A: this.mist = { value: 0 } }, DOME, { side: THREE.DoubleSide }), -2); this.vol = add(box, mat(all, CLOUD, { side: THREE.BackSide, depthWrite: true }, low ? 46 : 78), -1);
    this.glare = add(card, mat(all, GLARE, { blending: THREE.AdditiveBlending, vertexShader: CARD }), 0); this.sea.position.y = 5; this.sea.scale.setScalar(7000 * s); this.vol.onBeforeRender = (r, sc, cam) => { u.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }; }
  step(t) { const u = this.u, km = 1000 * this.s; u.N3.value = noise(); u.T.value = t; const H = u.H.value = this.h + rise(t) / 1000, R = u.R.value = .08 + .30 * (1 - Math.exp(-t * 3)) + 1.32 * (1 - Math.exp(-Math.max(t - .8, 0) / 26)); // the ball stands in a second, then it opens out as it climbs
    u.M.value = ease(1.2, 12, t); u.W.value = 1.7 * (1 - Math.exp(-Math.max(t - .8, 0) / 13)); u.Hd.value = Math.max(0, t - 1.4) * .27; u.Bs.value = .20 + 2.3 * (1 - Math.exp(-Math.max(t - 1.2, 0) / 12)); u.Bk.value = ease(1.2, 3.5, t) * (1 - ease(38, 95, t)) * ease(1.6, .7, this.h); u.K.value = t < .25 ? 1.35 : 1.35 * (.70 * Math.exp(-(t - .25) / 5) + .30 * Math.exp(-(t - .25) / 19)); u.A.value = 1 - ease(150, 235, t);
    u.B.value.set(Math.max(R * 1.45 + .25, u.Bk.value > .01 ? u.Bs.value + .35 : 0), H + R * 1.45); this.vol.scale.set(u.B.value.x * km, u.B.value.y * km, u.B.value.x * km);
    const f = .25 + .34 * t, on = t > .35 && t < 6.5; this.dome.visible = on; if (on) { this.dome.position.y = this.top - this.floor; this.dome.scale.setScalar(f * km * .97); this.mist.value = .8 * ease(.35, 1.1, t) * (1 - ease(2.4, 6.5, t)); } this.sea.visible = t < 235; this.glare.visible = t < 24; }
  free() { this.g.removeFromParent(); for (const m of [this.sea, this.dome, this.vol, this.glare]) m.material.dispose(); } }
// Made ready while the game loads: the noise a slice at a time, the shaders with everything else (an unseen explosion waits in the scene to be compiled)
export function readyAtom(scene, low) { making = billows(); const go = () => { if (tex) { if (first) { first.free(); first = null; } return; } const t0 = performance.now(); while (performance.now() - t0 < 4 && !making.next().done); setTimeout(go, 30); }; setTimeout(go, 1500); first = new Atom(new THREE.Vector3(0, 600, 0), 1, 0, true, low); first.g.scale.setScalar(1e-6); /* too small to see, drawn all the same: that is what makes the graphics card compile it */ scene.add(first.g); }
