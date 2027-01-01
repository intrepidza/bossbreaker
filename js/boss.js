import { V, I, NC, pose, makeClip, sample, rootSpeed, clamp, lerp, damp, smooth, wrap, turn, segDist, rnd } from './rig.js';
import { makeGnoll, PILLARS } from './models.js';
import { moveEars } from './ears.js';
import { moveMouth } from './mouth.js';
import { Trail } from './fx.js';
import { sfx } from './audio.js';
import { Wounds } from './wounds.js';
import { Ablaze, BURNS } from './vents.js';
import { Ragdoll } from './ragdoll.js';

const arms = (x, y, z, fx = 0, fy = 0, fz = 0) => ({ rx: -x, ry: y, rz: z, bx: -fx, by: fy, bz: fz, lx: x, ly: y, lz: z, sx: fx, sy: fy, sz: fz });
const G0 = pose({ hy: -.1, hp: .34, cp: .42, np: .08, jw: .12, ...arms(.78, 1.05, .72) });
// one arm: side 1 = right hand (attacks from the gnoll's right), -1 = left
const arm = (s, x, y, z, fx = 0, fy = 0, fz = 0) => s > 0 ? { rx: -x, ry: y, rz: z, bx: -fx, by: fy, bz: fz } : { lx: x, ly: y, lz: z, sx: fx, sy: fy, sz: fz };
const swipe = (s, t, w = .07, low = 0) => [
  [t - w, { cw: -s * .62, hw: -s * .2, ...arm(s, 1.32, 2.0 - low * .5, -.1, .2, .6, .1) }],
  [t, { cw: 0, hw: 0, hp: .5, ...arm(s, .5, 1.35 - low * .3, 1.75, .1, 0, .5) }],
  [t + w, { cw: s * .62, hw: s * .2, ...arm(s, -.62, .85, 1.25, -.8, -.2, .1) }]];
const T3 = [.9, 1.98, 3.16]; // triple slam impacts; far enough apart to land one jump and make the next, even enraged
const pound = (t, up) => [ // rise higher each time, hang, then drop
  [t - .4, { hy: .02 + up * .06, hp: -.1 - up * .05, cp: -.12 - up * .05, np: .1, jw: .75 + up * .12, ...arms(.36, 3.2 + up * .1, .1, 0, .5, -.5) }], [t - .14, { hp: -.2 - up * .04, ...arms(.32, 3.3 + up * .1, -.1, 0, .3, -.8) }],
  [t - .07, { hy: -.1, hp: .3, cp: .3, ...arms(.3, 2.4, 1.6, 0, 0, .4) }], [t, { hy: -.56 - up * .03, hp: .85, cp: .62, np: .2, ...arms(.32, .15, 1.75, 0, -.3, .5) }], [t + .22, {}]];
const FL = [.95, 1.2, 1.45, 1.7, 1.95]; // rapid claw hits

// tell: time + colour of the eye flash. Red = cannot be blocked.
const DEFS = {
  flurry: { name: 'Rapid claws', tell: [.5, 'amber'], voice: [.05, () => sfx.snarl(.8)], tremble: [.25, .84, .03], track: [[0, .85, 4], [.85, 2, 1.5]],
    hits: [...FL.map((t, i) => ({ t: [t - .06, t + .075], part: i % 2 ? 'L' : 'R', dmg: 11, kind: 'light', post: 9 })), { t: [2.5, 2.64], part: 'both', dmg: 24, kind: 'heavy', post: 20 }],
    move: [...FL.map(t => [t - .13, t + .06, 1.15, 1.75]), [2.38, 2.6, 1.8, 1.7]],
    keys: [[0, { _: 1 }], [.42, { hy: -.38, hp: .5, cp: .2, np: -.12, jw: .65, ...arms(1.25, 1.75, -.12, .3, .7, 0) }], [.84, { hy: -.46, hp: .46, cp: .12, jw: .8, ...arms(1.3, 1.95, -.15, .3, .8, 0) }],
      ...FL.flatMap((t, i) => swipe(i % 2 ? -1 : 1, t, .065, i % 3 === 2 ? 1 : 0)),
      [2.3, { hy: -.02, hp: .02, hw: 0, cw: 0, cp: 0, np: .1, jw: .8, ...arms(1.15, 2.85, -.2, .1, .8, -.2) }], [2.46, { hp: -.06, ...arms(1.18, 2.9, -.3, .1, .8, -.3) }],
      [2.55, { hy: -.3, hp: .5, cp: .5, ...arms(.5, 1.6, 1.7, 0, 0, .5) }], [2.63, { hy: -.5, hp: .62, cp: .62, np: .15, ...arms(-.25, .7, 1.35, -.5, -.4, 0) }], [2.95, { jw: .45 }],
      [3.2, { hp: .6, cp: .55, jw: .5, ...arms(.6, .55, 1.0) }], [3.6, { hp: .56, jw: .25 }], [4, { _: 1 }]] },

  slam: { name: 'Ground slam', tell: [.72, 'amber'], voice: [.05, () => sfx.rear(1)], tremble: [.55, 1.02, .025], track: [[0, .95, 3.2]], decal: [.25, 1.14, 2.5, 1.9], move: [[.98, 1.14, .9, 2.1]], glow: ['both', .3, 1.14],
    ev: [[1.14, b => b.slam(1.9, 2.5, 34, true)]],
    keys: [[0, { _: 1 }], [.2, { hy: -.32, hp: .5, cp: .5, ...arms(.6, .7, .8) }], [.62, { hy: .1, hp: -.12, cp: -.1, np: .12, jw: .8, ...arms(.36, 3.35, .1, 0, .5, -.5) }], [1.0, { hy: .12, hp: -.2, cp: -.18, ...arms(.32, 3.42, -.1, 0, .3, -.8) }],
      [1.07, { hy: -.1, hp: .3, cp: .3, ...arms(.3, 2.4, 1.6, 0, 0, .4) }], [1.14, { hy: -.58, hp: .85, cp: .62, np: .2, ...arms(.32, .16, 1.75, 0, -.3, .5) }], [1.2, { hy: -.52, ...arms(.32, .13, 1.75, 0, -.3, .5) }], [1.75, { jw: .4 }], [2.3, { hy: -.3, hp: .5, cp: .5, ...arms(.6, .6, 1.1) }], [2.65, { _: 1 }]] },

  double: { name: 'Double slam', tell: [.72, 'amber'], voice: [.05, () => sfx.rear(1)], tremble: [.55, 1.02, .03], track: [[0, .95, 3.2], [1.3, 1.95, 3.5]], decal: [.25, 1.14, 2.5, 1.9], decal2: [1.35, 2.16, 2.9, 1.9], move: [[.98, 1.14, .9, 2.1], [1.95, 2.16, 2.2, 2.1]], glow: ['both', .3, 2.16],
    ev: [[1.14, b => b.slam(1.9, 2.5, 30, false)], [1.4, () => sfx.rear(.6)], [1.8, b => b.flash('amber')], [2.16, b => b.slam(1.9, 2.9, 36, true)]],
    keys: [[0, { _: 1 }], [.2, { hy: -.32, hp: .5, cp: .5, ...arms(.6, .7, .8) }], [.62, { hy: .1, hp: -.12, cp: -.1, np: .12, jw: .8, ...arms(.36, 3.35, .1, 0, .5, -.5) }], [1.0, { hp: -.2, cp: -.18, ...arms(.32, 3.42, -.1, 0, .3, -.8) }],
      [1.07, { hy: -.1, hp: .3, cp: .3, ...arms(.3, 2.4, 1.6, 0, 0, .4) }], [1.14, { hy: -.58, hp: .85, cp: .62, np: .2, ...arms(.32, .16, 1.75, 0, -.3, .5) }], [1.34, {}], [1.72, { hy: .14, hp: -.2, cp: -.2, jw: .9, ...arms(.32, 3.42, -.1, 0, .3, -.8) }], [2.02, { hp: -.26 }],
      [2.09, { hy: -.1, hp: .3, cp: .3, ...arms(.3, 2.4, 1.6, 0, 0, .4) }], [2.16, { hy: -.62, hp: .88, cp: .65, ...arms(.32, .15, 1.75, 0, -.3, .5) }], [3.1, { jw: .5 }], [3.5, { hy: -.3, hp: .5, cp: .5, ...arms(.6, .6, 1.1) }], [3.9, { _: 1 }]] },

  combo: { name: 'Hooks and overhead', tell: [.42, 'amber'], voice: [.05, () => sfx.growl(.7)], track: [[0, .6, 4], [.8, 1.15, 3], [1.5, 2.1, 3]],
    hits: [{ t: [.66, .82], part: 'R', dmg: 18, kind: 'light', post: 14 }, { t: [1.2, 1.36], part: 'L', dmg: 18, kind: 'light', post: 14 }, { t: [2.16, 2.32], part: 'R', dmg: 28, kind: 'heavy', post: 24 }],
    move: [[.55, .78, 1.9, 1.75], [1.08, 1.32, 1.7, 1.75], [2.02, 2.24, 2.2, 1.7]],
    keys: [[0, { _: 1 }], [.4, { hy: -.3, hw: -.45, cw: -.75, hp: .3, cp: .2, np: -.05, jw: .5, ...arm(1, 1.35, 1.6, -.7, .3, .4, -.2), ...arm(-1, .7, 1.3, .9) }], [.62, { hy: -.36, cw: -.85, ...arm(1, 1.32, 1.65, -.8, .3, .4, -.3) }], ...swipe(1, .75, .08),
      [1.08, { hy: -.3, hw: .35, cw: .85, ...arm(-1, 1.35, 1.7, -.65, .3, .5, -.2) }], ...swipe(-1, 1.29, .08).slice(1),
      [1.78, { hy: .05, hw: -.3, hp: 0, cp: -.1, cw: -.55, jw: .85, ...arm(1, .75, 3.1, -.35, 0, .6, -.5), ...arm(-1, .6, 1.4, 1.0) }], [2.12, { hp: -.08, cw: -.65, ...arm(1, .72, 3.15, -.5, 0, .5, -.7) }],
      [2.2, { hp: .3, cp: .3, cw: -.1, ...arm(1, .35, 2.4, 1.6, 0, 0, .4) }], [2.28, { hy: -.5, hp: .72, cp: .6, cw: .35, ...arm(1, .05, .35, 1.75, 0, -.4, .4) }], [2.85, { jw: .4 }], [3.3, { _: 1 }]] },

  bite: { name: 'Devouring bite (unblockable, heals)', tell: [.5, 'red'], red: 1, voice: [.05, () => sfx.snarl(.9)], tremble: [.35, .92, .03], track: [[0, .84, 3.6]],
    hits: [{ t: [1.0, 1.22], part: 'head', dmg: 38, kind: 'heavy', un: true, heal: .1 }], move: [[.94, 1.2, 4.2, 1.35]], ev: [[1.12, () => sfx.clack()]],
    keys: [[0, { _: 1 }], [.45, { hy: -.5, hz: -.3, hp: .38, cp: .2, np: -.4, jw: 1.0, ...arms(.95, .4, .6) }], [.92, { hy: -.58, hz: -.5, hp: .3, cp: .1, np: -.5, jw: 1.15, ...arms(1.0, .32, .5) }],
      [1.04, { hy: -.3, hz: .3, hp: .85, cp: .35, np: .05, jw: 1.1, ...arms(1.1, .9, -.2) }], [1.12, { hz: .35, np: .2, jw: 0 }], [1.35, { np: .3 }], [1.6, { np: .1, nw: .4, jw: .2 }], [1.75, { nw: -.3 }], [2.2, { _: 1 }]] },

  // both arms sweep shut; a catch hands over to 'throw'
  grab: { name: 'Grab and throw (unblockable)', tell: [.5, 'red'], red: 1, voice: [.05, () => sfx.rear(1)], tremble: [.4, .98, .02], track: [[0, .94, 3.4]],
    hits: [{ t: [1.04, 1.28], part: 'both', dmg: 0, kind: 'heavy', un: true, grab: true }], move: [[.98, 1.24, 3.6, 1.35]],
    keys: [[0, { _: 1 }], [.48, { hy: -.12, hp: .12, cp: -.05, np: -.1, jw: .9, ...arms(1.55, 1.9, .35, .3, .4, .2) }], [.96, { hy: -.38, hz: -.25, hp: .2, cp: -.1, np: -.2, jw: 1.1, ...arms(1.6, 1.75, .05, .4, .3, .1) }],
      [1.08, { hy: -.32, hz: .25, hp: .55, cp: .4, np: .05, ...arms(1.0, 1.3, 1.5, 0, 0, .5) }], [1.2, { hz: .35, hp: .62, ...arms(.12, 1.15, 1.6, -.5, 0, .3) }], [1.6, { jw: .4 }], [2.0, { hy: -.3, hp: .55 }], [2.6, { _: 1 }]] },
  throw: { name: 'Throw', dur: 1.72, voice: [.12, () => sfx.snarl(.8)], track: [], ev: [[.42, b => b.squeeze()], [1.24, b => b.release()]],
    keys: [[0, { _: 1, hy: -.3, hp: .6, cp: .4, ...arms(.12, 1.15, 1.5, -.5, 0, .3) }], [.34, { hy: .08, hp: -.05, cp: -.1, cw: -.15, np: -.15, jw: .9, ...arm(1, .42, 2.65, 1.15, 0, .3, .4), ...arm(-1, 1.0, 1.3, .3) }], [.78, { hp: -.08, jw: 1.1 }],
      [1.08, { hy: -.2, hw: -.45, hp: -.1, cp: -.1, cw: -.8, ...arm(1, 1.2, 2.5, -.7, .2, .5, -.3), ...arm(-1, .6, 1.8, 1.2) }], [1.24, { hy: -.1, hw: .1, hp: .3, cp: .25, cw: .1, ...arm(1, .3, 2.4, 1.6, 0, .2, .7), ...arm(-1, 1.1, 1.3, -.2) }],
      [1.36, { hy: -.35, hw: .3, hp: .6, cp: .45, cw: .6, ...arm(1, -.35, 1.2, 1.5) }], [1.7, { jw: .5 }], [2.3, { _: 1 }]] },

  // sometimes follows a pounce: three slams, each throwing a bigger shockwave
  triple: { name: 'Triple slam', tell: [.3, 'amber'], voice: [.04, () => sfx.rear(.8)], tremble: [.4, .82, .025], track: [[0, .75, 3.2], [1.15, 1.8, 3.2], [2.2, 2.98, 3.2]], glow: ['both', .15, 3.16],
    decal: [.1, .9, 2.2, 1.9], decal2: [1.18, 1.98, 2.6, 1.9], decal3: [2.26, 3.16, 3.1, 1.9], move: [[.74, .9, .5, 2.1], [1.76, 1.98, .6, 2.1], [2.92, 3.16, .7, 2.1]],
    ev: [[.9, b => b.slam(1.9, 2.2, 24, { R: 7, dmg: 11, h: .55 })], [1.2, () => sfx.growl(.6)], [1.5, b => b.flash('amber')], [1.98, b => b.slam(1.9, 2.6, 28, { R: 11, dmg: 15, h: .85 }, 1.3)], [2.28, () => sfx.rear(.8)], [2.62, b => b.flash('amber')], [3.16, b => b.slam(1.9, 3.1, 34, { R: 17, dmg: 20, h: 1.15 }, 1.7)]],
    keys: [[0, { _: 1, hy: -.6, hp: .8, cp: .5, ...arms(.45, .16, 1.55, 0, -.3, .5) }], ...T3.flatMap((t, i) => pound(t, i)), [3.9, { jw: .7 }], [4.5, { hy: -.35, hp: .6, cp: .5, jw: .5, ...arms(.6, .5, 1.1) }], [5, { _: 1 }]] },

  pounce: { name: 'Pounce', tell: [.55, 'amber'], voice: [.05, () => sfx.growl(.8)], track: [[0, .9, 5]], glow: ['both', .4, 1.5],
    ev: [[.92, b => b.leap(.56, 2.1)], [1.48, b => b.slam(1.0, 2.3, 30, false, .8)]],
    keys: [[0, { _: 1 }], [.4, { hy: -.72, hz: -.2, hp: .85, cp: .1, np: -.1, jw: .5, ...arms(.7, .2, 1.1, 0, -.3, .4) }], [.55, { hr: .08 }], [.68, { hr: -.08 }], [.78, { hr: .08 }], [.88, { hr: 0, hy: -.82, hz: -.35 }],
      [.98, { hy: .1, hz: 0, hp: .5, cp: 0, np: .1, jw: .9, ...arms(.9, 2.7, .5, .1, .7, 0), fw: 1, flx: .35, fly: .1, flz: -.7, frx: -.35, fry: .1, frz: -.5 }], [1.28, { hp: .35, cp: -.15, ...arms(.85, 3.0, .1, .1, .6, -.4), fly: .5, flz: -.35, fry: .5, frz: -.3 }],
      [1.42, { hp: .7, cp: .4, ...arms(.5, 1.2, 1.5, 0, -.2, .5), fly: .1, flz: .1, fry: .1, frz: -.1 }], [1.48, { hy: -.62, hp: .85, cp: .5, np: .2, ...arms(.45, .16, 1.55, 0, -.3, .5), fly: 0, fry: 0, flz: .28, frz: -.28 }], [1.52, { fw: 0 }], [2.0, { jw: .4 }], [2.6, { _: 1 }]] },

  spin: { name: 'Turning backhand', tell: [.34, 'amber'], voice: [.02, () => sfx.bark()], glow: ['both', .15, .95],
    hits: [{ t: [.6, .98], part: 'both', dmg: 22, kind: 'heavy', post: 16 }], spin: [.55, 1.02, -Math.PI * 2],
    keys: [[0, { _: 1 }], [.3, { hy: -.4, hw: .4, cw: .8, hp: .25, cp: .1, nw: -1.0, jw: .6, ...arm(1, -.35, 1.4, .9, -.4), ...arm(-1, 1.1, 1.5, -.6, .3) }], [.54, { hy: -.46, cw: .9, nw: -1.2 }],
      [.66, { hw: -.2, cw: -.3, nw: -.3, hp: .3, ...arm(1, 1.75, 1.15, .1, .5), ...arm(-1, 1.7, 1.25, .2, .5) }], [.98, {}], [1.15, { hw: -.3, cw: -.5, nw: 0 }], [1.75, { _: 1 }]] },

  howl: { name: 'Howl', tell: [.4, 'amber'], voice: [.55, () => sfx.howl()], tremble: [.6, 2, .04], track: [[0, .5, 3]], decal: [0, .6, 4.2, 0],
    ev: [[.6, b => { b.quake(b.pos.x, b.pos.z, { r0: .8, R: 5.5, v: 10, h: .8, dmg: 5, kind: 'heavy' }); b.g.shake(1); }], [1, b => b.g.shake(.7)], [1.4, b => b.g.shake(.6)]],
    keys: [[0, { _: 1 }], [.4, { hy: -.5, hp: .7, cp: .6, np: .5, ...arms(.4, .8, .8) }], [.62, { hy: .1, hp: -.15, cp: -.35, np: -1.0, jw: 1.1, ...arms(1.35, 1.35, -.45, .4, 0, 0) }], [1.95, { np: -1.1 }], [2.5, { _: 1 }]] },
  // keep away too long and he drops to all fours and runs you down. The gallop itself is in gallop() and fours().
  stampede: { name: 'All-fours charge', dur: 99, tell: [.38, 'amber'], voice: [.08, () => sfx.growl(.9)], tremble: [.45, 1.05, .02], track: [[0, 1.0, 4.5]], glow: ['both', .3, 99], keys: [[0, { _: 1 }], [.3, { jw: .6 }], [1, { jw: .9 }]] },
  brake: { name: 'Skid', keys: [[0, { _: 1, jw: .7 }], [.7, { hy: -.5, hp: .75, cp: .5, jw: .5, ...arms(.75, .25, 1.15) }], [1.15, { hp: .7, jw: .35 }], [1.6, { _: 1 }]] },
  // answer to a critical hit: recoil, deep breath, then a cone of sound that stuns
  roar: { name: 'Stunning roar', tell: [.14, 'red'], red: 1, voice: [.3, () => sfx.inhale()], tremble: [.35, .84, .03], track: [[0, .46, 3.6]], cone: { at: .1, t: [.88, 1.34], r: 6.6, half: .56 },
    ev: [[.88, b => { sfx.roar(); b.g.shake(1); }], ...[.88, .98, 1.08, 1.18, 1.28].map(t => [t, b => b.wave()])],
    keys: [[0, { _: 1 }], [.12, { hy: -.05, hz: -.2, hp: .05, cp: -.05, np: -.35, cr: .2, ...arms(1.0, 1.5, .5) }], [.6, { hy: .06, hz: -.3, hp: -.22, cp: -.35, cr: 0, np: -.55, jw: .45, ...arms(1.15, 1.35, -.5, .2, 0, 0) }], [.8, { hz: -.34, np: -.6 }],
      [.9, { hy: -.3, hz: .25, hp: .55, cp: .32, np: -.05, jw: 1.3, ...arms(1.25, 1.2, 1.3, .35, .4, .1) }], [1.36, { np: 0 }], [1.55, { jw: .5 }], [2.1, { _: 1 }]] },
  // short stun from a shield charge; breaks off whatever he was doing
  daze: { name: 'Dazed', keys: [[0, { _: 1 }], [.1, { hy: -.02, hz: -.25, hp: -.15, cp: -.3, np: -.5, jw: .8, ...arms(1.35, 1.7, -.15) }], [.42, { hy: -.36, hz: -.1, hp: .4, cp: .45, np: .5, jw: .4, ...arms(.8, .75, .7) }], [.95, {}], [1.3, { _: 1 }]] },
  summon: { name: 'Call the pack', tell: [.3, 'amber'], voice: [.72, () => sfx.howl()], tremble: [.75, 2, .025], track: [[0, .5, 2]], ev: [[1.15, b => { b.g.pack.call(); b.g.shake(.4); }]],
    keys: [[0, { _: 1 }], [.45, { hy: -.32, hp: .55, cp: .5, np: .35, ...arms(.6, .75, .85) }], [.8, { hy: .08, hp: -.05, cp: -.25, np: -1.15, jw: .75, ...arms(.95, .95, -.15) }], [1.9, { np: -1.25, jw: .85 }], [2.4, { _: 1 }]] },
  // for the opening shot only: all show, touches nobody
  taunt: { name: 'Taunt', voice: [.42, () => sfx.roar()], tremble: [.45, 1.45, .035], track: [], ev: [[.45, b => b.g.shake(.8)], [.85, b => b.g.shake(.5)]], keys: [[0, { _: 1 }], [.32, { hy: -.1, hz: -.15, hp: .12, cp: .05, np: -.35, jw: .3, ...arms(.9, 1.0, .35) }], [.52, { hy: -.16, hz: .1, hp: .42, cp: .3, np: -.02, jw: 1.25, ...arms(1.22, 1.32, 1.3, .35, .45, .1) }], [1.45, { np: .04 }], [1.7, { jw: .5 }], [2.2, { _: 1 }]] },
  // over the fallen knight: one long howl at the sky, touches nobody
  triumph: { name: 'Victory howl', voice: [.62, () => sfx.howl()], tremble: [.66, 2.9, .025], track: [], ev: [[.66, b => b.g.shake(.5)], [1.55, () => sfx.howl(.8)]],
    keys: [[0, { _: 1 }], [.4, { hy: -.34, hp: .55, cp: .5, np: .35, ...arms(.55, .75, .8) }], [.72, { hy: .08, hz: -.08, hp: -.12, cp: -.32, np: -1.15, jw: .85, ...arms(1.25, 1.15, -.35, .4, 0, 0) }], [1.6, { cp: -.38, np: -1.25, jw: .7 }], [2.75, { np: -1.2, jw: .9 }], [3.4, { _: 1 }]] },
  laugh: { name: 'Laugh', dur: 2.5, track: [[0, .5, 3]], ev: Array.from({ length: 11 }, (_, i) => [.34 + i * .165, () => sfx.giggle(i)]),
    keys: [[0, { _: 1 }], [.3, { hy: .06, hp: -.1, cp: -.22, np: -.85, jw: .9, ...arm(1, .5, 1.75, 1.75, 0, .2, .3), ...arm(-1, .12, 1.35, .75, -.4, 0, .2) }], [1.2, { hp: .05, cp: -.1, np: -.55 }], [1.7, { hp: -.12, cp: -.28, np: -1.0, jw: 1, ...arm(1, .9, 1.3, .5) }], [2.15, {}], [2.5, { _: 1 }]] },
  enrage: { name: 'Enrage', tell: [.3, 'red'], voice: [.62, () => sfx.enrage()], tremble: [.1, 2.1, .06], track: [[0, .5, 3]], decal: [0, .75, 4.4, 0],
    ev: [[.75, b => { b.quake(b.pos.x, b.pos.z, { r0: .8, R: 7.5, v: 10, h: .95, dmg: 5, kind: 'heavy' }); b.g.shake(1.2); b.g.fx.rocks(b.pos.x, b.pos.z, 26, 7); b.g.note('Skarn is enraged'); }], [1.15, b => b.g.shake(.9)], [1.6, b => { b.g.shake(.9); b.g.fx.dust(b.pos.x, b.pos.z, 26, 6, .8, .4); }]],
    keys: [[0, { _: 1 }], [.6, { hy: -.55, hp: .85, cp: .75, np: .6, ...arms(.35, .6, .75) }], [.85, { hy: 0, hp: .05, cp: -.2, np: -.6, jw: 1.1, ...arms(1.35, 1.5, .1, .4, .2, .2) }], [1.7, { hy: .1, hp: -.2, cp: -.4, np: -1.05, jw: 1.2, ...arms(1.45, 1.75, -.35, .5, .2, 0) }], [2.1, {}], [2.6, { _: 1 }]] },
  // the two poses of the finishing cutscene; its timeline lives in cutscene.js
  finale: { dur: 99, keys: [[0, { _: 1 }], [.12, { hy: .02, hp: -.2, cp: -.3, np: -.55, jw: 1, ...arms(1.3, 1.9, -.2) }], [.7, { hy: -.74, hp: .45, cp: .4, np: .5, jw: .5, ...arms(.72, .3, .95) }], [.85, { hy: -.7 }], [1.0, { hy: -.76, hp: .4, cp: .35, np: .35, ...arms(.7, .24, .85) }]] },
  skewer: { dur: 99, tremble: [0, 99, .02], keys: [[0, { _: 1, hy: -.76, hp: .4, cp: .35, np: .35, ...arms(.7, .24, .85) }], [.09, { hz: -.18, hp: .3, cp: .25, np: -.5, jw: 1.1, ...arms(1.15, 1.2, .5) }], [.5, { hz: -.1, hp: .3, cp: .35, np: .1, jw: .7, ...arms(.6, 1.0, .95) }], [1.4, {}], [1.62, { hy: -.7, hp: -.12, cp: -.3, np: -1.0, jw: 1.25, ...arms(1.5, 1.5, -.3, .5, .2, 0) }], [3, { hy: -.62, hp: -.2, cp: -.4, np: -1.15, ...arms(1.6, 1.85, -.35, .5, .2, 0) }]] },
  stagger: { keys: [[0, { _: 1 }], [.14, { hy: 0, hp: -.2, cp: -.3, np: -.5, jw: .9, ...arms(1.3, 1.9, -.2) }], [.6, { hy: -.78, hp: .62, cp: .5, np: .55, jw: .5, ...arms(.55, .2, 1.05) }], [.75, { hy: -.72 }], [.9, { hy: -.78 }], [3.3, {}], [3.9, { _: 1 }]] },
  die: { keys: [[0, { _: 1 }], [.2, { hy: .02, hp: -.25, cp: -.35, np: -.7, jw: 1.1, ...arms(1.3, 1.8, -.3) }], [.9, { hy: -.75, hp: .2, cp: .1, np: -.5, ...arms(.9, .8, .3) }], [1.5, { hy: -.82, hp: .3, np: -.2, jw: .8 }],
    [2.1, { tp: 1.15, ty: -.62, fw: 1, flx: .38, fly: .35, flz: -.3, frx: -.38, fry: .3, frz: -.35, hp: .15, cp: .05, np: -.3, ...arms(.95, 2.3, .8) }], [2.2, { ty: -.68 }], [2.35, { tp: 1.2, ty: -.7, jw: .5 }], [3.2, { np: -.1, jw: .25 }]] },
};
export const BC = {}; for (const k in DEFS) BC[k] = makeClip(G0, DEFS[k]);
export const MOVES = ['flurry', 'slam', 'combo', 'bite', 'pounce', 'spin', 'double', 'howl', 'grab', 'enrage', 'roar', 'triple', 'summon', 'stampede'];
const NAME = 'Skarn, Gnawer of Kings';
const FAR = 7.2, FAR_T = .4, RUN_AT = 1.1; // metres and seconds away before he charges; length of the wind-up
const QUAD = pose({ hy: -.5, hz: -.1, hp: 1.02, cp: .3, np: -.12, fw: 1, bz: .75, sz: .75 }, G0);
const DEAD = new Set(['die', 'finale', 'skewer']);
const RAGE_AT = .33, GUARD = 1; // he enrages the moment his health falls to this share; seconds nothing can hurt him as he does
const RAGE_HP = .5; // enraging brings his health back up to this share of the maximum
const TRIPLE = .35; // chance that a pounce leads into the triple slam
const CRIT = .1, SHOCK = 1.25; // crit chance (double damage); damage multiplier while shocked

const SHOUT = { roar: .88, howl: .6, enrage: .66, summon: .74, taunt: .44, triumph: .66 }; // when the big voices let go: he fills his lungs up to then and empties them after
// his face follows the knight. turn: how far his head goes round from his chest, either way (radians, about 70 degrees); up, down: how far it tips; behind: with the knight this far round from straight ahead he starts to give up,
// and by the second he looks ahead again. on: 0 is off. Only Skarn, and only his head
export const GAZE = { on: 1, turn: 1.2, up: .5, down: .6, behind: [1.9, 2.6] };
const AWAY = new Set(['spin', 'howl', 'roar', 'enrage', 'summon', 'taunt', 'triumph', 'daze', 'stagger', 'die', 'finale', 'skewer']); // moves where his head has something else to do

const v1 = V(), v2 = V(), v3 = V(), pa = V(), pb = V(), pt = V();
export class Boss {
  // what makes him Skarn rather than some other boss (veyra.js answers these differently)
  get short() { return 'Skarn'; } get clips() { return BC; } get moves() { return MOVES; } get crits() { return true; } get tall() { return 0; } get epitaph() { return 'Beast slain'; } // crits: a critical hit makes him roar. tall: how much further back the camera stands
  greet() { sfx.growl(1.1); }
  cry(k) { k === 'yelp' ? sfx.yelp() : sfx.growl(.3); }
  makeWounds() { return new Wounds(this); }
  constructor(g, make = makeGnoll, name = NAME) {
    this.g = g; this.name = name; Object.assign(this, make(g.scene)); this.trails = [new Trail(g.scene, 0xff8a3c, .16), new Trail(g.scene, 0xff8a3c, .16)];
    this.pos = this.rig.root.position; this.vel = V(); this.target = new Float32Array(NC); this.wounds = this.makeWounds(); this.ablaze = new Ablaze(g, this, .95, 3.1, .34); // thin, so his wind-ups still show
    this.rig.onStep = (sp, f) => { const v = clamp(.35 + sp / 6, 0, 1); sfx.bigStep(v); g.fx.dust(f.pos.x, f.pos.z, 3, 1, .35, .28); if (sp > 3) g.shake(.08); };
    if (make === makeGnoll) this.rig.gaze = (p, h) => this.watch(p, h);
    this.reset();
  }
  reset() {
    this.look = { y: 0, p: 0, vy: 0, vp: 0 }; this.gz = { y: 0, p: 0 };
    for (const m of this.furMats) m.emissive.setHex(0xff3010); for (const m of this.claws) m.emissive.setHex(0xff5a0a);
    this.doll?.dispose(); this.doll = null; this.blow = null;
    this.hp = this.hpMax = 1250; this.posture = 0; this.postT = 0; this.phase = 1; this.pos.set(0, 0, 5); this.vel.set(0, 0, 0); this.rig.yaw = Math.PI; this.state = 'stalk'; this.clip = null; this.t = 0; this.wait = 1.6; this.last = ''; this.queue = []; this.strafe = 1; this.strafeT = 0; this.air = null; this.riposted = false; this.speed = 0;
    this.stains.clear(); this.surge = this.crowT = 0; this.crowed = false; this.wounds.reset(); this.shock = this.arcT = 0; this.wantRoar = false; this.quad = this.gal = 0; this.farT = 0; this.runCool = 4; this.bleed = 0; this.burn = 0; this.guard = 0; this.due = false; this.toil = 0; this.air01 = 0; this.airW = 1; this.rig.lung = 0; this.push = V(); this.rate = 1; this.rig.S = 1; this.feed = 0; this.dripT = 0; this.poolT = 0; this.rig.resetFeet(); this.rig.blend = 1; this.rig.apply(G0, .001); this.eyeFlash = 0; this.eyeRed = 0; this.gl = [0, 0]; for (const t of this.trails) t.a = [];
  }
  get alive() { return !DEAD.has(this.state); }
  act(n, fade = .14) {
    this.rig.fade(fade); this.state = n; this.clip = this.clips[n]; this.t = 0; this.hit = new Set(); this.evDone = new Set(); this.md = {}; if (!['stagger', 'die', 'throw', 'laugh', 'enrage', 'roar', 'daze', 'brake', 'taunt', 'triumph'].includes(n)) { this.last = n; }
    const c = this.clip, d = c.decal; if (d) this.dec = null;
  }
  stop(wait) { this.rig.fade(.2); this.state = 'stalk'; this.clip = null; this.wait = (this.g.pack.alive.length ? .7 : 0) + (wait ?? (this.phase === 3 ? rnd(.15, .5) : this.phase === 2 ? rnd(.25, .8) : rnd(.6, 1.35))); this.strafe = Math.random() < .5 ? -1 : 1; }
  flash(c) { this.eyeFlash = 1; this.eyeRed = c === 'red' ? 1 : 0; sfx.glint(c === 'red'); }
  fwd(d, out = v3) { return out.set(this.pos.x + Math.sin(this.rig.yaw) * d, 0, this.pos.z + Math.cos(this.rig.yaw) * d); }
  dist() { return Math.hypot(this.g.player.pos.x - this.pos.x, this.g.player.pos.z - this.pos.z); }
  toP() { return Math.atan2(this.g.player.pos.x - this.pos.x, this.g.player.pos.z - this.pos.z); }

  choose() {
    if (this.runCool <= 0 && this.dist() > FAR && this.g.player.free) { this.runCool = rnd(6, 9); this.queue = []; return 'stampede'; } // no leaping after a runner: he runs them down
    if (this.queue.length) return this.queue.shift();
    const d = this.dist() / this.rig.S, a = Math.abs(wrap(this.toP() - this.rig.yaw)), p2 = this.phase >= 2, heal = this.g.player.state === 'drink';
    const w = { flurry: d < 4.6 ? 3 : 0, combo: d < 4.4 ? 3 : 0, slam: d < 4.6 ? (p2 ? .8 : 2.2) : 0, double: d < 5 && p2 ? 2.4 : 0, bite: d > 1.8 && d < 5.4 ? 1.4 : 0, grab: d > 1.6 && d < 4.8 ? 1.6 : 0, pounce: d > 4.8 ? 4 : d > 3.4 ? .7 : 0, spin: a > 1.7 && d < 3.6 ? 9 : d < 1.9 ? .5 : 0 };
    if (this.g.pack.ready && this.hp < this.hpMax * .85) w.summon = 2.6;
    if (heal && d > 3) w.pounce += 5; if (w[this.last]) w[this.last] *= .2;
    let s = 0; for (const k in w) s += w[k]; let r = Math.random() * s; for (const k in w) if ((r -= w[k]) < 0) return k; return null;
  }
  update(h) {
    const g = this.g, R = this.rig, P = g.player; this.strafeT -= h; this.shock -= h; this.guard -= h; if (this.alive) this.wounds.update();
    if (this.due) { this.guard = GUARD; if (!this.air && P.state !== 'held') this.enrage(); } // in the air, or with the knight in his fist, he finishes that first
    if (this.bleed > 0) { this.bleed -= h; if (this.alive && g.mode === 'play') { this.bleedT = (this.bleedT || 0) - h; if (this.bleedT < 0) { this.bleedT = .035; const c = this.rig.chest.getWorldPosition(v1); g.fx.drip(c.x + rnd(-.5, .5) * R.S, c.y - rnd(0, .5) * R.S, c.z + rnd(-.5, .5) * R.S); } this.sear(9 * h); } }
    if (this.burn > 0) { this.burn -= h; if (this.alive && g.mode === 'play') { this.burnT -= h; if (this.burnT < 0) { this.burnT = .5; sfx.burn(); } this.sear(15 * h); } }
    if (this.feed > 0 && this.alive) { // drain: health flows in over .8s while blood streams to its jaws
      const q = Math.min(this.feed, this.hpMax * .125 * h); this.feed -= q; this.hp = Math.min(this.hpMax, this.hp + q); this.mouth.getWorldPosition(v1); P.rig.chest.getWorldPosition(v2); const T = .35;
      if (Math.random() < h * 110) g.fx.p(v2.x + rnd(-.15, .15), v2.y + rnd(-.15, .15), v2.z + rnd(-.15, .15), (v1.x - v2.x) / T, (v1.y - v2.y) / T + .8, (v1.z - v2.z) / T, { l: T, s: rnd(.07, .15), s1: .05, c: [.42, .015, .015], g: 4.5 });
    }
    const hurt = 1 - this.hp / this.hpMax; this.dripT -= h * hurt; // bleeds more the lower its health
    if (this.dripT < 0 && hurt > .15 && this.alive) { this.dripT = .09; this.rig.chest.getWorldPosition(v1); g.fx.drip(v1.x + rnd(-.4, .4), v1.y - .1, v1.z + rnd(-.4, .4)); }
    if (!this.alive && this.poolT > 0 && (this.poolT -= h) <= 0) { v3.copy(this.doll.chest); g.fx.splats.add(v3.x, v3.z, 5.2 * this.rig.S, { pool: true, t: 7 }); }
    if (this.postT > 0) this.postT -= h; else if (this.state !== 'stagger') this.posture = Math.max(0, this.posture - 5 * h);
    if (this.doll) { /* limp */ } else if (this.state === 'stalk') this.stalk(h); else { this.rate = !this.alive || ['stagger', 'howl', 'laugh', 'enrage', 'daze', 'summon', 'triumph'].includes(this.state) ? 1 : this.state === 'triple' ? [1, 1.06, 1.14][this.phase - 1] : [1, 1.1, 1.36][this.phase - 1]; // triple: a jump must fit between waves
      this.updateClip(h * this.rate); }
    if (this.doll) { this.t += h; this.doll.update(h); R.jaw.rotation.x = damp(R.jaw.rotation.x, .62, 3, h); this.eyeFlash = 0; return; }
    this.push.multiplyScalar(Math.exp(-6 * h)); this.pos.addScaledVector(this.vel, h).addScaledVector(this.push, h);
    const gait = this.state === 'stalk' && this.vel.length() > .35; R.feet(h, gait, this.vel);
    if (this.clip) sample(this.clip, this.t, this.target); else this.loco();
    const p = this.target, c = this.clip, tm = g.time;
    if (c && c.tremble && this.t > c.tremble[0] && this.t < c.tremble[1]) { const k = c.tremble[2] * clamp((this.t - c.tremble[0]) * 4); p[I.cr] += Math.sin(tm * 61) * k; p[I.ry] += Math.sin(tm * 71) * k; p[I.ly] += Math.cos(tm * 67) * k; p[I.cp] += Math.sin(tm * 53) * k * .6; }
    if (this.state === 'daze' && this.t > .3 && this.t < 1.1) { p[I.nr] += Math.sin(this.t * 19) * .3; p[I.hr] += Math.sin(this.t * 7) * .09; p[I.hx] += Math.sin(this.t * 7) * .07; }
    const q4 = this.state === 'stampede' || this.state === 'brake' && this.t < .55; this.quad = damp(this.quad, q4 ? 1 : 0, q4 ? 9 : 6, h); if (this.quad > .01) this.fours(p, h);
    if (this.state === 'laugh' && this.t > .3 && this.t < 2.2) { const q = Math.sin((this.t - .34) / .165 * Math.PI * 2); p[I.hy] += q * .045; p[I.cp] += q * .07; p[I.np] -= q * .09; p[I.jw] += q * .22; p[I.ry] += q * .09; p[I.ly] += q * .07; p[I.cr] += Math.sin(this.t * 9) * .05; }
    if (this.state === 'enrage') { const u = clamp((this.t - .75) / 1.1); if (this.t > .75 && this.surge > 0) { const q = Math.min(this.surge, this.surgeRate * h); this.surge -= q; this.hp += q; } this.rig.S = 1 + .5 * smooth(u) + Math.sin(u * Math.PI * 5) * .05 * (1 - u); } // swells in heaves
    if (this.state === 'stagger' && this.t > .9) p[I.cp] += Math.sin(this.t * 5) * .05;
    this.breathe(p, h); for (const s of [0, 1]) R.side[s].strike = this.striking(this.clip, this.t, s); R.apply(p, h); this.tail.rotation.z = Math.sin(tm * 2.6) * .35; if (this.clip) this.checkHits();
    if (P.state === 'held') { this.palm[1].getWorldPosition(v1); this.tips[1].getWorldPosition(v2); v1.lerp(v2, .5); P.carry(v1.x, v1.y - 1.38, v1.z, Math.atan2(this.pos.x - v1.x, this.pos.z - v1.z)); }
    this.eyeFlash = Math.max(0, this.eyeFlash - h * 1.7);
  }
  get tame() { return !!this.g.practice && !this.g.armed; } // practice: he starts nothing himself until his attacks are switched on
  stalk(h) {
    const g = this.g, P = g.player, R = this.rig, d = this.dist() / R.S, to = this.toP(), diff = wrap(to - R.yaw), engaged = g.mode === 'play' && P.hp > 0;
    if (P.hp <= 0 && !this.crowed && g.mode === 'dead') { this.queue = []; this.crowT = (this.crowT || 0) + h; if (this.crowT > .35) { this.crowed = true; this.act('triumph', .2); return; } }
    R.yaw = turn(R.yaw, to, (engaged ? 3 : .8) * h); let f = 0, s = 0;
    const tame = this.tame; if (tame) { this.queue = []; this.wantRoar = false; this.farT = 0; this.wait = Math.max(this.wait, 1.2); }
    if (engaged && g.active) {
      this.wait -= h; if (this.strafeT < 0) { this.strafeT = rnd(1, 2.4); if (Math.random() < .5) this.strafe *= -1; }
      f = d > 7 ? 4.6 : d > 3.6 ? 2.2 : d < 2.2 ? -1.2 : 0; s = d < 7 ? this.strafe * 1.3 : 0; if (this.phase === 3) { f *= 1.35; s *= 1.3; }
      if (!tame && this.phase < 3 && this.hp <= this.hpMax * RAGE_AT) { this.enrage(); return; }
      if (!tame && this.phase === 1 && this.hp < this.hpMax * .5) { this.phase = 2; this.act('howl'); return; }
      this.runCool -= h; const away = this.dist(), up = P.free && !['knock', 'stunned'].includes(P.state); this.farT = away > FAR && up ? this.farT + h : Math.max(0, this.farT - h * 2);
      if (this.farT > FAR_T && this.runCool <= 0 && !g.hold && !tame) { this.farT = 0; this.runCool = rnd(6, 9); this.act('stampede'); return; }
      if (this.wantRoar) { this.wantRoar = false; this.act('roar'); return; }
      if (g.force) { const m = g.force; g.force = null; if (m === 'enrage') { if (this.phase < 3) this.enrage(); } else this.act(m); return; }
      if (this.wait <= 0 && !g.hold && !tame) { const m = this.choose(); if (m && (Math.abs(diff) < .8 || m === 'spin')) { this.act(m); return; } }
    }
    const k = 1 - Math.exp(-5 * h), sy = Math.sin(R.yaw), cy = Math.cos(R.yaw); this.vel.x += (sy * f + cy * s - this.vel.x) * k; this.vel.z += (cy * f - sy * s - this.vel.z) * k;
  }
  // the surge is worked out once, as he starts: hits landed while he swells still count against it
  enrage() { this.due = false; this.phase = 3; this.guard = GUARD; this.cleanse(); this.air = null; this.pos.y = 0; this.vel.set(0, 0, 0); this.push.set(0, 0, 0); if (this.dec) this.dec.dead = true; this.surge = Math.max(0, this.hpMax * RAGE_HP - this.hp); this.surgeRate = this.surge / 1.1; this.act('enrage'); }
  cleanse() { this.burn = this.bleed = this.shock = this.posture = this.postT = 0; this.wantRoar = false; this.queue = []; } // throws off everything the knight has put on him
  // All damage goes through here. Reaching RAGE_AT always sets off the enrage, whatever state he is in, and no single blow can skip it. True if it did.
  lose(d) { this.hp -= d; if (this.phase === 3 || this.tame || this.g.mode !== 'play' || this.hp > this.hpMax * RAGE_AT) return false; this.hp = Math.max(1, this.hp); this.due = true; this.guard = GUARD; this.cleanse(); return true; }
  // Breathing: slow and shallow when fresh, faster and deeper the harder he works, the worse he is hurt, and once enraged.
  // The chest fills in every state; his posture only heaves with it between attacks, so wind-ups stay readable.
  breathe(p, h) {
    const s = this.state, c = this.clip, idle = s === 'stalk', over = c?.hits && this.t > Math.max(...c.hits.map(x => x.t[1])) + .2, limp = !this.alive && s !== 'finale';
    const work = idle ? clamp((this.vel.length() - 2.5) / 3) : ['laugh', 'stagger', 'daze'].includes(s) ? .3 : 1; this.toil += (work - this.toil) * (1 - Math.exp(-h / (work > this.toil ? 4 : 6)));
    const need = clamp(.55 * this.toil + .45 * (1 - this.hp / this.hpMax) + (this.phase === 3 ? .25 : 0)), deep = .5 + .5 * need, was = this.air01; this.air01 = (was + h * (.27 + .6 * need)) % 1; const u = this.air01;
    let want = deep * (u < .4 ? smooth(u / .4) : 1 - smooth(clamp((u - .44) / .46))); const at = SHOUT[s]; if (at) want = this.t < at ? 1.35 * smooth(this.t / at) : 1.35 * (1 - smooth(clamp((this.t - at) / 1.2))); if (limp) want = 0;
    this.rig.lung = damp(this.rig.lung, want, at ? 22 : 14, h); this.airW = damp(this.airW, idle || over || ['laugh', 'stagger', 'daze', 'finale'].includes(s) ? 1 : 0, 7, h);
    const q = (this.rig.lung - deep / 2) * this.airW; p[I.cp] -= q * .22; p[I.hp] += q * .04; p[I.np] += q * .07; p[I.hy] += q * .07; p[I.ry] += q * .14; p[I.ly] += q * .14; if (u > .44) p[I.jw] += Math.sin(clamp((u - .44) / .5) * Math.PI) * (.06 + .2 * need) * this.airW; // out through the mouth
    if (!limp && !at && u > .46 && u < .78 && Math.random() < h * (14 + 40 * need) * this.airW) { const y = this.rig.yaw + rnd(-.25, .25), Z = this.rig.S, v = rnd(.7, 1.5) * Z; this.mouth.getWorldPosition(v1); this.g.fx.p(v1.x, v1.y, v1.z, Math.sin(y) * v + this.vel.x, rnd(-.25, .15), Math.cos(y) * v + this.vel.z, { l: rnd(.4, .75), s: .1 * Z, s1: rnd(.35, .6) * Z, c: [.86, .8, .72], a: .1 + .12 * need, d: 2.2 }); }
  }
  // how far his head is turned from where the pose has it, so that he looks at the knight. p: the pose as it is right now
  watch(p, h) {
    const L = this.look, out = this.gz, g = this.g, P = g.player, G = GAZE, c = this.clip, t = this.t; if (!P?.rig || g.cut?.placed) { L.y = L.p = L.vy = L.vp = out.y = out.p = 0; return out; }
    const chest = p[I.hw] + p[I.cw]; let y = 0, q = 0, k = 1;
    if (G.on && !AWAY.has(this.state)) {
      v1.setFromMatrixPosition(P.rig.neck.matrixWorld); v2.setFromMatrixPosition(this.rig.neck.matrixWorld); const dx = v1.x - v2.x, dz = v1.z - v2.z, d = Math.hypot(dx, dz), to = wrap(Math.atan2(dx, dz) - this.rig.yaw);
      const w = (1 - smooth((Math.abs(to) - G.behind[0]) / (G.behind[1] - G.behind[0]))) * smooth((d - .25) / .6);
      y = clamp(to, chest - G.turn, chest + G.turn) * w; if (this.state !== 'laugh') q = (clamp(Math.atan2(v2.y - v1.y, d), -G.up, G.down) - p[I.np]) * w * (c ? .4 : .7); // mostly the move's own nod while he attacks: it is part of the warning
    }
    L.vy += (120 * (y - L.y) - 21 * L.vy) * h; L.vp += (120 * (q - L.p) - 21 * L.vp) * h; L.y += L.vy * h; L.p += L.vp * h; // a heavy head: a little behind a quick knight
    for (const H of c?.hits || []) if (H.part === 'head') k = Math.min(k, Math.max(1 - smooth((t - H.t[0] + .3) / .26), smooth((t - H.t[1] - .06) / .35))); // he bites where his body points, as drawn: whoever stepped aside in time stays out of his teeth
    out.y = clamp(p[I.nw] + L.y * k, Math.min(p[I.nw], chest - G.turn), Math.max(p[I.nw], chest + G.turn)) - p[I.nw]; out.p = L.p * k; return out;
  }
  loco() {
    const p = this.target, R = this.rig, sp = this.vel.length(), m = R.gaiting ? clamp(sp / 2.4, 0, 1.4) : 0, ph = R.phase * Math.PI * 2, tm = this.g.time, run = clamp((sp - 2.5) / 2.5); p.set(G0); const sw = Math.sin(ph) * m;
    p[I.hy] += Math.cos(ph * 2 + .6) * .06 * m; p[I.hr] += sw * .09; p[I.hw] += sw * .13; p[I.cw] -= sw * .22; p[I.cr] -= sw * .06; p[I.rz] += sw * .42; p[I.lz] -= sw * .42; p[I.ry] += Math.abs(sw) * .12; p[I.ly] += Math.abs(sw) * .12; p[I.hp] += run * .22; p[I.jw] += run * .3;
    p[I.nr] = Math.sin(tm * .7) * .1; /* watch() turns it to the knight */
    if (this.wounds.stage > 3) { const l = Math.max(0, Math.sin(ph)) * m; p[I.hy] -= .08 + l * .1; p[I.hr] += .07 + l * .13; p[I.cr] -= .1; } // limps on the bad leg
    if (this.phase >= 2) { p[I.jw] += .25; p[I.hp] += .06; }
  }
  updateClip(h) {
    const c = this.clip, g = this.g, R = this.rig, o = this.t, t = this.t += h, at = x => o < x && t >= x;
    if (c.voice && (at(c.voice[0]))) c.voice[1](); if (c.tell && at(c.tell[0])) this.flash(c.tell[1]);
    for (const dk of ['decal', 'decal2', 'decal3']) { const d = c[dk]; if (d && (at(d[0]) || (d[0] === 0 && o === 0))) this.dec = g.fx.decal(() => this.state === 'stagger' || !this.alive ? (this.dec.dead = true, this.pos) : this.fwd(d[3] * R.S), d[2] * R.S, (d[1] - d[0]) / this.rate); }
    if (c.cone) { const q = c.cone, Z = R.S; if (at(q.at)) this.dec = g.fx.cone(() => (this.state !== 'roar' && (this.dec.dead = true), this.fwd(.3 * Z)), () => R.yaw, q.r * Z, q.half, (q.t[0] - q.at) / this.rate);
      if (t > q.t[0] && t < q.t[1] && !this.hit.has('cone')) { const P = g.player, dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z; if (Math.hypot(dx, dz) < q.r * Z + .3 && Math.abs(wrap(Math.atan2(dx, dz) - R.yaw)) < q.half && P.take({ x: this.pos.x, z: this.pos.z, dmg: 0, stun: true, un: true }) === 'stun') this.hit.add('cone'); } }
    c.ev?.forEach((e, i) => { if (t >= e[0] && !this.evDone.has(i)) { this.evDone.add(i); e[1](this); } });
    if (this.clip !== c) return;
    for (const k of c.track || []) if (t > k[0] && t < k[1]) R.yaw = turn(R.yaw, this.toP(), k[2] * h);
    if (this.state === 'throw' && this.throwYaw != null && t > .5 && t < 1.2) R.yaw = turn(R.yaw, this.throwYaw, 1.4 * h);
    if (c.spin) R.yaw += rootSpeed([c.spin], t) * h;
    if (this.state === 'stampede') { this.gallop(h); return; }
    if (this.state === 'brake') this.vel.multiplyScalar(Math.exp(-3.4 * h));
    else if (this.air) { const a = this.air; a.t += h; const u = clamp(a.t / a.T); this.pos.x = lerp(a.x0, a.x1, u); this.pos.z = lerp(a.z0, a.z1, u); this.pos.y = 4 * a.H * u * (1 - u); this.vel.set(0, 0, 0); if (u >= 1) { this.pos.y = 0; this.air = null; } }
    else { // lunges close to a set gap from the player rather than a fixed distance
      const s = rootSpeed(c.move, t, (m, i) => this.md[i] ??= clamp(this.dist() - m[3] * R.S, .15, m[2] * R.S)) * this.rate, k = 1 - Math.exp(-35 * h); this.vel.x += (Math.sin(R.yaw) * s - this.vel.x) * k; this.vel.z += (Math.cos(R.yaw) * s - this.vel.z) * k;
    }
    if (this.state === 'stagger' && t > 3.4) this.posture = 0;
    if (this.state === 'pounce' && at(1.95) && g.mode === 'play' && Math.random() < TRIPLE) { this.queue = []; this.act('triple', .16); return; }
    if (t >= c.dur && this.alive) { const s = this.state; if (s === 'throw') { this.act('laugh', .22); return; } if (s === 'laugh') { this.stop(.9); return; } if (this.phase >= 2 && !this.queue.length && s === 'pounce' && Math.random() < .5) this.queue.push('combo'); this.stop(this.queue.length ? .05 : undefined); }
  }
  wave() { const Z = this.rig.S, p = this.fwd(.4 * Z), x = p.x, z = p.z, y = this.rig.yaw, fx = this.g.fx; fx.ring(x, z, { r0: .8 * Z, R: 6.8 * Z, v: 19 * Z, h: 2.1 * Z, arc: [y, .56] }); this.mouth.getWorldPosition(v1); for (let i = 0; i < 12; i++) { const a = y + rnd(-.5, .5), v = rnd(6, 15); fx.p(v1.x, v1.y, v1.z, Math.sin(a) * v, rnd(-2.5, 1.5), Math.cos(a) * v, { l: rnd(.3, .6), s: .15, s1: rnd(.5, 1.1), c: [.62, .56, .47], a: .35, d: 1.5 }); } }
  // charge: hard to turn at speed and fully committed up close, so a late sidestep beats it
  gallop(h) {
    const P = this.g.player, R = this.rig, g = this.g, S = R.S, t = this.t - RUN_AT; if (t < 0) { this.vel.multiplyScalar(Math.exp(-12 * h)); this.passed = 0; if (this.t > .4 && Math.random() < h * 16) g.fx.dust(this.pos.x + Math.sin(R.yaw) * S - Math.cos(R.yaw) * .5 * S, this.pos.z + Math.cos(R.yaw) * S + Math.sin(R.yaw) * .5 * S, 2, 1.8, .4, .4); return; }
    if (!this.hit.has('go')) { this.hit.add('go'); sfx.snarl(.9); g.shake(.3); g.fx.dust(this.pos.x, this.pos.z, 18, 4, .7, .45); }
    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz), sy = Math.sin(R.yaw), cy = Math.cos(R.yaw), ahead = dx * sy + dz * cy; if (d > 3.6 * S && ahead > 0) R.yaw = turn(R.yaw, this.toP(), 1.15 * h);
    const v = Math.min(1, .25 + t * 1.7) * (this.phase === 3 ? 14 : 11.5), k = 1 - Math.exp(-14 * h); this.vel.x += (sy * v - this.vel.x) * k; this.vel.z += (cy * v - this.vel.z) * k;
    const nx = this.pos.x + sy * .95 * S - P.pos.x, nz = this.pos.z + cy * .95 * S - P.pos.z; // head and shoulders do the ramming
    if (!this.hit.has('ram') && P.pos.y < 1.15 * S && Math.hypot(nx, nz) < .62 * S + .34) { const r = P.take({ x: this.pos.x, z: this.pos.z, dmg: 30, kind: 'heavy' }); if (r !== 'miss') { this.hit.add('ram'); sfx.land(1); g.shake(.8); if (r === 'hit') P.push.multiplyScalar(1.5); if (r === 'parry') { this.rig.flinch(-7, 0, 3); this.addPosture(38); } if (this.state === 'stampede') { this.act('brake', .12); this.vel.multiplyScalar(r === 'hit' ? .6 : .3); } return; } }
    if (ahead < -.8 * S) this.passed += h; const rad = Math.hypot(this.pos.x, this.pos.z), out = this.pos.x * sy + this.pos.z * cy > 0;
    if (this.passed > .12 || t > 2.8 || rad > 16 - 1.5 * S - .9 && out) { this.act('brake', .12); g.fx.dust(this.pos.x, this.pos.z, 26, 4.5, .8, .5); sfx.roll(); }
  }
  // four-legged pose: hands become front feet, hind legs bound together, spine flexes. Planted limbs track the ground exactly.
  fours(p, h) {
    const S = this.rig.S, v = this.vel.length() / S, m = clamp(v / 4), w = this.quad, q = this.qp ||= new Float32Array(NC); q.set(QUAD); const brake = this.state === 'brake', stride = lerp(1.6, 4.3, clamp(v / 10)), duty = lerp(.6, .3, clamp(v / 9)), old = this.gal; if (!brake) this.gal += v * h / stride; const G = this.gal * Math.PI * 2;
    const leg = (off, z0, lift) => { const u = ((this.gal + off) % 1 + 1) % 1, L = Math.min(stride * duty, 1.5); if (u < duty) return [L * (.5 - u / duty) + z0, 0]; const k = (u - duty) / (1 - duty); return [L * (-.5 + smooth(k)) + z0, Math.sin(k * Math.PI) * lift]; };
    for (const off of [0, .1, .5, .62]) if (m > .3 && Math.floor(this.gal + off) !== Math.floor(old + off)) { sfx.bigStep(.8); this.g.shake(.13); this.g.fx.dust(this.pos.x + rnd(-.5, .5), this.pos.z + rnd(-.5, .5), 5, 2.4, .5, .4); }
    const set = (o, x, y, z) => { q[I[o + 'x']] = x; q[I[o + 'y']] = y; q[I[o + 'z']] = z; }, A = m > .05 && !brake, hl = A ? leg(.0, -.12, .42) : [.16, 0], hr = A ? leg(.1, -.12, .42) : [-.34, 0], fl = A ? leg(.5, .98, .5) : [1.12, 0], fr = A ? leg(.62, .98, .5) : [.92, 0];
    if (this.state === 'stampede' && !A && this.t > .4) { const s = (this.t * 2.6) % 1; fr[0] += s < .4 ? .3 - s * 1.5 : -.3 + (s - .4); fr[1] += s < .4 ? 0 : Math.sin((s - .4) / .6 * Math.PI) * .28; } // paws at the ground
    set('fl', .34, hl[1], hl[0]); set('fr', -.34, hr[1], hr[0]); set('l', .46, .13 + fl[1], fl[0]); set('r', -.46, .13 + fr[1], fr[0]);
    if (A) { q[I.hp] += Math.sin(G + .5) * .17 * m; q[I.cp] -= Math.sin(G + .5) * .2 * m; q[I.hy] += Math.cos(G * 1 - 1.2) * .1 * m; q[I.np] += Math.sin(G + 1.2) * .08 * m; q[I.jw] = p[I.jw] + .15; q[I.hr] = Math.sin(G) * .04; } else q[I.jw] = p[I.jw]; if (brake) { q[I.hz] = -.3; q[I.hy] = -.62; q[I.hp] = .85; q[I.lz] += .2; q[I.rz] += .2; }
    for (let i = 0; i < NC; i++) p[i] = lerp(p[i], q[i], w);
  }
  leap(T, H) { const P = this.g.player, x = P.pos.x + P.vel.x * .22, z = P.pos.z + P.vel.z * .22, dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz) || 1, Z = this.rig.S, L = clamp(d - Z, .5, 9.5); this.air = { t: 0, T, H, x0: this.pos.x, z0: this.pos.z, x1: this.pos.x + dx / d * L, z1: this.pos.z + dz / d * L }; this.rig.yaw = Math.atan2(dx, dz); const e = { x: this.air.x1 + Math.sin(this.rig.yaw) * Z, y: 0, z: this.air.z1 + Math.cos(this.rig.yaw) * Z }; this.g.fx.decal(() => e, 2.3 * Z, T / this.rate); this.g.fx.dust(this.pos.x, this.pos.z, 14, 3, .5); sfx.bark(); sfx.heavySwing(); }
  area(fw, r, o) { const c = this.fwd(fw), P = this.g.player; if (Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < r + .15 && P.pos.y < 1) return P.take({ x: this.pos.x, z: this.pos.z, ...o }); }
  // A shockwave along the ground. Only a jump clears it: a roll or a raised shield does not.
  quake(x, z, o) {
    const p = this.g.player.pos, gap = Math.hypot(p.x - x, p.z - z) - o.r0; if (o.rim && gap > -.3 && gap < .5) { this.g.fx.ring(x, z, o); return; } // born right at his toes: no time to react, so it does not count
    this.g.fx.ring(x, z, { ...o, hit: R => { const P = this.g.player; if (Math.abs(Math.hypot(P.pos.x - x, P.pos.z - z) - R.r) > .3 || P.pos.y >= .4 || P.airborne && P.vy > 0) return; if (P.take({ x, z, dmg: o.dmg, kind: o.kind || 'light', wave: true }) !== 'miss') R.done = true; } });
  }
  slam(fw, r, dmg, wave, pow = 1) {
    fw *= this.rig.S; r *= this.rig.S;
    const c = this.fwd(fw), x = c.x, z = c.z, g = this.g; sfx.slam(); g.shake(1.1 * pow); g.stop(.05); g.fx.smash(x, z, r * .8, clamp(pow, .8, 1.5), (a, b) => Math.hypot(a, b) < 20 && !g.vents.list.some(q => q.inside(V(a, 0, b), .45)));
    const res = this.area(fw, r, { dmg, kind: 'heavy' }); if (res === 'parry') this.addPosture(26);
    const W = { R: 10.5, dmg: 15, h: .7, ...wave };
    if (wave) this.quake(x, z, { r0: r + .3, v: 10.5, rim: true, ...W }); // it starts at the edge of the slam, so whoever dodged that inside the circle is not caught twice
    else g.fx.ring(x, z, { r0: .8, R: r + .6, v: 9, h: .5 });
  }
  squeeze() { const P = this.g.player; if (P.state !== 'held') return; const at = P.rig.chest.getWorldPosition(V()); this.g.fx.blood(at, V(0, -.2, 0), 50); P.stains.splash(at, .8, .5); this.stains.splash(at, .8, .35); sfx.flesh(true); sfx.splat(false); this.g.shake(.4); P.dent(at, V(0, -.4, 0), .35, false); P.hurtHp(10); this.aimThrow(); }
  // a quarter of the time it lines the throw up with the nearest pillar
  aimThrow() { this.throwYaw = null; if (Math.random() < .75) return; let best = .45; const y = this.rig.yaw; for (const q of PILLARS) { const d = wrap(Math.atan2(q.x - this.pos.x, q.z - this.pos.z) - y); if (Math.abs(d) < best) { best = Math.abs(d); this.throwYaw = y + d; } } }
  release() { const P = this.g.player; if (P.state !== 'held') return; const y = this.throwYaw ?? this.rig.yaw; P.hurl(Math.sin(y) * 16, 3.6, Math.cos(y) * 16); sfx.heavySwing(); this.g.slow(.45, .16); sfx.bark(); this.g.shake(.7); }
  // fire: 15 at once, then 15 a second while he burns. Shock boosts it like any other damage, and it can finish him.
  ignite() { if (this.guard > 0) return; const fresh = this.burn <= 0; this.burn = BURNS; if (!fresh || !this.alive) return; this.burnT = .5; sfx.burn(true); if (!this.clip) sfx.growl(.4); this.rig.flinch(1.5, rnd(-3, 3), 0); this.sear(15); }
  wound() { if (this.guard > 0) return; if (this.bleed <= 0) this.g.note(`${this.short} is bleeding`); this.bleed = 5; } // cyclone: 9 a second for 5s, topped up by each hit
  sear(d) { if (this.guard > 0) return; if (this.shock > 0) d *= SHOCK; this.lose(d); this.g.dealt(d); if (this.hp <= 0) this.kill(); }
  kill() { const g = this.g; this.hp = 0; this.rig.lung = g.mode === 'play' ? this.rig.lung : 0; this.air = null; this.poolT = 1.8; g.fx.clear(); this.queue = []; if (this.dec) this.dec.dead = true;
    if (g.mode === 'play') { this.poolT = 0; this.pos.y = 0; this.push.set(0, 0, 0); this.vel.set(0, 0, 0); this.act('finale', .1); sfx.yelp(); sfx.die(); g.pack.scatter(); g.slow(.3, .9); g.onWin(); return; } // cutscene takes it from here
    this.act('die', .1); const y = this.rig.yaw, blow = this.blow || V(Math.sin(y), 0, Math.cos(y)).multiplyScalar(1.6), Z = this.rig.S;
    this.doll = new Ragdoll(this.rig, { vel: V(this.vel.x + this.push.x, 0, this.vel.z + this.push.z).clampLength(0, 5), blow, scene: g.scene, R: { belly: .3, neck: .22, head: .16, headY: .22, face: [.05, .48, .09], shoulder: .24, elbow: .13, wrist: .1, hip: .24, knee: .15, ankle: .1, toe: .07 },
      onThud: p => { sfx.slam(); g.shake(.9 * Z); g.fx.dust(p.x, p.z, 34, 4.5, .9, .5); g.fx.rocks(p.x, p.z, 12, 4); g.fx.blood(p.clone(), V(0, .5, 0), 90); } }); g.fx.clear(); sfx.die(); g.pack.scatter(); g.slow(.25, 1.1); /* the knight fell first: no victory */ }
  struck(big) { sfx.splat(big); sfx.flesh(big); } // what a blow on him sounds like
  addPosture(n) { if (this.guard > 0 || ['stagger', 'howl', 'die', 'throw', 'enrage'].includes(this.state)) return; this.posture += n; this.postT = 2.5; if (this.posture >= 100 && !this.air) { this.posture = 100; this.pos.y = 0; this.riposted = false; this.queue = []; this.act('stagger', .08); if (this.dec) this.dec.dead = true; this.cry('yelp'); this.g.stop(.16); this.g.slow(.35, .45); this.g.note('Staggered! Light attack up close'); } }
  // 1 while that hand's claws (0 left, 1 right) can land, easing in and out just before and after: then they point exactly as the move was drawn (see rig.js)
  striking(c, t, s) { let k = 0; if (c?.hits) for (const H of c.hits) if (H.part === 'both' || H.part === 'LR'[s]) k = Math.max(k, 1 - Math.max(0, H.t[0] - .06 - t, t - H.t[1] - .06) / .12); return smooth(k); }
  checkHits() {
    const c = this.clip, P = this.g.player; if (!c.hits) return;
    c.hits.forEach((H, i) => {
      const near = this.t > H.t[0] - .05 && this.t < H.t[1] + .05, on = this.t >= H.t[0] && this.t <= H.t[1]; if (!near) return;
      if (H.part !== 'head' && this.t - H.t[0] > -.05 && !this.hit.has('s' + i)) { this.hit.add('s' + i); sfx.claw(); for (const s of [0, 1]) if (H.part !== (s ? 'L' : 'R')) this.trails[s].a = []; }
      for (const s of H.part === 'head' ? [2] : H.part === 'both' ? [0, 1] : H.part === 'L' ? [0] : [1]) {
        if (s === 2) { this.skull.getWorldPosition(v1); this.mouth.getWorldPosition(v2); } else { this.palm[s].getWorldPosition(v1); this.tips[s].getWorldPosition(v2); this.trails[s].push(v1, v2); }
        if (!on || this.hit.has(i)) continue; v1.y += this.rig.sink; v2.y += this.rig.sink; // judged as if both stood on level ground
        const low = P.state === 'roll' ? .5 : 1.25; pa.set(P.pos.x, P.pos.y + .3, P.pos.z); pb.set(P.pos.x, P.pos.y + low, P.pos.z);
        if (segDist(v1, v2, pa, pb, pt) < .36 + (s === 2 ? .42 : .3) * this.rig.S) { const r = P.take({ x: this.pos.x, z: this.pos.z, dmg: H.dmg, kind: H.kind, un: H.un, grab: H.grab }); if (r === 'miss') continue; this.hit.add(i); if (r === 'hit' && H.heal) { this.feed = this.hpMax * H.heal; this.gore(); sfx.feed(); this.g.note('Skarn feeds on you'); } if (r === 'grab') { this.throwYaw = null; this.act('throw', .1); return; } if (r === 'parry') { this.rig.flinch(-5, 0, rnd(-3, 3)); this.addPosture((H.post || 12) * 1.35); } }
      }
    });
  }
  // the jaws close on him: a burst of blood over the knight, the ground and Skarn's own face
  gore() { const g = this.g, P = g.player, at = this.mouth.getWorldPosition(V()).lerp(P.rig.chest.getWorldPosition(V()), .6); g.fx.burst(at, this.phase === 3 ? 1.2 : 1); P.stains.splash(at, 1.5, .85); this.stains.splash(this.mouth.getWorldPosition(V()), 1.1 * this.rig.S, .8); for (let i = 0; i < 3; i++) g.fx.gush(P.rig.chest, at, 1.4); sfx.burst(); g.shake(1); }
  damage(d, post, at, dir, c, P, part, o = {}) {
    const g = this.g; if (!this.alive) return; if (this.guard > 0) { g.note(`${this.short} cannot be hurt yet`); sfx.glance(); g.fx.sparks(at, 16, [1, .5, .3], 6); return; } /* glances off */ if (this.state === 'stagger' && !c.crit) d *= 1.25;
    const crit = !c.crit && Math.random() < CRIT; if (crit) d *= 2; if (this.shock > 0) d *= SHOCK; if (o.charged) this.shock = 5;
    const raged = this.lose(d); g.dealt(d, crit); if (crit) { sfx.crit(); g.fx.sparks(at, 44, [1, .86, .4], 10); g.note('Critical hit'); g.stop(.15); g.fx.blood(at, dir, 70); }
    if (o.cap) { const s = P.state, y0 = P.rig.yaw, big = c.big || crit, stab = s === 'dash' || s === 'riposte', up = ['light3', 'heavy', 'airHeavy'].includes(s); // the cut follows the swing
      this.wounds.cut(o.cap, at, up ? V(rnd(-.3, .3), 1, rnd(-.3, .3)) : V(Math.cos(y0), s === 'light2' ? .2 : -.4 + rnd(-.15, .15), -Math.sin(y0)), stab ? .24 : big ? rnd(.6, .78) : rnd(.4, .56), stab ? .17 : big ? .19 : .13, stab); }
    g.fx.blood(at, V(dir.x * .6 - Math.sin(P.rig.yaw) * .7, .35, dir.z * .6 - Math.cos(P.rig.yaw) * .7), c.crit ? 90 : 35); g.fx.blood(at, dir, c.crit ? 170 : c.big ? 110 : 70); // back towards the knight, and along the cut
    g.fx.gush(part || this.rig.chest, at, c.crit ? 1.8 : c.big ? 1 : .6); this.stains.splash(at, c.crit ? 1.1 : c.big ? .8 : .62, c.crit ? .8 : c.big ? .55 : .42); this.struck(c.big, at, part || this.rig.chest); g.stop(c.stop ?? (c.crit ? .2 : c.big ? .11 : .065)); g.shake(c.crit ? .9 : c.big ? .5 : .28);
    const y = this.rig.yaw, side = dir.x * Math.cos(y) - dir.z * Math.sin(y), fr = dir.x * Math.sin(y) + dir.z * Math.cos(y), k = c.big ? 1.6 : 1; this.rig.flinch(fr * 2.6 * k, side * 4.2 * k, -side * 2.2 * k);
    if (!this.clip) { this.vel.addScaledVector(dir, c.big ? 1.6 : .7); this.vel.y = 0; }
    if (this.hp <= 0) { this.blow = V(dir.x, 0, dir.z).normalize().multiplyScalar(c.crit || c.big || crit ? 5.5 : 3.4); this.kill(); return; }
    if (raged) return; // no stagger, daze or roar on top: the enrage comes next
    this.addPosture(post);
    if (crit && this.crits && this.state !== 'roar') { this.wantRoar = true; // breaks off what it was doing, unless it cannot
      if (!o.blunt && !this.air && !this.tame && !['stagger', 'throw', 'howl', 'enrage', 'stalk'].includes(this.state) && P.state !== 'held') { this.wantRoar = false; this.queue = []; if (this.dec) this.dec.dead = true; this.act('roar', .1); } }
    if (o.blunt && !this.air && !['stagger', 'throw', 'howl', 'enrage'].includes(this.state)) { this.queue = []; if (this.dec) this.dec.dead = true; this.act('daze', .06); g.note('Dazed'); }
    if (c.crit) this.cry('yelp'); else if (Math.random() < .25) this.cry('growl');
  }
  // restless hands: single finger jerks, now and then a ripple across all four. Damped right down mid-attack so wind-ups stay readable.
  twitch(dt) {
    if (dt <= 0) return; if (this.ears) moveEars(this.ears, dt, !this.alive ? .8 : ['stalk', 'laugh', 'taunt'].includes(this.state) ? (this.phase === 3 ? .3 : 0) : 1, this.g.time); if (this.maw) moveMouth(this.maw, dt, this.g.time, this.rig.lung, ['stalk', 'laugh', 'daze', 'stagger'].includes(this.state) ? 0 : 1); const tm = this.g.time, s = this.state, live = this.alive ? 1 : clamp(1.6 - this.t * .4), busy = s === 'stalk' || s === 'laugh' ? 1 : ['daze', 'stagger', 'die'].includes(s) ? 1.25 : .22, amp = live * busy * (this.phase === 3 ? 1.35 : 1);
    this.ripple = (this.ripple ?? 1) - dt; if (this.ripple < 0) { this.ripple = rnd(1.4, 3.6); const i = Math.random() * 2 | 0; for (const f of this.fingers) if (f.i === i) f.t = .03 + (i ? f.k : 3 - f.k) * .075; }
    for (const f of this.fingers) { f.t -= dt; if (f.t < 0) { f.t = rnd(.5, 2.6); f.v += rnd(9, 19) * (Math.random() < .75 ? 1 : -.6) * amp; } f.v += (-240 * f.a - 15 * f.v) * dt; f.a = clamp(f.a + f.v * dt, -.55, 1.1);
      const hot = this.gl[f.i], idle = Math.sin(tm * 1.7 + f.k * .8 + f.i * 2) * .1 * live; f.g.rotation.x = f.x + f.a + idle - hot * .3; f.g.rotation.z = f.z * (1 + hot * .9 + Math.sin(tm * 1.1 + f.i) * .15) + f.a * .12; if (f.j) f.j.rotation.x = .38 + clamp(f.a, -.3, .8) * .7 + idle * .8 - hot * .24; }
    for (const q of this.toes) { q.t -= dt; if (q.t < 0) { q.t = rnd(1, 4.5); q.v += rnd(4, 9) * amp; } q.v += (-200 * q.a - 16 * q.v) * dt; q.a = clamp(q.a + q.v * dt, -.3, .6); const lift = clamp(q.f.y * 5), grip = this.rig.gaiting || lift > .1 ? 0 : clamp(-this.rig.cur[I.hy] * .5); q.g.rotation.x = .12 + lift * .55 - grip * .1 - q.a * .5; q.g.rotation.y = (q.k - 1.5) * (.23 + grip * .22 - lift * .1); } // toes curl in the air, splay under load
  }
  // visual-only: claw heat, eye flash
  draw(dt) {
    const cut = this.g.cut; if (cut) { for (const m of this.furMats) { m.emissive.setHex(0x2f86ff); m.emissiveIntensity = cut.heat * 1.5; } for (const m of this.claws) { m.emissive.setHex(0x2f86ff); m.emissiveIntensity = cut.heat * 4; } this.eyeMat.color.setHex(cut.heat > .05 ? 0xa8dcff : 0xff1a0a); return; }
    const c = this.clip, t = this.t, g = [0, 0]; let red = 0, unb = 0;
    if (c && this.alive) { if (c.glow && t > c.glow[1] && t < c.glow[2]) g[0] = g[1] = 1; for (const H of c.hits || []) if (t > H.t[0] - .42 && t < H.t[1]) { if (H.part === 'both' || H.part === 'L') g[0] = 1; if (H.part === 'both' || H.part === 'R') g[1] = 1; if (H.un) red = unb = 1; } }
    if (c && c.cone && this.alive && t < c.cone.t[1]) red = 1;
    if (this.shock > 0 && this.alive && dt > 0) { // electricity crawling over the body
      this.arcT -= dt; if (this.arcT < 0) { this.arcT = .05; const fx = this.g.fx, S = this.rig.S, on = () => { const [a, x, b, y, r] = this.caps[Math.random() * this.caps.length | 0], u = Math.random(), k = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).setLength((r + .16) * S); return () => x.clone().applyMatrix4(a.matrixWorld).lerp(y.clone().applyMatrix4(b.matrixWorld), u).add(k); }, a = on(), p = a();
        fx.bolt(a, on(), { n: 9, t: .13, w: .1 * S, amp: .22 * S }); for (let i = 0; i < 3; i++) fx.p(p.x, p.y, p.z, rnd(-3, 3), rnd(0, 4), rnd(-3, 3), { l: rnd(.25, .6), s: .06, s1: .02, c: [.35, .68, 1], g: 11, b: 1 }); if (fx.boltLight.intensity < 7) { fx.boltLight.position.copy(p); fx.boltLight.intensity = 7; } if (Math.random() < .4) sfx.crackle(); } }
    for (const s of [0, 1]) { this.gl[s] = damp(this.gl[s], g[s], g[s] ? 14 : 9, dt); this.claws[s].emissiveIntensity = this.gl[s] * (unb ? 1.3 : 3.2); if (g[s]) this.claws[s].emissive.setHex(unb ? 0xff0a05 : 0xff5a0a); }
    this.twitch(Math.min(dt, .03)); this.rd = damp(this.rd || 0, red, 9, dt); for (const m of this.furMats) m.emissiveIntensity = this.rd * .075;
    this.eyeMat.color.setHex(this.phase === 3 || this.eyeRed && this.eyeFlash > 0 || red ? 0xff1a0a : 0xffb347); if (!this.alive) this.eyeMat.color.setHex(0x221a12);
  }
}
