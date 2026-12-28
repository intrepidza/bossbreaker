// The knight's shoulders, made like the plates at his hips (hips.js): a small round cap and four plates below it, each lapping over the next, the last ending in a round tongue on the outside of the arm.
import * as T from 'three';
import { lerp } from './rig.js';
import { Geo } from './hips.js';

const V3 = T.Vector3, HALF = Math.PI / 2, TAU = Math.PI * 2, STEEL = new T.Color(0x9aa0a3), GOLD = new T.Color(0xa8843c); // as in makeKnight() and detailKnight()
// Y runs down the upper arm from the joint, +X is outwards. q: how far down the armour, 0 at the very top, HALF at the widest, then on down the arm. cap: where its edge is, outside and in the armpit. lames: from, to, half its width round the arm
export const PAD = { rad: .114, high: .094, cap: [.86, .74], lames: [[.7, 1.3, 2.5], [1.1, 1.72, 2.25], [1.5, 2.1, 1.95], [1.9, 2.3, 1.6]], tongue: .56, down: [[0, 1], [.05, .92], [.11, .79], [.18, .7]] };
const wide = d => { const D = PAD.down; let i = 0; while (i < D.length - 2 && d > D[i + 1][0]) i++; const [a, p] = D[i], [b, r] = D[i + 1]; return lerp(p, r, Math.max(-.2, (d - a) / (b - a))); };
const on = (a, q, o) => { const c = Math.cos(a), s = Math.sin(a); if (q <= HALF) { const r = (PAD.rad + o) * Math.sin(q); return new V3(c * r, .02 - (PAD.high + o) * Math.cos(q), s * r); } const d = (q - HALF) * .115, r = PAD.rad * wide(d) + o; return new V3(c * r, .02 + d, s * r); };
const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
// the cap goes all the way round: where its two ends meet, and at the very top, the steel shades as one piece
const weld = g => { const by = new Map(), a = new V3(), b = new V3(); for (let i = 0; i < g.p.length; i += 3) { const k = g.p.slice(i, i + 3).map(v => Math.round(v * 2e4)).join(); if (!by.has(k)) by.set(k, []); by.get(k).push(i); } const n = g.n.slice(); for (const l of by.values()) for (const i of l) { a.fromArray(n, i); const s = new V3(); for (const j of l) { b.fromArray(n, j); if (b.dot(a) > .7) s.add(b); } s.normalize().toArray(g.n, i); } return g; };
// kept light: every hard blow goes over each point of his armour (blood.js, batter)
const stud = (g, p) => g.add(new T.SphereGeometry(.0062, 6, 4).translate(p.x, p.y, p.z), GOLD);
const cap = () => { const n = PAD.lames.length, f = (u, v, o) => { const a = u * TAU + Math.PI; return on(a, Math.max(.001, lerp(PAD.cap[1], PAD.cap[0], (1 + Math.cos(a)) / 2) * v), o + (n + 1) * .0022 + .006 * v ** 6); }, g = weld(new Geo().slab(f, 28, 6, .007, STEEL)); g.cord(line(16, u => f(u, 1, .0065)), .0042, GOLD, 5); for (let i = -2; i < 3; i++) stud(g, f(.5 + i * .115, .87, .0078)); return g.done(); };
const lame = k => { const [q0, q1, w] = PAD.lames[k], n = PAD.lames.length, last = k === n - 1, low = t => last ? q1 + PAD.tongue * (1 - Math.abs(t) ** 2.4) ** (1 / 1.9) : q1 + .15 * (1 - t * t), f = (u, v, o) => { const t = u * 2 - 1; return on(t * w * (last ? 1 - .1 * v : 1), lerp(q0, low(t), v), o + (n - k) * .0022 + (last ? .003 * Math.sin(v * Math.PI) + .004 * v * v : .007 * v ** 1.8)); };
  const g = new Geo().slab(f, 20, last ? 7 : 3, .007, STEEL), side = u => line(2, i => f(u, .42 + i * .44, .0068)); const low1 = line(last ? 14 : 10, i => f(last ? (1 - Math.cos(i * Math.PI)) / 2 : i, 1, .0068)); g.cord(last ? [...side(0), ...low1, ...side(1).reverse()] : low1, last ? .0046 : .0036, GOLD, 5);
  for (const u of last ? [.1, .9] : [.08, .5, .92]) stud(g, f(u, last ? .42 : .62, .0078)); return g.done(); };
// f: his side from the rig. Five pieces a shoulder, as many as ever and in the same place: a saved replay counts them (tape.js, kind)
export const spaulder = (f, steel) => { const mat = steel.clone(); mat.vertexColors = true; mat.color.set(0xffffff); return [cap(), ...PAD.lames.map((_, k) => lame(k))].map(e => { const m = new T.Mesh(e, mat); m.castShadow = m.receiveShadow = true; f.ua.add(m); return m; }); };

// The upper arm rolls right over in some moves. The tongue stays on the outside all the same: carried from where it lies with the arm hanging, by the shortest way, to where the arm is now. Called once a frame, in play and in replays
const REST = new V3(.3, -1, .4).normalize(), OUT = new V3(1, 0, .15), qa = new T.Quaternion(), qc = new T.Quaternion(), q = new T.Quaternion(), M = new T.Matrix4(), x = new V3(), y = new V3(), z = new V3(), r = new V3();
export const settle = rig => { rig.chest.getWorldQuaternion(qc).invert(); for (const f of rig.side) { if (!f.pauldron[0].visible) continue; f.ua.getWorldQuaternion(qa).premultiply(qc); /* the arm as his chest sees it */ y.set(0, 1, 0).applyQuaternion(qa); r.copy(REST); x.copy(OUT); r.x *= f.s; x.x *= f.s; x.addScaledVector(r, -x.dot(r)).normalize().applyQuaternion(q.setFromUnitVectors(r, y)); z.crossVectors(x, y); q.setFromRotationMatrix(M.makeBasis(x, y, z)).premultiply(qa.invert()); for (const m of f.pauldron) m.quaternion.copy(q); } };
// where the cape has to stay behind them: round shapes down the arm, [how far down, how big]
export const BEHIND = [[0, .145], [.06, .15], [.12, .14], [.17, .115]];
