// Skarn's pack: three small hyenas. They circle, and take turns to crouch, flash orange and leap.
import * as T from 'three';
import { V, limb, ik2, segDist, rnd, clamp, lerp, damp, smooth, wrap, turn } from './rig.js';
import { fur, PILLARS, RAD } from './models.js';
import { Stains } from './blood.js';
import { detailHyena } from './detail.js';
import { sfx } from './audio.js';
import { ground } from './ground.js';

export const PUP_HP = 52; // each attack takes off its own damage
const TELL = .62, LEAP = .42, BITE = 7, BLEED = 4; // wind-up; airtime; bite damage; bleed seconds
const a = V(), b = V(), c = V(), d = V(), e = V(), pole = V(), m4 = new T.Matrix4();
class Hyena {
  constructor(g, i) {
    this.g = g; this.i = i; const M = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .95, ...o }), hide = M(0x6b4c30), dark = M(0x2a1d14), bone = M(0xe6dcc2, { roughness: .6 }), gum = M(0x7a2323);
    const add = (p, geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0, s) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); if (s) m.scale.set(...s); m.castShadow = true; p.add(m); return m; }, sph = r => new T.SphereGeometry(r, 10, 8), cone = (r, h) => new T.ConeGeometry(r, h, 5);
    this.root = new T.Group(); this.body = new T.Group(); this.head = new T.Group(); this.jaw = new T.Group(); this.root.add(this.body); g.scene.add(this.root); this.root.visible = false; this.body.rotation.order = 'YXZ'; this.pos = this.root.position;
    const B = this.body, H = this.head; add(B, sph(.2), hide, 0, .04, .2, 0, 0, [.88, 1, 1.15]); add(B, sph(.17), hide, 0, -.03, -.22, 0, 0, [.9, .95, 1.2]); add(B, sph(.165), hide, 0, 0, 0, 0, 0, [.9, .95, 1.5]);
    fur(B, { n: 230, e: [.18, .2, .3], at: [0, .03, .12], len: .11, w: .035, color: 0xb08a56, spots: 1 + i, comb: [0, -.35, -1] }); fur(B, { n: 170, e: [.16, .17, .24], at: [0, -.03, -.2], len: .1, w: .035, color: 0xa67f4d, spots: 2 + i, comb: [0, -.4, -1] });
    fur(B, { n: 90, e: [.08, .2, .42], at: [0, .06, .05], len: .2, w: .03, color: 0x33211a, comb: [0, .5, -1], lift: 1, keep: n => n.y > .5, k: 70 });
    B.add(H); H.position.set(0, .2, .46); add(B, new T.CylinderGeometry(.095, .14, .34, 8), hide, 0, .14, .36, .85); add(H, sph(.115), hide, 0, 0, .02); add(H, new T.CylinderGeometry(.045, .08, .2, 8), dark, 0, -.02, .17, Math.PI / 2 + .1);
    fur(H, { n: 80, e: [.115, .115, .12], at: [0, 0, .01], len: .08, w: .03, color: 0xa67f4d, comb: [0, -.2, -1], keep: n => n.z < .4 });
    const eyes = []; this.eye = new T.MeshBasicMaterial({ color: 0xd9a03a }); for (const s of [1, -1]) { add(H, sph(.055), hide, s * .085, .12, -.02, 0, 0, [1, 1.25, .45]); { const e = add(H, sph(.017), this.eye, s * .056, .035, .122); e.castShadow = false; eyes.push(e); } for (let k = 0; k < 3; k++) add(H, cone(.009, k ? .03 : .055), bone, s * .035, -.065, .25 - k * .045, Math.PI); }
    this.jaw.position.set(0, -.05, .07); H.add(this.jaw); add(this.jaw, new T.BoxGeometry(.075, .025, .19), dark, 0, -.015, .1); add(this.jaw, new T.BoxGeometry(.045, .01, .15), gum, 0, .002, .1); for (const s of [1, -1]) for (let k = 0; k < 3; k++) add(this.jaw, cone(.008, k ? .028 : .05), bone, s * .028, .015, .175 - k * .045);
    this.tail = new T.Group(); this.tail.position.set(0, .04, -.42); B.add(this.tail); this.tail.add(limb(.24, .025, .015, hide)); fur(this.tail, { n: 45, L: .26, r: [.03, .025], len: .12, w: .025, color: 0x33211a, comb: [0, 1, 0] });
    this.legs = [[1, .22, .5], [-1, .22, 0], [1, -.26, .08], [-1, -.26, .58]].map(([s, z, ph]) => { const o = { s, z, ph, up: new T.Group(), lo: new T.Group(), paw: new T.Group() }; o.up.add(limb(.27, .07, .045, hide)); o.lo.add(limb(.27, .042, .026, dark)); B.add(o.up, o.lo, o.paw); return o; });
    // coat over the chest, throat, haunches and upper legs, which used to be bare
    fur(B, { n: 110, e: [.13, .16, .13], at: [0, -.03, .3], len: .1, w: .032, color: 0xb8966a, comb: [0, -1, -.3], keep: n => n.z > -.1 }); for (const s of [1, -1]) fur(B, { n: 60, e: [.07, .14, .13], at: [s * .09, -.05, -.25], len: .07, w: .03, color: 0xa67f4d, spots: 2 + i, comb: [0, -1, -.4] });
    for (const L of this.legs) fur(L.up, { n: 42, L: .2, r: [.07, .05], len: .06, w: .026, color: 0xa07a4a, spots: 1 + i, comb: [0, 1, 0] });
    detailHyena(i, { body: B, head: H, jaw: this.jaw, legs: this.legs, eyes, hide, dark, bone, gum });
    for (const p of [H, this.jaw, ...this.legs.map(L => L.paw)]) p.traverse(m => { if (m.isMesh && m.material !== hide && m.material !== dark) m.castShadow = false; }); // small parts add nothing to the shadow
    this.mouth = new T.Object3D(); this.mouth.position.set(0, -.04, .22); H.add(this.mouth); this.stains = new Stains([this.root]); this.vel = V(); this.dir = V(); this.off();
  }
  off() { this.state = 'off'; this.root.visible = false; this.root.rotation.set(0, 0, 0); /* a replay can leave it tipped over */ this.p = { y: 0, pitch: 0, roll: 0, head: 0, jaw: 0, tuck: 0 }; }
  get alive() { return !['off', 'dead', 'flee'].includes(this.state); }
  spawn(ang, wait) { this.off(); this.stains.clear(); this.hp = PUP_HP; this.root.visible = true; this.pos.set(Math.cos(ang) * 23, 0, Math.sin(ang) * 23); this.yaw = Math.atan2(-this.pos.x, -this.pos.z); this.vel.set(0, 0, 0); this.vy = 0; this.phase = rnd(1); this.inside = false; this.wait = wait; this.spin = Math.random() < .5 ? 1 : -1; this.go('enter'); }
  go(s) { this.state = s; this.t = 0; this.bit = false; if (this.dec) { this.dec.dead = true; this.dec = null; } }
  update(h) {
    if (this.state === 'off') return; const { player: P, fx } = this.g, dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, D = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz), o = this.t; this.t += h; let sp = 0, dir = this.yaw, face = this.yaw, rate = 9, k = 7; const q = { y: 0, pitch: 0, roll: 0, head: 0, jaw: .15, tuck: 0 };
    switch (this.state) {
      case 'enter': sp = this.wait > 0 ? 0 : 7.5; this.wait -= h; dir = face = Math.atan2(-this.pos.x, -this.pos.z); if (Math.hypot(this.pos.x, this.pos.z) < 13) { this.inside = true; this.go('hunt'); } break;
      case 'feed': { // the knight is down: run in, then heads down and tear at him
        const f = this.spot, X = f.x - this.pos.x, Z = f.z - this.pos.z, L = Math.hypot(X, Z), there = L < (this.set ? .55 : .22); if (there && !this.set) this.ripT = rnd(.2, .6); this.set = there; sp = there ? 0 : clamp(L * 4, 1.2, 6.8); dir = there ? this.yaw : Math.atan2(X, Z); face = L > 1.2 ? dir : Math.atan2(f.bx - this.pos.x, f.bz - this.pos.z); q.jaw = .3;
        if (there) { this.ripT -= h; const u = clamp(1 - this.ripT / .32), w = this.ripT < .32 ? Math.sin(u * Math.PI) : 0; k = 12; q.y = -.13 - w * .03; q.pitch = .34 - w * .1; q.head = 1.12 - w * .42 + Math.sin(this.t * 7 + this.i) * .06; q.roll = Math.sin(this.t * 27) * .11 * w; q.jaw = w ? .12 : .35 + Math.sin(this.t * 13 + this.i * 2) * .25;
          if (this.ripT <= 0) { this.ripT = rnd(.65, 1.5); this.mouth.getWorldPosition(a); b.set(-Math.sin(this.yaw), .5, -Math.cos(this.yaw)); fx.blood(a, b.clone(), 9); this.stains.splash(a, .24, .3); P.doll?.tug(a, b.setY(0), rnd(.5, 1.1)); sfx.tear(); if (Math.random() < .3) sfx.pupGrowl(); } }
        break; }
      case 'hunt': { // orbit just outside sword reach
        const far = D > 5.5, ring = far ? 0 : clamp((D - 3.7) * .9, -1, 1); dir = far ? to : to + this.spin * (Math.PI / 2 - ring * 1.1); sp = far ? 6.6 : 3.1; face = far ? dir : lerp(0, wrap(dir - to), .55) + to; if (Math.random() < h * .25) this.spin *= -1; q.jaw = .3;
        break; }
      case 'tell': { const u = clamp(this.t / TELL); face = to; rate = u < .85 ? 10 : 0; k = 14; q.y = -.17; q.pitch = .16; q.head = -.3; q.jaw = .75; q.roll = Math.sin(this.t * 34) * .05 * u;
        if (o < .16 && this.t >= .16) { this.eyes(c); fx.p(c.x, c.y, c.z, 0, 0, 0, { l: .34, s: .75, s1: .1, c: [1, .62, .15], a: .95 }); sfx.glint(false); }
        if (this.t >= TELL) { this.dir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.leapV = clamp(D + .5, 2, 4.4) / LEAP; this.go('leap'); sfx.yip(1.1); fx.dust(this.pos.x, this.pos.z, 4, 1.5, .25); } break; }
      case 'leap': { const u = clamp(this.t / LEAP); this.vel.copy(this.dir).multiplyScalar(this.leapV * (1 - u * .3)); this.pos.y = Math.sin(u * Math.PI) * .62; k = 0; q.tuck = 1; q.pitch = lerp(-.45, .35, u); q.head = -.1; q.jaw = u < .75 ? 1.1 : .1;
        if (!this.bit && u > .15) { this.mouth.getWorldPosition(a); a.y += this.sink; b.set(P.pos.x, P.pos.y + .3, P.pos.z); c.set(P.pos.x, P.pos.y + (P.state === 'roll' ? .5 : 1.4), P.pos.z); if (segDist(a, a, b, c) < .52) {
          const r = P.take({ x: this.pos.x, z: this.pos.z, dmg: BITE, kind: 'light', small: true, bleed: BLEED }); if (r !== 'miss') { this.bit = true; sfx.snap(); if (r === 'parry') { this.vel.copy(this.dir).multiplyScalar(-6); this.hurt(PUP_HP / 2, this.dir.clone().negate()); return; } if (r === 'block') { this.vel.copy(this.dir).multiplyScalar(-4); this.go('recover'); this.t = -.35; break; } } } }
        if (u >= 1) { this.pos.y = 0; this.go('recover'); } break; }
      case 'recover': sp = 0; k = 5; face = to; rate = this.t > .35 ? 7 : 0; q.y = -.06 * (1 - clamp(this.t)); q.head = .3; if (this.t > .8) this.go('hunt'); break;
      case 'hurt': sp = 0; k = 4; q.roll = Math.sin(clamp(this.t / .4) * Math.PI) * .7 * this.spin; q.pitch = -.2; q.jaw = .8; q.y = -.08; if (this.t > .5) this.go('hunt'); break;
      case 'dead': sp = 0; k = 3.2; q.roll = this.spin * 1.5; q.y = -.33; q.head = .4; q.jaw = .5; q.tuck = .55; break;
      case 'flee': dir = face = Math.atan2(this.pos.x, this.pos.z) + Math.sin(this.i * 2) * .2; sp = 8.5; if (Math.hypot(this.pos.x, this.pos.z) > 40) return this.off(); break;
    }
    if (k) { const K = 1 - Math.exp(-k * h); this.vel.x += (Math.sin(dir) * sp - this.vel.x) * K; this.vel.z += (Math.cos(dir) * sp - this.vel.z) * K; }
    if (this.vy || (this.pos.y > 0 && this.state !== 'leap')) { this.vy -= 18 * h; this.pos.y += this.vy * h; if (this.pos.y <= 0) { this.pos.y = this.vy = 0; } }
    this.yaw = turn(this.yaw, face, rate * h); this.pos.x += this.vel.x * h; this.pos.z += this.vel.z * h; this.pose(h, q);
  }
  eyes(out) { return this.head.localToWorld(out.set(0, .04, .14)); }
  pose(h, q) {
    const p = this.p, v = Math.hypot(this.vel.x, this.vel.z), run = clamp((v - 2) / 4), stride = lerp(.75, 1.9, run), walk = !['dead', 'tell', 'hurt', 'leap'].includes(this.state) && v > .3; for (const n in q) p[n] = damp(p[n], q[n], n === 'roll' && this.state === 'dead' ? 9 : 16, h); if (walk) this.phase += v * h / stride; const ph = this.phase * 6.283, m = walk ? 1 : 0;
    this.root.rotation.y = this.yaw; this.sink = damp(this.sink || 0, -ground.at(this.pos.x, this.pos.z), 14, h); const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); this.body.position.y = .5 - this.sink + p.y + Math.cos(ph * (run > .5 ? 1 : 2)) * lerp(.012, .06, run) * m; this.body.rotation.set(p.pitch + Math.sin(ph) * .13 * run * m, 0, p.roll); this.head.rotation.set(p.head - p.pitch * .7 - Math.sin(ph) * .1 * run * m, 0, 0); this.jaw.rotation.x = p.jaw; this.tail.rotation.set(-2 - run * .6, 0, Math.sin(this.g.time * 6 + this.i) * .35);
    this.body.updateMatrix(); m4.copy(this.body.matrix).invert(); const duty = lerp(.6, .36, run), dead = this.state === 'dead';
    for (const L of this.legs) {
      const fr = L.z > 0; a.set(L.s * .1, fr ? -.03 : -.05, L.z); let y = 0, al = 0;
      if (walk) { const off = run > .5 ? (fr ? .45 : 0) + (L.s > 0 ? .08 : 0) : L.ph, u = ((this.phase + off) % 1 + 1) % 1, S = stride * duty; if (u < duty) al = S * (.5 - u / duty); else { const w = (u - duty) / (1 - duty); al = S * (-.5 + smooth(w)); y = Math.sin(w * Math.PI) * lerp(.08, .17, run); } al = clamp(al, -.36, .36); }
      { const lx = L.s * .11, lz = L.z + al + (this.state === 'tell' ? (fr ? .14 : -.04) : 0); b.set(lx, y + .03 + ground.at(this.pos.x + lx * cy + lz * sy, this.pos.z - lx * sy + lz * cy), lz).applyMatrix4(m4); } // ground target in body space
      if (p.tuck > .01) { c.set(L.s * (dead ? .13 : .1), dead ? -.4 : -.2, L.z + (fr ? .36 : -.36) * (dead ? .35 : 1)); b.lerp(c, dead ? 1 : p.tuck); }
      const end = ik2(a, b, .27, .27, pole.set(0, .1, fr ? -1 : 1), L.up, L.lo); L.paw.position.copy(end); L.paw.rotation.x = -p.pitch;
    }
    const hot = this.state === 'tell' || this.state === 'leap'; this.eye.color.setHex(dead ? 0x1a120c : hot ? 0xff7a1a : 0xd9a03a); this.root.updateMatrixWorld(true);
  }
  hurt(n, dir) {
    const g = this.g; this.hp -= n; this.pos.y = Math.max(this.pos.y, .02); const dead = this.hp <= 0; a.set(this.pos.x, .5 + this.pos.y - (this.sink || 0), this.pos.z); g.fx.blood(a, dir.clone().setY(.35), dead ? 80 : 45); this.stains.splash(a, .5, .6); sfx.flesh(dead); sfx.splat(false); g.stop(dead ? .07 : .045); g.shake(.25);
    this.vel.set(dir.x * (dead ? 7 : 5.5), 0, dir.z * (dead ? 7 : 5.5)); this.vy = dead ? 3.6 : 2.2; this.go(dead ? 'dead' : 'hurt'); sfx.pupYelp(dead);
    if (dead) { const x = this.pos.x + dir.x, z = this.pos.z + dir.z; g.fx.splats.add(x, z, 1.5, { pool: true, t: 4 }); this.g.pack.fell(); }
  }
}
export class Pack {
  constructor(g) { this.g = g; this.list = [0, 1, 2].map(i => new Hyena(g, i)); this.reset(); }
  reset() { for (const h of this.list) { h.go('off'); h.off(); } this.turn = 1; this.cool = 12; }
  get alive() { return this.list.filter(h => h.alive); }
  get ready() { return this.cool <= 0 && !this.alive.length; }
  call() { const n = PILLARS.length, s = Math.random() * n | 0; this.list.forEach((h, i) => { h.spot = null; const k = (s + Math.round(i * n / 3)) % n, p = PILLARS[k], q = PILLARS[(k + 1) % n]; h.spawn(p.a + (((q.a - p.a) % 6.2832 + 6.2832) % 6.2832) / 2, i * .3); }); this.turn = 1.2; [.5, .85, 1.1].forEach((t, i) => sfx.yipFar(t, i)); this.g.note('The pack answers'); }
  fell() { if (!this.alive.length) this.cool = 22; }
  scatter() { for (const h of this.list) if (h.alive) h.go('flee'); }
  // nearest living hyena within r of the player
  near(r) { const P = this.g.player.pos; let best = null; for (const h of this.alive) { const d = Math.hypot(h.pos.x - P.x, h.pos.z - P.z); if (d < r) { r = d; best = h; } } return best; }
  strike(p1, p2, done, dir, dmg, r = .42, up = 0) { for (const h of this.alive) if (!done.has(h)) { a.set(0, .02, .42).applyMatrix4(h.body.matrixWorld); b.set(0, 0, -.35).applyMatrix4(h.body.matrixWorld); a.y += .12 + h.sink - up; b.y += .12 + h.sink - up; /* judged as if on level ground */ if (segDist(p1, p2, a, b) < r) { done.add(h); h.hurt(dmg, dir); } } }
  update(h) {
    const { player: P, boss: B } = this.g; this.cool -= h; this.turn -= h; const L = this.alive;
    if (P.hp <= 0 && P.doll) { // each takes its own side of the body, leaving Skarn's side free
      const C = P.doll.chest, M = P.doll.pelvis, r = Math.hypot(C.x, C.z) || 1, w = (r / RAD) ** 4 * 3, D = Math.hypot(C.x - B.pos.x, C.z - B.pos.z) || 1, away = Math.atan2((C.x - B.pos.x) / D - C.x / r * w, (C.z - B.pos.z) / D - C.z / r * w);
      L.forEach((x, i) => { const n = away + (i - (L.length - 1) / 2) * 1.35, m = .55 + (i % 2 ? -.35 : .25), bx = lerp(M.x, C.x, m), bz = lerp(M.z, C.z, m); (x.spot ||= {}).x = bx + Math.sin(n) * .82; x.spot.z = bz + Math.cos(n) * .82; x.spot.bx = bx; x.spot.bz = bz; if (x.state === 'hunt' || x.state === 'tell') { x.set = false; x.go('feed'); } });
    }
    // one attacker at a time, and never on top of Skarn's own hits
    if (this.turn <= 0 && L.length && P.hp > 0 && !L.some(x => x.state === 'tell' || x.state === 'leap') && !['held', 'thrown', 'impaled', 'knock', 'stunned', 'die'].includes(P.state) && !['grab', 'throw', 'triple'].includes(B.state)) { const c = L.filter(x => x.state === 'hunt' && x.t > .5 && Math.hypot(x.pos.x - P.pos.x, x.pos.z - P.pos.z) < 5); if (c.length) { const x = c[Math.random() * c.length | 0]; x.go('tell'); sfx.pupGrowl(); this.turn = rnd(1.5, 2.3) + (3 - L.length) * .3; } }
    for (const x of this.list) { x.update(h); if (!x.alive) continue;
      for (const [q, m] of [[P, .72], [B, .45 + .75 * B.rig.S]]) { if (q === P && (x.state === 'leap' || P.hp <= 0) || q.pos.y > .6) continue; const dx = x.pos.x - q.pos.x, dz = x.pos.z - q.pos.z, D = Math.hypot(dx, dz) || .01; if (D < m) { x.pos.x += dx / D * (m - D); x.pos.z += dz / D * (m - D); } }
      for (const y of L) if (y !== x && y.alive) { const dx = x.pos.x - y.pos.x, dz = x.pos.z - y.pos.z, D = Math.hypot(dx, dz) || .01; if (D < 1) { x.pos.x += dx / D * (1 - D) * .5; x.pos.z += dz / D * (1 - D) * .5; } }
      if (x.inside) { const r = Math.hypot(x.pos.x, x.pos.z); if (r > RAD - 1) { x.pos.x *= (RAD - 1) / r; x.pos.z *= (RAD - 1) / r; } } }
  }
}
