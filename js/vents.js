// Grated vents set into the flagstones. Each glows, smokes and rattles before a column of fire comes up.
import * as T from 'three';
import { V, rnd, clamp, damp, smooth, wrap } from './rig.js';
import { VENTS } from './models.js';
import { sfx } from './audio.js';
import { PUP_HP } from './hyena.js';

const WARN = 1.25, BURN = 1.7, TICK = .4; // seconds of warning; seconds of fire; how often it re-lights whoever is inside
const HOT = `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }\n`;
// layers: [radius scale, height, opacity, noise seed]
function makeFlame(scene, rad, pow, time, layers) {
  const fire = new T.Group(); fire.visible = false; scene.add(fire);
  for (const [R, H, a, s] of layers) { const fg = new T.CylinderGeometry(rad * R * .72, rad * R, H, 18, 8, true); fg.translate(0, H / 2, 0); const m = new T.Mesh(fg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { p: pow, t: time, s: { value: s }, a: { value: a } }, vertexShader: HOT + 'varying vec2 u; uniform float t,s,p; void main(){ u=uv; vec3 q=position; float w=uv.y*uv.y; q.x+=(ns(vec2(uv.y*3.-t*4.,s))-.5)*w*1.1; q.z+=(ns(vec2(uv.y*3.-t*4.+9.,s))-.5)*w*1.1; q.xz*=1.+(ns(vec2(uv.x*7.,uv.y*4.-t*6.+s))-.5)*.5; q.y*=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }',
      fragmentShader: HOT + 'varying vec2 u; uniform float t,s,p,a; void main(){ float x=abs(u.x-.5)*2.; float n=ns(vec2(x*5.+s,u.y*4.5-t*7.))*.6+ns(vec2(x*11.-s,u.y*10.-t*12.))*.4; float d=n*1.25+.42-u.y*1.15; if(a<.6) d=n*1.5+.1-u.y*.75-smoothstep(.1,0.,u.y)*.3; float k=smoothstep(.28,.55,d); vec3 c=mix(vec3(.72,.09,.01),vec3(1.,.4,.04),smoothstep(.35,.7,d)); c=mix(c,vec3(1.,.86,.45),smoothstep(.75,1.15,d)); gl_FragColor=vec4(c,k*a*min(1.,p*1.5)); }' })); m.renderOrder = 3; m.frustumCulled = false; fire.add(m); }
  return fire;
}
export const BURNS = 3; // seconds anyone stays ablaze after touching fire
// Fire clinging to a fighter: a thin shroud of flame plus licks and embers off each limb.
export class Ablaze {
  constructor(g, who, rad, H, alpha) { this.g = g; this.who = who; this.pow = { value: 0 }; this.time = { value: rnd(50) }; this.fire = makeFlame(g.scene, rad, this.pow, this.time, [[1, H, alpha, 1.7], [.6, H * 1.15, alpha, 5.2]]); const R = who.rig; this.parts = [R.hips, R.chest, R.chest, R.neck, ...R.side.flatMap(f => [f.ua, f.fa, f.th, f.sh])]; this.rad = rad; }
  update(h) {
    const w = this.who, on = w.burn > 0, S = w.rig.S, fx = this.g.fx; this.time.value += h; this.pow.value = damp(this.pow.value, on ? clamp(w.burn * 2, .3, 1) : 0, on ? 14 : 7, h); const k = this.pow.value; this.fire.visible = k > .03; if (!this.fire.visible) return;
    w.rig.hips.getWorldPosition(v0); this.fire.position.set(v0.x, w.pos.y, v0.z); const low = clamp(v0.y / (w.rig.D.hipH * S), .45, 1); this.fire.scale.set(S * (1.5 - low * .5), S * low, S * (1.5 - low * .5)); // hugs a body that is down
    for (let n = h * (this.rad > .6 ? 210 : 120) * k; n > 0; n--) { if (n < 1 && Math.random() > n) break; this.parts[Math.random() * this.parts.length | 0].getWorldPosition(v0); const r = this.rad * .4 * S, z = (this.rad > .6 ? .34 : .2) * S; fx.p(v0.x + rnd(-r, r), v0.y + rnd(-r, r), v0.z + rnd(-r, r), rnd(-.4, .4), rnd(1.2, 2.8), rnd(-.4, .4), { l: rnd(.25, .55), s: z, s1: z * .15, c: Math.random() < .35 ? [1, .8, .35] : [1, .38, .05], a: .75, d: .6 }); }
    if (Math.random() < h * 9 * k) fx.p(v0.x, w.pos.y + w.rig.D.hipH * 1.9 * S, v0.z, rnd(-.3, .3), 1.8, rnd(-.3, .3), { l: 1.1, s: .35 * S, s1: 1.1 * S, c: [.15, .13, .12], a: .35, d: .6 });
  }
}
const v0 = V();
class Vent {
  constructor(g, q) {
    this.g = g; this.q = q; const mid = (q.a0 + q.a1) / 2, r = (q.r0 + q.r1) / 2; this.c = V(Math.cos(mid) * r, 0, Math.sin(mid) * r); this.rad = Math.min((q.r1 - q.r0) / 2, (q.a1 - q.a0) * r / 2);
    // coals under the grate
    const sh = new T.Shape(), n = 8, at = (R, A) => [Math.cos(A) * R, -Math.sin(A) * R]; for (let i = 0; i <= n; i++) sh[i ? 'lineTo' : 'moveTo'](...at(q.r1, q.a0 + (q.a1 - q.a0) * i / n)); for (let i = n; i >= 0; i--) sh.lineTo(...at(q.r0, q.a0 + (q.a1 - q.a0) * i / n));
    const cg = new T.ShapeGeometry(sh); cg.rotateX(-Math.PI / 2); this.heat = { value: 0 }; this.time = { value: rnd(50) };
    const coal = new T.Mesh(cg, new T.ShaderMaterial({ uniforms: { k: this.heat, t: this.time }, vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: HOT + 'varying vec2 v; uniform float k,t; void main(){ float n=ns(v*5.+t*.4)*.6+ns(v*13.-t*.9)*.4; float e=clamp(k*1.5-n*.8,0.,1.); vec3 c=mix(vec3(.022,.017,.015),vec3(.75,.09,.01),smoothstep(0.,.4,e)); c=mix(c,vec3(1.,.66,.2),smoothstep(.4,1.,e)); gl_FragColor=vec4(c,1.); }' })); coal.position.y = .014; g.scene.add(coal);
    // grate: curved cross bars inside a heavy frame
    const iron = this.iron = new T.MeshStandardMaterial({ color: 0x4a423c, metalness: .6, roughness: .55, emissive: 0xff4a08, emissiveIntensity: 0 }), bars = []; const arc = (R, w, y) => { const m = Math.max(2, Math.ceil((q.a1 - q.a0) * R / .5)); for (let i = 0; i < m; i++) { const A = q.a0 + (q.a1 - q.a0) * (i + .5) / m; bars.push([Math.cos(A) * R, y, Math.sin(A) * R, -A + Math.PI / 2, (q.a1 - q.a0) * R / m + .02, w]); } };
    for (let i = 0; i <= 8; i++) arc(q.r0 + (q.r1 - q.r0) * (.04 + .92 * i / 8), i % 8 ? .06 : .13, i % 8 ? .04 : .052); for (const u of [.03, .5, .97]) { const A = q.a0 + (q.a1 - q.a0) * u; bars.push([Math.cos(A) * r, u === .5 ? .03 : .052, Math.sin(A) * r, -A, q.r1 - q.r0, u === .5 ? .07 : .13]); }
    this.grate = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), iron, bars.length); const o = new T.Object3D(); bars.forEach((b, i) => { o.position.set(b[0], b[1], b[2]); o.rotation.y = b[3]; o.scale.set(b[4], .055, b[5]); o.updateMatrix(); this.grate.setMatrixAt(i, o.matrix); }); this.grate.castShadow = this.grate.receiveShadow = true; this.grate.frustumCulled = false; g.scene.add(this.grate);
    // flame: nested shells of scrolling noise. Normal blending so it reads against the pale sky.
    this.pow = { value: 0 }; this.fire = makeFlame(g.scene, this.rad, this.pow, this.time, [[1.12, 3.5, .72, 0], [.78, 4, .85, 3.3], [.42, 3.1, 1, 7.1]]); this.fire.position.copy(this.c);
    this.reset();
  }
  reset() { this.state = 'idle'; this.t = 0; this.fire.visible = false; this.pow.value = 0; this.heat.value = .12; this.hitT = new Map(); this.grate.position.y = 0; }
  inside(p, m = .12) { const r = Math.hypot(p.x, p.z), q = this.q, mid = (q.a0 + q.a1) / 2; return r > q.r0 - m && r < q.r1 + m && Math.abs(wrap(Math.atan2(p.z, p.x) - mid)) * r < (q.a1 - q.a0) / 2 * r + m; }
  light() { this.state = 'warn'; this.t = 0; sfx.hiss(); }
  update(h) {
    const { fx, player: P, boss: B, pack } = this.g; this.t += h; this.time.value += h; const puff = (n, v, c, s, a) => { for (let i = 0; i < n; i++) { const k = rnd(6.28), r = Math.sqrt(Math.random()) * this.rad; fx.p(this.c.x + Math.cos(k) * r, .1, this.c.z + Math.sin(k) * r, rnd(-.4, .4), v * rnd(.6, 1.3), rnd(-.4, .4), { l: rnd(.6, 1.2), s, s1: s * 2.4, c, a, d: .8 }); } };
    if (this.state === 'idle') { this.heat.value = damp(this.heat.value, .12 + Math.sin(this.time.value * 1.3) * .05, 2, h); if (Math.random() < h * .8) puff(1, .5, [.34, .31, .28], .25, .22); }
    if (this.state === 'warn') {
      const u = this.t / WARN; this.heat.value = damp(this.heat.value, .3 + u * .8, 8, h); this.grate.position.y = Math.abs(Math.sin(this.t * 41)) * .02 * u; if (Math.random() < h * (14 + 26 * u)) puff(1, 1.6 + u * 1.4, [.24, .21, .19], .3, .42); if (Math.random() < h * 30 * u) this.spark(); this.fire.visible = u > .3; this.pow.value = .05 + .11 * u + Math.sin(this.t * 31) * .015;
      if (u >= 1) { this.state = 'burn'; this.t = 0; this.hitT.clear(); this.fire.visible = true; sfx.fire(); fx.dust(this.c.x, this.c.z, 10, 3, .5, .4); if (this.c.distanceTo(P.pos) < 6) this.g.shake(.3); }
    }
    this.iron.emissiveIntensity = Math.max(0, this.heat.value - .25) * 1.9; // bars go red hot before it blows
    if (this.state === 'burn') {
      const on = smooth(this.t / .14) * (1 - smooth((this.t - BURN + .3) / .3)); this.pow.value = on; this.heat.value = 1.15; for (let i = 0; i < 2; i++) if (Math.random() < h * 60) this.spark(5); if (Math.random() < h * 14) fx.p(this.c.x + rnd(-.4, .4), 3.2, this.c.z + rnd(-.4, .4), rnd(-.5, .5), 2.4, rnd(-.5, .5), { l: 1, s: .6, s1: 1.7, c: [.16, .14, .13], a: .4, d: .6 });
      if (on > .5 && this.g.mode === 'play') {
        const tick = (k, f) => { const n = this.hitT.get(k) ?? 0; if (this.t >= n) { this.hitT.set(k, this.t + TICK); f(); } };
        if (P.pos.y < 3 && this.inside(P.pos)) { if (!P.invulnerable) tick(P, () => P.ignite()); }
        for (const x of pack.alive) if (this.inside(x.pos)) tick(x, () => x.hurt(PUP_HP / 2, V(x.pos.x - this.c.x, 0, x.pos.z - this.c.z).normalize()));
        if (B.alive && B.pos.y < 1 && this.inside(B.pos, .35)) tick(B, () => B.ignite());
      }
      if (this.t > BURN) { this.state = 'idle'; this.t = 0; this.fire.visible = false; this.pow.value = 0; this.grate.position.y = 0; }
    }
  }
  spark(v = 2.5) { this.g.fx.p(this.c.x + rnd(-.6, .6), .1, this.c.z + rnd(-.6, .6), rnd(-1, 1), v * rnd(.5, 1.3), rnd(-1, 1), { l: rnd(.4, .9), s: rnd(.03, .07), s1: .01, c: [1, .55, .12], g: 1.5, d: .5 }); }
}
export class Vents {
  constructor(g) { this.g = g; this.list = VENTS.map(q => new Vent(g, q)); this.lamp = new T.PointLight(0xff7a22, 0, 12); g.scene.add(this.lamp); this.reset(); }
  reset() { for (const v of this.list) v.reset(); this.next = 5; this.lamp.intensity = 0; this.last = null; }
  update(h) {
    const g = this.g; if (g.mode === 'play' && g.active && !g.hold) { this.next -= h; const busy = this.list.filter(v => v.state !== 'idle').length;
      if (this.next <= 0 && busy < 3) { const free = this.list.filter(v => v.state === 'idle' && v !== this.last); this.last = free[Math.random() * free.length | 0]; this.last.light(); this.next = Math.random() < .3 ? rnd(.4, .9) : rnd(3, 6); } } // now and then two go close together
    let hot = null; for (const v of this.list) { v.update(h); if (v.state !== 'idle' && (!hot || v.heat.value + v.pow.value > hot.heat.value + hot.pow.value)) hot = v; }
    const lit = !(hot && hot.state === 'burn') && [g.player, g.boss].find(w => w.burn > 0); if (lit) hot = { c: lit.pos, pow: { value: .45 }, heat: { value: 0 } }; // the lamp follows a burning fighter
    if (hot) this.lamp.position.set(hot.c.x, .6 + hot.pow.value * .9, hot.c.z); this.lamp.intensity = damp(this.lamp.intensity, hot ? hot.pow.value * (34 + Math.sin(g.time * 37) * 7) + hot.heat.value * 3 : 0, 14, h);
  }
}
