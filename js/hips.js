// What hangs from the knight's belt: two plates of three lames each over his thighs, the red cloth in front and behind, and leather strips between. All of it bends round him.
import * as T from 'three';
import { clamp, lerp } from './rig.js';

const V3 = T.Vector3, C = T.Color;
// a builder for closed, thin, curved pieces; everything ends up in one geometry with a colour at every point
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, col) { const q = geo.index ? geo.toNonIndexed() : geo; this.p.push(...q.attributes.position.array); this.n.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) this.c.push(col.r, col.g, col.b); return this; }
  // f(u, v, o): a point of the piece, o metres off its inner face; flip: for the mirrored side
  slab(f, nu, nv, th, col, flip) {
    const face = (o, back) => { const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv, o); p.push(q.x, q.y, q.z); if (i < nu && j < nv) { const k = j * (nu + 1) + i, a = [k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2]; ix.push(...(back !== !!flip ? [a[0], a[2], a[1], a[3], a[5], a[4]] : a)); } } const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(p, 3)); e.setIndex(ix); e.computeVertexNormals(); return e; };
    this.add(face(th, false), col); this.add(face(0, true), col);
    const rim = [], N = 2 * (nu + nv), at = k => { k = (k + N) % N; return k < nu ? [k / nu, 0] : k < nu + nv ? [1, (k - nu) / nv] : k < 2 * nu + nv ? [1 - (k - nu - nv) / nu, 1] : [0, 1 - (k - 2 * nu - nv) / nv]; };
    for (let k = 0; k < N; k++) { const a = at(k), b = at(k + 1), q = [f(...a, th), f(...b, th), f(...a, 0), f(...b, 0)], t = flip ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]; for (const i of t) rim.push(...q[i].toArray()); }
    const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(rim, 3)); e.computeVertexNormals(); return this.add(e, col);
  }
  cord(pts, r, col, n = 6) { return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length * 2, r, n), col); }
  stud(q, r, col) { return this.add(new T.SphereGeometry(r, 7, 5).translate(q.x, q.y, q.z), col); }
  done() { const e = new T.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) e.setAttribute(k, new T.Float32BufferAttribute(a, 3)); return e; }
}
const WHITE = new C(1, 1, 1), STEEL = new C(0x9aa0a3), GOLD = new C(0xa8843c); // as in makeKnight() and detailKnight()
export const PLATE = { from: .74, to: 2.36, top: .055, r: [[.06, .197], [-.02, .232], [-.09, .25], [-.2, .268]], deep: .97 };
const rad = y => { const R = PLATE.r; let i = 0; while (i < R.length - 2 && y < R[i + 1][0]) i++; return lerp(R[i][1], R[i + 1][1], clamp((y - R[i][0]) / (R[i + 1][0] - R[i][0]), -.3, 1.3)); };
// s: which hip. Three lames, each lapping over the next; the lowest ends in a round tongue over the thigh
export const plate = s => {
  const g = new Geo(), on = (t, y, o) => { const a = lerp(PLATE.from, PLATE.to, (t + 1) / 2), r = rad(y) + o; return new V3(s * Math.sin(a) * r, y, Math.cos(a) * r * PLATE.deep); };
  const dip = t => .02 * (1 - t * t), L = [[.055, -.012], [.002, -.066], [-.052, -.118]];
  L.forEach(([y1, y0], k) => { const last = k === 2, w = 1 - k * .035;
    const low = t => last ? y0 - .088 * (1 - Math.abs(t) ** 2.4) ** (1 / 1.9) : y0 - dip(t), f = (u, v, o) => { const t = (u * 2 - 1), y = lerp(y1 - dip(t) * (k ? 1 : .3), low(t), v); return on(t * w, y, o + (last ? .001 : .011) * v ** 1.5 + (last ? .006 * Math.sin(v * Math.PI) : 0) + (2 - k) * .0015); };
    g.slab(f, 28, last ? 10 : 5, .009, STEEL, s < 0);
    const edge = [], n = 26; if (last) { for (let j = 4; j < 10; j++) edge.push(f(0, j / 10, .0085)); } for (let i = 0; i <= n; i++) { const t = last ? -Math.cos(i / n * Math.PI) : i / n * 2 - 1; edge.push(f((t + 1) / 2, 1, .0085)); } if (last) for (let j = 9; j > 3; j--) edge.push(f(1, j / 10, .0085)); g.cord(edge, last ? .0052 : .0036, GOLD);
    for (const u of [.07, .93]) g.stud(f(u, last ? .3 : .45, .0095), .0075, GOLD); if (!last) g.stud(f(.5, .5, .0095), .0065, GOLD); });
  return g.done();
};
// the red cloth, front (z 1) and back (z -1): bent round him, clear of the mail, with a rounded hem
const flap = (z, u, v, o) => { const t = u * 2 - 1, y = lerp(.068, -.292 - .05 * Math.sqrt(Math.max(0, 1 - t * t * .96)), v), x = t * lerp(.092, .112, v), R = lerp(.186, .212, v ** 1.2) + o + .004 * v * Math.cos(t * 9); return new V3(z * x, y, z * Math.sqrt(R * R - x * x)); };
export const cloth = z => new Geo().slab((u, v, o) => flap(z, u, v, o), 20, 14, .008, WHITE).done();
export const hems = () => { const g = new Geo(); for (const z of [1, -1]) { const l = []; for (let j = 0; j <= 10; j++) l.push(flap(z, .035, j / 10.4, .0095)); for (let i = 1; i < 20; i++) l.push(flap(z, lerp(.035, .965, i / 20), .965, .0095)); for (let j = 10; j >= 0; j--) l.push(flap(z, .965, j / 10.4, .0095)); g.cord(l, .0036, WHITE, 5); } return g.done(); };
export const strips = () => { const g = new Geo(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + .22; if (Math.abs(Math.sin(a)) < .3) continue; g.slab((u, v, o) => { const t = u * 2 - 1, y = lerp(.065, -.082 - .026 * Math.sqrt(Math.max(0, 1 - t * t)), v), b = a + t * .135, R = lerp(.18, .197, v) + o - .003 * t * t; return new V3(Math.sin(b) * R, y, Math.cos(b) * R * .97); }, 8, 6, .008, WHITE); } return g.done(); };
// the plates hang on straps, so they go with his thighs: forward, back and outwards. Morph shapes, so there is no extra object and the shadow follows too
const FULL = [.9, -.9, .5], JOINT = [.118, -.05], wOf = y => { const u = clamp((.055 - y) / .145); return u * u * (3 - 2 * u); };
const swing = (e, s) => { const p = e.attributes.position, n = e.attributes.normal, M = { position: [], normal: [] }, v = new V3(), m = new V3(); FULL.forEach((ang, k) => { const dp = new Float32Array(p.count * 3), dn = dp.slice(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i); const t = ang * wOf(v.y), c = Math.cos(t), q = Math.sin(t), y = v.y - JOINT[1]; let d; if (k < 2) { const rise = y * c + v.z * q - y; d = [0, rise * .55, v.z * c - y * q - v.z]; dn.set([0, m.y * c + m.z * q - m.y, m.z * c - m.y * q - m.z], i * 3); } else { const x = v.x * s - JOINT[0]; d = [s * (x * c - y * q - x), (y * c + x * q - y) * .55, 0]; dn.set([s * (m.x * s * c - m.y * q) - m.x, m.y * c + m.x * s * q - m.y, 0], i * 3); } dp.set(d, i * 3); } M.position.push(new T.BufferAttribute(dp, 3)); M.normal.push(new T.BufferAttribute(dn, 3)); }); e.morphAttributes = M; e.morphTargetsRelative = true; return e; };
const kn = new V3(), hj = new V3(), inv = new T.Matrix4();
// both plates, each one object as before: a saved replay counts them (tape.js, kind). mat: his steel, here with gold edges painted on
export const plates = (rig, steel) => {
  const mat = steel.clone(); mat.vertexColors = true; mat.color.set(0xffffff);
  return [1, -1].map(s => { const m = new T.Mesh(swing(plate(s), s), mat); m.castShadow = m.receiveShadow = true; rig.hips.add(m); return m; });
};
// where his legs have taken them. Called once a frame, in play and in replays
export const follow = (rig, two) => {
  inv.copy(rig.hips.matrixWorld).invert(); two.forEach((m, i) => { if (!m.visible) return; const f = rig.side[i], s = f.s; kn.setFromMatrixPosition(f.sh.matrixWorld).applyMatrix4(inv); hj.setFromMatrixPosition(f.th.matrixWorld).applyMatrix4(inv); kn.sub(hj); const a = Math.atan2(kn.z, Math.max(.08, -kn.y)), b = Math.atan2(kn.x * s, Math.hypot(kn.y, kn.z)) + .05, w = m.morphTargetInfluences; w[0] = clamp(a / FULL[0], 0, 1.25); w[1] = clamp(a / FULL[1], 0, 1.1); w[2] = clamp(b / FULL[2], 0, 1); });
};
