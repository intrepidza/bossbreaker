// The outline every bell in Mother Veyra's crypt is turned from, and one light, merged bell for the ones that come in numbers.
import * as T from 'three';
import { clamp, lerp, smooth } from './rig.js';
import { Sheet, no, mix } from './mouth.js';

const TAU = Math.PI * 2, HUE = { bronze: new T.Color(0x6e4f26), green: new T.Color(0x3d5a4c) };
export const BELL = [[.03, .02], [.12, .015], [.2, -.03], [.255, -.12], [.275, -.3], [.3, -.5], [.345, -.66], [.42, -.79], [.475, -.86], [.485, -.9], [.47, -.905]]; // radius, height, from the crown down
export const FOOT = 1.04, WIDE = .82; // bellShape(): how far its mouth is below its origin, and the radius there
export function bellShape() { // one merged, cheap bell for the falling ones
  const S = new Sheet(), P = BELL.length - 1, k = 1.7; for (const f of [1, .9]) S.grid(26, 16, (u, v) => { const a = u * TAU, w = v * P, i = Math.min(P - 1, Math.floor(w)), e = w - i, r = lerp(BELL[i][0], BELL[i + 1][0], e) * k * f; return [Math.sin(a) * r, lerp(BELL[i][1], BELL[i + 1][1], e) * k + .5, Math.cos(a) * r]; }, (u, v, q) => mix(HUE.bronze, HUE.green, smooth(clamp((no(q[0] * 4, q[1] * 3, q[2] * 4) - .46) * 4)) * .8).multiplyScalar(f < 1 ? .3 : .8 + .4 * no(q[0] * 30, q[1] * 30, q[2] * 30)), f < 1);
  const g = S.mesh(new T.MeshBasicMaterial()).geometry; return g;
}
