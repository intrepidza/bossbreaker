// Meshes: knight, gnoll, arena. Everything is primitives + generated fur.
import * as T from 'three';
import { Rig, limb, V, rnd, lerp, clamp } from './rig.js';
import { Stains } from './blood.js';
import { wind, swayTree } from './wind.js';
import { makeSkull, detailFace, makeTree, detailKnight, makeRibcage, makeBoneLitter, makeAxe } from './detail.js';
import { ground, cuts, cuttable } from './ground.js';
import { FLOOR, SCALE, detailFloor } from './floor.js';
import { EARS, makeEars } from './ears.js';
import { MOUTH, JAW, makeMouth } from './mouth.js';
import { HANDS, makeHand } from './hands.js';
import { body, back, front } from './cuirass.js';
import { plates, cloth as flapOf, follow } from './hips.js';
import { fist, clench } from './gauntlet.js';
import { helm } from './helm.js';
import { spaulder, settle, BEHIND } from './spaulder.js';
import { KNIGHT, dress, spread } from './regalia.js';
import { PILLAR, stoneMats, dressStone } from './pillar.js';

const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .8, ...o });
function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); if (s) m.scale.set(...s);
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const sph = (r, a = 12, b = 9) => new T.SphereGeometry(r, a, b);
const cyl = (r1, r0, h, n = 10) => new T.CylinderGeometry(r1, r0, h, n);
const box = (x, y, z) => new T.BoxGeometry(x, y, z);

// ---------- knight ----------
export function makeKnight(scene) {
  const rig = new Rig({ pivot: .95, hipH: .93, spine: .2, neckY: .42, neckZ: .01, shW: .225, shY: .32, ua: .3, fa: .29, hipW: .118, th: .45, sh: .45, hockY: .09, hockZ: 0, ankle: true,
    stance: [.165, .15], walk: 1.6, run: 4.6, strideW: 1.35, strideR: 2.7, liftW: .1, liftR: .3, kick: .17, runDuty: .35, lead: .34, heel: .12, stepMin: .3, stepT: .17, flK: 260, flC: 17 }, scene);
  const steel = std(0x9aa0a3, { metalness: .75, roughness: .38 }), dark = std(0x3b3a3d, { metalness: .5, roughness: .55 }), cloth = std(0x7c1a1d, { roughness: .95 }), leather = std(0x4a3426), glove = std(0x35251c), mail = std(0x5c5d61, { metalness: .5, roughness: .65 });
  // hips + skirt
  add(rig.hips, cyl(.172, .182, .22), mail, 0, .03); add(rig.hips, cyl(.175, .175, .055), leather, 0, .1); add(rig.hips, box(.07, .06, .03), steel, 0, .1, .17);
  add(rig.hips, flapOf(1), cloth); add(rig.hips, flapOf(-1), cloth);
  const tassets = plates(rig, steel); // hips.js
  // torso
  add(rig.chest, body(), steel); add(rig.chest, back(), steel); // as many pieces as ever: a saved replay counts them (tape.js, kind)
  { const painted = steel.clone(); painted.vertexColors = true; painted.color.set(0xffffff); painted.side = T.DoubleSide; /* seen from inside at the waist */ add(rig.chest, front(), painted); } add(rig.chest, cyl(.085, .13, .1), mail, 0, .38);
  // helm
  const h = rig.neck; h.add(...helm(steel)); // helm.js
  const plume = add(h, new T.ConeGeometry(.055, .36, 7), cloth, 0, .27, -.19, -2.1); plume.scale.set(.6, 1, 1.2);
  // limbs
  for (const f of rig.side) {
    f.ua.add(limb(.3, .06, .052, mail)); f.fa.add(limb(.27, .055, .043, steel)); add(f.fa, sph(.062), steel);
    f.pauldron = spaulder(f, steel); // spaulder.js
    f.fist = [add(f.hand, fist(f.s).soft, glove)]; // gauntlet.js; its steel goes on in detail.js
    // heavy thighs, a real calf behind the shin, solid ankles
    f.th.add(limb(.45, .122, .09, mail, 12)); add(f.th, cyl(.094, .124, .31, 14), steel, 0, .2, .012); f.sh.add(limb(.4, .084, .062, steel, 12)); add(f.sh, sph(.08, 12, 9), steel, 0, .135, -.03, 0, 0, 0, [.94, 1.7, .86]); add(f.sh, sph(.094, 12, 9), steel, 0, 0, .012);
    for (const p of [f.ua, f.fa, f.th, f.sh]) p.children[0].receiveShadow = true; // limb() only casts: without this the sun lights his arms and legs even in the shade
    add(f.ft, box(.11, .062, .23), steel, 0, .038, .05); add(f.ft, sph(.063), steel, 0, .04, .165, 0, 0, 0, [1, .72, 1.2]); add(f.ft, sph(.066), steel, 0, .06, -.045, 0, 0, 0, [.95, .95, 1]);
  }
  // sword: blade along +Y, edge along Z
  const sword = new T.Group(); rig.side[1].hand.add(sword);
  const sh = new T.Shape([[-.032, 0], [-.026, .82], [0, .96], [.026, .82], [.032, 0]].map(p => new T.Vector2(...p)));
  const bg = new T.ExtrudeGeometry(sh, { depth: .008, bevelEnabled: true, bevelSize: .006, bevelThickness: .004, bevelSegments: 1 }); bg.translate(0, 0, -.004); bg.rotateY(Math.PI / 2);
  const bladeMat = std(0xd5d9da, { metalness: .9, roughness: .22, emissive: 0x1450ff, emissiveIntensity: 0 }); add(sword, bg, bladeMat, 0, .09);
  // charged-sword halo: two soft shells around the blade
  const halo = [[2.1, 1.03, .3], [4, 1.07, .15]].map(([w, l, a]) => { const m = new T.Mesh(bg, new T.MeshBasicMaterial({ color: 0x2f86ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); m.position.y = .07; m.scale.set(w * 1.6, l, w); m.userData.a = a; m.visible = false; sword.add(m); return m; });
  add(sword, box(.035, .035, .24), dark, 0, .085); add(sword, cyl(.017, .017, .2, 8), leather, 0, -.01); add(sword, sph(.03), dark, 0, -.13);
  const flask = add(rig.side[1].hand, sph(.055), std(0x3fdc58, { emissive: 0x22ff48, emissiveIntensity: 1.2 }), 0, .06, 0, 0, 0, 0, [1, 1.25, 1]); add(flask, cyl(.02, .02, .06), leather, 0, .06); flask.visible = false;
  // shield: faces +Z
  const shield = new T.Group(); rig.side[0].hand.add(shield); shield.position.z = .06;
  const ss = new T.Shape(); ss.moveTo(-.25, .3); ss.quadraticCurveTo(0, .37, .25, .3); ss.lineTo(.25, 0); ss.quadraticCurveTo(.2, -.28, 0, -.42); ss.quadraticCurveTo(-.2, -.28, -.25, 0); ss.lineTo(-.25, .3);
  const sg = new T.ExtrudeGeometry(ss, { depth: .02, bevelEnabled: true, bevelSize: .018, bevelThickness: .012, bevelSegments: 2, curveSegments: 8 });
  const p = sg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - p.getX(i) ** 2 * 1.1 - p.getY(i) ** 2 * .22); sg.computeVertexNormals();
  add(shield, sg, steel); const inner = add(shield, sg, cloth, 0, 0, .012, 0, 0, 0, [.84, .86, 1]); inner.castShadow = false;
  add(shield, sph(.065), steel, 0, .02, .05, 0, 0, 0, [1, 1, .55]); add(shield, box(.028, .54, .014), steel, 0, -.03, .044); add(shield, box(.36, .028, .014), steel, 0, .06, .032);
  const tip = new T.Object3D(), hilt = new T.Object3D(); tip.position.y = 1.05; hilt.position.y = .12; sword.add(tip, hilt);
  const { feathers } = detailKnight(rig, { steel, dark, cloth, leather, mail, sword, shield, plume });
  const axe = makeAxe({ dark, leather }), axeTip = new T.Object3D(), axeHilt = new T.Object3D(); axeTip.position.y = 1.12; axeHilt.position.y = .45; axe.add(axeTip, axeHilt); rig.chest.add(axe); axe.traverse(m => { m.userData.noWear = true; });
  const cape = makeCape(scene, rig, cloth, 1, { tend: KNIGHT === 'original' ? null : spread(rig), over: [[rig.hips, 0, -.2, 0, .27], [rig.hips, 0, -.06, 0, .245], [rig.hips, 0, .1, 0, .22], [rig.hips, .15, -.08, -.02, .21], [rig.hips, -.15, -.08, -.02, .21], [rig.hips, .15, .05, -.03, .165], [rig.hips, -.15, .05, -.03, .165]] }); cape.pads = rig.side.flatMap(f => BEHIND.map(([y, r]) => [f, y, r])); const hang = cape.draw; cape.draw = () => { hang(); follow(rig, tassets); settle(rig); clench(rig, axe); }; // the hip plates go with his legs, his shoulders with his arms, his hands with what they hold
  if (KNIGHT !== 'original') { const caps = dress({ rig, axe, sword, shield, cape, bladeMat, halo, plume, feathers }), drawn = cape.draw; cape.draw = () => { drawn(); caps(); }; } // his looks since the Blender pictures (regalia.js)
  return { rig, axe, axeTip, axeHilt, sword, shield, flask, tip, hilt, cape, bladeMat, halo, stains: new Stains([rig.root], cape.mesh, { armour: (sword.traverse(m => { m.userData.noWear = true; }), [rig.root]) }),
    // pieces that come off under repeated hard hits, in order
    loose: [{ at: 2, m: rig.side[1].pauldron }, { at: 3, m: [plume, ...feathers] }, { at: 4, m: [tassets[0]] }, { at: 5, m: rig.side[0].pauldron }, { at: 6, m: [tassets[1]] }] };
}
// over: more round shapes the cloth must lie over, such as the plates and pouches at his hips
// pads: armour on his shoulders the cloth must stay behind, [side of the rig, how far down the arm, how big]. It is moved straight back, not outwards, or it would slide off to one side
// size: how much bigger than the knight its wearer is. o: a different cut of cloth: cols and rows of points, across (width at the shoulders), spread (width further down), long (length), thick (half its thickness in metres), calm (how heavily it hangs)
export function makeCape(scene, rig, mat, size = 1, o = {}) { // verlet cloth pinned to the shoulders
  const W = o.cols || 7, H = o.rows || 9, across = o.across || .42, spread = (o.spread || 1) * 6 / (W - 1), thick = o.thick || 0, air = 1 - (o.calm || 0), rest = .125 * size * (o.long || 1) * 8 / (H - 1), P = [], O = [], g = new T.PlaneGeometry(1, 1, W - 1, H - 1), pos = g.attributes.position;
  const m = new T.Mesh(g, mat.clone()); m.material.side = T.DoubleSide; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; scene.add(m);
  if (thick) { const n = W * H, uv = g.attributes.uv.array, ix = [], two = new T.BufferGeometry(), at = (i, j, s) => s * n + j * W + i; for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = at(i, j, 0), b = at(i + 1, j, 0), c = at(i, j + 1, 0), e = at(i + 1, j + 1, 0); ix.push(a, c, b, b, c, e, a + n, b + n, c + n, b + n, e + n, c + n); } const rim = (a, b) => ix.push(a, b, a + n, b, b + n, a + n); for (let i = 0; i < W - 1; i++) { rim(at(i, H - 1, 0), at(i + 1, H - 1, 0)); rim(at(i + 1, 0, 0), at(i, 0, 0)); } for (let j = 0; j < H - 1; j++) { rim(at(0, j, 0), at(0, j + 1, 0)); rim(at(W - 1, j + 1, 0), at(W - 1, j, 0)); }
    two.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); two.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 6), 3)); two.setAttribute('uv', new T.BufferAttribute(new Float32Array([...uv, ...uv]), 2)); two.setIndex(ix); m.geometry = two; } // heavy cloth: two faces with an edge between them
  const pin = (i, q) => (q.set((i / (W - 1) - .5) * across, .36 - Math.abs(i / (W - 1) - .5) * .06, -.15), o.slip?.(i / (W - 1), q), q.applyMatrix4(rig.chest.matrixWorld)); // slip: where the cloth has come away from the shoulder
  const reset = () => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = P[j * W + i] || (P[j * W + i] = V()); pin(i, v); v.y -= j * rest * .95; v.x -= Math.sin(rig.yaw) * j * .02; v.z -= Math.cos(rig.yaw) * j * .02; (O[j * W + i] || (O[j * W + i] = V())).copy(v); } };
  const d = V(), c = V(), n = V(), inv = new T.Matrix4(); let time = 0; const UNDER = -.215; // gear slung on the back holds the cloth in behind it
  const link = (a, b, L, pa) => { d.subVectors(P[b], P[a]); const l = d.length() || 1e-5, k = (l - L) / l; if (pa) P[b].addScaledVector(d, -k); else { P[a].addScaledVector(d, k * .5); P[b].addScaledVector(d, -k * .5); } };
  return {
    mesh: m, reset, update(h) {
      if (!P.length) reset(); if (h <= 0) return; time += h; const dr = Math.exp(-4.2 * h);
      for (let k = W; k < P.length; k++) { const v = P[k], o = O[k]; d.subVectors(v, o).multiplyScalar(dr); if (d.lengthSq() > .04) d.setLength(.2); o.copy(v); v.add(d); v.y -= (11 + 6 * (1 - air)) * h * h; const row = k / W | 0, u = row / (H - 1), wave = Math.sin(time * 9.5 - row * 1.05 + (k % W) * .35), G = wind.gust * u; // a billow that runs down the cloth, stronger towards the hem
        v.x += (wind.x * 5.4 - wind.z * wave * 8) * (.35 + u) * h * h; v.z += (wind.z * 5.4 + wind.x * wave * 8) * (.35 + u) * h * h; v.y += (1.2 + Math.sin(time * 12.3 - row * 1.4) * 7) * G * h * h; }
      o.tend?.(P, O, h, W, H);
      const cols = [[rig.chest, 0, .2, .0, .235], [rig.chest, 0, .02, 0, .2], [rig.hips, 0, -.05, 0, .215], [rig.side[0].th, 0, .25, 0, .155], [rig.side[1].th, 0, .25, 0, .155], [rig.side[0].sh, 0, .15, 0, .125], [rig.side[1].sh, 0, .15, 0, .125], ...(o.over || [])];
      for (let it = 0; it < 4; it++) {
        for (let i = 0; i < W; i++) pin(i, P[i]);
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (j) link(k - W, k, rest, j === 1); if (i && j) link(k - 1, k, (.07 + j * .006 * 8 / (H - 1)) * size * spread); }
        for (const [o, x, y, z, r0] of cols) { const r = r0 * size + thick; c.set(x, y, z).applyMatrix4(o.matrixWorld); for (let k = W; k < P.length; k++) { n.subVectors(P[k], c); const l = n.length(); if (l < r) P[k].copy(c).addScaledVector(n, r / (l || 1)); } }
        if (this.press) { inv.copy(rig.chest.matrixWorld).invert(); for (let k = W; k < P.length; k++) { c.copy(P[k]).applyMatrix4(inv); if (c.z > UNDER) continue; for (const [x0, y0, x1, y1, r] of this.press) { const ex = x1 - x0, ey = y1 - y0, u = clamp(((c.x - x0) * ex + (c.y - y0) * ey) / (ex * ex + ey * ey)); if (Math.hypot(c.x - x0 - ex * u, c.y - y0 - ey * u) < r) { c.z = UNDER; P[k].copy(c.applyMatrix4(rig.chest.matrixWorld)); break; } } } }
        if (this.pads) { const E = rig.chest.matrixWorld; inv.copy(E).invert(); for (const [f, y, r] of this.pads) { if (!f.pauldron[0].visible) continue; c.set(0, y, 0).applyMatrix4(f.ua.matrixWorld).applyMatrix4(inv); for (let k = W; k < P.length; k++) { d.copy(P[k]).applyMatrix4(inv); if (d.z > c.z) continue; const w = r * r - (d.x - c.x) ** 2 - (d.y - c.y) ** 2, back = c.z - Math.sqrt(Math.max(0, w)); if (w <= 0 || d.z <= back) continue; n.set(0, 0, back - d.z).transformDirection(E).multiplyScalar(d.z - back); P[k].add(n); O[k].add(n); } } }
        for (let k = W; k < P.length; k++) { const v = P[k]; if (v.y < .03) { const f = .03 + ground.at(v.x, v.z); if (v.y < f) v.y = f; } }
      }
    },
    draw() { if (!P.length) return; if (thick) { const q = m.geometry.attributes.position, N = m.geometry.attributes.normal, k = W * H; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const e = j * W + i; d.subVectors(P[j * W + Math.min(W - 1, i + 1)], P[j * W + Math.max(0, i - 1)]); c.subVectors(P[Math.min(H - 1, j + 1) * W + i], P[Math.max(0, j - 1) * W + i]); n.crossVectors(d, c).normalize(); const t = thick * (j === H - 1 ? 1.25 : j ? 1 : .7), v = P[e]; q.setXYZ(e, v.x + n.x * t, v.y + n.y * t, v.z + n.z * t); q.setXYZ(e + k, v.x - n.x * t, v.y - n.y * t, v.z - n.z * t); N.setXYZ(e, n.x, n.y, n.z); N.setXYZ(e + k, -n.x, -n.y, -n.z); } q.needsUpdate = N.needsUpdate = true; return; } P.forEach((v, i) => pos.setXYZ(i, v.x, v.y, v.z)); pos.needsUpdate = true; g.computeVertexNormals(); }
  };
}

// ---------- fur ----------
// Clumps of thin pyramids; tips are displaced in the vertex shader by a per-part inertia spring. uHug: the wind lays listed tufts along the skin instead of pushing them into it.
const furParts = [];
export function fur(part, o) {
  const pos = [], nor = [], col = [], tip = [], n = V(), p = V(), dir = V(), u = V(), w = V(), comb = V(...(o.comb || [0, -1, -.2])), C = new T.Color(), C2 = new T.Color(), base = new T.Color(o.color), dk = new T.Color(o.dark ?? 0x2a1c12);
  for (let i = 0, tries = 0; i < o.n && tries < o.n * 12; tries++) {
    const root = o.list?.[i]; /* list: tufts placed by hand, [where, skin's direction, combed towards, length, width, colour] */ if (root) { p.set(...root.slice(0, 3)); n.set(...root.slice(3, 6)); comb.set(...root.slice(6, 9)); base.setRGB(...root.slice(11, 14)); }
    else if (o.r) { const a = rnd(Math.PI * 2), k = Math.random(); n.set(Math.cos(a), 0, Math.sin(a)); const r = lerp(o.r[0], o.r[1], k); p.set(n.x * r, k * o.L, n.z * r); }
    else { n.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); if (n.lengthSq() > 1 || n.lengthSq() < .01) continue; n.normalize(); if (o.keep && !o.keep(n)) continue; p.set(n.x * o.e[0], n.y * o.e[1], n.z * o.e[2]); n.set(n.x / o.e[0], n.y / o.e[1], n.z / o.e[2]).normalize(); if (o.at) p.add(u.set(...o.at)); }
    i++; const len = root ? root[9] : o.len * rnd(.65, 1.3), wd = root ? root[10] : (o.w || .05) * rnd(.7, 1.3);
    dir.copy(n).multiplyScalar(o.lift ?? .55).add(comb).add(u.set(rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3))).normalize();
    u.crossVectors(dir, n).normalize(); w.crossVectors(u, dir);
    const spot = o.spots && Math.sin(p.x * 13 + o.spots) * Math.sin(p.y * 11 + 1.3) * Math.sin(p.z * 12 + .7) > .22; C.copy(spot ? dk : base).multiplyScalar(rnd(.7, 1.12)); C2.copy(C).lerp(new T.Color(0xd9b988), spot ? .08 : .3);
    p.addScaledVector(n, -.02);
    const b = [0, 1, 2].map(k => { const a = k * 2.094; return p.clone().addScaledVector(u, Math.cos(a) * wd).addScaledVector(w, Math.sin(a) * wd * .5); }), t = p.clone().addScaledVector(dir, len);
    for (let k = 0; k < 3; k++) for (const [v, isT] of [[b[k], 0], [b[(k + 1) % 3], 0], [t, 1]]) { pos.push(v.x, v.y, v.z); nor.push(n.x + dir.x * .3 * isT, n.y + dir.y * .3 * isT, n.z + dir.z * .3 * isT); const c = isT ? C2 : C; col.push(c.r * (isT ? 1 : .55), c.g * (isT ? 1 : .55), c.b * (isT ? 1 : .55)); tip.push(isT * len); }
  }
  const g = new T.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new T.Float32BufferAttribute(a, s)); A('position', pos, 3); A('normal', nor, 3); A('color', col, 3); A('tip', tip, 1);
  const sway = { value: V() }, rip = { value: V() }, mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide });
  mat.onBeforeCompile = s => { s.uniforms.uSway = sway; s.uniforms.uHug = { value: o.list ? 1 : 0 }; s.uniforms.uRip = rip; s.uniforms.wt = wind.uni.t; s.vertexShader = 'attribute float tip; uniform vec3 uSway,uRip; uniform float wt,uHug;\n' + s.vertexShader.replace('#include <begin_vertex>', 'float rp=dot(position,vec3(7.,9.,8.)); vec3 sw=uSway + uRip*(sin(wt*8.-rp)+.5*sin(wt*13.7-rp*2.1)); vec3 hn=normalize(normal); sw-=hn*min(0.,dot(sw,hn))*uHug; vec3 transformed = position + sw * tip * (1.+tip*.8);'); };
  const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; part.add(m);
  furParts.push({ m, sway, rip, lag: null, vel: V(), k: o.k || 120 });
  return mat;
}
const _a = V(), _q = new T.Quaternion(); let furTime = 0;
export function updateFur(h) {
  furTime += h; h = Math.min(h, .033);
  furParts.forEach((f, i) => { if (!f.m.visible && !f.m.userData.wind) return; // put away for good (head.js, pack.js)
    f.m.getWorldPosition(_a); if (!f.lag) f.lag = _a.clone();
    for (let s = 0; s < 2; s++) { const hh = h / 2; f.vel.addScaledVector(_a.clone().sub(f.lag), f.k * hh).multiplyScalar(Math.exp(-9 * hh)); f.lag.addScaledVector(f.vel, hh); }
    _a.subVectors(f.lag, _a).multiplyScalar(2.2).clampLength(0, 1.1); const fw = .4 + .12 * Math.sin(furTime * 5.3 + i * 1.7); _a.x += wind.x * fw + Math.sin(furTime * 2.1 + i) * .06; _a.z += wind.z * fw + Math.cos(furTime * 1.6 + i) * .05;
    f.sway.value.copy(_a.applyQuaternion(f.m.getWorldQuaternion(_q).invert())); f.rip.value.set(wind.x, wind.gust * .35, wind.z).multiplyScalar(.42).applyQuaternion(_q); // _q is world to local here
  });
}

// ---------- gnoll ----------
export function makeGnoll(scene) {
  const rig = new Rig({ claws: true, pivot: 1.4, hipH: 1.5, spine: .5, neckY: .5, neckZ: .2, shW: .5, shY: .34, shZ: .05, ua: .82, fa: .84, hipW: .24, th: .72, sh: .7, hockY: .4, hockZ: .27,
    stance: [.42, .28], walk: 1.9, run: 5.5, strideW: 2.1, strideR: 4.2, liftW: .22, liftR: .45, heel: .25, stepMin: .55, stepT: .24, flK: 150, flC: 12 }, scene);
  rig.hinge = true; // his elbows bend one way only
  const FUR = 0xb8824c, DK = 0x2b1b11, skin = std(0x4d3423, { roughness: .95 }), hide = std(0x5f4128, { roughness: 1 }), muzzle = std(0x33231a), bone = std(0xe0d5b8, { roughness: .6 }), gum = std(0x7a2323, { roughness: .5 }), rope = std(0x6b5535), rag = std(0x5b2320, { side: T.DoubleSide });
  const mats = [];
  // hips, belt of skulls, loincloth
  add(rig.hips, sph(.36), hide, 0, .02, 0, 0, 0, 0, [1, .85, .85]); mats.push(fur(rig.hips, { n: 420, e: [.36, .32, .31], len: .2, color: FUR, spots: 1 }));
  add(rig.hips, new T.TorusGeometry(.37, .035, 6, 18), rope, 0, .1, 0, Math.PI / 2, 0, 0, [1, .9, 1]);
  add(rig.hips, box(.34, .6, .03), rag, 0, -.22, .34, -.15); add(rig.hips, box(.38, .5, .03), rag, 0, -.18, -.33, .2);
  [-.27, 0, .27].forEach((x, i) => { const s = makeSkull(i); s.position.set(x, .045, .385 - Math.abs(x) * .45); s.rotation.set(.12, x * 2.4, x * .5); s.scale.setScalar(1.18 - Math.abs(x) * .4); rig.hips.add(s); add(rig.hips, new T.TorusGeometry(.03, .009, 5, 10), rope, x, .115, .375 - Math.abs(x) * .45, 0, 1.2 + x, 0); });
  // torso
  add(rig.chest, sph(.47, 14, 10), hide, 0, .12, .02, 0, 0, 0, [1.12, 1.05, .88]); add(rig.chest, sph(.36), hide, 0, -.24, .01, 0, 0, 0, [1, 1, .85]); add(rig.chest, sph(.34), hide, 0, .36, -.05, 0, 0, 0, [1.35, .8, 1]);
  mats.push(fur(rig.chest, { n: 1000, e: [.52, .5, .42], at: [0, .12, .02], len: .22, color: FUR, spots: 2.2, comb: [0, -1, -.15] }), fur(rig.chest, { n: 330, e: [.36, .36, .31], at: [0, -.24, .01], len: .18, color: 0xa88455, spots: 0 }));
  // mane: long, loose, dark
  const back = n => n.z < -.1 && Math.abs(n.x) < .55;
  mats.push(fur(rig.chest, { n: 430, e: [.46, .56, .42], at: [0, .2, 0], len: .48, w: .055, color: 0x3a2417, dark: 0x1a100a, comb: [0, -.35, -1], lift: .9, keep: back, k: 60 }));
  // neck + head
  const H = rig.neck; add(H, cyl(.2, .3, .4), hide, 0, -.08, -.08, .5); add(H, sph(.235), hide, 0, .1, .06, 0, 0, 0, [1, .92, 1.1]);
  mats.push(fur(H, { n: 330, e: [.24, .22, .26], at: [0, .1, .04], len: .15, color: FUR, spots: .4, comb: [0, -.3, -1], keep: n => n.z < .55 }), fur(H, { n: 230, e: [.2, .3, .28], at: [0, .06, -.05], len: .42, w: .05, color: 0x3a2417, comb: [0, -.1, -1], lift: 1, keep: n => n.z < .1 && Math.abs(n.x) < .6 && n.y > -.4, k: 60 }));
  const first = MOUTH === 'old'; if (first) add(H, cyl(.095, .155, .36, 9), muzzle, 0, .05, .4, Math.PI / 2 + .12, 0, 0, [1, 1, .8]); add(H, sph(.062), std(0x0d0909, { roughness: .3 }), 0, .07, .58, 0, 0, 0, [1.1, .8, .8]);
  const ear = [], eyes = [];
  for (const s of [1, -1]) {
    if (EARS === 'old') { const e1 = add(H, new T.ConeGeometry(.095, .3, 6), hide, s * .19, .33, -.02, -.25, 0, -s * .45, [1, 1, .5]); const e2 = add(H, new T.ConeGeometry(.055, .2, 6), gum, s * .19, .32, .015, -.2, 0, -s * .45, [1, 1, .4]); e1.userData.noCut = true; if (s < 0) ear.push(e1, e2); }
    if (first) for (let i = 0; i < 4; i++) add(H, new T.ConeGeometry(.018, i ? .065 : .13, 5), bone, s * (.07 + i * .012), -.035 + i * .004, .54 - i * .07, Math.PI);
  }
  const eyeMat = new T.MeshBasicMaterial({ color: 0xffb347 }); for (const s of [1, -1]) { const e = add(H, sph(.034), eyeMat, s * .1, .155, .275); e.castShadow = false; eyes.push(e); }
  detailFace(H, rig.jaw, { hide, muzzle, gum, bone, eyes, rings: EARS === 'old', maw: first });
  const fine = EARS === 'old' ? null : makeEars(H, fur, { hide, gold: std(0xa8843c, { metalness: .85, roughness: .38 }) }); if (fine) mats.push(...fine.mats);
  const raw = std(0x6e0f0d, { roughness: .3 }), socket = add(H, sph(.04), std(0x1a0304, { roughness: .4 }), .1, .155, .268); socket.visible = false;
  // torn-open flank, hidden until it is badly hurt
  const ribs = new T.Group(); ribs.position.set(.4, .02, .2); ribs.rotation.y = 1.05; rig.chest.add(ribs); ribs.visible = false; add(ribs, sph(.2), raw, 0, 0, 0, 0, 0, 0, [1.05, 1.25, .42]); add(ribs, sph(.13), std(0x250405, { roughness: .35 }), 0, 0, .05, 0, 0, 0, [1.1, 1.3, .36]);
  for (let i = 0; i < 4; i++) add(ribs, new T.TorusGeometry(.17, .021, 6, 12, 2.3), bone, 0, .15 - i * .1, -.055, Math.PI / 2, 0, .42 + (i % 2) * .08);
  rig.jaw.position.set(0, -.04, .16); if (first) { add(rig.jaw, box(.15, .05, .34), muzzle, 0, -.04, .17); add(rig.jaw, box(.09, .02, .28), gum, 0, -.008, .17); } const maw = first ? null : makeMouth(H, rig.jaw); if (!first && JAW !== 'old') rig.gape = .8;
  if (first) for (const s of [1, -1]) for (let i = 0; i < 4; i++) add(rig.jaw, new T.ConeGeometry(.016, i ? .06 : .11, 5), bone, s * .058, .015, .31 - i * .07);
  mats.push(fur(rig.jaw, JAW === 'old' ? { n: 60, e: [.09, .05, .17], at: [0, -.05, .14], len: .14, color: 0x5a3c22, comb: [0, -1, -.4], keep: n => n.y < 0 } : { n: 190, e: [.125, .095, .22], at: [0, -.03, .13], len: .1, w: .032, color: 0x6e4a2a, comb: [0, -.45, -1], lift: .4, keep: n => n.y < -.12 && n.z < .8 }));
  // limbs
  const claws = [], broken = [], fingers = [], toes = [], nail = std(0x1c1714, { roughness: .35 }), handSkin = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: T.DoubleSide }); if (HANDS !== 'old') mats.push(handSkin);
  rig.side.forEach((f, i) => {
    f.ua.add(limb(.82, .19, .125, hide)); add(f.ua, sph(.21), hide); f.fa.add(limb(.84, .135, .09, hide)); add(f.fa, sph(.135), hide);
    mats.push(fur(f.ua, { n: 300, L: .8, r: [.21, .13], len: .2, color: FUR, spots: 3 + i, comb: [0, 1, -.2] }), fur(f.ua, { n: 130, e: [.23, .2, .23], len: .25, color: 0x5a3b21, comb: [0, .6, -.5] }), fur(f.fa, { n: 330, L: .76, r: [.15, .1], len: .24, color: 0x94663a, spots: 1 + i, comb: [0, 1, -.5] }));
    add(f.fa, new T.TorusGeometry(.115, .03, 5, 12), rope, 0, .7, 0, Math.PI / 2);
    const cm = std(0x1c1714, { roughness: .35, emissive: 0xff5a0a, emissiveIntensity: 0 }); claws.push(cm);
    if (HANDS === 'old') { add(f.hand, box(.23, .2, .1), skin, 0, .08); // fingers extend +Y and curl toward +Z (the palm)
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .068, g = new T.Group(); g.position.set(x, .17, .01); g.rotation.set(.35, 0, -(k - 1.5) * .16); f.hand.add(g); fingers.push({ g, i, k, x: .35, z: -(k - 1.5) * .16, a: 0, v: 0, t: rnd(2) }); add(g, sph(.041, 7, 5), skin); g.add(limb(.14, .036, .03, skin, 6)); const c = add(g, new T.ConeGeometry(.032, .27, 6), cm, 0, .25, .035, .3); if (f.s > 0 && k % 2) broken.push(c); }
    const th = add(f.hand, new T.ConeGeometry(.032, .22, 6), cm, f.s * -.15, .13, .05, .3, 0, f.s * .8); } else { const h = makeHand(f.hand, f, i, { cm, fur, rnd, skin: handSkin }); fingers.push(...h.fingers); broken.push(...h.broken); mats.push(...h.mats); }
    f.th.add(limb(.72, .22, .12, hide)); f.sh.add(limb(.7, .125, .075, hide)); add(f.sh, sph(.12), hide); f.mt.add(limb(.44, .075, .07, skin));
    mats.push(fur(f.th, { n: 340, L: .7, r: [.23, .13], len: .2, color: FUR, spots: 5 + i, comb: [0, 1, -.3] }), fur(f.sh, { n: 200, L: .62, r: [.13, .08], len: .15, color: 0x94663a, comb: [0, 1, -.4] }));
    // paw: arched instep, heel and ball pads, four jointed toes that grip, a dewclaw, shaggy ankle
    add(f.ft, sph(.13), skin, 0, .085, -.02, .18, 0, 0, [.95, .62, 1.25]); add(f.ft, sph(.062), nail, 0, .024, -.085, 0, 0, 0, [1.05, .36, 1]); add(f.ft, sph(.1), nail, 0, .02, .06, 0, 0, 0, [1.15, .26, .75]);
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .064, mid = k === 1 || k === 2, g = new T.Group(); g.position.set(x, .075, mid ? .1 : .07); g.rotation.set(.12, x * 3.6, 0); f.ft.add(g); toes.push({ g, f, k, a: 0, v: 0, t: rnd(3) });
      add(g, sph(.047, 8, 6), skin, 0, .012, 0); const t1 = limb(.095, .038, .034, skin, 7); t1.rotation.x = Math.PI / 2 - .12; g.add(t1); const j = new T.Group(); j.position.set(0, .012, .095); j.rotation.x = .42; g.add(j); add(j, sph(.037, 7, 5), skin); const t2 = limb(.06, .034, .029, skin, 7); t2.rotation.x = Math.PI / 2; j.add(t2); add(j, sph(.031, 7, 5), nail, 0, -.02, .035, 0, 0, 0, [1, .5, 1.2]);
      add(j, new T.CylinderGeometry(.015, .026, .08, 6), nail, 0, .008, .095, Math.PI / 2 + .1); add(j, new T.ConeGeometry(.0155, .1, 6), nail, 0, -.008, .178, Math.PI / 2 + .42); }
    add(f.mt, new T.ConeGeometry(.022, .12, 6), nail, -f.s * .07, .27, .035, 1.9, 0, f.s * .5); add(f.mt, sph(.085), skin, 0, .02, 0); for (const e of [-.028, .028]) { const q = limb(.3, .014, .011, hide, 5); q.position.set(e, .08, -.062); f.mt.add(q); } add(f.mt, new T.TorusGeometry(.083, .016, 5, 12), rope, 0, .2, 0, Math.PI / 2 + .12); add(f.mt, sph(.03), bone, f.s * .085, .185, .02);
    mats.push(fur(f.mt, { n: 120, L: .2, r: [.09, .08], len: .15, w: .035, color: 0x94663a, spots: 2 + i, comb: [0, 1, -.15] }), fur(f.ft, { n: 70, e: [.12, .09, .15], at: [0, .085, -.03], len: .1, w: .03, color: 0x7d5630, comb: [0, -.1, 1], keep: n => n.y > .15 && n.z < .6 }));
  });
  const tail = new T.Group(); tail.position.set(0, .12, -.28); tail.rotation.x = -2.2; rig.hips.add(tail); tail.add(limb(.45, .06, .03, hide)); mats.push(fur(tail, { n: 170, L: .48, r: [.07, .05], len: .24, color: 0x3a2417, comb: [0, 1, 0], k: 60 }));
  mats.push(hide, skin); for (const m of new Set(mats)) { m.emissive = new T.Color(0xff3010); m.emissiveIntensity = 0; }
  const o3 = (p, x, y, z) => { const o = new T.Object3D(); o.position.set(x, y, z); p.add(o); return o; };
  const L = rig.side[0], R = rig.side[1];
  return { rig, eyeMat, claws, fingers, toes, skins: [hide, muzzle, skin], ears: fine?.ears, maw, injury: { ear, lop: fine?.ears[1], eye: eyes[0], socket, ribs, claws: broken }, stains: new Stains([rig.root]), tail, furMats: [...new Set(mats)],
    palm: [o3(L.hand, 0, .02, 0), o3(R.hand, 0, .02, 0)], tips: [o3(L.hand, 0, .46, .12), o3(R.hand, 0, .46, .12)], mouth: o3(H, 0, 0, .5), eyes: o3(H, 0, .16, .3), skull: o3(H, 0, .05, 0),
    // [objA, offset, objB, offset, radius]
    caps: [[rig.hips, V(0, 0, 0), rig.chest, V(0, .3, 0), .5], [H, V(0, .08, 0), H, V(0, .03, .45), .26], ...[L, R].flatMap(f => [[f.ua, V(), f.fa, V(), .19], [f.fa, V(), f.hand, V(), .16], [f.th, V(), f.sh, V(), .22], [f.sh, V(), f.mt, V(), .14]])] };
}

// ---------- arena ----------
export const RAD = 16, VENTS = [], PILLARS = []; // {a, x, z, w, h, bleed()}
export function makeArena(scene) {
  let seed = 7; const R = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const FOG = 0xb5aa9a; scene.fog = new T.Fog(FOG, 16, 78);
  const skyU = { dark: { value: 0 }, time: { value: 40 }, flash: { value: 0 }, fdir: { value: new T.Vector2(0, 1) } };
  const sky = new T.Mesh(new T.SphereGeometry(140, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float time,flash,dark; uniform vec2 fdir;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
      void main(){ vec3 n=normalize(d); float y=max(n.y,0.); vec3 calm=mix(vec3(.46,.40,.32),vec3(.17,.17,.18),pow(y,.55)), c=mix(vec3(.150,.138,.130),vec3(.085,.084,.092),pow(y,.5)); float s=max(dot(n,normalize(vec3(-.55,.30,.78))),0.);
        calm+=vec3(1.,.72,.42)*(pow(s,9.)*.30+pow(s,350.)*.35); calm+=sin(n.x*5.+n.y*21.+sin(n.z*7.)*1.6)*.012*smoothstep(0.,.3,y); if(dark<.004){ c=calm; } else {
        // storm deck: a flat ceiling seen in perspective, churning slowly
        vec2 p=n.xz/(y+.16); float w=fbm(p*.7+time*.012); float q=fbm(p*1.15+vec2(time*.022,-time*.009)+w*1.7); float body=smoothstep(.3,.72,q); float cover=smoothstep(.05,.26,y);
        vec3 glow=vec3(1.,.6,.36)*pow(s,9.)*.09; c+=glow*(1.-cover*body*.8);
        vec3 cloud=mix(vec3(.17,.165,.165),vec3(.028,.030,.038),body); cloud=mix(cloud,vec3(.02,.021,.028),smoothstep(.3,.9,y)*.7); cloud+=vec3(.16,.11,.07)*pow(s,5.)*(1.-body)*.8;
        c=mix(c,cloud,cover*(.58+.42*body));
        float aim=max(dot(normalize(n.xz+1e-4),fdir),0.); float f=flash*pow(aim,14.)*smoothstep(.0,.1,y)*exp(-y*2.2); c+=vec3(.50,.54,.78)*f*(.16+1.1*smoothstep(.75,.3,q)*cover+.25*w);
        c=mix(calm,c,smoothstep(0.,1.,dark*1.9-body*.5-(1.-y)*.3+dark*.4)); } // the deck gathers from overhead down to the horizon
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); scene.add(sky);
  // painted flagstones
  const c = document.createElement('canvas'); c.width = c.height = 2048 * SCALE; const x = c.getContext('2d'), S = 2048 / 48, C = 1024; x.scale(SCALE, SCALE);
  x.fillStyle = '#7b7165'; x.fillRect(0, 0, 2048, 2048);
  for (let i = 0; i < 9000; i++) { const v = R(70, 150) | 0; x.fillStyle = `rgba(${v},${v * .92 | 0},${v * .8 | 0},.13)`; x.beginPath(); x.ellipse(R(2048), R(2048), R(2, 26), R(2, 14), R(3), 0, 7); x.fill(); }
  const tiles = [];
  for (let ring = 0; ring < 9; ring++) { const r0 = ring * 1.75 + .06, r1 = (ring + 1) * 1.75 - .02, n = ring ? Math.round(ring * 5.2) : 1; const o = R(6);
    for (let i = 0; i < n; i++) { if (ring > 5 && R() < (ring - 5) * .2) continue; const a0 = o + i / n * 6.2832 + (ring ? .035 / r0 : 0), a1 = o + (i + 1) / n * 6.2832 - (ring ? .035 / r0 : 0), v = R(112, 146) | 0; tiles.push({ ring, a0, a1, r0, r1 });
      x.beginPath(); x.arc(C, C, r1 * S, a0, a1); x.arc(C, C, r0 * S, a1, a0, true); x.closePath(); x.fillStyle = `rgba(${v},${v * .94 | 0},${v * .85 | 0},.85)`; x.fill(); x.strokeStyle = 'rgba(40,33,27,.6)'; x.lineWidth = 3; x.stroke();
      if (R() < .5) { let px = C + Math.cos(lerp(a0, a1, R())) * r0 * S, py = C + Math.sin(lerp(a0, a1, R())) * r0 * S; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += R(-26, 26); py += R(-26, 26); x.lineTo(px, py); } x.strokeStyle = 'rgba(40,33,27,.4)'; x.lineWidth = 1.6; x.stroke(); } } }
  const extra = FLOOR === 'new' ? detailFloor(x, tiles, S, C) : {}; // floor.js; 'old' there brings back the plain floor
  for (let i = 0; i < 22; i++) { const a = R(6.28), r = R(2, 15) * S, g = x.createRadialGradient(C + Math.cos(a) * r, C + Math.sin(a) * r, 0, C + Math.cos(a) * r, C + Math.sin(a) * r, R(20, 70)); g.addColorStop(0, 'rgba(70,20,14,.38)'); g.addColorStop(1, 'rgba(70,20,14,0)'); x.fillStyle = g; x.fillRect(0, 0, 2048, 2048); }
  // swap a spread of flagstones for fire vents, clear of both starting spots
  [2, 3, 4, 4, 5, 5, 6, 6].forEach((ring, i) => {
    const want = i * 2.39996 + .5, d = q => Math.abs(Math.atan2(Math.sin((q.a0 + q.a1) / 2 - want), Math.cos((q.a0 + q.a1) / 2 - want)));
    const q = tiles.filter(t => t.ring === ring && !VENTS.includes(t) && [[0, -8], [0, 5]].every(([X, Z]) => { const m = (t.a0 + t.a1) / 2, r = (t.r0 + t.r1) / 2; return Math.hypot(Math.cos(m) * r - X, Math.sin(m) * r - Z) > 2.2; })).sort((a, b) => d(a) - d(b))[0]; if (!q) return; VENTS.push(q);
    const g = x.createRadialGradient(C + Math.cos((q.a0 + q.a1) / 2) * (q.r0 + .9) * S, C + Math.sin((q.a0 + q.a1) / 2) * (q.r0 + .9) * S, 20, C + Math.cos((q.a0 + q.a1) / 2) * (q.r0 + .9) * S, C + Math.sin((q.a0 + q.a1) / 2) * (q.r0 + .9) * S, 105); g.addColorStop(0, 'rgba(18,13,10,.9)'); g.addColorStop(1, 'rgba(18,13,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 2048, 2048); // scorched surround
  });
  ground.vents = VENTS; VENTS.forEach((q, i) => { cuts.grates.value[i].set(q.r0, q.r1, (q.a0 + q.a1) / 2, (q.a1 - q.a0) / 2); });
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const disc = new T.Mesh(new T.CircleGeometry(24, 64), cuttable(new T.MeshStandardMaterial({ map: tex, roughness: .95, ...(extra.normalMap && { normalMap: extra.normalMap }) }), extra.grain)); disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true; scene.add(disc);
  const og = new T.PlaneGeometry(260, 260, 60, 60); og.rotateX(-Math.PI / 2); const op = og.attributes.position;
  for (let i = 0; i < op.count; i++) { const r = Math.hypot(op.getX(i), op.getZ(i)); op.setY(i, -.03 + clamp((r - 24) / 30) * (Math.sin(op.getX(i) * .13) * Math.cos(op.getZ(i) * .11) * 3 + 2.2)); } og.computeVertexNormals();
  const plain = new T.Mesh(og, cuttable(std(0x7b7165))); plain.receiveShadow = true; scene.add(plain);
  // standing stones, each with iron spikes facing the ring
  const PR = RAD + 1, ROWS = 5, COLS = 4, SP = ROWS * COLS, LEN = 1.55, spikes = new T.InstancedMesh(new T.ConeGeometry(.125, LEN, 8), std(0xffffff, { metalness: .55, roughness: .5 }), 17 * SP), straps = new T.InstancedMesh(box(1, 1, 1), std(0x3a2d27, { metalness: .5, roughness: .6 }), 34), iron = new T.Color(0x57483f), gore = new T.Color(0x4a0705), o = new T.Object3D(), dir = V(); spikes.castShadow = straps.castShadow = spikes.receiveShadow = true; spikes.frustumCulled = straps.frustumCulled = false; scene.add(spikes, straps);
  const spike = (i, a, w, h) => {
    const top = Math.min(h - .3, 3.1), nx = -Math.cos(a), nz = -Math.sin(a), tint = c => { for (let k = 0; k < SP; k++) spikes.setColorAt(i * SP + k, c); spikes.instanceColor.needsUpdate = true; };
    for (let k = 0; k < SP; k++) { const row = k / COLS | 0, col = k % COLS, u = ((col + .5) / COLS - .5 + (row % 2 ? .055 : -.055)) * w * .92, y = lerp(.4, top, row / (ROWS - 1)) + (col % 2) * .09, r = PR - .3, big = 1 - ((k * 7 + i * 3) % 5) * .085, thin = Math.min(1, .62 + top * .16); o.position.set(-nx * r - nz * u, y, -nz * r + nx * u); dir.set(nx - nz * u * .25, .05 * (row - 1.6), nz + nx * u * .25).normalize(); o.position.addScaledVector(dir, LEN * big / 2 - .15); o.quaternion.setFromUnitVectors(V(0, 1, 0), dir); o.scale.set(thin, big, thin); o.updateMatrix(); spikes.setMatrixAt(i * SP + k, o.matrix); }
    for (let k = 0; k < 2; k++) { o.position.set(-nx * PR, k ? top : .55, -nz * PR); o.rotation.set(0, -a + Math.PI / 2, 0); o.scale.set(w * 1.02, .13, 1.08 - k * .1); o.updateMatrix(); straps.setMatrixAt(i * 2 + k, o.matrix); }
    tint(iron); PILLARS.push({ a, x: -nx * PR, z: -nz * PR, w, h, bleed: () => tint(gore), clean: () => tint(iron) });
  };
  const stone = std(0x75706a, { flatShading: true, roughness: 1 }), N = 17;
  for (let i = 0; i < N; i++) { const a = i / N * 6.2832 + R(-.06, .06), h = R() < .3 ? R(1.7, 2.3) : R(3.6, 6.2), pw = R(1.3, 2), g = new T.BoxGeometry(pw, h, R(.7, 1.1), 2, 4, 2), p = g.attributes.position, m = new Map();
    for (let k = 0; k < p.count; k++) { const key = [p.getX(k), p.getY(k), p.getZ(k)].map(v => v.toFixed(2)).join(); if (!m.has(key)) { const t = 1 - (p.getY(k) / h + .5) * .3; m.set(key, [p.getX(k) * t + R(-.1, .1), p.getY(k) + R(-.14, .14), p.getZ(k) * t + R(-.09, .09)]); } p.setXYZ(k, ...m.get(key)); } g.computeVertexNormals();
    spike(i, a, pw, h); add(scene, PILLAR === 'old' ? g : dressStone(g, i, [.8, Math.min(h - .3, 3.1) + .25]), PILLAR === 'old' ? stone : stoneMats().stone, Math.cos(a) * PR, h / 2 - .25, Math.sin(a) * PR, R(-.07, .07), -a + Math.PI / 2, R(-.09, .09));
    if (R() < .7) for (let k = 0; k < 3; k++) add(scene, new T.DodecahedronGeometry(R(.15, .45), 0), PILLAR === 'old' ? stone : stoneMats().rock, Math.cos(a + R(-.12, .12)) * (RAD + R(.8, 1.6)), .1, Math.sin(a + R(-.12, .12)) * (RAD + R(.8, 1.6)), R(3), R(3)); }
  // giant ribcages, bone piles
  const bone = std(0xcfc4a8, { roughness: .8 });
  [[.7, 24, 1.5], [2.9, 26, 1.95], [4.9, 23.5, 1.25]].forEach(([a, r, s], i) => { const m = makeRibcage(R, s, i < 2); m.position.set(Math.cos(a) * r, -.12, Math.sin(a) * r); m.rotation.set(0, -a + Math.PI / 2 + (i - 1) * .16, .03); m.name = 'beast'; m.userData.size = s; scene.add(m); }); // yard.js may put others in their place
  const spots = [];
  for (let i = 0; i < 46; i++) { const a = R(6.28), r = R(RAD - .6, RAD + 1), l = R(.3, .72); spots.push([Math.cos(a) * r, Math.sin(a) * r, l, R(6.28)]); if (i % 5 === 0) { const s = makeSkull(i); s.position.set(Math.cos(a + .05) * r, .13, Math.sin(a + .05) * r); s.rotation.set(R(-.4, .4), R(6), R(-.5, .5)); s.scale.setScalar(1.7); scene.add(s); } }
  const litter = makeBoneLitter(R, spots); litter.name = 'litter'; litter.userData.spots = spots; scene.add(litter);
  // dead trees
  const bark = swayTree(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  for (let i = 0; i < 13; i++) { const a = R(6.28), r = R(26, 44), t = makeTree(R, bark, r < 34); t.position.set(Math.cos(a) * r, -.03 + clamp((r - 24) / 30) * (Math.sin(Math.cos(a) * r * .13) * Math.cos(Math.sin(a) * r * .11) * 3 + 2.2) - .12, Math.sin(a) * r); t.rotation.y = R(6.28); t.scale.setScalar(R(.95, 1.35)); t.name = 'tree'; scene.add(t); }
  // light
  const hemi = new T.HemisphereLight(0xdcdad6, 0x7a6a58, 2.05); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffdfb5, 3.1); sun.position.set(-20, 17, 27); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const s = sun.shadow.camera; s.left = s.bottom = -19; s.right = s.top = 19; s.near = 5; s.far = 80; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; scene.add(sun);
  const rim = new T.DirectionalLight(0xaebfd6, .9); rim.position.set(15, 12, -22); scene.add(rim);
  return { sky: skyU, hemi, sun, rim, floors: [disc.material, plain.material, ...(PILLAR === 'old' ? [stone] : [stoneMats().stone, stoneMats().rock])], fog: scene.fog };
}
