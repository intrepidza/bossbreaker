// Orrun, the King He Gnawed. The armoured king Skarn half ate: his right side is still a king, his left is bare ribs and a bitten arm.
// A duel. He circles, waits, and fights with the knight's own sword moves, slowed so every one can be read.
// Orange blade: a royal combo of two to four cuts, with a held breath before the last (block or deflect each). Red blade, drawn right back: the charged heavy (roll, no shield holds it).
// Red circle, blade swept back low: the whirlwind. He comes after you spinning, and its edge leaves you bleeding (get out of the circle and stay out; he is winded after).
// Blue sparks, low crouch: the knight's own sliding lunge, usually out of a sprint when you have run from him (step aside, roll or block it).
// Built so far: step 1 of orrun.md. Shared rules (damage, stagger, shock) come from Boss.
import * as T from 'three';
import { V, I, CH, NC, Rig, pose, makeClip, sample, rootSpeed, clamp, lerp, damp, smooth, wrap, turn, segDist, rnd, limb } from './rig.js';
import { Boss } from './boss.js';
import { CLIPS } from './player.js';
import { makeCape } from './models.js';
import { Sheet, no, mix } from './mouth.js';
import { sculptSkull } from './skull.js';
import { makeCrown } from './crown.js';
import { Ragdoll } from './ragdoll.js';
import { Stains } from './blood.js';
import { Circles } from './circles.js';
import { Whirl } from './whirl.js';
import { sfx } from './audio.js';

const TAU = Math.PI * 2, C = h => new T.Color(h), SIZE = 1.18, LONG = 1.5, BROAD = 1.25; // he stands one head taller than the knight, on the same skeleton, so the knight's poses fit him; his sword: longer and broader than it was first drawn
const HUE = { steel: C(0x1d1d21), dark: C(0x0b0b0e), gold: C(0xe0ab48), goldLo: C(0x8a5f22), blood: C(0x3a0a08), gore: C(0x5a1410), bone: C(0xb8a67e), boneLo: C(0x5f4a2e), skin: C(0x857c69), skinLo: C(0x5c5548), bruise: C(0x503a44), ermine: C(0xbdb4a0), spot: C(0x1c1917), cloth: C(0x6a1a26), clothLo: C(0x2c0c12), mail: C(0x2b2b2f) };
const n3 = (q, k, o = 0) => no(q[0] * k + o, q[1] * k, q[2] * k), shade = (c, q, k = 60) => c.multiplyScalar(.78 + .44 * n3(q, k));

// ---------- poses and clips ----------
const REST = pose({ hy: -.05, hp: .07, hw: -.2, cp: .09, cw: .04, np: .02, rx: -.15, ry: 1.0, rz: .37, bx: .1, by: .6, bz: .82, lx: .1, ly: .95, lz: .3, sx: .2, sz: 1 });
const RUN = pose({ hy: -.03, hp: .34, hw: -.25, cp: .16, cw: -.3, np: -.1, rx: -.43, ry: .98, rz: -.2, bx: -.3, by: -.06, bz: -.95 }, REST), FAR = 7, SPRINT = 7.6; // flat out, blade trailing behind him; how far is too far, and how fast he closes it (the knight sprints at 6.7)
const from = (name, k, o = {}) => ({ ...Object.fromEntries(CH.map((c, j) => [c, CLIPS[name].ps[k][j]])), ...o }); // one key of the knight's own clip, whole
// A combo out of the knight's three cuts. Each cut: wind (drawn back, blade lit), an optional held breath, then the blow at his own speed
function combo(cuts, name) {
  const keys = [[0, { _: 1 }]], hits = [], move = [], tells = [], track = []; let t = 0; cuts.forEach(([kind, wind, wait = 0, dmg = 18, step = 1.7], i) => {
    const m = { a: 'light1', b: 'light2', c: 'light3' }[kind], s = t + wind + wait; keys.push([t + wind * .6, from(m, 1)], [t + wind, from(m, 2)]); if (wait) keys.push([s - .02, from(m, 2, { cp: CLIPS[m].ps[2][I.cp] - .06 })]); const low = n => kind === 'c' ? from(m, n) : from(m, n, { ry: CLIPS[m].ps[n][I.ry] - .12, by: CLIPS[m].ps[n][I.by] - .1, hy: CLIPS[m].ps[n][I.hy] - .07 }); /* he is taller: his side cuts come down to the knight's chest */ keys.push([s + .08, low(3)], [s + .155, low(4)], [s + .25, low(5)]);
    hits.push({ t0: s + .03, t1: s + .18, dmg, post: kind === 'c' ? 26 : 18, big: kind === 'c' }); move.push([s - .1, s + .16, step]); tells.push(t + .1); track.push([t, s - .06]); t = s + .3; });
  keys.push([t + .35, {}], [t + .95, { _: 1 }]); return { name, col: 'amber', keys, hits, move, tells, track, spent: t };
}
const L = {
  combo2: combo([['a', .55], ['b', .38, 0, 22]], 'Royal combo: two cuts'),
  combo3: combo([['a', .55], ['b', .38], ['c', .42, .42, 30, 2]], 'Royal combo: three, the last held'),
  combo4: combo([['b', .6], ['a', .38], ['b', .38], ['c', .42, .55, 30, 2.2]], 'Royal combo: four, the last held'),
  heavy: { name: 'Charged heavy', col: 'red', un: true, tells: [.1, .95], track: [[0, 1.12]], hits: [{ t0: 1.31, t1: 1.5, dmg: 44, big: true }], move: [[1.18, 1.46, 3.2]], spent: 1.7,
    keys: [[0, { _: 1 }], [.45, from('heavy', 1)], [.75, from('heavy', 2)], [1.16, from('heavy', 2, { hy: -.26, cw: -.88, hw: -.8, bz: -1, by: .05 })], [1.29, from('heavy', 3)], [1.36, from('heavy', 4)], [1.44, from('heavy', 5)], [1.52, from('heavy', 6)], [2.25, {}], [2.85, { _: 1 }]] },
  // slide: when he goes, when he stops, top speed. He aims until `track` ends, then is committed
  lunge: { name: 'Lunge', col: 'blue', tells: [.06], track: [[0, .6]], hits: [{ t0: .7, t1: 1.16, dmg: 34, post: 45, big: true }], slide: { t0: .68, t1: 1.18, v: 19 },
    keys: [[0, { _: 1 }], [.28, from('dash', 1)], [.64, from('dash', 1, { hy: -.38, rz: -.44, cp: .2 })], [.74, from('dash', 2)], [1.1, from('dash', 3)], [1.2, from('dash', 4)], [1.38, from('dash', 5)], [1.6, {}], [2.15, { _: 1 }]] },
  // spin: t0-t1 he turns, chasing at `run`; reach is measured from the sword itself
  whirl: { name: 'Whirlwind', col: 'red', tells: [.1, .8], track: [[0, .85]], spin: { t0: 1.05, t1: 3.6, turns: 14.5, run: 2.9 }, dmg: 15, bleed: 4,
    keys: [[0, { _: 1 }], [.45, { hy: -.22, hw: -.75, cw: -.8, hp: .14, cp: .12, rx: -.5, ry: .92, rz: -.18, bx: -.75, by: -.12, bz: -.7 }], [.98, { hy: -.27, hw: -.85, cw: -.92 }], [1.15, { hy: -.18, hw: 0, cw: .1, hp: .1, cp: .04, rx: -.1, ry: 1.0, rz: .5, bx: 0, by: .02, bz: 1, fw: 1, flx: .2, fly: .02, flz: .08, frx: -.2, fry: .05, frz: -.1 }], [3.55, {}], [3.75, { fw: 0, hy: -.3, hp: .35, cp: .3, np: .4, ry: .72, rz: .52, by: -.3 }], [4.75, { hy: -.32, hp: .38 }], [5.3, { _: 1 }]] },
  stagger: { name: 'Staggered', loose: 1, keys: [[0, { _: 1 }], [.16, { hy: -.05, hp: -.2, cp: -.3, np: -.35, rx: -.6, ry: 1.2, rz: 0, lx: .6, ly: 1.3, lz: .1 }], [.7, { hy: -.42, hp: .4, cp: .45, np: .6, rx: -.42, ry: .55, rz: .3, bx: -.1, by: -.2, bz: 1, lx: .3, ly: .6, lz: .35 }], [3.2, {}], [3.85, { _: 1 }]] },
  daze: { name: 'Dazed', loose: 1, keys: [[0, { _: 1 }], [.12, { hp: -.2, cp: -.25, np: -.3, rx: -.6, ry: 1.2, rz: 0, lx: .55, ly: 1.3, lz: .1 }], [.5, { hy: -.2, hp: .25, cp: .35, np: .5, rx: -.45, ry: .8, rz: .2, lx: .4, ly: .85, lz: .2 }], [1.0, {}], [1.4, { _: 1 }]] },
  taunt: { name: 'Taunt', keys: [[0, { _: 1, hp: .2, cp: .3, np: .5 }], [.5, { hp: 0, cp: -.05, np: -.12, hw: 0, rx: -.03, ry: 1.18, rz: .32, bx: 0, by: 1, bz: .02 }], [1.7, {}], [2.3, { _: 1 }]] }, // the salute: blade upright before his face
  triumph: { name: 'Leans on his sword', keys: [[0, { _: 1 }], [.9, { hy: -.03, hw: 0, hp: .1, cp: .12, np: .3, cw: 0, rx: -.03, ry: 1.12, rz: .42, bx: 0, by: -1, bz: .03 }], [3.4, {}], [4.2, { _: 1 }]] },
};
const OC = Object.fromEntries(Object.entries(L).map(([k, d]) => [k, makeClip(REST, d)])), MOVES = ['combo2', 'combo3', 'combo4', 'heavy', 'whirl', 'lunge'];

// ---------- body ----------
const BITE = [.21, .09, .05]; // the middle of what Skarn took, in chest space
const bitten = (q, r = .2) => Math.hypot(q[0] - BITE[0], (q[1] - BITE[1]) * .82, (q[2] - BITE[2]) * .8) < r + (n3(q, 21, 3) - .5) * .13;
const cut = (S, from, gone) => { const I_ = S.i.slice(0, from), P = S.p; for (let i = from; i < S.i.length; i += 3) { const t = S.i.slice(i, i + 3), q = [0, 1, 2].map(k => (P[t[0] * 3 + k] + P[t[1] * 3 + k] + P[t[2] * 3 + k]) / 3); if (!gone(q)) I_.push(...t); } S.i = I_; };
const plateHue = (q, gold = 0) => { const k = mix(HUE.steel, HUE.dark, smooth(clamp((n3(q, 9) - .42) * 2.6)) * .75); if (gold) mix(k, mix(HUE.goldLo, HUE.gold, n3(q, 70)), gold, k); return shade(k, q, 90); };
const boneHue = q => shade(mix(HUE.boneLo, HUE.bone, smooth(clamp(n3(q, 24) * 1.7 - .25))), q, 110);
const tube = (S, pts, r, hue, seg = 18, n = 8) => { const c = new T.CatmullRomCurve3(pts.map(q => V(...q))), F = c.computeFrenetFrames(seg), q = V(); S.grid(n, seg, (u, v) => { const j = Math.round(v * seg), a = u * TAU, R = typeof r === 'function' ? r(v) : r; c.getPoint(v, q); return ['x', 'y', 'z'].map(k => q[k] + (F.normals[j][k] * Math.cos(a) + F.binormals[j][k] * Math.sin(a)) * R); }, (u, v, p) => hue(p, v)); };
const ball = (S, p, r, hue, n = 12) => S.grid(n, n * .7 | 0, (u, v) => { const a = u * TAU, b = v * Math.PI; return [p[0] + Math.cos(a) * Math.sin(b) * r[0], p[1] + Math.cos(b) * r[1], p[2] + Math.sin(a) * Math.sin(b) * r[2]]; }, (u, v, q) => hue(q));
const pipe = (S, len, r0, r1, hue, { knob = 0, n = 16, m = 14, sx = 1, sz = 1, y0 = 0 } = {}) => S.grid(n, m, (u, v) => { const a = u * TAU, r = lerp(r0, r1, v) + knob * (Math.exp(-((v / .08) ** 2)) + Math.exp(-(((v - 1) / .07) ** 2))); return [Math.cos(a) * r * sx, y0 + v * len, Math.sin(a) * r * sz]; }, (u, v, q) => hue(q, v));

function makeOrrun(scene) {
  const rig = new Rig({ pivot: .95, hipH: .93, spine: .2, neckY: .43, neckZ: .015, shW: .245, shY: .32, ua: .31, fa: .3, hipW: .118, th: .45, sh: .45, hockY: .09, hockZ: 0, stance: [.17, .17], walk: 1.3, run: 4.2, strideW: 1.35, strideR: 2.5, liftW: .08, liftR: .26, kick: .12, runDuty: .38, lead: .4, heel: .1, stepMin: .28, stepT: .22, flK: 230, flC: 17 }, scene);
  const mk = o => new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, ...o }), metal = mk({ metalness: .35, roughness: .34 }), soft = mk({ roughness: .94 }), bone = mk({ roughness: .62 }), wet = mk({ roughness: .3 }), put = (p, S, m) => { const q = S.mesh(m); p.add(q); return q; };
  // black plate would vanish in a dark hall: a cold light runs along every edge that turns away from you
  metal.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.42,.52,.70) * pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6) * .55;'); };
  // cuirass, waisted, with a gold gorget rim and belt; the whole left flank torn out of it
  const Q = new Sheet(), prof = [[-.17, .172], [-.08, .168], [.06, .205], [.2, .228], [.3, .205], [.37, .135], [.41, .112]], rad = y => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < y) i++; return lerp(prof[i][1], prof[i + 1][1], smooth((y - prof[i][0]) / (prof[i + 1][0] - prof[i][0]))); };
  Q.grid(72, 40, (u, v) => { const a = u * TAU, y = lerp(-.17, .41, v), r = rad(y), s = Math.sin(a), c = Math.cos(a), keel = s > 0 ? .02 * Math.exp(-((c / .16) ** 2)) * smooth((y + .1) / .2) * smooth((.4 - y) / .12) : 0, flute = .004 * Math.sin(a * 22) * smooth((.12 - Math.abs(y - .12)) / .12); return [c * (r + flute) * 1.1, y, s * (r + flute) * .8 + keel]; },
    (u, v, q) => { const y = q[1], g = Math.max(Math.exp(-(((y - .395) / .014) ** 2)), Math.exp(-(((y + .155) / .014) ** 2)), q[2] > .1 ? .9 * Math.exp(-((Math.abs(Math.abs(q[0]) - .085 - (y - .1) * .16) / .007) ** 2)) : 0), k = plateHue(q, g); return bitten(q, .245) ? mix(k, HUE.blood, .75, k) : k; }); cut(Q, 0, q => bitten(q)); put(rig.chest, Q, metal);
  // what is left inside: wet dark, a spine, ribs, two of them snapped
  const G = new Sheet(); ball(G, [.03, .1, -.01], [.125, .24, .1], q => shade(mix(HUE.gore, HUE.blood, n3(q, 26)), q, 60).multiplyScalar(.7), 22); put(rig.chest, G, wet);
  const R = new Sheet(); for (let k = 0; k < 7; k++) { const y = -.07 + k * .058, w = [.125, .15, .17, .182, .182, .168, .14][k], snap = k === 2 ? .52 : k === 4 ? .7 : 1, pts = []; for (let i = 0; i <= 8; i++) { const a = -1.45 + 2.95 * i / 8 * snap; pts.push([Math.cos(a) * w * 1.08 + .012, y - .045 * (i / 8), Math.sin(a) * w * .82]); } tube(R, pts, v => .0105 * (snap < 1 && v > .9 ? 1.2 - (v - .9) * 9 : 1) + .003 * Math.sin(v * 3), boneHue, 22); }
  for (let k = 0; k < 10; k++) ball(R, [.012, -.14 + k * .052, -.135], [.022, .02, .026], boneHue, 9); put(rig.chest, R, bone);
  // ermine over the shoulders, matted, bitten through on his left
  const E = new Sheet(); E.grid(90, 12, (u, v) => { const a = u * TAU, b = v * Math.PI * 1.15 - .2, t = .05 + .014 * no(a * 9, b * 5, 2) + .01 * Math.sin(a * 40 + b * 7), R0 = .175 + .035 * Math.abs(Math.cos(a)); return [Math.cos(a) * (R0 + Math.sin(b) * t) * 1.12, .335 + Math.cos(b) * t * .9 - .05 * Math.abs(Math.cos(a)), Math.sin(a) * (R0 + Math.sin(b) * t) * .86]; },
    (u, v, q) => { const k = mix(HUE.ermine, HUE.skinLo, smooth(clamp((n3(q, 30) - .35) * 1.6)) * .55); if (no(q[0] * 34, q[1] * 16, q[2] * 34) > .76) mix(k, HUE.spot, .9, k); return bitten(q, .3) ? mix(k, HUE.blood, .8, k) : shade(k, q, 140); }); cut(E, 0, q => bitten(q, .25) || q[0] > .1 && n3(q, 14, 6) > .62); put(rig.chest, E, soft);
  const bk = new Sheet(); ball(bk, [-.1, .27, .165], [.034, .034, .014], q => plateHue(q, 1)); tube(bk, [[-.1, .27, .175], [-.03, .235, .19], [.03, .25, .175]], .006, q => plateHue(q, 1)); put(rig.chest, bk, metal);

  // hips: mail skirt, gold belt, long split tabard with a crown worked on it, all torn at the hem
  const H = new Sheet(); H.grid(44, 12, (u, v) => { const a = u * TAU, y = lerp(.11, -.26, v), r = lerp(.165, .235, v ** .8); return [Math.cos(a) * r * 1.05, y + (v > .9 ? (no(a * 6, 1, 1) - .5) * .06 : 0), Math.sin(a) * r * .86]; }, (u, v, q) => shade(mix(HUE.mail, HUE.dark, .5 + .5 * Math.sin(u * 260) * Math.sin(v * 70)), q, 80)); put(rig.hips, H, metal);
  const B = new Sheet(); B.grid(44, 4, (u, v) => { const a = u * TAU, t = Math.sin(v * Math.PI) * .012; return [Math.cos(a) * (.178 + t) * 1.05, .085 + v * .05, Math.sin(a) * (.178 + t) * .88]; }, (u, v, q) => plateHue(q, .95)); ball(B, [0, .11, .17], [.04, .036, .016], q => plateHue(q, 1)); put(rig.hips, B, metal);
  const D = new Sheet(); for (const f of [1, -1]) D.grid(16, 26, (u, v) => { const x = (u - .5) * lerp(.2, .27, v), y = .1 - v * .62, hem = v > .86 ? (no(u * 9 + f * 4, 3, 2) - .35) * .2 * (v - .86) / .14 : 0; return [x, y + hem, f * (.165 + .1 * v + .014 * Math.sin(u * 9 + v * 3) * v)]; }, (u, v, q) => { const e = Math.min(u, 1 - u), dx = (u - .5) * 5.2, dy = (v - .34) * 7, crown = f > 0 && Math.abs(dx) < 1 && dy < .7 && dy > -.75 + .55 * Math.abs(Math.sin(dx * 4.7)), k = mix(HUE.cloth, HUE.clothLo, smooth(clamp(v * 1.2 - .25 + (n3(q, 12) - .5)))); if (e < .07 || crown) mix(k, HUE.gold, .75 * (1 - v * .5), k); return shade(k, q, 100); }); put(rig.hips, D, soft);

  // arms: his right in full royal plate, his left stripped to the bone
  const [l, r] = rig.side; { const U = new Sheet(); pipe(U, .3, .066, .056, q => plateHue(q, Math.exp(-(((q[1] - .27) / .012) ** 2))), { n: 18 }); put(r.ua, U, metal); const F = new Sheet(); pipe(F, .27, .064, .046, (q, v) => plateHue(q, Math.max(Math.exp(-(((v - .06) / .05) ** 2)), Math.exp(-(((v - .95) / .05) ** 2)))), { n: 18 }); ball(F, [0, 0, 0], [.07, .066, .072], q => plateHue(q, q[2] < -.04 ? .8 : 0)); put(r.fa, F, metal);
    const S = new Sheet(); for (let k = 0; k < 4; k++) S.grid(30, 8, (u, v) => { const a = u * TAU, b = lerp(.02, 1.3, v), R0 = .142 - k * .012; return [Math.cos(a) * Math.sin(b) * R0, Math.cos(b) * R0 * .72 - k * .044, Math.sin(a) * Math.sin(b) * R0 * 1.05]; }, (u, v, q) => plateHue(q, v > .84 ? 1 : 0)); const p = put(r.ua, S, metal); p.rotation.set(0, 0, Math.PI + .12); p.position.set(-.005, .02, 0); }
  { const U = new Sheet(); pipe(U, .31, .021, .019, boneHue, { knob: .014, m: 20, n: 10 }); ball(U, [0, 0, 0], [.036, .036, .036], boneHue); put(l.ua, U, bone); const T_ = new Sheet(); T_.grid(18, 8, (u, v) => { const a = u * TAU, y = .015 + v * .15; return [Math.cos(a) * (.062 - v * .008), y, Math.sin(a) * (.062 - v * .008)]; }, (u, v, q) => mix(shade(HUE.mail.clone(), q, 90), HUE.blood, smooth(v * 1.3))); cut(T_, 0, q => n3(q, 19, 2) > .78 - q[1] * 2.2); put(l.ua, T_, metal);
    const F = new Sheet(); for (const s of [1, -1]) tube(F, [[s * .014, 0, 0], [s * .024, .1, .004], [s * .02, .2, -.004], [s * .012, .29, 0]], v => .011 + .004 * Math.abs(v - .5), boneHue); ball(F, [0, -.005, 0], [.034, .03, .032], boneHue); put(l.fa, F, bone); }
  // hands closed round a grip: plate on one, bones on the other
  const fist = (f, steel) => { const S = new Sheet(), hue = steel ? q => plateHue(q, .15) : boneHue, w = steel ? .017 : .0085; if (steel) ball(S, [0, -.01, 0], [.05, .052, .05], hue); else for (let k = 0; k < 4; k++) tube(S, [[f.s * .012, -.045, -.02 + k * .004], [f.s * .034, -.03 + k * .02, .004]], .008, hue, 6, 6); for (let k = 0; k < 4; k++) { const y = -.035 + k * .026, b = f.s; tube(S, [[b * .036, y, 0], [b * .03, y, .036], [b * -.012, y, .042], [b * -.03, y - .003, .014]], w, hue, 10, 7); } tube(S, [[f.s * .02, -.04, -.02], [f.s * -.02, -.01, -.03], [f.s * -.034, .02, .0]], w * 1.1, hue, 8, 7); put(f.hand, S, steel ? metal : bone); }; fist(r, true); fist(l, false);

  // legs: plate, his left thigh laid open
  for (const f of rig.side) { const torn = f.s > 0, U = new Sheet(); pipe(U, .45, .112, .082, (q, v) => plateHue(q, Math.max(Math.exp(-(((v - .9) / .03) ** 2)), .7 * Math.exp(-((q[0] / .008) ** 2)) * (q[2] > 0 ? 1 : 0))), { n: 20, m: 24 }); if (torn) cut(U, 0, q => Math.hypot(q[0] - .1, (q[1] - .17) * .7, q[2] - .03) < .1 + (n3(q, 24) - .5) * .06); put(f.th, U, metal);
    if (torn) { const M = new Sheet(); pipe(M, .44, .066, .05, q => shade(mix(HUE.gore, HUE.blood, n3(q, 30)), q, 70), { n: 14 }); put(f.th, M, wet); const N = new Sheet(); tube(N, [[.045, .04, .02], [.056, .17, .025], [.042, .32, .02]], .018, boneHue); put(f.th, N, bone); }
    const S = new Sheet(); pipe(S, .4, .08, .056, (q, v) => plateHue(q, Math.max(Math.exp(-(((v - .03) / .03) ** 2)), .8 * Math.exp(-((q[0] / .006) ** 2)) * (q[2] > .03 ? 1 : 0))), { n: 20 }); ball(S, [0, .13, -.03], [.076, .135, .07], q => plateHue(q)); ball(S, [0, 0, .02], [.083, .075, .085], q => plateHue(q, q[2] > .07 ? .9 : 0)); put(f.sh, S, metal);
    const F = new Sheet(); ball(F, [0, .042, .055], [.06, .046, .16], q => plateHue(q, Math.abs(q[2] - .1) < .008 ? .8 : 0), 16); ball(F, [0, .05, -.045], [.058, .055, .058], q => plateHue(q)); put(f.ft, F, metal); }

  // head: a real skull, and over the right half of it the face he still has
  const neck = new Sheet(); pipe(neck, .14, .06, .052, q => q[0] > .012 ? shade(mix(HUE.gore, HUE.blood, n3(q, 40)), q, 80) : shade(mix(HUE.skinLo, HUE.skin, n3(q, 20)), q, 90), { y0: -.03 }); put(rig.neck, neck, wet);
  const head = new T.Group(); head.position.set(0, .152, .012); head.scale.setScalar(1.3); rig.neck.add(head); const skull = sculptSkull(); skull.traverse(m => { if (m.isMesh) { m.castShadow = true; m.userData.noCut = true; } }); head.add(skull);
  const FP = [[-.116, .02, .046, .03], [-.094, .045, .06, .022], [-.062, .0605, .0705, .011], [-.02, .0735, .0835, 0], [.02, .0775, .0945, -.008], [.052, .067, .087, -.01], [.083, .034, .05, -.01]], fp = y => { let i = 0; while (i < FP.length - 2 && FP[i + 1][0] < y) i++; const k = smooth((y - FP[i][0]) / (FP[i + 1][0] - FP[i][0])); return [1, 2, 3].map(j => lerp(FP[i][j], FP[i + 1][j], k)); }, g2 = (a, b, x, y, w) => Math.exp(-(((a - x) / w) ** 2) - (((b - y) / (w * .055)) ** 2));
  const face = new Sheet(); face.grid(56, 46, (u, v) => { const a = lerp(-.12, Math.PI + .1, u), y = lerp(-.114, .082, v), [x, z, c] = fp(y); let o = .019 * Math.exp(-((a / .15) ** 2)) * smooth(clamp((y + .052) / .018)) * smooth(clamp((.012 - y) / .03)) - .0125 * g2(a, y, .4, -.004, .2) + .005 * g2(a, y, .42, .02, .3) - .007 * g2(a, y, .75, -.055, .3) - .004 * Math.exp(-(((y + .071) / .0035) ** 2)) * smooth((.5 - a) / .15); o += (no(a * 14, y * 160, 4) - .5) * .003; return [-Math.sin(a) * (x + o), y, c + Math.cos(a) * (z + o)]; },
    (u, v, q) => { const k = mix(HUE.skin, HUE.skinLo, smooth(clamp((n3(q, 46) - .4) * 2.4)) * .8); mix(k, HUE.bruise, smooth(clamp((n3(q, 30, 8) - .56) * 3)) * .4, k); mix(k, HUE.gore, smooth(clamp(1 + (q[0] + .004) / .016)), k); if (Math.abs(q[1] + .071) < .003 && q[2] > .05) mix(k, HUE.spot, .8, k); return shade(k, q, 240); }); cut(face, 0, q => q[0] > -.004 + (no(q[1] * 90, q[2] * 40, 7) - .5) * .022); put(head, face, soft);
  const eyeR = new T.Mesh(new T.SphereGeometry(.0115, 14, 10), new T.MeshStandardMaterial({ color: 0xb9b7a4, roughness: .18 })); eyeR.position.set(-.0315, -.0035, .0685); head.add(eyeR);
  const ember = new T.MeshBasicMaterial({ color: 0xffa040, toneMapped: false }), eyes = new T.Mesh(new T.SphereGeometry(.0062, 10, 8), ember); eyes.position.set(.0315, -.0035, .0705); head.add(eyes);
  const hair = new Sheet(), strand = (x, y, z, dx, dz, len, w) => { const k = .28 + rnd(.4), c = C(0x8f8a80).multiplyScalar(k + .3); tube(hair, [[x, y, z], [x + dx * .5, y - len * .4, z + dz * .6], [x + dx * .7, y - len, z + dz * .4]], v => w * (1 - v * .85) + .0004, () => c.clone(), 7, 4); }; for (let i = 0; i < 74; i++) { const a = rnd(.05, 1.1), y = rnd(-.115, -.076); strand(-Math.sin(a) * .05 - .002, y, .02 + Math.cos(a) * .058, -Math.sin(a) * rnd(.012), rnd(.012, .035), rnd(.05, .13), rnd(.0022, .004)); } // beard
  // long hair, thickest on his right and down his back: off the scalp, down past the jaw, out over the fur, then loose. Thin on the skull's side, and none over the bitten ribs
  const lock = (a, len, w) => { const sn = -Math.sin(a), cs = Math.cos(a), y = rnd(-.015, .05), f = cs > 0 ? .8 : 1, k = rnd(.62, 1.12), c = C(0x9a958b).multiplyScalar(k), j = () => rnd(-.012, .012), out = rnd(.15, .185) * f, P = (r, y, z = 1) => [sn * r + j(), y + j(), -.008 + cs * r * z * 1.05 + j()]; tube(hair, [[sn * .077, y, -.008 + cs * .093], P(.093, y - .07, 1.12), P(.1, -.15, 1.05), P(out, -.235), P(out + rnd(-.01, .02), -.235 - len * .5), P(out + rnd(-.03, .025), -.235 - len)], v => w * (.75 + .5 * Math.sin(Math.min(1, v * 1.5) * Math.PI)) * (1 - v * v * .82) + .0004, (q, v) => c.clone().multiplyScalar(.8 + .3 * no(q[0] * 200, v * 5, q[2] * 200)), 14, 4); };
  for (let i = 0; i < 250; i++) lock(rnd(1.0, 3.75), rnd(.16, .4), rnd(.0032, .0062)); for (let i = 0; i < 26; i++) lock(rnd(3.75, 4.5), rnd(.03, .16), rnd(.0022, .004)); for (let i = 0; i < 46; i++) { const a = rnd(1.0, 4.2), len = rnd(.1, .2); strand(-Math.sin(a) * .078, rnd(0, .05), -.008 + Math.cos(a) * .094, -Math.sin(a) * .025, Math.cos(a) * .03, len, rnd(.003, .005)); }
  const hairMat = mk({ roughness: .8 }), drift = { value: new T.Vector3() }; hairMat.onBeforeCompile = s => { s.uniforms.drift = drift; s.vertexShader = 'uniform vec3 drift;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; { float d=clamp((-.12-position.y)/.45,0.,1.); transformed.xz+=drift.xz*d*d*.3+vec2(sin(drift.y*1.7+position.x*22.),cos(drift.y*1.3+position.z*19.))*.012*d; }'); };
  put(head, hair, hairMat);
  const crown = makeCrown(.0755, .1); crown.position.set(-.002, .046, -.012); crown.rotation.set(-.07, -.1, .1, 'ZYX'); head.add(crown);

  // the royal sword: long, broad, gold at the hilt. It carries the warning colour
  const sword = new T.Group(); r.hand.add(sword); const sh = new T.Shape([[-.042, 0], [-.036, 1.02], [-.022, 1.16], [0, 1.24], [.022, 1.16], [.036, 1.02], [.042, 0]].map(([x, y]) => new T.Vector2(x * BROAD, y * LONG))), bg = new T.ExtrudeGeometry(sh, { depth: .007, bevelEnabled: true, bevelSize: .007, bevelThickness: .005, bevelSegments: 1 }); bg.translate(0, 0, -.0035); bg.rotateY(Math.PI / 2);
  const bladeMat = new T.MeshStandardMaterial({ color: 0xc3c6c8, metalness: .88, roughness: .26, emissive: 0xff8420, emissiveIntensity: 0 }), blade = new T.Mesh(bg, bladeMat); blade.position.y = .1; blade.castShadow = true; sword.add(blade);
  const hs = new Sheet(); for (const s of [1, -1]) tube(hs, [[0, .09, 0], [0, .092, s * .13], [0, .118, s * .25]], v => .02 - v * .005 + .008 * Math.exp(-(((v - 1) / .09) ** 2)), q => plateHue(q, 1)); pipe(hs, .44, .0165, .0185, (q, v) => Math.sin(v * 90) > 0 ? HUE.clothLo.clone() : shade(HUE.goldLo.clone(), q), { y0: -.35, n: 10 }); ball(hs, [0, -.38, 0], [.038, .04, .038], q => plateHue(q, 1)); ball(hs, [0, .1, 0], [.028, .034, .034], q => plateHue(q, 1)); put(sword, hs, metal);
  const ruby = new T.Mesh(new T.OctahedronGeometry(.02), new T.MeshStandardMaterial({ color: 0x7a0610, roughness: .12, emissive: 0x500208 })); ruby.position.set(.022, .1, 0); sword.add(ruby, ruby.clone().translateX(-.044)); const glow = new T.MeshBasicMaterial({ color: 0xff8420, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), halo = new T.Mesh(bg, glow); halo.position.y = .085; halo.scale.set(3.2, 1.03, 2.1); sword.add(halo);
  const tip = new T.Object3D(), hilt = new T.Object3D(); tip.position.y = .1 + 1.24 * LONG; hilt.position.y = .16; sword.add(tip, hilt); sword.traverse(m => { m.userData.noWear = true; });
  const cape = makeCape(scene, rig, new T.MeshStandardMaterial({ color: 0x6a1622, roughness: .95 }), SIZE, { cols: 11, rows: 13, across: .66, spread: 2.5, long: 1.55, thick: .017, calm: .45 });
  return { rig, drift, sword, tip, hilt, bladeMat, glow, ember, cape, head, skull: head, mouth: head, eyes, skins: [], stains: new Stains([rig.root], cape.mesh), palm: rig.side.map(f => f.hand), caps: [[rig.hips, V(0, -.12, 0), rig.chest, V(0, .33, 0), .19], [rig.neck, V(0, .05, 0), rig.neck, V(0, .3, 0), .12], ...rig.side.flatMap(f => [[f.th, V(), f.sh, V(), .1], [f.sh, V(), f.ft, V(), .075]])] };
}

// ---------- the fight ----------
const a = V(), b = V(), c3 = V(), pa = V(), pb = V(), pt = V(), AMBER = C(0xff8420), RED = C(0xff1208);
const COL = { amber: AMBER, red: RED, blue: C(0x2f86ff) };
export class Orrun extends Boss {
  constructor(g, hall) { super(g, makeOrrun, 'Orrun, The King He Gnawed'); this.hall = hall; this.marks = new Circles(g.scene, 1, .03); this.wind = new Whirl(g, { wide: 1.27, tall: 1.12, floor: this.reach + .1, faint: .55 }); /* the knight's cyclone, cut to his sword; its dust stays inside the red circle */ this.rig.onStep = sp => sfx.plate(clamp(.3 + sp / 7)); }
  get short() { return 'Orrun'; } get clips() { return OC; } get moves() { return MOVES; } get crits() { return false; } get tall() { return -.08; } get aside() { return 2.1; } /* little bigger than the knight: the camera stands further to the side so he is not hidden */ get epitaph() { return 'The king is dead'; }
  greet() { sfx.king(.8); } cry() { sfx.king(.45); } makeWounds() { return { cut() { }, reset() { }, update() { } }; } // lasting wounds come with the finish
  show(on) { this.wind.still(); this.marks.on = on; this.marks.mesh.visible = false; for (const o of [this.rig.root, this.cape.mesh]) o.visible = on; if (!on) { this.ablaze.fire.visible = false; for (const t of this.trails) t.a = []; } }
  leave() { this.reset(); }
  reset() {
    this.hp = this.hpMax = 1150; Object.assign(this, { posture: 0, postT: 0, phase: 1, state: 'stalk', clip: null, t: 0, wait: 1.8, last: '', queue: [], air: null, riposted: false, shock: 0, arcT: 0, bleed: 0, burn: 0, burnT: 0, bleedT: 0, guard: 0, due: false, feed: 0, surge: 0, eyeFlash: 0, eyeRed: 0, rate: 1, heat: 0, hot: 'amber', crowed: false, crowT: 0, dec: null, strafe: 1, strafeT: 2, fallT: 0, pace: 0, doll: null, whirlT: 9, omega: 0, cutT: 0, chase: false, farT: 0, lungeT: 0 });
    this.pos.set(0, 0, 5.5); this.vel.set(0, 0, 0); this.push = V(); this.rig.yaw = Math.PI; this.rig.S = SIZE; this.rig.blend = 1; this.rig.resetFeet(); this.stains.clear(); this.target.set(REST); this.rig.apply(this.target, .001); this.cape.reset(); for (const t of this.trails) t.a = [];
  }
  act(n, fade = .14) { if (!OC[n]) return; this.chase = false; this.farT = this.lead = 0; this.rig.fade(fade); this.state = n; this.clip = OC[n]; this.t = 0; this.hit = new Set(); if (MOVES.includes(n)) this.last = n; }
  stop(wait) { if (this.state === 'stagger') this.posture = this.postT = 0; /* he gets up with an empty bar, or the next blow would put him straight back down */ this.rig.fade(.25); this.state = 'stalk'; this.clip = null; this.wait = wait ?? rnd(.55, 1.4); this.strafe = Math.random() < .5 ? 1 : -1; this.strafeT = rnd(1.2, 2.8); }
  lose(d) { this.hp -= d; return false; } // his second stage comes later
  kill() {
    const g = this.g, y = this.rig.yaw, won = g.mode === 'play'; this.hp = 0; g.fx.clear(); this.state = 'die'; this.clip = null; this.t = 0; const blow = this.blow || V(-Math.sin(y), 0, -Math.cos(y)).multiplyScalar(2);
    this.doll = new Ragdoll(this.rig, { vel: V(this.vel.x + this.push.x, 0, this.vel.z + this.push.z).clampLength(0, 4), blow, scene: g.scene, props: [], R: { belly: .15, neck: .1, head: .11, headY: .2, face: [.09, .12, .08], shoulder: .12, elbow: .06, wrist: .055, hip: .12, knee: .075, ankle: .055, toe: .04 }, onThud: p => { sfx.thud(.9); sfx.plate(1); g.shake(.6); g.fx.dust(p.x, p.z, 22, 3, .7, .4); } });
    sfx.king(1); g.slow(.3, 1); if (won) { g.onWin(); this.fallT = 4.6; }
  }

  update(h) {
    const g = this.g, R = this.rig, P = g.player; this.shock -= h; this.guard -= h; if (g.mode === 'play' && g.active && !g.hold && !this.tame && this.state !== 'whirl') { this.whirlT -= h; this.lungeT -= h; } /* by the clock, whatever else he is doing */ this.eyeFlash = Math.max(0, this.eyeFlash - h * 1.5);
    if (this.doll) { this.t += h; this.doll.update(h); this.cape.update(h); this.heat = damp(this.heat, 0, 5, h); if (this.fallT > 0 && (this.fallT -= h) <= 0) g.onFallen(); return; }
    if (this.bleed > 0) { this.bleed -= h; if (g.mode === 'play') { this.bleedT -= h; if (this.bleedT < 0) { this.bleedT = .06; R.hips.getWorldPosition(a); g.fx.drip(a.x + rnd(-.2, .2), a.y + rnd(0, .5), a.z + rnd(-.2, .2)); } this.sear(9 * h); if (this.doll) return; } }
    if (this.postT > 0) this.postT -= h; else if (this.state !== 'stagger') this.posture = Math.max(0, this.posture - 5 * h);
    if (this.state === 'stalk') this.stalk(h); else this.play(h);
    this.push.multiplyScalar(Math.exp(-7 * h)); this.pos.addScaledVector(this.vel, h).addScaledVector(this.push, h * .7); const sp = this.vel.length(); R.feet(h, this.state === 'stalk' && sp > .2, this.vel);
    if (this.clip) sample(this.clip, this.t, this.target); else this.glide(h); this.clearFloor(); if (!this.clip?.loose) this.grip(); R.apply(this.target, h); this.strike(); this.cape.update(h);
    const c = this.clip, on = c?.col && this.t > .08 && this.t < (c.spin ? c.spin.t1 : c.hits.at(-1).t1); if (on) this.hot = c.col; const near = on && c.hits ? c.hits.find(q => this.t < q.t1) : null; this.heat = damp(this.heat, on ? (c.col === 'red' ? .45 + .75 * smooth(this.t / 1.2) : this.t > near.t0 - .3 ? 1 : .62) : 0, on ? 9 : 6, h);
  }
  // the blade is longer than his hand is high: when it swings low the point rides along the floor instead of going through it
  clearFloor() { const p = this.target, len = .1 + 1.24 * LONG, flat = Math.hypot(p[I.bx], p[I.bz]), min = clamp((.06 / SIZE - p[I.ry]) / len, -.98, .9), l = Math.hypot(flat, p[I.by]) || 1; if (p[I.by] / l < min) { if (flat < .02) p[I.bz] += .02; p[I.by] = min * Math.hypot(p[I.bx], p[I.bz]) / Math.sqrt(1 - min * min); } }
  // his left hand stays on the hilt, below the right
  grip() { const p = this.target, l = Math.hypot(p[I.bx], p[I.by], p[I.bz]) || 1, k = -.2 / l; p[I.lx] = p[I.rx] + p[I.bx] * k; p[I.ly] = p[I.ry] + p[I.by] * k; p[I.lz] = p[I.rz] + p[I.bz] * k; const dz = p[I.bz] / l; p[I.sx] = -p[I.bx] / l * dz; p[I.sy] = -p[I.by] / l * dz; p[I.sz] = 1.001 - dz * dz; }
  // a duellist's circle: never hurried, always facing you, just outside your reach
  stalk(h) {
    const g = this.g, P = g.player, R = this.rig, d = this.dist(), to = this.toP(), diff = Math.abs(wrap(to - R.yaw)), on = g.mode === 'play' && P.hp > 0; if (P.hp <= 0 && g.mode === 'dead' && !this.crowed) { this.crowT += h; if (this.crowT > 1) { this.crowed = true; this.act('triumph', .5); return; } }
    R.yaw = turn(R.yaw, to, (on ? 3.4 : .6) * h); let f = 0, s = 0;
    if (on && g.active) { if (this.tame) this.wait = Math.max(this.wait, .8); this.wait -= h * (d > 6 ? 1.5 : 1); if ((this.strafeT -= h) < 0) { this.strafeT = rnd(1.4, 3.2); this.strafe *= -1; } if (!this.chase && d > FAR && (this.farT += h) > .35) { this.chase = true; sfx.king(.7); } if (d < FAR) this.farT = 0; if (this.chase && d < 6.8 && this.lungeT <= 0 && !this.tame && !g.hold && diff < .3) { this.lungeT = rnd(3.5, 6); this.act('lunge', .1); this.lead = .42; return; } if (this.chase && d < 4.6) { this.chase = false; if (!this.tame) this.wait = Math.min(this.wait, .02); } /* no resting out of his reach: he runs you down and strikes as he arrives */ f = this.chase ? SPRINT : d > 4.7 ? 2.2 : d < 2.9 ? -1.3 : 0; s = !this.chase && d < 7 ? this.strafe * 1.35 : 0;
      if (g.force) { const m = g.force; g.force = null; this.act(m); return; } if (this.wait <= 0 && !g.hold && !this.tame && diff < .45 && d < 5.3) { this.act(this.choose(d)); return; } }
    const k = 1 - Math.exp(-6 * h), sn = Math.sin(R.yaw), cs = Math.cos(R.yaw); this.vel.x += (sn * f + cs * s - this.vel.x) * k; this.vel.z += (cs * f - sn * s - this.vel.z) * k;
  }
  choose(d) { const P = this.g.player; if (d > 4.3 && this.lungeT <= 0 && Math.random() < .55) { this.lungeT = rnd(6, 10); return 'lunge'; } if (this.whirlT <= 0 && d < 5) { this.whirlT = rnd(11, 17); return 'whirl'; } const w = { combo2: 3, combo3: 3, combo4: this.hp < this.hpMax * .7 ? 2.2 : 1, heavy: P.state === 'drink' ? 9 : P.blocking ? 4.5 : 2 }; if (w[this.last]) w[this.last] *= .35; let r = Math.random() * Object.values(w).reduce((x, y) => x + y); for (const k in w) if ((r -= w[k]) < 0) return k; return 'combo2'; }
  glide(h) { const p = this.target, R = this.rig, tm = this.g.time, sp = this.vel.length(), m = R.gaiting ? clamp(sp / 2.2, 0, 1.2) : 0, ph = R.phase * TAU, run = smooth(clamp((sp - 3) / 2.6)), br = Math.sin(tm * 1.7); for (let i = 0; i < NC; i++) p[i] = lerp(REST[i], RUN[i], run); p[I.hy] += Math.cos(ph * 2) * .018 * m ; p[I.hr] += Math.sin(ph) * .035 * m; p[I.cw] -= Math.sin(ph) * .06 * m; p[I.cp] += br * .018; p[I.ry] += br * .012; p[I.by] += br * .02; p[I.nw] = clamp(wrap(this.toP() - R.yaw), -.6, .6); p[I.nr] += .07 * Math.sin(tm * .6); p[I.np] += .03 * Math.sin(tm * .9); }
  play(h) {
    const c = this.clip, g = this.g, o = this.t, t = this.t += h, at = x => o < x && t >= x, d = this.dist(); if (c.track?.some(([x, y]) => t >= x && t < y)) { const P = g.player, L = this.lead || 0; this.rig.yaw = turn(this.rig.yaw, Math.atan2(P.pos.x + P.vel.x * L - this.pos.x, P.pos.z + P.vel.z * L - this.pos.z), 3.6 * h); } // lead: only when he has had to run you down does he aim ahead of you
    if (c.slide) this.sliding(h, t, at, d); else if (!c.spin) { const v = rootSpeed(c.move, t, m => Math.min(m[2], Math.max(.15, d - 2.15))) , k = 1 - Math.exp(-34 * h); this.vel.x += (Math.sin(this.rig.yaw) * v - this.vel.x) * k; this.vel.z += (Math.cos(this.rig.yaw) * v - this.vel.z) * k; }
    c.tells?.forEach((x, i) => { if (at(x)) { this.flash(c.col); if (c.col === 'red' && !i) sfx.king(.6); } }); c.hits?.forEach((q, i) => { if (at(q.t0 - .05)) { this.trails[0].a = []; this.trails[0].color(c.col === 'red' ? 0xff3018 : c.col === 'blue' ? 0x4a9cff : 0xffa04a); q.big ? sfx.heavySwing() : sfx.swing(rnd(.72, .82)); } });
    if (this.state === 'heavy' && at(1.46)) { this.tip.getWorldPosition(a); a.y = .05; sfx.thud(1); sfx.clink(); g.shake(.6); g.fx.sparks(a, 40, [1, .7, .35], 8); g.fx.dust(a.x, a.z, 18, 3.2, .6, .4); }
    if (this.state === 'whirl') this.whirling(h, t, at); else this.omega = 0;
    if (t >= c.dur) this.stop();
  }
  // the blade itself is the danger, from hilt to point
  strike() {
    const c = this.clip, P = this.g.player; if (!c?.hits) return; c.hits.forEach((q, i) => { if (this.t < q.t0 - .04 || this.t > q.t1) return; this.hilt.getWorldPosition(a); this.tip.getWorldPosition(b); this.trails[0].push(a, b); if (this.t < q.t0 || this.hit.has(i)) return; const low = P.state === 'roll' ? .5 : 1.25; pa.set(P.pos.x, P.pos.y + .3, P.pos.z); pb.set(P.pos.x, P.pos.y + low, P.pos.z); if (segDist(a, b, pa, pb, pt) > .4) return;
      const r = P.take({ x: this.pos.x, z: this.pos.z, dmg: q.dmg, kind: q.big ? 'heavy' : 'light', un: !!c.un }); if (r === 'miss') return; this.hit.add(i); if (r === 'parry') { this.rig.flinch(-4, 2, 0); this.addPosture(q.post || 20); } });
  }
  // gathers on the run, then goes in a straight line; pulls up just short of whoever he meant to hit
  sliding(h, t, at, d) {
    const S = this.clip.slide, sn = Math.sin(this.rig.yaw), cs = Math.cos(this.rig.yaw), go = t >= S.t0 && t < S.t1; if (at(.05)) sfx.gather(); if (at(S.t0)) { sfx.lunge(); this.g.shake(.35); this.g.fx.dust(this.pos.x, this.pos.z, 16, 3.4, .5, .35); } if (go && Math.random() < h * 40) this.g.fx.sparks(a.set(this.pos.x + rnd(-.2, .2), .06, this.pos.z + rnd(-.2, .2)), 2, [.5, .75, 1], 3);
    if (t < S.t0) for (let n = h * 170 * smooth(t / S.t0); n > Math.random(); n--) { this.hilt.getWorldPosition(a); this.tip.getWorldPosition(b); a.lerp(b, Math.random()); this.g.fx.p(a.x, a.y, a.z, rnd(-.6, .6), rnd(-.2, .9), rnd(-.6, .6), { l: rnd(.2, .5), s: rnd(.02, .05), s1: .005, c: [.35, .65, 1], a: .95, d: 1.5 }); }
    const P = this.g.player, u = (t - S.t0) / (S.t1 - S.t0), ahead = ((P.pos.x - this.pos.x) * sn + (P.pos.z - this.pos.z) * cs) > d * .8; let v = t < S.t0 ? 2.6 * clamp((d - 3) / 2) : go ? S.v * (1 - u * u) : 0; if (go && ahead) v = Math.min(v, Math.max(0, d - 1.5) * 13); const k = 1 - Math.exp(-(go ? 30 : 8) * h); this.vel.x += (sn * v - this.vel.x) * k; this.vel.z += (cs * v - this.vel.z) * k;
  }
  get reach() { return (.5 + .1 + 1.24 * LONG) * SIZE; } // from the middle of him to the point, blade held straight out
  whirling(h, t, at) {
    const S = this.clip.spin, g = this.g, P = g.player; if (at(.05)) sfx.king(.75); if (at(S.t0)) { sfx.gale(); sfx.heavySwing(); g.shake(.4); this.trails[0].a = []; this.trails[0].color(0xff3018); } this.omega = damp(this.omega, t > S.t0 && t < S.t1 ? S.turns : 0, t < S.t1 ? 9 : 7, h); if (t < S.t0) { this.vel.multiplyScalar(Math.exp(-8 * h)); return; }
    const was = this.rig.yaw, step = this.omega * h; this.rig.yaw += step; if (Math.floor(was / Math.PI) !== Math.floor(this.rig.yaw / Math.PI) && this.omega > 6) (this.beat = !this.beat) ? sfx.axe() : sfx.swing(.62);
    const on = t < S.t1, to = this.toP(), d = this.dist(), v = on ? S.run * smooth((t - S.t0) / .5) * clamp((d - 1.2) / .8) : 0, k = 1 - Math.exp(-5 * h); this.vel.x += (Math.sin(to) * v - this.vel.x) * k; this.vel.z += (Math.cos(to) * v - this.vel.z) * k; if (!on) return;
    this.hilt.getWorldPosition(a); this.tip.getWorldPosition(b); this.trails[0].push(a, b); if (Math.random() < h * 30) g.fx.dust(b.x, b.z, 2, 2.4, .4, .25); this.cutT -= h; const gap = wrap(to - this.rig.yaw); // judged by the angle the blade swept this step, so a fast turn never skips over anyone
    if (this.cutT <= 0 && this.omega > 5 && d < this.reach + .12 && P.pos.y < 1.25 && gap < .05 && gap > -step - .14) { const r = P.take({ x: this.pos.x, z: this.pos.z, dmg: this.clip.dmg, kind: 'heavy', un: true, bleed: this.clip.bleed }); if (r !== 'miss') this.cutT = .7; }
  }
  // steel on his right, meat and bone where Skarn has been. Listen for the difference: at: where the blow landed, part: what it landed on
  struck(big, at, part) {
    const R = this.rig, q = a.copy(at), left = R.chest.worldToLocal(q).x > .02, trunk = part === R.chest || part === R.hips, meat = part === R.neck ? .65 : left ? (trunk ? .9 : part === R.side[0].th ? .7 : .2) : trunk ? .28 : .1; this.lastMeat = meat;
    sfx.armour(!!big, meat); if (part === R.neck) sfx.clack(); if (meat < .6) this.g.fx.sparks(at, big ? 26 : 12, [1, .78, .42], big ? 7.5 : 5.5);
  }
  addPosture(n) { super.addPosture(n); if (this.state === 'stagger') this.vel.set(0, 0, 0); }
  draw(dt) {
    this.wind.update(dt, this.state === 'whirl' && this.t > this.clip.spin.t0 && this.t < this.clip.spin.t1, this.pos);
    { const c = this.state === 'whirl' && this.clip.spin, t = this.t; this.marks.set(c && t > .08 && t < c.t1 + .25 ? [{ x: this.pos.x, z: this.pos.z, r: this.reach + .12, k: clamp(t / c.t0), a: Math.min(1, (t - .08) * 6, (c.t1 + .25 - t) * 5) }] : []); }
    this.cape.draw(); { const y = this.rig.yaw, v = this.vel, f = v.x * Math.sin(y) + v.z * Math.cos(y), r = v.x * Math.cos(y) - v.z * Math.sin(y), D = this.drift.value; D.y = this.g.time; D.z = damp(D.z, clamp(-f * .16, -.5, .3), 6, dt); D.x = damp(D.x, clamp(-r * .16 - this.rig.cur[I.cw] * .12, -.4, .4), 6, dt); } const k = this.heat, col = COL[this.hot], fl = 1 + .1 * Math.sin(this.g.real * 43); this.bladeMat.emissive.copy(col); this.bladeMat.emissiveIntensity = k * 1.7 * fl; this.glow.color.copy(col); this.glow.opacity = k * .3 * fl; const live = this.alive ? 1 : 0; this.ember.color.setRGB((.9 + k) * live, (this.hot === 'red' && k > .1 ? .12 : .5) * live, .12 * live);
    if (this.shock > 0 && this.alive && dt > 0) { this.arcT -= dt; if (this.arcT < 0) { this.arcT = .06; const on = () => { const f = [this.rig.hips, this.rig.chest, this.rig.neck, this.rig.side[0].fa, this.rig.side[1].fa][Math.random() * 5 | 0], q = V(rnd(-.25, .25), rnd(-.25, .3), rnd(-.25, .25)); return () => f.getWorldPosition(V()).add(q); }; this.g.fx.bolt(on(), on(), { n: 8, t: .12, w: .07, amp: .16 }); } }
  }
}
