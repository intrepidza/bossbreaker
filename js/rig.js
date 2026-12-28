// Procedural character rig: keyframed pose channels + IK limbs + world-planted feet + flinch springs.
// Character space: +Z forward, +Y up, LEFT is +X, RIGHT is -X. Positive pitch leans forward.
import * as T from 'three';
import { ground } from './ground.js';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (a, b, max) => a + clamp(wrap(b - a), -max, max);
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

// ---------- pose channels ----------
export const CH = ('hx hy hz hp hw hr cp cw cr np nw nr ' +      // hips offset+rot, chest rot (relative), head rot (absolute)
  'rx ry rz bx by bz lx ly lz sx sy sz ' +                       // right hand + blade/finger dir, left hand + shield/finger dir
  'tp tr ty jw fw flx fly flz frx fry frz').split(' ');          // tumble, lift, jaw, feet-local weight + targets
export const I = Object.fromEntries(CH.map((c, i) => [c, i]));
export const NC = CH.length;
export function pose(o, base) {
  const p = new Float32Array(NC); if (base) p.set(base);
  for (const k in o) if (k in I) p[I[k]] = o[k];
  return p;
}

// Keys inherit from the previous key; `_:1` resets to the base pose first.
export function makeClip(base, def) {
  const ts = [], ps = []; let prev = base;
  for (const [t, o] of def.keys) { const p = pose(o, o._ ? base : prev); ts.push(t); ps.push(p); prev = p; }
  const n = ts.length, ms = ps.map(() => new Float32Array(NC));
  // monotone cubic tangents: smooth through mid keys, dead stop at extremes, no overshoot
  for (let c = 0; c < NC; c++) for (let k = 1; k < n - 1; k++) {
    const h0 = ts[k] - ts[k - 1], h1 = ts[k + 1] - ts[k];
    const d0 = (ps[k][c] - ps[k - 1][c]) / h0, d1 = (ps[k + 1][c] - ps[k][c]) / h1;
    if (d0 * d1 > 0) { const a = 2 * h1 + h0, b = h1 + 2 * h0; ms[k][c] = (a + b) / (a / d0 + b / d1); }
  }
  return { ...def, ts, ps, ms, dur: def.dur ?? ts[n - 1] };
}
export function sample(clip, t, out) {
  const { ts, ps, ms } = clip, n = ts.length;
  if (t <= ts[0]) { out.set(ps[0]); return; }
  if (t >= ts[n - 1]) { out.set(ps[n - 1]); return; }
  let k = 0; while (ts[k + 1] < t) k++;
  const h = ts[k + 1] - ts[k], u = (t - ts[k]) / h, u2 = u * u, u3 = u2 * u;
  const a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * h, c = 3 * u2 - 2 * u3, d = (u3 - u2) * h;
  const p0 = ps[k], p1 = ps[k + 1], m0 = ms[k], m1 = ms[k + 1];
  for (let i = 0; i < NC; i++) out[i] = a * p0[i] + b * m0[i] + c * p1[i] + d * m1[i];
}
// Root-motion speed at t for moves [[t0,t1,dist],...]
export function rootSpeed(moves, t, dist) {
  let v = 0;
  if (moves) moves.forEach((m, i) => {
    if (t >= m[0] && t < m[1]) { const u = (t - m[0]) / (m[1] - m[0]); v += (dist ? dist(m, i) : m[2]) * 6 * u * (1 - u) / (m[1] - m[0]); }
  });
  return v;
}

// ---------- helpers ----------
const _x = V(), _y = V(), _z = V(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ');
function basisY(obj, dir, hint) { // obj +Y along dir, +Z as close to hint as possible
  _y.copy(dir).normalize(); _x.crossVectors(_y, hint);
  if (_x.lengthSq() < 1e-6) _x.crossVectors(_y, _z.set(.31, .2, .93));
  _x.normalize(); _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, _z); obj.quaternion.setFromRotationMatrix(_m);
}
function basisZ(obj, dir, up) {
  _z.copy(dir).normalize(); _x.crossVectors(up, _z);
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
  _x.normalize(); _y.crossVectors(_z, _x); _m.makeBasis(_x, _y, _z); obj.quaternion.setFromRotationMatrix(_m);
}
const _d = V(), _p = V(), _mid = V(), _end = V();
export function ik2(a, t, l1, l2, pole, up, lo) {
  _d.subVectors(t, a); const D = clamp(_d.length(), Math.abs(l1 - l2) + .02, l1 + l2 - .002); _d.normalize();
  const c = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), h = Math.sqrt(1 - c * c) * l1;
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  _mid.copy(a).addScaledVector(_d, c * l1).addScaledVector(_p, h);
  _end.copy(a).addScaledVector(_d, D);
  up.position.copy(a); basisY(up, _d.subVectors(_mid, a), pole);
  lo.position.copy(_mid); basisY(lo, _d.subVectors(_end, _mid), pole);
  return _end;
}
export function limb(len, r0, r1, mat, seg = 8) {
  const g = new T.CylinderGeometry(r1, r0, len, seg); g.translate(0, len / 2, 0);
  const m = new T.Mesh(g, mat); m.castShadow = true; return m;
}
// Closest distance between segments p1q1 and p2q2 (writes closest point on the first to `out`)
const s1 = V(), s2 = V(), s3 = V();
export function segDist(p1, q1, p2, q2, out) {
  s1.subVectors(q1, p1); s2.subVectors(q2, p2); s3.subVectors(p1, p2);
  const a = s1.lengthSq(), e = s2.lengthSq(), f = s2.dot(s3); let s = 0, t = 0;
  if (a < 1e-9) t = e < 1e-9 ? 0 : clamp(f / e);
  else {
    const c = s1.dot(s3);
    if (e < 1e-9) s = clamp(-c / a);
    else {
      const b = s1.dot(s2), den = a * e - b * b; s = den > 1e-9 ? clamp((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    }
  }
  s1.multiplyScalar(s).add(p1); s2.multiplyScalar(t).add(p2); if (out) out.copy(s1);
  return s1.distanceTo(s2);
}

// Where an elbow should be, for a rig with hinge set. The hand is already placed, so the elbow can only sit somewhere on a circle round the line from shoulder to hand;
// this picks the spot where the forearm folds the way an elbow really does, close to where it was a moment ago and to the usual one (pole). All of it is worked out in the chest's own space.
const _i = new T.Matrix4(), _a = V(), _l = V(), _g = V(), _w = V(), _k = V(), _h = V();
export function hinge(pole, a, t, l1, l2, chest, f, h, claw) {
  _i.copy(chest).invert(); _a.copy(a).applyMatrix4(_i); _l.copy(t).applyMatrix4(_i).sub(_a); const D = clamp(_l.length(), Math.abs(l1 - l2) + .02, l1 + l2 - .002); _l.normalize();
  const c = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), r = Math.sqrt(1 - c * c), was = f.elbow, K = .02 / Math.max(h, .002);
  _g.copy(pole).transformDirection(_i); _g.addScaledVector(_l, -_g.dot(_l)); if (_g.lengthSq() < 1e-6) return pole; _g.normalize(); _w.crossVectors(_l, _g);
  _h.copy(claw).transformDirection(_i);
  const cost = q => { const C = Math.cos(q), S = Math.sin(q), x = _g.x * C + _w.x * S, y = _g.y * C + _w.y * S, z = _g.z * C + _w.z * S, ux = _l.x * c + x * r, uy = _l.y * c + y * r, uz = _l.z * c + z * r; // u: along the upper arm
    const m = uz / Math.max(.05, 1 - uy), k = l1 * r / l2, lx = _l.x * (D - c * l1) / l2 - x * k, ly = _l.y * (D - c * l1) / l2 - y * k, lz = _l.z * (D - c * l1) / l2 - z * k, on = lx * ux + ly * uy + lz * uz, back = (lx - on * ux) * m * ux + (ly - on * uy) * m * (uy - 1) - (lz - on * uz) * (1 - m * uz); // how far the forearm folds the wrong way
    const over = 1 - smooth((uy - .45) / .4), bad = Math.max(0, back + .1) * over, e = f.s * (_a.x + ux * l1), into = Math.max(0, .42 - e); const bent = Math.max(0, .5 - lx * _h.x - ly * _h.y - lz * _h.z); /* and the wrist does not fold double */ const wing = Math.max(0, uy - Math.max(0, _l.y) - .1); /* nor does the elbow ride up over the shoulder with the hand hanging from it */ let v = 4 * bad * bad + 3 * wing * wing + 1.2 * bent * bent + .3 * (1 - C) + 2 * into * into; // raised overhead, an arm does fold back; and an elbow keeps out of the ribs
    if (was) v += K * ((_a.x + ux * l1 - was.x) ** 2 + (_a.y + uy * l1 - was.y) ** 2 + (_a.z + uz * l1 - was.z) ** 2); return v; };
  let best = 0, low = Infinity; for (let i = 0; i < 24; i++) { const q = i * Math.PI / 12, v = cost(q); if (v < low) { low = v; best = q; } } for (let d = Math.PI / 24; d > .002; d /= 2) for (const q of [best - d, best + d]) { const v = cost(q); if (v < low) { low = v; best = q; } }
  _k.copy(_g).multiplyScalar(Math.cos(best)).addScaledVector(_w, Math.sin(best)); (f.elbow ||= V()).copy(_a).addScaledVector(_l, c * l1).addScaledVector(_k, r * l1); return pole.copy(_k).transformDirection(chest);
}

// A shield is strapped along the forearm, so the arm has to stay behind it: turns the shield only as far as it must so that the elbow is on its back side, and not straight out behind it either.
const SNUG = [.2, .85], _n = V(), _u = V(), _o = V(), _s = new T.Quaternion(); // how far the elbow stands off the back of the shield: 0 is flat along it, 1 straight out behind
function strapped(f, chest, k) {
  _u.set(0, 1, 0).applyQuaternion(f.fa.quaternion); _n.set(0, 0, 1).applyQuaternion(f.hand.quaternion); const d = _n.dot(_u), w = clamp(d, ...SNUG); if (w === d) return;
  _o.set(1, 0, 0).transformDirection(chest); _o.addScaledVector(_u, -_o.dot(_u)); // when in doubt it turns to face outwards, away from him
  _n.addScaledVector(_u, -d).addScaledVector(_o, Math.max(0, SNUG[0] - d)).normalize().multiplyScalar(Math.sqrt(1 - w * w)).addScaledVector(_u, w);
  _s.copy(f.hand.quaternion); basisZ(f.hand, _n, Y); f.hand.quaternion.copy(_s.slerp(f.hand.quaternion, k));
}

// ---------- rig ----------
const AHEAD = { y: 0, p: 0 }, WRIST = .95, _k4 = new T.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), a0 = V(), a1 = V(), a2 = V(), a3 = V(), pole = V();
export class Rig {
  constructor(D, scene) {
    this.D = D;
    const G = () => new T.Group();
    this.root = G(); this.tumble = G(); this.body = G(); this.hips = G(); this.chest = G(); this.neck = G(); this.jaw = G();
    scene.add(this.root); this.root.add(this.tumble); this.tumble.add(this.body);
    this.tumble.position.y = D.pivot; this.body.position.y = -D.pivot;
    this.body.add(this.hips); this.hips.add(this.chest); this.chest.add(this.neck); this.neck.add(this.jaw);
    this.chest.position.y = D.spine; this.neck.position.set(0, D.neckY, D.neckZ || 0);
    this.tumble.rotation.order = 'YXZ';
    // index 0 = left (+X), 1 = right (-X)
    this.side = [1, -1].map(s => {
      const o = { s, ua: G(), fa: G(), hand: G(), th: G(), sh: G(), mt: G(), ft: G(), pos: V(s * D.stance[0], 0, s * D.stance[1]), yaw: 0, y: 0, pitch: 0, step: -1, from: V(), to: V(), fromYaw: 0, off: V(), wasDown: true, idle: 0, toe: 0 };
      this.body.add(o.ua, o.fa, o.hand, o.th, o.sh, o.mt, o.ft); return o;
    });
    this.yaw = 0; this.phase = 0; this.gaitW = 0; this.gaiting = false;
    this.fl = { p: 0, y: 0, r: 0, vp: 0, vy: 0, vr: 0 };
    this.stand = null; // where each foot rests, if not the same way on both sides: [left, right], each [out to the side, forward, toes turned out]
    this.onStep = null; this.cur = new Float32Array(NC); this.snap = new Float32Array(NC); this.blend = 1; this.blendT = .1;
    this.sink = 0; this.afloat = false; this.chestM = new T.Matrix4(); this.S = 1; // overall size; feet are planted in world space, so gait distances scale with it
  }
  // freeze current pose and cross-fade out of it
  fade(time = .1) {
    this.snap.set(this.cur); this.blend = 0; this.blendT = time;
    const k = Math.round(this.snap[I.tp] / (Math.PI * 2)); this.snap[I.tp] -= k * Math.PI * 2;
  }
  flinch(p, y, r) { this.fl.vp += p; this.fl.vy += y; this.fl.vr += r; }
  resetFeet() { for (const f of this.side) { this.home(f, f.pos); f.step = -1; f.yaw = this.yaw; f.toe = this.toes(f); f.y = 0; f.off.set(0, 0, 0); } this.sink = -ground.at(this.root.position.x, this.root.position.z); }
  toes(f) { return this.stand ? this.stand[f.s > 0 ? 0 : 1][2] * f.s : 0; }
  home(f, out) {
    const q = this.stand?.[f.s > 0 ? 0 : 1], [x, z] = q || this.D.stance, c = Math.cos(this.yaw), s = Math.sin(this.yaw), lx = f.s * x * this.S, lz = (q ? z : f.s * z) * this.S;
    return out.set(this.root.position.x + lx * c + lz * s, 0, this.root.position.z - lx * s + lz * c);
  }
  feet(h, gait, vel) {
    const D = this.D, Z = this.S, sp = Math.hypot(vel.x, vel.z);
    gait = gait && sp > .25;
    if (gait) {
      const run = clamp((sp / Z - D.walk) / (D.run - D.walk)), sprint = clamp((sp / Z - D.run) / 2.5), stride = Z * lerp(D.strideW, D.strideR, run) * lerp(.55, 1, clamp(sp / Z / D.walk)) * (1 + .28 * sprint), duty = lerp(.62, D.runDuty ?? .38, run) - .07 * sprint, lead = lerp(.5, D.lead ?? .5, run); // lead: share of the stance spent ahead of the hips; less of it means landing under the body and driving out behind
      if (!this.gaiting) { this.gaiting = true; this.phase = .02; for (const f of this.side) f.off.copy(f.pos).setY(f.y), f.fresh = true; }
      this.phase += sp * h / stride; this.run = run;
      const c = Math.cos(this.yaw), s = Math.sin(this.yaw), S = stride * duty, dx = vel.x / sp, dz = vel.z / sp;
      for (const f of this.side) {
        const u = ((this.phase + (f.s > 0 ? .5 : 0)) % 1 + 1) % 1; let al, y = 0, pt = 0; const down = u < duty;
        if (down) { const k = u / duty; al = S * (lead - k); pt = smooth((k - .6) / .4) * lerp(.45, .7, run); y = pt * D.heel * Z; }
        else { const k = (u - duty) / (1 - duty); al = S * (lead - 1 + smooth(k)); y = Z * lerp(D.liftW, D.liftR, run) * Math.sin(Math.PI * Math.pow(k, .8)); pt = lerp(.45 + run * .7, -.25 + run * .13, k); if (D.kick) { const e = Math.sin(Math.PI * clamp(k / .62)); y += D.kick * run * e * (1 + sprint * .5); pt += .55 * run * e; al += S * .13 * run * Math.sin(Math.PI * clamp((k - .45) / .55)); } } // heel kicks up behind, knee drives, foot reaches then pulls back to meet the ground
        if (down && !f.wasDown && this.onStep) this.onStep(sp, f); f.wasDown = down;
        const lx = Z * f.s * D.stance[0] * lerp(.9, .55, run); a0.set(this.root.position.x + lx * c + dx * al, y, this.root.position.z - lx * s + dz * al);
        if (f.fresh) { f.off.sub(a0); f.fresh = false; }
        f.off.multiplyScalar(Math.exp(-16 * h)); f.pos.set(a0.x + f.off.x, 0, a0.z + f.off.z); f.y = Math.max(0, a0.y + f.off.y);
        f.yaw += wrap(this.yaw - f.yaw) * (1 - Math.exp(-14 * h)); f.pitch = damp(f.pitch, pt, 30, h); f.step = -1;
      }
    } else {
      // planted: a foot stays locked to the ground until the body has moved far enough to need a step
      if (this.gaiting) { this.gaiting = false; for (const f of this.side) if (f.y > .02) this.startStep(f, vel); }
      this.side.forEach((f, i) => {
        const o = this.side[1 - i], d = this.home(f, a0).distanceTo(f.pos), tw = Math.abs(wrap(this.yaw - f.yaw));
        if (f.step < 0) {
          f.idle += h; const need = Z * D.stepMin * (sp > .6 ? 1 : f.idle > .35 ? .3 : 1);
          if ((d > need || tw > .7) && (o.step < 0 || d > Z * D.stepMin * 2.4) && d >= this.home(o, a1).distanceTo(o.pos) * (o.step < 0 ? .98 : 0)) this.startStep(f, vel);
          f.y = damp(f.y, 0, 25, h); f.pitch = damp(f.pitch, 0, 20, h);
        } else {
          f.step += h / D.stepT; this.home(f, f.to).addScaledVector(vel, D.stepT * .5 * (1 - clamp(f.step))); f.to.y = 0;
          const k = smooth(f.step); f.pos.lerpVectors(f.from, f.to, k); f.y = lerp(f.fromY, 0, k) + Math.sin(Math.PI * clamp(f.step)) * Z * D.liftW * clamp(f.from.distanceTo(f.to) / .4, .25, 1);
          f.yaw = f.fromYaw + wrap(this.yaw - f.fromYaw) * k; f.pitch = Math.sin(Math.PI * clamp(f.step)) * .3;
          if (f.step >= 1) { f.step = -1; f.idle = 0; if (this.onStep) this.onStep(sp, f); }
        }
      });
    }
  }
  startStep(f) { f.step = 0; f.from.copy(f.pos); f.fromY = f.y; f.fromYaw = f.yaw; }

  apply(target, h) {
    const D = this.D, p = this.cur;
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + h / this.blendT); const k = smooth(this.blend); for (let i = 0; i < NC; i++) p[i] = lerp(this.snap[i], target[i], k); }
    else p.set(target);
    const F = this.fl, K = D.flK || 190, C = D.flC || 15;
    for (const k of ['p', 'y', 'r']) { F['v' + k] += (-K * F[k] - C * F['v' + k]) * h; F[k] = clamp(F[k] + F['v' + k] * h, -.9, .9); }
    this.root.rotation.y = this.yaw; this.root.scale.setScalar(this.S);
    this.tumble.rotation.set(p[I.tp], 0, p[I.tr]); this.sink = damp(this.sink, this.afloat ? 0 : -ground.at(this.root.position.x, this.root.position.z), 13, h); // the whole body rides down into a crater
    this.tumble.position.y = D.pivot + p[I.ty] - this.sink / this.S;
    this.hips.position.set(p[I.hx], D.hipH + p[I.hy], p[I.hz]);
    this.hips.quaternion.setFromEuler(_e.set(p[I.hp] + F.p * .35, p[I.hw] + F.y * .3, p[I.hr] + F.r * .35));
    this.chest.quaternion.setFromEuler(_e.set(p[I.cp] + F.p * .8, p[I.cw] + F.y * .8, p[I.cr] + F.r * .8));
    const L = this.gaze ? this.gaze(p, h) : AHEAD; // where he is looking, on top of the pose
    this.neck.quaternion.copy(this.hips.quaternion).multiply(this.chest.quaternion).invert()
      .multiply(_q.setFromEuler(_e.set(p[I.np] + L.p + F.p * 1.3, p[I.nw] + L.y + F.y * 1.2, p[I.nr] + F.r)));
    this.jaw.rotation.x = p[I.jw] * (this.gape || 1); /* gape: under 1 for a jaw too heavy to swing right down */
    if (this.lung !== undefined) { const l = this.lung; this.chest.scale.set(1 + l * .085, 1 + l * .04, 1 + l * .15); this.neck.scale.set(1 / this.chest.scale.x, 1 / this.chest.scale.y, 1 / this.chest.scale.z); } // ribcage fills; the head keeps its size
    this.hips.updateMatrix(); this.chest.updateMatrix(); this.chestM.multiplyMatrices(this.hips.matrix, this.chest.matrix);
    for (const f of this.side) {
      const L = f.s > 0, o = L ? I.lx : I.rx, q = L ? I.sx : I.bx;
      a0.set(f.s * D.shW, D.shY, D.shZ || 0).applyMatrix4(this.chestM);
      a1.set(p[o] + F.y * .25, p[o + 1] - Math.abs(F.p) * .1, p[o + 2] + F.p * .3);
      pole.set(f.s * .75, -1, -.45); if (f.bend?.w) pole.lerp(f.bend.v, f.bend.w); /* bend: somewhere else for this elbow to point */ const l1 = D.ua * (f.long || 1), l2 = D.fa * (f.long || 1); /* long: an arm that has outgrown the other */ let e = ik2(a0, a1, l1, l2, pole, f.ua, f.fa);
      if (this.hinge) { a3.set(0, 1, 0).applyQuaternion(f.fa.quaternion); a3.add(a2.set(p[q], p[q + 1], p[q + 2])).normalize(); hinge(pole, a0, a1, l1, l2, this.chestM, f, h, a3); e = ik2(a0, a1, l1, l2, pole, f.ua, f.fa);
        a2.set(0, 1, 0).applyQuaternion(f.fa.quaternion); const w = a2.angleTo(a3), k = (1 - (f.strike || 0)) * clamp((w - WRIST) / Math.max(w, .01)); if (k > 0) { _q.setFromUnitVectors(a3, a2); a3.applyQuaternion(_q.slerp(_k4.identity(), 1 - k)); } } // while he strikes, his claws point exactly where the move was drawn to point them, so what they hit does not change; otherwise a wrist bends only so far
      f.hand.position.copy(e); if (this.hinge) a2.set(0, 0, 0); else a2.set(p[q], p[q + 1], p[q + 2]); if (!this.hinge) a3.set(0, 1, 0).applyQuaternion(f.fa.quaternion);
      if (D.claws) basisY(f.hand, a2.add(a3), pole.set(-f.s * .6, -.7, -.45));
      else if (L) { basisZ(f.hand, a2, Y); if (this.strap > .01) strapped(f, this.chestM, this.strap); }
      else { const k = this.inline || 0; if (k > 0) { a2.normalize().lerp(a3, k); a3.lerp(X, k); } basisY(f.hand, a2, a3); } // inline: 1 = blade carries on in a straight line from the forearm
    }
    this.hold?.(h); // a second hand on what the first one carries
    // legs
    this.root.updateMatrixWorld(true);
    const fw = clamp(p[I.fw]);
    for (const f of this.side) {
      const o = f.s > 0 ? I.flx : I.frx;
      a1.copy(f.pos); a1.y = f.y + ground.at(f.pos.x, f.pos.z); this.body.worldToLocal(a1); // each foot finds its own footing
      if (fw > 0) {
        a2.set(p[o], p[o + 1], p[o + 2]); a1.lerp(a2, fw);
        if (fw > .5) { a3.copy(a1); this.body.localToWorld(a3); f.pos.set(a3.x, 0, a3.z); f.y = Math.max(0, a3.y + this.sink); f.yaw = this.yaw; f.step = -1; }
      }
      if (this.stand) f.toe = damp(f.toe, this.gaiting ? 0 : this.toes(f), 12, h); // toes point ahead while he walks
      const fy = wrap(f.yaw + f.toe - this.yaw) * (1 - fw);
      a0.set(f.s * D.hipW, -.05, 0).applyMatrix4(this.hips.matrix);
      a2.set(a1.x - Math.sin(fy) * D.hockZ, a1.y + D.hockY, a1.z - Math.cos(fy) * D.hockZ);
      if (D.ankle) a2.set(0, D.hockY, 0).applyEuler(_e.set(f.pitch + fw * .5, fy, 0, 'YXZ')).add(a1); // ankle: the shin meets the boot where it tips, not straight above the sole
      const e = ik2(a0, a2, D.th, D.sh, pole.set(f.s * .22 + Math.sin(fy) * .5, .15, 1), f.th, f.sh);
      f.ft.position.copy(a1); f.ft.rotation.set(f.pitch + fw * .5, fy, 0, 'YXZ');
      if (D.hockZ) { f.mt.position.copy(e); basisY(f.mt, a3.subVectors(a1, e).setY(a3.y + .06), pole); }
      else if (D.ankle) f.ft.position.set(0, -D.hockY, 0).applyEuler(f.ft.rotation).add(e);
      else f.ft.position.copy(e).y -= D.hockY;
    }
    this.root.updateMatrixWorld(true);
  }
}
