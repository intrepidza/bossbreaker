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
// one hoop at the waist, flaring over the next
export const hoop = (y1, y0) => sheet(48, 3, (u, v) => skin(u * TAU, y0 + (y1 - y0) * v, .02 - .009 * v));
