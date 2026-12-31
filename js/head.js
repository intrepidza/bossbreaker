// Skarn's head, sculpted in Blender round the mouth and ears he already had. HEAD picks the look: 'new' (this file) or 'old' (the first one, still built in models.js, detail.js and mouth.js).
// One skin with a jaw in it. His teeth, tongue, lips, drool, whiskers, mane and ears are the old ones, so every move of the mouth works as before. Looks only: nothing he hits with, or is hit by, moves.
// It is fitted once its files have come, on purpose after tape.js has numbered every part of him: put in earlier, it would shift those numbers and old replays would put wounds in the wrong places.
import * as T from 'three';
import { clamp } from './rig.js';
import { fur } from './models.js';
import { Stains } from './blood.js';

export const HEAD = 'new';
const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, I16 = s => Float32Array.from(new Int16Array(raw(s)), v => v / 30000), I8 = s => Float32Array.from(new Int8Array(raw(s)), v => v / 127), U16 = s => new Uint16Array(raw(s)), at = (a, n) => new T.BufferAttribute(a, n);
const geo = d => { const g = new T.BufferGeometry(); g.setAttribute('position', at(I16(d.p), 3)); if (d.n) g.setAttribute('normal', at(I8(d.n), 3)); g.setIndex(at(U16(d.i), 1)); if (!d.n) g.computeVertexNormals(); return g; };
const picture = async (n, srgb) => { const t = await new T.TextureLoader().loadAsync('img/' + n); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; return t; };
const WIRE = 0x17100c; // his whiskers, in detail.js

function fit(B, D, map, normalMap) {
  const H = B.rig.neck, J = B.rig.jaw, before = [...H.children, ...J.children];
  // skin: weight 0 follows the skull, 1 the jaw, and the cheeks are in between. It was sculpted with the mouth part open (bind)
  const g = geo(D.head), w = new Uint8Array(raw(D.head.w)), n = w.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4 + 1] = 1; sw[i * 4] = 1 - w[i] / 255; sw[i * 4 + 1] = w[i] / 255; }
  g.setAttribute('uv', at(Float32Array.from(U16(D.head.uv), v => v / 65535), 2)); g.setAttribute('skinIndex', at(si, 4)); g.setAttribute('skinWeight', at(sw, 4));
  const skin = new T.MeshStandardMaterial({ map, normalMap, roughness: .7 }), hb = new T.Bone(), jb = new T.Bone(); H.add(hb); J.add(jb);
  const bind = new T.Matrix4().makeTranslation(...D.pivot).multiply(new T.Matrix4().makeRotationX(D.bind)), head = new T.SkinnedMesh(g, skin); head.bind(new T.Skeleton([hb, jb], [new T.Matrix4(), bind.invert()]), new T.Matrix4()); head.frustumCulled = false;
  const ng = geo(D.nose); ng.setAttribute('color', at(Float32Array.from(new Uint8Array(raw(D.nose.c)), v => (v / 255) ** 2), 3)); const nose = new T.Mesh(ng, new T.MeshStandardMaterial({ vertexColors: true, roughness: .24 }));
  for (const m of [head, nose]) { m.castShadow = m.receiveShadow = true; m.userData.noCut = true; H.add(m); }
  const coats = [[H, D.fur, 90], [J, D.jawfur, 110]].map(([o, list, k]) => fur(o, { n: list.length, list, lift: 0, color: 0xb8824c, k }));
  for (const m of [skin, ...coats]) { m.emissive = new T.Color(0xff3010); m.emissiveIntensity = 0; B.furMats.push(m); } // glows with the red warning like the rest of him

  // what it takes the place of: skull, neck, brows, lids, snout, nose, the skin of the jaw and the short fur. The empty socket, mane and mouth stay
  const eyes = before.filter(o => o.material === B.eyeMat), ears = new Set(B.ears.map(e => e.e)), old = [];
  for (const o of before) {
    if (eyes.includes(o) || o === B.injury.socket || ears.has(o)) continue;
    if (o.isMesh) { const m = o.material, tip = o.geometry.attributes.tip; if (tip ? tip.array.reduce((a, b) => Math.max(a, b), 0) < .3 : m.vertexColors ? m.roughness > .84 : !m.transparent && m.side !== T.DoubleSide) old.push(o); }
    else if (o.isGroup && !o.children.some(c => c.isGroup)) old.push(...o.children.filter(c => c.isMesh && !c.material.vertexColors && c.material.color.getHex() !== WIRE));
  }
  for (const m of old) m.visible = false;

  // blood lands on it and blades cut it. Cuts are traced on a plain unseen copy, because tracing a skin that bends is slow
  const st = new Stains([...H.children, ...J.children].filter(o => o.isMesh && !before.includes(o))); B.stains.m = B.stains.m.filter(({ m }) => !old.includes(m)).concat(st.m);
  B.wounds.furs = B.wounds.furs.filter(({ m }) => !old.includes(m)).concat(st.m.filter(({ m }) => m.geometry.attributes.tip).map(({ m }) => ({ m, pos: m.geometry.attributes.position.array.slice(), tip: m.geometry.attributes.tip.array.slice() })));
  const trace = new T.Mesh(geo(D.proxy), new T.MeshBasicMaterial({ visible: false })); H.add(trace); B.skins.push(trace.material);

  // eyes: a bright, fibrous iris with a slit. They share the game's eye colour, so they still turn red in a rage and blue at the end
  const eye = new T.SphereGeometry(.034, 40, 40).rotateX(Math.PI / 2), p = eye.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .034, y = p.getY(i) / .034, z = p.getZ(i), r = Math.hypot(x, y), a = Math.atan2(y, x), slit = .105 * Math.max(0, 1 - (y / .55) ** 2); let k = (1.25 + .4 * Math.sin(a * 23 + Math.sin(a * 7) * 2) * Math.min(.7, r)) * (1.35 - .5 * clamp(r / .8)); if (r > .84) k = .12; if (z < 0) k = .03; else if (Math.abs(x) < slit) k = .006; c.set([k, k, k * .9], i * 3); }
  eye.setAttribute('color', at(c, 3)); const iris = new T.MeshBasicMaterial({ vertexColors: true }), wet = new T.MeshStandardMaterial({ color: 0x000000, roughness: .06, transparent: true, opacity: .16, depthWrite: false }); iris.color = B.eyeMat.color;
  for (const e of eyes) { e.children.forEach(q => { q.visible = false; }); e.geometry = eye; e.material = iris; e.add(new T.Mesh(new T.SphereGeometry(.0352, 24, 18), wet)); }
}

// g: the game; R: what draws it, so the head can be made ready while the title is up and the fight does not begin with a hitch. If the files come while he is fighting, the change waits for the next fight; if they never come, he keeps his first head
export async function wearHead(g, R) {
  if (HEAD === 'old') return; const B = g.boss; let D, skin, relief;
  try { [D, skin, relief] = await Promise.all([fetch('img/skarn_head.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), picture('skarn_head_skin.webp', true), picture('skarn_head_relief.webp')]); } catch (e) { console.warn("Skarn's new head could not load; he keeps the old one.", e); return; }
  R?.initTexture(skin); R?.initTexture(relief);
  if (g.mode === 'title') { fit(B, D, skin, relief); R?.compileAsync(B.rig.root, g.cam, g.scene).catch(() => { }); } else B.reset = function () { delete B.reset; fit(B, D, skin, relief); return B.reset(); };
}
