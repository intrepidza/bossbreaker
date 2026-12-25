// Skarn's hands. HANDS picks the look: 'new' (this file: rounded palm, tendons, pads, jointed fingers, hooked claws) or 'old' (the first ones, still in models.js).
// Hand space: fingers run along +Y, the palm faces +Z.
import * as T from 'three';
import { clamp, smooth, lerp } from './rig.js';
import { Sheet, no, mix } from './mouth.js';

export const HANDS = 'new';
const C = h => new T.Color(h), HUE = { skin: C(0x543823), pale: C(0x7a5638), dark: C(0x26180f), pad: C(0x1c1310), padHi: C(0x3b2a22), horn: C(0x14100e), hornLo: C(0x4a3a2b), hornTip: C(0x6e5c48), quick: C(0x3a1512) };
const G = (d, w) => Math.exp(-((d / w) ** 2)), mott = q => no(q[0] * 34 + 9, q[1] * 34, q[2] * 34);
const hue = (q, pad, crease) => { const k = mix(HUE.skin, HUE.pale, smooth(clamp((mott(q) - .5) * 3)) * .4); mix(k, HUE.dark, smooth(clamp((no(q[0] * 15, q[1] * 15 + 4, q[2] * 15) - .55) * 5)) * .5, k); mix(k, mix(HUE.pad, HUE.padHi, no(q[0] * 90, q[1] * 90, q[2] * 90)), pad, k); return mix(k, HUE.dark, crease * .8, k).multiplyScalar(.84 + .32 * no(q[0] * 130, q[1] * 130, q[2] * 130)); };
const KX = k => (k - 1.5) * .068, KY = k => .172 + (k === 1 || k === 2 ? .012 : -.004); // knuckles

function palm(S, s) {
  S.grid(30, 24, (u, v) => {
    const a = u * Math.PI * 2, y = lerp(-.085, .205, v), w = lerp(.074, .134, smooth(clamp((y + .06) / .2))), d = lerp(.062, .047, smooth(clamp((y + .05) / .2))), end = v > .86 ? Math.sqrt(Math.max(.03, 1 - ((v - .86) / .14) ** 2)) : 1, c = Math.cos(a), n = Math.sin(a), sq = .78; // squarish oval
    let x = Math.sign(c) * Math.abs(c) ** sq * w * (.75 + .25 * end), z = Math.sign(n) * Math.abs(n) ** sq * d * end;
    if (z < 0) { let up = 0; for (let k = 0; k < 4; k++) { const line = KX(k) * lerp(.45, 1, clamp((y + .06) / .22)); up += G(x - line, .0125) * .0115 * smooth(clamp((y + .05) / .06)) + G(x - KX(k), .024) * G(y - KY(k), .026) * .017; } z -= up; } // tendons fanning to the knuckles
    else z -= G(x, .05) * G(y - .06, .055) * .017; // hollow of the palm
    return [x, y, z + .008];
  }, (u, v, q) => { const f = smooth(clamp((q[2] - .012) / .03)); let cr = 0; if (f > 0) cr = Math.max(G(q[1] - .098 - q[0] * s * .32, .0045), G(q[1] - .066 + q[0] * s * .3, .0045), G(q[0] - s * -.03 - (q[1] - .03) * .25 * s, .004) * (q[1] < .09 ? 1 : 0)) * f; let t = 0; if (q[2] < 0) for (let k = 0; k < 4; k++) t = Math.max(t, G(q[0] - (KX(k) + KX(k + 1)) / 2, .008) * .5); return hue(q, f * .9, Math.max(cr, t)); }, true);
  const pad = (x, y, z, rx, ry, rz) => S.grid(12, 8, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI; return [x + Math.cos(a) * Math.sin(b) * rx, y + Math.cos(b) * ry, z + Math.sin(a) * Math.sin(b) * rz + (no((x + a) * 9, b * 9, y * 40) - .5) * .004]; }, (u, v, q) => hue(q, 1, 0), true);
  pad(0, -.018, .046, .054, .034, .017); pad(s * -.066, .03, .043, .036, .05, .021); pad(s * .068, .025, .042, .027, .048, .015); for (let k = 0; k < 4; k++) pad(KX(k), .15, .045, .0305, .026, .016);
}
// one bone of a finger: swollen at the joints, creased where it bends
function bone(S, len, r0, r1, pad) {
  S.grid(16, 18, (u, v) => { const a = u * Math.PI * 2, y = lerp(-.012, len + .012, v), t = clamp(y / len), r = lerp(r0, r1, t) * (1 - .17 * Math.sin(t * Math.PI)) * (1 + .1 * G(t, .16) + .13 * G(t - 1, .15)) * (v < .06 ? .8 : v > .95 ? .82 : 1), n = Math.sin(a), wr = n < 0 ? Math.sin(t * 60) * .0011 * (G(t, .16) + G(t - 1, .16)) : 0; return [Math.cos(a) * r, y, n * r * (n > 0 ? 1.06 : 1) + wr + (n > 0 ? .006 * Math.sin(t * Math.PI) * pad : 0)]; },
    (u, v, q) => { const t = clamp(q[1] / len), f = smooth(clamp(q[2] / .02)), kn = q[2] < 0 ? (Math.sin(t * 60) < -.35 ? 1 : 0) * Math.max(G(t, .14), G(t - 1, .14)) * .7 : 0; return hue(q, f * .85 * pad, Math.max(kn, q[2] > 0 ? Math.max(G(t - .02, .05), G(t - .98, .05)) * .8 : 0)); }, true);
}
// a claw: hooked towards the palm, narrow, with a keel and growth ridges. snap: the stump left when it breaks
let n = 0;
function claw(S, len, w, snap = 1) {
  const id = ++n; S.grid(14, 20, (u, v) => { const t = v * snap, a = u * Math.PI * 2, broke = snap < 1 && v > .99, thin = (1 - t ** 1.9) ** .9 * (broke ? .1 : 1), bend = .95 * t, rag = snap < 1 && v > .7 ? (v - .7) / .3 * ((no(Math.round(u * 14) % 14 * 5.3, id, 1) - .5) * .34 + Math.sin(a) * .1) : 0, l = len * (t + rag), c = Math.cos(a), k = Math.sin(a), edge = k > 0 ? 1 - .35 * Math.abs(c) : 1, ring = 1 + .03 * Math.sin(t * 46) * (1 - t) * (k < 0 ? 1 : .3); return [c * w * .68 * thin * edge * ring, l * Math.cos(bend * .5) + k * w * thin * Math.sin(-bend * .8), l * Math.sin(bend * .5) + k * w * 1.12 * thin * ring]; },
    (u, v, q) => { const t = v * snap, k = mix(HUE.hornLo, HUE.horn, smooth(clamp(t / .28))); if (t > .72) mix(k, HUE.hornTip, (t - .72) / .28 * .8, k); if (no(Math.round(u * 14) % 14 * 3.7, 2 + id, t * 3) > .62) mix(k, HUE.hornLo, .4, k); if (snap < 1 && v > .82) mix(k, HUE.quick, .85, k); return k.multiplyScalar(.85 + .3 * no(u * 40, t * 14, id)); }, true);
}
// Returns what models.js hands on: finger joints for the twitching, claws that can break, fur and skin to glow with the red warning
export function makeHand(hand, f, i, { cm, fur, rnd, skin }) {
  n = i * 40; const s = f.s, fingers = [], broken = [], mats = []; cm.vertexColors = true; cm.color.set(0xffffff); cm.roughness = .32; cm.side = T.DoubleSide;
  const put = (p, fill, mat, noCut = true) => { const S = new Sheet(); fill(S); const m = S.mesh(mat); m.userData.noCut = noCut; p.add(m); return m; };
  put(hand, S => palm(S, s), skin);
  const digit = (parent, at, rot, a, b, cl, w, breaks) => { const g = new T.Group(), j = new T.Group(); g.position.set(...at); g.rotation.set(...rot); parent.add(g); put(g, S => bone(S, a, w * 1.04, w * .96, .7), skin); j.position.y = a; j.rotation.x = .38; g.add(j);
    put(j, S => { bone(S, b, w * .97, w * .86, 1); S.grid(14, 6, (u, v) => { const q = u * Math.PI * 2, r = w * lerp(.9, .72, v) * (1 + .16 * Math.sin(v * Math.PI)); return [Math.cos(q) * r * .86, b - .006 + v * .03, Math.sin(q) * r + .002]; }, (u, v, q) => hue(q, .5, v > .7 ? .9 : .1), true); }, skin); // cuticle gripping the claw
    const c = new T.Group(); c.position.set(0, b + .004, .001); j.add(c); const whole = put(c, S => claw(S, cl, w * .82), cm); if (breaks) { const st = put(c, S => claw(S, cl, w * .78, .3), cm); st.scale.setScalar(.97); broken.push(whole); } return { g, j }; };
  for (let k = 0; k < 4; k++) { const z = -(k - 1.5) * .16, mid = k === 1 || k === 2, { g, j } = digit(hand, [KX(k), KY(k), .008], [.35, 0, z], mid ? .094 : .084, mid ? .066 : .058, mid ? .29 : .26, mid ? .0365 : .034, s > 0 && k % 2); fingers.push({ g, j, i, k, x: .35, z, a: 0, v: 0, t: rnd(2) }); mats.push(fur(g, { n: 12, e: [.028, .04, .026], at: [0, .04, -.012], len: .05, w: .013, color: 0x7d5630, comb: [0, 1, -.35], lift: .4, keep: q => q.z < -.35, k: 110 })); }
  digit(hand, [s * -.086, .035, .02], [.42, s * .5, s * .85], .082, .056, .215, .038, false);
  mats.push(fur(hand, { n: 95, e: [.1, .12, .055], at: [0, .015, -.004], len: .085, w: .024, color: 0x94663a, spots: 1 + i, comb: [0, 1, -.3], lift: .35, keep: q => q.z < -.3 && q.y < .75, k: 110 }), fur(hand, { n: 44, e: [.082, .06, .066], at: [0, -.065, .004], len: .1, w: .026, color: 0x6b4728, comb: [0, 1, 0], lift: .5, k: 100 }));
  return { fingers, broken, mats };
}
