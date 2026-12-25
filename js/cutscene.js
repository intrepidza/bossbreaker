// The finish: Skarn drops to his knees, the knight runs him through, lightning finds the sword and he bursts.
// Times are real seconds since the killing blow.
import * as T from 'three';
import { V, rnd, clamp, lerp, damp, smooth } from './rig.js';
import { sfx } from './audio.js';

const CUT = .95, STAB = 2.5, LET = 3.15, ZAP = 4.0, BOOM = 5.5, OVER = 8.2;
const SOFT = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
let halo;
export class Cutscene {
  constructor(g, onOver) {
    this.g = g; this.onOver = onOver; this.t = 0; this.heat = 0; this.glow = 0; this.done = new Set(); this.pos = V(); this.look = V(); this.tick = 0; this.over = false;
    if (!halo) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(170,215,255,.85)'); r.addColorStop(.45, 'rgba(50,130,255,.4)'); r.addColorStop(1, 'rgba(20,80,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); halo.renderOrder = 6; g.scene.add(halo); }
    halo.visible = false; $('bars').classList.add('on'); $('hud').classList.remove('on'); $('skip').hidden = false;
  }
  once(k, at, f) { if (this.t >= at && !this.done.has(k)) { this.done.add(k); f(); } }
  stage() { // behind a dip to black: put both of them on their marks, inside the ring
    const { player: P, boss: B } = this.g, S = B.rig.S, r = Math.hypot(B.pos.x, B.pos.z); if (r > 8) { B.pos.x *= 8 / r; B.pos.z *= 8 / r; } B.pos.y = 0;
    let f = V(P.pos.x - B.pos.x, 0, P.pos.z - B.pos.z); this.gap = .6 * S + 1.32; const far = this.gap + 5.2; if (f.length() < .2 || f.normalize().clone().multiplyScalar(far).add(B.pos).length() > 13.5) f = V(-B.pos.x, 0, -B.pos.z).normalize(); if (!f.lengthSq()) f.set(0, 0, -1); this.f = f;
    this.s = V(f.z, 0, -f.x); if (B.pos.clone().addScaledVector(this.s, 6).length() > B.pos.clone().addScaledVector(this.s, -6).length()) this.s.negate();
    B.act('finale', .01); B.t = 1.2; B.rig.yaw = Math.atan2(f.x, f.z); B.vel.set(0, 0, 0); B.push.set(0, 0, 0); B.burn = B.bleed = 0; B.shock = 0; B.rig.resetFeet(); B.rig.blend = 1;
    P.equip('sword'); P.clip = null; P.state = 'move'; P.airborne = false; P.vy = 0; P.push.set(0, 0, 0); P.burn = P.bleed = P.brace = 0; P.guard = 0; P.blocking = false; P.charged = false; P.showFlask(false); P.pos.copy(B.pos).addScaledVector(f, far); P.rig.yaw = Math.atan2(-f.x, -f.z); P.vel.copy(f).multiplyScalar(-4); P.rig.resetFeet(); P.rig.blend = 1; P.trail.a = []; this.placed = true; this.g.fx.craters.clearLine(B.pos.x, B.pos.z, P.pos.x, P.pos.z, 1); P.rig.sink = B.rig.sink = 0; // level ground for the last blow, changed while the screen is black
    P.rig.apply(P.target, .001); P.cape.reset(); this.run = true; for (const h of this.g.pack.list) if (h.state === 'flee') h.off();
  }
  // called once per frame, before the physics
  update(dt) {
    if (this.over) return this.after(dt); this.t += dt; const t = this.t, g = this.g, { player: P, boss: B, fx } = g, S = B.rig.S, fade = $('fade');
    fade.style.opacity = t < CUT - .2 ? 0 : t < CUT ? (t - CUT + .2) / .2 : t < CUT + .3 ? 1 - (t - CUT) / .3 : 0;
    this.once('stage', CUT, () => { this.stage(); sfx.growl(1.1); }); if (!this.placed) return;
    if (this.run) { const d = P.pos.distanceTo(B.pos); if (d > this.gap + 1.0) P.vel.lerp(this.f.clone().multiplyScalar(-Math.min(6.2, 4 + t)), 1 - Math.exp(-9 * dt)); else { this.run = false; P.act('impale', .08); } if (t > STAB - .28 && this.run) { P.pos.copy(B.pos).addScaledVector(this.f, this.gap + 1); } }
    if (P.state === 'impale' && !this.done.has('hold')) { const want = B.pos.clone().addScaledVector(this.f, this.gap); P.vel.subVectors(want, P.pos).multiplyScalar(P.t > .16 ? 16 : 3).setY(0); }
    if (P.state === 'impale' && P.t >= .3) this.once('stab', 0, () => { this.stabbed = t; const at = P.tip.getWorldPosition(V()).addScaledVector(this.f, .55); sfx.flesh(true); sfx.splat(true); sfx.crit(); g.stop(.22); g.shake(1); fx.blood(at, this.f.clone().setY(.35), 150); fx.blood(at.clone().addScaledVector(this.f, -.9 * S), this.f.clone().negate().setY(.3), 170); fx.gush(B.rig.chest, at, 2.6); P.stains.splash(at, 1.4, .5); B.stains.splash(at, 1, .8); B.act('skewer', .07); sfx.yelp(); });
    if (this.stabbed) {
      this.once('hold', LET, () => { // leave the sword in him and get clear
        B.rig.chest.attach(P.sword); this.swordOut = true; P.act('back', .08); P.vel.copy(this.f).multiplyScalar(7.5); sfx.roll(); sfx.growl(.8); fx.dust(P.pos.x, P.pos.z, 8, 2, .4, .3); });
      if (t > LET) P.vel.multiplyScalar(Math.exp(-(t > LET + .42 ? 9 : 1.2) * dt));
      const hilt = () => P.sword.localToWorld(V(0, -.12, 0));
      if (t > ZAP && t < BOOM) { const u = (t - ZAP) / (BOOM - ZAP); this.heat = Math.pow(u, 1.4) * .9 + .1; this.glow = 1.3; this.tick -= dt; const h = hilt(); fx.boltLight.position.copy(h); fx.boltLight.intensity = 60 + 170 * u; g.dark = Math.max(g.dark, .45);
        if (this.tick < 0) { this.tick = lerp(.3, .13, u); const top = V(h.x + rnd(-5, 5), 30, h.z + rnd(-5, 5)); fx.bolt(() => top, hilt, { t: .26, w: lerp(.42, .75, u), amp: 1.7, n: 60, forks: true }); fx.sparks(h, 30, [.45, .75, 1], 10); sfx.zap(); g.shake(.35 + .4 * u); if (!this.done.has('t1') || u > .6 && !this.done.has('t2')) { this.done.add(this.done.has('t1') ? 't2' : 't1'); sfx.thunder(); } }
        const c = B.rig.chest.getWorldPosition(V()); for (let i = 0; i < 3; i++) { const a = rnd(6.28), e = rnd(-.5, 1.2), r = rnd(.6, 1.3) * S; const p = V(c.x + Math.cos(a) * r, c.y + e * S, c.z + Math.sin(a) * r); if (Math.random() < dt * 22 * u) fx.bolt(() => c, () => p, { n: 9, t: .12, w: .14 * S, amp: .3 }); fx.p(p.x, p.y, p.z, (p.x - c.x) * 2, rnd(1, 5) * u, (p.z - c.z) * 2, { l: rnd(.3, .7), s: rnd(.05, .13), s1: .02, c: [.4, .72, 1], d: 1 }); }
        halo.visible = true; halo.position.copy(c); halo.scale.setScalar((1.2 + this.heat * 6.5) * S * (1 + Math.sin(t * 61) * .06)); halo.material.opacity = .25 + this.heat * .75; }
    }
    this.once('boom', BOOM, () => this.boom()); if (t > BOOM) this.after(dt); if (t > OVER) this.finish();
  }
  boom() {
    const g = this.g, { player: P, boss: B, fx } = g, S = B.rig.S, c = B.rig.chest.getWorldPosition(V()), x = c.x, z = c.z; this.blown = true; this.boomT = 0;
    if (P.sword.parent === B.rig.chest || !this.swordOut) g.scene.attach(P.sword); this.swordOut = true; this.from = P.sword.position.clone(); this.spot = B.pos.clone().addScaledVector(this.f, .5);
    // limbs and head go flying, the trunk is gone
    const kids = (...o) => { const l = []; for (const q of o) q.traverse(m => { if (m.isMesh && m.visible) l.push(m); }); return l; }; this.gone = []; for (const l of [kids(B.rig.neck), ...B.rig.side.flatMap(f => [kids(f.ua), kids(f.fa, f.hand), kids(f.th), kids(f.sh, f.mt, f.ft)])]) if (l.length) { const a = rnd(6.28); fx.scrap(l, V(Math.cos(a), 0, Math.sin(a)), rnd(1.3, 2.6), rnd(6, 12), .16 * S); this.gone.push(...l); }
    B.rig.root.visible = false; B.trails.forEach(q => { q.a = []; });
    for (let i = 0; i < 420; i++) { const a = rnd(6.28), e = rnd(-.2, 1.2), v = rnd(2, 17); fx.p(x, c.y, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, { l: rnd(.5, 1.7), s: rnd(.06, .24), s1: .02, c: Math.random() < .3 ? [.9, .97, 1] : [.25, .58, 1], g: 5, d: 1.1, b: 1 }); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; fx.blood(c, V(Math.cos(a), .5, Math.sin(a)), 100); } for (let i = 0; i < 10; i++) fx.bolt(() => c, (p => () => p)(V(x + rnd(-6, 6), rnd(0, 6), z + rnd(-6, 6))), { n: 14, t: .4, w: .3, amp: .7 });
    fx.splats.add(x, z, 6.5, { pool: true, t: .6 }); fx.ring(x, z, { r0: 1, R: 16, v: 22, h: 2.6 }); fx.dust(x, z, 60, 9, 1.2, .5); fx.rocks(x, z, 40, 10); fx.boltLight.position.copy(c); fx.boltLight.intensity = 600; sfx.boom(); sfx.thunder(); g.shake(1.2); g.slow(.4, .7); P.stains.batter(P.rig.chest.getWorldPosition(V()), V(0, 0, 0), 1.6, .25);
    P.act('brace', .1); P.vel.copy(this.f).multiplyScalar(3);
  }
  after(dt) { // sword spins down out of the smoke and sticks where he knelt
    if (!this.blown) return; this.boomT += dt; const k = clamp((this.boomT - (SOFT ? .06 : .24)) / 1.7); $('flash').style.opacity = (SOFT ? .4 : 1) * (1 - k) ** 2; // blinding, then a slow fade
    const P = this.g.player, u = clamp(this.boomT / 1.55), q = P.sword; this.heat = 0; if (halo.visible) { halo.scale.multiplyScalar(1 + dt * 5); halo.material.opacity -= dt * 1.6; halo.visible = halo.material.opacity > 0; } this.glow = damp(this.glow, u < 1 ? 1.2 : .45, 3, dt); P.vel.multiplyScalar(Math.exp(-5 * dt));
    if (u < 1) { q.position.lerpVectors(this.from, this.spot, u); q.position.y = lerp(this.from.y, .84, u) + Math.sin(u * Math.PI) * 5.5; q.rotation.set(Math.PI + .1 - (1 - u) * 21, .5, .08); }
    else if (!this.done.has('stick')) { this.done.add('stick'); q.position.copy(this.spot).setY(.84); q.rotation.set(Math.PI + .1, .5, .08); sfx.stick(); this.g.fx.sparks(V(this.spot.x, .1, this.spot.z), 24, [.5, .78, 1], 5); this.g.shake(.25); if (P.state === 'brace') P.endAct(); }
  }
  finish() { if (this.over) return; this.over = true; $('skip').hidden = true; this.onOver(); }
  skip() { if (this.over || this.t < .3) return; if (!this.placed) this.stage(); this.run = false; this.stabbed ??= this.t; this.g.player.clip = null; this.g.player.state = 'move'; this.g.player.vel.set(0, 0, 0); if (!this.blown) { this.g.player.pos.copy(this.g.boss.pos).addScaledVector(this.f, this.gap + 3.4); this.done.add('hold').add('stab').add('boom'); this.boom(); } $('fade').style.opacity = 0; this.t = Math.max(this.t, OVER - 1.1); }
  camera(cam, dt) {
    if (!this.placed) return false; const t = this.t, B = this.g.boss, P = this.g.player, S = B.rig.S, { f, s, gap } = this, at = (a, b, y) => B.pos.clone().addScaledVector(f, a).addScaledVector(s, b).setY(y); let p, l, fov = 46, shot;
    if (t < STAB - .22 && !this.stabbed) { shot = 1; const u = (t - CUT) / (STAB - CUT); p = at(lerp(4.6, 2.9, smooth(u)), lerp(6.4, 5.2, u), .95); l = at(lerp(3.2, 1.7, smooth(u)), 0, 1.25 * lerp(1, S, .6)); fov = 44; }
    else if (t < LET + .12) { shot = 2; const u = (t - STAB) / (LET - STAB); p = at(gap * .8 + .35, lerp(3.1, 2.6, u), 1.75); l = at(gap * .52, 0, 1.35 + .12 * S); fov = 47; }
    else if (!this.blown) { shot = 3; const u = smooth((t - LET) / (BOOM - LET)); p = at(gap + lerp(7.6, 6.2, u), 2.3, .75); l = at(0, .2, lerp(2.2, 2.7, u) * lerp(1, S, .5)); fov = lerp(52, 46, u); }
    else { shot = 4; const a = this.boomT * .1; p = at(gap + 5.6 - a * 2, 4.6 + a * 3, 1.5 + a * .5); l = at(gap * .75, 0, 1.15); fov = 45; }
    const r = Math.hypot(p.x, p.z); if (r > 15) { p.x *= 15 / r; p.z *= 15 / r; } if (shot !== this.shot) { this.shot = shot; this.pos.copy(p); this.look.copy(l); } else { this.pos.lerp(p, 1 - Math.exp(-7 * dt)); this.look.lerp(l, 1 - Math.exp(-7 * dt)); }
    cam.position.copy(this.pos); cam.lookAt(this.look); if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); } return true;
  }
  dispose() {
    const { player: P, boss: B } = this.g; if (P.sword.parent !== P.rig.side[1].hand) P.rig.side[1].hand.add(P.sword); P.sword.position.set(0, 0, 0); P.sword.quaternion.identity(); P.sword.scale.set(1, 1, 1);
    for (const m of this.gone || []) m.visible = true; B.rig.root.visible = true; halo.visible = false; $('bars').classList.remove('on'); $('skip').hidden = true; $('fade').style.opacity = 0; $('flash').style.opacity = 0; this.over = true;
  }
}
