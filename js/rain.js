// Heavy rain that comes with the enrage storm and leaves with it: slanting drops all round the camera, a grey curtain further off,
// splashes on the flagstones (and down in the craters), wet dark stone, and the sound of it. All show: nothing here changes the fight.
import * as T from 'three';
import { V, rnd, clamp, smooth, lerp } from './rig.js';
import { wind } from './wind.js';
import { ground } from './ground.js';
import { audio } from './audio.js';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches ? .45 : 1, FALL = 17, BOX = 26, TOP = 12, DROPS = 5600, HITS = 760;
export class Rain {
  constructor(g, { floors, fog }) {
    this.g = g; this.fog = fog; this.far = fog.far; this.amt = 0; this.off = V(); this.t = 0;
    this.u = { off: { value: this.off }, c: { value: V() }, v: { value: V(0, -1, 0) }, amt: { value: 0 }, lit: { value: 1 }, t: { value: 0 } };
    const quad = n => { const q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.instanceCount = n; return q; };
    const mesh = (geo, vs, fs) => { const m = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: this.u, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; g.scene.add(m); return m; };
    // drops wrap round inside a box that follows the view
    const q = quad(DROPS), s = new Float32Array(DROPS * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); q.setAttribute('s', new T.InstancedBufferAttribute(s, 4));
    this.drops = mesh(q, `attribute vec4 s; uniform vec3 off,c,v; uniform float amt; varying vec2 u; varying float a;
      void main(){ u=position.xy+.5; float sp=.85+s.w*.3; vec2 b=vec2(${BOX}.); vec2 xz=mod(s.xy*b+off.xz*sp-c.xz,b)-b*.5+c.xz; float y=mod(s.z*${TOP}.+off.y*sp,${TOP}.); vec3 p=vec3(xz.x,y,xz.y), d=normalize(v), eye=normalize(cameraPosition-p), side=normalize(cross(d,eye)); float cam=length(cameraPosition-p);
        p+=d*position.y*(.5+s.w*.65)+side*position.x*(.008+cam*.0011); a=smoothstep(.7,2.2,cam)*smoothstep(${BOX / 2}.,${BOX / 2 - 4}.,length(xz-c.xz))*step(s.w*.999,amt)*smoothstep(0.,.3,y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      'varying vec2 u; varying float a; uniform float lit; void main(){ float e=smoothstep(0.,.3,u.y)*smoothstep(1.,.6,u.y)*smoothstep(.5,.15,abs(u.x-.5)); float al=e*a*.42*lit; if(al<.01)discard; gl_FragColor=vec4(vec3(.80,.82,.84)*lit,al); }');
    // sheets of rain in the distance
    this.sheet = mesh(new T.CylinderGeometry(17, 17, 26, 40, 1, true), 'varying vec2 u; uniform vec3 c; void main(){ u=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(c.x,11.,c.z),1.); }',
      `varying vec2 u; uniform float t,amt,lit; float h(float n){ return fract(sin(n*91.7)*43758.5); }
      float lay(float n,float sp,float sl){ float x=(u.x+u.y*sl)*n, i=floor(x), f=fract(x), y=fract(u.y*(2.2+h(i)*1.6)+t*sp*(.8+h(i+7.)*.4)+h(i+3.)); return smoothstep(.5,.1,abs(f-.5))*smoothstep(0.,.25,y)*smoothstep(1.,.55,y)*step(.35,h(i+11.)); }
      void main(){ float a=lay(520.,1.9,.02)*.6+lay(300.,1.5,.03)*.5; a=(a*.21+.07)*amt*lit*smoothstep(0.,.12,u.y)*smoothstep(1.,.7,u.y); if(a<.004)discard; gl_FragColor=vec4(vec3(.66,.68,.70)*lit,a); }`); this.sheet.renderOrder = -5;
    // splashes: a ring on the stone and a little crown standing over it
    const r = new T.InstancedBufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, -1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); r.setAttribute('k', new T.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1)); r.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); r.instanceCount = HITS;
    this.hp = new Float32Array(HITS * 4); this.ha = new T.InstancedBufferAttribute(this.hp, 4); this.ha.setUsage(T.DynamicDrawUsage); r.setAttribute('h', this.ha); this.life = Float32Array.from({ length: HITS }, () => rnd(.3));
    this.hits = mesh(r, `attribute float k; attribute vec4 h; varying vec2 u; varying float vk,l; void main(){ vk=k; l=h.w; vec3 p=h.xyz; if(k<.5){ u=position.xz; p+=vec3(position.x,0.,position.z)*(.05+.2*l); p.y+=.02; } else { u=vec2(position.x,position.y); vec3 e=cameraPosition-p; vec2 s=normalize(vec2(e.z,-e.x)); p+=vec3(s.x,0.,s.y)*position.x*(.03+.07*l)+vec3(0.,position.y*(.06+.17*sin(min(l*1.3,1.)*3.14)),0.); } gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      'varying vec2 u; varying float vk,l; uniform float lit,amt; void main(){ if(l>=1.)discard; float a; if(vk<.5){ float d=length(u); a=smoothstep(.62,.85,d)*smoothstep(1.,.88,d)*(1.-l)*.75; } else { float x=abs(u.x), e=abs(x-u.y*.75-.12); a=smoothstep(.2,.02,e)*(1.-u.y)*(1.-l)*1.05; } a*=lit; if(a<.02)discard; gl_FragColor=vec4(vec3(.84,.86,.88)*lit,a); }');
    this.soak = [...floors, ...g.fx.craters.list.map(c => c.m.material), g.fx.craters.sm.material, g.fx.dm.material].map(m => ({ m, c: m.color.clone(), r: m.roughness })); this.reset(true);
  }
  reset(keep) { this.amt = this.wet = 0; this.show(keep); this.damp(); audio.rain(0); }
  show(on) { this.drops.visible = this.sheet.visible = this.hits.visible = !!on; }
  damp() { const w = this.wet; for (const { m, c, r } of this.soak) { m.color.copy(c).multiplyScalar(1 - .34 * w); m.roughness = lerp(r, .56, w); } this.fog.far = lerp(this.far, this.far * .72, this.amt); } // wet stone is darker and catches the light
  update(dt) {
    const g = this.g, st = g.storm.level; const want = smooth(clamp((st - .2) / .8)); if (!want && !this.wet && !this.amt) return;
    this.amt = want; this.wet = clamp(this.wet + dt * (want > .3 ? .28 : -.12)); this.show(this.amt > .001); this.damp(); audio.rain(this.amt * CALM);
    const u = this.u, w = wind; u.v.value.set(w.x * 2.6, -FALL, w.z * 2.6); this.off.addScaledVector(u.v.value, dt); this.t += dt; u.t.value = this.t; u.amt.value = this.amt * CALM; u.lit.value = .8 + g.storm.glow * .9; const y = g.camYaw(), c = g.cam.position; u.c.value.set(c.x + Math.sin(y) * 7, 0, c.z + Math.cos(y) * 7);
    if (this.amt <= .001) return; const n = HITS * this.amt * CALM, h = this.hp;
    for (let i = 0; i < HITS; i++) { this.life[i] -= dt; const k = i * 4; if (this.life[i] <= 0) { this.life[i] += .26; if (this.life[i] <= 0) this.life[i] = rnd(.26); const a = rnd(6.283), r = Math.sqrt(Math.random()) * 12, x = u.c.value.x + Math.sin(a) * r, z = u.c.value.z + Math.cos(a) * r; h[k] = x; h[k + 1] = i < n && x * x + z * z < 23 * 23 ? ground.at(x, z) : -50; h[k + 2] = z; } h[k + 3] = 1 - this.life[i] / .26; }
    this.ha.needsUpdate = true;
  }
}
