// The storm Skarn brings when he enrages: the sky blackens, the ring dims. Then sheet lightning inside the clouds, far bolts on the horizon, thunder arriving late.
import * as T from 'three';
import { V, rnd, damp, clamp, lerp, smooth } from './rig.js';
import { sfx } from './audio.js';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches ? .25 : 1; // softer flashes when asked for
export class Storm {
  constructor(g, { sky, hemi, sun, rim }) { this.g = g; this.u = sky; this.hemi = hemi; this.sun = sun; this.rim = rim; this.base = [hemi.intensity, sun.intensity, rim.intensity]; this.day = [g.scene.fog.color.clone(), sun.color.clone()]; this.night = [new T.Color(0x625c58), new T.Color(0xd9d3e6)]; this.level = 0; this.glow = 0; this.want = 0; this.pulse = []; this.next = 2.5; this.nextBolt = 6; this.rumble = []; }
  reset() { this.level = 0; this.pulse = []; this.rumble = []; this.glow = 0; if (this.g.place === 'crypt') return; this.light(); this.g.rain?.reset(); }
  light() { // darker and colder, with more edge light so silhouettes and wind-ups stay clear
    const k = smooth(this.level), [h, s, r] = this.base; this.u.dark.value = this.level; this.u.flash.value = this.glow * CALM; this.hemi.intensity = lerp(h, h * .6, k) + this.glow * 1.05 * CALM; this.sun.intensity = lerp(s, s * .42, k); this.rim.intensity = lerp(r, r * 1.9, k) + this.glow * 2.2 * CALM; this.g.scene.fog.color.lerpColors(this.day[0], this.night[0], k); this.sun.color.lerpColors(this.day[1], this.night[1], k);
  }
  // one hard flash and a slower afterglow: strong, but never a rapid flicker
  flash(yaw, power) { this.u.fdir.value.set(Math.sin(yaw), Math.cos(yaw)); this.pulse = [[0, power], [.42, power * .5]]; this.t = 0; }
  // pale violet, always outside the ring: nothing like the blue bolt on the charged sword, and never a threat
  strike(yaw, near = false) {
    const cols = [[.56, .5, .95], [1, .97, 1]], n = near ? 3 : 2;
    for (let i = 0; i < n; i++) { const y = yaw + (i ? rnd(.1, .3) * (i % 2 ? 1 : -1) : 0), r = near ? rnd(38, 48) : rnd(70, 95), k = r / 100, x = Math.sin(y) * r, z = Math.cos(y) * r, top = V(x + rnd(-14, 14) * k, near ? rnd(30, 36) : rnd(42, 54), z + rnd(-14, 14) * k), foot = V(x, -1, z); this.g.fx.bolt(() => top, () => foot, { t: i ? .4 : .62, w: (near ? 1.25 : 1.9) * (i ? .5 : 1), amp: near ? 2 : 3, n: 40, forks: true, hold: .2, cols }); }
  }
  update(dt) {
    if (this.g.place === 'crypt') return; // no weather underground
    const B = this.g.boss, on = B.phase === 3 && B.alive && this.g.mode !== 'title' || !!this.g.cut && !this.g.cut.over; this.u.time.value += dt; if (!on && this.level <= 0) return;
    if (on && this.level === 0) { this.next = 9; this.nextBolt = 9; sfx.thunderFar(1); this.was = 0; } // breaks with his roar
    this.level = clamp(this.level + dt * (on ? (this.g.cut ? .9 : 1 / 1.5) : -1 / 7)); this.next -= dt; this.nextBolt -= dt; if (!on || this.g.cut) this.next = this.nextBolt = 9; const v = this.g.camYaw?.() ?? 0;
    if (B.state === 'enrage' && !this.g.cut) { // two great bolts crash down behind him as he swells
      for (const at of [.75, 1.95]) if (this.was < at && B.t >= at) { const y = v + rnd(-.22, .22); this.flash(y, 1.25); this.strike(y, true); this.rumble.push([.18, 1.6]); this.g.shake(.5); } this.was = B.t; this.next = 1.6; this.nextBolt = 2.6;
    } else if (this.nextBolt < 0) { this.nextBolt = rnd(3.2, 6); this.next = rnd(1.6, 2.8); const y = v + rnd(-.65, .65), near = Math.random() < .4; this.flash(y, near ? 1.15 : 1); this.strike(y, near); this.rumble.push([near ? rnd(.25, .5) : rnd(.8, 1.7), near ? 1.4 : 1.1]); } // mostly somewhere the player can see
    else if (this.next < 0) { this.next = rnd(1.8, 3.4); this.nextBolt = Math.max(this.nextBolt, 1.2); this.flash(v + rnd(-1.2, 1.2), rnd(.45, .85)); if (Math.random() < .5) this.rumble.push([rnd(1.8, 3.4), .5]); }
    this.want = 0; if (this.pulse.length) { this.t += dt; for (const [t, p] of this.pulse) if (this.t >= t) this.want = Math.max(this.want, p * Math.exp(-(this.t - t) * 6)); if (this.t > 1.2) this.pulse = []; }
    this.glow = damp(this.glow, this.want, this.want > this.glow ? 28 : 12, dt); this.light();
    this.rumble = this.rumble.filter(q => { q[0] -= dt; if (q[0] > 0) return true; sfx.thunderFar(q[1]); return false; });
  }
}
