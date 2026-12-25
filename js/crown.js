// The dead king's crown on the title-screen skull: old gold, dented, one point snapped off. Sized for the skull's own space (about .17 tall), sitting on y = 0.
import * as T from 'three';
import { clamp, smooth, lerp } from './rig.js';

const hs = n => { const s = Math.sin(n * 127.1 + 1.3) * 43758.5453; return s - Math.floor(s); }, wob = (x, k, p) => { const i = Math.floor(x), q = a => hs((((a % p) + p) % p) + k * 17); return lerp(q(i), q(i + 1), smooth(x - i)); };
export function makeCrown(rx, rz) {
  const N = 8, BAND = .023, SEG = 256, H = 14, g = new T.Group(), dent = a => (wob(a / (Math.PI * 2) * 11, 1, 11) - .5) * .0042 + (wob(a / (Math.PI * 2) * 29, 2, 29) - .5) * .0016;
  const tall = k => (k % 2 ? .029 : .05) * (.95 + hs(k + 3) * .1), broken = 6; // tall and short points by turns; number 0 faces forward
  const top = a => { const t = a / (Math.PI * 2) * N, k = Math.round(t), i = ((k % N) + N) % N, d = Math.abs(t - k) * 2, p = Math.pow(1 - d, 1.75) + .16 * Math.exp(-(((d - .3) / .11) ** 2)); let h = tall(i) * p; if (i === broken) h = Math.min(h, .0125 + (hs(Math.round(t * 40)) - .5) * .003); return BAND + h; };
  const at = (a, y, out) => { const lean = 1 + clamp(y / .06) ** 1.4 * .1, r = dent(a) + out; return [Math.sin(a) * (rx * lean + r), y, Math.cos(a) * (rz * lean + r)]; };
  const pos = [], col = [], ix = [], gold = new T.Color(0xdba746), worn = new T.Color(0xecc873), grime = new T.Color(0x5a3a18), C = new T.Color();
  for (const f of [0, 1]) for (let j = 0; j <= H; j++) for (let i = 0; i <= SEG; i++) { const a = i / SEG * Math.PI * 2, v = j / H, y = v * top(a), groove = Math.abs(y - .0055) < .0009 || Math.abs(y - .0155) < .0009 ? -.0009 : 0; pos.push(...at(a, y, f ? -.0021 : groove)); const n = wob(a * 6, 4, 38) * .6 + hs(i * 3.1 + j * 7.7) * .4; C.copy(gold).lerp(grime, clamp((n - .55) * 1.3 + (groove ? .7 : 0) + (1 - v) * .16 + (f ? .45 : 0))).lerp(worn, smooth(clamp((v - .8) * 4)) * .6); col.push(C.r, C.g, C.b); }
  const id = (f, j, i) => f * (H + 1) * (SEG + 1) + j * (SEG + 1) + i; for (let i = 0; i < SEG; i++) { for (let j = 0; j < H; j++) { ix.push(id(0, j, i), id(0, j, i + 1), id(0, j + 1, i), id(0, j, i + 1), id(0, j + 1, i + 1), id(0, j + 1, i), id(1, j, i), id(1, j + 1, i), id(1, j, i + 1), id(1, j, i + 1), id(1, j + 1, i), id(1, j + 1, i + 1)); } for (const j of [0, H]) ix.push(id(0, j, i), id(1, j, i), id(0, j, i + 1), id(0, j, i + 1), id(1, j, i), id(1, j, i + 1)); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(ix); geo.computeVertexNormals();
  const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .34, side: T.DoubleSide }), plain = new T.MeshStandardMaterial({ color: 0xc99a42, metalness: .72, roughness: .3 }), ruby = new T.MeshStandardMaterial({ color: 0x8a0a12, roughness: .08, metalness: .1, emissive: 0x3a0206 }), dark = new T.MeshStandardMaterial({ color: 0x140b06, roughness: .9 });
  const add = (q, m, p, s) => { const e = new T.Mesh(q, m); e.position.set(...p); if (s) e.scale.set(...s); e.castShadow = e.receiveShadow = true; g.add(e); return e; }; const body = new T.Mesh(geo, metal); body.castShadow = body.receiveShadow = true; g.add(body);
  for (const y of [.001, BAND]) { const pts = Array.from({ length: 64 }, (_, i) => new T.Vector3(...at(i / 64 * Math.PI * 2, y, .0006))); add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 160, .0018, 7, true), plain, [0, 0, 0]); } // rolled edges
  for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, face = e => { e.rotation.y = a; return e; };
    if (k !== broken) add(new T.SphereGeometry(k % 2 ? .0031 : .0042, 12, 9), plain, at(a, top(a) + .0012, -.001)); // a bead on every point still standing
    const p = at(a, .0105, .0008), gone = k === 3; face(add(new T.TorusGeometry(k % 2 ? .0036 : .0052, .0011, 6, 18), plain, p)); face(add(new T.SphereGeometry(k % 2 ? .0034 : .005, 14, 10), gone ? dark : ruby, p, [1, 1, gone ? .15 : .55])); // stones, one of them prised out
    for (const o of [-.2, .2]) add(new T.SphereGeometry(.0014, 7, 5), plain, at(a + o, .0105, .0004)); }
  return g;
}
