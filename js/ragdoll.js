// Ragdoll: takes over a Rig at the moment of death. Joints become particles tied by distance limits,
// muscle tone fades out over the first half second so the body buckles and topples instead of crumpling at once.
import * as T from 'three';
import { V, rnd, clamp, lerp } from './rig.js';
import { RAD } from './models.js';
import { ground } from './ground.js';

const DT = 1 / 120, G = 15, ITER = 12, Y = V(0, 1, 0);
const _a = V(), _b = V(), _c = V(), _m = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion();
function basis(out, u, v) { _a.copy(u).normalize(); _c.crossVectors(_a, v).normalize(); _b.crossVectors(_c, _a); return out.setFromRotationMatrix(_m.makeBasis(_a, _b, _c)); }
const frame = (lu, lv) => { const inv = basis(new T.Quaternion(), lu, lv).invert(); return (u, v, out) => basis(out, u, v).multiply(inv); }; // rotation taking local (lu,lv) onto world (u,v)

class Body { // particles + limits
  constructor() { this.p = []; this.c = []; }
  add(pos, r, w = 1) { const q = { x: pos.clone(), o: pos.clone(), v: V(), r, w, s: pos.clone(), hit: 0 }; this.p.push(q); return q; }
  tie(a, b, lo = 1, hi = lo, k = 1, fade = 0) { const d = a.x.distanceTo(b.x) || .001; this.c.push({ a, b, lo: d * lo, hi: d * hi, k, fade }); }
  apart(a, b, min) { this.c.push({ a, b, lo: min, hi: 1e9, k: .6, fade: 0 }); }
  step(t) {
    for (const p of this.p) { p.o.copy(p.x); p.v.y -= G * DT; p.v.multiplyScalar(.9965).clampLength(0, 14); p.x.addScaledVector(p.v, DT); }
    for (let i = 0; i < ITER; i++) {
      for (const c of this.c) { let k = c.k; if (c.fade) { k *= 1 - t / c.fade; if (k <= 0) continue; } _a.subVectors(c.b.x, c.a.x); const d = _a.length() || 1e-5, L = d < c.lo ? c.lo : d > c.hi ? c.hi : d; if (L === d) continue; const f = k * (d - L) / d / (c.a.w + c.b.w); c.a.x.addScaledVector(_a, f * c.a.w); c.b.x.addScaledVector(_a, -f * c.b.w); }
      if (this.extra) this.extra(t);
      for (const p of this.p) { if (p.x.y > p.r) continue; const f = p.r + ground.at(p.x.x, p.x.z); if (p.x.y < f) p.x.y = f; }
    }
    let e = 0;
    for (const p of this.p) {
      const down = p.x.y <= p.r + .002 && p.x.y <= p.r + ground.at(p.x.x, p.x.z) + .002, fall = p.v.y; p.v.subVectors(p.x, p.o).multiplyScalar(1 / DT);
      if (down) { p.hit = Math.max(p.hit, -fall); const f = Math.exp(-(p.grip ?? 9) * DT); p.v.x *= f; p.v.z *= f; if (p.v.y < 0) p.v.y = 0; if (fall < -2.2) p.v.y += -fall * .16; }
      const r = Math.hypot(p.x.x, p.x.z), R = RAD - .5; if (r > R) { p.x.x *= R / r; p.x.z *= R / r; p.v.x *= .5; p.v.z *= .5; } e = Math.max(e, p.v.lengthSq());
    }
    return e;
  }
}

export class Ragdoll {
  // blow: world direction * strength. props: [{obj, pts:[local points], r}] things that fall from the hands
  constructor(rig, { vel, blow, R, props = [], scene, onThud }) {
    this.rig = rig; const D = rig.D, S = rig.S, b = this.b = new Body(), W = (o, x, y, z) => o.localToWorld(V(x, y, z)); this.t = this.acc = 0; this.onThud = onThud; this.still = 0; rig.root.updateMatrixWorld(true);
    this.inv = rig.body.matrixWorld.clone().invert(); this.invQ = rig.body.getWorldQuaternion(new T.Quaternion()).invert();
    const n = this.n = { M: b.add(W(rig.chest, 0, 0, 0), R.belly * S, .5), C: b.add(W(rig.neck, 0, 0, 0), R.neck * S, .5), H: b.add(W(rig.neck, 0, R.headY, 0), R.head * S, .8), F: b.add(W(rig.neck, 0, R.face[0], R.face[1]), R.face[2] * S, .8) };
    this.L = rig.side.map(f => ({ f, S: b.add(W(rig.chest, f.s * D.shW, D.shY, D.shZ || 0), R.shoulder * S, .55), E: b.add(f.fa.getWorldPosition(V()), R.elbow * S), W: b.add(f.hand.getWorldPosition(V()), R.wrist * S), P: b.add(W(rig.hips, f.s * D.hipW, -.05, 0), R.hip * S, .5), K: b.add(f.sh.getWorldPosition(V()), R.knee * S), A: b.add(D.hockZ ? f.mt.getWorldPosition(V()) : W(f.ft, 0, D.hockY, 0), R.ankle * S), T: b.add(D.hockZ ? f.ft.getWorldPosition(V()).setY(Math.max(R.toe * S - rig.sink, f.ft.getWorldPosition(V()).y)) : W(f.ft, 0, .035, .15), R.toe * S) }));
    const [l, r] = this.L, { M, C, H, F } = n;
    // rigid chest, rigid pelvis, a spine that bends and twists a little
    for (const [x, y] of [[M, C], [M, l.S], [M, r.S], [l.S, r.S], [C, l.S], [C, r.S], [M, l.P], [M, r.P], [l.P, r.P], [C, H], [C, F], [H, F]]) b.tie(x, y);
    for (const [x, y] of [[C, l.P], [C, r.P], [l.S, l.P], [r.S, r.P]]) b.tie(x, y, .8, 1.13, .8); for (const [x, y] of [[l.S, r.P], [r.S, l.P]]) b.tie(x, y, .82, 1.12, .8);
    b.tie(H, M, .86, 1.12, .7); for (const s of [l.S, r.S]) { b.tie(H, s, .72, 1.3, .7); b.tie(F, s, .62, 1.35, .7); } b.tie(F, M, .72, 1.45, .7);
    const len = (x, y) => x.x.distanceTo(y.x), torso = (R.belly + R.wrist) * S * .85;
    for (const q of this.L) {
      b.tie(q.S, q.E); b.tie(q.E, q.W); b.tie(q.P, q.K); b.tie(q.K, q.A); b.tie(q.A, q.T); b.tie(q.T, q.K, .8, 1.14, .8);
      const arm = len(q.S, q.E) + len(q.E, q.W), leg = len(q.P, q.K) + len(q.K, q.A); b.c.push({ a: q.S, b: q.W, lo: arm * .42, hi: arm * .985, k: .8, fade: 0 }, { a: q.P, b: q.A, lo: leg * .4, hi: leg * .985, k: .8, fade: 0 });
      b.apart(q.E, M, torso); b.apart(q.W, M, torso); b.apart(q.K, M, torso * 1.1); b.apart(q.W, H, R.head * S);
      // muscle tone, fading: legs give first, then the trunk
      b.tie(q.P, q.A, 1, 1, .32, .42); b.tie(q.K, M, 1, 1, .2, .55); b.tie(q.S, q.W, 1, 1, .12, .5); b.tie(q.S, q.K, 1, 1, .1, .5); q.A.grip = q.T.grip = 40;
      for (const [k, x, y] of [['ua', 'S', 'E'], ['fa', 'E', 'W'], ['th', 'P', 'K'], ['sh', 'K', 'A'], ['mt', 'A', 'T']]) q[k + 'Q'] = this.aim(q.f[k].getWorldQuaternion(new T.Quaternion()), _a.subVectors(q[y].x, q[x].x).normalize());
      q.handRel = q.faQ.clone().invert().multiply(q.f.hand.getWorldQuaternion(new T.Quaternion())); q.footRel = (D.hockZ ? q.mtQ : q.shQ).clone().invert().multiply(q.f.ft.getWorldQuaternion(new T.Quaternion()));
    }
    b.apart(l.K, r.K, R.knee * S * 1.7); b.apart(l.A, r.A, R.ankle * S * 2);
    // knees fold forwards only
    const fw = V(), pf = V(); b.extra = () => { pf.crossVectors(_b.subVectors(l.P.x, r.P.x), fw.subVectors(M.x, l.P.x).add(_c.subVectors(M.x, r.P.x))).normalize(); for (const q of this.L) { _a.addVectors(q.P.x, q.A.x).multiplyScalar(.5).sub(q.K.x).negate(); const d = _a.dot(pf); if (d < 0) { q.K.x.addScaledVector(pf, -d * .35); q.A.x.addScaledVector(pf, d * .12); } } };
    const lowest = Math.min(...this.L.map(q => q.A.x.y)), top = Math.max(H.x.y - lowest, .5);
    for (const p of b.p) { const h = clamp((p.x.y - lowest) / top); p.v.copy(vel).addScaledVector(blow, .15 + 1.05 * h * h).add(V(rnd(-.25, .25), 0, rnd(-.25, .25))); } const tw = rnd(-1, 1) * blow.length() * .3; l.S.v.addScaledVector(V(-blow.z, 0, blow.x).normalize(), 0); l.S.v.addScaledVector(blow, tw / (blow.length() || 1)); r.S.v.addScaledVector(blow, -tw / (blow.length() || 1));
    this.qChest = frame(V(2 * D.shW, 0, 0), V(0, D.shY, D.shZ || 0)); this.qHips = frame(V(2 * D.hipW, 0, 0), V(0, D.spine + .05, 0)); this.qHead = frame(V(0, R.headY, 0), V(0, R.face[0], R.face[1]));
    // things that were in the hands
    this.props = props.filter(q => q.obj.visible).map(q => { const o = q.obj, home = { parent: o.parent, p: o.position.clone(), q: o.quaternion.clone() }, bd = new Body(), pts = q.pts.map(p => bd.add(o.localToWorld(V(...p)), q.r)); scene.attach(o); for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) bd.tie(pts[i], pts[j]); const spin = V(rnd(-1.5, 1.5), rnd(.3, 1.4), rnd(-1.5, 1.5)); pts.forEach((p, i) => { p.v.copy(vel).addScaledVector(blow, .5).addScaledVector(spin, i % 2 ? 1 : .3); p.grip = 7; }); return { o, home, bd, pts, loc: q.pts.map(p => V(...p)), Q: o.quaternion.clone(), f: pts.length > 2 ? frame(V(...q.pts[1]).sub(V(...q.pts[0])), V(...q.pts[2]).sub(V(...q.pts[0]))) : null }; });
    this.thud = false;
  }
  aim(q, dir) { _b.set(0, 1, 0).applyQuaternion(q); return q.premultiply(_q2.setFromUnitVectors(_b, dir)); } // least-twist turn of +Y onto dir
  get chest() { return this.n.C.s; } get pelvis() { return this.n.M.s; }
  tug(at, dir, f) { let best = null, d = 1e9; for (const p of this.b.p) { const q = p.x.distanceToSquared(at); if (q < d) { d = q; best = p; } } best.v.addScaledVector(dir, f); best.v.y += f * .35; this.still = 0; this.t = Math.min(this.t, 5); } // something pulls at the body
  update(h) {
    if (this.still < .7) {
      this.acc = Math.min(this.acc + h, .1);
      while (this.acc >= DT) { this.acc -= DT; this.t += DT; const e = this.b.step(this.t); let e2 = 0; for (const q of this.props) e2 = Math.max(e2, q.bd.step(this.t)); this.still = this.t > 1.2 && e < .012 && e2 < .02 ? this.still + DT : 0; if (this.t > 6) this.still = 1;
        if (!this.thud && [this.n.M, this.n.C, this.L[0].S, this.L[1].S].some(p => p.hit > 1.6)) { this.thud = true; this.onThud?.(this.n.C.x); } if (this.t > .45) for (const q of this.L) q.A.grip = q.T.grip = 9; }
    }
    const k = this.acc / DT; for (const p of this.b.p) p.s.lerpVectors(p.x, V().copy(p.x).addScaledVector(p.v, DT), this.still ? 0 : k); this.pose();
    for (const q of this.props) { const s = q.pts.map(p => V().copy(p.x).addScaledVector(p.v, this.still ? 0 : k * DT)); if (q.f) q.f(V().subVectors(s[1], s[0]), V().subVectors(s[2], s[0]), q.Q); else this.aim(q.Q, V().subVectors(s[1], s[0]).normalize()); q.o.quaternion.copy(q.Q); q.o.position.copy(s[0]).sub(q.loc[0].clone().applyQuaternion(q.Q)); }
  }
  pose() {
    const R = this.rig, D = R.D, S = R.S, { M, C, H, F } = this.n, [l, r] = this.L, put = (o, p, q) => { o.position.copy(p).applyMatrix4(this.inv); o.quaternion.copy(this.invQ).multiply(q); };
    const qh = this.qHips(V().subVectors(l.P.s, r.P.s), V().addVectors(l.P.s, r.P.s).multiplyScalar(-.5).add(M.s), new T.Quaternion()), qc = this.qChest(V().subVectors(l.S.s, r.S.s), V().addVectors(l.S.s, r.S.s).multiplyScalar(.5).sub(M.s), new T.Quaternion()), qn = this.qHead(V().subVectors(H.s, C.s), V().subVectors(F.s, C.s), new T.Quaternion());
    put(R.hips, V(0, -D.spine * S, 0).applyQuaternion(qh).add(M.s), qh); R.chest.quaternion.copy(qh).invert().multiply(qc); R.neck.quaternion.copy(qc).invert().multiply(qn);
    for (const q of this.L) {
      const f = q.f; for (const [k, x, y] of [['ua', 'S', 'E'], ['fa', 'E', 'W'], ['th', 'P', 'K'], ['sh', 'K', 'A']]) { this.aim(q[k + 'Q'], V().subVectors(q[y].s, q[x].s).normalize()); put(f[k], q[x].s, q[k + 'Q']); }
      put(f.hand, q.W.s, _q.copy(q.faQ).multiply(q.handRel)); let base = q.shQ; if (D.hockZ) { this.aim(q.mtQ, V().subVectors(q.T.s, q.A.s).normalize()); put(f.mt, q.A.s, q.mtQ); base = q.mtQ; }
      _q.copy(base).multiply(q.footRel); put(f.ft, D.hockZ ? q.T.s : V(0, -D.hockY * S, 0).applyQuaternion(_q).add(q.A.s), _q);
    }
    R.root.updateMatrixWorld(true);
  }
  dispose() { for (const q of this.props) { q.home.parent.add(q.o); q.o.position.copy(q.home.p); q.o.quaternion.copy(q.home.q); } this.props = []; }
}
