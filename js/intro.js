// Opening shot: from behind the knight, round the side of the ring, in on Skarn's face as he roars, then back.
import * as T from 'three';
import { V, clamp, lerp, smooth } from './rig.js';

const SWEEP = 3, HOLD = 1.25, BACK = .75, ROAR = 2.55; // seconds; ROAR is when he starts to rear up
const $ = id => document.getElementById(id);
export class Intro {
  constructor(g, onDone) {
    this.g = g; this.onDone = onDone; this.t = 0; this.hold = HOLD; this.done = false; this.roared = false; this.at = V(); this.dir = V(); this.look = V();
    $('bars').classList.add('on'); $('skip').textContent = 'Enter or click to skip'; $('skip').hidden = false;
  }
  update(dt) { if (this.done) return; this.t += dt; const B = this.g.boss; if (this.from !== undefined && B.line && !this.g.manual) this.t = Math.max(this.t, this.from + B.line.now()); /* a slow computer drops frames, never words: the shot keeps up with the voice */ if (!this.roared && B.herald && this.t > .35 && this.t < 1.4) { const len = B.herald(); if (len) { this.roared = true; this.from = this.t; this.hold = Math.max(HOLD, this.t + len + .1 - SWEEP); } } /* one who has something to say says it all the way through the shot */ if (!this.roared && this.t >= ROAR) { this.roared = true; this.g.boss.act('taunt', .25); } $('name-card').classList.toggle('on', this.t > ROAR + .35 && this.t < SWEEP + this.hold - .05); if (this.t >= SWEEP + this.hold + BACK) this.finish(); }
  // cam arrives holding the normal fight view, so the shot leaves from it and lands back on it exactly
  frame(cam) {
    const { player: P, boss: B } = this.g, t = this.t, fov = cam.fov, home = this.at.copy(cam.position), ahead = cam.getWorldDirection(this.dir), far = home.clone().addScaledVector(ahead, 9), f = V(B.pos.x - P.pos.x, 0, B.pos.z - P.pos.z), D = f.length() || 1; f.normalize(); const s = V(-f.z, 0, f.x), on = (a, b, y) => P.pos.clone().addScaledVector(f, a).addScaledVector(s, b).setY(y);
    const face = B.rig.neck.getWorldPosition(V()).addScaledVector(f, -.25), S = B.shot, near = S ? on(D - S.back, S.side, S.high) : on(D - 3.05, .95, 1.75); if (S) face.addScaledVector(f, -S.ahead).y -= S.down; // shot: where the camera ends up for this one, and how far in front of and below his face it looks
    if (!this.path || t < SWEEP) this.path = new T.CatmullRomCurve3([home.clone(), on(-3.2, 3.2, 1.9), on(D * .32, 5.6, 1.35), on(D * .68, 4.1, 1.25), near], false, 'centripetal');
    let p, l, z; if (t < SWEEP) { const u = smooth(t / SWEEP); p = this.path.getPoint(u); l = far.lerp(face, smooth(clamp((u - .08) / .62))); z = lerp(fov, 34, smooth(clamp((u - .45) / .55))); }
    else if (t < SWEEP + this.hold) { const u = (t - SWEEP) / this.hold; p = near.addScaledVector(f, u * .28); l = face; z = 34 - u * 4; }
    else { const u = smooth((t - SWEEP - this.hold) / BACK); p = near.addScaledVector(f, .28).lerp(home, u).addScaledVector(s, Math.sin(u * Math.PI) * 2.4); l = face.lerp(far, u); z = lerp(30, fov, u); }
    cam.position.copy(p); cam.lookAt(l); const k = Math.min(1, this.g.trauma) ** 2, q = this.g.real * 34; cam.rotateZ(Math.sin(q) * .02 * k); cam.rotateX(Math.sin(q * 1.3) * .012 * k); cam.fov = z; cam.updateProjectionMatrix();
  }
  finish() { if (this.done) return; this.done = true; const B = this.g.boss; B.silence?.(); if (['taunt', 'decree'].includes(B.state)) B.stop(1.1); this.hide(); this.onDone(); }
  hide() { this.done = true; $('bars').classList.remove('on'); $('name-card').classList.remove('on'); $('skip').hidden = true; $('skip').textContent = 'Enter to skip'; }
}
