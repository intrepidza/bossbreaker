// Orrun's echo: a pale double of him that stands where one of his attacks began and does it again, cut for cut, a second after he has finished.
// In his second stage three of them stand in a half circle round you, one where he began and one on either hand, and strike as one: a single roll answers all three, and the way behind you is open.
// Every joint is written down while he swings, then played back on a ghost made from the same meshes: so it is exactly what you have just seen.
import * as T from 'three';
import { V, rnd, clamp, segDist, wrap } from './rig.js';
import { Trail } from './fx.js';
import { sfx } from './audio.js';

export const ECHO = { late: 1, share: .6, early: .45, chance: .75, spread: 1.15, near: 2.5, of: new Set(['combo2', 'combo3', 'combo4', 'heavy', 'reap']) }; // late: seconds between his last blow and its first movement; share: how hard it hits, beside him; early, chance: how often, in his first stage and his second; spread: the angle from one of the three to the next, as you see it; near: the closest the outer two may stand
const ROOM = 15, TAU = Math.PI * 2, UP = V(0, 1, 0), a = V(), b = V(), pa = V(), pb = V(), pt = V(), q = new T.Quaternion();
const COL = { amber: new T.Color(1.6, .75, .2), red: new T.Color(1.8, .2, .1), none: new T.Color(.5, .9, 1) };
export class Echo {
  constructor(g, boss, sword, side = false) {
    this.quiet = side; this.sides = side ? [] : [new Echo(g, boss, sword, true), new Echo(g, boss, sword, true)]; for (const s of this.sides) s.lead = this; // the other two
    this.g = g; this.B = boss; this.on = false; this.tape = []; this.play = []; this.trail = new Trail(g.scene, 0xffa04a, .18); this.u = { a: { value: 0 }, t: { value: 0 } }; this.stage = new T.Group(); this.stage.visible = false; g.scene.add(this.stage); this.from = []; this.to = [];
    const look = edge => new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: { ...this.u, c: { value: COL.none.clone() }, k: { value: edge } }, vertexShader: 'varying vec3 n,v,p; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-m.xyz; p=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 n,v,p; uniform float a,t,k; uniform vec3 c; void main(){ float r=pow(1.-abs(dot(normalize(n),normalize(v))),1.4), s=.86+.14*sin(p.y*46.-t*9.); vec3 body=mix(vec3(.20,.40,.46),vec3(.72,1.,1.),r); gl_FragColor=vec4(mix(body,c,k),a*s*mix(.24+.7*r,.85,k)); }' });
    const flesh = look(0); this.blade = look(1); const copy = o => { if (o.isMesh ? !o.visible || o.material.opacity === 0 : !o.isObject3D) return null; const m = o.isMesh ? new T.Mesh(o.geometry, o === sword ? this.blade : flesh) : new T.Object3D(); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.renderOrder = 4; if (!o.isMesh) { this.from.push(o); this.to.push(m); } if (o === boss.tip) this.tip = m; if (o === boss.hilt) this.hilt = m; for (const c of o.children) { const k = copy(c); if (k) m.add(k); } return m; }; this.stage.add(copy(boss.rig.root));
  }
  still() { for (const s of this.sides) s.still(); this.on = false; this.gone = 0; this.held = this.torn = false; this.stage.scale.setScalar(1); this.tape = []; this.name = null; this.stage.visible = false; this.trail.a = []; }
  end() { for (const s of this.sides) s.end(); if (this.on && !this.gone) this.gone = this.t; } // fades where it stands
  // called on every step of his: keeps the attack he is in the middle of
  record(name, t) { if (!ECHO.of.has(name)) { this.name = null; return; } if (this.name !== name || t < this.last) { this.name = name; this.tape = []; } this.last = t; if (this.tape.length && t - this.tape.at(-1).t < .008) return; const F = this.from, d = new Float32Array(F.length * 7); F.forEach((o, i) => { o.position.toArray(d, i * 7); o.quaternion.toArray(d, i * 7 + 3); }); this.tape.push({ t, d }); }
  // his last blow is done: the double steps out of where he stood when he began, turned to face the knight
  launch(clip, pace = 1, three = false) {
    if (this.on || this.tape.length < 9) return false; const play = this.tape, d = play[0].d, P = this.g.player, hit = new Set(); this.tape = []; this.name = null; this.stand(clip, pace, play, hit, d[0], d[2]); sfx.souls(false);
    if (three) { const x = d[0] - P.pos.x, z = d[2] - P.pos.z, r = Math.max(ECHO.near, Math.hypot(x, z)), y = Math.atan2(x, z); this.sides.forEach((s, i) => { const w = y + (i ? 1 : -1) * ECHO.spread; let X = P.pos.x + Math.sin(w) * r, Z = P.pos.z + Math.cos(w) * r; const l = Math.hypot(X, Z); if (l > ROOM) { X *= ROOM / l; Z *= ROOM / l; } s.stand(clip, pace, play, hit, X, Z); }); } return true;
  }
  // at x, z, turned to the knight. hit: which blows have landed, shared by all three, so that one swing never hurts twice
  stand(clip, pace, play, hit, x, z) {
    this.pace = pace; this.play = play; this.clip = clip; this.stop = clip.hits.at(-1).t1; this.t = -ECHO.late; this.on = true; this.gone = 0; this.hit = hit; this.i = 0; const d = play[0].d, P = this.g.player; this.at = V(d[0], 0, d[2]); q.fromArray(d, 3); a.set(0, 0, 1).applyQuaternion(q); const turn = wrap(Math.atan2(P.pos.x - x, P.pos.z - z) - Math.atan2(a.x, a.z)); this.stage.quaternion.setFromAxisAngle(UP, turn); this.stage.position.set(x, 0, z).sub(a.copy(this.at).applyQuaternion(this.stage.quaternion)); this.fit(); this.show(0); this.stage.updateMatrixWorld(true);
    for (let i = 0; i < 34; i++) { const r = rnd(TAU), s = rnd(.2, .9); this.g.fx.p(x + Math.sin(r) * s, rnd(.05, .4), z + Math.cos(r) * s, 0, rnd(.8, 2.6), 0, { l: rnd(.5, 1), s: rnd(.06, .14), s1: .3, c: [.6, .88, .92], a: .35, d: 1 }); }
  }
  get left() { return this.on && !this.gone ? this.stop - this.t : 0; } // seconds until it has finished
  fit() { this.from.forEach((o, i) => this.to[i].scale.copy(o.scale)); } // his arm may have grown since the double was made
  show(i) { const d = this.play[i].d; this.to.forEach((o, n) => { o.position.fromArray(d, n * 7); o.quaternion.fromArray(d, n * 7 + 3); }); }
  step(h) { this.go(h); for (const s of this.sides) s.go(h); }
  go(h) {
    if (!this.on) return; const o = this.t, t = this.t += this.t > 0 ? h * this.pace : h, c = this.clip, g = this.g, P = g.player, F = this.play, at = x => o < x && t >= x; if (this.gone) { if (t > this.gone + .35) this.still(); return; } while (this.i < F.length - 1 && F[this.i + 1].t <= t) this.i++; this.show(this.i); this.stage.updateMatrixWorld(true);
    c.tells?.forEach(x => { if (at(x)) { if (!this.quiet) sfx.glint(c.col === 'red'); this.hilt.getWorldPosition(a); g.fx.sparks(a, 10, c.col === 'red' ? [1, .25, .15] : [1, .7, .3], 3); } });
    c.hits.forEach((Q, i) => { if (at(Q.t0 - .05)) { this.trail.a = []; this.trail.color(c.col === 'red' ? 0xff3018 : 0xffa04a); if (!this.quiet) Q.big ? sfx.heavySwing() : sfx.swing(.62); } if (t < Q.t0 - .04 || t > Q.t1) return; this.hilt.getWorldPosition(a); this.tip.getWorldPosition(b); this.trail.push(a, b); if (t < Q.t0 || this.hit.has(i) || g.mode !== 'play') return; pa.set(P.pos.x, P.pos.y + .3, P.pos.z); pb.set(P.pos.x, P.pos.y + (P.state === 'roll' ? .5 : 1.25), P.pos.z); if (segDist(a, b, pa, pb, pt) > .4) return;
      (this.lead || this).to[0].getWorldPosition(a); /* they strike as one: a shield turned to the middle one stops all three */ const r = P.take({ x: a.x, z: a.z, dmg: Q.dmg * ECHO.share, kind: Q.big ? 'heavy' : 'light', un: !!c.un }); if (r === 'miss') return; this.hit.add(i); if (r === 'hit') (this.lead || this).tell(this.quiet || this.sides[0]?.on ? 'His echoes strike as one' : 'His echo: he strikes twice'); });
    if (t > this.stop + .12) this.gone = t;
  }
  tell(s) { this.g.note(s); }
  // his own soul, for the end (reaping.js): the same pale double, taken from him as he kneels. k: how much of it shows; at, size: where its chest has got to, and how small it has been drawn
  soul(k, at, size = 1, spin = 0) { this.held = k > 0; this.stage.visible = this.held; if (!this.held) return; if (!this.torn) { this.torn = true; const F = this.from, d = new Float32Array(F.length * 7); F.forEach((o, i) => { o.position.toArray(d, i * 7); o.quaternion.toArray(d, i * 7 + 3); }); this.play = [{ t: 0, d }]; this.fit(); this.show(0); this.stage.position.set(0, 0, 0); this.stage.quaternion.identity(); this.stage.scale.setScalar(1); this.stage.updateMatrixWorld(true); this.mid = this.B.rig.chest.getWorldPosition(V()); } this.stage.scale.setScalar(size); this.stage.quaternion.setFromAxisAngle(UP, spin); a.copy(this.mid).multiplyScalar(size).applyQuaternion(this.stage.quaternion); this.stage.position.copy(at).sub(a); this.u.a.value = k; this.blade.uniforms.c.value.copy(COL.none); }
  draw(dt) { for (const s of this.sides) s.draw(dt); this.u.t.value += dt; if (this.held) return; this.trail.update(dt); this.stage.visible = this.on; if (!this.on) return; const t = this.t, c = this.clip, hot = t > -.05 && !this.gone; this.u.a.value = Math.min(clamp((t + ECHO.late) / .5), this.gone ? clamp(1 - (t - this.gone) / .35) : 1) * .8; this.blade.uniforms.c.value.lerp(hot ? COL[c.col] || COL.amber : COL.none, 1 - Math.exp(-12 * dt)); }
}
