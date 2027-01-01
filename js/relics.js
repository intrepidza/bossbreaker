// The stone king beyond Skarn's ring, the bones of the great beasts round it and the dead trees, sculpted in Blender (dev/blender/yard). js/yard.js decides whether they are shown; the first bones and trees are built in detail.js.
// Looks only, and all outside the ring. Until the file has come, or if it never does, the first bones and trees are there and no king stands.
import * as T from 'three';
import { clamp, lerp } from './rig.js';

const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const open = d => ({ p: Float32Array.from(new Int16Array(raw(d.p)), v => v / 32000 * d.k), n: Float32Array.from(new Int8Array(raw(d.n)), v => v / 127), s: new Uint8Array(raw(d.s)), i: new Uint16Array(raw(d.i)) });
const at = (g, k, a, n, u) => g.setAttribute(k, new T.BufferAttribute(a, n, u));
// the king, set down where M says; shade: how open to the sky each point is, and whether the sun finds it
export function carve(d, M) { const q = open(d), g = new T.BufferGeometry(); at(g, 'position', q.p, 3); at(g, 'normal', q.n, 3); at(g, 'shade', q.s, 2, true); at(g, 'laid', new Float32Array(q.p.length / 3), 1); g.setIndex(new T.BufferAttribute(q.i, 1)); return g.applyMatrix4(M); }
// one beast: lie lists its bones, each [which, how it is turned and sized, where, tone]. Ivory on top, brown in the hollows, stained by the earth it lies in. All in one piece, so it is one thing to draw
export function beast(D, lie, scale, lift = () => 0) {
  const parts = D.open ||= D.parts.map(open); let nv = 0, ni = 0; for (const [k] of lie) { nv += parts[k].p.length / 3; ni += parts[k].i.length; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = new Uint32Array(ni), m = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(); let a = 0, b = 0;
  for (const [k, ...r] of lie) { const q = parts[k], n = q.p.length / 3, up = lift(r[9] * scale, r[11] * scale), tone = r[12]; m.set(r[0], r[3], r[6], r[9], r[1], r[4], r[7], r[10], r[2], r[5], r[8], r[11], 0, 0, 0, 1); nm.getNormalMatrix(m); const turned = m.determinant() < 0;
    for (let i = 0; i < n; i++) { const o = (a + i) * 3; v.fromArray(q.p, i * 3).applyMatrix4(m).multiplyScalar(scale); const y = v.y, x = v.x, z = v.z; v.y += up; v.toArray(P, o); v.fromArray(q.n, i * 3).applyMatrix3(nm).normalize().toArray(N, o);
      const open_ = (q.s[i * 2] / 255) ** 1.25, blotch = Math.sin(x * 2.1 + z * 1.7 + r[9] * 5) * Math.sin(y * 2.7 + x * 1.3) * .5 + .5, streak = Math.sin(x * 11 + y * 3 + z * 9) * .5 + .5, w = clamp((1 - open_) * 1.35 + clamp(1 - y / .55) * .42 + blotch * .30 + streak * .09 - .10), t = tone * (.62 + .38 * open_) * (1 + .12 * Math.max(0, N[o + 1])); C[o] = lerp(.47, .13, w) * t; C[o + 1] = lerp(.405, .085, w) * t; C[o + 2] = lerp(.30, .05, w) * t; }
    for (let i = 0; i < q.i.length; i += 3) { I[b++] = a + q.i[i]; I[b++] = a + q.i[i + (turned ? 2 : 1)]; I[b++] = a + q.i[i + (turned ? 1 : 2)]; } a += n; }
  const g = new T.BufferGeometry(); at(g, 'position', P, 3); at(g, 'normal', N, 3); at(g, 'color', C, 3); g.setIndex(new T.BufferAttribute(I, 1)); return g;
}
// small bones strewn along the edge of the ring, in the same places as the first ones: [x, z, length, turned]
export function strew(D, spots) {
  const id = n => D.names.indexOf(n), lie = [], o = new T.Object3D(), h = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }, put = (name, x, y, z, k, rx, ry, rz, i) => { o.rotation.set(rx, ry, rz, 'YXZ'); o.scale.setScalar(k); o.updateMatrix(); const e = o.matrix.elements; lie.push([id(name), e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10], x, y, z, .84 + .2 * h(i, 9)]); };
  spots.forEach(([x, z, L, yaw], i) => { const q = h(i, 1), k = L / 2.05, flat = Math.PI / 2 + (h(i, 2) - .5) * .1;
    if (q < .58) put(q < .17 ? 'long2' : 'long', x, k * .14, z, k, flat, yaw, 0, i); else if (q < .82) put(q < .68 ? 'rib2' : 'rib', x, k * .24, z, k * .95, -flat, yaw, 0, i);
    else for (let n = 2 + (h(i, 4) * 3 | 0); n--;) put(['neck', 'loin', 'tail'][(i + n) % 3], x + (h(i, n + 5) - .5) * .34, .055, z + (h(i, n + 15) - .5) * .34, .13, h(i, n + 25) * 6, yaw + n * 1.9, h(i, n + 35) * 6, i); });
  return beast(D, lie, 1);
}
// hold: where they go (it is there from the start, so the yard can be put away as a whole); king: where he stands; paint: the yard's own stone. lift: the lie of the sand
export async function raise(scene, hold, king, paint, lift) {
  let D; try { D = await fetch('img/yard.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); } catch (e) { console.warn('The stone king and the new bones and trees could not load; the first ones stay.', e); return; }
  const o = new T.Mesh(carve(D.king, king), paint); o.name = 'stone king'; o.frustumCulled = true; hold.add(o);
  const first = scene.children.filter(q => q.name === 'beast'), litter = scene.children.find(q => q.name === 'litter'), B = D.bones, v = new T.Vector3();
  const add = (g, old, name) => { const m = new T.Mesh(g, old.material); m.name = name; m.castShadow = m.receiveShadow = true; m.position.copy(old.position); m.rotation.copy(old.rotation); hold.add(m); scene.remove(old); old.geometry.dispose(); };
  first.forEach((old, i) => { old.rotation.z = 0; old.position.y = 0; old.updateMatrix(); add(beast(B, B.lie[i], old.userData.size, (x, z) => { v.set(x, 0, z).applyMatrix4(old.matrix); return Math.max(0, lift(v.x, v.z)); }), old, 'bones'); });
  if (litter) add(strew(B, litter.userData.spots), litter, 'bones');
  const kinds = D.trees.map(timber), which = [0, , , 0, 3, 1, , , 1, , , 2]; /* which kind stands in each old tree's place; most places are left empty */ scene.children.filter(q => q.name === 'tree').forEach((old, i) => { const k = which[i]; if (k === undefined) { scene.remove(old); old.geometry.dispose(); return; } add(kinds[k], old, 'wood'); const m = hold.children.at(-1); m.scale.setScalar(old.scale.x * .95); if (k === 1) m.rotation.y = -.46 + Math.sin(i * 7.3) * .5; /* the bent ones all lean the way the wind goes */ });
}
// a dead tree: trunk, roots and great limbs as they were sculpted, and the thinner branches drawn out along their lines. Silver where the weather has worn it, black in the furrows
export function timber(d) {
  const q = open(d.wood), P = Array.from(q.p), N = Array.from(q.n), C = [], I = Array.from(q.i), dye = (x, y, z, w, t) => { const m = Math.sin(x * 3.1 + y * 1.3) * Math.sin(z * 2.7 - y * .9) * .5 + .5; w = clamp(w * (.80 + .32 * m)); C.push(lerp(.022, .190, w) * t, lerp(.017, .162, w) * t, lerp(.013, .132, w) * t); };
  for (let i = 0; i < q.p.length; i += 3) { const a = q.s[i / 3 * 2] / 255, low = clamp(1 - q.p[i + 1] / .5); dye(q.p[i], q.p[i + 1], q.p[i + 2], clamp((a - .30) * 1.5) * (.16 + .84 * (q.s[i / 3 * 2 + 1] / 255) ** 1.5), 1 - low * .12); }
  const t = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), v = new T.Vector3(), n = new T.Vector3(), at3 = (L, i, o) => o.set(L[1 + i * 4], L[2 + i * 4], L[3 + i * 4]).multiplyScalar(d.k / 4000), p = new T.Vector3(), p0 = new T.Vector3();
  for (const L of d.lines) { const m = (L.length - 1) / 4, k = L[0] < 3 ? 6 : L[0] < 4 ? 4 : 3; a.set(.3, .1, .95);
    for (let i = 0; i < m; i++) { at3(L, Math.min(i + 1, m - 1), t); at3(L, Math.max(i - 1, 0), p0); t.sub(p0).normalize(); a.addScaledVector(t, -a.dot(t)).normalize(); b.crossVectors(t, a); at3(L, i, p); const r = Math.max(L[4 + i * 4] * .5 / 1000, .0125), base = P.length / 3;
      for (let j = 0; j < k; j++) { const u = j / k * 6.2832 + i * .35, knob = 1 + .16 * Math.sin(i * 2.3 + j * 4.1 + L[1]); n.copy(a).multiplyScalar(Math.cos(u)).addScaledVector(b, Math.sin(u)); v.copy(p).addScaledVector(n, r * (k > 3 ? knob : 1)); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); dye(v.x, v.y, v.z, .20 + .34 * ((i + j) % 2), .95);
        if (i < m - 1) { const e = base + j, f = base + (j + 1) % k; I.push(e, f, e + k, f, f + k, e + k); } } } }
  const g = new T.BufferGeometry(); at(g, 'position', new Float32Array(P), 3); at(g, 'normal', new Float32Array(N), 3); at(g, 'color', new Float32Array(C), 3); g.setIndex(I); return g;
}
