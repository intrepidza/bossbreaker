// The storm Skarn brings when he enrages: the sky blackens, the ring dims. Then sheet lightning inside the clouds, far bolts on the horizon, thunder arriving late.
import * as T from 'three';
import { V, rnd, damp, clamp, lerp, smooth } from './rig.js';
import { sfx } from './audio.js';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches ? .25 : 1; // softer flashes when asked for
export class Storm {
  constructor(g, { sky, hemi, sun, rim }) { this.g = g; this.u = sky; this.hemi = hemi; this.sun = sun; this.rim = rim; this.base = [hemi.intensity, sun.intensity, rim.intensity]; this.day = [g.scene.fog.color.clone(), sun.color.clone()]; this.night = [new T.Color(0x625c58), new T.Color(0xd9d3e6)]; this.level = 0; this.glow = 0; this.want = 0; this.pulse = []; this.next = 2.5; this.nextBolt = 6; this.rumble = []; }
  reset() { this.level = 0; this.pulse = []; this.rumble = []; this.glow = 0; this.light(); }
  light() { // darker and colder, with more edge light so silhouettes and wind-ups stay clear
    const k = smooth(this.level), [h, s, r] = this.base; this.u.dark.value = this.level; this.u.flash.value = this.glow * CALM; this.hemi.intensity = lerp(h, h * .6, k) + this.glow * .55 * CALM; this.sun.intensity = lerp(s, s * .42, k); this.rim.intensity = lerp(r, r * 1.9, k); this.g.scene.fog.color.lerpColors(this.day[0], this.night[0], k); this.sun.color.lerpColors(this.day[1], this.night[1], k);
  }
  flash(yaw, power) { this.u.fdir.value.set(Math.sin(yaw), Math.cos(yaw)); let t = 0; this.pulse = []; for (let i = 0, n = 2 + Math.random() * 2 | 0; i < n; i++) { this.pulse.push([t, power * rnd(.55, 1)]); t += rnd(.09, .2); } this.t = 0; }
  strike(yaw) { // thin and pale violet, nothing like the thick blue bolt on the charged sword
    const r = rnd(88, 112), x = Math.sin(yaw) * r, z = Math.cos(yaw) * r, top = V(x + rnd(-14, 14), rnd(40, 54), z + rnd(-14, 14)), foot = V(x, -1, z); this.g.fx.bolt(() => top, () => foot, { t: rnd(.3, .5), w: 1, amp: 2.9, n: 40, forks: true, hold: .16, cols: [[.52, .5, .78], [.95, .93, 1]] });
  }
  update(dt) {
    const B = this.g.boss, on = B.phase === 3 && B.alive && this.g.mode !== 'title' || !!this.g.cut && !this.g.cut.over; this.u.time.value += dt; if (!on && this.level <= 0) return;
    if (on && this.level === 0) { this.next = .5; this.nextBolt = 1.1; sfx.thunderFar(1); } // breaks with his roar
    this.level = clamp(this.level + dt * (on ? (this.g.cut ? .9 : 1 / 3.5) : -1 / 7)); this.next -= dt; this.nextBolt -= dt; if (!on || this.g.cut) this.next = this.nextBolt = 9; const v = this.g.camYaw?.() ?? 0;
    if (this.nextBolt < 0) { this.nextBolt = rnd(7, 15); this.next = rnd(3, 6); const y = v + rnd(-1.1, 1.1); this.flash(y, 1); this.strike(y); this.rumble.push([rnd(1.1, 2.4), 1]); } // mostly somewhere the player can see
    else if (this.next < 0) { this.next = rnd(2.2, 5.5); this.flash(v + rnd(-1.5, 1.5), rnd(.35, .8)); if (Math.random() < .5) this.rumble.push([rnd(1.8, 3.4), .5]); }
    this.want = 0; if (this.pulse.length) { this.t += dt; for (const [t, p] of this.pulse) if (this.t >= t) this.want = Math.max(this.want, p * Math.exp(-(this.t - t) * 9)); if (this.t > 1.2) this.pulse = []; }
    this.glow = damp(this.glow, this.want, this.want > this.glow ? 28 : 12, dt); this.light();
    this.rumble = this.rumble.filter(q => { q[0] -= dt; if (q[0] > 0) return true; sfx.thunderFar(q[1]); return false; });
  }
}
