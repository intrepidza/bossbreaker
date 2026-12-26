// Wind for the cyclone, and the green light of a flask. Visual only.
import * as T from 'three';
import { V, rnd, clamp, damp } from './rig.js';

const NOISE = 'float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }\n';
export class Whirl { // nested funnels of torn, spiralling streaks over a swirl of dust on the ground
  // o: wide, tall: how much bigger than the knight's own; floor: radius of the swirl of dust; faint: how strongly that swirl shows
  constructor(g, { wide = 1, tall = 1, floor = 3, faint = 1 } = {}) {
    this.wide = wide; this.tall = tall; this.g = g; this.pow = { value: 0 }; this.time = { value: 0 }; this.group = new T.Group(); this.group.visible = false; g.scene.add(this.group); this.acc = 0;
    for (const [r0, r1, H, a, dir, n] of [[1.25, 2.05, 2.5, .62, 1, 5], [.95, 1.6, 2.9, .5, 1.45, 4], [1.6, 2.35, 1.5, .42, .75, 7]]) {
      const geo = new T.CylinderGeometry(r1, r0, H, 40, 10, true); geo.translate(0, H / 2 + .04, 0); const m = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { p: this.pow, t: this.time, a: { value: a }, d: { value: dir }, n: { value: n } },
        vertexShader: NOISE + 'varying vec2 u; uniform float t,p,d; void main(){ u=uv; vec3 q=position; float w=1.+(ns(vec2(uv.y*3.,t*3.*d))-.5)*.28; q.xz*=w*(.55+.45*p); q.y*=.35+.65*p; q.x+=sin(uv.y*4.+t*9.)*.1*uv.y; q.z+=cos(uv.y*4.+t*9.)*.1*uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }',
        fragmentShader: NOISE + `varying vec2 u; uniform float t,p,a,d,n; void main(){ float s=u.x+t*3.4*d+u.y*.55; // the streaks climb as they circle
          float c=fract(s)*n; float k=ns(vec2(floor(c*1.)+.5+c*.9,u.y*9.-t*2.))*.45+ns(vec2(s*n*2.2,u.y*26.+sin(s*6.283)*2.))*.75; float edge=smoothstep(0.,.14,u.y)*smoothstep(1.,.55,u.y); float al=smoothstep(.62,.92,k)*edge*a*p; if(al<.012)discard; gl_FragColor=vec4(mix(vec3(.72,.66,.56),vec3(1.,.98,.94),smoothstep(.7,1.,k)),al); }` }));
      m.scale.set(wide, tall, wide); m.frustumCulled = false; m.renderOrder = 3; this.group.add(m);
    }
    const s = new T.Mesh(new T.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { p: this.pow, t: this.time, f: { value: faint } }, vertexShader: 'varying vec2 v; void main(){ v=position.xz/3.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: NOISE + 'varying vec2 v; uniform float p,t,f; void main(){ float r=length(v); if(r>1.)discard; float a=atan(v.y,v.x); float k=ns(vec2(a*2.6+log(r+.05)*5.+t*17.,r*5.))*.6+ns(vec2(a*5.+log(r+.05)*9.+t*24.,r*12.))*.4; float al=smoothstep(.5,.85,k)*smoothstep(1.,.6,r)*smoothstep(.12,.34,r)*.6*p*f; gl_FragColor=vec4(.74,.67,.56,al); }' }));
    s.scale.set(floor / 3, 1, floor / 3); s.position.y = .04; s.renderOrder = 2; this.group.add(s);
  }
  still() { this.pow.value = 0; this.group.visible = false; }
  update(dt, on, pos) {
    this.time.value += dt; this.pow.value = damp(this.pow.value, on ? 1 : 0, on ? 13 : 5.5, dt); const p = this.pow.value; this.group.visible = p > .015; if (!this.group.visible) return; this.group.position.set(pos.x, 0, pos.z); if (!on) return;
    const fx = this.g.fx; this.acc += dt * 130; while (this.acc > 1) { this.acc--; const a = rnd(6.28), r = rnd(1, 2.3) * this.wide, v = rnd(8, 14) * this.wide, leaf = Math.random() < .3; // grit and shreds dragged round and up
      fx.p(pos.x + Math.cos(a) * r, rnd(.05, 1.7) * this.tall, pos.z + Math.sin(a) * r, Math.sin(a) * v - Math.cos(a) * 3.5, rnd(1, 4.5), -Math.cos(a) * v - Math.sin(a) * 3.5, leaf ? { l: rnd(.25, .5), s: rnd(.04, .08), c: [.27, .2, .14], g: 2, d: 1.6 } : { l: rnd(.18, .4), s: rnd(.1, .22), s1: rnd(.35, .6), c: [.66, .6, .5], a: .3, d: 2.2 }); }
    this.g.trauma = Math.max(this.g.trauma, .24);
  }
}

let tex;
const glowTex = () => { if (tex) return tex; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(240,255,235,1)'); r.addColorStop(.16, 'rgba(150,255,140,.9)'); r.addColorStop(.45, 'rgba(50,220,80,.38)'); r.addColorStop(1, 'rgba(20,160,60,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return tex = new T.CanvasTexture(c); };
export class Mend { // flask swells with green light, bursts as he swallows, then the light runs through him
  constructor(g, player) {
    this.g = g; this.P = player; const sp = o => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, toneMapped: false, opacity: 0 })); s.renderOrder = o; s.visible = false; g.scene.add(s); return s; }; this.orb = sp(5); this.aura = sp(2); this.burst = 0; this.acc = 0;
    this.mats = [...new Set(player.stains.m.map(q => q.m.material))].filter(m => m !== player.bladeMat && m !== player.flask.material && !m.emissiveMap); for (const m of this.mats) { m.emissive.setHex(0x2dff5a); m.emissiveIntensity = 0; }
    this.ring = new T.Mesh(new T.RingGeometry(.86, 1, 56).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x6dff7d, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide })); this.ring.visible = false; this.ring.renderOrder = 2; g.scene.add(this.ring);
  }
  flash() { const { P, g } = this, fx = g.fx, p = P.pos; this.burst = 1; for (let i = 0; i < 46; i++) { const a = rnd(6.28), r = rnd(.2, .65); fx.p(p.x + Math.cos(a) * r, rnd(.05, 1.5), p.z + Math.sin(a) * r, Math.sin(a) * 1.3, rnd(.8, 3.2), -Math.cos(a) * 1.3, { l: rnd(.5, 1.3), s: rnd(.04, .1), s1: .01, c: Math.random() < .3 ? [.85, 1, .8] : [.3, 1, .4], a: .95, d: .7 }); } }
  reset() { this.burst = 0; this.update(0); }
  update(dt) {
    const { P, g } = this, fx = g.fx, on = P.state === 'drink' && P.flask.visible, t = P.t; this.burst = Math.max(0, this.burst - dt / 1.25); const b = this.burst, e = b * b;
    const k = on ? clamp((t - .12) / .5) : 0, pop = on ? Math.max(0, 1 - Math.abs(t - .74) / .13) : 0, pulse = 1 + Math.sin(g.real * 21) * .13; P.flask.material.emissiveIntensity = 1.2 + k * 2.2 * pulse + pop * 5;
    this.orb.visible = on; if (on) { P.flask.getWorldPosition(this.orb.position); this.orb.scale.setScalar((.3 + k * .5) * pulse + pop * 2.1); this.orb.material.opacity = .35 + k * .5 + pop * .4; fx.light.color.setRGB(.3, 1, .4); fx.light.position.copy(this.orb.position); fx.light.intensity = 5 + k * 9 * pulse + pop * 34;
      this.acc += dt * 34 * k; while (this.acc > 1) { this.acc--; const q = this.orb.position; fx.p(q.x + rnd(-.06, .06), q.y, q.z + rnd(-.06, .06), rnd(-.5, .5), rnd(.2, 1.3), rnd(-.5, .5), { l: rnd(.25, .6), s: rnd(.025, .06), s1: .01, c: [.45, 1, .5], a: .9 }); } }
    this.aura.visible = this.ring.visible = b > .01; if (b > .01) { P.rig.chest.getWorldPosition(this.aura.position); this.aura.position.y -= .15; this.aura.scale.set(1.9 + (1 - b) * 1.3, 2.7 + (1 - b) * .9, 1); this.aura.material.opacity = e * .75; this.ring.position.set(P.pos.x, .06, P.pos.z); const s = .4 + (1 - e) * 2.1; this.ring.scale.set(s, 1, s); this.ring.material.opacity = e * .85; if (!on && fx.light.intensity < e * 16) { fx.light.color.setRGB(.3, 1, .4); fx.light.position.copy(this.aura.position); fx.light.intensity = e * 16; } }
    for (const m of this.mats) m.emissiveIntensity = e * .34;
  }
}
