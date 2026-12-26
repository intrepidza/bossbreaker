// The leaded glass in the windows of Orrun's hall, and what becomes of it.
import * as T from 'three';
import { V, rnd, clamp } from './rig.js';

const PER = 100; // shards from one window
export class Glass {
  // at: the windows [side, z]; o: {x, sill, top, W} how they are cut into the wall
  constructor(G, at, { x, sill, top, W }) {
    this.at = at; this.x = x; this.sill = sill; this.top = top; this.W = W; this.panes = []; let sd = 23; const R = (a, b) => { sd = sd * 16807 % 2147483647; return a + sd / 2147483647 * (b - a); }, tints = [0xc9a25a, 0xb98a52, 0xd8c090, 0x8f3a30, 0x4d6f86, 0xcbb892, 0xc9a25a];
    at.forEach(([s, z], w) => { for (let r = 0; r < 7; r++) for (const c of [-1, 1]) for (let q = 0; q < 2; q++) { if (R(0, 1) < .1) continue; /* some were gone already */ this.panes.push({ w, x: s * (x + .45), y: sill + .7 * (r * 2 + q) + .35, z: z + c * W / 4, t: tints[R(0, tints.length) | 0], k: R(.55, 1) }); } });
    const m = this.m = new T.InstancedMesh(new T.PlaneGeometry(W / 2 - .05, .66).rotateY(Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false }), this.panes.length), c = new T.Color(); this.panes.forEach((p, i) => m.setColorAt(i, c.setHex(p.t).multiplyScalar(p.k))); m.frustumCulled = false; G.add(m);
    const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-.5, -.4, 0, .5, -.3, 0, .1, .55, 0], 3)); tri.computeVertexNormals(); this.sm = new T.InstancedMesh(tri, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .12, metalness: .25, side: T.DoubleSide, transparent: true, opacity: .8, emissive: 0x6f8f9c, emissiveIntensity: .5 }), PER * at.length); this.sm.frustumCulled = false; this.sm.visible = false; G.add(this.sm); for (let i = 0; i < PER * at.length; i++) this.sm.setColorAt(i, c.setHex(tints[i % tints.length])); this.S = []; this.o = new T.Object3D(); this.restore();
  }
  middle(w) { const [s, z] = this.at[w]; return V(s * this.x, (this.sill + this.top) / 2 + .8, z); }
  restore() { this.gone = new Set(); this.S = []; this.sm.visible = false; this.lay(); }
  lay() { const o = this.o; o.rotation.set(0, 0, 0); this.panes.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.scale.setScalar(this.gone.has(p.w) ? 0 : 1); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
  // blown in by what comes through it. still: only gone, no flying glass
  break(w, still) {
    if (this.gone.has(w)) return false; this.gone.add(w); this.lay(); if (still) return true; const [s, z] = this.at[w]; for (let i = 0; i < PER; i++) { const y = rnd(this.sill, this.top + 1.6), dz = rnd(-.5, .5) * this.W, k = rnd(.4, 1); this.S.push({ i: w * PER + i, p: V(s * (this.x - .1), y, z + dz), v: V(-s * rnd(5, 17) * k, rnd(-1, 5), dz * rnd(.6, 2.4) + rnd(-1.5, 1.5)), r: V(rnd(6), rnd(6), rnd(6)), w: V(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12)), z: rnd(.12, .55), n: 0 }); } this.sm.visible = true; return true;
  }
  update(h, floor) { // floor(x, z): how high the ground is there
    if (!this.S.length) return; const o = this.o; for (const q of this.S) { if (q.n < 3) { q.v.y -= 11 * h; q.p.addScaledVector(q.v, h); q.r.addScaledVector(q.w, h); const f = floor(q.p.x, q.p.z) + .02; if (Math.abs(q.p.x) > this.x - .1) { q.p.x = Math.sign(q.p.x) * (this.x - .1); } if (q.p.y < f && q.v.y < 0) { q.p.y = f; q.n++; q.v.multiplyScalar(.42); q.v.y = q.n < 3 ? rnd(.6, 1.6) : 0; q.w.multiplyScalar(.4); if (q.n >= 3) { q.r.x = -Math.PI / 2 + rnd(-.1, .1); q.r.y = 0; } } } o.position.copy(q.p); o.rotation.set(q.r.x, q.r.y, q.r.z); o.scale.setScalar(q.z); o.updateMatrix(); this.sm.setMatrixAt(q.i, o.matrix); } this.sm.instanceMatrix.needsUpdate = true;
  }
}
