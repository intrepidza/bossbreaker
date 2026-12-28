// The knight's hands: steel over leather, closed round whatever he holds. The arm piece above covers the wrist and most of the back of the hand.
// Drawn round a grip that runs along Y through the origin: thumb up, wrist towards -Z, back of the hand towards +X, mirrored for the right hand
import * as T from 'three';
import { V, clamp, smooth } from './rig.js';

const BACK = .62, FRONT = .92; // how long the hand is behind the grip and in front of it, next to a real one
const grid = (nu, nv, f) => { const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(q.x, q.y, q.z); if (i < nu && j < nv) { const k = j * (nu + 1) + i; ix.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const ball = (c, r, s = [1, 1, 1], n = 10) => new T.SphereGeometry(r, n, n * .7 | 0).scale(...s).translate(c.x, c.y, c.z);
const rod = (a, b, r0, r1) => { const d = V().subVectors(b, a), g = new T.CylinderGeometry(r1, r0, d.length(), 9, 1, true); return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
// a bent plate over the outside of a finger bone from a to b; out: which way is outwards. Its edges turn in under themselves, so it looks like thick metal
const lame = (a, b, out, r0, r1, half = 1.75) => { const d = V().subVectors(b, a), t = d.clone().normalize(), o = out.clone().addScaledVector(t, -out.dot(t)).normalize(), w = V().crossVectors(t, o); return grid(8, 5, (u, v) => { const q = (u * 2 - 1) * half, k = clamp((v - .2) / .6), r = (r0 + (r1 - r0) * k) * (v < .01 || v > .99 ? .74 : 1) * (u < .01 || u > .99 ? .8 : 1); return a.clone().addScaledVector(d, k).addScaledVector(o, Math.cos(q) * r).addScaledVector(w, -Math.sin(q) * r); }); };
// all of it as one shape, for the left hand (s 1) or the right (s -1)
const join = (list, s) => { const pos = [], nor = []; for (const g of list) { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i += 3) for (const k of s < 0 ? [0, 2, 1] : [0, 1, 2]) { const z = p.getZ(i + k); pos.push(p.getX(i + k) * s, p.getY(i + k), z * (z < 0 ? BACK : FRONT)); nor.push(n.getX(i + k) * s, n.getY(i + k), n.getZ(i + k)); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g; };

// the four fingers from the thumb down: how high, how thick, how long, how far out the knuckle. The last is slighter, so that it stays inside the arm piece when the blade follows the arm
const FINGERS = [[.034, .0118, .97, .04], [.0115, .0124, 1.04, .04], [-.0115, .012, 1, .0385], [-.0325, .0102, .88, .034]];
const bones = ([y, , l, x]) => [V(x, y * 1.05, .004), V(.018, y, .05 * l), V(-.026, y * .98, .038 * l), V(-.037, y * .97, .004)], THUMB = [V(-.006, .034, -.05), V(-.034, .05, -.02), V(-.036, .052, .012), V(-.016, .05, .038)];
const between = (a, b) => V((a.x + b.x) / 2, 0, (a.z + b.z) / 2), on = (b, i, u) => b[i].clone().lerp(b[i + 1], u);
export const fist = s => {
  const soft = [ball(V(.018, .001, -.026), .05, [.6, .9, .98], 14), ball(V(-.008, .02, -.036), .03, [.95, 1.1, 1.15]), ball(V(-.008, -.022, -.036), .027, [.9, 1, 1.15]), ball(V(.004, 0, -.056), .036, [.95, 1.02, 1])], hard = []; // palm, ball of the thumb, heel, wrist
  for (const f of FINGERS) { const b = bones(f), r = f[1], R = r + .0028; soft.push(ball(b[0], r * 1.05)); for (let i = 0; i < 3; i++) soft.push(rod(b[i], b[i + 1], r * (1 - i * .05), r * (.95 - i * .05)), ball(b[i + 1], r * (.98 - i * .05)));
    for (const [i, u, v, p, q] of [[0, .16, .62, 1.06, 1], [0, .55, 1.04, 1.1, 1.03], [1, -.02, .52, 1.05, .98], [1, .46, 1.02, 1.06, .98], [2, 0, .95, 1.01, .86]]) hard.push(lame(on(b, i, u), on(b, i, v), between(b[i], b[i + 1]), R * p, R * q)); // two plates to a bone, one over the fingertip
    hard.push(ball(b[1].clone().addScaledVector(b[1].clone().setY(0).normalize(), R * .55), R * .74, [1, .9, 1]), ball(V(b[0].x + .006, b[0].y, b[0].z + .003), R * 1.02, [1.05, .84, 1.12])); }
  for (let i = 0; i < 3; i++) { soft.push(rod(THUMB[i], THUMB[i + 1], .0145 - i * .001, .0138 - i * .001), ball(THUMB[i + 1], .0137 - i * .001)); hard.push(lame(on(THUMB, i, i ? .05 : .45), on(THUMB, i, 1.02), between(THUMB[i], THUMB[i + 1]).normalize().add(V(0, .75, 0)), .0168 - i * .001, .0158 - i * .001, 1.6)); }
  // over the back of the hand: raised down the middle, furrowed between the bones, tucked in all round
  const plate = (z0, z1, off) => grid(24, 10, (u, v) => { const c = 1 - u * 2, edge = v < .01 || v > .99 || u < .01 || u > .99, arch = Math.sqrt(Math.max(0, 1 - (c * .93) ** 2)); return V(.012 + arch * (.03 + .011 * Math.sin(Math.min(1, v * 1.15) * 1.7)) + .0045 * Math.exp(-c * c * 14) * (1 - v * .6) + .0016 * v * Math.cos(c * Math.PI * 4) + off - (edge ? .006 : 0), c * (.041 + .007 * v) + .001, z0 + (z1 - z0) * v); });
  hard.push(plate(-.076, -.004, .004), plate(-.022, .003, .0066)); return { soft: join(soft, s), hard: join(hard, s) };
};

const X = V(), Y = V(), Z = V(), A = V(), B = V(), P = V(), M = new T.Matrix4(), q0 = new T.Quaternion();
// each hand closes round what is in it: thumb along the grip, wrist towards the forearm. Only the shapes turn, never the hand that carries the weapon. Called once a frame, in play and in replays
export const clench = (rig, axe) => {
  for (const f of rig.side) { const two = f.s > 0 && axe.parent === rig.side[1].hand; Y.set(0, 1, 0).applyQuaternion(f.hand.quaternion);
    if (two) { A.set(0, 1, 0).applyQuaternion(rig.side[1].hand.quaternion); P.subVectors(f.hand.position, rig.side[1].hand.position); const near = 1 - smooth((B.crossVectors(P, A).length() - .05) / .12); if (near > 0) Y.lerp(A, near).normalize(); } // the second hand on the haft
    Z.set(0, 1, 0).applyQuaternion(f.fa.quaternion); X.crossVectors(Y, Z); if (X.lengthSq() < 1e-4) continue; X.normalize(); Z.crossVectors(X, Y); q0.copy(f.hand.quaternion).invert().multiply(_q.setFromRotationMatrix(M.makeBasis(X, Y, Z))); for (const m of f.fist) m.quaternion.copy(q0); }
};
const _q = new T.Quaternion();
