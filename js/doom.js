// Mother Veyra's end: on her knees under the great bell, the knight hurls his sword up into it, lightning comes down through the roof after the blade, and the bell breaks and falls on her.
// Times are real seconds since the killing blow. Same shape as cutscene.js (Skarn's end), so main.js can run either.
import * as T from 'three';
import { V, rnd, clamp, lerp, smooth } from './rig.js';
import { Sheet, no, mix } from './mouth.js';
import { BELL } from './bells.js';
import { sfx } from './audio.js';

const CUT = .95, WIND = 1.7, THROW = 2.3, HIT = 3.05, ZAP = 3.35, BREAK = 4.9, CRUSH = 5.85, OVER = 9.6, SOFT = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id), TAU = Math.PI * 2, UP = V(0, 1, 0), BRONZE = new T.Color(0x6e4f26), GREEN = new T.Color(0x3d5a4c), RAW = new T.Color(0xb98a4a);
// the bell again, as the pieces it breaks into: three bands, seven across, thick, with raw bright edges
function pieces(size, mat) {
  const out = [], P = BELL.length - 1, at = v => { const f = clamp(v) * P, i = Math.min(P - 1, Math.floor(f)), u = f - i; return [lerp(BELL[i][0], BELL[i + 1][0], u) * size, lerp(BELL[i][1], BELL[i + 1][1], u) * size]; }, hue = q => mix(BRONZE, GREEN, smooth(clamp((no(q[0] * 1.3, q[1], q[2] * 1.3) - .46) * 4)) * .8).multiplyScalar(.75 + .5 * no(q[0] * 9, q[1] * 9, q[2] * 9));
  for (const [v0, v1, n] of [[0, .36, 3], [.36, .68, 6], [.68, 1, 8]]) for (let k = 0; k < n; k++) {
    const S = new Sheet(), jag = (a, b, s) => (no(a * 7 + s, b * 7, k * 3 + v0 * 20) - .5), pt = (u, v, r) => { const a = (k + u + (v0 > .5 ? .4 : 0)) / n * TAU + jag(v, 1, 2) * .28 * (u < .02 || u > .98 ? 1 : 0), w = lerp(v0, v1, v) + jag(u, 2, 9) * .1 * (v < .02 && v0 > 0 || v > .98 && v1 < 1 ? 1 : 0), [R, y] = at(w); return [Math.sin(a) * R * r, y, Math.cos(a) * R * r]; };
    S.grid(9, 7, (u, v) => pt(u, v, 1), (u, v, q) => hue(q)); S.grid(9, 7, (u, v) => pt(u, v, .9), (u, v, q) => hue(q).multiplyScalar(.45)); const edge = () => RAW.clone().multiplyScalar(rnd(.7, 1.1)); for (const e of [0, 1]) { S.grid(9, 1, (u, v) => pt(u, e, lerp(1, .9, v)), edge); S.grid(7, 1, (u, v) => pt(e, u, lerp(1, .9, v)), edge); }
    const m = S.mesh(mat), g = m.geometry; g.computeBoundingBox(); const c = g.boundingBox.getCenter(V()); g.translate(-c.x, -c.y, -c.z); m.userData.c = c; m.frustumCulled = false; out.push(m); }
  return out;
}
export class Doom {
  constructor(g, onOver) { this.g = g; this.onOver = onOver; this.t = 0; this.heat = 0; this.glow = 0; this.done = new Set(); this.pos = V(); this.look = V(); this.tick = 0; this.over = false; this.at = V(.15, 8.7, -1.95); $('bars').classList.add('on'); $('hud').classList.remove('on'); $('skip').hidden = false; }
  once(k, at, f) { if (this.t >= at && !this.done.has(k)) { this.done.add(k); f(); } }
  stage() { // behind a dip to black: her under the bell, him a throw away
    const { player: P, boss: B } = this.g; B.falls.clear(); B.drowned.clear(); B.crypt.quiet(); B.pos.set(0, 0, 0); B.N.forEach((n, i) => { const u = i / (B.N.length - 1); n.p.set(lerp(.6, -4.6, u), lerp(1, .35, Math.min(1, u * 3)), lerp(0, 3.6, u)); n.o.copy(n.p); }); /* her chain lies away behind her, out of the picture */ B.vel.set(0, 0, 0); B.push.set(0, 0, 0); B.burn = B.bleed = B.shock = 0; B.rig.yaw = Math.PI; B.act('finale', .01); B.rig.resetFeet(); B.rig.blend = 1; B.cover = 0;
    P.equip('sword'); P.clip = null; P.state = 'move'; P.airborne = false; P.vy = 0; P.push.set(0, 0, 0); P.vel.set(0, 0, 0); P.burn = P.bleed = P.brace = P.guard = 0; P.blocking = P.charged = false; P.showFlask(false); P.pos.set(.5, 0, -8.4); P.rig.yaw = -.06; P.rig.resetFeet(); P.rig.blend = 1; P.trail.a = []; P.rig.apply(P.target, .001); P.cape.reset(); this.placed = true;
  }
  update(dt) {
    this.t += dt; const t = this.t, g = this.g, { player: P, boss: B, fx } = g, fade = $('fade'); if (!this.over) fade.style.opacity = t < CUT - .2 ? 0 : t < CUT ? (t - CUT + .2) / .2 : t < CUT + .3 ? 1 - (t - CUT) / .3 : 0;
    this.once('stage', CUT, () => { if (!this.placed) this.stage(); sfx.knell(.7, .5); }); if (!this.placed) return;
    this.once('wind', WIND, () => { P.act('lob', .1); this.glow = 1.1; sfx.gather(); });
    this.once('throw', THROW, () => { g.scene.attach(P.sword); this.from = P.sword.position.clone(); sfx.heavySwing(); sfx.lunge(); g.shake(.25); });
    const q = P.sword, dir = this.dir ||= V(-.04, .3, .95).normalize(), stuck = this.stuck ||= new T.Quaternion().setFromUnitVectors(UP, dir), rest = this.rest ||= this.at.clone().addScaledVector(dir, -.62);
    if (this.from && t < HIT) { const u = clamp((t - THROW) / (HIT - THROW)); q.position.lerpVectors(this.from, rest, u); q.position.y += Math.sin(u * Math.PI) * 1.3; q.quaternion.copy(stuck).multiply(this.turn ||= new T.Quaternion()); this.turn.setFromAxisAngle(V(1, 0, 0), -(1 - u) * TAU * 3); if (Math.random() < dt * 60) fx.p(q.position.x, q.position.y, q.position.z, rnd(-.5, .5), rnd(-.5, .5), rnd(-.5, .5), { l: .4, s: .06, s1: .01, c: [.35, .65, 1], a: .9 }); }
    this.once('hit', HIT, () => { q.position.copy(rest); q.quaternion.copy(stuck); sfx.parry(); sfx.knell(.62, 1.1); B.rung = 1; fx.sparks(this.at, 70, [1, .8, .45], 11); g.shake(.7); g.stop(.12); });
    if (t > ZAP && t < BREAK) { const u = (t - ZAP) / (BREAK - ZAP), hilt = () => q.localToWorld(V(0, -.12, 0)); this.heat = .1 + .9 * u ** 1.4; B.charge = this.heat; this.glow = 1.4; g.dark = Math.max(g.dark, .3); B.rung = Math.max(B.rung, .5 + .7 * u); const h = hilt(); fx.boltLight.position.copy(h).setZ(h.z - 1.5); fx.boltLight.intensity = 60 + 190 * u; this.tick -= dt;
      if (this.tick < 0) { this.tick = lerp(.28, .11, u); const a = rnd(TAU), top = V(Math.cos(a) * 2, 16.6, Math.sin(a) * 2 - .3); fx.bolt(() => top, hilt, { t: .24, w: lerp(.3, .6, u), amp: 1.1, n: 40 }); fx.sparks(h, 26, [.45, .75, 1], 9); sfx.zap(); g.shake(.3 + .4 * u); if (!this.done.has('t1') || u > .55 && !this.done.has('t2')) { this.done.add(this.done.has('t1') ? 't2' : 't1'); sfx.thunder(); } }
      if (Math.random() < dt * (10 + 40 * u)) { const on = () => { const a = rnd(TAU), v = rnd(.35, 1), i = Math.min(BELL.length - 2, v * (BELL.length - 1) | 0), R = BELL[i][0] * 5.5, y = 11.9 + BELL[i][1] * 5.4; return (p => () => p)(V(Math.sin(a) * R, y, Math.cos(a) * R)); }; fx.bolt(on(), on(), { n: 12, t: .16, w: .16, amp: .5 }); } }
    this.once('break', BREAK, () => this.shatter()); this.once('crush', CRUSH, () => this.crush()); this.fall(Math.min(dt, .05)); if (t > OVER) this.finish();
  }
  shatter() {
    const g = this.g, { boss: B, player: P, fx } = g, m = B.shell.children[0].material; B.broken = true; B.charge = 0; this.heat = 0; this.broke = 0; this.bits = (B.bits ||= pieces(5.4, m)).map(o => { const c = o.userData.c, r = Math.hypot(c.x, c.z) || .1, k = rnd(.4, 1.5); o.position.set(c.x, 11.9 + c.y, c.z); o.rotation.set(0, 0, 0); o.visible = true; g.scene.add(o); return { o, v: V(c.x / r * k * 1.3, rnd(-3, .6), c.z / r * k * 1.3), w: V(rnd(-3, 3), rnd(-1.5, 1.5), rnd(-3, 3)), n: 0 }; });
    if (P.sword.parent !== g.scene) g.scene.attach(P.sword); B.rung = 0; this.drop = P.sword.position.clone(); fx.boltLight.position.set(0, 9, -2); fx.boltLight.intensity = 700; for (let i = 0; i < 9; i++) { const a = rnd(TAU); fx.bolt(() => V(0, 9.5, 0), (p => () => p)(V(Math.cos(a) * rnd(3, 7), rnd(5, 13), Math.sin(a) * rnd(3, 7))), { n: 14, t: .35, w: .3, amp: .7 }); } fx.sparks(V(0, 9, 0), 120, [.5, .78, 1], 15); sfx.thunder(); sfx.shatter(.8, 1); sfx.knell(.6, 1.2); g.shake(1.1); this.flash = 1; B.cry();
  }
  crush() {
    const g = this.g, { boss: B, fx } = g; B.act('skewer', .05); B.behead(); B.loose.v.set(2.1, 4.4, -2.3); sfx.bellSlam(1.3); sfx.shatter(.7, 1); sfx.slam(); g.shake(1.2); g.slow(.4, .45); this.flash = Math.max(this.flash || 0, .35); fx.spray(0, 0, 190, 12); fx.spray(0, 0, 90, 6); fx.rocks(0, 0, 30, 8); fx.blood(V(0, .8, 0), V(0, .6, -.6), 120); for (const [x, z] of [[0, 0], [1.4, .8], [-1.2, 1], [.4, -1.6]]) B.crypt.ripple(x, z, 1.7); B.crypt.toll(0, 0, false);
  }
  fall(h) {
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - h * 1.1); $('flash').style.opacity = (SOFT ? .35 : .9) * this.flash ** 2; } if (!this.bits) return; this.broke += h; const g = this.g, P = g.player;
    for (const b of this.bits) { const p = b.o.position; if (b.n > 2) continue; b.v.y -= 15 * h; p.addScaledVector(b.v, h); b.o.rotation.x += b.w.x * h; b.o.rotation.y += b.w.y * h; b.o.rotation.z += b.w.z * h; const r = Math.hypot(p.x, p.z), low = lerp(1.25, .28, clamp((r - .4) / 2.2)); /* they heap up over her */ if (p.y < low && b.v.y < 0) { p.y = low; b.n++; b.v.multiplyScalar(.45); b.v.y = b.n < 3 ? rnd(1, 2.6) / b.n : 0; b.w.multiplyScalar(.4); if (b.n === 1) { g.fx.spray(p.x, p.z, 12, 4); if (Math.random() < .5) sfx.clink(); } } }
    const q = P.sword, u = clamp((this.broke - .25) / 1.25); if (u < 1) { q.position.lerpVectors(this.drop, V(1.5, .84, -3.9), u * u); q.rotation.set(Math.PI + .12 - (1 - u) * 14, .4, .1); } else if (!this.done.has('stick')) { this.done.add('stick'); q.position.set(1.5, .84, -3.9); q.rotation.set(Math.PI + .12, .4, .1); sfx.stick(); g.fx.sparks(V(1.5, .2, -3.9), 20, [.5, .78, 1], 5); g.fx.spray(1.5, -3.9, 18, 3); this.glow = .4; }
  }
  finish() { if (this.over) return; this.over = true; $('skip').hidden = true; this.onOver(); }
  skip() { if (this.over || this.t < .3) return; if (!this.placed) this.stage(); for (const k of ['stage', 'wind', 'throw', 'hit']) this.done.add(k); const P = this.g.player; this.from ||= V(); if (!this.done.has('break')) { this.done.add('break'); this.shatter(); } if (!this.done.has('crush')) { this.done.add('crush'); for (let i = 0; i < 60; i++) this.fall(1 / 60); this.crush(); } if (P.state === 'lob') { P.clip = null; P.state = 'move'; } $('fade').style.opacity = 0; this.t = Math.max(this.t, OVER - 1.4); }
  camera(cam, dt) {
    if (!this.placed) return false; const t = this.t, q = this.g.player.sword.position; let p, l, fov = 50, shot, k = 7;
    if (this.done.has('break') && t < CRUSH + .5) { shot = 4; const u = clamp((t - BREAK) / 1.4); p = V(8.6, lerp(1.5, 1.9, u), -7.6); l = V(0, lerp(6.4, 2.2, smooth(u)), 0); fov = 60; }
    else if (this.done.has('crush')) { shot = 5; const a = (t - CRUSH) * .1; p = V(4.3 - a * 2, 1.75 + a * .6, -13 + a * 1.4); l = V(.35, 1.25, -3); fov = 48; } // him, the sword and what is left of her
    else if (t < THROW + .06) { shot = 1; const u = (t - CUT) / (THROW - CUT); p = V(lerp(3.2, 2.5, u), .85, lerp(-13.2, -12.4, u)); l = V(0, lerp(3.9, 5.1, smooth(u)), 0); fov = 60; }
    else if (t < HIT + .1) { shot = 2; p = V(4.4, 3.6, -8.6); l = V(q.x, q.y, q.z); fov = 52; k = 16; }
    else { shot = 3; const u = (t - HIT) / (BREAK - HIT); p = V(3.9 - u, lerp(4.4, 3.7, u), lerp(-7.4, -8.2, u)); l = V(0, lerp(8.8, 8.3, u), 0); fov = lerp(50, 56, u); }
    if (shot !== this.shot) { this.shot = shot; this.pos.copy(p); this.look.copy(l); } else { this.pos.lerp(p, 1 - Math.exp(-k * dt)); this.look.lerp(l, 1 - Math.exp(-k * dt)); } cam.position.copy(this.pos); cam.lookAt(this.look); if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); } return true;
  }
  dispose() { const { player: P, boss: B, scene } = this.g; if (P.sword.parent !== P.rig.side[1].hand) P.rig.side[1].hand.add(P.sword); P.sword.position.set(0, 0, 0); P.sword.quaternion.identity(); P.sword.scale.set(1, 1, 1); for (const o of B.bits || []) scene.remove(o); B.broken = false; B.charge = 0; $('bars').classList.remove('on'); $('skip').hidden = true; $('fade').style.opacity = 0; $('flash').style.opacity = 0; this.over = true; }
}
