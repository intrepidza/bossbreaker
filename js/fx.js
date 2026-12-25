// Particles, debris, weapon trails, ground telegraphs, shockwaves.
import * as T from 'three';
import { V, rnd, clamp, lerp } from './rig.js';
import { Splats } from './blood.js';
import { Craters } from './crater.js';
import { sfx } from './audio.js';
import { ground } from './ground.js';

export class Trail { // ribbon between two points, sampled every physics substep so arcs stay round
  constructor(scene, color, life = .16) {
    this.N = 64; this.life = life; this.a = []; const g = this.g = new T.BufferGeometry(); this.pos = new Float32Array(this.N * 6); this.al = new Float32Array(this.N * 2);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('al', new T.BufferAttribute(this.al, 1));
    const ix = []; for (let i = 0; i < this.N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: new T.Color(color) } }, vertexShader: 'attribute float al; varying float a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float a; void main(){ gl_FragColor=vec4(c,a); }' }));
    this.m.frustumCulled = false; scene.add(this.m);
  }
  color(c) { this.m.material.uniforms.c.value.set(c); }
  push(p, q) { this.a.unshift({ p: p.clone(), q: q.clone(), t: 0 }); if (this.a.length > this.N) this.a.pop(); }
  update(h) {
    for (const s of this.a) s.t += h; while (this.a.length && this.a[this.a.length - 1].t > this.life) this.a.pop();
    const n = this.a.length; this.a.forEach((s, i) => { this.pos.set([s.p.x, s.p.y, s.p.z, s.q.x, s.q.y, s.q.z], i * 6); const k = 1 - s.t / this.life; this.al[i * 2] = k * .04; this.al[i * 2 + 1] = k * k * .75 * (this.gain ?? 1); });
    this.g.setDrawRange(0, Math.max(0, n - 1) * 6); this.g.attributes.position.needsUpdate = this.g.attributes.al.needsUpdate = true; this.m.visible = n > 1;
  }
}

export class FX {
  constructor(scene) {
    this.scene = scene; this.wet = 0; const N = this.N = 3200; this.i = 0; this.P = Array.from({ length: N }, () => ({ l: 0 }));
    const g = this.g = new T.BufferGeometry(); this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.sz = new Float32Array(N);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('col', new T.BufferAttribute(this.col, 4)); g.setAttribute('sz', new T.BufferAttribute(this.sz, 1));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u = { h: { value: 800 } }, vertexShader: 'attribute vec4 col; attribute float sz; varying vec4 c; uniform float h; void main(){ c=col; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=sz*h/max(.3,-p.z); }', fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=c.a*smoothstep(1.,.25,d); if(a<.01)discard; gl_FragColor=vec4(c.rgb,a); }' }));
    m.frustumCulled = false; scene.add(m);
    // bouncing rubble
    this.D = Array.from({ length: 260 }, () => ({ l: 0, p: V(), v: V(), r: new T.Euler(), w: V(), s: 0, k: V(1, 1, 1) })); this.di = 0; this.dm = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: 0x6b6357, flatShading: true }), 260); this.dm.castShadow = true; this.dm.frustumCulled = false; scene.add(this.dm);
    this.rings = []; this.decals = []; this.o = new T.Object3D(); this.flashes = [];
    this.light = new T.PointLight(0xffa040, 0, 9); scene.add(this.light);
    this.craters = new Craters(scene); this.splats = new Splats(scene); this.scraps = []; this.gushes = []; this.late = []; this.bolts = []; this.boltLight = new T.PointLight(0x4a9cff, 0, 16); scene.add(this.boltLight);
  }
  p(x, y, z, vx, vy, vz, o) { const q = this.P[this.i = (this.i + 1) % this.N]; Object.assign(q, { x, y, z, vx, vy, vz, l: o.l, L: o.l, s: o.s, s1: o.s1 ?? o.s, c: o.c, a: o.a ?? 1, g: o.g ?? 0, d: o.d ?? 0, b: o.b, bl: o.bl }); }
  sparks(at, n = 26, c = [1, .75, .35], sp = 7) { for (let i = 0; i < n; i++) { const a = rnd(6.28), e = rnd(-.4, 1), v = rnd(.25, 1) * sp; this.p(at.x, at.y, at.z, Math.cos(a) * v, e * v, Math.sin(a) * v, { l: rnd(.15, .5), s: rnd(.025, .06), s1: .01, c, g: 14, d: 1.5, b: 1 }); } this.p(at.x, at.y, at.z, 0, 0, 0, { l: .09, s: .9, s1: .3, c: [1, .93, .8], a: .85 }); this.light.color.setRGB(...c); this.light.position.copy(at); this.light.intensity = 26; }
  // spray along dir; drops leave splats where they land
  blood(at, dir, n = 60) {
    const drop = (v, sp, up, s) => this.p(at.x, at.y, at.z, dir.x * v + rnd(-sp, sp), dir.y * v + rnd(-.6, up), dir.z * v + rnd(-sp, sp), { l: rnd(.7, 1.4), s, s1: s * .7, c: [rnd(.2, .36), .012, .012], g: 13, d: .7, bl: 1 });
    for (let i = 0; i < n; i++) drop(rnd(1, 8), 1.9, 3.4, rnd(.035, .13));
    for (let i = 0; i < n * .3; i++) { const v = rnd(3, 9); drop(v, .5, 2.4, rnd(.05, .12)); } // tight jet
    for (let i = 0; i < 5 + n / 14; i++) this.p(at.x, at.y, at.z, dir.x * 1.6 + rnd(-.9, .9), rnd(-.1, .7), dir.z * 1.6 + rnd(-.9, .9), { l: rnd(.3, .55), s: .3, s1: rnd(.7, 1.1), c: [.3, .025, .02], a: .5, d: 3 });
    const yaw = Math.atan2(dir.x, dir.z), k = clamp(n / 90, .5, 1.6);
    this.splats.add(at.x + dir.x * .5, at.z + dir.z * .5, rnd(1, 1.5) * k, { t: .25 }); this.splats.add(at.x + dir.x * 1.5 * k, at.z + dir.z * 1.5 * k, rnd(.6, .9) * k, { yaw, stretch: rnd(2, 3), t: .2 });
  }
  // the bite: blood bursts out every way at once, with a red cloud, long streaks and a ring of splashes on the ground
  burst(at, k = 1) {
    const dark = () => [rnd(.24, .42), .012, .012];
    for (let i = 0; i < 380 * k; i++) { const a = rnd(6.28), v = rnd(1.5, 9) * k; this.p(at.x, at.y + rnd(-.2, .2), at.z, Math.cos(a) * v, rnd(-1.5, 7.5) * k, Math.sin(a) * v, { l: rnd(.8, 1.6), s: rnd(.05, .17) * k, s1: .05, c: dark(), g: 13, d: .7, bl: 1 }); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + rnd(-.25, .25), v = rnd(5, 9) * k, up = rnd(2, 6.5); for (let j = 0; j < 14; j++) { const q = 1 - j * .045; this.p(at.x, at.y, at.z, Math.cos(a) * v * q, up * q, Math.sin(a) * v * q, { l: 1.6, s: .15 * q * k, s1: .06, c: dark(), g: 13, d: .4, bl: 1 }); } } // ropes
    for (let i = 0; i < 34; i++) { const a = rnd(6.28), v = rnd(.6, 4.5) * k; this.p(at.x, at.y, at.z, Math.cos(a) * v, rnd(-.6, 2.8), Math.sin(a) * v, { l: rnd(.35, .8), s: .35, s1: rnd(1, 1.9) * k, c: [.36, .02, .018], a: .55, d: 3 }); }
    this.late.push([.4, at.x, at.z, 2.6 * k, { pool: true, t: .6 }]); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 + rnd(-.2, .2), r = rnd(.9, 2.8) * k; this.late.push([.2 + r * .13, at.x + Math.sin(a) * r, at.z + Math.cos(a) * r, rnd(.6, 1.2) * k, { yaw: a, stretch: rnd(1.4, 2.8), t: .16 }]); /* they appear as the blood comes down */ }
  }
  gush(obj, at, t = .7) { this.gushes.push({ obj, p: obj.worldToLocal(at.clone()), t, d: V(rnd(-1, 1), 0, rnd(-1, 1)) }); } // wound keeps pumping
  drip(x, y, z) { this.p(x, y, z, rnd(-.3, .3), 0, rnd(-.3, .3), { l: 1.2, s: .08, c: [.28, .012, .012], g: 13, bl: 1 }); }
  // jagged bolt between two moving points, redrawn while it lives. Normal blending: additive vanishes on a pale sky.
  bolt(from, to, o = {}) {
    const n = o.n ?? 22, g = new T.BufferGeometry(), N = n * 18 * (o.forks ? 3 : 1), pos = new Float32Array(N * 3), col = new Float32Array(N * 4); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4));
    this.boltMat ||= new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false }); const m = new T.Mesh(g, this.boltMat); m.frustumCulled = false; m.renderOrder = 4; this.scene.add(m);
    this.bolts.push({ m, pos, col, n, from, to, t: 0, T: o.t ?? .4, w: o.w ?? .3, amp: o.amp ?? 1.1, forks: o.forks, next: 0, hold: o.hold ?? .045, cols: o.cols || [[.1, .38, 1], [.88, .96, 1]] });
  }
  drawBolt(b, cam) {
    const A = b.from(), B = b.to(), f = clamp((b.T - b.t) / (b.T * .5)); let v = 0; const d = V(), sd = V(), eye = V();
    const put = (p, c, a) => { b.pos.set([p.x, p.y, p.z], v * 3); b.col.set([c[0], c[1], c[2], a * f], v * 4); v++; };
    const path = (P, Q, amp, w) => { const L = [P.clone()]; for (let i = 1; i < b.n; i++) { const u = i / b.n, e = amp * Math.min(1, Math.min(u, 1 - u) * 5); L.push(P.clone().lerp(Q, u).add(V(rnd(-e, e), rnd(-e, e) * .4, rnd(-e, e)))); } L.push(Q.clone());
      for (const [k, c, a] of [[1.5, b.cols[0], .16], [.62, b.cols[0], .5], [.2, b.cols[1], 1]]) for (let i = 0; i < b.n; i++) { const p = L[i], q = L[i + 1]; d.subVectors(q, p); eye.subVectors(cam.position, p); sd.crossVectors(d, eye).setLength(w * k * .5); const p1 = p.clone().add(sd), p2 = p.clone().sub(sd), q1 = q.clone().add(sd), q2 = q.clone().sub(sd); for (const z of [p1, p2, q1, p2, q2, q1]) put(z, c, a); } return L; };
    const L = path(A, B, b.amp, b.w); if (b.forks) for (const u of [.35, .6]) { const s = L[b.n * u | 0]; path(s, s.clone().add(V(rnd(-6, 6), rnd(-7, -3), rnd(-6, 6))), .5, b.w * .45); }
    b.m.geometry.attributes.position.needsUpdate = b.m.geometry.attributes.color.needsUpdate = true;
  }
  updateBolts(dt, cam) { this.boltLight.intensity *= Math.exp(-7 * dt); this.bolts = this.bolts.filter(b => { b.t += dt; if (b.t >= b.T) { this.scene.remove(b.m); b.m.geometry.dispose(); return false; } if (b.t >= b.next) { this.drawBolt(b, cam); b.next = b.t + b.hold; } return true; }); }
  // standing water: `wet` is how deep it is (0 on dry ground). Dust becomes spray, and blood lies on the surface.
  flood(y) { this.wet = y; this.splats.lift = y; }
  spray(x, z, n = 8, sp = 1.5) { this.onSplash?.(x, z, Math.min(1.4, .3 + n * .03)); for (let i = 0; i < n * 1.4; i++) { const k = rnd(6.28), v = rnd(.2, 1) * sp; this.p(x + Math.cos(k) * .15, this.wet + .03, z + Math.sin(k) * .15, Math.cos(k) * v * .7, rnd(.8, 1.7) * Math.sqrt(sp) * 1.35, Math.sin(k) * v * .7, { l: rnd(.35, .8), s: rnd(.025, .07), s1: .02, c: [.34, .4, .45], a: .75, g: 11, d: .5 }); } }
  dust(x, z, n = 8, sp = 1.5, s = .5, a = .35) { if (this.wet) return this.spray(x, z, n, sp); for (let i = 0; i < n; i++) { const k = rnd(6.28), v = rnd(.3, 1) * sp; this.p(x + Math.cos(k) * .15, rnd(.05, .2), z + Math.sin(k) * .15, Math.cos(k) * v, rnd(.2, .9), Math.sin(k) * v, { l: rnd(.4, 1.1), s: s * .5, s1: s * rnd(1.3, 2.2), c: [.5, .45, .38], a, d: 2.6 }); } }
  // the floor bursts: a crater, slabs of paving and rubble thrown high, a skirt and a column of dust. Big pieces come to rest and lie about for a while.
  smash(x, z, R, pow = 1, keep) {
    this.craters.add(x, z, R, keep); this.splats.cut(x, z, R * .9); for (const d of this.D) if (d.rest && Math.hypot(d.p.x - x, d.p.z - z) < R) d.rest = false; // what lay here goes with it
    const chunk = (s, out, up, l) => { const d = this.D[this.di = (this.di + 1) % this.D.length], a = rnd(6.28), r = R * rnd(.15, .85); d.l = l; d.big = s > .11; d.rest = false; d.p.set(x + Math.cos(a) * r, .15, z + Math.sin(a) * r); d.v.set(Math.cos(a) * out, up, Math.sin(a) * out); d.w.set(rnd(-11, 11), rnd(-11, 11), rnd(-11, 11)); d.s = s; d.k.set(rnd(.8, 1.3), d.big ? rnd(.4, .75) : rnd(.6, 1), rnd(.7, 1.1)); };
    for (let i = 0; i < 15 * pow; i++) chunk(rnd(.12, .3) * Math.sqrt(R / 2), rnd(1.2, 5.5), rnd(5, 10.5) * Math.sqrt(pow), rnd(9, 15));
    for (let i = 0; i < 38 * pow; i++) chunk(rnd(.03, .1), rnd(1, 7.5), rnd(3.5, 12) * Math.sqrt(pow), rnd(2, 5));
    for (let i = 0; i < 34; i++) { const a = i / 34 * 6.28 + rnd(-.1, .1), v = rnd(5, 9) * Math.sqrt(R / 2); this.p(x + Math.cos(a) * R * .5, rnd(.1, .3), z + Math.sin(a) * R * .5, Math.cos(a) * v, rnd(.3, 1.4), Math.sin(a) * v, { l: rnd(.5, .95), s: .45, s1: rnd(1, 1.7), c: [.5, .44, .36], a: .42, d: 3.2 }); }
    for (let i = 0; i < 22; i++) { const a = rnd(6.28), r = Math.sqrt(Math.random()) * R * .6; this.p(x + Math.cos(a) * r, .2, z + Math.sin(a) * r, Math.cos(a) * rnd(.2, 1.2), rnd(3, 9), Math.sin(a) * rnd(.2, 1.2), { l: rnd(.4, .8), s: .3, s1: rnd(.8, 1.4), c: [.42, .36, .29], a: .45, d: 3 }); }
    for (let i = 0; i < 60; i++) { const a = rnd(6.28), v = rnd(1, 7); this.p(x, .2, z, Math.cos(a) * v, rnd(3, 11), Math.sin(a) * v, { l: rnd(.6, 1.3), s: rnd(.03, .07), c: [.3, .25, .2], g: 16, d: .3 }); } // grit
  }
  rocks(x, z, n = 16, pow = 6) { for (let i = 0; i < n; i++) { const d = this.D[this.di = (this.di + 1) % this.D.length], a = rnd(6.28), v = rnd(.2, .8) * pow; d.l = rnd(1.5, 2.6); d.p.set(x + Math.cos(a) * .6, .1, z + Math.sin(a) * .6); d.v.set(Math.cos(a) * v, rnd(.5, 1.2) * pow, Math.sin(a) * v); d.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); d.s = rnd(.04, .15); d.k.set(1, 1, 1); d.big = d.rest = false; } }
  // ground warning that fills as the blow approaches
  decal(getPos, r, t, red) {
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, f: { value: 1 }, c: { value: new T.Color().setRGB(...(red ? [.9, .03, .03] : [.95, .36, .05])) } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform float k,f; uniform vec3 c; void main(){ float d=length(v); if(d>1.)discard; float a=smoothstep(.93,.97,d)*.8+smoothstep(k,k-.25,d)*.34+.08; gl_FragColor=vec4(c,a*f); }' }));
    m.rotation.x = -Math.PI / 2; m.scale.set(r, r, 1); m.position.y = .035 + this.wet; m.renderOrder = 1; this.scene.add(m); const d = { m, getPos, t: 0, T: t, dead: false }; this.decals.push(d); return d;
  }
  // cone warning in front of getPos(), pointing along getYaw(); red because a shield does not stop it
  cone(getPos, getYaw, r, half, t) {
    const m = new T.Mesh(this.coneGeo ||= new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { k: { value: 0 }, f: { value: 1 }, h: { value: half } }, vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform float k,f,h; void main(){ float d=length(v), a=abs(atan(v.x,v.y)); if(d>1.||a>h)discard; float edge=max(smoothstep(.955,.98,d),smoothstep(h-.035/max(d,.12),h-.015/max(d,.12),a)); gl_FragColor=vec4(.85,.05,.03,(edge*.8+smoothstep(k,k-.2,d)*.34+.1)*f); }' }));
    m.scale.set(r, 1, r); m.position.y = .037; m.renderOrder = 1; this.scene.add(m); const d = { m, getPos, getYaw, t: 0, T: t, dead: false }; this.decals.push(d); return d;
  }
  // expanding shockwave; onHit(ring) is asked once per step
  ring(x, z, o) {
    const g = o.arc ? new T.CylinderGeometry(1, 1, 1, 28, 1, true, o.arc[0] - o.arc[1], o.arc[1] * 2) : new T.CylinderGeometry(1.0, 1.0, 1, 72, 1, true); g.translate(0, .5, 0);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { f: { value: 1 } }, vertexShader: 'varying float y; varying float a; void main(){ y=position.y; a=atan(position.z,position.x); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y,a; uniform float f; void main(){ float n=.6+.4*sin(a*31.)*sin(a*17.+2.); float e=(1.-y)*(1.-y)*n; gl_FragColor=vec4(mix(vec3(.62,.54,.44),vec3(.95,.45,.2),smoothstep(.5,0.,y)*.7),e*f); }' }));
    m.position.set(x, .02, z); this.scene.add(m); this.rings.push({ m, x, z, r: o.r0 ?? 1.4, R: o.R, v: o.v, hit: o.hit, done: false, h: o.h ?? .7, arc: o.arc });
  }
  step(h) { // gameplay-relevant part
    for (const r of this.rings) { r.r += r.v * h; if (r.hit && !r.done) r.hit(r); }
  }
  update(h) {
    this.light.intensity *= Math.exp(-16 * h); this.late = this.late.filter(q => (q[0] -= h) > 0 || (this.splats.add(...q.slice(1)), false)); this.splats.update(h);
    for (const s of this.scraps) if (!s.rest) { s.v.y -= 18 * h; s.g.position.addScaledVector(s.v, h); s.g.rotation.x += s.w.x * h; s.g.rotation.y += s.w.y * h; s.g.rotation.z += s.w.z * h; if (s.g.position.y < s.y) { s.g.position.y = s.y; if (Math.abs(s.v.y) > 1.2) sfx.clink(); else if (s.v.length() < 1) s.rest = true; s.v.y *= -.38; s.v.x *= .6; s.v.z *= .6; s.w.multiplyScalar(.5); } }
    this.gushes = this.gushes.filter(q => { q.t -= h; const p = q.p.clone().applyMatrix4(q.obj.matrixWorld), v = 1.6 + Math.sin(q.t * 26) * 1.1; if (h > .004) for (let i = 0; i < 2; i++) this.p(p.x, p.y, p.z, q.d.x * v + rnd(-.5, .5), rnd(.4, 2), q.d.z * v + rnd(-.5, .5), { l: 1.2, s: rnd(.05, .12), c: [.28, .012, .012], g: 13, d: .5, bl: 1 }); return q.t > 0; });
    this.rings = this.rings.filter(r => { const f = clamp((r.R - r.r) / (r.R * .35)); r.m.scale.set(r.r, r.h * (.5 + f * .5), r.r); r.m.material.uniforms.f.value = f; if (h > 0) for (let i = 0; i < 5; i++) { const a = r.arc ? Math.PI / 2 - r.arc[0] + rnd(-r.arc[1], r.arc[1]) : rnd(6.28); this.p(r.x + Math.cos(a) * r.r, .1, r.z + Math.sin(a) * r.r, Math.cos(a) * r.v * .3, rnd(.5, 2), Math.sin(a) * r.v * .3, { l: rnd(.3, .7), s: .25, s1: .8, c: [.52, .46, .38], a: .4 * f, d: 3 }); } if (r.r >= r.R) { this.scene.remove(r.m); r.m.geometry.dispose(); return false; } return true; });
    this.decals = this.decals.filter(d => { d.t += h; const p = d.getPos(); d.m.position.x = p.x; d.m.position.z = p.z; if (d.getYaw) d.m.rotation.y = d.getYaw(); d.m.material.uniforms.k.value = clamp(d.t / d.T) * 1.2; const f = d.dead ? 0 : clamp((d.T + .12 - d.t) / .12); d.m.material.uniforms.f.value = Math.min(f, clamp(d.t / .15)); if (d.dead || d.t > d.T + .12) { this.scene.remove(d.m); return false; } return true; });
    let gy = 0; for (let i = 0; i < this.N; i++) { const q = this.P[i]; if (q.l <= 0) { this.sz[i] = 0; this.col[i * 4 + 3] = 0; continue; } q.l -= h; const e = Math.exp(-q.d * h); q.vx *= e; q.vz *= e; q.vy = q.vy * e - q.g * h; q.x += q.vx * h; q.y += q.vy * h; q.z += q.vz * h; if (q.y < .03 + this.wet && q.y < .03 + (gy = this.wet || ground.at(q.x, q.z))) { q.y = .03 + gy; if (q.bl) { q.l = 0; if (Math.random() < .4) this.splats.add(q.x, q.z, q.s * rnd(2, 5), { yaw: Math.atan2(q.vx, q.vz), stretch: 1 + Math.min(1.6, Math.hypot(q.vx, q.vz) * .3), t: .06 }); continue; } if (q.b) q.vy *= -.45; else if (q.g) { q.vx = q.vz = q.vy = 0; } }
      const k = clamp(q.l / q.L); this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z; this.col.set([q.c[0], q.c[1], q.c[2], q.a * Math.min(1, k * 2)], i * 4); this.sz[i] = lerp(q.s1, q.s, k); }
    for (const k of ['position', 'col', 'sz']) this.g.attributes[k].needsUpdate = true;
    this.craters.update(h);
    this.D.forEach((d, i) => { if (d.l > 0) { d.l -= h; if (d.rest) { /* lies where it fell */ } else { d.v.y -= 20 * h; d.p.addScaledVector(d.v, h); const low = d.s * d.k.y * .6 + (d.p.y < .3 ? ground.at(d.p.x, d.p.z) : 0); if (d.p.y < low) { d.p.y = low; if (d.big && d.v.y < -3) { this.dust(d.p.x, d.p.z, 3, 1.6, .35, .35); } if (d.big && Math.abs(d.v.y) < 1.6) { d.rest = true; d.r.x = Math.round(d.r.x / Math.PI) * Math.PI + rnd(-.12, .12); d.r.z = Math.round(d.r.z / Math.PI) * Math.PI + rnd(-.12, .12); } d.v.y *= -.38; d.v.x *= .6; d.v.z *= .6; d.w.multiplyScalar(.55); } if (!d.rest) { d.r.x += d.w.x * h; d.r.y += d.w.y * h; d.r.z += d.w.z * h; } } } this.o.position.copy(d.p); this.o.rotation.copy(d.r); this.o.scale.copy(d.k).multiplyScalar(d.l > 0 ? d.s * Math.min(1, d.l * 3) : 0); this.o.updateMatrix(); this.dm.setMatrixAt(i, this.o.matrix); }); this.dm.instanceMatrix.needsUpdate = true;
  }
  clear() { for (const d of this.decals) d.dead = true; for (const r of this.rings) { r.done = true; } }
  // a piece of armour breaks off, bounces and stays where it lands
  scrap(meshes, dir, pow = 1, up = rnd(3, 5), rest = .09) {
    const g = new T.Group(), c = meshes[0].getWorldPosition(V()); g.position.copy(c); this.scene.add(g);
    for (const m of meshes) { const q = new T.Mesh(m.geometry.clone(), m.material); q.applyMatrix4(m.matrixWorld); q.position.sub(c); q.castShadow = true; g.add(q); m.visible = false; }
    this.scraps.push({ g, v: V((dir.x * 3 + rnd(-1.5, 1.5)) * pow, up, (dir.z * 3 + rnd(-1.5, 1.5)) * pow), y: rest, w: V(rnd(-11, 11), rnd(-11, 11), rnd(-11, 11)), rest: false });
  }
  wash() { for (const s of this.scraps) { this.scene.remove(s.g); s.g.children.forEach(m => m.geometry.dispose()); } this.scraps = []; this.splats.clear(); for (const b of this.bolts) b.t = b.T; this.boltLight.intensity = 0; this.gushes = []; this.late = []; this.craters.wash(); for (const d of this.D) d.l = 0; for (const q of this.P) q.l = 0; }
}
