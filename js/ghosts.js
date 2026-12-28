// Blue afterimages: the knight's pose is stamped along his path and fades. Each armour piece is one instanced
// mesh holding every stamp of it, so a whole trail costs about as much to draw as one extra knight.
import * as T from 'three';
import { V, rnd, clamp } from './rig.js';
import { Trail } from './fx.js';

const MAX = 10, LIFE = .72, NIL = new T.Matrix4().makeScale(0, 0, 0);
// an instanced mesh cannot draw a shape that bends (the plates at his hips, hips.js): the copies hang straight
const still = g => { if (!g.morphAttributes.position) return g; const q = new T.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.boundingSphere = g.boundingSphere; return q; };
export class Ghosts {
  constructor(g, player) {
    this.g = g; this.P = player; this.n = 0; this.live = Array.from({ length: MAX }, () => ({ t: 9, k: 0 })); this.gap = 0; this.time = { value: 0 }; this.acc = 0;
    const vert = 'varying vec3 vn,ve; varying float a,wy; void main(){ vec4 w=instanceMatrix*vec4(position,1.); wy=w.y; a=instanceColor.r; vec4 e=viewMatrix*w; ve=normalize(-e.xyz); vn=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*e; }';
    const frag = 'varying vec3 vn,ve; varying float a,wy; uniform float t; void main(){ float f=pow(1.-abs(dot(normalize(vn),ve)),1.6); float s=.5+.5*sin(wy*26.-t*15.); float al=a*(.46+.5*f+.12*s); if(al<.01)discard; gl_FragColor=vec4(mix(vec3(.10,.36,.98),vec3(.80,.94,1.),clamp(f*.95+.16*s,0.,1.)),al); }';
    this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.time }, vertexShader: vert, fragmentShader: frag });
    this.pre = new T.ShaderMaterial({ colorWrite: false, uniforms: { t: this.time }, vertexShader: vert, fragmentShader: 'varying float a; void main(){ if(a<.02)discard; gl_FragColor=vec4(1.); }', transparent: true }); // depth first, so only the outer skin of each copy shows
    this.parts = player.stains.m.filter(({ m, isCape }) => !isCape && m !== player.flask && m.geometry.boundingSphere.radius * m.getWorldScale(V()).x > .055).map(({ m }) => { const geo = still(m.geometry), q = new T.InstancedMesh(geo, this.mat, MAX); for (let i = 0; i < MAX; i++) { q.setMatrixAt(i, NIL); q.setColorAt(i, new T.Color(0, 0, 0)); } q.frustumCulled = false; q.visible = false; q.renderOrder = 2; g.scene.add(q); const d = new T.InstancedMesh(geo, this.pre, MAX); d.instanceMatrix = q.instanceMatrix; d.instanceColor = q.instanceColor; d.frustumCulled = false; d.visible = false; d.renderOrder = 1.9; g.scene.add(d); return { m, q, d }; });
    // the cape is live cloth, so each stamp keeps its own copy
    this.capes = this.live.map(() => { const geo = player.cape.mesh.geometry.clone(), m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x3f8dff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 2; g.scene.add(m); return m; });
    this.silk = new Trail(g.scene, 0x6cb2ff, .4); this.silk.gain = .28; // sheet of light drawn out behind the body
  }
  stamp(k = 1) {
    const i = this.n++ % MAX; this.live[i] = { t: 0, k }; for (const { m, q } of this.parts) { let on = m.visible; for (let p = m.parent; on && p; p = p.parent) on = p.visible; q.setMatrixAt(i, on ? m.matrixWorld : NIL); q.instanceMatrix.needsUpdate = true; }
    const c = this.capes[i]; c.geometry.attributes.position.array.set(this.P.cape.mesh.geometry.attributes.position.array); c.geometry.attributes.position.needsUpdate = true;
  }
  // every physics step while he slides
  step(h, on) {
    if (!on) { this.gap = 0; return; } const { P, g } = this, y = P.rig.yaw, p = P.pos; this.gap -= P.vel.length() * h; if (this.gap <= 0) { this.gap = 1.05; this.stamp(); }
    P.rig.hips.getWorldPosition(this.a ||= V()); this.silk.push(V(p.x, .06, p.z), V(this.a.x, this.a.y + .35, this.a.z));
    this.acc += h * 150; while (this.acc > 1) { this.acc--; const s = rnd(-.4, .4), b = rnd(0, .5); g.fx.p(p.x - Math.sin(y) * b + Math.cos(y) * s, rnd(.08, 1.45), p.z - Math.cos(y) * b - Math.sin(y) * s, rnd(-.25, .25), rnd(-.1, .5), rnd(-.25, .25), { l: rnd(.35, 1.05), s: rnd(.02, .06), s1: .005, c: Math.random() < .35 ? [.88, .96, 1] : [.28, .6, 1], a: .95, d: 1.5 }); }
  }
  update(dt) {
    this.time.value += dt; this.silk.update(dt); let any = false; const c = this.col ||= new T.Color();
    this.live.forEach((l, i) => { const was = l.t < LIFE; l.t += dt; const a = clamp(1 - l.t / LIFE) ** 1.5 * l.k, on = l.t < LIFE; any ||= on; if (!on && !was) return; c.setRGB(a, 0, 0, T.LinearSRGBColorSpace); for (const { q } of this.parts) { q.setColorAt(i, c); q.instanceColor.needsUpdate = true; } this.capes[i].visible = on; this.capes[i].material.opacity = a * .34; });
    for (const { q, d } of this.parts) q.visible = d.visible = any;
  }
  clear() { for (const l of this.live) l.t = 9; this.silk.a = []; for (const m of this.capes) m.visible = false; for (const { q, d } of this.parts) q.visible = d.visible = false; }
}
