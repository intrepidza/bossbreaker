// What Mother Veyra wears, and what is left of her under it: woven cloth from pictures (img/veyra_*.webp), a torn habit, bare ribs over a hollow with her spine in it.
import * as T from 'three';
import { Sheet, no, mix } from './mouth.js';
import { clamp, lerp, smooth } from './rig.js';
const C = h => new T.Color(h);
const ss = (a, b, x) => smooth(clamp((x - a) / (b - a)));
// ---------- the cloth ----------
// two pictures each: the colour, with frayed edges and moth holes cut out; and the relief (red: height, green: how dry it is)
const load = (name, srgb) => { const i = new Image(); i.fetchPriority = 'low'; i.src = `img/veyra_${name}.webp`; return i.decode().then(() => { const t = new T.Texture(i); t.wrapS = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; }); };
let cloth = null, ready = null; const fetchCloth = () => cloth ||= Promise.all([load('wool', true), load('wool_relief'), load('linen', true), load('linen_relief')]).then(([a, b, c, d]) => ready = { wool: [a, b, 1.5], linen: [c, d, 1.4] }).catch(() => { cloth = null; return null; });
if (typeof window !== 'undefined') setTimeout(fetchCloth, 4000); // early enough to be there before anyone reaches her
// list: [mesh, 'wool' or 'linen', columns, rows, (u, v, sheet) => where on the picture, brightness]. Until the pictures are there, or if they never come, she wears the plain painted cloth
export function dress(list) {
  for (const [m, , nu, nv, at] of list) lay(m, nu, nv, at, 'uv');
  const wear = k => { if (!k) return; const seen = new Set(); for (const [m, kind, , , , tint = 1] of list) { const mat = m.material, [map, relief, bump] = k[kind]; m.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 3).fill(tint), 3)); if (seen.has(mat)) continue; seen.add(mat); Object.assign(mat, { map, bumpMap: relief, roughnessMap: relief, bumpScale: bump, roughness: 1, alphaTest: .5 }); mat.needsUpdate = true; } };
  if (ready) wear(ready); else fetchCloth().then(wear);
}
export function lay(m, nu, nv, at, key) { const g = m.geometry, n = g.attributes.position.count, one = (nu + 1) * (nv + 1), a = new Float32Array(n * 2); for (let q = 0; q < n; q++) { const k = q % one, [x, y] = at((k % (nu + 1)) / nu, (k / (nu + 1) | 0) / nv, q / one | 0); a[q * 2] = x; a[q * 2 + 1] = 1 - y; } g.setAttribute(key, new T.BufferAttribute(a, 2)); }
// ---------- under it ----------
const FL = { skin: C(0x9a907e), lo: C(0x4d463e), dark: C(0x120d0b), bruise: C(0x4a3a44), void: C(0x050404) };
// a bare rib cage: breastbone, ribs that dip and rise to it, the arch where they end. Under the arch there is nothing but the dark and her spine
export const chest = () => { const S = new Sheet(); let I; for (const bones of [0, 1]) S.grid(64, bones ? 100 : 44, (u, v) => { // the hollow, then the bones in front of it
  const a = lerp(.14, .86, u) * Math.PI, x = Math.cos(a) / .75, s = Math.abs(x), arch = .13 - .34 * Math.pow(s, 1.15), y = bones ? Math.max(arch - .014, lerp(-.33, .52, v)) : arch - .008 - (arch + .352) * Math.pow(1 - v, 1.6) /* both stop along the arch, so its edge is clean */, w = clamp((y + .36) / 1.04), r = (w < .35 ? lerp(.25, .2, smooth(w / .35)) : lerp(.2, .325, smooth(clamp((w - .35) / .45)))) - .014, above = bones || ss(.92, 1, v), lit = bones; let h = 0;
  for (let i = 0; i < 11; i++) { const yy = .47 - .068 * i - .11 * s + .13 * s * s + .004 * Math.sin(i * 5 + x * 3); h = Math.max(h, Math.exp(-(((y - yy) / .0165) ** 2))); } h *= above * ss(.1, .2, s);
  h = Math.max(h, Math.exp(-(((y - arch) / .015) ** 2)) * ss(1.1, .6, s) * .85, Math.exp(-((s / .1) ** 4)) * ss(.06, .12, y) * .75);
  const X = Math.cos(a) * r * 1.12, front = Math.sin(a) * r * lerp(.94, .74, smooth(clamp((y + .34) / .34))), knob = .5 + .5 * Math.sin(y * 105), wide = .026 + .016 * knob, spine = Math.exp(-((X / wide) ** 4)) * (.45 + .55 * knob) * (bones ? 1 : 1 - ss(.6, .85, v)), back = -.075 + .045 * spine; I = [h, lit, spine];
  return [X, y, lerp(Math.min(front, back + .12 * s * s), front + (h * .034 - .024) * Math.sin(a), above)]; },
  (u, v, q) => { const [h, above, spine] = I, k = mix(FL.dark, FL.skin, ss(.05, .55, h)); mix(k, FL.bruise, ss(.55, .75, no(q[0] * 9, q[1] * 9, 4)) * .35 * h, k); const in_ = mix(FL.void, FL.lo, spine * .62); mix(k, in_, 1 - above, k); return k.multiplyScalar(.84 + .3 * no(q[0] * 80, q[1] * 80, 3)); }); return S; };
// where the habit has torn open over it
export const tear = () => { const w = 256, c = Object.assign(document.createElement('canvas'), { width: w, height: w }), x = c.getContext('2d'), d = x.createImageData(w, w); for (let j = 0, q = 0; j < w; j++) for (let i = 0; i < w; i++, q += 4) { const u = i / w, y = lerp(.68, -.46, j / w), wide = lerp(.055, .175, ss(-.27, .02, y)), off = (u - .25 - .02 * Math.sin(y * 9)) / wide, e = 1 - off * off - ss(.44, .52, y) * 2 - ss(-.17, -.27, y) * 1.3 + (no(u * 60, y * 26, 2) - .5) * .7 + (no(i * .5, y * 9, 5) - .5) * .35; d.data[q] = d.data[q + 1] = d.data[q + 2] = e > 0 ? 0 : 255; d.data[q + 3] = 255; } x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.channel = 1; t.wrapS = T.RepeatWrapping; return t; };
// what is dark in there stays dark, whatever shines on it
export const deep = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=smoothstep(.0,.07,vColor.r);\n#include <opaque_fragment>'); };
