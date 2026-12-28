import * as T from 'three';
import { V, I, NC, ik2, pose, makeClip, sample, rootSpeed, clamp, lerp, damp, smooth, wrap, turn, segDist, rnd } from './rig.js';
import { makeKnight } from './models.js';
import { Trail } from './fx.js';
import { sfx } from './audio.js';
import { Ablaze, BURNS } from './vents.js';
import { Ragdoll } from './ragdoll.js';
import { Whirl, Mend } from './whirl.js';
import { Ghosts } from './ghosts.js';
import { Swap, WHEN } from './swap.js';

// ---------- poses (metres, radians; right hand is -X) ----------
const P0 = pose({ hy: -.05, hp: .06, hw: -.28, cp: .06, cw: .02, rx: -.4, ry: .93, rz: .16, bx: -.22, by: -.12, bz: 1, lx: .27, ly: 1.12, lz: .33, sx: .45, sy: .05, sz: 1 });
// running: tipped forward from the ankles, shield braced up in front, sword arm locked straight back and down (the target is past his reach, so the elbow stays out)
const PRUN = pose({ hy: -.012, hw: 0, hp: .25, cp: .13, cw: 0, rx: -.4, ry: .89, rz: -.32, bx: -.25, by: -.72, bz: -.65, lx: .13, ly: 1.23, lz: .45, sx: .2, sy: .03, sz: 1 }, P0);
const PGUARD = pose({ hy: -.12, hp: .1, hw: -.35, cp: .14, cw: .1, rx: -.4, ry: 1.0, rz: -.02, bx: -.1, by: .35, bz: 1, lx: .07, ly: 1.24, lz: .47, sx: .05, sy: .02, sz: 1 }, P0);

// standing still: a swordsman's stance, left foot forward, back foot turned out, knees soft. Only laid over P0 and AXE0 while he stands (locoPose), so every move still starts and ends where it did
const STAND = { feet: [[.13, .24, .1], [.2, -.22, .9]], pose: { hy: .095, hz: -.01, hp: -.03, hw: -.16, cw: .16, cp: -.02, ry: .06, ly: .06 }, axe: .02 }, chans = o => Object.entries(o).map(([c, v]) => [I[c], v]), STANDS = chans(STAND.pose);
// and never quite still in it. breath: his chest fills and lifts him, the hands ride up with it. sway: his weight goes round over his planted feet, side to side and heel to toe, blade and shield drifting after it. 1 is as drawn, 0 is off
export const IDLE = { breath: 1, sway: 1 };
const BREATH = chans({ hy: .013, hz: -.004, cp: -.05, np: -.02, rx: -.01, ry: .024, rz: -.006, by: .03, lx: .008, ly: .026, lz: -.006 }), SIDE = chans({ hx: .026, hr: -.022, cr: .032, nr: .01, rx: .021, lx: .021, bx: .025 }), ROCK = chans({ hz: .021, hy: -.009, hp: .014, cp: .008, rz: .021, lz: .025, by: -.03 }), TWIST = chans({ hw: .026, cw: .022, rz: .015, lz: -.015 });

// his face follows the boss. turn: how far his head goes round from his chest, either way (radians, about 70 degrees); up, down: how far it tips; behind: with the boss this far round from straight ahead he starts to give up,
// and by the second he looks where he is going, so his head never swings from one shoulder to the other. on: 0 is off. Only the head moves
export const GAZE = { on: 1, turn: 1.2, up: .6, down: .5, behind: [1.9, 2.6] };
// the axe on foot, between attacks: held closer and more across him than the attacks start from, so that both hands reach it. pose: laid over AXE0, run: over AXERUN
export const PORT = { pose: { rx: .08, ry: .12, rz: -.08, bx: -.25, by: -.15 }, run: { rx: .06, rz: -.1 } };
const HAFT = [.13, .4], REACH = .584, hS = V(), hB = V(), hV = V(), hP = V(); // the axe: how far below his right hand the left one may take the haft (metres), and how far that arm reaches
const AWAY = new Set(['drink', 'cyclone', 'held', 'thrown', 'impaled', 'stunned', 'snared', 'die']), gz = V(), gk = V(); // moves where his head has something else to do

// the shield when he is not behind it: carried a little lower than the poses are drawn (drop, metres). In a sword attack the hand also stays this far in front of his chest and out to the side, however he twists,
// so the arm is always behind the shield (strapped() in rig.js does the rest). Only the left arm: the sword goes where it always went
const CARRY = { drop: .1, fore: .27, side: .4, ease: .08 }, RAISED = new Set(['brace', 'charge', 'bash', 'skid']), least = (a, b) => b + (a - b + Math.hypot(a - b, CARRY.ease)) / 2;
const cM = new T.Matrix4(), cI = new T.Matrix4(), cQ = new T.Quaternion(), cE = new T.Euler(0, 0, 0, 'YXZ'), cP = V(), ONE = V(1, 1, 1);

// hit:[from,to]  move:[[from,to,metres]]  cancel: earliest time into another action
const PBALL = pose({ hw: 0, hp: .5, cp: .85, np: 1.1, ty: -.5, fw: 1, flx: .13, fly: .42, flz: .3, frx: -.16, fry: .36, frz: .18, rx: -.42, ry: 1.05, rz: .38, bx: -.8, by: .1, bz: .3, lx: .36, ly: 1.05, lz: .4, sx: .4, sz: 1 }, P0);
export const CLIPS = {
  light1: { hit: [.2, .34], move: [[.1, .32, .85]], cancel: .43, dmg: 26, post: 6, sta: 15, keys: [[0, { _: 1 }],
    [.14, { hy: -.1, hw: -.55, cw: -.6, cp: .05, rx: -.5, ry: 1.45, rz: -.2, bx: -.35, by: .75, bz: -.6, lx: .3, ly: 1.2, lz: .36 }],
    [.19, { hw: -.6, cw: -.68, rx: -.53, ry: 1.46, rz: -.23, bx: -.45, by: .62, bz: -.72 }],
    [.265, { hw: -.05, cw: 0, hp: .14, cp: .16, rx: -.18, ry: 1.22, rz: .58, bx: -.45, by: .12, bz: .95, lx: .38, ly: 1.1, lz: .15 }],
    [.335, { hy: -.15, hw: .25, cw: .5, rx: .36, ry: 1.0, rz: .42, bx: .95, by: -.2, bz: .3 }],
    [.42, { hw: .3, cw: .62, rx: .44, ry: .96, rz: .24, bx: .85, by: -.25, bz: -.5 }], [.52, {}], [.78, { _: 1 }]] },
  light2: { hit: [.19, .33], move: [[.1, .3, .85]], cancel: .43, dmg: 26, post: 6, sta: 15, keys: [[0, { _: 1, hw: .3, cw: .62, rx: .44, ry: .96, rz: .24, bx: .85, by: -.25, bz: -.5 }],
    [.13, { hy: -.12, hw: .35, cw: .72, rx: .42, ry: 1.2, rz: .12, bx: .72, by: .3, bz: -.65, lx: .42, ly: 1.05, lz: -.05 }], [.18, { cw: .76 }],
    [.255, { hw: 0, cw: 0, hp: .14, rx: 0, ry: 1.2, rz: .6, bx: .35, by: .05, bz: 1 }],
    [.325, { hw: -.4, cw: -.5, rx: -.52, ry: 1.12, rz: .33, bx: -1, by: .1, bz: .15 }],
    [.41, { cw: -.62, rx: -.6, ry: 1.12, rz: .1, bx: -.8, by: .15, bz: -.55 }], [.52, {}], [.8, { _: 1 }]] },
  light3: { hit: [.29, .42], move: [[.18, .4, 1.15]], cancel: .6, dmg: 38, post: 10, sta: 19, big: 1, keys: [[0, { _: 1, hw: -.4, cw: -.62, rx: -.6, ry: 1.12, rz: .1, bx: -.8, by: .15, bz: -.55 }],
    [.18, { hy: .02, hw: -.4, cw: -.4, hp: -.08, cp: -.18, rx: -.26, ry: 1.84, rz: -.06, bx: .1, by: .5, bz: -.85, lx: .3, ly: 1.3, lz: .4 }], [.26, { cp: -.24, by: .35, bz: -.95 }],
    [.33, { hw: -.1, cw: 0, hp: .15, cp: .15, rx: -.14, ry: 1.6, rz: .52, bx: 0, by: .75, bz: .7, lx: .4, ly: 1.05, lz: .1 }],
    [.405, { hy: -.26, hp: .3, cp: .38, cw: .2, rx: -.04, ry: .84, rz: .62, bx: .05, by: -.3, bz: .95 }], [.48, { hy: -.28, rx: -.02, ry: .74, rz: .54, by: -.42 }], [.66, {}], [.98, { _: 1 }]] },
  heavy: { hit: [.56, .7], move: [[.42, .68, 1.6]], cancel: .92, dmg: 60, post: 22, sta: 28, big: 1, hold: .4, keys: [[0, { _: 1 }],
    [.3, { hy: -.18, hw: -.7, cw: -.65, hp: .05, cp: -.1, rx: -.46, ry: 1.7, rz: -.26, bx: .2, by: .2, bz: -1, lx: .16, ly: 1.32, lz: .45, sx: .2 }], [.42, { hy: -.2, cw: -.75, ry: 1.73 }],
    [.53, { hy: .03, cw: -.5, hp: .02, rx: -.32, ry: 1.86, rz: 0, bx: .05, by: .75, bz: -.65 }],
    [.6, { hw: -.1, cw: .05, hp: .25, cp: .2, rx: -.14, ry: 1.55, rz: .55, bx: 0, by: .7, bz: .75, lx: .42, ly: 1, lz: 0 }],
    [.675, { hy: -.34, hp: .42, cp: .42, cw: .25, rx: 0, ry: .7, rz: .62, bx: .1, by: -.35, bz: .95 }], [.75, { ry: .62, by: -.4 }], [.98, {}], [1.32, { _: 1 }]] },
  // sprint attack: drops into a low slide behind the point of the blade. Speed comes from slide().
  dash: { hit: [.15, .56], cancel: .68, dmg: 42, post: 12, sta: 20, big: 1, keys: [[0, { _: 1 }],
    [.1, { hy: -.3, hw: -.7, cw: -.55, hp: .3, cp: .1, np: .1, rx: -.44, ry: 1.02, rz: -.36, bx: .06, by: .1, bz: 1, lx: .2, ly: 1.15, lz: .42, fw: .6, flx: .15, fly: .02, flz: .42, frx: -.17, fry: .02, frz: -.42 }],
    [.18, { hy: -.46, hz: .05, hw: .15, cw: .5, hp: .5, cp: .12, np: .05, rx: -.05, ry: 1.02, rz: .86, bx: 0, by: .08, bz: 1, lx: .5, ly: .95, lz: -.25, sx: 1, sz: .1, fw: 1, flz: .58, frz: -.72, fry: .06 }],
    [.5, { hy: -.48, hp: .46 }], [.6, { fw: 1 }], [.72, { hy: -.3, fw: 0, hp: .3, cw: .2, rz: .6 }], [1.0, { _: 1 }]] },
  riposte: { hit: [.42, .55], move: [[.22, .46, 1.3]], cancel: 1.15, dmg: 150, post: 0, sta: 0, big: 1, crit: 1, keys: [[0, { _: 1 }],
    [.26, { hy: -.2, hw: -.7, cw: -.6, hp: .1, rx: -.45, ry: 1.3, rz: -.4, bx: .05, by: .1, bz: 1, lx: .2, ly: 1.25, lz: .45 }], [.4, { rz: -.44 }],
    [.47, { hy: -.2, hw: .2, cw: .55, hp: .32, rx: -.05, ry: 1.35, rz: .85, by: .16, lx: .42, ly: 1.05, lz: -.1 }], [.8, {}], [.98, { hw: -.3, cw: -.3, rx: -.45, ry: 1.2, rz: .1, bx: -.3 }], [1.35, { _: 1 }]] },
  // airborne: legs are posed by airLegs(), t of airHeavy waits at .3 until the ground is close
  jump: { cancel: 99, dur: 99, keys: [[0, { _: 1 }], [.06, { hy: -.3, hw: -.1, hp: .4, cp: .25, rx: -.42, ry: .8, rz: -.25, lx: .4, ly: .95, lz: .05 }], [.2, { hy: .03, hp: .05, cp: -.08, rx: -.5, ry: 1.3, rz: .25, by: .1, lx: .42, ly: 1.35, lz: .3 }], [.55, { hy: -.05, hp: .18, cp: .15, rx: -.62, ry: 1.3, rz: .05, lx: .58, ly: 1.28, lz: .15 }]] },
  land: { cancel: .07, keys: [[0, { _: 1 }], [.06, { hy: -.32, hp: .32, cp: .25, rx: -.5, ry: .85, rz: .1, lx: .42, ly: .95, lz: .25 }], [.28, { _: 1 }]] },
  airLight: { hit: [.13, .29], cancel: .38, dmg: 30, post: 9, sta: 15, keys: [[0, { _: 1 }],
    [.1, { hw: -.8, cw: -.8, hp: .1, rx: -.52, ry: 1.4, rz: -.25, bx: -.7, by: .3, bz: -.6, lx: .25, ly: 1.3, lz: .4 }],
    [.2, { hw: .1, cw: .1, hp: .3, cp: .25, rx: -.05, ry: 1.12, rz: .6, bx: -.2, by: -.35, bz: .95, lx: .5, ly: 1.2, lz: 0 }],
    [.28, { hw: .6, cw: .7, rx: .4, ry: 1.02, rz: .35, bx: 1, by: -.25, bz: 0 }], [.4, { cw: .8, rx: .45, bx: .8, bz: -.55 }], [.62, { _: 1 }]] },
  airHeavy: { hit: [.31, .46], cancel: .78, dmg: 74, post: 28, sta: 26, big: 1, keys: [[0, { _: 1 }],
    [.2, { hy: .02, hw: -.15, hp: -.15, cp: -.35, np: .3, rx: -.18, ry: 1.88, rz: -.12, bx: .05, by: .3, bz: -1, lx: .22, ly: 1.6, lz: .3 }], [.3, { cp: -.4 }],
    [.35, { hp: .2, cp: .2, rx: -.1, ry: 1.55, rz: .56, bx: 0, by: .6, bz: .8, lx: .45, ly: 1.05, lz: 0 }],
    [.4, { hy: -.42, hw: 0, hp: .5, cp: .45, np: .1, rx: 0, ry: .6, rz: .62, by: -.4, bz: .92 }], [.7, {}], [1.08, { _: 1 }]] },
  stunned: { cancel: 2, dur: 2, keys: [[0, { _: 1 }], [.12, { hy: -.1, hz: -.12, hw: 0, hp: -.22, cp: -.3, np: -.35, rx: -.66, ry: 1.3, rz: -.05, lx: .66, ly: 1.3, lz: -.05, sx: 1, sz: .3 }], [.45, { hy: -.24, hz: 0, hp: .25, cp: .38, np: .75, rx: -.42, ry: .74, rz: .22, bx: -.1, by: -.75, bz: .7, lx: .4, ly: .8, lz: .2, sx: .8, sy: -.4, sz: .6 }], [1.75, {}], [2, { _: 1 }]] },
  impale: { cancel: 99, dur: 99, keys: [[0, { _: 1 }], [.16, { hy: -.18, hw: -.75, hp: .12, cp: 0, cw: -.6, rx: -.42, ry: 1.12, rz: -.42, bx: .06, by: .1, bz: 1, lx: .16, ly: 1.3, lz: .5 }], [.3, { hy: -.26, hw: .15, hp: .38, cp: .15, cw: .5, rx: -.02, ry: 1.28, rz: .84, bx: 0, by: .12, bz: 1, lx: .3, ly: 1.15, lz: .3 }], [.5, { hy: -.3, hp: .42, ry: 1.3, by: .16 }]] },
  // winds right back and hurls the sword up over his head; it leaves his hand at .6 (doom.js)
  lob: { cancel: 99, dur: 99, keys: [[0, { _: 1 }], [.32, { hy: -.24, hw: -.85, hp: -.05, cw: -.8, cp: -.22, np: -.5, rx: -.5, ry: 1.1, rz: -.52, bx: -.15, by: -.35, bz: -.95, lx: .28, ly: 1.62, lz: .42, sx: .3, sy: .5 }], [.48, { hy: -.28, cw: -.88 }], [.62, { hy: .04, hw: .3, hp: .12, cw: .55, cp: -.12, np: -.6, rx: -.12, ry: 1.98, rz: .4, bx: 0, by: .9, bz: .45, lx: .5, ly: 1.05, lz: -.1 }], [.85, { hy: -.1, hp: .25, rx: .1, ry: 1.5, rz: .6 }], [1.5, { hy: -.05, hw: -.1, hp: 0, cw: 0, cp: -.12, np: -.6, rx: -.36, ry: .95, rz: .12, lx: .36, ly: 1.0, lz: .2 }], [3.2, {}], [3.5, { hy: -.3, hp: .3, cp: .25, np: .1, lx: .05, ly: 1.45, lz: .42, sx: .02, sz: 1 }], [5.2, {}], [5.9, { _: 1 }]] },
  // the sword up over his head in both the storm and the souls, then slowly down (reaping.js)
  raise: { cancel: 99, dur: 99, keys: [[0, { _: 1 }], [.4, { hy: -.2, hw: -.3, hp: .16, cp: .16, cw: -.25, np: .1, rx: -.3, ry: .95, rz: .25, bx: -.2, by: -.2, bz: 1, lx: .32, ly: 1.0, lz: .2 }], [.85, { hy: .03, hw: .05, hp: -.04, cp: -.16, cw: .12, np: -.55, rx: -.13, ry: 2.0, rz: .1, bx: .02, by: 1, bz: .06, lx: .46, ly: 1.02, lz: -.06 }], [1.25, {}], [1.45, { hy: -.12, cp: -.06, np: -.4, ry: 1.95 }], [2.7, { hy: -.08, cp: -.2, np: -.6 }], [4.5, { hy: -.12, cp: -.24 }], [6.2, { hy: -.16, cp: -.28, np: -.66 }], [6.9, { hy: -.02, cp: -.05, np: -.4 }], [8.1, { hy: 0, hp: 0, cp: .04, np: .22, rx: -.12, ry: 1.28, rz: .46, bx: -.1, by: .75, bz: .3 }], [9.3, { cw: -.1, np: .12, rx: -.36, ry: .92, rz: .12, bx: -.25, by: -.75, bz: .5, lx: .36, ly: .98, lz: .16 }]] },
  brace: { cancel: 99, dur: 99, keys: [[0, { _: 1 }], [.1, { hy: -.34, hw: -.4, hp: .3, cp: .3, np: .45, lx: .02, ly: 1.42, lz: .42, sx: .02, sy: .12, sz: 1, rx: -.42, ry: .95, rz: -.05 }], [1, { hy: -.28 }]] },
  snared: { cancel: 99, dur: 99, keys: [[0, { _: 1 }], [.12, { hy: -.2, hp: .3, cp: .3, np: .45, rx: -.5, ry: 1.0, rz: .3, bx: -.2, by: -.6, bz: .7, lx: .42, ly: 1.05, lz: .3, sx: .6, sy: -.3, sz: .7 }]] }, // dead hands round his legs
  held: { cancel: 99, dur: 99, keys: [[0, { _: 1 }], [.15, { hw: 0, hp: -.1, cp: -.15, np: -.35, rx: -.3, ry: 1.42, rz: .3, bx: -.6, by: -.6, bz: .3, lx: .3, ly: 1.4, lz: .3, sx: 1, sz: .2, fw: 1, flx: .13, fly: .12, flz: .1, frx: -.13, fry: .05, frz: -.12 }]] },
  thrown: { cancel: 99, dur: 99, keys: [[0, { _: 1 }], [.12, { hw: 0, hp: .3, cp: .3, np: .4, rx: -.62, ry: 1.45, rz: .3, lx: .62, ly: 1.5, lz: .3, sx: 1, sz: .2, fw: 1, flx: .22, fly: .25, flz: .4, frx: -.22, fry: .15, frz: .5 }]] },
  impaled: { cancel: 99, dur: 99, keys: [[0, { _: 1 }], [.05, { hw: 0, hp: .1, hz: .1, cp: -.35, np: -.6, rx: -.75, ry: 1.5, rz: .15, bx: -.3, by: -1, bz: 0, lx: .75, ly: 1.5, lz: .15, sx: 1, sz: .1, fw: 1, flx: .18, fly: .2, flz: .4, frx: -.18, fry: .12, frz: .45 }], [.3, { cp: .3, np: .8, rx: -.55, ry: 1.0, rz: .25, lx: .55, ly: 1.0, lz: .3, flz: .12, frz: .15, fly: .05, fry: .02 }]] },
  // shield charge: legs run (see update), the body stays tucked behind the shield
  charge: { cancel: 99, dur: 99, sta: 28, dmg: 70, post: 42, big: 1, keys: [[0, { _: 1 }], [.12, { hy: -.2, hw: -.5, hp: .5, cp: .2, cw: .1, np: .05, rx: -.5, ry: .95, rz: -.4, bx: -.1, by: .1, bz: 1, lx: .03, ly: 1.24, lz: .62, sx: .02, sy: .06, sz: 1 }]] },
  bash: { cancel: .42, keys: [[0, { _: 1, hy: -.2, hw: -.5, hp: .5, cp: .2, lx: .03, ly: 1.24, lz: .62, sx: .02, sz: 1, rx: -.5, ry: .95, rz: -.4 }], [.07, { hy: -.12, hw: .1, hp: .35, cw: -.35, lx: .02, ly: 1.42, lz: .78, sy: .25 }], [.2, {}], [.62, { _: 1 }]] },
  skid: { cancel: .38, keys: [[0, { _: 1, hy: -.2, hw: -.5, hp: .5, cp: .2, lx: .03, ly: 1.24, lz: .62, sx: .02, sz: 1, rx: -.5, ry: .95, rz: -.4 }], [.16, { hy: -.3, hz: -.12, hp: -.1, cp: .1, lx: .15, ly: 1.15, lz: .5 }], [.55, { _: 1 }]] },
  // t waits at .3 while the turns are counted in updateClip
  cyclone: { hit: [.28, .34], cancel: .58, dmg: 12, post: 5, sta: 24, big: 1, stop: .035, keys: [[0, { _: 1 }], [.18, { hy: -.2, hw: -.5, cw: -.55, hp: .12, cp: .05, rx: -.42, ry: 1.2, rz: .12, bx: -.9, by: .12, bz: -.4 }], [.28, { hy: -.16, hw: .1, cw: .15, hp: .1, cp: .02, rx: -.1, ry: 1.16, rz: .56, bx: -.12, by: .02, bz: 1, fw: 1, flx: .2, fly: .02, flz: .1, frx: -.2, fry: .05, frz: -.12 }], [.34, {}], [.42, { fw: 0 }], [.46, { hy: -.24, hw: .3, cw: .4, hp: .3, cp: .2, rx: .2, ry: .9, rz: .5, bx: .6, by: -.35, bz: .7 }], [.56, {}], [.82, { _: 1 }]] },
  roll: { move: [[0, .5, 4.1]], cancel: .5, sta: 19, keys: [[0, { _: 1, hy: -.15, hp: .3, tp: 0 }],
    [.1, { hw: 0, cw: 0, hp: .4, cp: .7, np: 1.1, tp: .75, ty: -.32, fw: 1, flx: .12, fly: .3, flz: -.15, frx: -.12, fry: .32, frz: -.12, rx: -.32, ry: 1.0, rz: .4, bx: -.7, by: .1, bz: .5, lx: .24, ly: 1.1, lz: .42, sz: 1 }],
    [.24, { hp: .45, cp: .95, tp: 3.1, ty: -.5, fly: .5, flz: .3, fry: .5, frz: .3 }], [.38, { cp: .8, tp: 5.3, ty: -.42 }],
    [.47, { hy: -.3, hp: .3, cp: .35, np: .1, tp: Math.PI * 2, ty: -.02, fly: 0, flz: .15, fry: 0, frz: -.15 }], [.5, { fw: .4 }], [.56, { fw: 0 }], [.7, { _: 1, tp: Math.PI * 2 }]] },
  back: { move: [[0, .26, -2.1]], cancel: .34, sta: 12, keys: [[0, { _: 1 }], [.12, { hy: -.02, hp: -.12, cp: .22, lx: .1, ly: 1.2, lz: .45 }], [.28, { hy: -.2, hp: .12, cp: .2 }], [.46, { _: 1 }]] },
  drink: { cancel: 1.2, keys: [[0, { _: 1 }], [.28, { hw: 0, rx: -.3, ry: 1.15, rz: .3, bx: 0, by: 1, bz: .3 }], [.5, { cp: -.12, np: -.3, rx: -.09, ry: 1.52, rz: .2, bx: .3, by: .5, bz: -.6 }], [.9, { np: -.38, by: .3 }], [1.12, { np: 0, cp: .05, rx: -.35, ry: 1.0, rz: .2, by: 1, bz: .3 }], [1.35, { _: 1 }]] },
  hurt: { cancel: .36, keys: [[0, { _: 1 }], [.08, { hy: -.14, hz: -.1, hp: -.2, cp: -.25, np: .3, cw: .35, rx: -.55, ry: 1.05, rz: -.05, lx: .5, ly: 1.15, lz: .15 }], [.2, { hp: .15, cp: .3, np: .25 }], [.45, { _: 1 }]] },
  broken: { cancel: 1.0, keys: [[0, { _: 1 }], [.12, { hy: -.05, hp: -.25, cp: -.3, cw: .5, np: -.2, lx: .68, ly: 1.45, lz: -.1, sx: 1, rx: -.6, ry: 1.2, rz: -.1 }], [.4, { hy: -.3, hp: .3, cp: .35, np: .5, lx: .5, ly: .85, lz: .15 }], [.8, {}], [1.12, { _: 1 }]] },
  knock: { cancel: 1.3, keys: [[0, { _: 1 }],
    [.16, { hw: 0, tp: -.7, ty: .12, hp: .25, cp: .3, np: .3, fw: 1, flx: .16, fly: .15, flz: .25, frx: -.16, fry: .05, frz: .3, rx: -.6, ry: 1.3, rz: .25, lx: .6, ly: 1.35, lz: .2 }],
    [.36, { tp: -1.5, ty: -.78, hp: .05, cp: .1, np: .2, flz: .1, fly: .02, frz: .12, rx: -.65, ry: 1.05, rz: .0, lx: .65, ly: 1.1, lz: 0 }], [.44, { ty: -.72, fly: .15, fry: .1 }], [.52, { ty: -.79, fly: 0, fry: 0 }], [.75, {}],
    [.98, { tp: -.75, ty: -.55, hp: .5, cp: .6, fly: .4, flz: .35, fry: .45, frz: .3, rx: -.35, ry: .9, rz: .2 }], [1.16, { hy: -.38, tp: 0, ty: 0, hp: .4, cp: .4, fly: 0, flz: .16, fry: 0, frz: -.18 }], [1.22, { fw: 0 }], [1.42, { _: 1 }]] },
  die: { cancel: 99, keys: [[0, { _: 1 }], [.15, { hp: -.2, cp: -.35, np: -.4, rx: -.6, ry: 1.1, lx: .6 }], [.6, { hy: -.42, hw: 0, hp: .15, cp: .25, np: .6, rx: -.45, ry: .55, rz: .2, lx: .45, ly: .55, lz: .2 }], [.95, {}],
    [1.4, { tp: 1.35, ty: -.62, fw: 1, flx: .14, fly: .12, flz: -.1, frx: -.14, fry: .1, frz: -.12, hp: .1, cp: .05, np: .1, rx: -.5, ry: 1.35, rz: .35, lx: .5, ly: 1.3, lz: .3 }], [1.5, { ty: -.68 }], [1.6, { ty: -.7 }]] },
};
for (const k in CLIPS) CLIPS[k] = makeClip(P0, CLIPS[k]);

const HOLDABLE = new Set(['light1', 'light2', 'light3', 'airLight']), HOLD = .2, CHARGED = .33, CHARGE_MAX = .92; // button still down this long after the swing starts = heavy; then this much longer for the lightning (0.8 s after the press) and for the swing to come by itself (1.5 s)
const ROLL_MIN = 25; // of 100
// Two-handed axe: 1.6 times the damage (its finishing stab only a third more), fills the stagger bar faster, no blocking, swings a little slower. Its held heavy is the cyclone.
const AXE_DMG = 1.6, AXE_POST = 1.6, AXE_STAB = 4 / 3, AXE_RATE = .87, SPIN = 25, TURNS = 4, MAX_TURNS = 10, TURN_COST = 24, SPIN_COST = 28; // radians a second; turns he commits to, most turns, stamina for each of the first ones and for each extra one
const AXE0 = pose({ hy: -.07, hw: -.2, hp: .08, cp: .08, rx: -.22, ry: 1.06, rz: .43, bx: -.5, by: .8, bz: .02 }, P0), AXERUN = pose({ hy: -.012, hw: 0, hp: .22, cp: .1, cw: 0, rx: -.27, ry: 1.14, rz: .5, bx: -.7, by: .6, bz: -.2 }, P0);
const ONE_HAND = new Set(['drink', 'swap', 'roll', 'knock', 'held', 'thrown', 'impaled', 'stunned', 'snared']), BUSY = new Set(['drink', 'swap']);
export const LUNGE = .75; // seconds of left click held while sprinting before the sliding lunge
export const BRACE = 1.5, RUSH = 10.5; // seconds of shield + sprint before the charge; its speed in m/s
const AIR = new Set(['jump', 'airLight', 'airHeavy', 'land']), BALLISTIC = new Set(['jump', 'airLight', 'airHeavy', 'held', 'thrown', 'impaled']), CAUGHT = new Set(['held', 'thrown', 'impaled']), GRAV = 18;
const IFR = [.03, .4]; // roll invulnerability
const tv = V(), hp1 = V(), hp2 = V(), a = V(), b = V(), pt = V();

// a shaft of pale gold standing on whatever has been knocked out of his hand
const beam = scene => { const m = new T.Mesh(new T.CylinderGeometry(.2, .34, 3.4, 20, 1, true).translate(0, 1.7, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying float y,f; void main(){ y=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); f=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz))); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float y,f; uniform float a; void main(){ gl_FragColor=vec4(vec3(1.,.82,.42)*pow(f,1.5)*pow(1.-y,1.4)*a,1.); }' })), r = new T.Mesh(new T.RingGeometry(.5, .6, 40).rotateX(-Math.PI / 2).translate(0, .05, 0), new T.MeshBasicMaterial({ color: 0xffd36b, transparent: true, depthWrite: false })); m.add(r); m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
export class Player {
  constructor(g) {
    this.g = g; Object.assign(this, makeKnight(g.scene)); this.swordTip = this.tip; this.swordHilt = this.hilt; this.trail = new Trail(g.scene, 0xfff4e0, .15);
    this.pos = this.rig.root.position; this.vel = V(); this.push = V(); this.target = new Float32Array(NC); this.ablaze = new Ablaze(g, this, .46, 2.15, .5); this.whirl = new Whirl(g); this.mend = new Mend(g, this); this.ghosts = new Ghosts(g, this); this.lost = null; this.beam = beam(g.scene); this.swap = new Swap(this, P0, AXE0);
    this.rig.onStep = sp => { if (sp > .5 && this.pos.y < .05) { sfx.step(clamp(sp / 5, .25, 1)); g.fx.dust(this.pos.x, this.pos.z, sp > 5 ? 3 : 1, .7, .2, .2); } };
    this.rig.stand = STAND.feet; this.rig.gaze = (p, h) => this.watch(p, h); this.rig.hold = h => this.haft(h); this.reset();
  }
  reset() {
    this.doll?.dispose(); this.doll = null; this.look = { y: 0, p: 0, vy: 0, vp: 0 }; this.blow = V(); this.equip('sword'); for (const f of this.rig.side) f.bend.w = 0; this.ghosts.clear();
    this.hp = this.hpMax = 100; this.st = this.stMax = 100; this.stDelay = 0; this.flasks = 4; this.pos.set(0, 0, -8); this.vel.set(0, 0, 0); this.push.set(0, 0, 0); this.rig.yaw = 0;
    this.state = 'move'; this.clip = null; this.t = 0; this.inv = 0; this.guard = 0; this.guardT = 9; this.guardOff = 9; this.chain = 0; this.blocking = false; this.sprinting = false; this.sprintT = 0; this.combo = 0; this.charge = 0; this.rig.resetFeet(); this.rig.blend = 1; this.showFlask(false);
    this.vy = 0; this.airborne = false; this.brace = 0; this.lungeT = 0; this.still = 1; this.pastYaw = null; this.scrapeT = 0; this.aimLow = this.low = 0; this.bleed = 0; this.bleedT = 0; this.burn = 0; this.burnRolls = 0; this.cutPups = new Set(); this.spikeSafe = 0; this.bounces = this.spin = this.curl = 0; this.airW = 0; this.charged = false; this.glow = 0; this.arcT = 0; this.stains.clear(); this.hard = 0; for (const l of this.loose) for (const m of l.m) m.visible = true; this.carried = 1; this.target.set(P0); this.holdShield(.001); this.rig.apply(this.target, .001); this.cape.reset(); this.trail.a = [];
  }
  showFlask(v) { this.flask.visible = v; this.axe.visible = this.sword.visible = true; (this.weapon === 'axe' ? this.axe : this.sword).visible = !v || !!this.lost; }
  // ---- his weapon knocked out of his hand: it flies, lands and waits for him. Until he has it he can roll, jump, drink and, if it was the sword, still hold his shield up ----
  disarm(from) {
    if (this.lost || this.hp <= 0) return; if (this.swap.on) this.swap.settle(this.weapon); const g = this.g, o = this.weapon === 'axe' ? this.axe : this.sword, y = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + rnd(1.45, 2.05) * (Math.random() < .5 ? -1 : 1), D = rnd(5.5, 7.5); /* off to one side, past him rather than behind: where it can be seen */ g.scene.attach(o); let x = this.pos.x + Math.sin(y) * D, z = this.pos.z + Math.cos(y) * D; const r = Math.hypot(x, z); if (r > 13) { x *= 13 / r; z *= 13 / r; }
    this.lost = { o, t: 0, T: .95, from: o.position.clone(), to: V(x, 0, z), axe: this.weapon === 'axe', q: o.quaternion.clone(), yaw: rnd(6.28) }; this.blocking = false; this.lungeT = 0; sfx.parry(); sfx.clink(); g.fx.sparks(o.position, 50, [1, .85, .5], 10); g.note(`Your ${this.weapon} is gone: go and get it`);
  }
  seek(h) {
    const L = this.lost, g = this.g; if (!L) return; const o = L.o, was = L.t; L.t += h; const u = clamp(L.t / L.T), end = tv.copy(L.to).setY(L.axe ? .92 : .86);
    if (u < 1) { o.position.lerpVectors(L.from, end, u); o.position.y += Math.sin(u * Math.PI) * 2.3; o.rotation.set((1 - u) * 17 + Math.PI + .16, L.yaw, .12); if (Math.random() < h * 40) g.fx.p(o.position.x, o.position.y, o.position.z, 0, 0, 0, { l: .3, s: .07, s1: .01, c: [1, .85, .5], a: .8 }); return; }
    if (was < L.T) { o.position.copy(end); o.rotation.set(Math.PI + .16, L.yaw, .12); sfx.stick(); g.fx.sparks(tv.copy(L.to).setY(.1), 24, [1, .8, .45], 5); g.fx.dust(L.to.x, L.to.z, 10, 2, .4, .3); }
    if (Math.hypot(this.pos.x - L.to.x, this.pos.z - L.to.z) < 1.25 && this.hp > 0 && this.pos.y < 1 && (this.free || this.state === 'roll')) { const w = this.weapon; this.equip(w); sfx.swap(); g.fx.sparks(tv.copy(L.to).setY(1), 16, [1, .85, .5], 4); g.note(w === 'axe' ? 'Axe in hand' : 'Sword in hand'); }
  }
  get axed() { return this.weapon === 'axe' && !this.lost; } // how he carries himself
  // whatever is not in his hands hangs on him: axe or shield across the back, sword at the hip
  equip(w) { this.wield(w); this.lost = null; this.swap.settle(w); }
  wield(w) { // the weapon that counts from now on, wherever it is still on its way from
    this.weapon = w; this.blocking = false; this.brace = 0;
    if (w === 'axe') { this.cape.press = [[0, .34, 0, -.2, .25]]; this.tip = this.axeTip; this.hilt = this.axeHilt; }
    else { this.cape.press = [[-.5, .63, .56, -.41, .1], [-.5, .63, -.62, .75, .4]]; this.tip = this.swordTip; this.hilt = this.swordHilt; }
  }
  // second hand on the haft, a forearm's length below the first
  grip(p) { if (!this.axed || ONE_HAND.has(this.state) || this.g.cut) return; const l = Math.hypot(p[I.bx], p[I.by], p[I.bz]) || 1, k = .4 / l; p[I.lx] = p[I.rx] - p[I.bx] * k + .03; p[I.ly] = p[I.ry] - p[I.by] * k; p[I.lz] = p[I.rz] - p[I.bz] * k; p[I.sx] = .8; p[I.sy] = .1; p[I.sz] = .5; }
  // a: how much of the way he carries the axe on foot, b: how much of the way he runs with it. An attack comes back to it once its blow is over
  port(a, b) { const p = this.target; for (const c in PORT.pose) p[I[c]] += PORT.pose[c] * a; for (const c in PORT.run) p[I[c]] += PORT.run[c] * b; }
  // and where it really goes, once his body and right arm are posed: on the haft, as far down as the arm reaches. The axe itself never moves for it
  haft(h) {
    const R = this.rig, [L, F] = R.side, two = this.axed && !ONE_HAND.has(this.state) && !this.g.cut && this.axe.parent === F.hand; this.both = damp(this.both || 0, two ? 1 : 0, 16, h); if (this.both < .002) return;
    hS.set(R.D.shW, R.D.shY, 0).applyMatrix4(R.chestM); hB.set(0, 1, 0).applyQuaternion(F.hand.quaternion); hV.subVectors(hS, F.hand.position);
    const near = -hV.dot(hB), gap = hV.lengthSq() - near * near, half = Math.sqrt(Math.max(0, REACH * REACH - gap)); // near: how far down the haft is closest to his shoulder; half: how far either side of that he can reach
    hV.copy(F.hand.position).addScaledVector(hB, -clamp(clamp(HAFT[1], near - half, near + half), ...HAFT)); hV.lerpVectors(L.hand.position, hV, this.both);
    L.hand.position.copy(ik2(hS, hV, R.D.ua, R.D.fa, hP.set(.75, -1, -.45), L.ua, L.fa));
  }
  get free() { return this.state === 'move' || (this.clip && this.t >= this.clip.cancel && this.state !== 'die'); }
  get invulnerable() { return this.inv > 0 || (this.state === 'roll' && this.t > IFR[0] && this.t < IFR[1]) || this.state === 'die' || this.state === 'riposte' || this.state === 'snared' || CAUGHT.has(this.state); }
  act(name, fade = .09) {
    if (this.swap.on) this.swap.settle(this.weapon); const c = name === 'swap' ? this.swap.start(this.next) : CLIPS[name]; this.rig.fade(fade); this.rig.afloat = CAUGHT.has(name); this.clip = c; this.state = name; this.t = 0; this.still = 0; this.hitDone = false; this.swung = false; this.charge = 0; this.charged = false; this.press = 0; this.tap = false; this.lungeT = 0; this.cutPups = new Set(); this.aimLow = 0; this.healed = false; this.showFlask(false);
    if (c.sta) { this.st = Math.max(0, this.st - c.sta); this.stDelay = .55; }
  }
  endAct() { if (this.airborne) { this.act('jump', .12); this.t = .4; return; } if (this.swap.on) this.swap.settle(this.weapon); this.rig.fade(.12); this.state = 'move'; this.clip = null; this.showFlask(false); }
  aimYaw(range = 5.5) {
    const B = this.g.boss, m = this.g.input.world, pup = this.g.pack.near(3); // a hyena in your face takes priority over the locked boss
    if (pup && (range < 20 || !B.alive) && Math.hypot(pup.pos.x - this.pos.x, pup.pos.z - this.pos.z) < B.pos.distanceTo(this.pos) - .7 * B.rig.S) { this.aimLow = 1; return Math.atan2(pup.pos.x - this.pos.x, pup.pos.z - this.pos.z); }
    const to = Math.atan2(B.pos.x - this.pos.x, B.pos.z - this.pos.z), d = B.pos.distanceTo(this.pos);
    if (B.alive && (this.g.lock || (d < range && Math.abs(wrap(to - (m.lengthSq() > .1 ? Math.atan2(m.x, m.z) : this.rig.yaw))) < 1))) return to;
    return m.lengthSq() > .1 ? Math.atan2(m.x, m.z) : this.rig.yaw;
  }
  tryActions() {
    const { input: In, boss: B } = this.g; if (this.lost && ['light', 'swap'].includes(In.buf?.n)) { In.take(In.buf.n); this.g.note(`Your ${this.weapon} is where the light is`); }
    if (this.airborne) { // one attack per jump: tap to slash, hold to plunge
      if (this.st > 0 && this.state === 'jump' && !this.airHit && In.take('light')) { this.airHit = true; this.act('airLight', .06); }
      return;
    }
    if (!this.free) return;
    const d = B.pos.distanceTo(this.pos);
    if (this.st > 0) {
      if (In.take('jump')) { this.act('jump', .05); this.sprinting = false; this.airHit = false; this.st = Math.max(0, this.st - 14); this.stDelay = .55; return; }
      const still = In.world.lengthSq() <= .06, tired = this.st < ROLL_MIN && !still; // a roll needs one full stamina bar; the standing backstep does not
      if (tired && In.buf?.n === 'roll' && !In.buf.no) { In.buf.no = true; this.g.noStamina(); }
      if (!tired && In.take('roll')) {
        if (!still) { this.act('roll', .07); this.rollYaw = Math.atan2(In.world.x, In.world.z); sfx.roll(); this.g.fx.dust(this.pos.x, this.pos.z, 5, 1.2, .3); }
        else { this.act('back', .06); sfx.roll(); } return;
      }
      if (In.take('light')) {
        if (B.state === 'stagger' && !B.riposted && d < 1.9 + 1.2 * B.rig.S) { B.riposted = true; this.act('riposte'); return; }
        if (this.weapon !== 'axe' && this.state === 'move' && In.held.heavy && this.running) { this.lungeT = 1e-4; return; } // sword, with the sprint key down (the axe always whirls): tap or hold is decided in windLunge()
        const n = this.state === 'light1' || this.state === 'airLight' ? 'light2' : this.state === 'light2' ? 'light3' : this.state === 'roll' ? 'light2' : 'light1';
        this.act(n, n === 'light1' ? .09 : .06); return;
      }
    }
    if (In.take('swap')) { this.next = this.weapon === 'axe' ? 'sword' : 'axe'; this.act('swap', .08); return; }
    if (In.take('heal') && this.flasks > 0) { this.act('drink', .15); return; }
  }
  get running() { return this.g.input.held.sprint && this.vel.length() > 3 && this.g.input.world.lengthSq() > .25; }
  // Only the sprint key and left click held together, on the move, gather a lunge. Let go of the click early for a light attack; let go of sprint, or stop, and it becomes the usual heavy.
  windLunge(h) {
    const In = this.g.input, fx = this.g.fx; if (this.state !== 'move' || this.blocking || this.airborne) { this.lungeT = 0; return; }
    if (!In.held.heavy) { if (this.st > 0) this.act('light1', .09); this.lungeT = 0; return; }
    if (!this.running) { if (this.st > 0) { this.act('light1', .09); this.press = HOLD - .03; } this.lungeT = 0; return; }
    const was = this.lungeT; this.lungeT += h; const k = this.lungeT / LUNGE; if (was < .14 && this.lungeT >= .14) sfx.gather();
    if (this.lungeT > .14 && Math.random() < h * 130 * k) { const y = this.rig.yaw, s = rnd(-.35, .35); fx.p(this.pos.x + Math.cos(y) * s, rnd(.1, 1.4), this.pos.z - Math.sin(y) * s, rnd(-.3, .3), rnd(0, .6), rnd(-.3, .3), { l: rnd(.3, .7), s: rnd(.02, .05), s1: .005, c: [.35, .65, 1], a: .9, d: 1.5 }); }
    if (this.lungeT >= LUNGE) { if (this.st > 0) { this.act('dash', .07); this.vel.setLength(Math.max(this.vel.length(), 6)); this.planLunge(); } else { this.lungeT = 0; this.g.noStamina(); } }
  }
  // By the time a second has passed he is often nearly on top of Skarn. With room, slide up to him; without, slide by his flank
  // on the sword side, so the lunge always covers real ground.
  planLunge() {
    const B = this.g.boss, dx = B.pos.x - this.pos.x, dz = B.pos.z - this.pos.z, d = Math.hypot(dx, dz) || .01, S = B.rig.S, to = Math.atan2(dx, dz); this.pastYaw = null;
    if (B.alive && d - .75 - .8 * S < 2.2 && (this.g.lock || Math.abs(wrap(to - this.rig.yaw)) < 1.1)) this.pastYaw = to + Math.min(1.05, Math.asin(clamp((.8 * S + .2) / d, 0, .87)));
  }
  update(h) {
    const { input: In, boss: B, fx } = this.g, R = this.rig; if (this.state === 'die' && this.poolT > 0 && (this.poolT -= h) <= 0) { const c = this.doll.chest; this.g.fx.splats.add(c.x, c.z, 2.6, { pool: true, t: 5 }); }
    if (this.bleed <= 0 && this.burn <= 0 && this.inv < -1.2) this.blow.multiplyScalar(0); // old hits no longer count
    if (this.bleed > 0 && this.hp > 0 && this.g.mode === 'play') { // 3 health a second; a flask closes the wound
      this.bleed -= h; this.bleedT -= h; if (this.bleedT < 0) { this.bleedT = .11; this.rig.hips.getWorldPosition(pt); fx.drip(pt.x + rnd(-.18, .18), pt.y + rnd(0, .3), pt.z + rnd(-.18, .18)); } this.hurtHp(3 * h);
    }
    if (this.burn > 0) this.burning(h);
    if (this.doll) { this.t += h; this.doll.update(h); this.cape.update(h); return; }
    if (this.g.cut?.placed) { this.scripted(h); return; } this.seek(h);
    this.inv -= h; this.spikeSafe -= h; this.guardT += h; this.chain -= h;
    if (this.state !== 'die') { this.tryActions(); if (this.lungeT > 0) this.windLunge(h); }
    const mv = In.world, mag = Math.min(1, mv.length());
    // guard: a fresh raise opens a short deflect window
    const canGuard = this.state === 'move' || (this.clip && this.t > this.clip.cancel && !['die', 'drink', 'swap'].includes(this.state));
    if (In.held.block && this.weapon === 'axe' && !this.told) { this.told = true; this.g.note('No blocking with the axe'); } if (!In.held.block) this.told = false;
    const want = In.held.block && this.weapon !== 'axe' && canGuard && this.st > 0;
    if (want && !this.blocking) { if (this.guardOff > .22 || this.chain > 0) this.guardT = 0; if (this.clip) this.endAct(); } this.guardOff = want ? 0 : this.guardOff + h; this.blocking = want || this.state === 'charge';
    // shield up + sprint held: brace for BRACE seconds, then charge. Letting go of either cancels it.
    if (want && this.state === 'move' && In.held.sprint) {
      const b0 = this.brace; this.brace += h; if ((b0 | 0) !== (this.brace | 0) || b0 === 0) sfx.brace(this.brace);
      this.scrapeT -= h; if (this.scrapeT < 0) { this.scrapeT = lerp(.5, .16, this.brace / BRACE); fx.dust(this.pos.x, this.pos.z, 3, 1.4, .3, .3); sfx.step(.5); }
      if (this.brace >= BRACE) { this.brace = 0; this.act('charge', .1); this.charging = false; this.rig.yaw = this.aimYaw(20); sfx.roll(); sfx.heavySwing(); this.g.shake(.35); fx.dust(this.pos.x, this.pos.z, 16, 4, .6, .45); }
    } else this.brace = 0;
    this.guard = damp(this.guard, want ? 1 : 0, want ? 32 : 16, h);
    // stamina
    this.stDelay -= h; if (this.stDelay <= 0 && !this.sprinting) this.st = Math.min(this.stMax, this.st + h * (want ? 16 : 44));

    let desired = 0;
    if (this.state === 'move' || BUSY.has(this.state)) {
      this.sprinting = In.held.sprint && mag > .5 && !want && this.state === 'move' && this.st > 0 && !(this.exhaust > 0); if (this.exhaust > 0) this.exhaust -= h;
      if (this.sprinting) { this.st -= 11 * h; this.stDelay = .3; this.sprintT += h; if (this.st <= 0) { this.st = 0; this.exhaust = 1; } } else this.sprintT = Math.max(0, this.sprintT - h * 3);
      desired = this.state === 'drink' ? 1.2 : this.state === 'swap' ? 3.2 : want ? (this.brace > .2 ? 1.1 : 2) : this.sprinting ? 6.7 : 4.5; desired *= mag;
      const acc = mag > .05 ? 11 : 13, k = 1 - Math.exp(-acc * h); // short ramp, slight slide on stop
      this.vel.x += (mv.x / (mag || 1) * desired - this.vel.x) * k; this.vel.z += (mv.z / (mag || 1) * desired - this.vel.z) * k;
      const face = this.g.lock && !this.sprinting && B.alive ? Math.atan2(B.pos.x - this.pos.x, B.pos.z - this.pos.z) : mag > .05 ? Math.atan2(mv.x, mv.z) : R.yaw;
      R.yaw += clamp(wrap(face - R.yaw) * (1 - Math.exp(-15 * h)), -14 * h, 14 * h);
    }
    if (this.clip) this.updateClip(h);
    if (this.airborne) { this.vy -= GRAV * h; this.pos.y += this.vy * h; if (this.pos.y <= 0) { this.pos.y = 0; this.airborne = false; this.landed(); } }
    // integrate
    this.push.multiplyScalar(Math.exp(-6.5 * h));
    tv.copy(this.vel).add(this.push); this.pos.addScaledVector(tv, h);
    const moving = (this.state === 'move' || BUSY.has(this.state) || this.state === 'charge') && this.vel.length() > .3; R.feet(h, moving, moving ? this.vel : tv);
    // pose
    if (this.clip) { sample(this.clip, this.t, this.target); this.rigid = 0; if (this.axed && !ONE_HAND.has(this.state)) this.port(this.state === 'jump' ? 1 : this.clip.hit ? smooth((this.t - this.clip.cancel) / Math.max(.1, this.clip.dur - this.clip.cancel)) : 0, 0); } else this.locoPose(h); R.inline = damp(R.inline || 0, this.rigid || 0, this.clip ? 30 : 12, h);
    this.airLegs(h); this.swap.relax(h);
    this.holdShield(h); R.apply(this.target, h); this.cape.update(h); this.checkHit(h);
  }
  rush(h) {
    const g = this.g, B = g.boss, R = this.rig, k = 1 - Math.exp(-9 * h); R.yaw = turn(R.yaw, this.aimYaw(20), 1.8 * h); const sx = Math.sin(R.yaw), sz = Math.cos(R.yaw);
    this.vel.x += (sx * RUSH - this.vel.x) * k; this.vel.z += (sz * RUSH - this.vel.z) * k; this.stDelay = .5;
    this.scrapeT -= h; if (this.scrapeT < 0) { this.scrapeT = .04; g.fx.dust(this.pos.x, this.pos.z, 3, 1.6, .5, .35); const s = rnd(-.8, .8); g.fx.p(this.pos.x + sx + sz * s, rnd(.5, 1.9), this.pos.z + sz - sx * s, -sx * 7, 0, -sz * 7, { l: .16, s: .07, c: [1, .97, .9], a: .55 }); }
    a.set(this.pos.x + sx * .2, .6, this.pos.z + sz * .2); b.set(this.pos.x + sx * 1.1, .6, this.pos.z + sz * 1.1); g.pack.strike(a, b, this.cutPups, V(sx, 0, sz), CLIPS.charge.dmg);
    const d = Math.hypot(B.pos.x - this.pos.x, B.pos.z - this.pos.z), ahead = Math.abs(wrap(Math.atan2(B.pos.x - this.pos.x, B.pos.z - this.pos.z) - R.yaw)) < .9;
    if (B.alive && B.pos.y < .8 && ahead && d < .75 + .8 * B.rig.S) {
      const c = CLIPS.charge, at = this.shield.getWorldPosition(V()).addScaledVector(V(sx, 0, sz), .25); this.act('bash', .04); this.vel.set(0, 0, 0); this.push.set(-sx * 2.5, 0, -sz * 2.5); this.inv = .15;
      g.fx.sparks(at, 50, [1, .88, .6], 9); g.fx.dust(at.x, at.z, 18, 4.5, .6, .45); sfx.bash(); g.stop(.14); g.shake(1); B.push.set(sx * 9, 0, sz * 9); B.damage(c.dmg, c.post, at, V(sx, .15, sz), c, this, B.rig.chest, { blunt: true }); return;
    }
    if (this.t > 1.25 || Math.hypot(this.pos.x, this.pos.z) > 15) { this.act('skid', .08); this.push.copy(this.vel).multiplyScalar(.45); this.vel.set(0, 0, 0); g.fx.dust(this.pos.x, this.pos.z, 14, 3, .6, .4); }
  }
  landed() {
    const fx = this.g.fx; sfx.step(1); fx.dust(this.pos.x, this.pos.z, 7, 1.6, .3);
    if (this.state === 'jump') this.act('land', .05);
    if (this.state === 'thrown') this.slam();
  }
  // each impact of the throw: two hard bounces, then the body keeps rolling along the ground
  slam() {
    const g = this.g, fx = g.fx, n = this.bounces++, k = [1, .75, .55][Math.min(n, 2)], x = this.pos.x, z = this.pos.z, chest = this.rig.chest.getWorldPosition(V());
    if (this.gentle) { fx.dust(x, z, 18 * k | 0, 4 * k, .6, .45); g.shake(.6 * k); sfx.thud(.8 * k); sfx.plate(.7 * k); this.vel.multiplyScalar(.76); if (!n) { this.vy = 2.6; this.airborne = true; } return; }
    fx.dust(x, z, 26 * k | 0, 5 * k, .75, .5); if (n < 2) fx.rocks(x, z, 9 * k | 0, 4.5); fx.blood(chest, V(this.vel.x, 4, this.vel.z).normalize(), 40 * k | 0); g.shake(1.05 * k); g.stop(.1 * k); sfx.thud(k); this.dent(chest, V(0, 1, 0), .4 * k, n === 0);
    this.vel.multiplyScalar(.76); if (n < 2) { this.vy = [4.3, 3][n]; this.airborne = true; }
    if (n === 0) { sfx.hurt(); g.hurtFlash(); const v = this.vel.clone(); if (this.hurtHp(14)) { this.push.copy(v).multiplyScalar(.6); this.vel.set(0, 0, 0); } }
  }
  tumbling(h) {
    const v = this.vel.length(); this.curl = damp(this.curl, this.bounces || (this.vy < 0 && this.pos.y < .9) ? 1 : 0, 13, h);
    this.spin -= (this.bounces ? clamp(v * 1.75, 8, 19) : 17) * h; const turns = this.spin / (Math.PI * 2) | 0;
    if (this.airborne || !this.bounces) { this.turns = turns; return; }
    this.vel.multiplyScalar(Math.exp(-1.7 * h)); if (this.vel.length() < 2.4) this.vel.setLength(2.4); // roll on until it can settle on its back
    this.dustT -= h; if (this.dustT < 0) { this.dustT = .045; this.g.fx.dust(this.pos.x, this.pos.z, 3, 1.8, .5, .4); }
    if (turns !== this.turns) { this.turns = turns; sfx.thud(.4); this.g.shake(.22); if (!this.gentle) this.g.fx.splats.add(this.pos.x, this.pos.z, rnd(.4, .8)); }
    if (v < 3.6 && Math.abs(wrap(this.spin + 1.35)) < .3) { const s = this.vel.clone(); this.act('knock', .12); this.t = .34; this.inv = 1.35; this.push.copy(s); this.vel.set(0, 0, 0); }
  }
  // just before he is posed: where his shield arm really goes
  holdShield(h) {
    const p = this.target, R = this.rig, c = this.clip, arm = !this.axed && !this.swap.on && this.shield.parent === R.side[0].hand, swing = arm && !!c && (!!c.hit || this.state === 'jump');
    R.strap = damp(R.strap || 0, swing ? 1 : 0, 18, h); this.carried = c ? damp(this.carried, !arm || RAISED.has(this.state) || this.g.cut ? 0 : 1, 18, h) : arm ? 1 - this.guard : 0;
    p[I.ly] -= CARRY.drop * this.carried * smooth((p[I.ly] - .85) / .2); if (!swing) return; // an arm that already hangs low goes no lower
    cM.compose(cP.set(p[I.hx], R.D.hipH + p[I.hy], p[I.hz]), cQ.setFromEuler(cE.set(p[I.hp], p[I.hw], p[I.hr])), ONE); cM.multiply(cI.compose(cP.set(0, R.D.spine, 0), cQ.setFromEuler(cE.set(p[I.cp], p[I.cw], p[I.cr])), ONE)); // his chest, as this pose has it
    cP.set(p[I.lx], p[I.ly], p[I.lz]).applyMatrix4(cI.copy(cM).invert()); cP.z = least(cP.z, CARRY.fore); cP.x = least(cP.x, CARRY.side); cP.applyMatrix4(cM); p[I.lx] = cP.x; p[I.ly] = cP.y; p[I.lz] = cP.z;
  }
  // how far his head is turned from where the pose has it, so that he looks at the boss. p: the pose as it is right now
  watch(p, h) {
    const L = this.look, g = this.g, B = g.boss, G = GAZE; if (g.cut?.placed || !B) { L.y = L.p = L.vy = L.vp = 0; return L; }
    const chest = p[I.hw] + p[I.cw]; let y = 0, q = 0;
    if (G.on && (B.alive || g.cut) && !AWAY.has(this.state)) {
      gz.setFromMatrixPosition(B.rig.neck.matrixWorld); gk.setFromMatrixPosition(this.rig.neck.matrixWorld); const dx = gz.x - gk.x, dz = gz.z - gk.z, d = Math.hypot(dx, dz), to = wrap(Math.atan2(dx, dz) - this.rig.yaw);
      const w = (1 - smooth((Math.abs(to) - G.behind[0]) / (G.behind[1] - G.behind[0]))) * smooth((d - .25) / .6) * (1 - smooth(Math.hypot(wrap(p[I.tp]), p[I.tr]) / .5)); // not while he is head over heels
      y = (clamp(to, chest - G.turn, chest + G.turn) - p[I.nw]) * w; q = (clamp(Math.atan2(gk.y - gz.y, d), -G.up, G.down) - p[I.np]) * w * (this.clip ? .5 : .85);
    }
    L.vy += (170 * (y - L.y) - 26 * L.vy) * h; L.vp += (170 * (q - L.p) - 26 * L.vp) * h; L.y += L.vy * h; L.p += L.vp * h; // eases off and eases in, about a third of a second
    const at = p[I.nw] + L.y, ok = clamp(at, Math.min(p[I.nw], chest - G.turn), Math.max(p[I.nw], chest + G.turn)); if (ok !== at) { L.y = ok - p[I.nw]; L.vy = 0; } return L; // whatever his shoulders do in the meantime
  }
  airLegs(h) {
    const p = this.target; this.airW = damp(this.airW, this.airborne ? 1 : 0, this.airborne ? 22 : 34, h);
    if (this.state === 'thrown') { for (let i = 0; i < NC; i++) p[i] = lerp(p[i], PBALL[i], this.curl * .88); p[I.tp] = this.spin; const f = this.spin * 1.3; p[I.lx] += Math.sin(f) * .12; p[I.ry] += Math.cos(f) * .14; p[I.flz] += Math.sin(f) * .12; p[I.frz] -= Math.sin(f) * .12; } // limbs flail as it turns
    this.grip(p); this.low = damp(this.low, this.aimLow && this.clip && this.clip.hit && this.t < this.clip.hit[1] + .12 ? 1 : 0, 18, h); // stoop and sweep low at a hyena
    if (this.low > .01) { const l = this.low; p[I.hy] -= .2 * l; p[I.hp] += .28 * l; p[I.ry] -= .42 * l; p[I.by] -= .22 * l; p[I.np] += .25 * l; }
    if (this.state === 'charge') { const q = this.rig.phase * Math.PI * 2; p[I.hy] += Math.cos(q * 2) * .04; p[I.hr] += Math.sin(q) * .06; p[I.ly] += Math.cos(q * 2) * .03; }
    if (this.state === 'stunned' && this.t > .3) { const q = this.t * 4.6, k = 1 - clamp((this.t - 1.6) * 3); p[I.hr] += Math.sin(q) * .13 * k; p[I.hx] += Math.sin(q) * .07 * k; p[I.cr] -= Math.sin(q - .6) * .16 * k; p[I.nr] += Math.sin(q - 1.2) * .35 * k; p[I.nw] += Math.cos(q * .7) * .3 * k; }
    if (this.state === 'snared') { const q = this.t * 15, k = .6 + this.yank * 1.6; p[I.hx] += Math.sin(q) * .05 * k; p[I.hr] += Math.sin(q * .8) * .09 * k; p[I.cw] += Math.sin(q * .9 + 1) * .3 * k; p[I.cp] += Math.cos(q * .7) * .1 * k; p[I.ry] += Math.abs(Math.sin(q)) * .22 * k; p[I.hy] += this.yank * .12; }
    if (this.state === 'held') { const q = this.t * 17; p[I.fly] += Math.sin(q) * .1; p[I.flz] += Math.cos(q) * .14; p[I.frz] -= Math.cos(q) * .14; p[I.cr] += Math.sin(q * .7) * .12; }
    if (!AIR.has(this.state) || this.airW < .01) return; const rise = clamp(this.vy / 6.5, -1, 1), tuck = 1 - Math.abs(rise);
    p[I.fw] = this.airW; p[I.flx] = .12; p[I.frx] = -.13; p[I.fly] = .08 + tuck * .32; p[I.fry] = .05 + tuck * .2 + Math.max(0, rise) * .1; p[I.flz] = .22; p[I.frz] = -.2 - Math.max(0, rise) * .15;
  }
  // lasting armour damage from a hard blow at world point `at`, travelling along `dir`
  dent(at, dir, amt, breaks = true) {
    const p = V(at.x + rnd(-.18, .18), at.y + rnd(-.3, .3), at.z + rnd(-.18, .18)); this.stains.batter(p, dir, .8, amt); this.stains.batter(this.rig.chest.getWorldPosition(V()), dir, 2.6, amt * .22); sfx.dent();
    if (breaks) { this.hard++; for (const l of this.loose) if (l.at <= this.hard && l.m[0].visible) { this.g.fx.scrap(l.m, dir); this.g.fx.sparks(l.m[0].getWorldPosition(V()), 14, [1, .8, .5], 5); break; } }
  }
  // ---- taken by the legs: every press of attack, roll or jump tears him looser ----
  snare() { this.vel.set(0, 0, 0); this.push.set(0, 0, 0); this.airborne = false; this.vy = 0; this.pos.y = 0; this.blocking = false; this.sprinting = false; this.act('snared', .08); this.tug = 1.8; this.bite = .1; this.yank = 0; this.g.input.buf = null; this.g.stop(.06); this.g.shake(.5); sfx.guardBreak(); this.g.note('Break free: attack, roll or jump'); }
  struggle(h) {
    const In = this.g.input; for (const n of ['light', 'roll', 'jump']) if (In.take(n)) { this.tug -= .27; this.yank = 1; sfx.swing(.8); this.g.fx.spray(this.pos.x, this.pos.z, 8, 2.4); }
    this.yank = damp(this.yank, 0, 7, h); this.tug -= h; if ((this.bite -= h) <= 0) { this.bite = .32; sfx.flesh(false); this.g.fx.drip(this.pos.x + rnd(-.2, .2), rnd(.4, .9), this.pos.z + rnd(-.2, .2)); this.g.hurtFlash(); this.stains.splash(pt.set(this.pos.x, .6, this.pos.z), .4, .3); if (this.hurtHp(5)) return; } if (this.tug <= 0 && this.t > .4) this.unsnare();
  }
  unsnare() { this.g.input.buf = null; this.endAct(); this.inv = .9; this.g.fx.spray(this.pos.x, this.pos.z, 20, 4); sfx.roll(); }
  // ---- grabbed by the boss ----
  seize() { this.vel.set(0, 0, 0); this.push.set(0, 0, 0); this.airborne = false; this.blocking = false; this.act('held', .1); }
  carry(x, y, z, yaw) { this.pos.set(x, Math.max(0, y), z); this.rig.yaw = turn(this.rig.yaw, yaw, .25); }
  hurl(vx, vy, vz, gentle = false) { this.act('thrown', .06); this.gentle = gentle; /* thrown clear, not hurt by it */ this.bounces = this.spin = this.curl = this.turns = this.dustT = 0; this.vel.set(vx, 0, vz); this.vy = vy; this.airborne = true; this.rig.yaw = Math.atan2(-vx, -vz); }
  // slammed into a spiked pillar; pinned for a moment, then slides off
  impale(pillar, dmg) {
    const g = this.g, out = V(-Math.cos(pillar.a), .25, -Math.sin(pillar.a)), r = 15.72; this.pos.x = -out.x * r; this.pos.z = -out.z * r; this.vel.set(0, 0, 0); this.push.set(0, 0, 0); this.airborne = false; this.vy = 0; this.rig.yaw = Math.atan2(out.x, out.z);
    const at = V(this.pos.x, this.pos.y + 1.15, this.pos.z); g.fx.blood(at, out, 170); g.fx.blood(at, V(0, .5, 0), 60); g.fx.gush(this.rig.chest, at, 1.8); g.fx.splats.add(this.pos.x, this.pos.z, 1.8, { pool: true, t: 2 }); this.stains.splash(at, 1.3, .8); pillar.bleed(); this.dent(this.rig.chest.getWorldPosition(V()).addScaledVector(out, -.25), out.clone().setY(0), .75);
    sfx.flesh(true); sfx.splat(true); sfx.hurt(); g.stop(.18); g.shake(1.1); g.hurtFlash(); g.note('Impaled'); if (!this.hurtHp(dmg)) this.act('impaled', .03);
  }
  // One step of the cyclone. Four turns if he has the stamina, more while the button is held and it lasts. True once he should stop.
  // Sprint lunge: a burst that carries up to about 6m, pulling up just short of whatever it is aimed at
  slide(h) {
    const g = this.g, R = this.rig, t = this.t, B = g.boss, sx = Math.sin(R.yaw), sz = Math.cos(R.yaw), dx = B.pos.x - this.pos.x, dz = B.pos.z - this.pos.z, d = Math.hypot(dx, dz), u = clamp((t - .06) / .52);
    let s = this.pastYaw != null && t < .12 ? 4.5 : t < .06 ? 7.5 : 16 * (1 - u * u); /* a short plant when close, so the blade is out before he goes by */ if (B.alive && this.pastYaw == null && dx * sx + dz * sz > d * .6) s = Math.min(s, Math.max(0, d - .75 - .8 * B.rig.S + (B.rig.S - 1) * .5) * 13); const k = 1 - Math.exp(-(t < .56 ? 32 : 11) * h); this.vel.x += (sx * s - this.vel.x) * k; this.vel.z += (sz * s - this.vel.z) * k;
    const on = t > .07 && t < .58 && this.vel.length() > 1.2; this.ghosts.step(h, on); if (on && Math.random() < h * 70) g.fx.dust(this.pos.x - sx * .5, this.pos.z - sz * .5, 1, 1.4, .4, .3);
  }
  spinOver(h) {
    const g = this.g, R = this.rig, In = g.input, B = g.boss, turn0 = Math.floor(this.spun / (Math.PI * 2)); if (!this.spun) sfx.gale(); this.spun += SPIN * h; R.yaw = wrap(R.yaw + SPIN * h); const n = this.spun / (Math.PI * 2);
    if (Math.floor(n) !== turn0) { this.hitDone = false; this.cutPups = new Set(); sfx.axe(); g.fx.dust(this.pos.x, this.pos.z, 7, 5.5, .5, .32); if (Math.random() < .5) g.fx.rocks(this.pos.x, this.pos.z, 3, 4); } // one cut per turn
    if (Math.floor(n) > this.turnsDone) { this.turnsDone = Math.floor(n); if (this.turnsDone < TURNS) { if (this.st < 1) return true; this.st = Math.max(0, this.st - TURN_COST); } /* paid for turn by turn: out of breath, he stops */ else { if (!In.held.heavy || this.turnsDone >= MAX_TURNS || this.st < SPIN_COST) return true; this.st -= SPIN_COST; } } this.stDelay = .55;
    const mv = In.world, near = B.alive && B.pos.distanceTo(this.pos) < 1 + .8 * B.rig.S, to = Math.atan2(B.pos.x - this.pos.x, B.pos.z - this.pos.z), sp = mv.lengthSq() > .05 ? 5 : near || !B.alive ? 0 : 3.2, y = mv.lengthSq() > .05 ? Math.atan2(mv.x, mv.z) : to, k = 1 - Math.exp(-9 * h); this.vel.x += (Math.sin(y) * sp - this.vel.x) * k; this.vel.z += (Math.cos(y) * sp - this.vel.z) * k; return false;
  }
  updateClip(h) {
    const c = this.clip, In = this.g.input, R = this.rig; const old = this.t; let wait = false;
    // Every attack starts as a light swing at once. Keep the button down and the wind-up flows into the heavy instead.
    if (HOLDABLE.has(this.state) && !this.tap) {
      this.press += h; if (!In.held.heavy) this.tap = true;
      else if (this.press >= HOLD) { if (this.airborne && this.pos.y < .25) this.tap = true; else { this.st += c.sta; if (this.airborne) { this.act('airHeavy', .1); this.vy = Math.max(this.vy, 2.6); } else if (this.weapon === 'axe') { this.act('cyclone', .1); this.t = .1; this.spun = 0; this.turnsDone = 0; this.spinEnd = false; } else { this.act('heavy', .13); this.t = .14; } return; } }
      else wait = old + h > c.hit[0] - .035;
    }
    if (this.weapon === 'axe' && HOLDABLE.has(this.state) || this.state === 'airHeavy' && this.weapon === 'axe') h *= AXE_RATE; // heavier swings
    const spinning = this.state === 'cyclone' && !this.spinEnd && old + h >= .3 && !(this.spinEnd = this.spinOver(h));
    if (spinning) this.t = .3; else if (wait) { /* top of the wind-up: tap or hold? */ } else if (this.state === 'heavy' && old < c.hold && old + h >= c.hold && In.held.heavy && this.charge < CHARGE_MAX) { // hold to charge
      this.charge += h; this.rig.fl.vr += rnd(-1, 1) * this.charge * .35; if (this.charge >= CHARGED && !this.charged) { this.charged = true; this.lightning(); }
    } else if (this.state === 'airHeavy' && old < .3 && old + h >= .3 && this.airborne && this.pos.y > .7) { /* hang with the blade raised */ }
    else this.t += h;
    if (this.state === 'jump' && old < .06 && this.t >= .06 && !this.airborne) { this.airborne = true; this.vy = 6.6; sfx.roll(); this.g.fx.dust(this.pos.x, this.pos.z, 6, 1.4, .3); }
    if (this.state === 'airHeavy') {
      if (this.airborne && this.t > .27) this.vy = Math.min(this.vy, -13);
      if (old < .4 && this.t >= .4) { const y = R.yaw, x = this.pos.x + Math.sin(y) * 1.2, z = this.pos.z + Math.cos(y) * 1.2; sfx.thump(true); this.g.fx.dust(x, z, 16, 3.4, .5, .4); this.g.fx.rocks(x, z, 7, 4); this.g.shake(.45); }
    }
    if (this.state === 'impaled' && this.t > .75) { const y = R.yaw; this.act('knock', .12); this.t = .2; this.inv = 1.35; this.airborne = this.pos.y > 0; this.push.set(Math.sin(y) * 3.5, 0, Math.cos(y) * 3.5); this.spikeSafe = 2; return; }
    if (this.state === 'snared') { this.struggle(h); if (this.state !== 'snared') return; }
    const t = this.t, fwd = rootSpeed(c.move, t);
    if (c.hit && t < c.hit[0] && this.state !== 'cyclone') R.yaw = turn(R.yaw, this.state === 'dash' && this.pastYaw != null ? this.pastYaw : this.aimYaw(this.state === 'dash' ? 10 : 5.5), (this.state === 'dash' && this.pastYaw != null ? 20 : t < .15 ? 13 : 7) * h); // a sprint may have carried him past Skarn: whip round
    if (this.state === 'roll' && this.burn > 0 && old < .22 && t >= .22) this.smother();
    if (this.state === 'roll') R.yaw += wrap(this.rollYaw - R.yaw) * (1 - Math.exp(-30 * h));
    if (this.state === 'charge') { this.rush(h); return; }
    if (this.state === 'thrown') { this.tumbling(h); if (this.state !== 'thrown') return; }
    if (this.state === 'cyclone' && this.t <= .3) { /* spinOver() steers */ } else if (this.state === 'dash') this.slide(h);
    else if (BALLISTIC.has(this.state)) { // keep momentum, light steering
      const B = this.g.boss, mv = In.world;
      if (this.state === 'airHeavy') { const d = B.alive ? B.pos.distanceTo(this.pos) : 3, s = this.airborne ? clamp((d - .35 - 1.05 * B.rig.S) * 3, 0, 6.5) : 0, k = 1 - Math.exp(-(this.airborne ? 9 : 22) * h); this.vel.x += (Math.sin(R.yaw) * s - this.vel.x) * k; this.vel.z += (Math.cos(R.yaw) * s - this.vel.z) * k; }
      else if (!CAUGHT.has(this.state)) { const k = 1 - Math.exp(-(this.airborne ? 2.2 : 12) * h), s = this.airborne ? 4.5 : 1; if (mv.lengthSq() > .02 || !this.airborne) { this.vel.x += (mv.x * s - this.vel.x) * k * (this.t < .06 ? 0 : 1); this.vel.z += (mv.z * s - this.vel.z) * k * (this.t < .06 ? 0 : 1); } }
    } else if (!BUSY.has(this.state)) {
      let s = fwd; if (c.hit) { const d = this.g.boss.pos.distanceTo(this.pos); if (d < 1.7) s *= .3; }
      if (this.state === 'heavy' && this.charged) s *= 1.35;
      const y = this.state === 'roll' ? this.rollYaw : R.yaw; const k = 1 - Math.exp(-(c.move ? 40 : 12) * h); this.vel.x += (Math.sin(y) * s - this.vel.x) * k; this.vel.z += (Math.cos(y) * s - this.vel.z) * k;
    }
    if (c.hit && !this.swung && t > c.hit[0] - .05) { this.swung = true; this.state === 'dash' ? sfx.lunge() : c.big ? sfx.heavySwing() : sfx.swing(rnd(.9, 1.15)); this.trail.a = []; }
    if (this.swap.on) this.swap.step(old, t); if (this.swap.on && old < WHEN && t >= WHEN) { this.wield(this.next); sfx.swap(); this.g.note(this.next === 'axe' ? 'Axe: 60% more damage, no blocking' : 'Sword and shield'); }
    if (this.state === 'drink') { this.showFlask(t > .12 && t < 1.15); if (!this.healed && t > .5) { this.healed = true; sfx.drink(); } if (this.healed === true && t > .72) { this.healed = 2; this.flasks--; this.bleed = 0; this.hp = Math.min(this.hpMax, this.hp + 48); sfx.heal(); this.mend.flash(); this.g.mended(); } }
    if (this.state === 'die') return;
    if (t >= c.dur || (t > c.cancel && In.world.lengthSq() > .1 && !(c.hit && t < c.cancel + .08))) this.endAct();
  }
  // full charge: lightning comes down on the blade
  lightning() {
    const g = this.g, fx = g.fx, tip = () => this.tip.getWorldPosition(V()), p = tip(), top = V(p.x + rnd(-3, 3), 26, p.z + rnd(-3, 3) + 2);
    fx.bolt(() => top, tip, { t: .5, w: .34, amp: 1.5, n: 64, forks: true }); fx.bolt(() => top, tip, { t: .28, w: .18, amp: 2.1, n: 56 });
    fx.sparks(p, 60, [.45, .75, 1], 9); fx.boltLight.position.copy(p); fx.boltLight.intensity = 130; fx.dust(this.pos.x, this.pos.z, 14, 4, .5, .3); sfx.thunder(); g.shake(.6); g.stop(.07); g.dark = 1; this.glow = 1.6;
  }
  // per-frame look of the blade; blue is reserved for this so it never reads as a boss warning
  draw(dt) {
    { const L = this.lost, B = this.beam, on = !!L && L.t > L.T; B.visible = on; if (on) { B.position.set(L.to.x, 0, L.to.z); const k = Math.min(1, (L.t - L.T) * 3); B.material.uniforms.a.value = k * (.75 + .2 * Math.sin(L.t * 4)); B.children[0].material.opacity = .75 * k; B.children[0].scale.setScalar(1 + .25 * (L.t * .8 % 1)); } } // where his weapon is
    const spin = this.state === 'cyclone' && this.t >= .27 && this.t <= .36; this.whirl.update(dt, spin, this.pos); this.mend.update(dt); this.trail.life = spin ? .21 : this.state === 'dash' ? .3 : .15;
    const cut = this.g.cut, on = this.state === 'heavy' && this.t < 1, want = cut ? cut.glow : this.weapon === 'axe' ? 0 : this.lungeT > .14 ? this.lungeT / LUNGE * .55 : on ? (this.charged ? 1 : clamp(this.charge / CHARGED) * .4) : 0; this.glow = damp(this.glow, want, want ? 7 : 5, dt); const k = this.glow, fl = 1 + Math.sin(this.g.real * 47) * .12;
    this.bladeMat.emissiveIntensity = k * 2.6 * fl; for (const m of this.halo) { m.visible = k > .02; m.material.opacity = Math.min(.8, m.userData.a * k * fl * 1.7); }
    this.trail.color(this.charged || this.state === 'dash' ? 0x2f8bff : 0xfff4e0); this.ghosts.update(dt);
    if (k > .15) { const fx = this.g.fx; this.tip.getWorldPosition(pt); if (fx.boltLight.intensity < 16 * k) { fx.boltLight.position.copy(pt); fx.boltLight.intensity = 16 * k; }
      this.arcT -= dt; if (this.arcT < 0 && dt > 0) { this.arcT = lerp(.13, .045, clamp(k)); const a = rnd(0, .6), b = a + rnd(.25, .45), at = y => () => this.sword.localToWorld(V(rnd(-.03, .03), .1 + y, rnd(-.05, .05))); fx.bolt(at(a), at(b), { n: 6, t: .1, w: .055, amp: .13 }); fx.p(pt.x, pt.y, pt.z, rnd(-1.5, 1.5), rnd(-1, 2), rnd(-1.5, 1.5), { l: .3, s: .04, c: [.3, .62, 1], g: 5, b: 1 }); } }
  }
  locoPose(h) {
    const p = this.target, R = this.rig, sp = this.vel.length(), w = this.runW = damp(this.runW || 0, smooth(clamp((sp - .8) / 3)), 9, h), g = this.guard, tm = this.g.time;
    for (let i = 0; i < NC; i++) p[i] = this.axed ? lerp(AXE0[i], AXERUN[i], w) : lerp(lerp(P0[i], PRUN[i], w * (1 - g)), PGUARD[i], g);
    if (this.axed) this.port(1 - w, w);
    const ph = R.phase * Math.PI * 2, m = clamp(sp / 4.5, 0, 1.3) * (R.gaiting ? 1 : 0), rel = yawRel(this.vel, R.yaw), c = Math.cos(rel), run = w * m, fast = clamp((sp - 4.8) / 1.8);
    // `sw` peaks as the right leg trails: right arm and shoulder forward, right hip back
    const sw = Math.sin(ph - .9) * m, st = Math.sin(ph) * m, up = Math.cos(ph * 2 + .6);
    p[I.hy] += up * lerp(.026, .052, w) * m - lerp(.035, .02, w) * m; p[I.hx] -= st * .028; p[I.hr] -= st * .055; p[I.cr] += st * .06; // weight rides over the planted foot
    p[I.hw] -= sw * lerp(.1, .19, w) * c; const lock = this.axed ? .25 * (1 - w) : 1 - w; p[I.cw] += sw * lerp(.2, .15, w) * c * (1 - g * .6); /* lock: at a run both arms hold still, whichever weapon is out, and the shoulders stay square */ p[I.cp] += up * .035 * run; p[I.np] -= up * .02 * run;
    const free = 1 - g; this.rigid = this.axed ? 0 : w * free * (R.gaiting ? 1 : 0);
    p[I.rz] += sw * lerp(.2, .32, w) * c * free * lock; p[I.ry] += (Math.max(0, sw) * .2 + Math.max(0, -sw) * .06) * free * lock * lerp(.5, 1, w) + p[I.hy] * .5; p[I.rx] += (Math.max(0, sw) * .1 - Math.max(0, -sw) * .03) * run * free * lock; p[I.by] -= sw * .16 * run * free * lock;
    p[I.lz] -= sw * lerp(.12, .24, w) * c * free * lock; p[I.ly] += p[I.hy] * .5 + Math.max(0, -sw) * .09 * run * free * lock; p[I.lx] -= Math.max(0, -sw) * .05 * run * free * lock;
    // lean: into speed, into acceleration, into turns
    const h1 = Math.max(h, 1e-4), acc = clamp((sp - (this.spWas ?? sp)) / h1, -40, 40), yr = clamp(wrap(R.yaw - (this.yawWas ?? R.yaw)) / h1, -9, 9); this.spWas = sp; this.yawWas = R.yaw; this.accL = damp(this.accL || 0, acc, 9, h); this.yrL = damp(this.yrL || 0, yr, 9, h);
    p[I.hp] += (.03 * run + .15 * fast + clamp(this.accL * .011, -.16, .17)) * c; p[I.hr] -= clamp(this.yrL * .035, -.16, .16) * m + Math.sin(rel) * .08 * m; p[I.hz] += .04 * fast * c;
    const s = this.rig.stand ? this.still = damp(this.still, clamp(1 - sp / .8), 8, h) : 0, k = s * (1 - g); // how far he has settled into his stance
    const br = Math.sin(tm * 2.1) * (1 - Math.min(1, m)) * (1 - k); p[I.cp] += br * .018; p[I.ry] += br * .008; p[I.ly] += br * .01; p[I.hy] += br * .006;
    if (this.brace > 0) { const b = smooth(this.brace / BRACE) * g, j = b * b * .016; p[I.hy] -= .15 * b; p[I.hp] += .26 * b; p[I.hw] -= .2 * b; p[I.rz] -= .3 * b; p[I.lz] += .06 * b; p[I.lx] += Math.sin(tm * 63) * j; p[I.ly] += Math.sin(tm * 71) * j - .05 * b; p[I.cr] += Math.sin(tm * 57) * j; }
    if (this.rig.stand) { for (const [i, v] of STANDS) p[i] += v * k; if (this.axed) p[I.hy] += STAND.axe * k; this.idle(p, k, tm); } // settles into his stance; with the shield up he keeps the feet but crouches as before
    if (this.g.lock && this.g.boss.alive) p[I.np] -= clamp(1.1 / Math.max(1, this.pos.distanceTo(this.g.boss.pos)), 0, .4);
  }
  // standing ready. The slow turns never line up the same way twice, so it does not read as a loop
  idle(p, k, tm) {
    if (k < .001) return; const a = tm * 2.3, b = Math.sin(a + .45 * Math.sin(a)) * k * IDLE.breath, w = k * IDLE.sway; for (const [i, v] of BREATH) p[i] += v * b; // in quicker than out
    const x = (Math.sin(tm * 1.27) * .8 + Math.sin(tm * .53 + 1) * .35) * w, z = (Math.sin(tm * 1.27 + 1.9) * .7 + Math.sin(tm * .81) * .4) * w, y = Math.sin(tm * .67 + 2) * w; for (const [i, v] of SIDE) p[i] += v * x; for (const [i, v] of ROCK) p[i] += v * z; for (const [i, v] of TWIST) p[i] += v * y;
  }
  checkHit() {
    const c = this.clip; if (!c || !c.hit) return; const on = this.t >= c.hit[0] - .04 && this.t <= c.hit[1] + .05;
    this.hilt.getWorldPosition(hp1); this.tip.getWorldPosition(hp2); if (on) this.trail.push(hp1, hp2);
    const by = this.state === 'dash' && this.pastYaw != null; if (this.t < (by ? .09 : c.hit[0]) || this.t > c.hit[1]) return; // from close in he is past Skarn almost at once
    const dmg = c.dmg * (this.charged && this.state === 'heavy' ? 1.6 : 1) * (this.weapon === 'axe' ? this.state === 'riposte' ? AXE_STAB : AXE_DMG : 1);
    // hits are judged as if both stood on level ground, however deep in a crater either is
    this.g.pack.strike(hp1, hp2, this.cutPups, V(Math.sin(this.rig.yaw), 0, Math.cos(this.rig.yaw)), dmg, this.state === 'cyclone' ? .8 : .42, this.rig.sink); if (this.hitDone) return; { const lift = this.rig.sink - this.g.boss.rig.sink; hp1.y += lift; hp2.y += lift; }
    const B = this.g.boss; if (!B.alive) return;
    const past = by ? .5 : this.state === 'riposte' ? 1.3 /* it was earned: it lands, however slim he is */ : this.state === 'dash' ? (B.rig.S - 1) * .7 : 0; // enraged he stands taller and wider than the low stab expects // sliding by: the blade is held out to his side
    for (const [o1, v1, o2, v2, r] of B.caps) {
      a.copy(v1).applyMatrix4(o1.matrixWorld); b.copy(v2).applyMatrix4(o2.matrixWorld);
      const gap = segDist(hp1, hp2, a, b, pt); if (gap < r * B.rig.S + .1 + past) {
        if (past && gap > r * B.rig.S) { const ab = b.clone().sub(a), q = a.clone().addScaledVector(ab, clamp(pt.clone().sub(a).dot(ab) / (ab.lengthSq() || 1))); pt.lerp(q, 1 - r * B.rig.S / gap); } // blood and cut belong on his skin
        this.hitDone = true; const ch = this.charged && this.state === 'heavy'; const dir = tv.set(Math.sin(this.rig.yaw), .2, Math.cos(this.rig.yaw)).addScaledVector(a.set(Math.cos(this.rig.yaw), 0, -Math.sin(this.rig.yaw)), this.state === 'light1' ? .8 : this.state === 'light2' ? -.8 : 0).normalize();
        B.damage(dmg, c.post * (ch ? 1.6 : 1) * (this.weapon === 'axe' ? AXE_POST : 1), pt, dir, c, this, o1, { cap: [o1, v1, o2, v2, r], charged: ch });
        if (this.state === 'cyclone') B.wound();
        this.stains.splash(pt, c.big ? 1.9 : 1.6, c.crit ? .5 : c.big ? .24 : .14); // spray-back
        if (ch) { const w = pt.clone(); this.g.fx.sparks(w, 70, [.4, .72, 1], 11); this.g.fx.boltLight.position.copy(w); this.g.fx.boltLight.intensity = 90; for (let i = 0; i < 5; i++) { const e = w.clone().add(V(rnd(-1.3, 1.3), rnd(-1, 1.3), rnd(-1.3, 1.3))); this.g.fx.bolt(() => w, () => e, { n: 9, t: .3, w: .13, amp: .3 }); } sfx.zap(); }
        return;
      }
    }
  }
  scripted(h) { // the cutscene sets velocity and actions, this just animates them
    const R = this.rig; if (this.clip) { this.t += h; if (this.clip.dur < 50 && this.t > this.clip.dur) { this.rig.fade(.2); this.clip = null; this.state = 'move'; } } this.pos.addScaledVector(this.vel, h); const go = !this.clip && this.vel.length() > .4; R.feet(h, go, this.vel); if (this.clip) sample(this.clip, this.t, this.target); else this.locoPose(h); this.holdShield(h); R.apply(this.target, h); this.cape.update(h);
  }
  collapse() { // go limp; sword and shield fall from the hands
    const g = this.g, y = this.rig.yaw, blow = this.blow.lengthSq() > .1 ? this.blow.clone() : V(Math.sin(y), 0, Math.cos(y)).multiplyScalar(1.3), vel = V(this.vel.x + this.push.x, this.airborne ? this.vy : 0, this.vel.z + this.push.z).clampLength(0, 9); this.showFlask(false);
    this.doll = new Ragdoll(this.rig, { vel, blow, scene: g.scene, R: { belly: .15, neck: .1, head: .11, headY: .2, face: [.09, .12, .08], shoulder: .12, elbow: .06, wrist: .055, hip: .12, knee: .075, ankle: .055, toe: .04 },
      props: [{ obj: this.axe, pts: [[0, -.75, 0], [0, 1.0, 0]], r: .05 }, { obj: this.sword, pts: [[0, -.13, 0], [0, 1.03, 0]], r: .03 }, { obj: this.shield, pts: [[-.25, .3, 0], [.25, .3, 0], [0, -.42, 0]], r: .035 }].filter(q => this.rig.side.some(f => q.obj.parent === f.hand)), // slung gear stays on the body
      onThud: p => { sfx.thud(.75); g.fx.dust(p.x, p.z, 14, 2.4, .45, .4); g.shake(.35); g.fx.blood(p.clone(), V(0, .4, 0), 30); } });
  }
  // fire: no stagger and no blocking it, but it clings for 3s and blackens the armour
  ignite() { const g = this.g, fresh = this.burn <= 0; this.burn = BURNS; if (!fresh) return; this.burnRolls = 0; this.burnT = .5; sfx.burn(); g.shake(.3); g.hurtFlash(); g.note('On fire'); this.char(.16); this.hurtHp(6); }
  smother() { // two rolls in one burn put it out
    const g = this.g; this.burnRolls++; for (let i = 0; i < 16; i++) g.fx.p(this.pos.x + rnd(-.5, .5), rnd(.1, .8), this.pos.z + rnd(-.5, .5), rnd(-1.2, 1.2), rnd(.8, 2.4), rnd(-1.2, 1.2), { l: rnd(.5, 1.1), s: .2, s1: rnd(.6, 1), c: [.55, .53, .5], a: .4, d: 1.4 });
    if (this.burnRolls < 2) { g.note('Roll once more'); return; } this.burn = 0; sfx.douse(); g.note('Flames out');
  }
  char(k) { const c = this.rig.chest.getWorldPosition(V()); c.y -= .3; this.stains.batter(c, V(0, 0, 0), 1.3, k); }
  burning(h) { this.burn -= h; if (this.hp <= 0 || this.g.mode !== 'play') return; this.burnT -= h; if (this.burnT < 0) { this.burnT = .5; sfx.burn(); this.char(.05); } this.hurtHp(6 * h); }
  // returns 'miss' | 'parry' | 'block' | 'hit'
  take(o) {
    const rolled = this.state === 'roll'; if (this.g.cut || (o.wave && rolled ? this.inv > 0 : this.invulnerable)) return 'miss'; // a shockwave runs along the ground: rolling is no escape
    if (o.stun) { this.act('stunned', .06); this.vel.set(0, 0, 0); this.blocking = false; this.push.addScaledVector(tv.set(this.pos.x - o.x, 0, this.pos.z - o.z).normalize(), 5); this.g.stop(.08); this.g.shake(1); sfx.stun(); this.g.note('Stunned'); return 'stun'; }
    if (o.grab === 'hands') { this.snare(); return 'grab'; }
    if (o.grab) { this.g.stop(.09); this.g.shake(.5); sfx.guardBreak(); this.seize(); return 'grab'; }
    if (this.airborne && !o.small && !o.wave) o = { ...o, kind: 'heavy' }; // swatted out of the air
    this.blow.set(this.pos.x - o.x, 0, this.pos.z - o.z).normalize().multiplyScalar(o.kind === 'heavy' ? 6.5 : 3.6); // which way a killing blow would throw him
    const g = this.g, to = Math.atan2(o.x - this.pos.x, o.z - this.pos.z), ang = Math.abs(wrap(to - this.rig.yaw)), back = tv.set(-Math.sin(to), 0, -Math.cos(to)), at = pt.set(this.pos.x + Math.sin(to) * .55, 1.25 - this.rig.sink, this.pos.z + Math.cos(to) * .55);
    if (this.blocking && ang < 1.35 && !o.un && !o.wave) {
      if (this.guardT < .2 && !o.noParry) { // deflect
        g.fx.sparks(at, 46, [1, .85, .5], 10); sfx.parry(); g.stop(.13); g.shake(.4); this.rig.flinch(-1.5, 0, 0); this.push.addScaledVector(back, 1.2); this.guardT = .05; this.inv = .08; this.chain = .7; g.note('Deflected'); return 'parry';
      }
      const hvB = o.kind === 'heavy'; this.st -= o.dmg * 1.15; this.stDelay = .8; g.fx.sparks(at, 20); this.rig.flinch(-3.4, 0, rnd(-1, 1)); this.push.addScaledVector(back, o.kind === 'heavy' ? 6 : 3); this.inv = .08;
      if (this.st <= 0) { this.st = 0; this.act('broken', .05); sfx.guardBreak(); this.dent(this.shield.getWorldPosition(V()), back.clone(), .6, false); g.stop(.12); g.shake(.6); g.note('Guard broken'); this.hurtHp(o.dmg * .3); this.inv = .25; return 'block'; }
      if (hvB) this.dent(this.shield.getWorldPosition(V()), back.clone(), .4, false);
      sfx.block(); g.stop(o.kind === 'heavy' ? .08 : .045); g.shake(o.kind === 'heavy' ? .45 : .25); this.hurtHp(o.dmg * .08); return 'block';
    }
    if (o.wave) g.note('Jump the shockwaves');
    const hv = o.kind === 'heavy'; g.fx.blood(at, back, hv ? 110 : o.small ? 30 : 65); if (o.bleed) { this.bleed = o.bleed; g.note('Bleeding'); } g.fx.gush(this.rig.chest, at, hv ? .9 : .5); this.stains.splash(at, hv ? 1.05 : .8, hv ? .62 : .4); if (!o.small) g.boss.stains.splash(at, 1.3, hv ? .4 : .25); sfx.splat(hv); sfx.hurt(); if (hv) this.dent(at, back.clone(), .5); g.stop(o.kind === 'heavy' ? .12 : .07); g.shake(o.kind === 'heavy' ? .8 : .5); g.hurtFlash();
    if (this.hurtHp(o.dmg)) return 'hit';
    if (o.kind === 'heavy') { this.rig.yaw = to; this.act('knock', .06); this.push.copy(back).multiplyScalar(7.5); this.inv = 1.35; }
    else { this.act('hurt', .04); this.push.addScaledVector(back, 4); this.inv = .3; this.rig.flinch(-3, rnd(-4, 4), rnd(-2, 2)); }
    return 'hit';
  }
  hurtHp(d) {
    if (this.g.cut) return false;
    this.hp -= d; if (this.g.practice && this.hp < 15) this.hp = this.hpMax;
    if (this.hp <= 0 && this.state !== 'die') { this.hp = 0; this.airborne = this.pos.y > 0; this.vy = Math.min(this.vy, 0); this.act('die', .1); this.blocking = false; this.g.fx.gush(this.rig.chest, this.rig.chest.getWorldPosition(V()), 1.6); this.poolT = 1.3; sfx.death(); this.collapse(); this.g.onDeath(); return true; }
    return false;
  }
}
const yawRel = (v, y) => wrap(Math.atan2(v.x, v.z) - y);
