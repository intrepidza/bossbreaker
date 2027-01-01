// Mother Veyra's falling bells: evenly spaced red circles on the water, a bell out of the dark for each one, and bronze shards when it bursts.
import * as T from 'three';
import { V, rnd, clamp, smooth } from './rig.js';
import { WATER } from './crypt.js';
import { sfx } from './audio.js';
import { Circles } from './circles.js';

export const FALL = { gap: 4.3, r: 1.5, warn: 2.05, edge: 15.6 }; // metres between centres, radius of each circle, seconds from its strike to the blow, how far out they reach
const MAX = 60, SHARDS = 420, SKY = 17, DROP = .55;
export class Bellfall {
  constructor(g, geo, mat) {
    this.g = g; this.list = []; this.o = new T.Object3D(); const s = g.scene;
    this.bells = new T.InstancedMesh(geo, mat, MAX); this.bells.castShadow = true; this.bells.frustumCulled = false; s.add(this.bells);
    this.marks = new Circles(s, MAX, WATER + .04);
    this.sm = new T.InstancedMesh(new T.CylinderGeometry(.2, .27, .24, 3, 1, true, 0, 1.15).translate(0, 0, -.22), new T.MeshStandardMaterial({ color: 0x8a6430, metalness: .6, roughness: .42, side: T.DoubleSide }), SHARDS); this.sm.castShadow = true; this.sm.frustumCulled = false; s.add(this.sm); this.S = Array.from({ length: SHARDS }, () => ({ l: 0, p: V(), v: V(), r: new T.Euler(), w: V(), s: 1 })); this.si = 0; this.clear();
  }
  show(on) { this.bells.visible = this.sm.visible = this.marks.on = on; this.marks.mesh.visible = false; }
  // where they will fall: a honeycomb laid over the whole floor with one cell on the knight, dealt out in three interleaved thirds so neighbours never fall together
  plan(P, her) {
    const turn = rnd(Math.PI / 3), a = V(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(FALL.gap), b = V(Math.sin(turn + Math.PI / 3), 0, Math.cos(turn + Math.PI / 3)).multiplyScalar(FALL.gap), ox = P.pos.x + P.vel.x * .2, oz = P.pos.z + P.vel.z * .2, first = Math.random() * 3 | 0; this.cells = [];
    for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const x = ox + a.x * i + b.x * j, z = oz + a.z * i + b.z * j; if (Math.hypot(x, z) > FALL.edge || Math.hypot(x - her.x, z - her.z) < .9) continue; this.cells.push({ x, z, third: (((i - j + first) % 3) + 3) % 3 }); }
  }
  strike(n) { for (const c of this.cells || []) if (c.third === n) this.drop(c.x, c.z, FALL.warn + rnd(.14), rnd(6.28), rnd(-.14, .14)); }
  drop(x, z, land, spin, tilt, lone = false) { if (this.list.length < MAX) this.list.push({ x, z, t: 0, land, a: 0, spin, tilt, lone }); } // lone: one by itself, in her second stage
  get raining() { return this.list.some(q => !q.lone); }
  cancel() { for (const q of this.list) q.off = true; } // she was broken off: what has not fallen yet never will
  clear() { this.list = []; this.cells = null; for (const q of this.S) q.l = 0; this.draw(); }
  update(h, hit) {
    let crash = 0, lone = 0; for (const q of this.list) { q.t += h; q.a = q.off ? q.a - h * 5 : Math.min(1, q.t * 6); if (!q.off && q.t >= q.land) { q.gone = true; q.lone ? lone++ : crash++; this.burst(q.x, q.z); hit(q.x, q.z, FALL.r, q.lone); } } this.list = this.list.filter(q => !q.gone && q.a > 0);
    if (crash) { const g = this.g; g.shake(.3 + Math.min(.35, crash * .06)); sfx.shatter(rnd(.85, 1.2), Math.min(1, .55 + crash * .1)); } else if (lone) { this.g.shake(.08); sfx.shatter(rnd(.85, 1.2), .38); /* one a second: quieter, or it drowns the rest */ }
    for (const s of this.S) if (s.l > 0) { s.l -= h; const deep = s.p.y < WATER; s.v.y -= (deep ? 3 : 17) * h; if (deep) s.v.multiplyScalar(Math.exp(-6 * h)); s.p.addScaledVector(s.v, h); s.r.x += s.w.x * h * (deep ? .3 : 1); s.r.z += s.w.z * h * (deep ? .3 : 1); if (s.p.y < .03) { s.p.y = .03; s.v.set(0, 0, 0); s.w.set(0, 0, 0); } }
  }
  burst(x, z) {
    const { fx } = this.g; fx.spray(x, z, 26, 5.5); fx.sparks(V(x, .7, z), 9, [1, .75, .4], 6);
    for (let i = 0; i < 9; i++) { const s = this.S[this.si = (this.si + 1) % SHARDS], a = rnd(6.28), v = rnd(1.5, 5.5); s.l = rnd(2.2, 4); s.p.set(x + Math.cos(a) * .3, rnd(.3, 1), z + Math.sin(a) * .3); s.v.set(Math.cos(a) * v, rnd(2.5, 7.5), Math.sin(a) * v); s.r.set(rnd(6), rnd(6), rnd(6)); s.w.set(rnd(-13, 13), 0, rnd(-13, 13)); s.s = rnd(.55, 1.35); }
  }
  draw() {
    const o = this.o; this.marks.set(this.list.map(q => ({ x: q.x, z: q.z, r: FALL.r, k: clamp(q.t / q.land), a: q.a }))); for (let i = 0; i < MAX; i++) { const q = this.list[i]; if (!q) o.scale.setScalar(0); else { const left = q.land - q.t, u = clamp(1 - left / DROP); o.position.set(q.x, SKY - (SKY - .95) * u * u, q.z); o.rotation.set(q.tilt, q.spin, q.tilt); o.scale.setScalar(left < DROP && !q.off ? 1 : 0); } o.updateMatrix(); this.bells.setMatrixAt(i, o.matrix); } this.bells.instanceMatrix.needsUpdate = true;
    this.S.forEach((s, i) => { o.position.copy(s.p); o.rotation.copy(s.r); o.scale.setScalar(s.l > 0 ? s.s * Math.min(1, s.l * 2) : 0); o.updateMatrix(); this.sm.setMatrixAt(i, o.matrix); }); this.sm.instanceMatrix.needsUpdate = true;
  }
}
