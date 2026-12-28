// The knight changes weapons: what he puts away goes to its place on his body, and only then does the same hand fetch the other one.
// The hands travel round him, never through him: over the right shoulder for the axe, across the front to the left hip for the sword, round the left side for the shield.
// The fight itself is untouched: the new weapon counts from WHEN on and he is free again at .5 s, as before.
import * as T from 'three';
import { V, CH, makeClip, smooth, clamp, damp } from './rig.js';

export const WHEN = .22;
const EASE = .1, HOME = [[.75, -1, -.45], [-.75, -1, -.45]]; // seconds a thing takes to settle where it was handed to; where his elbows point the rest of the time, left and right
const named = p => Object.fromEntries(CH.map((c, i) => [c, p[i]]));
// where each thing hangs or is held: part of the body, place, turn (ZYX: lay the thing flat first, then tilt it across the back)
const SLOTS = {
  sword: { hand: [R => R.side[1].hand], away: [R => R.hips, [.272, .1, .06], [Math.PI + .5, 0, .1]] },
  shield: { hand: [R => R.side[0].hand, [0, 0, .06]], away: [R => R.chest, [0, .14, -.285], [.06, Math.PI, .2]] },
  axe: { hand: [R => R.side[1].hand], away: [R => R.chest, [.02, .13, -.275], [0, Math.PI / 2, .8]] },
};
const HELD = { sword: { sword: 'hand', shield: 'hand', axe: 'away' }, axe: { sword: 'away', shield: 'away', axe: 'hand' } }, e = new T.Euler();

export class Swap {
  // P0, AXE0: how he stands with the sword and with the axe
  constructor(P, P0, AXE0) {
    this.P = P; this.on = null; this.moving = []; const l = Math.hypot(...['bx', 'by', 'bz'].map(k => AXE0[CH.indexOf(k)])), A = named(AXE0), k = .4 / l; Object.assign(A, { lx: A.rx - A.bx * k + .03, ly: A.ry - A.by * k, lz: A.rz - A.bz * k, sx: .8, sy: .1, sz: .5 }); // both hands on the haft, as in grip()
    this.clips = {
      axe: { ...makeClip(P0, { cancel: .5, keys: [[0, { _: 1 }],
        [.13, { hy: -.1, hw: -.3, hp: .12, cp: .12, cw: .6, np: .14, rx: .14, ry: 1.1, rz: .34, bx: .25, by: -.87, bz: -.42, lx: .5, ly: 1.15, lz: .1, sx: 1, sy: 0, sz: .2 }],
        [.2, { hw: -.1, cw: .2, np: .02, rx: -.36, ry: 1.42, rz: .4, bx: -.3, by: .3, bz: .3, lx: .52, ly: 1.16, lz: -.08, sz: -.2 }],
        [.25, { rx: -.5, ry: 1.7, rz: .1, bx: -.6, by: .7, bz: .05, lx: .44, ly: 1.17, lz: -.22, sx: .5, sz: -1 }],
        [.3, { hy: -.04, hw: .06, hp: .04, cp: -.03, cw: -.16, rx: -.33, ry: 1.6, rz: -.24, bx: -.72, by: .69, bz: 0, lx: .34, ly: 1.2, lz: -.29, sx: .2 }],
        [.37, { cw: -.3, rx: -.62, ry: 1.6, rz: -.08, bx: -.9, by: .4, bz: .1 }],
        [.46, { hy: -.12, hw: -.1, hp: .1, cp: .1, cw: -.12, rx: -.52, ry: 1.25, rz: .34, bx: -.1, by: .8, bz: .4, lx: .42, ly: 1.05, lz: .05, sx: .9, sz: .2 }],
        [.55, A]] }),
        hand: [[.13, 'sword', 'away'], [.3, 'axe', 'hand'], [.33, 'shield', 'away']],
        elbows: [[0, HOME[1], HOME[0]], [.13, [-.6, -.7, .6], [1, -.6, -.3]], [.2, [-1, -.1, .4], [1, -.4, -.2]], [.25, [-.8, .5, .5], [1, -.3, -.2]], [.3, [-.5, 1, .4], [1, -.3, -.2]], [.37, [-.6, .6, .3], [1, -.4, -.3]], [.46, [-1, -.5, -.3], [1, -.7, -.4]], [.55, HOME[1], HOME[0]]] },
      sword: { ...makeClip(AXE0, { cancel: .5, keys: [[0, A],
        [.09, { hy: -.08, hw: -.05, cw: -.15, rx: -.54, ry: 1.28, rz: .32, bx: -.1, by: .8, bz: .35, lx: .44, ly: 1.12, lz: 0, sx: .6, sy: 0, sz: -.6 }],
        [.16, { cw: -.3, cp: 0, rx: -.62, ry: 1.6, rz: -.05, bx: -.9, by: .42, bz: .1, lx: .34, ly: 1.2, lz: -.29, sx: .2, sz: -1 }],
        [.23, { hy: -.04, hw: .06, hp: .04, cp: -.03, cw: -.12, rx: -.33, ry: 1.6, rz: -.24, bx: -.72, by: .69, bz: 0, lx: .46, ly: 1.18, lz: -.2, sx: .7, sz: -.7 }],
        [.29, { rx: -.5, ry: 1.68, rz: .12, bx: -.5, by: .5, bz: .3, lx: .54, ly: 1.16, lz: -.02, sx: 1, sz: 0 }],
        [.35, { hw: -.15, cw: .3, cp: .08, rx: -.3, ry: 1.32, rz: .42, bx: 0, by: -.4, bz: .2 }],
        [.41, { hy: -.1, hw: -.3, hp: .12, cp: .12, cw: .6, np: .12, rx: .14, ry: 1.1, rz: .34, bx: .25, by: -.87, bz: -.42, lx: .52, ly: 1.14, lz: .12, sx: 1, sz: .3 }],
        [.48, { cw: .3, np: 0, rx: -.12, ry: 1.12, rz: .46, bx: .75, by: -.25, bz: .55, lx: .42, ly: 1.13, lz: .27, sx: .8, sz: .8 }],
        [.55, named(P0)]] }),
        hand: [[.16, 'shield', 'hand'], [.23, 'axe', 'away'], [.41, 'sword', 'hand']],
        elbows: [[0, HOME[1], HOME[0]], [.09, [-1, -.5, -.3], [1, -.6, -.3]], [.16, [-.6, .6, .3], [1, -.3, -.2]], [.23, [-.5, 1, .4], [1, -.3, -.2]], [.29, [-.8, .5, .5], [1, -.4, -.2]], [.35, [-1, -.2, .5], [1, -.5, -.3]], [.41, [-.6, -.7, .6], [1, -.6, -.3]], [.55, HOME[1], HOME[0]]] },
    };
    for (const [i, f] of P.rig.side.entries()) f.bend = { v: V(...HOME[i]), w: 0 };
  }
  home(name, where) { const [part, at = [0, 0, 0], turn = [0, 0, 0]] = SLOTS[name][where]; return { part: part(this.P.rig), at: V(...at), turn: new T.Quaternion().setFromEuler(e.set(...turn, 'ZYX')) }; }
  // everything at once where it belongs with weapon w out
  settle(w) { this.on = null; this.moving.length = 0; for (const name in HELD[w]) { const o = this.P[name], h = this.home(name, HELD[w][name]); h.part.add(o); o.position.copy(h.at); o.quaternion.copy(h.turn); o.scale.set(1, 1, 1); } }
  start(w) { this.on = this.clips[w]; this.moving.length = 0; return this.on; }
  // from one moment of the clip to the next: things change hands where they are, then settle into place
  step(was, t) {
    if (!this.on) return; for (const [at, name, where] of this.on.hand) if (was < at && t >= at) { const o = this.P[name], h = this.home(name, where); h.part.attach(o); this.moving.push({ o, h, t0: at, p: o.position.clone(), q: o.quaternion.clone() }); }
    this.moving = this.moving.filter(m => { const u = clamp((t - m.t0) / EASE), k = smooth(u); m.o.position.lerpVectors(m.p, m.h.at, k); m.o.quaternion.slerpQuaternions(m.q, m.h.turn, k); return u < 1; });
    const E = this.on.elbows; let i = 0; while (i < E.length - 2 && E[i + 1][0] < t) i++; const k = smooth((t - E[i][0]) / (E[i + 1][0] - E[i][0])); this.P.rig.side.forEach((f, j) => { const n = j ? 1 : 2, a = E[i][n], b = E[i + 1][n]; f.bend.v.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); f.bend.w = 1; });
  }
  // if he was cut short, his elbows ease back to where they usually point
  relax(h) { if (!this.on) for (const f of this.P.rig.side) f.bend.w = f.bend.w < .01 ? 0 : damp(f.bend.w, 0, 16, h); }
}
