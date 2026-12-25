// Finer static models: Skarn's face, proper skulls, gnarled dead trees. Everything is merged per material to stay cheap.
import * as T from 'three';
import { V, rnd, lerp, clamp } from './rig.js';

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
export function makeSkull(seed = 0) {
  skullMats ||= { bone: new T.MeshStandardMaterial({ color: 0xe0d5b8, roughness: .6 }), old: new T.MeshStandardMaterial({ color: 0xb8a67f, roughness: .75 }), pit: new T.MeshStandardMaterial({ color: 0x120c08, roughness: 1 }) };
  const { bone, old, pit } = skullMats, g = new T.Group(), side = f => { f(1); f(-1); };
  put(g, sph(.078, 14, 10), bone, 0, .012, -.012, 0, 0, 0, [.94, .92, 1.14]); put(g, sph(.05, 10, 7), bone, 0, -.02, .03, 0, 0, 0, [1.12, .9, .9]); // braincase, face mass
  side(s => {
    put(g, sph(.0225, 9, 7), pit, s * .03, -.004, .064, 0, s * .25, 0, [1, .92, .8]); put(g, new T.TorusGeometry(.0245, .0065, 5, 12), bone, s * .03, -.004, .066, 0, s * .3, 0, [1, .95, 1]); // socket and rim
    rod(g, V(s * .052, .02, .05), V(s * .008, .017, .078), .009, .011, bone); // brow ridge
    rod(g, V(s * .046, -.026, .062), V(s * .07, -.018, .01), .0085, .006, bone); put(g, sph(.0125, 7, 5), bone, s * .045, -.03, .062); put(g, sph(.024, 8, 6), pit, s * .066, -.006, .025, 0, 0, 0, [.25, .9, .9]); // cheekbone, temple hollow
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
export function detailFace(H, J, { hide, muzzle, gum, bone, eyes }) {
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
    const L = [V(s * .05, -.012, .585), V(s * .088, .002, .52), V(s * .104, .004, .44), V(s * .126, -.004, .35), V(s * .148, -.03, .26)]; for (let i = 0; i < 4; i++) { rod(g, L[i], L[i + 1], .016, .017, lip, 6); rod(g, L[i].clone().add(V(-s * .012, -.018, 0)), L[i + 1].clone().add(V(-s * .012, -.018, 0)), .014, .015, gum, 6); }
    put(g, cone(.0125, .05), bone, s * .018, -.035, .583, Math.PI - .1); put(g, cone(.012, .045), bone, s * .043, -.034, .57, Math.PI - .1); for (let i = 0; i < 3; i++) put(g, cone(.02, .045, 4), bone, s * (.112 + i * .008), -.035, .33 - i * .042, Math.PI, .4);
    for (let i = 0; i < 6; i++) { const y = .055 - (i % 3) * .024, z = .5 - (i / 3 | 0) * .055; put(g, sph(.0065, 5, 4), dark, s * .098, y, z); const a = V(s * .098, y, z); rod(g, a, a.clone().add(V(s * (.15 + .03 * (i % 2)), .03 - (i % 3) * .035, -.07)), .0034, .0008, wire, 3); } // whiskers
    const K = [V(s * .052, .012, .325), V(s * .07, .012, .22), V(s * .074, .016, .1), V(s * .07, .03, .01)]; for (let i = 0; i < 3; i++) { rod(j, K[i], K[i + 1], .015, .016, lip, 6); rod(j, K[i].clone().add(V(-s * .012, .008, 0)), K[i + 1].clone().add(V(-s * .012, .008, 0)), .0125, .0125, gum, 6); }
    put(j, cone(.01, .036), bone, s * .014, .022, .335); put(j, cone(.01, .034), bone, s * .036, .022, .328); for (let i = 0; i < 2; i++) put(j, cone(.018, .04, 4), bone, s * .062, .034, .08 - i * .04, 0, .4);
  }
  rod(g, V(0, .055, .645), V(0, .0, .61), .005, .004, dark, 4); rod(g, V(0, .16, .27), V(0, .098, .56), .028, .018, muzzle, 6); // split nose, bridge
  put(j, sph(.045), tongue, 0, .012, .1, 0, 0, 0, [1, .42, 1.7]); put(j, sph(.04), tongue, .004, .016, .19, .1, 0, 0, [1, .38, 1.7]); put(j, sph(.032), tongue, .012, .008, .28, .35, 0, -.1, [1, .36, 1.5]); rod(j, V(0, .031, .06), V(.012, .021, .3), .004, .003, gum, 4); put(j, sph(.05), muzzle, 0, -.055, .3, 0, 0, 0, [1.1, .6, .9]);
  put(g, new T.TorusGeometry(.032, .006, 6, 14), gold, .262, .37, .0, .2, .9, 0); put(g, new T.TorusGeometry(.024, .005, 6, 12), gold, .235, .31, .01, .2, .9, 0); // rings through the good ear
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
  const grow = (p, dir, len, r, d) => {
    const n = d > 2 ? 9 : d > 1 ? 6 : 4, pts = [p.clone()], rad = [r], dirn = dir.clone(), q = p.clone(), snapped = d > 0 && d < 4 && R() < .16; const end = snapped ? .72 : d ? .42 : .12;
    for (let i = 1; i <= n; i++) { dirn.add(V(R(-1, 1), R(-.7, .8), R(-1, 1)).multiplyScalar(d > 3 ? .17 : .3)).normalize(); if (d < 3) dirn.y += .03; q.addScaledVector(dirn, len / n); pts.push(q.clone()); rad.push(r * lerp(1, end, i / n)); }
    tube(pts, rad, d > 3 ? 10 : d > 2 ? 7 : d > 1 ? 5 : 3, d > 3 ? .15 : d > 2 ? .12 : .05, 1.1);
    if (snapped) { for (let k = 0; k < 4; k++) { const e = q.clone().add(V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(r * .35)); tube([e, e.clone().addScaledVector(dirn, r * R(1, 3.2))], [r * .24, .004], 3, 0, 1.9); } return; } // torn, pale splinters
    if (!d) return; const kids = d > 3 ? 5 : d > 2 ? 4 : 3 + (fine ? 1 : 0);
    for (let i = 0; i < kids; i++) { const u = i === kids - 1 ? 1 : R(.38, .95), k = Math.min(n, Math.round(u * n)), a = R(6.28), s = R(.55, 1.15), side = V(Math.cos(a), R(-.1, .55), Math.sin(a)), v = dirn.clone().multiplyScalar(1 - s * .45).addScaledVector(side, s).normalize(); grow(pts[k], v, len * R(.48, .74), rad[k] * R(.5, .72), d - 1); if (d > 2 && R() < .6) blob(pts[k], [rad[k] * 1.12, rad[k] * .85, rad[k] * 1.12]); }
  };
  const H = R(2.8, 4.4), r = R(.3, .44), lean = V(R(-.22, .22), 1, R(-.22, .22)).normalize(); grow(V(0, .1, 0), lean, H, r, fine ? 4 : 4);
  const N = 6; for (let i = 0; i < N; i++) { const a = i / N * 6.28 + R(-.35, .35), L = R(.9, 2), P = []; for (let k = 0; k <= 6; k++) { const u = k / 6, w = a + Math.sin(u * 4 + i) * .22; P.push(V(Math.cos(w) * u * L, lerp(.62, -.06, Math.pow(u, .55)) + Math.sin(u * 9 + i) * .05 * (1 - u), Math.sin(w) * u * L)); } tube(P, P.map((_, k) => r * lerp(.62, .1, k / 6)), 6, .1, .95); } // roots clawing over the ground
  const ha = R(6.28), hp = lean.clone().multiplyScalar(H * .34).add(V(Math.cos(ha) * r * .78, .1, Math.sin(ha) * r * .78)); blob(hp, [r * .42, r * .72, r * .42], true); // hollow
  for (let i = 0; i < 4; i++) { const u = R(.15, .8), a = R(6.28); blob(lean.clone().multiplyScalar(H * u).add(V(Math.cos(a) * r * .8 * (1 - u * .4), .1, Math.sin(a) * r * .8 * (1 - u * .4))), [r * .26, r * .22, r * .26]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- knight's armour; metal pieces dent, scratch and come loose like the plates they sit on ----------
export function detailKnight(rig, { steel, dark, cloth, leather, mail, sword, shield, plume }) {
  const gold = new T.MeshStandardMaterial({ color: 0xa8843c, metalness: .85, roughness: .38 }), S = (o, f) => { const g = new T.Group(); f(g); const b = bake(g), kids = [...b.children]; o.add(...kids); return kids; };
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
  // cuirass: collar, keel, arm-hole rims, waist lames, sword belt
  S(rig.chest, g => {
    ring(g, .112, .014, steel, .385, 1.05, .95); ring(g, .125, .008, gold, .362, 1.1, .98); rod(g, V(0, .32, .182), V(0, .03, .152), .013, .008, steel, 5);
    for (const s of [1, -1]) { put(g, new T.TorusGeometry(.082, .01, 5, 14), gold, s * .2, .3, 0, 0, Math.PI / 2, 0, [1, 1.08, 1]); for (let i = 0; i < 4; i++) rivet(g, s * .06, .1 + i * .058, .166 + Math.sin(i * .9) * .013, .007); rod(g, V(s * .1, .345, .1), V(s * .11, .35, -.12), .017, .017, leather, 5); put(g, box(.036, .03, .012), gold, s * .105, .352, .096, .3); for (let i = 0; i < 2; i++) put(g, box(.028, .02, .1), leather, s * .192, .08 + i * .1, 0); }
    for (let i = 0; i < 3; i++) band(g, .177 - i * .004, .19 - i * .002, .044, shell, .035 - i * .032, 0, 6.2832, 1.07, .84);
    // baldric laid on the actual curve of the cuirass, front and back
    const on = (a, y, o = .012) => { const c = .165 + .05 * clamp(y / .32), q = clamp(1 - ((y - .27) / .124) ** 2), b = .2 * Math.sqrt(q); return V(Math.sin(a) * (Math.max(c * 1.08, b * 1.15) + o), y, Math.cos(a) * (Math.max(c * .8, b * .85) + o)); };
    for (const back of [0, 1]) { let p = null; for (let k = 0; k <= 12; k++) { const u = k / 12, a = lerp(1.15, -1.2, u), n = on(back ? Math.PI - a : a, lerp(.35, .03, u)); if (p) rod(g, p, n, .0155, .0155, leather, 6); p = n; } }
    { const q = on(.1, .2, .024), m = put(g, box(.042, .036, .014), gold, q.x, q.y, q.z, 0, .1, -.7); m.castShadow = true; }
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
    S(f.th, g => { ring(g, .099, .007, gold, .08); ring(g, .083, .006, leather, .3); rod(g, V(0, .09, .096), V(0, .31, .078), .012, .008, steel, 5); for (let i = 0; i < 2; i++) band(g, .083 - i * .003, .09 - i * .003, .034, shell, .35 + i * .03, -1.3, 2.6); for (const y of [.12, .27]) rivet(g, s * .09, y, .03, .008); });
    S(f.sh, g => { put(g, new T.CylinderGeometry(.056, .066, .014, 7), steel, s * .066, 0, .012, 0, 0, Math.PI / 2); rivet(g, s * .078, 0, .012, .012); put(g, cone(.022, .045, 6), steel, 0, .004, .085, 1.6); for (let i = 0; i < 2; i++) band(g, .078 - i * .004, .073 - i * .004, .034, shell, .06 + i * .03, -1.4, 2.8); rod(g, V(0, .1, .066), V(0, .37, .05), .012, .007, steel, 5); ring(g, .056, .006, gold, .365); for (const y of [.16, .27]) { ring(g, .063 - (y - .16) * .1, .006, leather, y); put(g, box(.02, .018, .01), gold, s * .062, y, -.018, 0, s * 1.3); } });
    S(f.ft, g => { for (let i = 0; i < 4; i++) band(g, .067 - i * .006, .071 - i * .006, .05, shell, .035, -Math.PI / 2, Math.PI, 1, 1, 0).position.set(0, .026 - i * .003, .03 + i * .038), g.children[g.children.length - 1].rotation.set(-Math.PI / 2 + .1, 0, 0); put(g, cone(.042, .09, 7), steel, 0, .032, .215, Math.PI / 2 + .1, 0, 0, [1, 1, .6]); put(g, box(.104, .014, .24), dark, 0, .006, .05); ring(g, .056, .007, gold, .088, 1, 1, 0, -.01); rod(g, V(0, .06, -.05), V(0, .072, -.105), .006, .004, gold, 4); put(g, cone(.016, .03, 5), gold, 0, .074, -.115, -1.5); });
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
