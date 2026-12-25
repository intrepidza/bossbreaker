// The worked-over arena floor: laid over the first, plainer painting (still in models.js). FLOOR picks between them: 'new' or 'old'.
// Every mark is drawn twice, as colour and as height, so joints, chips, cracks and carvings catch the light.
import * as T from 'three';

export const FLOOR = 'new';
export const SCALE = FLOOR === 'new' ? 2 : 1; // the new one is painted at twice the resolution
const HN = 2048, TAU = Math.PI * 2;
let seed = 4711; const R = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); }; // its own dice, so vents, pillars and trees stay where they were
const pick = a => a[R(a.length) | 0];

// x: colour context, in units of a 2048 canvas. S: pixels a metre. C: centre.
export function detailFloor(x, tiles, S, C) {
  const hc = document.createElement('canvas'); hc.width = hc.height = HN; const h = hc.getContext('2d', { willReadFrequently: true }); h.fillStyle = '#5a5a5a'; h.fillRect(0, 0, HN, HN);
  const both = (path, col, hgt, w) => { for (const [k, s] of [[x, col], [h, hgt]]) { if (!s) continue; k.beginPath(); path(k); if (w) { k.lineWidth = w; k.strokeStyle = s; k.stroke(); } else { k.fillStyle = s; k.fill(); } } };
  const at = (r, a) => [C + Math.cos(a) * r * S, C + Math.sin(a) * r * S];
  const shape = (t, m = 0) => k => { const d0 = m / Math.max(t.r0, .4), d1 = m / t.r1; k.arc(C, C, (t.r1 - m) * S, t.a0 + d1, t.a1 - d1); if (t.ring) k.arc(C, C, (t.r0 + m) * S, t.a1 - d0, t.a0 + d0, true); k.closePath(); };
  const walk = (px, py, a, n, step, turn) => { const p = [[px, py]]; for (let i = 0; i < n; i++) { a += R(-turn, turn); px += Math.cos(a) * step * R(.6, 1.3); py += Math.sin(a) * step * R(.6, 1.3); p.push([px, py]); } return p; };
  const line = p => k => p.forEach(([a, b], i) => k[i ? 'lineTo' : 'moveTo'](a, b));
  const crack = (px, py, a, n, w) => { const p = walk(px, py, a, n, 9, .55); both(line(p.map(([u, v]) => [u + .9, v + .9])), 'rgba(196,184,164,.22)', null, w); both(line(p), 'rgba(30,24,19,.62)', 'rgba(20,20,20,.75)', w); if (n > 4) for (let i = R(2) | 0; i < 2; i++) { const q = p[R(2, n) | 0]; crack(q[0], q[1], a + R(.5, 1.1) * (R() < .5 ? 1 : -1), n * .5 | 0, w * .7); } };
  // open ground past the paving: gravel and broken bits
  for (let i = 0; i < 5200; i++) { const [px, py] = at(R(10, 23.6), R(TAU)), s = R(.6, 2.6), v = R(66, 168) | 0; both(k => k.ellipse(px, py, s, s * R(.5, 1), R(3), 0, TAU), `rgba(${v},${v * .93 | 0},${v * .83 | 0},.5)`, `rgba(${v + 30},${v + 30},${v + 30},.5)`); }
  for (const t of tiles) {
    const am = (t.a0 + t.a1) / 2, rm = (t.r0 + t.r1) / 2, [mx, my] = t.ring ? at(rm, am) : [C, C], size = (t.r1 - t.r0) * S, wide = Math.min((t.a1 - t.a0) * rm * S, size * 2), spot = () => [mx + R(-.5, .5) * wide * 1.1, my + R(-.5, .5) * size * 1.3];
    both(shape(t), null, `rgb(${[0, 1, 2].map(() => 172 + (t.tone = t.tone ?? R(-16, 16) | 0)).join()})`); // some slabs sit a little proud
    for (const k of [x, h]) { k.save(); k.beginPath(); shape(t)(k); k.clip(); }
    const warm = R(-1, 1), g = x.createLinearGradient(...at(t.r0, t.a0), ...at(t.r1, t.a1)); g.addColorStop(0, warm > 0 ? `rgba(152,124,88,${warm * .2})` : `rgba(96,104,112,${-warm * .22})`); g.addColorStop(1, R() < .5 ? 'rgba(34,28,24,.17)' : 'rgba(206,194,172,.13)'); x.fillStyle = g; x.fillRect(0, 0, 2048, 2048);
    for (let i = 0; i < 9; i++) { const [px, py] = spot(), r = R(5, 24), q = x.createRadialGradient(px, py, 0, px, py, r), d = R() < .55; q.addColorStop(0, d ? 'rgba(52,43,35,.2)' : 'rgba(194,181,158,.17)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(px - r, py - r, r * 2, r * 2); } // weathering
    const dir = am + pick([0, Math.PI / 2, .8]); for (let i = 0; i < 26; i++) { const [px, py] = spot(), L = R(4, 17); both(k => { k.moveTo(px, py); k.lineTo(px + Math.cos(dir + R(-.12, .12)) * L, py + Math.sin(dir + R(-.12, .12)) * L); }, `rgba(${R() < .5 ? '44,36,30' : '198,186,164'},.15)`, 'rgba(120,120,120,.3)', R(.5, 1.1)); } // mason's tool marks
    for (let i = 0; i < 24; i++) { const [px, py] = spot(), s = R(.5, 1.9); both(k => k.ellipse(px, py, s, s * .8, 0, 0, TAU), 'rgba(38,31,26,.42)', 'rgba(70,70,70,.7)'); } // pits
    for (const k of [x, h]) k.restore();
    // edges worn round: a pale lip inside a dark line
    both(shape(t, .035), 'rgba(202,190,168,.2)', 'rgba(150,150,150,.55)', 1.6); both(shape(t, .0), 'rgba(28,22,18,.55)', 'rgba(38,38,38,.95)', 3.4);
    // knocked-off corners and bitten edges
    for (const [r, a] of [[t.r0, t.a0], [t.r0, t.a1], [t.r1, t.a0], [t.r1, t.a1]]) if (t.ring && R() < .4) { const [px, py] = at(r, a), s = R(4, 12), p = Array.from({ length: 7 }, (_, i) => { const q = i / 7 * TAU; return [px + Math.cos(q) * s * R(.55, 1.2), py + Math.sin(q) * s * R(.55, 1.2)]; }); both(k => { line(p)(k); k.closePath(); }, 'rgba(58,48,39,.8)', 'rgba(74,74,74,.9)'); both(k => { line(p.map(([u, v]) => [u + 1.1, v + 1.1]))(k); k.closePath(); }, 'rgba(188,174,150,.22)', null, .9); }
    if (R() < .42) { const e = R() < .5 ? [t.r0, am] : [rm, t.a0], [px, py] = at(...e); crack(px, py, Math.atan2(my - py, mx - px) + R(-.5, .5), R(5, 12) | 0, R(1, 1.9)); }
    // one ring of old carving, nearly trodden away
    if (t.ring === 3 && R() < .85) { const s = size * .27, u = [Math.cos(am + Math.PI / 2), Math.sin(am + Math.PI / 2)], o = [Math.cos(am), Math.sin(am)], P = (a, b) => [mx + (u[0] * a - o[0] * b) * s, my + (u[1] * a - o[1] * b) * s], cut = pick([[[[-.7, -1], [0, 1], [.7, -1]], [[-.35, 0], [.35, 0]]], [[[0, -1], [0, 1]], [[0, .9], [.75, .3]], [[0, .2], [.75, -.4]]], [[[-.8, .9], [.8, -.9]], [[.8, .9], [-.8, -.9]], [[0, 1], [0, .35]]], [[[-.8, -.8], [-.3, .9]], [[0, -.9], [0, 1]], [[.8, -.8], [.3, .9]]], [[[0, 1], [.8, 0], [0, -1], [-.8, 0], [0, 1]], [[0, .35], [0, -.35]]]]);
      for (const l of cut) { const p = l.map(([a, b]) => P(a, b)); both(line(p.map(([a, b]) => [a + 1.2, b + 1.2])), 'rgba(204,192,168,.24)', null, 2.4); both(line(p), `rgba(36,29,23,${R(.36, .58)})`, 'rgba(46,46,46,.85)', 2.8); } }
    // claw marks: he has fought here before
    if (t.ring > 0 && R() < .1) { const a = R(TAU), n = 4; for (let i = 0; i < n; i++) { const off = (i - n / 2) * 5.5, px = mx + Math.cos(a + 1.57) * off, py = my + Math.sin(a + 1.57) * off, L = R(22, 36), p = [[px - Math.cos(a) * L, py - Math.sin(a) * L], [px + R(-2, 2), py + R(-2, 2)], [px + Math.cos(a) * L, py + Math.sin(a) * L]]; both(line(p.map(([u, v]) => [u + 1.2, v + 1.2])), 'rgba(208,196,174,.3)', null, 1.6); both(line(p), 'rgba(28,22,18,.66)', 'rgba(26,26,26,.9)', 2.1); } }
    // grit and dead moss gathered in the joints
    for (let i = 0; i < 13; i++) { const [px, py] = R() < .5 ? at(R() < .5 ? t.r0 : t.r1, R(t.a0, t.a1)) : at(R(t.r0, t.r1), R() < .5 ? t.a0 : t.a1), s = R(.7, 2.7), moss = R() < .3; both(k => k.ellipse(px + R(-2, 2), py + R(-2, 2), s * (moss ? 1.6 : 1), s, R(3), 0, TAU), moss ? 'rgba(84,82,48,.5)' : `rgba(${R() < .5 ? '150,136,114' : '60,50,41'},.7)`, 'rgba(150,150,150,.6)'); }
  }
  // height to normals
  const src = h.getImageData(0, 0, HN, HN), d = src.data, H = new Uint8Array(HN * HN); for (let i = 0; i < H.length; i++) H[i] = d[i * 4]; const M = HN - 1;
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const o = j * HN + i, nx = (H[j * HN + (i ? i - 1 : 0)] - H[j * HN + (i < M ? i + 1 : M)]) / 90, ny = (H[(j < M ? j + 1 : M) * HN + i] - H[(j ? j - 1 : 0) * HN + i]) / 90, l = 127 / Math.sqrt(nx * nx + ny * ny + 1); d[o * 4] = nx * l + 128; d[o * 4 + 1] = ny * l + 128; d[o * 4 + 2] = l + 128; d[o * 4 + 3] = 255; }
  h.putImageData(src, 0, 0); const normalMap = new T.CanvasTexture(hc); normalMap.anisotropy = 8;
  // fine grain, tiled, for when the camera is close
  const G = 256, gd = new Uint8Array(G * G * 4), f = new Float32Array(G * G), n = (u, v, p) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (m, w) => { const s = Math.sin(((m % p + p) % p) * 127.1 + ((w % p + p) % p) * 311.7 + p) * 43758.5; return s - Math.floor(s); }, e = a * a * (3 - 2 * a), c = b * b * (3 - 2 * b); return (q(i, j) * (1 - e) + q(i + 1, j) * e) * (1 - c) + (q(i, j + 1) * (1 - e) + q(i + 1, j + 1) * e) * c; };
  let mean = 0; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const u = i / G, v = j / G; mean += f[j * G + i] = n(u * 16, v * 16, 16) * .35 + n(u * 48, v * 48, 48) * .35 + n(u * 128, v * 128, 128) * .3; } mean /= G * G;
  f.forEach((v, i) => { gd[i * 4] = gd[i * 4 + 1] = gd[i * 4 + 2] = Math.max(0, Math.min(255, 128 + (v - mean) * 330)); gd[i * 4 + 3] = 255; });
  const grain = new T.DataTexture(gd, G, G); grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.magFilter = T.LinearFilter; grain.minFilter = T.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.anisotropy = 8; grain.needsUpdate = true;
  return { normalMap, grain };
}
