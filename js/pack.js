// The pack's looks, made light from the hyenas sculpted in Blender (dev/blender/hyena_game.py). HYENAS picks them: 'new' (this file) or 'original' (the first ones, still built in hyena.js and detail.js). index.html?hyenas=original shows the first ones for one visit.
// Looks only. The first hyenas are still there underneath, unseen, and do all the moving: this skin follows their joints, in a fight and in a replay alike. Nothing they bite with, or are hit by, moves.
// Like Skarn's head it is fitted after tape.js has numbered every part of them, so saved replays still play.
import * as T from 'three';
import { V, clamp, smooth } from './rig.js';
import { fur } from './models.js';
import { Stains } from './blood.js';

export const HYENAS = new URLSearchParams(location.search).get('hyenas') === 'original' ? 'original' : 'new';
const TINT = [[1, 1, 1], [.9, .93, .98], [.86, .79, .74]]; // the same coat, sandy, greyer and darker
const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, at = (a, n) => new T.BufferAttribute(a, n), I16 = s => Float32Array.from(new Int16Array(raw(s)), v => v / 30000), I8 = s => Float32Array.from(new Int8Array(raw(s)), v => v / 127);
const geo = d => { const g = new T.BufferGeometry(); g.setAttribute('position', at(I16(d.p), 3)); g.setAttribute('normal', at(I8(d.n), 3)); if (d.uv) g.setAttribute('uv', at(Float32Array.from(new Uint16Array(raw(d.uv)), v => v / 65535), 2)); if (d.c) g.setAttribute('color', at(Float32Array.from(new Uint8Array(raw(d.c)), v => (v / 255) ** 2), 3)); g.setAttribute('skinIndex', at(new Uint8Array(raw(d.b)), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(raw(d.w)), 4, true)); g.setIndex(at(new Uint16Array(raw(d.i)), 1)); return g; };
const own = g => { const c = new T.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); return c; }; // one shape for all three, but each with its own blood
const picture = async (n, srgb) => { const t = await new T.TextureLoader().loadAsync('img/' + n); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; return t; };

// ---------- bones ----------
// The first hyenas have two bones in a leg. These have three and a paw, worked out from where the old hip and paw are, so wrists and heels bend the right way. Same sums as solve() in hyena_game.py
const S = V(), P = V(), W = V(), E = V(), U = V(), D = V(), X = V(), Y = V(), Z = V(), pole = V(), ONE = new T.Vector3(1, 1, 1), m0 = new T.Matrix4(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), XX = V(1, 0, 0);
const stick = (m, from, to) => { Y.subVectors(to, from).normalize(); X.copy(XX).addScaledVector(Y, -Y.x).normalize(); Z.crossVectors(X, Y); return m.makeBasis(X, Y, Z).setPosition(from); };
const leg = (out, k, L, s, foot, turn, air) => { // out: four matrices in the body's own space
  S.set(s * L.top[0], L.top[1], L.top[2] + clamp((foot.z - L.z) * .14, -.045, .045)); P.copy(foot); U.subVectors(S, P); let far = U.length(); const long = Math.max(far, far + (.52 - far) * smooth(clamp((Math.abs(U.z) / far - .4) / .4)) * clamp(air * 1.6)); P.addScaledVector(U, 1 - long / far); U.multiplyScalar(long / far); far = long; /* in the air, a leg flung forward or back is a stretched one */ const a = L.bend * (1 - smooth(clamp((far - .455) / .085))); U.divideScalar(far).applyAxisAngle(XX, a); W.copy(P).addScaledVector(U, L.c);
  D.subVectors(W, S); const d = clamp(D.length(), .06, L.a + L.b - .001); D.normalize(); W.copy(S).addScaledVector(D, d); const c = clamp((L.a * L.a + d * d - L.b * L.b) / (2 * L.a * d), -1, 1), h = Math.sqrt(1 - c * c) * L.a; pole.set(0, 0, L.pole); pole.addScaledVector(D, -pole.dot(D)).normalize(); E.copy(S).addScaledVector(D, L.a * c).addScaledVector(pole, h);
  stick(out[k], S, E); stick(out[k + 1], E, W); stick(out[k + 2], W, P); q1.setFromAxisAngle(XX, Math.atan2(U.z, U.y) - Math.atan2(L.z0, L.y0) + (L.pole > 0 ? .75 : 1.05)); out[k + 3].compose(P, q0.copy(turn).slerp(q1, air), ONE); /* flat on the ground; in the air it hangs from the leg, toes down */
};
function bones(h, J) {
  const list = Array.from({ length: 20 }, () => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }), at0 = list.map(() => new T.Matrix4()), kit = [J.legs.fore, J.legs.hind], jawAt = V(...J.jaw).sub(V(0, .7, .46)), foot = V(), none = new T.Quaternion(), up = V(); for (const K of kit) { U.set(0, K.top[1] + .47, K.top[2] - K.z).normalize().applyAxisAngle(XX, K.bend); K.y0 = U.y; K.z0 = U.z; } // the lowest bone as it leans when he stands
  // how they stood when they were sculpted
  const base = new T.Matrix4().makeTranslation(0, .5, 0), rest = list.map(() => new T.Matrix4()); rest[1].makeTranslation(0, .7, .46); rest[2].makeTranslation(...J.jaw).multiply(m0.makeRotationX(J.open)); rest[3].makeTranslation(0, .54, -.42).multiply(m0.makeRotationX(-2)); rest[0].copy(base);
  h.legs.forEach((L, i) => { const K = kit[i >> 1]; leg(rest, 4 + i * 4, K, L.s, foot.set(L.s * .11, -.47, K.z), none, 0); for (let k = 0; k < 4; k++) rest[4 + i * 4 + k].premultiply(base); });
  const sk = new T.Skeleton(list, rest.map(m => m.clone().invert()));
  sk.follow = () => {
    const B = h.body.matrixWorld; list[0].matrixWorld.copy(B); list[1].matrixWorld.copy(h.head.matrixWorld); list[2].matrixWorld.copy(h.head.matrixWorld).multiply(m0.makeRotationX(h.jaw.rotation.x).setPosition(jawAt)); list[3].matrixWorld.copy(h.tail.matrixWorld);
    h.legs.forEach((L, i) => { const k = 4 + i * 4, lift = up.setFromMatrixPosition(L.paw.matrixWorld).y - .05; leg(at0, k, kit[i >> 1], L.s, L.paw.position, L.paw.quaternion, clamp(lift * 3.2)); for (let j = 0; j < 4; j++) list[k + j].matrixWorld.multiplyMatrices(B, at0[k + j]); });
  }; return sk;
}

// ---------- one hyena ----------
function fit(h, i, J, G, mats) {
  h.root.traverse(o => { if (o.isMesh) o.visible = false; }); const sk = bones(h, J), me = [], none = new T.Matrix4(), put = (g, m, shade) => { const s = new T.SkinnedMesh(g, m); s.bind(sk, none); s.frustumCulled = false; s.castShadow = shade; s.receiveShadow = true; h.root.add(s); me.push(s); return s; };
  const skin = new T.MeshStandardMaterial({ map: mats.map, normalMap: mats.normalMap, roughness: .78 }); skin.color.setRGB(...TINT[i]); const first = put(own(G.skin), skin, true); first.updateMatrixWorld = function (f) { T.SkinnedMesh.prototype.updateMatrixWorld.call(this, f); if (h.root.visible) sk.follow(); }; // the old joints come first in the root, so they are already in place
  put(own(G.hard), new T.MeshStandardMaterial({ vertexColors: true, roughness: .36 }), false); put(geo(J.own[i].soft), new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: T.DoubleSide }), false); if (J.own[i].metal) put(geo(J.own[i].metal), new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .8 }), false);
  // fur: tufts rooted on the skin, each following the bones under it. The unseen first copy stays on the body, only to tell the wind which way he faces
  const { list, b, w } = J.fur, bald = J.own[i].bald, tb = new Uint8Array(raw(b)), tw = new Uint8Array(raw(w)), pick = []; list.forEach((r, k) => { if (!bald.some(q => (q[0] - r[0]) ** 2 + (q[1] - r[1]) ** 2 + (q[2] - r[2]) ** 2 < .0006)) pick.push(k); });
  const hold = new T.Group(); h.body.add(hold); const coat = fur(hold, { n: pick.length, list: pick.map(k => list[k]), lift: 0, color: 0xab8a60, k: 110 }), still = hold.children[0], g = still.geometry, si = new Uint8Array(pick.length * 36), sw = new Uint8Array(pick.length * 36); still.visible = false; still.userData.wind = true;
  pick.forEach((k, n) => { for (let v = 0; v < 9; v++) for (let j = 0; j < 4; j++) { si[n * 36 + v * 4 + j] = tb[k * 4 + j]; sw[n * 36 + v * 4 + j] = tw[k * 4 + j]; } }); g.setAttribute('skinIndex', at(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); coat.color.setRGB(...TINT[i]); const c = g.attributes.color.array; pick.forEach((k, n) => { const t = list[k], dark = t[11] + t[12] + t[13] < .16; for (let f = 0; f < 27; f++) if (f % 9 < 6) c[n * 27 + f] *= 1.55; else if (dark) c[n * 27 + f] = t[11 + f % 3] * 1.5; }); // mane and spots stay dark to the tip
  coat.userData.skin = 'pup'; const was = coat.onBeforeCompile; coat.onBeforeCompile = (q, w) => { was(q, w); q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; // both sides of a tuft take the light the skin takes, so none stands out black. Roots nearly as light as the skin they stand on, or he looks like a pine cone
  put(g, coat, true);
  // eyes share the game's own colour, so they still flash orange before a leap and go out when he dies
  const iris = new T.MeshBasicMaterial({ vertexColors: true }); iris.color = h.eye.color; for (const e of J.eyes) { const m = new T.Mesh(G.eye, iris); m.position.set(e[0], e[1] - .7, e[2] - .463); m.rotation.y = Math.sign(e[0]) * .12; h.head.add(m); }
  h.stains.m = new Stains(me).m;
}
const eyeball = r => { // a ball with a brighter ring, and a slit of a pupil set into it
  const ball = new T.SphereGeometry(r, 20, 16).rotateX(Math.PI / 2), slit = new T.SphereGeometry(r, 8, 8).scale(.13, .7, .3).translate(0, 0, r * .745), n = ball.attributes.position.count, p = Float32Array.from([...ball.attributes.position.array, ...slit.attributes.position.array]), c = new Float32Array(p.length), g = new T.BufferGeometry(); for (let i = 0; i < p.length / 3; i++) { const d = Math.hypot(p[i * 3], p[i * 3 + 1]) / r, k = i >= n ? .006 : p[i * 3 + 2] < 0 ? .03 : d > .84 ? .1 : 1.3 - .55 * d; c.set([k, k, k * .9], i * 3); }
  g.setAttribute('position', at(p, 3)); g.setAttribute('color', at(c, 3)); g.setIndex([...ball.index.array, ...Array.from(slit.index.array, i => i + n)]); return g; };

// Same rules as wearHead: ready while the title is up; if the files come during a fight, the change waits for the next one; if they never come, the pack keeps its first looks
export async function wearCoats(g, R) {
  if (HYENAS === 'original') return; let J, map, normalMap; try { [J, map, normalMap] = await Promise.all([fetch('img/hyena.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), picture('hyena_skin.webp', true), picture('hyena_relief.webp')]); } catch (e) { console.warn('The new hyenas could not load; the pack keeps its first looks.', e); return; }
  R?.initTexture(map); R?.initTexture(normalMap); const all = () => { const G = { skin: geo(J.skin), hard: geo(J.hard), eye: eyeball(J.eye) }; g.pack.list.forEach((h, i) => fit(h, i, J, G, { map, normalMap })); }, k = g.pack;
  if (g.mode === 'title') { all(); for (const h of k.list) { const was = h.root.visible; h.root.visible = true; R?.compileAsync(h.root, g.cam, g.scene).catch(() => { }); h.root.visible = was; } } else k.reset = function () { delete k.reset; all(); return k.reset(); };
}
