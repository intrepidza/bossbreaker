// The drowned: ripples under your feet, fingertips, then a clutch of dead hands that take hold of whoever is still standing there.
import * as T from 'three';
import { V, rnd, clamp, lerp, smooth, damp } from './rig.js';
import { WATER } from './crypt.js';
import { Sheet, no, mix } from './mouth.js';
import { Circles } from './circles.js';
import { sfx } from './audio.js';

export const DROWNED = { r: 1.25, warn: .95, up: .7 }; // radius of a patch, seconds of ripples before they come, seconds they stay up groping (and can still take hold)
const TAU = Math.PI * 2, C = h => new T.Color(h), MAX = 120, HUE = { skin: C(0x8d9a8c), low: C(0x3f4f4a), bruise: C(0x4b4456), nail: C(0x171a18), bone: C(0xb9b59c) };
const flesh = q => { const k = mix(HUE.low, HUE.skin, smooth(clamp((q[1] + .1) * 1.5))); mix(k, HUE.bruise, smooth(clamp((no(q[0] * 26 + 5, q[1] * 14, q[2] * 26) - .52) * 5)) * .7, k); return k.multiplyScalar(.75 + .45 * no(q[0] * 120, q[1] * 70, q[2] * 120)); };
// one arm from below the elbow, palm to +Z. grip 0: fingers spread and reaching, 1: a fist closing on something
function arm(grip) {
  const S = new Sheet(); S.grid(10, 14, (u, v) => { const a = u * TAU, y = lerp(-.55, .64, v), w = clamp((y + .55) / 1.19), r = lerp(.056, .03, smooth(w)) * (1 + .22 * Math.exp(-(((w - .3) / .2) ** 2))) + .006 * Math.exp(-(((w - .97) / .05) ** 2)), c = Math.cos(a), s = Math.sin(a); return [c * r * 1.08, y, s * r * .86 + .05 * Math.sin(w * Math.PI) * -1 - (s < -.2 && w > .5 ? .003 * Math.sin(c * 9) : 0)]; }, (u, v, q) => flesh(q), true);
  S.grid(12, 8, (u, v) => { const a = u * TAU, y = lerp(.6, .8, v), k = smooth(clamp(v * 1.6)), end = Math.sqrt(Math.max(.04, 1 - Math.max(0, (v - .8) / .2) ** 2)), c = Math.cos(a), s = Math.sin(a); return [c * lerp(.031, .058, k) * end, y, s * .021 * end + (s > 0 ? -.006 * k * (1 - c * c) : .003 * Math.cos(c * 14))]; }, (u, v, q) => flesh(q), true);
  const finger = (bx, by, len, r, fan, bend, yaw) => S.grid(6, 9, (u, v) => { const a = u * TAU, s = v * len, k = bend / len, th = k * s, y = Math.sin(th) / k, z = (1 - Math.cos(th)) / k, rr = r * (1 - .38 * v) * (1 + .2 * Math.max(Math.exp(-(((v - .38) / .07) ** 2)), Math.exp(-(((v - .7) / .06) ** 2)))) * (v > .95 ? .45 : 1), c = Math.cos(a) * rr, n = Math.sin(a) * rr, x = c + fan * v * (1 - grip * .8), yy = y - n * Math.sin(th), zz = z + n * Math.cos(th); return [bx + x * Math.cos(yaw) + zz * Math.sin(yaw), by + yy, zz * Math.cos(yaw) - x * Math.sin(yaw)]; }, (u, v, q) => v > .84 && Math.sin(u * TAU) < .1 ? HUE.nail.clone() : mix(flesh(q), HUE.bone, .25 * v), true);
  for (let k = 0; k < 4; k++) finger((k - 1.5) * .029, .785 - Math.abs(k - 1.4) * .008, [.155, .18, .17, .135][k], .0125, (k - 1.5) * .034, lerp(.45 + k * .1, 2.7, grip), 0);
  finger(.05, .675, .13, .0145, .07, lerp(.3, 1.9, grip), -.75); return S;
}
export class Drowned {
  constructor(g) {
    this.g = g; this.L = []; this.o = new T.Object3D(); this.o.rotation.order = 'YXZ'; const open = arm(0), shut = arm(1), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, side: T.DoubleSide }), geo = open.mesh(mat).geometry; geo.setAttribute('curl', new T.Float32BufferAttribute(shut.p.map((x, i) => x - open.p[i]), 3)); this.ga = new T.InstancedBufferAttribute(new Float32Array(MAX), 1); this.ga.setUsage(T.DynamicDrawUsage); geo.setAttribute('grip', this.ga);
    mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 curl; attribute float grip;').replace('#include <begin_vertex>', 'vec3 transformed = position + curl * grip;'); };
    this.m = new T.InstancedMesh(geo, mat, MAX); this.m.castShadow = true; this.m.frustumCulled = false; this.m.count = 0; g.scene.add(this.m); this.marks = new Circles(g.scene, 24, WATER + .042);
  }
  show(on) { this.m.visible = this.marks.on = on; this.marks.mesh.visible = false; }
  open(x, z, late = 0) { if (this.L.length > 60) return; const d = Math.hypot(x, z), k = d > 15.2 ? 15.2 / d : 1, n = 8; this.L.push({ x: x * k, z: z * k, t: -late, a: 0, end: DROWNED.warn + DROWNED.up, bub: 0, arms: Array.from({ length: n }, (_, i) => ({ a: (i + rnd(-.3, .3)) / n * TAU, r: i % 2 ? rnd(.75, 1.05) : rnd(.3, .6), s: rnd(.95, 1.35), ph: rnd(6), d: rnd(0, .1), tw: rnd(-.5, .5), g: rnd(0, .3) })) }); }
  cancel() { for (const q of this.L) if (!q.held) q.end = Math.min(q.end, Math.max(0, q.t)), q.off = true; const P = this.g.player; if (P.state === 'snared' && this.g.mode !== 'replay') P.unsnare(); }
  clear() { this.L = []; this.m.count = 0; this.marks.set([]); }
  update(h) {
    const g = this.g, P = g.player, W = DROWNED.warn; for (const q of this.L) {
      const was = q.t; q.t += h; if (q.t < 0) continue; if (was <= 0) sfx.burble();
      if (!q.off && q.t < W && (q.bub -= h) < 0) { q.bub = lerp(.2, .08, q.t / W); const a = rnd(TAU), r = Math.sqrt(Math.random()) * DROWNED.r; g.boss.crypt?.ripple(q.x + Math.sin(a) * r, q.z + Math.cos(a) * r, .28 + q.t * .3); g.fx.p(q.x + Math.sin(a) * r, WATER + .03, q.z + Math.cos(a) * r, 0, rnd(.5, 1.3), 0, { l: .3, s: .035, s1: .01, c: [.55, .65, .68], a: .7, d: 1 }); }
      if (!q.off && was < W && q.t >= W) { sfx.grasp(); g.fx.spray(q.x, q.z, 22, 4); g.shake(.2); }
      if (!q.off && !q.held && q.t > W + .04 && q.t < q.end && g.mode === 'play' && P.pos.y < .8 && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < DROWNED.r && P.take({ x: q.x, z: q.z, grab: 'hands' }) === 'grab') { q.held = true; q.grip = 0; }
      if (g.mode === 'replay' && P.state === 'snared' && !q.off && !q.held && q.t > W && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < DROWNED.r + .1 && !this.L.some(o => o.held)) { q.held = true; q.grip = 0; } // in a replay nobody is caught again: they close on him where they did
      if (q.held) { q.grip = damp(q.grip, 1, 14, h); if (P.state !== 'snared') { q.held = false; q.end = q.t; q.off = true; g.fx.spray(q.x, q.z, 14, 3); } else q.end = q.t + .1; }
    }
    this.L = this.L.filter(q => q.t < q.end + .5);
  }
  draw() {
    const o = this.o, P = this.g.player, W = DROWNED.warn, tm = this.g.time; let n = 0; const M = []; for (const q of this.L) { if (q.t < 0) continue;
      const out = clamp((q.t - q.end) / .4); M.push({ x: q.x, z: q.z, r: DROWNED.r, k: clamp(q.t / W), a: (q.off || q.held ? 1 - clamp(out * 2) : 1 - out) * Math.min(1, q.t * 7) * (q.held ? .25 : 1) });
      for (const m of q.arms) { if (n >= MAX) break; const t = q.t - m.d, up = q.t < W && q.off ? 0 : t < W ? .3 * smooth((t - W + .4) / .35) : lerp(.3, 1, smooth((t - W) / .13)), rise = up * (1 - smooth(out)), k = q.held ? q.grip : 0, cx = lerp(q.x, P.pos.x, k), cz = lerp(q.z, P.pos.z, k), r = lerp(m.r, .3 + (m.r > .7 ? .08 : 0), k), a = m.a, sway = Math.sin(tm * (k ? 13 : 5) + m.ph) * (k ? .07 : .16);
        o.position.set(cx + Math.sin(a) * r, lerp(-1.15, -.12 + (m.r > .7 ? -.1 : .08), rise) * m.s, cz + Math.cos(a) * r); o.rotation.set(lerp(.12 + m.r * .3, .2, k) + sway, a + Math.PI + m.tw * (1 - k), Math.sin(tm * 4.1 + m.ph * 2) * .12); o.scale.setScalar(m.s); o.updateMatrix(); this.m.setMatrixAt(n, o.matrix); this.ga.setX(n, clamp(Math.max(k, m.g + .22 * Math.sin(tm * 7 + m.ph * 3) + (t > W ? .45 * smooth((t - W - .1) / .2) : 0)))); n++; } }
    this.m.count = n; this.m.instanceMatrix.needsUpdate = this.ga.needsUpdate = true; this.marks.set(M);
  }
}
