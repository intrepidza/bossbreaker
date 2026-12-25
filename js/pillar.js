// Weathered stone for the standing stones. PILLAR picks the look: 'new' or 'old' (the first ones, flat grey blocks, still built in models.js).
import * as T from 'three';
import { clamp, smooth, lerp } from './rig.js';

export const PILLAR = 'new';
const hs = (a, b, k) => { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const n2 = (u, v, p, k = 0) => { const i = Math.floor(u), j = Math.floor(v), e = smooth(u - i), f = smooth(v - j), q = (a, b) => hs(((a % p) + p) % p, ((b % p) + p) % p, k + p); return lerp(lerp(q(i, j), q(i + 1, j), e), lerp(q(i, j + 1), q(i + 1, j + 1), e), f); }; // repeats every p
const n3 = (x, y, z, k = 0) => { const j = Math.floor(z), f = smooth(z - j); return lerp(n2(x, y, 997, k + j * 3.1), n2(x, y, 997, k + (j + 1) * 3.1), f); };
let mats = null;
export function stoneMats() {
  if (mats) return mats; const N = 512, H = new Float32Array(N * N), col = new Uint8Array(N * N * 4), nor = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, o = (j * N + i) * 4, bend = n2(u * 4, v * 4, 4, 1) * .09, big = n2(u * 5, v * 5, 5, 2), mid = n2(u * 16, v * 16, 16, 3), fine = n2(u * 64, v * 64, 64, 4), grit = n2(u * 170, v * 170, 170, 5);
    const bed = n2(u * 2, (v + bend) * 14, 14, 6) * .6 + n2(u * 3, (v + bend) * 38, 38, 7) * .4; // laid down in layers
    const ridge = (a, w) => 1 - clamp(Math.abs(a - .5) / w), crack = Math.max(ridge(n2(u * 4 + bend * 3, v * 4, 4, 8), .012) * smooth(clamp((big - .35) * 4)), ridge(n2(u * 7, v * 7 + bend * 5, 7, 9), .011) * smooth(clamp((mid - .5) * 5)) * .8);
    const pit = smooth(clamp((n2(u * 30, v * 30, 30, 10) - .76) * 9)), scale = smooth(clamp((n2(u * 6, v * 9, 9, 11) - .6) * 12)); // scale: skins of stone flaked away
    const hgt = .5 + (bed - .5) * .42 + (mid - .5) * .2 + (fine - .5) * .16 + (grit - .5) * .09 - crack * .5 - pit * .3 - scale * .13; H[j * N + i] = hgt;
    const lichen = smooth(clamp((n2(u * 9, v * 9, 9, 12) * .7 + fine * .3 - .6) * 8)), warm = n2(u * 3, v * 3, 3, 13), t = (.64 + (bed - .5) * .3 + (fine - .5) * .1 + (grit - .5) * .1 + scale * .035) * (1 - crack * .7) * (1 - pit * .22); let R = 196 * t * lerp(.97, 1.03, warm), G = 187 * t, B = 175 * t * lerp(1.03, .96, warm);
    R = lerp(R, 150 * (.7 + fine * .5), lichen * .16); G = lerp(G, 146 * (.7 + fine * .5), lichen * .16); B = lerp(B, 104 * (.7 + fine * .5), lichen * .16); col.set([clamp(R, 0, 255), clamp(G, 0, 255), clamp(B, 0, 255), 255], o);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const at = (a, b) => H[((b + N) % N) * N + (a + N) % N], nx = (at(i - 1, j) - at(i + 1, j)) * 3, ny = (at(i, j - 1) - at(i, j + 1)) * 3, l = 127 / Math.hypot(nx, ny, 1); nor.set([nx * l + 128, ny * l + 128, l + 128, 255], (j * N + i) * 4); }
  const tex = (d, srgb) => { const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }, map = tex(col, true), normalMap = tex(nor), o = { map, normalMap, roughness: 1 };
  return mats = { stone: new T.MeshStandardMaterial({ ...o, vertexColors: true }), rock: new T.MeshStandardMaterial({ ...o, color: 0xb4aca0, flatShading: true }), map, normalMap };
}
// old: the rough 2 x 4 x 2 block. The new one keeps its outline, so the iron still sits right, but with worn edges, dents and stains.
export function dressStone(old, i, bands) {
  const { width: w, height: h, depth: d } = old.parameters, p0 = old.attributes.position, box = new T.BoxGeometry(w, h, d, 2, 4, 2), b0 = box.attributes.position, L = new Map(), key = (a, b, c) => a * 100 + b * 10 + c;
  for (let k = 0; k < p0.count; k++) L.set(key(Math.round((b0.getX(k) / w + .5) * 2), Math.round((b0.getY(k) / h + .5) * 4), Math.round((b0.getZ(k) / d + .5) * 2)), [p0.getX(k), p0.getY(k), p0.getZ(k)]);
  const ny = Math.ceil(h * 7), g = new T.BoxGeometry(w, h, d, 12, ny, 8), p = g.attributes.position, uv = g.attributes.uv, nm = g.attributes.normal, col = new Float32Array(p.count * 3), q = [0, 0, 0];
  for (let k = 0; k < p.count; k++) {
    const u = clamp(p.getX(k) / w + .5), v = clamp(p.getY(k) / h + .5), t = clamp(p.getZ(k) / d + .5), a = Math.min(1, Math.floor(u * 2)), b = Math.min(3, Math.floor(v * 4)), c = Math.min(1, Math.floor(t * 2)), fa = u * 2 - a, fb = v * 4 - b, fc = t * 2 - c; q[0] = q[1] = q[2] = 0;
    for (let e = 0; e < 8; e++) { const m = L.get(key(a + (e & 1), b + (e >> 1 & 1), c + (e >> 2))), f = (e & 1 ? fa : 1 - fa) * (e >> 1 & 1 ? fb : 1 - fb) * (e >> 2 ? fc : 1 - fc); if (f < 1e-6) continue; /* the block has no points inside it */ q[0] += m[0] * f; q[1] += m[1] * f; q[2] += m[2] * f; }
    const y = v * h, ex = Math.min(u, 1 - u) * w, ez = Math.min(t, 1 - t) * d, ey = (1 - v) * h, near = (m, n, r) => smooth(clamp(1 - m / r)) * smooth(clamp(1 - n / r)), S = i * 17.3; // edges: worn back, with bites out of them
    const chip = smooth(clamp((n3(q[0] * 2.2 + S, y * 2.6, q[2] * 2.2) - .5) * 5)), edge = Math.max(near(ex, ez, .2), near(ex, ey, .22), near(ez, ey, .22)), in_ = edge * (.045 + chip * .13), l = Math.hypot(q[0], q[2]) || 1; q[0] -= q[0] / l * in_; q[2] -= q[2] / l * in_; if (ey < .22) q[1] -= edge * chip * .12;
    const dent = (n3(q[0] * 3.1 + S, y * 3.4, q[2] * 3.1, 2) - .5) * .07 + (n3(q[0] * 8 + S, y * 9, q[2] * 8, 4) - .5) * .028; q[0] += nm.getX(k) * dent; q[1] += nm.getY(k) * dent; q[2] += nm.getZ(k) * dent; p.setXYZ(k, ...q);
    const side = Math.abs(nm.getX(k)) > .5, lid = Math.abs(nm.getY(k)) > .5; uv.setXY(k, ((side ? q[2] : q[0]) + (side ? 7.3 : 0) + S) / 2.3, ((lid ? q[2] : y) + i * .37) / 2.3);
    // stains: earth splashed up the foot, rust running from the iron, soot-dark hollows, pale worn edges and bleached tops
    const run = n3(q[0] * 9 + S, 1, q[2] * 9), low = smooth(clamp(1 - y / (.55 + run * .5))), pale = edge * (1 - chip) * .3 + smooth(clamp(1 - ey / .5)) * .16; let rust = 0; for (const at of bands) { const D = at - y; if (D > -.08) rust = Math.max(rust, smooth(clamp(1 - Math.max(0, D) / (.25 + run * 1.1))) * smooth(clamp((run - .3) * 3))); }
    const tone = (.8 + n3(q[0] * 1.3 + S, y * 1.1, q[2] * 1.3, 6) * .4 + pale) * (1 - clamp(-dent * 7, 0, .3)), C = [tone, tone, tone], mix = (r, g_, b_, f) => { C[0] = lerp(C[0], r, f); C[1] = lerp(C[1], g_, f); C[2] = lerp(C[2], b_, f); }; mix(.42, .33, .25, low * .7); mix(.5, .24, .12, rust * .5); col.set(C, k * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); box.dispose(); return g;
}
