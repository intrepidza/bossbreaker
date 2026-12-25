// Open cuts that wrap onto the body where the blade landed, plus staged injuries as health drops.
import * as T from 'three';
import { V, rnd, clamp } from './rig.js';

function cutTexture(stab) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), n = 30;
  const lens = (h, jag, col, k = 1) => { const top = [], bot = []; for (let i = 0; i <= n; i++) { const u = i / n, w = Math.pow(Math.sin(Math.PI * u), stab ? .5 : .75) * h, X = 128 + (u - .5) * 244 * k; top.push([X, 64 - w * rnd(1 - jag, 1 + jag)]); bot.unshift([X, 64 + w * rnd(1 - jag, 1 + jag)]); } x.beginPath(); [...top, ...bot].forEach(p => x.lineTo(...p)); x.closePath(); x.fillStyle = col; x.fill(); };
  lens(52, .3, 'rgba(48,3,4,.8)'); lens(38, .16, '#a8544a', .97); lens(31, .14, '#8c1512', .94); // blood, torn skin, raw flesh
  for (let i = 0; i < 60; i++) { const u = rnd(.12, .88), h = Math.sin(Math.PI * u) * 24; x.strokeStyle = Math.random() < .5 ? 'rgba(205,70,58,.6)' : 'rgba(70,8,8,.4)'; x.lineWidth = rnd(1, 2.4); x.beginPath(); const X = 6 + u * 244; x.moveTo(X, 64 - h * rnd(.4, 1)); x.lineTo(X + rnd(-8, 8), 64 + h * rnd(.4, 1)); x.stroke(); }
  lens(stab ? 17 : 11, .35, '#1c0203', .86);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const MAX = 44;
export class Wounds {
  constructor(boss) {
    this.b = boss; this.list = []; this.ray = new T.Raycaster(); this.stage = 0;
    this.mats = [0, 0, 0, 1].map(s => new T.MeshStandardMaterial({ map: cutTexture(s), transparent: true, depthWrite: false, roughness: .32, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    this.furs = boss.stains.m.filter(({ m }) => m.geometry.attributes.tip).map(({ m }) => ({ m, pos: m.geometry.attributes.position.array.slice(), tip: m.geometry.attributes.tip.array.slice() }));
  }
  // cut the fur away along a line so the wound shows
  shear(a, b, R) {
    const v = V(), d = V().subVectors(b, a), L = d.lengthSq() || 1, q = V();
    for (const { m } of this.furs) {
      const p = m.geometry.attributes.position, t = m.geometry.attributes.tip; let hit = false;
      for (let i = 0; i < p.count; i += 9) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const u = clamp(q.subVectors(v, a).dot(d) / L); if (q.copy(a).addScaledVector(d, u).distanceTo(v) > R) continue; hit = true; const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); for (let k = 0; k < 9; k++) { p.setXYZ(i + k, X, Y, Z); t.setX(i + k, 0); } }
      if (hit) p.needsUpdate = t.needsUpdate = true;
    }
  }
  // cap = [objA, offA, objB, offB, r] that was struck; line = direction of the slash in world space.
  // The cut is walked across the skin: step along it, drop back onto the surface, turn with the new
  // surface normal, repeat. So it bends round a snout or a brow instead of floating off as a flat sheet.
  cut(cap, at, line, L, W, stab = false) {
    const B = this.b, S = B.rig.S, [o1, v1, o2, v2] = cap, a = v1.clone().applyMatrix4(o1.matrixWorld), b = v2.clone().applyMatrix4(o2.matrixWorld), ab = b.clone().sub(a), u = clamp(at.clone().sub(a).dot(ab) / (ab.lengthSq() || 1)), axis = a.addScaledVector(ab, u), out = at.clone().sub(axis);
    if (o1 === B.rig.neck) { L = Math.min(L, .36); W = Math.min(W, .085); } // a head is small: keep facial cuts in proportion
    if (out.length() < .05) out.set(Math.sin(B.rig.yaw), 0, Math.cos(B.rig.yaw)); out.normalize(); L *= S; W *= S;
    const skin = [...new Set([o1, o2])].flatMap(o => o.children.filter(m => m.isMesh && m.visible && B.skins.includes(m.material) && !m.userData.noCut && !m.userData.cut));
    const shoot = (p, n, h) => { this.ray.set(p.clone().addScaledVector(n, h), n.clone().negate()); this.ray.far = h * 2.2; const q = this.ray.intersectObjects(skin, false)[0]; return q && { p: q.point, n: q.face.normal.clone().transformDirection(q.object.matrixWorld), o: q.object }; };
    const mid = shoot(axis, out, 1.4 * S); if (!mid) return; const host = mid.o.parent, N = 9, M = 6, ds = L / 2 / N, reach = .16 * S;
    const t0 = line.clone().addScaledVector(mid.n, -line.dot(mid.n)); if (t0.length() < .15) t0.set(0, 1, 0).addScaledVector(mid.n, -mid.n.y); t0.normalize();
    const walk = dir => { const path = []; let p = mid.p.clone(), n = mid.n.clone(), t = t0.clone().multiplyScalar(dir); for (let i = 0; i < N; i++) { const q = shoot(p.clone().addScaledVector(t, ds), n, reach); if (!q || q.p.distanceTo(p) > ds * 2.6) break; n = n.clone().lerp(q.n, .6).normalize(); p = q.p.clone(); t = t.clone().addScaledVector(n, -t.dot(n)).normalize(); path.push({ p, n, t: t.clone().multiplyScalar(dir) }); } return path; };
    const spine = [...walk(-1).reverse(), { p: mid.p, n: mid.n, t: t0 }, ...walk(1)]; if (spine.length < 5) return;
    const pos = [], uv = [], ix = [], K = spine.length - 1;
    spine.forEach((c, i) => { const v = V().crossVectors(c.n, c.t).normalize(); for (const side of [-1, 1]) { c[side] = []; let p = c.p, n = c.n; for (let j = 1; j <= M / 2; j++) { const q = shoot(p.clone().addScaledVector(v, side * W / M), n, reach); if (q && q.p.distanceTo(p) < W / M * 3) { p = q.p; n = n.clone().lerp(q.n, .6).normalize(); } c[side].push({ p, n }); } }
      const row = [...c[-1].reverse(), { p: c.p, n: c.n }, ...c[1]];
      row.forEach((q, j) => { const e = host.worldToLocal(q.p.clone().addScaledVector(q.n, .009 * S)); pos.push(e.x, e.y, e.z); uv.push(i / K, j / M); if (i < K && j < M) { const k = i * (M + 1) + j; ix.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } }); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new T.Mesh(g, this.mats[stab ? 3 : Math.random() * 3 | 0]); m.userData.cut = true; m.receiveShadow = true; m.renderOrder = 1; host.add(m); this.list.push(m); if (this.list.length > MAX) this.drop(this.list.shift());
    this.shear(spine[1].p, mid.p, W * .62); this.shear(mid.p, spine[K - 1].p, W * .62);
  }
  drop(w) { w.parent.remove(w); w.geometry.dispose(); }
  // lasting injuries at 80 / 60 / 40 / 20 % health; they never undo, even if a bite heals it
  update() {
    const B = this.b, J = B.injury, f = B.hp / B.hpMax, want = f <= .2 ? 4 : f <= .4 ? 3 : f <= .6 ? 2 : f <= .8 ? 1 : 0; if (this.stage >= want) return; this.stage++; const fx = B.g.fx, at = V();
    if (this.stage === 1 && J.lop) { J.lop.whole.visible = false; J.lop.torn.visible = true; J.lop.e.getWorldPosition(at); } else if (this.stage === 1) { J.ear.forEach(m => { m.scale.y *= .42; m.position.y -= .075; }); J.ear[0].getWorldPosition(at); }
    if (this.stage === 2) { J.eye.visible = false; J.socket.visible = true; J.eye.getWorldPosition(at); const f = V(Math.sin(B.rig.yaw), 0, Math.cos(B.rig.yaw)); const N = B.rig.neck, c0 = V(.05, .13, .06); this.cut([N, c0, N, c0, .2], at.clone().addScaledVector(f, .1), V(.25, 1, 0), .34, .1); }
    if (this.stage === 3) { J.ribs.visible = true; J.ribs.getWorldPosition(at); this.shear(at, at, .36 * B.rig.S); }
    if (this.stage === 4) { J.claws.forEach(m => m.visible = false); B.palm[0].getWorldPosition(at); }
    fx.blood(at, V(rnd(-.5, .5), .6, rnd(-.5, .5)), 80); fx.gush(this.stage === 4 ? B.palm[0].parent : this.stage === 3 ? B.rig.chest : B.rig.neck, at, 2); B.stains.splash(at, .5, .7);
  }
  reset() {
    this.list.forEach(w => this.drop(w)); this.list = []; const J = this.b.injury;
    if (J.lop) { J.lop.whole.visible = true; J.lop.torn.visible = false; } if (this.stage >= 1) J.ear.forEach(m => { m.scale.y /= .42; m.position.y += .075; }); J.eye.visible = true; J.socket.visible = J.ribs.visible = false; J.claws.forEach(m => m.visible = true); this.stage = 0;
    for (const { m, pos, tip } of this.furs) { const g = m.geometry; g.attributes.position.array.set(pos); g.attributes.tip.array.set(tip); g.attributes.position.needsUpdate = g.attributes.tip.needsUpdate = true; }
  }
}
