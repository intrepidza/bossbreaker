// The bones of Orrun's bare hand, in its three shapes: closed round the sword, one finger out, and spread to take hold. Every finger is three separate bones on a long one through the palm.
// Only what you see: where the hand is, and what it hits, is the rig's.
import * as T from 'three';
import { V, clamp, smooth, lerp } from './rig.js';
import { Sheet } from './mouth.js';

const TAU = Math.PI * 2, UP = V(0, 1, 0), g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), x = V(), y = V(), z = V(), p = V(), q = V();
const frame = (a, b, hint) => { y.subVectors(b, a); const l = y.length(); y.divideScalar(l); x.crossVectors(y, hint); if (x.lengthSq() < 1e-6) x.crossVectors(y, z.set(.3, .2, .9)); x.normalize(); z.crossVectors(x, y); return l; };
// one bone from a to b: a broad base, a waist, and a rounded head with two knuckles. back: the side it bows towards. end: 1 for the last bone, which narrows to a point
const bone = (S, hue, a, b, r, back, end = 0) => { a = V(...a); b = V(...b); const l = frame(a, b, V(...back)); S.grid(12, 18, (u, v) => { const t = u * TAU, c = Math.cos(t), s = Math.sin(t), cap = Math.sqrt(Math.min(1, Math.min(v / .05, (1 - v) / .07) + .0001)), w = end ? .5 * g(v, .05, .16) + lerp(.78, .34, v) + .16 * g(v, .93, .09) : .62 + .5 * g(v, .05, .13) + .48 * g(v, .93, .11), two = end ? 0 : .13 * g(v, .95, .07) * Math.abs(c) - .1 * g(v, .97, .06) * Math.abs(s), k = r * (w + two) * cap, bow = l * .035 * Math.sin(v * Math.PI); return ['x', 'y', 'z'].map(e => a[e] + y[e] * l * v + x[e] * c * k * 1.06 + z[e] * (s * k * (s < 0 ? .84 : 1) + bow)); }, (u, v, o) => hue(o, .35 * (g(v, .97, .06) + g(v, .02, .05)), .4 * g(v, .13, .035) + .35 * g(v, .84, .03))); };

// f: his left side. sword: its +y runs from grip to tip. fore: the meshes of the forearm, drawn back a little when the fist is closed, so the wrist has room behind the grip
export function boneHand(f, { material, put, hue, sword, fore }) {
  const shut = new T.Group(); f.hand.add(shut); // shut: +y up the grip towards the blade, +z to the wrist, +x out of the palm: it is a left hand
  const F = new Sheet(), R = [.0089, .0094, .0089, .0076], knuckle = [], LONG = .06; for (let k = 0; k < 4; k++) { const h = .031 - k * .0205, big = [1, 1.06, 1, .86][k], kn = [-.0335 * big, h, .013]; knuckle.push(V(...kn)); const a = [-.0275, h - .0005, -.0265 * big], b = [.0155, h - .002, -.0305 * big], c = [.0315, h - .003, -.004]; bone(F, hue, kn, a, R[k], [-1, 0, -.6]); bone(F, hue, a, b, R[k] * .86, [-.2, 0, -1]); bone(F, hue, b, c, R[k] * .76, [1, 0, -.4], 1); }
  const root = [.024, .034, .036]; bone(F, hue, root, [.0335, .044, .002], .0098, [1, .3, 0]); bone(F, hue, [.0335, .044, .002], [.0165, .046, -.026], .0086, [1, .2, -.6], 1); put(shut, F, material); knuckle.push(V(...root)); // the thumb closes over the other side
  const palm = knuckle.map((k, i) => { const S = new Sheet(); bone(S, hue, [0, 0, 0], [0, LONG, 0], i === 4 ? .0105 : [.0092, .0095, .0088, .008][i], [0, 0, 1]); return put(shut, S, material); }); // the long bones of the palm reach from wherever the wrist is to the knuckles
  const spread = new Sheet(), out = new Sheet(), b = -f.s, chain = (S, P, r, back) => { for (let i = 0; i < P.length - 1; i++) bone(S, hue, P[i], P[i + 1], r * [1.02, 1, .86, .76][i], back, i === P.length - 2 ? 1 : 0); };
  for (let k = 0; k < 4; k++) { const X = b * (k - 1.5) * -.0215, s = b * (k - 1.5) * -.036, L = [.142, .156, .147, .122][k], r = [.0108, .0112, .0106, .0092][k]; chain(spread, [[X * .45, .003, -.012], [X, .009, .052], [X + s * .5, .022, .052 + L * .46], [X + s * .95, .013, .052 + L * .79], [X + s * 1.08, -.014, .052 + L]], r, [0, 1, 0]); }
  chain(spread, [[b * .012, -.002, -.006], [b * .046, -.008, .03], [b * .072, -.017, .068], [b * .077, -.034, .102]], .0118, [b, .4, 0]);
  for (let k = 0; k < 4; k++) { const X = b * (.02 - k * .0145), Y = .012 - Math.abs(k - 1.2) * .003, r = [.0096, .0098, .0092, .0082][k]; if (!k) chain(out, [[X * .4, Y - .004, -.012], [X, Y, .05], [X, Y + .002, .105], [X, Y, .143], [X, Y - .004, .172]], r, [0, 1, 0]); else chain(out, [[X * .4, Y - .004, -.012], [X, Y, .05 - k * .002], [X, Y - .014, .088 - k * .003], [X, Y - .042, .078 - k * .003], [X, Y - .043, .054 - k * .002]], r, [0, 1, .4]); }
  chain(out, [[b * .014, -.004, -.006], [b * .034, -.014, .026], [b * .024, -.034, .056], [b * .002, -.043, .066]], .0106, [b, -.3, 0]);
  const point = put(f.hand, out, material), open = put(f.hand, spread, material); point.scale.setScalar(1.12); open.scale.setScalar(1.15); point.visible = open.visible = false;
  const e = V(), Y = V(), Z = V(), X = V(), at = V(), was = new T.Quaternion(), to = new T.Quaternion(), m = new T.Matrix4(), inv = new T.Quaternion(); let fresh = true;
  return { shut, point, open,
    // held: both hands are on the sword. Turns the fist so that its fingers close round the grip, with the wrist on the side the arm comes from
    close(dt, held) {
      if (!shut.visible) { for (const o of fore) o.scale.y = 1; fresh = true; return; } f.hand.updateMatrixWorld(true); f.fa.getWorldPosition(e); f.hand.worldToLocal(e); const far = e.length(), back = 1 - .066 / Math.max(.12, far); e.divideScalar(far); for (const o of fore) o.scale.y = back;
      if (held) { sword.getWorldQuaternion(to); f.hand.getWorldQuaternion(inv).invert(); Y.copy(UP).applyQuaternion(to).applyQuaternion(inv); } else Y.copy(UP).addScaledVector(e, -e.y); if (Y.lengthSq() < .01) Y.set(1, 0, 0).addScaledVector(e, -e.x); Y.normalize();
      Z.copy(e).addScaledVector(Y, -e.dot(Y)); const clear = Z.length(); if (clear < .25) { p.set(0, 0, 1).applyQuaternion(shut.quaternion); p.addScaledVector(Y, -p.dot(Y)); Z.addScaledVector(p, (.25 - clear) * 2); } Z.normalize(); X.crossVectors(Y, Z); to.setFromRotationMatrix(m.makeBasis(X, Y, Z)); if (fresh) shut.quaternion.copy(to); else shut.quaternion.slerp(to, 1 - Math.exp(-26 * dt)); fresh = false;
      at.copy(e).multiplyScalar(.064).applyQuaternion(inv.copy(shut.quaternion).invert()); palm.forEach((o, i) => { p.copy(at); p.x += i === 4 ? .006 : -.004; p.y += i === 4 ? .008 : .0105 - i * .007; q.copy(knuckle[i]); const l = frame(p, q, X.set(i === 4 ? 1 : -1, 0, 0)); o.position.copy(p); o.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z)); o.scale.set(1, l / LONG, 1); }); shut.updateMatrixWorld(true);
    } };
}
