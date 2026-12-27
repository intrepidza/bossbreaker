// The leaded glass in the windows of Orrun's hall, and what becomes of it: real pieces, with thickness, bright broken edges and reflections that flash as they turn.
import * as T from 'three';
import { V, rnd, clamp } from './rig.js';

const TAU = Math.PI * 2, PER = 40, KINDS = 5, TEETH = 34; // pieces of each shape from one window; how many shapes; what stays in each frame
const TINTS = [0xc9a25a, 0xb98a52, 0xd8c090, 0x8f3a30, 0x4d6f86, 0xcbb892, 0xc9a25a];
// a flat piece with thickness. pts: its outline. rim: 0 in the middle of a face, 1 at its edge, 2 on the broken side
function piece(pts, thick) {
  const p = [], n = [], rim = [], ix = [], N = pts.length, c = pts.reduce((q, [x, y]) => [q[0] + x / N, q[1] + y / N], [0, 0]); for (const s of [1, -1]) { const o = p.length / 3; p.push(c[0], c[1], s * thick); n.push(0, 0, s); rim.push(0); for (const [x, y] of pts) { p.push(x, y, s * thick); n.push(0, 0, s); rim.push(1); } for (let i = 0; i < N; i++) { const a = o + 1 + i, b = o + 1 + (i + 1) % N; s > 0 ? ix.push(o, a, b) : ix.push(o, b, a); } }
  for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, o = p.length / 3; for (const [q, s] of [[a, 1], [b, 1], [a, -1], [b, -1]]) { p.push(q[0], q[1], s * thick); n.push(nx, ny, 0); rim.push(2); } ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('rim', new T.Float32BufferAttribute(rim, 1)); g.setIndex(ix); return g;
}
// how glass breaks: a few long blades, some wedges, some many-sided
const outline = k => { const n = [3, 4, 4, 5, 6][k], long = [2.6, 1.9, 1.25, 1.1, .95][k], a0 = rnd(TAU); return Array.from({ length: n }, (_, i) => { const a = a0 + (i + rnd(-.3, .3)) / n * TAU, r = rnd(.34, .6); return [Math.cos(a) * r, Math.sin(a) * r * long]; }); };
const FACE = `varying vec3 vN,vP,vT; varying float vR; uniform vec3 lamp; uniform float glow; void main(){
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN+.05*vec3(sin(vP.y*31.+vP.z*17.),sin(vP.z*27.+vP.x*19.),sin(vP.x*23.+vP.y*13.))); if(dot(N,V)<0.)N=-N; // old glass is never quite flat
  float f=.05+.95*pow(1.-max(dot(N,V),0.),4.); vec3 R=reflect(-V,N);
  float panes=smoothstep(.45,.7,abs(R.x))*smoothstep(-.12,.06,R.y)*smoothstep(.78,.5,R.y)*smoothstep(.25,.6,abs(sin(R.z*9.))); // the row of windows on either side, caught in it
  float low=smoothstep(.6,.36,vP.y)*max(smoothstep(.6,.95,abs(N.y)),step(1.5,vR)); /* lying down: it shows the dark roof, and only a gleam of the windows */ vec3 room=mix(vec3(.02,.026,.034),vec3(.95,1.02,1.08),panes)+vec3(.10,.07,.04)*smoothstep(.1,-.6,R.y); vec3 L=lamp-vP; float d=length(L), g=pow(max(dot(R,L/d),0.),46.)*glow*6./(1.+d*.22), wash=glow/(1.+d*d*.08);
  float face=smoothstep(.72,1.,vR)*step(vR,1.001), side=step(1.5,vR); float chip=.25+.75*smoothstep(.3,.75,.5+.5*sin(vP.x*41.+vP.y*57.+vP.z*49.)); /* the edge breaks unevenly */ vec3 tint=vT*vT*(1.15+.9*wash);
  vec3 c=tint*(.55+.45*(1.-f))+room*f*mix(1.3,.42,low)+vec3(.72,.95,1.)*g+(vec3(.55,.86,.80)*mix(.42,.13,low)+vT*mix(.3,.2,low))*(1.+1.6*wash)*(face*.34*chip+side*(.55+.7*chip)*(1.-.45*low)); // bright, faintly green where it broke
  gl_FragColor=vec4(c,clamp(.3+.6*f*(1.-.55*low)+g+face*.18*chip+side*.6,0.,.97));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export class Glass {
  // at: the windows [side, z]; o: {x, sill, top, W} how they are cut into the wall
  constructor(G, at, { x, sill, top, W }) {
    this.at = at; this.x = x; this.sill = sill; this.top = top; this.W = W; this.panes = []; let sd = 23; const R = (a, b) => { sd = sd * 16807 % 2147483647; return a + sd / 2147483647 * (b - a); }, c = new T.Color(); this.o = new T.Object3D(); this.u = { lamp: { value: V(0, 3, 0) }, glow: { value: 0 } };
    at.forEach(([s, z], w) => { for (let r = 0; r < 7; r++) for (const q of [-1, 1]) for (let k = 0; k < 2; k++) { if (R(0, 1) < .1) continue; /* some were gone already */ this.panes.push({ w, x: s * (x + .45), y: sill + .7 * (r * 2 + k) + .35, z: z + q * W / 4, t: TINTS[R(0, TINTS.length) | 0], k: R(.55, 1) }); } });
    // whole panes: hand-made, so streaked, with bubbles in them and grime against the lead
    const pm = new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, vertexShader: 'varying vec2 u; varying vec3 t; varying float s; void main(){ u=uv; t=instanceColor; s=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*4375.5)*40.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; varying vec3 t; varying float s; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ vec2 p=u*vec2(3.,1.3)+s; float streak=n(p*vec2(2.,9.)+n(p*3.)*2.), cloud=n(p*2.2), b=0.; for(int i=0;i<4;i++){ vec2 q=vec2(h(vec2(s,float(i))),h(vec2(float(i),s+3.))); float d=length((u-q)*vec2(2.1,1.)); b+=smoothstep(.034,.026,d)*smoothstep(.012,.026,d); } vec2 e=min(u,1.-u)*vec2(2.1,1.); float edge=smoothstep(.0,.13,min(e.x,e.y)); vec3 c=t*(.62+.5*streak*cloud+.28*cloud)*(.38+.62*edge)+b*.35; gl_FragColor=vec4(c,mix(.86,.5+.12*cloud,edge));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const m = this.m = new T.InstancedMesh(new T.PlaneGeometry(W / 2 - .05, .66).rotateY(Math.PI / 2), pm, this.panes.length); this.panes.forEach((p, i) => m.setColorAt(i, c.setHex(p.t).multiplyScalar(p.k))); m.frustumCulled = false; G.add(m);
    const gm = new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, uniforms: this.u, vertexShader: 'attribute float rim; varying vec3 vN,vP,vT; varying float vR; void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(instanceMatrix)*vec3(normal.xy+position.xy*.42*step(rim,1.5),normal.z)); /* blown glass is bowed: light slides over it */ vT=instanceColor; vR=rim; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: FACE });
    this.sm = Array.from({ length: KINDS }, (_, k) => { const s = new T.InstancedMesh(piece(outline(k), .022), gm, PER * at.length); for (let i = 0; i < PER * at.length; i++) s.setColorAt(i, c.setHex(TINTS[(i * 3 + k) % TINTS.length]).lerp(new T.Color(0xdfeeee), Math.random() < .3 ? rnd(.5, .8) : rnd(0, .2))); s.frustumCulled = false; s.visible = false; s.renderOrder = 3; G.add(s); return s; });
    // what the lead still holds afterwards: teeth pointing in from every edge of the frame
    const tm = this.tm = new T.InstancedMesh(piece([[-.5, 0], [.5, 0], [.16, .52], [.04, 1], [-.2, .44]], .016), gm, TEETH * at.length), X = V(), Y = V(), Z = V(); this.teeth = []; at.forEach(([s, z], w) => { for (let i = 0; i < TEETH; i++) { const e = R(0, 1), k = R(0, 1), low = sill + .04, hi = top - .1, side = R(0, 1) < .5 ? 1 : -1; let q, y; if (e < .5) { y = lerp2(low, hi, k); q = [side * W / 2, y, -side, R(-.45, .45)]; } else if (e < .68) { q = [(k - .5) * W, low, R(-.4, .4), 1]; } else { q = [side * .05, lerp2(low, hi, k), side, R(-.5, .5)]; } Y.set(0, q[3], q[2]).normalize(); Z.set(1, 0, 0); X.crossVectors(Y, Z); const l = R(.14, .62), b = R(.16, .42); this.teeth.push({ w, m: new T.Matrix4().makeBasis(X.clone().multiplyScalar(b), Y.clone().multiplyScalar(l), Z.clone()).setPosition(s * (x + .45), q[1], z + q[0]) }); } });
    this.teeth.forEach((q, i) => tm.setColorAt(i, c.setHex(TINTS[i % TINTS.length]).lerp(new T.Color(0xdfeeee), .1))); tm.frustumCulled = false; tm.renderOrder = 2; G.add(tm); this.S = []; this.restore();
  }
  middle(w) { const [s, z] = this.at[w]; return V(s * this.x, (this.sill + this.top) / 2 + .8, z); }
  restore() { this.gone = new Set(); this.S = []; for (const s of this.sm) s.visible = false; this.u.glow.value = 0; this.lay(); }
  lay() { const o = this.o, none = new T.Matrix4().makeScale(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); this.panes.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.updateMatrix(); this.m.setMatrixAt(i, this.gone.has(p.w) ? none : o.matrix); }); this.teeth.forEach((q, i) => this.tm.setMatrixAt(i, this.gone.has(q.w) ? q.m : none)); this.m.instanceMatrix.needsUpdate = this.tm.instanceMatrix.needsUpdate = true; this.tm.visible = this.gone.size > 0; }
  // the light they catch as they fall: where, and how strong
  light(p, k) { this.u.lamp.value.copy(p); this.u.glow.value = k; }
  // blown in by what comes through it. still: only gone, no flying glass
  break(w, still) {
    if (this.gone.has(w)) return false; this.gone.add(w); this.lay(); if (still) return true; const [s, z] = this.at[w];
    for (let k = 0; k < KINDS; k++) { const M = this.sm[k]; M.visible = true; for (let i = 0; i < PER; i++) { const u = Math.random(), big = Math.pow(u, 3.2), y = rnd(this.sill, this.top + 1.6), dz = rnd(-.5, .5) * this.W, v = rnd(.35, 1) * (1.15 - big * .45); // most of it is small; the big pieces come out slower
      this.S.push({ M, i: w * PER + i, p: V(s * (this.x - .1), y, z + dz), v: V(-s * rnd(4, 18) * v, rnd(-1.5, 5.5) * v, dz * rnd(.6, 2.6) + rnd(-1.8, 1.8)), q: new T.Quaternion().random(), a: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), w: rnd(3, 15) * (1.2 - big), z: .045 + .62 * big, x: rnd(.7, 1.25), n: 0 }); } } return true;
  }
  // floor(x, z): how high the ground is there. chip(p, size): something struck the ground hard enough to break again
  update(h, floor, chip) {
    if (!this.S.length || h <= 0) return; const o = this.o, up = V(), dq = new T.Quaternion(), flat = new T.Quaternion(), used = new Set();
    for (const q of this.S) { if (q.done) continue; used.add(q.M); if (q.n < 3) {
        up.set(0, 0, 1).applyQuaternion(q.q); const face = Math.abs(up.dot(q.v)) / (q.v.length() + .01), drag = (.25 + 1.5 * face) * h * (1.1 - q.z); q.v.multiplyScalar(Math.max(0, 1 - drag)); q.v.addScaledVector(up, -up.y * face * 2.4 * h); q.v.y -= 11.5 * h; // broadside on, the air holds it and it slides away sideways
        q.p.addScaledVector(q.v, h); q.q.premultiply(dq.setFromAxisAngle(q.a, q.w * h)); const f = floor(q.p.x, q.p.z) + .015; if (Math.abs(q.p.x) > this.x - .1) { q.p.x = Math.sign(q.p.x) * (this.x - .1); q.v.x *= -.25; }
        if (q.p.y < f && q.v.y < 0) { q.p.y = f; q.n++; const hard = -q.v.y; if (q.n === 1 && q.z > .2 && hard > 4) { q.z *= rnd(.45, .75); chip?.(q.p, q.z); } q.v.x *= rnd(.35, .7); q.v.z *= rnd(.35, .7); q.v.y = q.n < 3 ? hard * rnd(.12, .3) : 0; q.w *= rnd(.5, 1.1); q.a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); }
      } else { // slides, and lies down flat
        const e = Math.exp(-7 * h); q.v.multiplyScalar(e); q.p.x += q.v.x * h; q.p.z += q.v.z * h; q.p.y = floor(q.p.x, q.p.z) + .012 + q.z * .03; if (!q.rest) { up.set(0, 0, 1).applyQuaternion(q.q); flat.setFromUnitVectors(up, V(rnd(-.06, .06), up.y < 0 ? -1 : 1, rnd(-.06, .06)).normalize()); q.rest = flat.multiply(q.q).clone(); q.t = 0; } q.q.slerp(q.rest, 1 - Math.exp(-14 * h)); if ((q.t += h) > .8) q.done = true; }
      o.position.copy(q.p); o.quaternion.copy(q.q); o.scale.set(q.z * q.x, q.z / q.x, .35 + q.z * .5); o.updateMatrix(); q.M.setMatrixAt(q.i, o.matrix); }
    for (const M of used) M.instanceMatrix.needsUpdate = true;
  }
}
const lerp2 = (a, b, k) => a + (b - a) * clamp(k);
