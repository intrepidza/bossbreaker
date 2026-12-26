// The title screen's skull: sculpted from a distance field, then cracked, pitted and stained. Same size and sockets as makeSkull() in detail.js.
import * as T from 'three';

const { abs, sqrt, min, max, sin, cos, exp, PI, floor, hypot } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const ell = (x, y, z, cx, cy, cz, a, b, c) => { x -= cx; y -= cy; z -= cz; const k0 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), k1 = sqrt((x / a / a) ** 2 + (y / b / b) ** 2 + (z / c / c) ** 2); return k1 < 1e-9 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, ax, ay, az, bx, by, bz, r) => { const ux = bx - ax, uy = by - ay, uz = bz - az, t = clamp(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz)); return hypot(x - ax - ux * t, y - ay - uy * t, z - az - uz * t) - r; };
const add = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, cut = (a, b, k) => -add(-a, b, k); // smooth union, smooth subtraction
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k); let n = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) n += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); return n * 2 - 1; };

const HOLE = [.036, .066, .036]; // where an axe once landed
function field(X, y, z) { // mirrored left to right, except the wound
  const x = abs(X); let d = ell(x, y, z, 0, .02, -.018, .071, .068, .09);
  d = add(d, ell(x, y, z, 0, .032, .022, .056, .046, .052), .03); d = add(d, ell(x, y, z, 0, -.026, .034, .044, .044, .042), .022);
  d = cut(d, ell(x, y, z, .084, .002, .034, .019, .034, .036), .022); // temple
  d = add(d, cap(x, y, z, .047, .0135, .056, .012, .0165, .0765, .0078), .012); d = add(d, cap(x, y, z, .05, .012, .053, .0535, -.02, .046, .0062), .011); // brow ridge, outer rim of the socket
  d = add(d, cap(x, y, z, .026, -.032, .07, .052, -.027, .046, .0088), .013); d = add(d, cap(x, y, z, .0095, .012, .076, .015, -.026, .075, .0055), .01); // cheekbone, inner rim
  d = add(d, cap(x, y, z, 0, .012, .075, 0, -.0135, .0875, .0062), .01); d = add(d, ell(x, y, z, 0, -.05, .05, .0305, .024, .031), .014); // nasal bones, upper jaw
  d = cut(d, ell(x, y, z, .051, -.058, .036, .016, .022, .03), .014); // hollow below the cheek
  d = cut(d, ell(x, y + (x - .031) * .18, z, .0305, -.0035, .073, .0198, .0172, .034), .005); d = cut(d, ell(x, y, z, .026, -.006, .045, .009, .009, .022), .008); // socket, and deeper towards the nerve
  d = cut(d, ell(x, y, z, .0056, -.0345, .087, .0062, .0105, .024), .0025); d = cut(d, ell(x, y, z, 0, -.0235, .09, .0046, .0095, .02), .003); d = cut(d, ell(x, y, z, .029, -.0345, .0775, .0022, .0018, .006), .0015); // nose, small nerve hole
  for (let i = 0; i < 5; i++) { const t = .13 + i * .25, a = .0275 * sin(t), c = .051 + .0275 * cos(t); d = add(d, cap(x, y, z, a, -.065, c, a * .97, -.047 - (i === 2 ? .006 : 0), c - .0015, .0034), .0035); } // tooth roots under the bone
  return cut(d, ell(X, y, z, ...HOLE, .0105, .0125, .014), .0025);
}
const O = [0, -.004, -.006]; // everything is seen from in here
function cast(dx, dy, dz) { let t = .17; for (let i = 0; i < 34; i++) { const d = field(O[0] + dx * t, O[1] + dy * t, O[2] + dz * t); if (d < 6e-5) break; t -= d * .92; if (t < .012) return .012; } return t; }
const on = (x, y, z) => { x -= O[0]; y -= O[1]; z -= O[2]; const l = hypot(x, y, z), t = cast(x / l, y / l, z / l); return [O[0] + x / l * t, O[1] + y / l * t, O[2] + z / l * t]; };
// a jagged line across the bone through the given points: [segments, width, depth, darkness]
function line(pts, n, jag, w, depth, dark, seed) { const P = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const u = k / n, j = () => (hash(P.length, seed, P.length * .37 + jag) - .5) * jag * 2, a = pts[i], b = pts[i + 1]; P.push(on(mix(a[0], b[0], u) + j(), mix(a[1], b[1], u) + j(), mix(a[2], b[2], u) + j())); } P.push(on(...pts.at(-1))); return { P, w, depth, dark }; }
const BONE = [.74, .64, .46], DEEP = [.2, .115, .055], VOID = [.012, .007, .005];
const shade = (C, i, k, dark) => { for (let c = 0; c < 3; c++) C[i * 3 + c] = mix(mix(DEEP[c], BONE[c], k), VOID[c], dark); };

function cranium() {
  const R = 210, S = 300, N = R * S + 1, p = new Float32Array(N * 3), col = new Float32Array(N * 3), idx = [], [hx, hy, hz] = HOLE;
  const lines = [
    line([[hx, hy, hz], [.026, .056, .062], [.021, .042, .074], [.026, .03, .08], [.02, .02, .08]], 5, .0022, .0011, .0034, .95, 1), line([[hx, hy, hz], [.056, .058, .03], [.066, .04, .024], [.069, .022, .03]], 5, .0024, .001, .003, .9, 2), line([[hx, hy, hz], [.018, .078, .03], [-.004, .082, .024], [-.02, .08, .034], [-.03, .07, .046]], 5, .0026, .0009, .0028, .9, 3), line([[.021, .042, .074], [.006, .046, .08], [-.004, .04, .082]], 5, .002, .0007, .002, .8, 4), line([[-.03, -.03, .08], [-.036, -.04, .07], [-.03, -.052, .07]], 4, .0016, .0007, .002, .8, 5), // the fracture and its branches, a split cheek
    line([[-.068, .0, .0], [-.066, .036, .004], [-.046, .072, .004], [0, .09, .0], [.046, .072, .004], [.066, .036, .004], [.068, .0, .0]], 13, .0028, .0008, .0013, .6, 6), line([[0, .09, 0], [0, .085, -.04], [0, .05, -.1]], 13, .0026, .0008, .0013, .6, 7), line([[0, .0215, .085], [0, .008, .085], [0, -.012, .09]], 5, .0006, .0006, .001, .5, 8), line([[.012, .012, .085], [0, .0145, .085], [-.012, .012, .085]], 5, .0008, .0006, .001, .5, 9), line([[.03, -.021, .08], [.036, -.036, .07], [.04, -.045, .06]], 6, .001, .0006, .001, .5, 10), // seams between the bones
  ];
  let v = 0; const dirs = new Float32Array(N * 3), dk = new Float32Array(N);
  const vert = (dx, dy, dz) => {
    let t = cast(dx, dy, dz), x = O[0] + dx * t, y = O[1] + dy * t, z = O[2] + dz * t, dark = 0;
    const big = noise(x * 48, y * 48, z * 48), mid = noise(x * 150 + 9, y * 150, z * 150), fine = noise(x * 420, y * 420 + 5, z * 420), pit = max(0, noise(x * 230 + 3, y * 230, z * 230 + 7) - .42); t += big * .0009 + mid * .00035 + fine * .00014 - pit * .0024; dark += pit * .7;
    for (const l of lines) for (let i = 0; i < l.P.length - 1; i++) { const a = l.P[i], b = l.P[i + 1]; if (abs(a[0] - x) > .012 || abs(a[1] - y) > .012 || abs(a[2] - z) > .012) continue; const q = cap(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], 0) / (l.w * (1 - .45 * i / l.P.length)); if (q < 3) { const g = exp(-q * q); dark = max(dark, g * l.dark); dirs[v * 3 + 2] = max(dirs[v * 3 + 2], g * l.depth); } }
    t -= dirs[v * 3 + 2]; const wound = 1 - clamp(ell(x, y, z, hx, hy, hz, .0105, .0125, .014) / .0012), ex = abs(x), sock = clamp((1.12 - ((ex - .0305) / .0205) ** 2 - ((y + (ex - .031) * .18 + .0035) / .0182) ** 2) * 3.2) * clamp((.0835 - ex * .2 - z) / .008), nose = min(ell(abs(x), y, z, .0056, -.0345, .08, .0055, .0095, .02), ell(x, y, z, 0, -.0235, .083, .004, .0085, .016)); dark = max(dark, wound * clamp((.081 - t) * 90) * .97, sock * .985, clamp(-nose / .0028));
    p[v * 3] = O[0] + dx * t; p[v * 3 + 1] = O[1] + dy * t; p[v * 3 + 2] = O[2] + dz * t; dk[v] = clamp(dark); col[v * 3] = big * .5 + mid * .3 + fine * .2; v++;
  };
  vert(0, 0, 1); for (let i = 1; i <= R; i++) { const th = PI * .995 * (i / R) ** 1.22; for (let j = 0; j < S; j++) { const ph = j / S * PI * 2; vert(sin(th) * cos(ph), sin(th) * sin(ph), cos(th)); } }
  const at = (i, j) => 1 + (i - 1) * S + j % S; for (let j = 0; j < S; j++) idx.push(0, at(1, j), at(1, j + 1)); for (let i = 1; i < R; i++) for (let j = 0; j < S; j++) idx.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal.array;
  for (let i = 0; i < N; i++) { const a = i * 3, x = p[a], y = p[a + 1], z = p[a + 2], s = r => clamp(field(x + n[a] * r, y + n[a + 1] * r, z + n[a + 2] * r) / r + .1); const k = clamp((s(.005) * .45 + s(.016) * .55) ** 1.4 * .95 + col[a] * .3); shade(col, i, k, dk[i]); } // grime settles in the hollows
  g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
}
// a tube with an oval section that changes along the way: sec(u) = [half height, half thickness]
function sweep(pts, sec, L = 110, Q = 22) {
  const c = new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q))), p = [], col = new Float32Array((L + 1) * Q * 3), idx = [], tan = new T.Vector3(), out = new T.Vector3(), up = new T.Vector3(), C = new T.Vector3();
  for (let i = 0; i <= L; i++) { const u = i / L; c.getPoint(u, C); c.getTangent(u, tan); out.set(C.x * 1.2, 0, C.z - .0).addScaledVector(tan, -tan.dot(out)).normalize(); up.crossVectors(tan, out).normalize(); const [h, w] = sec(u), end = sqrt(clamp(min(u, 1 - u) * 26)); for (let j = 0; j < Q; j++) { const a = j / Q * PI * 2, x = C.x + (up.x * cos(a) * h + out.x * sin(a) * w) * end, y = C.y + (up.y * cos(a) * h + out.y * sin(a) * w) * end, z = C.z + (up.z * cos(a) * h + out.z * sin(a) * w) * end, big = noise(x * 60, y * 60, z * 60), f = noise(x * 260, y * 260, z * 260), pit = max(0, noise(x * 210, y * 210 + 4, z * 210) - .4), d = big * .0008 + f * .0002 - pit * .002; p.push(x + out.x * sin(a) * d, y + up.y * cos(a) * d, z + out.z * sin(a) * d); shade(col, i * Q + j, clamp(.72 + sin(a) * .25 + big * .22 + f * .1), pit * .6); } }
  for (let i = 0; i < L; i++) for (let j = 0; j < Q; j++) { const a = i * Q + j, b = i * Q + (j + 1) % Q; idx.push(a, b, a + Q, b, b + Q, a + Q); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// one row of teeth along the jaw: centre pair, side pair, canines, then back teeth. dir -1 hangs down, 1 stands up
function teeth(dir, y0, A, B, zc, seed, gone, chip) {
  const W = [.0084, .0068, .0076, .007, .007, .009], H = [.0135, .0118, .0145, .0112, .0106, .0098], out = [];
  for (const s of [1, -1]) { let t = 0; for (let i = 0; i < 6; i++) { const w = W[i] * (dir > 0 ? .82 : 1) * .93, step = () => w / 2 / hypot(A * cos(t), B * sin(t)); t += step(); const tt = t; t += step(); const id = s * (i + 1); if (gone.includes(id)) continue;
    const g = new T.BoxGeometry(1, 1, 1, 7, 9, 5), q = g.attributes.position, col = new Float32Array(q.count * 3), h = H[i] * (chip.includes(id) ? .62 : 1) * (1 + (hash(i, s, seed) - .5) * .14), dep = i > 3 ? .0085 : i > 2 ? .0072 : .0056, yaw = s * Math.atan2(B * sin(tt), A * cos(tt)), tilt = (hash(s, i, seed + 3) - .5) * .13, m = new T.Matrix4().makeRotationFromEuler(new T.Euler(dir * -.06, yaw, tilt)).setPosition(s * A * sin(tt), y0 + dir * h * .42, zc + B * cos(tt)), v = new T.Vector3();
    for (let k = 0; k < q.count; k++) { v.fromBufferAttribute(q, k).multiplyScalar(2); const l = v.length() || 1, m4 = (abs(v.x) ** 4 + abs(v.y) ** 4 + abs(v.z) ** 4) ** .25 || 1, big = max(abs(v.x), abs(v.y), abs(v.z)); v.multiplyScalar(big / m4); const e = v.y * dir, tip = (e + 1) / 2; /* 0 root, 1 biting edge */ let wx = mix(.72, 1, clamp(tip * 1.6)), wz = i < 3 ? mix(1.05, .42, tip) : mix(.9, 1, tip); if (i === 2) wx *= 1 - .45 * clamp((tip - .62) / .38); if (i > 3) v.y += dir * .09 * tip * (cos(v.x * 5) * -.5 + cos(v.z * 5) * -.5); if (chip.includes(id) && tip > .8) v.y += dir * (v.x * .35 - .1); const n = noise(v.x * 2 + i * 7, v.y * 3 + s * 5, v.z * 2 + seed);
      q.setXYZ(k, v.x * .5 * w * wx, v.y * .5 * h, v.z * .5 * dep * wz); const grime = clamp(1 - tip * 1.7) ** 1.3, side = clamp((abs(v.x) - .8) * 3); for (let c = 0; c < 3; c++) col[k * 3 + c] = mix([.86, .77, .56][c], [.25, .13, .05][c], clamp(grime * .85 + side * .45 + n * .16)); }
    g.applyMatrix4(m); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); out.push(g.toNonIndexed()); } }
  return out;
}
function merge(gs) { const o = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const n = gs.reduce((s, g) => s + g.attributes[k].array.length, 0), a = new Float32Array(n); let i = 0; for (const g of gs) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new T.BufferAttribute(a, 3)); } return o; }

export function sculptSkull() {
  const bone = new T.MeshStandardMaterial({ vertexColors: true, roughness: .68 }), enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: .3 }), g = new T.Group(), jaw = new T.Group(), put = (p, geo, m) => { const q = new T.Mesh(geo, m); p.add(q); return q; };
  // black backings just inside the openings, so they read as deep at any angle
  const pit = new T.MeshStandardMaterial({ color: 0x030201, roughness: 1 }), back = (x, y, z, a, b, dir) => { const q = put(g, new T.SphereGeometry(1, 28, 14), pit); q.userData.clean = true; q.scale.set(a, b, .0022); q.position.set(x, y, z); q.lookAt(x + dir[0], y + dir[1], z + dir[2]); };
  for (const s of [1, -1]) { back(s * .0315, -.0035, .0672, .0222, .0196, [s * .22, -.05, 1]); back(s * .0052, -.0335, .0772, .0066, .0112, [s * .1, 0, 1]); }
  { const d = HOLE.map((v, i) => v - O[i]), l = hypot(...d), k = (l - .0045) / l; back(...d.map((v, i) => O[i] + v * k), .0112, .0122, d); }
  put(g, cranium(), bone); for (const s of [1, -1]) put(g, sweep([[s * .05, -.0265, .048], [s * .0625, -.0255, .034], [s * .0695, -.021, .012], [s * .0665, -.016, -.012]], u => [mix(.0062, .0042, u), .0032], 40, 14), bone); // cheek arches stand clear of the temple
  put(g, merge(teeth(-1, -.0645, .0268, .0278, .0515, 1, [-4], [2])), enamel);
  const L = [[.0585, -.022, -.006], [.0575, -.045, -.004], [.0525, -.07, .004], [.044, -.0835, .024], [.0315, -.0905, .049], [.0155, -.095, .068], [0, -.0965, .0735]], all = [...L, ...L.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])];
  put(jaw, sweep(all, u => { const k = abs(u - .5) * 2, ram = clamp((k - .5) / .25), chin = exp(-((k / .13) ** 2)); return [mix(.0118, .0145, ram) * (1 - .45 * clamp((k - .9) / .1)) + chin * .0026, .0056 - ram * .0018 + chin * .0024]; }, 190, 26), bone); put(jaw, merge(teeth(1, -.0855, .0245, .0262, .046, 2, [1, -5], [-3])), enamel);
  jaw.position.set(0, -.022, -.006); jaw.children.forEach(m => m.geometry.translate(0, .022, .006)); jaw.rotation.x = .12; g.add(jaw); g.userData.jaw = jaw; return g; // hangs slightly open
}
