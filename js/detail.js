// Finer static models: Skarn's face, proper skulls, gnarled dead trees. Everything is merged per material to stay cheap.
import * as T from 'three';
import { V, rnd, lerp, clamp } from './rig.js';
import { skin, crest, EDGE, hoop } from './cuirass.js';

// Collapse a group of meshes into one mesh per material
export function bake(group) {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), by = new Map(), m4 = new T.Matrix4();
  group.traverse(m => { if (!m.isMesh) return; const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld)); if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(g); });
  const out = new T.Group(); for (const [mat, gs] of by) { const g = new T.BufferGeometry(); for (const k of ['position', 'normal']) { const n = gs.reduce((s, x) => s + x.attributes[k].array.length, 0), a = new Float32Array(n); let o = 0; for (const x of gs) { a.set(x.attributes[k].array, o); o += x.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(a, 3)); } const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.noCut = true; out.add(m); }
  return out;
}
const put = (p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); if (s) q.scale.set(...s); p.add(q); return q; };
const sph = (r, a = 10, b = 7) => new T.SphereGeometry(r, a, b), cone = (r, h, n = 6) => new T.ConeGeometry(r, h, n), box = (x, y, z) => new T.BoxGeometry(x, y, z);
const rod = (p, a, b, r0, r1, m, n = 5) => { const d = V().subVectors(b, a), g = new T.CylinderGeometry(r1, r0, d.length(), n), q = new T.Mesh(g, m); q.position.addVectors(a, b).multiplyScalar(.5); q.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); p.add(q); return q; };

// ---------- skull, about .17 tall, facing +Z ----------
let skullMats;
export function makeSkull(seed = 0, fine = 1) { // fine: rounder, for close-ups
  const ball = (r, a = 10, b = 7) => sph(r, a * fine | 0, b * fine | 0);
  skullMats ||= { bone: new T.MeshStandardMaterial({ color: 0xe0d5b8, roughness: .6 }), old: new T.MeshStandardMaterial({ color: 0xb8a67f, roughness: .75 }), pit: new T.MeshStandardMaterial({ color: 0x120c08, roughness: 1 }) };
  const { bone, old, pit } = skullMats, g = new T.Group(), side = f => { f(1); f(-1); };
  put(g, ball(.078, 14, 10), bone, 0, .012, -.012, 0, 0, 0, [.94, .92, 1.14]); put(g, ball(.05, 10, 7), bone, 0, -.02, .03, 0, 0, 0, [1.12, .9, .9]); // braincase, face mass
  side(s => {
    put(g, ball(.0225, 9, 7), pit, s * .03, -.004, .064, 0, s * .25, 0, [1, .92, .8]); put(g, new T.TorusGeometry(.0245, .0065, 5, 12), bone, s * .03, -.004, .066, 0, s * .3, 0, [1, .95, 1]); // socket and rim
    rod(g, V(s * .052, .02, .05), V(s * .008, .017, .078), .009, .011, bone); // brow ridge
    rod(g, V(s * .046, -.026, .062), V(s * .07, -.018, .01), .0085, .006, bone); put(g, ball(.0125, 7, 5), bone, s * .045, -.03, .062); put(g, ball(.024, 8, 6), pit, s * .066, -.006, .025, 0, 0, 0, [.25, .9, .9]); // cheekbone, temple hollow
    put(g, cone(.0085, .02, 3), pit, s * .0062, -.03, .079, .15, 0, s * .16); // nose
    rod(g, V(s * .05, -.035, .0), V(s * .043, -.082, .022), .009, .008, old); rod(g, V(s * .043, -.082, .022), V(s * .014, -.092, .062), .0085, .009, old); // jaw
  });
  put(g, box(.05, .026, .036), bone, 0, -.05, .054); put(g, box(.034, .016, .014), old, 0, -.092, .062);
  for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5, z = .074 - u * u * .012; if (i !== (seed * 3) % 7) put(g, box(.0066, .013, .006), bone, u * .021, -.067, z, .05, u * .5); if (i !== (seed * 5 + 2) % 7) put(g, box(.006, .011, .006), old, u * .018, -.082, z - .005, -.1, u * .5); }
  // cracks running over the crown
  for (let c = 0; c < 2; c++) { let a = 1.1 + c * 2.1 + seed, e = .95; const at = () => V(Math.cos(a) * Math.cos(e) * .0745, .012 + Math.sin(e) * .0733, -.012 + Math.sin(a) * Math.cos(e) * .0905); let p = at(); for (let i = 0; i < 6; i++) { a += Math.sin(i * 2.7 + seed + c) * .28 + .08; e -= .13; const q = at(); rod(g, p, q, .0022, .0018, pit, 4); p = q; } }
  return bake(g);
}

// ---------- Skarn's face; H is the neck group (snout along +Z), J the jaw ----------
export function detailFace(H, J, { hide, muzzle, gum, bone, eyes, rings, maw = true }) {
  const M = (color, roughness = .7, o = {}) => new T.MeshStandardMaterial({ color, roughness, ...o }), dark = M(0x0b0707, .35), lip = M(0x1d1210, .4), tongue = M(0x9c3b3f, .3), ridge = M(0x2a1b13, .9), wire = M(0x17100c, .6), gold = M(0xb08a3a, .35, { metalness: .8 }), g = new T.Group(), j = new T.Group();
  for (const s of [1, -1]) {
    // heavy knotted brow over a sunken socket
    put(g, sph(.068), hide, s * .088, .212, .222, .25, s * .3, -s * .42, [1.25, .55, .95]); put(g, sph(.04), hide, s * .15, .205, .2, 0, 0, -s * .3, [1, .7, 1.1]); put(g, sph(.044), ridge, s * .1, .155, .246, 0, s * .2, 0, [1.05, .85, .7]);
    put(g, sph(.041), hide, s * .1, .181, .272, .5, s * .2, -s * .3, [1.1, .42, .9]); put(g, sph(.04), hide, s * .104, .121, .266, -.3, s * .2, s * .15, [1.15, .36, .85]); // lids
    put(g, sph(.07), hide, s * .152, .085, .2, 0, s * .4, -s * .5, [.75, .5, 1.25]); // cheekbone
    for (let i = 0; i < 4; i++) rod(g, V(s * .014, .168 - i * .0145, .3 + i * .06), V(s * (.088 - i * .008), .118 - i * .013, .325 + i * .06), .013, .008, ridge); // snarl wrinkles up the snout
    for (let i = 0; i < 2; i++) rod(g, V(s * (.02 + i * .02), .2, .262), V(s * (.028 + i * .024), .262, .215), .009, .005, ridge); // frown
    put(g, sph(.015), M(0x000000, 1), s * .028, .062, .628, 0, s * .5, 0, [.8, .95, .9]); put(g, new T.TorusGeometry(.022, .008, 5, 10), lip, s * .029, .064, .624, 0, s * .55, 0); // nostril
    // lips drawn back off pink gums
    if (maw) { const L = [V(s * .05, -.012, .585), V(s * .088, .002, .52), V(s * .104, .004, .44), V(s * .126, -.004, .35), V(s * .148, -.03, .26)]; for (let i = 0; i < 4; i++) { rod(g, L[i], L[i + 1], .016, .017, lip, 6); rod(g, L[i].clone().add(V(-s * .012, -.018, 0)), L[i + 1].clone().add(V(-s * .012, -.018, 0)), .014, .015, gum, 6); }
    put(g, cone(.0125, .05), bone, s * .018, -.035, .583, Math.PI - .1); put(g, cone(.012, .045), bone, s * .043, -.034, .57, Math.PI - .1); for (let i = 0; i < 3; i++) put(g, cone(.02, .045, 4), bone, s * (.112 + i * .008), -.035, .33 - i * .042, Math.PI, .4); }
    for (let i = 0; i < 6; i++) { const y = .055 - (i % 3) * .024, z = .5 - (i / 3 | 0) * .055; put(g, sph(.0065, 5, 4), dark, s * .098, y, z); const a = V(s * .098, y, z); rod(g, a, a.clone().add(V(s * (.15 + .03 * (i % 2)), .03 - (i % 3) * .035, -.07)), .0034, .0008, wire, 3); } // whiskers
    if (maw) { const K = [V(s * .052, .012, .325), V(s * .07, .012, .22), V(s * .074, .016, .1), V(s * .07, .03, .01)]; for (let i = 0; i < 3; i++) { rod(j, K[i], K[i + 1], .015, .016, lip, 6); rod(j, K[i].clone().add(V(-s * .012, .008, 0)), K[i + 1].clone().add(V(-s * .012, .008, 0)), .0125, .0125, gum, 6); }
    put(j, cone(.01, .036), bone, s * .014, .022, .335); put(j, cone(.01, .034), bone, s * .036, .022, .328); for (let i = 0; i < 2; i++) put(j, cone(.018, .04, 4), bone, s * .062, .034, .08 - i * .04, 0, .4); }
  }
  rod(g, V(0, .055, .645), V(0, .0, .61), .005, .004, dark, 4); rod(g, V(0, .16, .27), V(0, .098, .56), .028, .018, muzzle, 6); // split nose, bridge
  if (maw) { put(j, sph(.045), tongue, 0, .012, .1, 0, 0, 0, [1, .42, 1.7]); put(j, sph(.04), tongue, .004, .016, .19, .1, 0, 0, [1, .38, 1.7]); put(j, sph(.032), tongue, .012, .008, .28, .35, 0, -.1, [1, .36, 1.5]); rod(j, V(0, .031, .06), V(.012, .021, .3), .004, .003, gum, 4); put(j, sph(.05), muzzle, 0, -.055, .3, 0, 0, 0, [1.1, .6, .9]); }
  if (rings !== false) put(g, new T.TorusGeometry(.032, .006, 6, 14), gold, .262, .37, .0, .2, .9, 0); if (rings !== false) put(g, new T.TorusGeometry(.024, .005, 6, 12), gold, .235, .31, .01, .2, .9, 0); // rings through the good ear
  H.add(bake(g)); J.add(bake(j));
  for (const e of eyes) { const p = new T.Mesh(sph(.017, 8, 6), new T.MeshBasicMaterial({ color: 0x090403 })); p.position.set(0, 0, .024); p.scale.set(.34, 1, .72); e.add(p); } // slit pupils hide with the eye when it is lost
}

// ---------- dead trees: one merged, vertex-coloured mesh each ----------
export function makeTree(R, mat, fine) {
  const pos = [], col = [], ix = [], C = new T.Color();
  const tube = (pts, rad, seg, ridge, tone) => { // swept bark tube
    const base = pos.length / 3, up = V(.3, .1, .95), t = V(), x = V(), y = V(), ph = R(6.28);
    pts.forEach((p, i) => { t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(); x.crossVectors(up, t); if (x.lengthSq() < .01) x.set(1, 0, 0); x.normalize(); y.crossVectors(t, x); up.copy(y);
      for (let k = 0; k < seg; k++) { const a = k / seg * 6.2832, g = Math.sin(a * 3 + ph + i * .55) * .5 + Math.sin(a * 5 - ph + i * .3) * .5, r = rad[i] * (1 + g * ridge); pos.push(p.x + (x.x * Math.cos(a) + y.x * Math.sin(a)) * r, p.y + (x.y * Math.cos(a) + y.y * Math.sin(a)) * r, p.z + (x.z * Math.cos(a) + y.z * Math.sin(a)) * r); const v = tone * (.72 + g * .34 + R(-.08, .08)); C.setRGB(.105 * v, .082 * v, .068 * v); col.push(C.r, C.g, C.b); } });
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * seg + k, b = base + i * seg + (k + 1) % seg; ix.push(a, b, a + seg, b, b + seg, a + seg); }
    const tip = pos.length / 3, e = pts[pts.length - 1]; pos.push(e.x, e.y, e.z); col.push(.09, .07, .055); for (let k = 0; k < seg; k++) ix.push(base + (pts.length - 1) * seg + k, base + (pts.length - 1) * seg + (k + 1) % seg, tip);
  };
  const blob = (p, r, dark) => { const g = new T.IcosahedronGeometry(1, 1), a = g.attributes.position, b = pos.length / 3; for (let i = 0; i < a.count; i++) { pos.push(p.x + a.getX(i) * r[0], p.y + a.getY(i) * r[1], p.z + a.getZ(i) * r[2]); const v = dark ? .12 : R(.75, 1.1); col.push(.105 * v, .082 * v, .068 * v); ix.push(b + i); } };
  let trunk; // wandering centre line, so knots and hollows sit on the bark
  const grow = (p, dir, len, r, d) => {
    const n = d > 2 ? 9 : d > 1 ? 6 : 4, pts = [p.clone()], rad = [r], dirn = dir.clone(), q = p.clone(), snapped = d > 0 && d < 4 && R() < .16; const end = snapped ? .72 : d ? .42 : .12;
    for (let i = 1; i <= n; i++) { dirn.add(V(R(-1, 1), R(-.7, .8), R(-1, 1)).multiplyScalar(d > 3 ? .17 : .3)).normalize(); if (d < 3) dirn.y += .03; q.addScaledVector(dirn, len / n); pts.push(q.clone()); rad.push(r * lerp(1, end, i / n)); }
    trunk ||= { pts, rad };
    tube(pts, rad, d > 3 ? 10 : d > 2 ? 7 : d > 1 ? 5 : 3, d > 3 ? .15 : d > 2 ? .12 : .05, 1.1);
    if (snapped) { for (let k = 0; k < 4; k++) { const e = q.clone().add(V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(r * .35)); tube([e, e.clone().addScaledVector(dirn, r * R(1, 3.2))], [r * .24, .004], 3, 0, 1.9); } return; } // torn, pale splinters
    if (!d) return; const kids = d > 3 ? 5 : d > 2 ? 4 : 3 + (fine ? 1 : 0);
    for (let i = 0; i < kids; i++) { const u = i === kids - 1 ? 1 : R(.38, .95), k = Math.min(n, Math.round(u * n)), a = R(6.28), s = R(.55, 1.15), side = V(Math.cos(a), R(-.1, .55), Math.sin(a)), v = dirn.clone().multiplyScalar(1 - s * .45).addScaledVector(side, s).normalize(); grow(pts[k], v, len * R(.48, .74), rad[k] * R(.5, .72), d - 1); if (d > 2 && R() < .6) blob(pts[k], [rad[k] * 1.12, rad[k] * .85, rad[k] * 1.12]); }
  };
  const H = R(2.8, 4.4), r = R(.3, .44), lean = V(R(-.22, .22), 1, R(-.22, .22)).normalize(); grow(V(0, .1, 0), lean, H, r, fine ? 4 : 4);
  const N = 6; for (let i = 0; i < N; i++) { const a = i / N * 6.28 + R(-.35, .35), L = R(.9, 2), P = []; for (let k = 0; k <= 6; k++) { const u = k / 6, w = a + Math.sin(u * 4 + i) * .22; P.push(V(Math.cos(w) * u * L, lerp(.62, -.06, Math.pow(u, .55)) + Math.sin(u * 9 + i) * .05 * (1 - u), Math.sin(w) * u * L)); } tube(P, P.map((_, k) => r * lerp(.62, .1, k / 6)), 6, .1, .95); } // roots clawing over the ground
  const ha = R(6.28), hp = trunk.pts[3].clone().add(V(Math.cos(ha), 0, Math.sin(ha)).multiplyScalar(trunk.rad[3] * .8)); blob(hp, [r * .42, r * .72, r * .42], true); // hollow
  for (let i = 0; i < 4; i++) { const k = 1 + (R() * 7 | 0), a = R(6.28); blob(trunk.pts[k].clone().add(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(trunk.rad[k] * .82)), [r * .26, r * .22, r * .26]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- knight's armour; metal pieces dent, scratch and come loose like the plates they sit on ----------
export function detailKnight(rig, { steel, dark, cloth, leather, mail, sword, shield, plume }) {
  const gold = new T.MeshStandardMaterial({ color: 0xa8843c, metalness: .85, roughness: .38 }), S = (o, f, k) => { const w = new T.Group(), g = new T.Group(); w.add(g); if (k) g.scale.set(...k); f(g); const b = bake(w), kids = [...b.children]; o.add(...kids); return kids; };
  const ring = (p, r, t, m, y, sx = 1, sz = 1, x = 0, z = 0) => put(p, new T.TorusGeometry(r, t, 6, 20), m, x, y, z, Math.PI / 2, 0, 0, [sx, sz, 1]);
  const band = (p, r1, r0, h, m, y, a0 = 0, a = Math.PI * 2, sx = 1, sz = 1, z = 0) => { const q = put(p, new T.CylinderGeometry(r1, r0, h, 18, 1, true, a0, a), m, 0, y, z, 0, 0, 0, [sx, 1, sz]); return q; }, rivet = (p, x, y, z, r = .0085) => put(p, sph(r, 6, 4), gold, x, y, z);
  const shell = steel.clone(); shell.side = T.DoubleSide; const hideS = leather.clone(); hideS.side = T.DoubleSide;
  // helm: brow band, breaths, hinges, comb, layered neck guard
  S(rig.neck, g => {
    ring(g, .122, .008, gold, .168, 1, 1.02); ring(g, .127, .009, steel, .012); band(g, .124, .131, .035, shell, .19, 0, 6.2832, 1, 1.03);
    for (const s of [1, -1]) { put(g, new T.CylinderGeometry(.02, .02, .016, 10), dark, s * .124, .15, .012, 0, 0, Math.PI / 2); rivet(g, s * .135, .15, .012, .009); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) put(g, sph(.0062, 5, 4), dark, s * (.03 + c * .021), .1 - r * .021, .1235 - c * c * .0062 - .001); for (let i = 0; i < 4; i++) { const a = s * (.9 + i * .5); rivet(g, Math.sin(a) * .131, .19, Math.cos(a) * .134, .006); } put(g, box(.05, .006, .02), dark, s * .055, .122, .103, 0, s * .5); }
    for (let i = 0; i < 3; i++) band(g, .126 + i * .013, .142 + i * .014, .036, shell, -.005 - i * .026, 1.75, 2.78, 1, 1.05, -.004 - i * .006); // lames over the nape
    put(g, new T.TorusGeometry(.118, .012, 6, 16, 2.7), steel, 0, .19, -.004, 0, Math.PI / 2, .22, [1.04, .98, .8]);
  });
  const feathers = S(plume.parent, g => { for (let i = 0; i < 6; i++) { const u = i / 5; put(g, cone(.03 - u * .008, .24 + u * .1, 5), cloth, Math.sin(i * 2.4) * .022, .3 - u * .07, -.1 - u * .15, -1.75 - u * .5, 0, Math.sin(i * 2.4) * .14, [.55, 1, 1.25]); } });
  // cuirass: collar, keel, flutes, arm-hole rims, waist hoops, sword belt, all laid on the steel (cuirass.js)
  S(rig.chest, g => {
    const run = (n, f, r, m, k = 5) => { let p = null; for (let i = 0; i <= n; i++) { const q = f(i / n); if (p) rod(g, p, q, r, r, m, k); p = q; } };
    ring(g, .112, .014, steel, .385, 1.05, .95); ring(g, .125, .008, gold, .362, 1.1, .98); run(8, u => skin(0, lerp(.33, .03, u), .011), .01, steel);
    for (const s of [1, -1]) {
      put(g, new T.TorusGeometry(.082, .01, 5, 14), gold, s * .206, .3, 0, 0, Math.PI / 2, 0, [1, 1.08, 1]); for (let i = 0; i < 4; i++) { const q = skin(s * .38, .1 + i * .055, .001); rivet(g, q.x, q.y, q.z, .007); }
      run(8, u => skin(s * lerp(.75, Math.PI - .75, u), .345, .008), .015, leather); { const q = skin(s * .75, .335, .02); put(g, box(.036, .03, .012), gold, q.x, q.y, q.z, -.7, s * .6); } for (let i = 0; i < 2; i++) put(g, box(.026, .02, .1), leather, s * (skin(Math.PI / 2, .1 + i * .08).x - .006), .1 + i * .08, 0);
      for (const [a0, a1, y1] of [[.13, .3, .3], [.3, .68, .285], [.48, 1.02, .25]]) run(9, u => skin(Math.PI + s * lerp(a0, a1, u), lerp(crest(Math.PI + a0) - .004, y1, u), -.0005), .0038, steel); // flutes fanning up over the shoulder blade
      run(16, u => skin(Math.PI + s * u * (EDGE[1] - Math.PI), crest(Math.PI + s * u * (EDGE[1] - Math.PI)), .009), .0045, gold); for (const u of [.22, .5, .8]) { const a = Math.PI + s * u * (EDGE[1] - Math.PI), q = skin(a, crest(a) - .018, .009); rivet(g, q.x, q.y, q.z, .006); }
    }
    for (let i = 2; i >= 0; i--) put(g, hoop(.05 - i * .034, .004 - i * .034), shell);
    // baldric, front and back
    for (const back of [0, 1]) run(18, u => { const a = lerp(1.45, -1.4, u); return skin(back ? Math.PI - a : a, lerp(.34, .03, u), back ? lerp(.002, .015, clamp(u * 1.8)) : .012); }, back ? .0125 : .0155, leather, 6);
    { const q = skin(.1, .2, .026), m = put(g, box(.042, .036, .014), gold, q.x, q.y, q.z, 0, .1, -.7); m.castShadow = true; }
  });
  // hips: buckle, leather strips, pouches, dagger
  S(rig.hips, g => {
    ring(g, .18, .007, gold, .128); ring(g, .18, .007, gold, .072); put(g, new T.TorusGeometry(.026, .006, 5, 12), gold, 0, .1, .19);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + .22; if (Math.abs(Math.sin(a)) < .3) continue; put(g, box(.05, .17, .011), hideS, Math.sin(a) * .178, -.02, Math.cos(a) * .172, -Math.cos(a) * .12, a, Math.sin(a) * .1); rivet(g, Math.sin(a) * .192, -.085, Math.cos(a) * .186, .007); }
    for (const [a, w] of [[1.95, .062], [-2.0, .05]]) { put(g, box(w, .062, .04), leather, Math.sin(a) * .2, .055, Math.cos(a) * .2, 0, a); put(g, box(w * 1.08, .024, .046), leather, Math.sin(a) * .203, .083, Math.cos(a) * .203, 0, a); rivet(g, Math.sin(a) * .228, .07, Math.cos(a) * .228, .007); }
    rod(g, V(-.215, .08, .03), V(-.245, -.16, -.07), .017, .008, leather, 6); rod(g, V(-.213, .085, .032), V(-.202, .175, .068), .01, .01, dark, 6); put(g, box(.05, .012, .018), gold, -.213, .09, .034, .4); put(g, sph(.013, 7, 5), gold, -.2, .183, .071);
    for (const z of [.176, -.176]) for (const s of [1, -1]) put(g, box(.008, .33, .006), gold, s * .098, -.115, z * (1 + .0), z > 0 ? -.12 : .12);
  });
  rig.side.forEach(f => {
    const s = f.s; // shoulder lames join the plate that can be knocked off
    f.pauldron.push(...S(f.ua, g => { for (let i = 0; i < 3; i++) band(g, .098 - i * .008, .115 - i * .008, .04, shell, .055 + i * .032, s > 0 ? -.5 : Math.PI - .5, 4.1); ring(g, .126, .008, gold, .03, 1, 1); put(g, new T.TorusGeometry(.1, .012, 6, 14, 2.6), steel, s * .02, .02, 0, Math.PI / 2, 0, s > 0 ? -1.3 : 1.85); for (let i = 0; i < 5; i++) { const a = i * 1.25; rivet(g, Math.cos(a) * .127, .03, Math.sin(a) * .127, .007); } }));
    S(f.ua, g => { ring(g, .058, .006, dark, .21); ring(g, .061, .007, leather, .16); });
    S(f.fa, g => { put(g, new T.CylinderGeometry(.052, .062, .014, 10), steel, s * .05, 0, 0, 0, 0, Math.PI / 2); rivet(g, s * .062, 0, 0, .011); put(g, cone(.02, .05, 6), steel, 0, -.02, -.062, -1.9); ring(g, .057, .007, gold, .06); ring(g, .049, .006, leather, .12); ring(g, .047, .006, leather, .19); rod(g, V(0, .06, .05), V(0, .24, .042), .008, .006, steel, 4); band(g, .062, .047, .06, shell, .235); ring(g, .063, .006, gold, .265); });
    S(f.hand, g => { for (let k = 0; k < 4; k++) { const y = -.03 + k * .021; put(g, box(.026, .018, .03), steel, s * .035, y, s > 0 ? -.03 : .03); put(g, sph(.0115, 6, 4), steel, s * .044, y, s > 0 ? -.012 : .012); } put(g, box(.05, .05, .02), steel, s * .01, .012, s > 0 ? -.045 : .045); });
    S(f.th, g => { ring(g, .099, .007, gold, .08); ring(g, .083, .006, leather, .3); rod(g, V(0, .09, .096), V(0, .31, .078), .012, .008, steel, 5); for (let i = 0; i < 2; i++) band(g, .083 - i * .003, .09 - i * .003, .034, shell, .35 + i * .03, -1.3, 2.6); for (const y of [.12, .27]) rivet(g, s * .09, y, .03, .008); }, [1.3, 1, 1.3]);
    S(f.sh, g => { put(g, new T.CylinderGeometry(.056, .066, .014, 7), steel, s * .066, 0, .012, 0, 0, Math.PI / 2); rivet(g, s * .078, 0, .012, .012); put(g, cone(.022, .045, 6), steel, 0, .004, .085, 1.6); for (let i = 0; i < 2; i++) band(g, .078 - i * .004, .073 - i * .004, .034, shell, .06 + i * .03, -1.4, 2.8); rod(g, V(0, .1, .066), V(0, .37, .05), .012, .007, steel, 5); ring(g, .056, .006, gold, .365); put(g, new T.CylinderGeometry(.043, .047, .11, 12), leather, 0, .405, 0); put(g, sph(.049, 12, 8), leather, 0, .45, 0); /* the boot's leather, round the ankle joint, so shin and foot never part */ for (const y of [.16, .27]) { ring(g, .063 - (y - .16) * .1, .006, leather, y); put(g, box(.02, .018, .01), gold, s * .062, y, -.018, 0, s * 1.3); } }, [1.27, 1, 1.32]);
    S(f.ft, g => { for (let i = 0; i < 4; i++) band(g, .067 - i * .006, .071 - i * .006, .05, shell, .035, -Math.PI / 2, Math.PI, 1, 1, 0).position.set(0, .026 - i * .003, .03 + i * .038), g.children[g.children.length - 1].rotation.set(-Math.PI / 2 + .1, 0, 0); put(g, cone(.042, .09, 7), steel, 0, .032, .215, Math.PI / 2 + .1, 0, 0, [1, 1, .6]); put(g, box(.104, .014, .24), dark, 0, .006, .05); ring(g, .056, .007, gold, .088, 1, 1, 0, -.01); rod(g, V(0, .06, -.05), V(0, .072, -.105), .006, .004, gold, 4); put(g, cone(.016, .03, 5), gold, 0, .074, -.115, -1.5); }, [1.24, 1.14, 1.14]);
  });
  // sword: fuller, wrapped grip, flared guard, ringed pommel
  S(sword, g => { for (const x of [1, -1]) put(g, box(.0015, .58, .011), dark, x * .0088, .42, 0); for (let i = 0; i < 8; i++) put(g, new T.TorusGeometry(.0185, .0035, 4, 10), i % 2 ? leather : dark, 0, -.09 + i * .02, 0, Math.PI / 2 + .25); for (const s of [1, -1]) { put(g, sph(.024, 8, 6), gold, 0, .092, s * .122); put(g, cone(.015, .05, 6), dark, 0, .115, s * .118, s * -.35); } put(g, box(.042, .046, .06), gold, 0, .088, 0); put(g, new T.TorusGeometry(.03, .007, 6, 14), gold, 0, -.13, 0, 0, Math.PI / 2); });
  // shield: studded rim, boss ring, trimmed cross, and arm straps on the side the camera sees
  S(shield, g => {
    const zed = (x, y) => .036 - x * x * 1.1 - y * y * .22; for (const s of [1, -1]) for (const [x, y] of [[.08, .325], [.17, .312], [.247, .27], [.252, .17], [.25, .07], [.243, -.04], [.215, -.15], [.165, -.25], [.09, -.345]]) rivet(g, s * x, y, zed(x, y) + .012, .011); rivet(g, 0, -.405, zed(0, .4) + .012, .012); rivet(g, 0, .33, zed(0, .33) + .012, .012);
    put(g, new T.TorusGeometry(.075, .009, 6, 18), gold, 0, .02, .05); for (const [x, y, r] of [[0, .235, 0], [0, -.3, Math.PI], [.175, .06, -Math.PI / 2], [-.175, .06, Math.PI / 2]]) put(g, cone(.026, .05, 4), gold, x, y, zed(x, y) + .014, 0, 0, r, [1, 1, .4]);
    for (const y of [.09, -.06]) { rod(g, V(-.12, y, -.02), V(-.05, y, -.065), .012, .012, leather, 5); rod(g, V(-.05, y, -.065), V(.05, y, -.065), .012, .012, leather, 5); rod(g, V(.05, y, -.065), V(.12, y, -.02), .012, .012, leather, 5); } for (const x of [-.15, 0, .15]) put(g, box(.05, .56 - Math.abs(x) * .9, .008), hideS, x, -.01, -.014 - x * x * 1.1, 0, x * 2); for (const y of [.2, -.2]) put(g, box(.36 - (y < 0 ? .08 : 0), .03, .01), dark, 0, y, -.022 - .02);
  });
  return { feathers };
}

// ---------- weathered bones: giant ribcages on a knobbled spine, and the litter around the ring ----------
class BoneGeo { // vertex-coloured builder; M places whatever is being built
  constructor(R) { this.R = R; this.pos = []; this.col = []; this.ix = []; this.M = new T.Matrix4(); this.tone = 1; }
  vert(p, v, dark = 0) { p = p.clone().applyMatrix4(this.M); this.pos.push(p.x, p.y, p.z); const g = clamp(1 - p.y / .5) * .45, n = Math.sin(p.x * 5.1 + p.z * 3.7) * Math.sin(p.y * 4.3 + p.x * 2.2) * .5 + .5, w = clamp(g + n * .34 + dark); v *= this.tone; this.col.push(lerp(.62, .17, w) * v, lerp(.55, .115, w) * v, lerp(.41, .07, w) * v); } // ivory to earth-stained brown
  sweep(pts, rad, seg = 7, { flat = 1, side = V(0, 0, 1), rough = .06, cap = true, dark = 0 } = {}) {
    const b = this.pos.length / 3, t = V(), x = V(), y = V(), n = pts.length, ph = this.R(6.28);
    pts.forEach((p, i) => { t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize(); x.crossVectors(side, t); if (x.lengthSq() < .01) x.set(1, 0, 0); x.normalize(); y.crossVectors(t, x); for (let k = 0; k < seg; k++) { const a = k / seg * 6.2832, r = rad[i] * (1 + Math.sin(a * 2 + ph + i * .9) * rough); this.vert(p.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r * flat), this.R(.86, 1.08), dark); } });
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = b + i * seg + k, c = b + i * seg + (k + 1) % seg; this.ix.push(a, c, a + seg, c, c + seg, a + seg); }
    if (cap) for (const e of [0, n - 1]) { const q = this.pos.length / 3; this.vert(pts[e], .9, dark); for (let k = 0; k < seg; k++) { const a = b + e * seg + k, c = b + e * seg + (k + 1) % seg; e ? this.ix.push(a, c, q) : this.ix.push(c, a, q); } }
  }
  blob(c, r, dark = 0, q) { const g = new T.IcosahedronGeometry(1, 1), a = g.attributes.position, b = this.pos.length / 3; for (let i = 0; i < a.count; i++) { const p = V(a.getX(i) * r[0], a.getY(i) * r[1], a.getZ(i) * r[2]); if (q) p.applyEuler(q); this.vert(p.add(c), 1, dark); this.ix.push(b + i); } }
  crack(pts, w) { this.tone = .22; this.sweep(pts, pts.map((_, i) => w * (1 - i / pts.length * .7)), 3, { cap: false, dark: .6 }); this.tone = 1; }
  splinter(p, dir, r) { for (let k = 0; k < 4; k++) { const a = k * 1.57 + this.R(.8), o = V(Math.cos(a) * r * .55, Math.sin(a) * r * .55, Math.cos(a + 1) * r * .4).add(p); this.sweep([o, o.clone().addScaledVector(dir, r * this.R(.9, 2.6))], [r * .36, .004], 3, { cap: false }); } this.blob(p, [r * .5, r * .5, r * .5], 1); }
  mesh() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3)); g.setIndex(this.ix); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: T.DoubleSide })); m.castShadow = m.receiveShadow = true; return m; }
}
export function makeRibcage(R, s, skull) { // lies belly-down along local X, spine on top, half sunk in the dust
  const B = new BoneGeo(R), N = 7, gap = .98 * s, H = 2.15 * s, X = k => (k - (N - 1) / 2) * gap;
  // spine: arched over the ribs, tail trailing into the ground, neck dropping to the skull
  const back = u => { const x = lerp(X(0) - 3.1 * s, X(N - 1) + 3.4 * s, u), a = clamp((x - X(0) + .4 * s) / (1.4 * s)), b = clamp((X(N - 1) + .4 * s - x) / (2.6 * s)); return V(x, H * Math.min(a * a * (3 - 2 * a), b * b * (3 - 2 * b)) * (1 - ((x / (N * gap)) ** 2) * .35) - .1 * s, Math.sin(x * .7 / s) * .1 * s); };
  const len = [0]; for (let i = 1; i <= 240; i++) len.push(len[i - 1] + back(i / 240).distanceTo(back((i - 1) / 240))); // even spacing along the curve, not along the ground
  const V_ = 34, seg = len[240] / V_, half = seg * .47; for (let i = 0; i < V_; i++) { const u = len.findIndex(l => l >= (i + .5) * seg) / 240, p = back(u), t = back(Math.min(1, u + .02)).sub(back(Math.max(0, u - .02))).normalize(), k = 1 - Math.abs(u - .45) * 1.15, r = .2 * s * (.5 + k * .55);  const n = V(-t.y, t.x, 0).normalize();
    B.sweep([p.clone().addScaledVector(t, -half), p.clone().addScaledVector(t, -half * .62), p, p.clone().addScaledVector(t, half * .62), p.clone().addScaledVector(t, half)], [r * 1.02, r * .98, r * .74, r * .98, r * 1.02], 8, { flat: .9 }); // waisted drum
    const sp = r * R(2, 2.9) * (.6 + k * .5); if (R() < .87) B.sweep([p.clone().addScaledVector(n, r * .5), p.clone().addScaledVector(n, r * .5 + sp * .6).addScaledVector(t, sp * .22), p.clone().addScaledVector(n, r * .5 + sp).addScaledVector(t, sp * .5)], [r * .42, r * .27, r * .2], 5, { flat: .45, side: t }); else B.splinter(p.clone().addScaledVector(n, r * .9), n, r * .32); // tall back spine
    for (const e of [1, -1]) B.sweep([p.clone().add(V(0, r * .3, e * r * .6)), p.clone().add(V(0, r * .55, e * r * 1.9))], [r * .3, r * .15], 5); }
  // ribs: jointed at the spine, flattened, tapering, some snapped
  for (let k = 0; k < N; k++) for (const e of [1, -1]) {
    const x = X(k), top = back((x - (X(0) - 3.1 * s)) / (X(N - 1) - X(0) + 6.5 * s)), wd = 1.75 * s * (1 - Math.abs(k - 2.6) * .085), w = .125 * s * R(.88, 1.12), cut = R() < .24 ? R(.38, .72) : 1, P = [], Q = [], n = 15; for (let i = 0; i <= n; i++) { const u = i / n * cut, a = u * 1.95; P.push(V(x + (1 - Math.cos(a)) * .3 * s + Math.sin(u * 7 + k) * .025 * s, lerp(top.y + .02 * s, -.35 * s, 1 - Math.cos(Math.min(a, 1.75) * .93)) + Math.sin(a) * .16 * s, e * (Math.sin(a) * wd + .06 * s) + top.z * (1 - u))); Q.push(w * (i ? lerp(1.12, .5, u ** 1.3) : .8)); }
    B.sweep(P, Q, 8, { flat: .56, side: V(1, 0, 0), rough: .05 }); B.blob(P[0], [w * 1.3, w * 1.2, w * 1.3]); B.blob(P[1], [w * 1.15, w * 1.3, w * 1.15]); if (cut < 1) B.splinter(P[n], P[n].clone().sub(P[n - 1]).normalize(), Q[n]);
    if (R() < .7) { const i = 3 + (R() * 6 | 0), C = []; for (let j = 0; j < 5; j++) C.push(P[Math.min(n, i + j)].clone().add(V((j % 2 ? .22 : -.22) * w, .05 * w, e * w * .6))); B.crack(C, .013 * s); }
  }
  if (skull) { // horned beast, chin in the dirt
    const c = back(1).add(V(.75 * s, .5 * s, 0)), K = .62 * s; B.sweep([c.clone().add(V(-K * 1.2, .1 * K, 0)), c.clone().add(V(-K * .7, .2 * K, 0)), c.clone().add(V(0, .22 * K, 0)), c.clone().add(V(K * .8, .02 * K, 0)), c.clone().add(V(K * 1.9, -.28 * K, 0)), c.clone().add(V(K * 2.5, -.42 * K, 0))], [K * .5, K * .88, K * .95, K * .68, K * .42, K * .24], 12, { flat: .82, side: V(0, 1, 0) });
    for (const e of [1, -1]) { B.blob(c.clone().add(V(K * .52, .3 * K, e * K * .62)), [K * .3, K * .25, K * .2], 1); B.sweep([c.clone().add(V(K * .1, .55 * K, e * K * .6)), c.clone().add(V(K * .6, .62 * K, e * K * .7)), c.clone().add(V(K * 1.0, .3 * K, e * K * .56))], [K * .12, K * .15, K * .08], 6); B.sweep([c.clone().add(V(K * .9, -.1 * K, e * K * .52)), c.clone().add(V(K * .2, -.25 * K, e * K * .95)), c.clone().add(V(-K * .6, -.1 * K, e * K * .8))], [K * .1, K * .11, K * .12], 6); B.blob(c.clone().add(V(K * 2.3, -.28 * K, e * K * .13)), [K * .14, K * .07, K * .06], 1);
      const h = []; for (let i = 0; i <= 10; i++) { const u = i / 10, a = u * 2.5; h.push(c.clone().add(V(-K * .6 - Math.sin(a) * K * 1.25, .62 * K + (1 - Math.cos(a)) * K * .75, e * (K * .55 + Math.sin(a * .8) * K * 1.05)))); } B.sweep(h, h.map((_, i) => K * lerp(.27, .035, i / 10) * (i % 2 ? 1.07 : .97)), 8, { dark: .22 });
      for (let i = 0; i < 7; i++) { const x = K * (.75 + i * .25), q = c.clone().add(V(x, -.33 * K - i * .035 * K, e * K * (.5 - i * .055))); B.sweep([q, q.clone().add(V(-.03 * K, -K * (i === 5 ? .42 : R(.16, .25)), 0))], [K * .075, K * .012], 5); } }
    B.crack([V(-.5, .97, .1), V(-.2, 1.08, .22), V(.1, 1.02, .1), V(.35, .93, .24), V(.6, .74, .12)].map(p => p.multiplyScalar(K).add(c)), .02 * s);
  }
  return B.mesh();
}
export function makeBoneLitter(R, spots) { // spots: [x, z, length, yaw]
  const B = new BoneGeo(R), E = new T.Euler(), q = new T.Quaternion();
  for (const [x, z, L, yaw] of spots) {
    const kind = R(), r = L * R(.052, .068); q.setFromEuler(E.set(R(-.05, .05), yaw, R(-.05, .05))); B.M.compose(V(x, r * .9, z), q, V(1, 1, 1));
    if (kind < .62) { // long bone, sometimes snapped to show the hollow
      const snap = R() < .3, end = snap ? R(.45, .7) : 1, n = 9, P = [], Q = [], bend = R(-.05, .05) * L; for (let i = 0; i <= n; i++) { const u = i / n * end; P.push(V((u - .5) * L, Math.sin(u * 3.14) * bend * .3, Math.sin(u * 3.14) * bend)); Q.push(r * (.62 + .55 * Math.pow(Math.abs(u - .5) * 2, 3.2))); } B.sweep(P, Q, 7);
      const knob = (o, d) => { for (const e of [1, -1]) B.blob(o.clone().add(V(d * r * .35, .05 * r, e * r * .68)), [r * .95, r * .92, r * .84]); B.blob(o.clone().add(V(-d * r * .3, r * .2, 0)), [r * .9, r * .75, r * .85]); }; knob(P[0], -1); if (snap) B.splinter(P[n], V(1, 0, 0), Q[n]); else knob(P[n], 1);
      if (R() < .6) B.crack([.3, .4, .48, .57, .66].map((u, i) => V((u * end - .5) * L, r * .68 + Math.sin(u * 3.14) * bend * .3, Math.sin(u * 3.14) * bend + (i % 2 ? .2 : -.15) * r)), r * .1);
    } else if (kind < .82) { const P = [], n = 9; for (let i = 0; i <= n; i++) { const a = i / n * 1.7; P.push(V(Math.sin(a) * L * .62 - L * .3, 0, (1 - Math.cos(a)) * L * .5)); } B.sweep(P, P.map((_, i) => r * lerp(.85, .3, i / n)), 6, { flat: .55 }); B.blob(P[0], [r * 1.05, r * .9, r * 1.05]); } // rib
    else for (let i = 0, m = 2 + (R() * 3 | 0); i < m; i++) { const c = V((i - 1) * r * 2.6 + R(-.4, .4) * r, .1 * r, R(-.7, .7) * r); B.sweep([c.clone().add(V(-r * .7, 0, 0)), c, c.clone().add(V(r * .7, 0, 0))], [r * 1.02, r * .74, r * 1.02], 7); for (const a of [.4, 1.9, 3.3]) B.sweep([c.clone().add(V(0, Math.sin(a) * r * .6, Math.cos(a) * r * .6)), c.clone().add(V(r * .35, Math.max(-.5, Math.sin(a)) * r * 1.75, Math.cos(a) * r * 1.85))], [r * .3, r * .13], 4); } // vertebrae
  }
  return B.mesh();
}

// ---------- giant two-handed axe; the grip is at the origin, haft along +Y, twin blades along Z ----------
export function makeAxe({ dark, leather }) {
  const iron = new T.MeshStandardMaterial({ color: 0x5b5c61, metalness: .8, roughness: .42 }), edge = new T.MeshStandardMaterial({ color: 0xc9cdd0, metalness: .92, roughness: .2 }), wood = new T.MeshStandardMaterial({ color: 0x3c2618, roughness: .85 }), gold = new T.MeshStandardMaterial({ color: 0xa8843c, metalness: .85, roughness: .38 }), g = new T.Group();
  rod(g, V(0, -.72, 0), V(0, .2, .008), .021, .023, wood, 8); rod(g, V(0, .2, .008), V(0, 1.02, 0), .023, .025, wood, 8);
  for (let i = 0; i < 15; i++) put(g, new T.TorusGeometry(.025, .005, 4, 9), leather, 0, -.55 + i * .044 + (i > 6 ? .12 : 0), .003, Math.PI / 2 + .22); for (const y of [-.7, -.22, .3, .5]) put(g, new T.CylinderGeometry(.031, .031, .03, 10), y === -.7 ? iron : gold, 0, y, .002); put(g, cone(.03, .1, 7), iron, 0, -.77, 0, Math.PI);
  for (const s of [1, -1]) { // crescent blade: thick iron body, ground edge, cut-outs hinted by dark roundels
    const sh = (k, w) => { const q = new T.Shape(); q.moveTo(.03, -.1 * k); q.quadraticCurveTo(.16, -.1, .3 * w, -.34 * k); q.quadraticCurveTo(.47 * w, 0, .3 * w, .34 * k); q.quadraticCurveTo(.16, .1, .03, .1 * k); return q; }, ex = (q, d, b) => { const e = new T.ExtrudeGeometry(q, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b * .7, bevelSegments: 1, curveSegments: 14 }); e.translate(0, 0, -d / 2); e.rotateY(-s * Math.PI / 2); return e; };
    put(g, ex(sh(1, 1), .012, .006), edge, 0, .8, 0); put(g, ex(sh(.86, .87), .03, .007), iron, 0, .8, 0); for (const e of [1, -1]) { put(g, sph(.034, 9, 6), dark, e * .018, .8, s * .17, 0, 0, 0, [.35, 1, 1]); rod(g, V(e * .021, .72, s * .06), V(e * .02, .62, s * .22), .006, .003, gold, 4); rod(g, V(e * .021, .88, s * .06), V(e * .02, .98, s * .22), .006, .003, gold, 4); }
  }
  put(g, new T.CylinderGeometry(.046, .046, .25, 10), iron, 0, .8, 0); ring8(g, .05, .68, gold); ring8(g, .05, .92, gold); put(g, cone(.032, .2, 6), iron, 0, 1.1, 0); const out = new T.Group(); out.add(...bake(g).children); return out;
}
const ring8 = (p, r, y, m) => put(p, new T.TorusGeometry(r, .009, 5, 12), m, 0, y, 0, Math.PI / 2);

// ---------- hyenas: blunt snarling muzzle, notched ears, hard muscle, clawed paws; i makes each of the three its own animal ----------
export function detailHyena(i, { body, head, jaw, legs, eyes, hide, dark, bone, gum }) {
  const M = (color, roughness = .8, o = {}) => new T.MeshStandardMaterial({ color, roughness, ...o }), lip = M(0x140d0a, .4), wet = M(0x060404, .25), tongue = M(0x9a3f42, .35), scar = M(0xb08a78, .6), rope = M(0x6b5535, .9), hoop = M(0x8f7436, .4, { metalness: .8 }), S = (o, f) => { const g = new T.Group(); f(g); o.add(...bake(g).children); };
  S(head, g => {
    put(g, sph(.078), dark, 0, -.018, .175, 0, 0, 0, [.82, .66, 1.25]); rod(g, V(0, .05, .1), V(0, .022, .25), .024, .017, dark, 6); put(g, sph(.034), wet, 0, .006, .27, 0, 0, 0, [1.15, .8, .8]); rod(g, V(0, -.008, .294), V(0, -.045, .272), .004, .003, lip, 4); // blunt muzzle, bridge, split nose
    for (const s of [1, -1]) {
      put(g, sph(.0085, 6, 5), M(0, 1), s * .014, .006, .294); put(g, sph(.046), hide, s * .052, .068, .082, .3, 0, -s * .35, [1.2, .5, 1]); put(g, sph(.055), hide, s * .078, -.02, .045, 0, 0, 0, [.7, 1, 1.15]); put(g, sph(.0265), lip, s * .053, .034, .107, 0, 0, 0, [1.05, .95, .7]); // nostril, brow, jaw muscle, eye socket
      const L = [V(s * .026, -.05, .262), V(s * .05, -.052, .215), V(s * .062, -.05, .16), V(s * .076, -.04, .1)]; for (let k = 0; k < 3; k++) { rod(g, L[k], L[k + 1], .0085, .0095, lip, 6); rod(g, L[k].clone().add(V(-s * .007, -.01, 0)), L[k + 1].clone().add(V(-s * .007, -.01, 0)), .008, .0085, gum, 6); } // lips curled off the gums
      for (let k = 0; k < 3; k++) rod(g, V(s * .008, .032 - k * .006, .16 + k * .034), V(s * (.052 - k * .006), .005 - k * .005, .172 + k * .034), .0058, .0035, lip, 4); put(g, cone(.011, .06), bone, s * .03, -.082, .25, Math.PI); for (let k = 0; k < 2; k++) put(g, cone(.014, .03, 4), bone, s * (.056 + k * .006), -.072, .145 - k * .03, Math.PI, .4); // snarl creases, fangs, bone-crushing molars
      for (let k = 0; k < 4; k++) { const a = V(s * .056, -.012 - (k % 2) * .016, .215 - (k >> 1) * .03); rod(g, a, a.clone().add(V(s * .075, .012 - k * .012, -.035)), .0018, .0005, lip, 3); }
      put(g, sph(.043), M(0x5b2b26, .7), s * .087, .122, -.004, .1, s * .2, 0, [.78, 1.1, .3]); put(g, new T.TorusGeometry(.053, .008, 5, 14), hide, s * .085, .122, -.016, 0, s * .15, 0, [1, 1.24, 1]); // cupped ears
      if ((i + (s > 0 ? 0 : 1)) % 2 === 0) for (let k = 0; k <= i; k++) put(g, cone(.015, .045, 4), dark, s * (.128 - k * .013), .15 + k * .028, -.008, 0, 0, s * (1.9 - k * .5)); // old bites out of the edge
    }
    if (i === 1) put(g, new T.TorusGeometry(.02, .0038, 5, 12), hoop, -.13, .1, -.006, 0, .6, 0); if (i === 2) for (let k = 0; k < 3; k++) rod(g, V(.018 + k * .017, .088, .1 - k * .004), V(.052 + k * .02, -.012, .128 - k * .02), .0042, .0024, scar, 4); // ring; claw scars across one eye
  });
  S(jaw, g => { put(g, sph(.042), dark, 0, -.022, .1, 0, 0, 0, [.95, .55, 2.1]); put(g, sph(.027), tongue, .004, .004, .1, .05, 0, 0, [.95, .38, 2.5]); put(g, sph(.019), tongue, i === 1 ? .02 : .006, -.004, .175, .6, 0, 0, [1, .36, 1.7]); for (const s of [1, -1]) { rod(g, V(s * .029, .003, .185), V(s * .037, .006, .03), .0075, .008, gum, 6); put(g, cone(.0105, .048), bone, s * .023, .024, .182); for (let k = 0; k < 2; k++) put(g, cone(.012, .026, 4), bone, s * .034, .018, .095 - k * .03, 0, .4); } });
  S(body, g => {
    for (const s of [1, -1]) { put(g, sph(.115), hide, s * .085, 0, .235, .25, 0, 0, [.72, 1.3, .95]); put(g, sph(.105), hide, s * .085, -.05, -.25, -.3, 0, 0, [.72, 1.25, 1.05]); put(g, sph(.035), hide, s * .06, .125, -.27); for (let k = 0; k < 4; k++) { const z = .1 - k * .062, P = [V(s * .085, .105, z), V(s * .15, .04, z + .012), V(s * .148, -.05, z + .025), V(s * .08, -.125, z + .034)]; for (let j = 0; j < 3; j++) rod(g, P[j], P[j + 1], .0105, .0105, hide, 5); } } // shoulder, haunch, hip bone, lean ribs
    for (let k = 0; k < 9; k++) put(g, sph(.02, 6, 5), hide, 0, .175 - k * .009 + Math.sin(k * .7) * .012, .22 - k * .068); // knuckled spine
    const y = .115, z = .335, ring = (m, r) => put(g, new T.TorusGeometry(.135, r, 6, 18), m, 0, y, z, -.75, 0, 0, [1, 1.12, 1]); if (i === 0) { ring(rope, .013); for (let k = -3; k <= 3; k++) put(g, cone(.0125, .06, 5), bone, Math.sin(k * .36) * .15, y - .105 + Math.abs(k) * .016, z + .115 - Math.abs(k) * .022, 2.6, 0, k * .25); } if (i === 1) { ring(M(0x2f2018, .8), .02); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; put(g, cone(.012, .05, 5), hoop, Math.sin(a) * .165, y + Math.cos(a) * .12, z + Math.cos(a) * .11, Math.cos(a) * -.6, 0, -a); } } // tooth cord, spiked collar
    if (i === 2) for (let k = 0; k < 3; k++) rod(g, V(-.158, .07 - k * .02, -.02 - k * .05), V(-.14, -.05 - k * .012, .05 - k * .05), .006, .003, scar, 4);
  });
  for (const L of legs) {
    const s = L.s, fr = L.z > 0; S(L.up, g => { put(g, sph(.062), hide, 0, .06, 0, 0, 0, 0, [.9, 1.6, 1.15]); put(g, sph(.045), hide, 0, .262, 0); }); S(L.lo, g => { put(g, sph(.034), hide, 0, .05, fr ? -.012 : .014, 0, 0, 0, [.85, 1.9, 1]); rod(g, V(0, .09, fr ? -.03 : -.034), V(0, .25, -.018), .011, .009, dark, 5); put(g, sph(.033), dark, 0, .262, 0); });
    S(L.paw, g => { put(g, sph(.043), dark, 0, .02, .012, 0, 0, 0, [.95, .62, 1.2]); put(g, sph(.032), lip, 0, .004, .01, 0, 0, 0, [1, .3, 1.1]); for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .021, z = k === 1 || k === 2 ? .062 : .05; put(g, sph(.0155, 7, 5), dark, x, .017, z, 0, 0, 0, [.9, .85, 1.35]); put(g, cone(.0062, .034, 5), bone, x * 1.1, .015, z + .029, Math.PI / 2 + .35); } if (fr) put(g, cone(.006, .024, 5), bone, -s * .034, .045, .005, 2.4); });
  }
  for (const e of eyes) { const p = new T.Mesh(sph(.0085, 6, 5), new T.MeshBasicMaterial({ color: 0x080402 })); p.position.z = .0125; p.scale.set(.42, 1, .6); e.add(p); }
}
