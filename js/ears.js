// Skarn's ears. EARS picks the look: 'new' (cupped, pointed, ragged ears that move) or 'old' (the first ones, plain cones, still in models.js).
import * as T from 'three';
import { clamp, smooth, lerp } from './rig.js';

export const EARS = 'new';
const h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }, wob = (x, k) => { const i = Math.floor(x), f = smooth(x - i); return lerp(h1(i + k), h1(i + 1 + k), f); };
const HI = .39, WIDE = .112;
// notches: [height 0-1, side -1/1, how deep, how tall]. cut: height at which the ear has been torn away (1 = whole)
function pinna(s, notches, cut = 1) {
  const U = 22, W = 26, pos = [], col = [], ix = [], C = new T.Color(), hide = new T.Color(0x5a3a22), dark = new T.Color(0x20130c), skin = new T.Color(0x7a4c3a), deep = new T.Color(0x24130d), vein = new T.Color(0x4c241c), raw = new T.Color(0x7a0c0a), pale = new T.Color(0xa57a58);
  const width = v => WIDE * (v < .3 ? lerp(.72, 1, smooth(v / .3)) : Math.max(0, 1 - ((v - .3) / .7) ** 1.45)) /* full at the base, then drawn up to a point */;
  const point = (a, v, back) => { // a: -1..1 across
    const top = cut < 1 ? cut + (wob(a * 5 + 9, 3) - .5) * .16 : 1, V = v * top; let w = Math.max(width(V), .004); for (const [nv, side, d, t] of notches) if (Math.sign(a) === side) w *= 1 - d * clamp(1 - Math.abs(V - nv) / t) * smooth(Math.abs(a)); w *= 1 + (wob(V * 17, a > 0 ? 5 : 8) - .5) * .07 * Math.abs(a);
    const r = Math.abs(a), cup = .062 * (1 - r * r) * (.45 + .55 * Math.sin(Math.min(1, V * 1.15) * Math.PI)), curl = smooth(clamp((r - .72) / .28)); let z = -cup + curl * .016 - V * V * .05, x = a * w * (1 - curl * .07);
    if (!back) { z += .011 * (1 - smooth(clamp((r - .84) / .16))) + .009 * Math.max(0, Math.sin((a * .9 + .35) * 7)) * (1 - V) * (1 - r) + .006 * Math.sin(a * 5 + V * 3) * (1 - r); } // folds in the bowl
    else z -= .006 * (1 - r) ; return [x, V * HI, z, V, r, w];
  };
  for (const back of [0, 1]) for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) {
    const a = i / U * 2 - 1, v = j / W, [x, y, z, V, r] = point(a, v, back); pos.push(x, y, z); const grain = .82 + .36 * h1(i * 7.3 + j * 31.1 + back * 91), torn = cut < 1 ? smooth(clamp((v - .84) / .16)) : 0;
    if (back) { C.copy(hide).lerp(dark, smooth(clamp((V - .55) / .45)) * .85); if (Math.sin(a * 6 + s) * Math.sin(V * 11 + 1) > .45) C.lerp(dark, .6); }
    else { C.copy(skin).lerp(deep, (1 - r) * smooth(clamp(1.1 - V)) * .95); const b = Math.abs(((a * 4.2 + Math.sin(V * 7) * .35) % 1 + 1) % 1 - .5); if (b < .07 && V > .15 && V < .85) C.lerp(vein, .5); C.lerp(pale, smooth(clamp((r - .5) / .4)) * .25); C.lerp(dark, smooth(clamp((r - .82) / .18)) * .85); }
    C.lerp(raw, torn).multiplyScalar(grain); col.push(C.r, C.g, C.b);
  }
  const n = (U + 1) * (W + 1), at = (b, i, j) => b * n + j * (U + 1) + i;
  for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { ix.push(at(0, i, j), at(0, i + 1, j), at(0, i + 1, j + 1), at(0, i, j), at(0, i + 1, j + 1), at(0, i, j + 1)); ix.push(at(1, i, j), at(1, i + 1, j + 1), at(1, i + 1, j), at(1, i, j), at(1, i, j + 1), at(1, i + 1, j + 1)); }
  for (let j = 0; j < W; j++) for (const i of [0, U]) { const q = [at(0, i, j), at(0, i, j + 1), at(1, i, j + 1), at(0, i, j), at(1, i, j + 1), at(1, i, j)]; ix.push(...(i ? q.reverse() : q)); } for (let i = 0; i < U; i++) ix.push(at(0, i, W), at(0, i + 1, W), at(1, i + 1, W), at(0, i, W), at(1, i + 1, W), at(1, i, W));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return { g, point };
}
// head: the neck group. fur: the shared fur maker. Returns what wounds.js and boss.js need.
export function makeEars(head, fur, { hide, gold }) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: T.DoubleSide }), mats = [], ears = [];
  for (const s of [1, -1]) {
    const e = new T.Group(); e.position.set(s * .15, .235, -.035); e.rotation.order = 'YXZ'; head.add(e);
    const mesh = (g, p) => { const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.noCut = true; p.add(m); return m; };
    const whole = new T.Group(), { g, point } = pinna(s, s > 0 ? [[.62, 1, .3, .07], [.36, 1, .16, .05]] : [[.7, -1, .42, .08], [.5, -1, .22, .05], [.8, 1, .25, .06]]); mesh(g, whole); e.add(whole);
    const root = new T.Mesh(new T.SphereGeometry(.085, 12, 8), hide); root.scale.set(1, .62, .8); root.position.set(0, .004, -.035); root.castShadow = true; e.add(root); // heavy base, set into the skull
    // tufts growing out of the bowl, and a dark brush up the back
    mats.push(fur(whole, { n: 46, e: [.062, .085, .012], at: [0, .1, -.03], len: .095, w: .011, color: 0xb9976c, dark: 0x6b4a30, comb: [0, .75, .55], lift: .3, keep: n => n.z > .1, k: 90 }), fur(whole, { n: 90, e: [.092, .15, .02], at: [0, .17, -.07], len: .07, w: .02, color: 0x4a2f1c, dark: 0x1a100a, comb: [0, .9, -.5], lift: .5, keep: n => n.z < -.15, k: 90 }));
    if (s > 0) for (const [v, r, t] of [[.3, .03, .0055], [.45, .024, .005]]) { const [x, y, z] = point(.93, v, 0), q = new T.Mesh(new T.TorusGeometry(r, t, 6, 16), gold); q.position.set(x + r * .2, y, z); q.rotation.set(.15, .5, 0); q.castShadow = true; whole.add(q); } // rings through the good ear
    let torn = null; if (s < 0) { torn = new T.Group(); mesh(pinna(s, [[.3, -1, .3, .06]], .56).g, torn); torn.visible = false; e.add(torn); }
    ears.push({ e, s, whole, torn, flick: 0, v: 0, next: 1 + h1(s + 4) * 3, back: 0 });
  }
  return { ears, mats };
}
// pricked forward while he watches, flat back when he attacks or howls, with a flick now and then
export function moveEars(ears, dt, back, time) {
  for (const q of ears) { q.back += (back - q.back) * (1 - Math.exp(-9 * dt)); q.next -= dt; if (q.next < 0) { q.next = 1.2 + Math.random() * 4.5; q.v += (Math.random() < .5 ? 1 : -1) * (7 + Math.random() * 7); } q.v += (-260 * q.flick - 13 * q.v) * dt; q.flick = clamp(q.flick + q.v * dt, -.5, .5); const b = q.back;
    q.e.rotation.set(-.12 - b * .42 + Math.sin(time * 1.3 + q.s) * .025, q.s * (.42 + b * .35 + q.flick), -q.s * (.42 + b * .28 + q.flick * .25)); }
}
