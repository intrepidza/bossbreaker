// The knight's cuirass: one smooth steel shape that front, back, waist and everything strapped to it are laid on. Broad at the shoulder blades, hollow at the small of the back, narrow at the waist.
import * as T from 'three';
import { V, clamp } from './rig.js';

// height, half the width, depth in front, depth behind
const CUT = [[-.07, .184, .172, .174], [-.045, .17, .155, .158], [-.01, .154, .138, .136], [.03, .149, .134, .126], [.08, .163, .143, .133], [.14, .193, .157, .154], [.2, .22, .17, .17], [.25, .226, .175, .167], [.295, .211, .166, .15], [.33, .176, .144, .134], [.36, .134, .117, .114], [.39, .1, .09, .088]];
const row = (y, k) => { const n = CUT.length - 1; let i = 0; while (i < n - 1 && CUT[i + 1][0] < y) i++; const a = CUT[Math.max(0, i - 1)], b = CUT[i], c = CUT[i + 1], d = CUT[Math.min(n, i + 2)], u = clamp((y - b[0]) / (c[0] - b[0])), h = c[0] - b[0], m0 = (c[k] - a[k]) / (c[0] - a[0]) * h, m1 = (d[k] - b[k]) / (d[0] - b[0]) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m1; };
const hump = (x, w) => Math.exp(-x * x / (w * w)), full = v => Math.sign(v) * Math.abs(v) ** .86; // full: squarer than an oval, like ribs under a plate
// a: angle round the body, 0 in front, PI behind. o: how far off the steel
export const skin = (a, y, o = 0) => {
  const s = full(Math.sin(a)), c = full(Math.cos(a)), x = s * (row(y, 1) + o); let z = c * ((c > 0 ? row(y, 2) : row(y, 3)) + o);
  if (c < 0) { const k = Math.min(1, -c * 1.6); z += k * (.017 * hump(x, .026) * hump(y - .16, .13) - .016 * hump(Math.abs(x) - .1, .05) * hump(y - .19, .055)); } // the furrow of the spine, and a shoulder blade on either side
  return V(x, y, z);
};
export const sheet = (nu, nv, f) => { const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(q.x, q.y, q.z); if (i < nu && j < nv) { const k = j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const TAU = Math.PI * 2;
export const body = () => sheet(64, 30, (u, v) => skin(u * TAU, -.02 + v * .41));
// the lower back plate, over the upper one: it rises to a point along the spine and to a lower one under each arm
export const EDGE = [1.72, TAU - 1.72], crest = a => { const u = Math.abs(a - Math.PI) / (Math.PI - 1.72); return .092 + .085 * (1 - Math.min(1, u / .62)) ** 1.7 + .03 * clamp((u - .62) / .38) ** 1.5; };
export const back = () => sheet(56, 12, (u, v) => { const a = EDGE[0] + u * (EDGE[1] - EDGE[0]), t = crest(a), lip = v > .99 || u < .001 || u > .999; return skin(a, .02 + Math.min(1, v * 12 / 11) * (t - .02), lip ? -.002 : .009); });
// one hoop at the small of his back, flaring over the next; the front plates lap over its ends
export const hoop = (y1, y0) => sheet(24, 3, (u, v) => skin((u + .5) * Math.PI, y0 + (y1 - y0) * v, .02 - .009 * v));

// ---------- the front: a whole breastplate over four narrow plates, gold-edged like his hips and shoulders ----------
// Kept light: every hard blow goes over each point of his armour (blood.js, batter), so only the outsides are drawn and points are shared
const STEEL = [new T.Color(0x9aa0a3), new T.Color(0xa8843c)], step = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); }, bell = (x, w) => Math.exp(-x * x / (w * w)), line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const join = parts => { const p = [], n = [], c = [], ix = []; for (const [g, gold] of parts) { const at = p.length / 3, k = STEEL[gold]; for (const v of g.attributes.position.array) p.push(v); for (const v of g.attributes.normal.array) n.push(v); for (let i = 0; i < g.attributes.position.count; i++) c.push(k.r, k.g, k.b); for (const i of g.index.array) ix.push(at + i); } const e = new T.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) e.setAttribute(k, new T.Float32BufferAttribute(a, 3)); e.setIndex(ix); return e; };
// d: how far round from the middle of his chest. Its head lies close to him and its foot stands off, so each plate covers the head of the next. The rims run in to the steel below, so no gap shows
const plate = (out, { w, head, foot, lift, flare, nu, nv, fine, r, studs, swell }) => {
  const f = (u, v, o) => { const d = (u * 2 - 1) * w, y = head(d) + (foot(d) - head(d)) * v; return skin(d, y, o === null ? 0 : lift + flare * v ** 1.6 + swell(d, y) + o); }, edge = line(fine, u => f(u, 1, .0058)), side = u => line(3, v => f(u, v, .0058));
  out.push([sheet(nu, nv, (u, v) => f(u, 1 - v, .006)), 0], [sheet(nu, 1, (u, v) => f(u, 0, v ? null : .006)), 0], [sheet(nu, 1, (u, v) => f(u, 1, v ? .006 : null)), 0]);
  const rim = [...side(0), ...edge.slice(1, -1), ...side(1).reverse()]; out.push([new T.TubeGeometry(new T.CatmullRomCurve3(rim), rim.length * 2, r, 5), 1]);
  for (const t of studs) { const q = f((t + 1) / 2, .62, .0068); out.push([new T.SphereGeometry(.0062, 6, 4).translate(q.x, q.y, q.z), 1]); }
};
const dip = (y, k) => d => y - k * (1 - Math.min(1, Math.abs(d) / 1.5) ** 2); // hangs lower in the middle
export const front = () => {
  const out = [], WAIST = [[.165, .088], [.108, .04], [.058, -.008], [.01, -.058]];
  WAIST.forEach(([t, b], i) => plate(out, { w: 1.66, head: dip(t, .02), foot: dip(b, i === 3 ? .004 : .02), lift: .003, flare: .0095, nu: 20, nv: 3, fine: 12, r: .0036, studs: [-.86, 0, .86], swell: (d, y) => .014 * step(1.2, 1.5, Math.abs(d)) * step(.075, .045, y) })); // at his sides they stand off to clear the hoops
  plate(out, { w: 1.42, head: d => .34 - .14 * step(.72, 1.34, Math.abs(d)), foot: d => .138 - .034 * bell(d, .3), lift: .004, flare: .012, nu: 40, nv: 9, fine: 24, r: .0044, studs: [-.8, -.4, .4, .8], swell: (d, y) => .015 * bell(d, .1) * step(.335, .27, y) + .006 * bell(Math.abs(d) - .5, .32) * bell(y - .21, .06) });
  return join(out);
};
