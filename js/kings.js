// Orrun's second stage: the dead kings who fly round him as his aura, and the procession of the dead that crosses his hall.
import * as T from 'three';
import { V, rnd, clamp, lerp, smooth, damp } from './rig.js';
import { shade, NOISE } from './shades.js';
import { haunt, GHOSTS } from './spectres.js';
import { sfx } from './audio.js';

const pt = V(), TAU = Math.PI * 2, COURT = 6; // how many kings
const LOOK = `varying vec3 vN,vV,vP; varying vec2 k; varying float F,G; uniform float t; void main(){ if(F<.01)discard; float d=length(vV), rim=pow(1.-abs(dot(normalize(vN),vV/d)),1.5), n=n3(vP*vec3(9.,9.,4.)+vec3(0.,0.,t*5.)); float al=(.26+.7*rim+.25*n)*k.y*smoothstep(1.-F-.12,1.-F+.16,n+.12); al=mix(.85*F,al,k.x)*smoothstep(.5,1.8,d)*THIN; if(al<.01)discard; gl_FragColor=vec4(mix(vec3(.015,.02,.03),mix(mix(vec3(.46,.6,.66),vec3(.24,.62,.46),G),mix(vec3(.93,1.,1.),vec3(.66,1.,.80),G),rim),k.x),al); }`;
const HEAD = 'attribute vec4 a; attribute vec3 color; uniform float t; varying vec3 vN,vV,vP; varying vec2 k; varying float F,G; '; // G: how green
const look = (m, kind, thin, tilt) => haunt(m, kind, NOISE, { fade: 'F', green: 'G', thin, near: '1.8', tilt, vary: 'varying float F,G;' }); // the looks made in Blender (spectres.js)
const TAIL = 'float w=clamp((.1-q.z)/1.8,0.,1.); q.x+=sin(q.z*5.+t*7.+a.w*20.)*.2*w; q.y+=cos(q.z*4.+t*6.+a.w*31.)*.16*w; ';
function many(crowned, n, vertex, uniforms, thin, fine = 1) {
  const src = shade(crowned, fine), q = new T.InstancedBufferGeometry(); q.setIndex(src.index); for (const m of ['position', 'normal', 'color']) q.setAttribute(m, src.attributes[m]); const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); q.setAttribute('a', a); q.instanceCount = n;
  const m = new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms, vertexShader: HEAD + vertex, fragmentShader: NOISE + LOOK.replace('THIN', thin) })); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; return { m, a, q };
}
// ---------- the souls set loose when he dies (reaping.js) ----------
// Each has a mind of its own: out of him, up to the walls and windows, round and round looking for a way out; then the sword calls, and one by one they are dragged down into it.
export class Souls {
  constructor(g, box) {
    this.g = g; this.box = box; this.u = { t: { value: 0 } }; const V_ = `attribute vec4 at,go; void main(){ F=at.w>.001?clamp(at.w*3.,0.,1.)*go.w:0.; G=a.x; if(F<.01){ gl_Position=vec4(2.,2.,2.,1.); return; } k=color.rg; vP=position; vec3 f=normalize(go.xyz), r=normalize(cross(vec3(0.,1.,.001),f)), u=cross(f,r), q=position; ${TAIL.replaceAll('t*', 't*1.5*')} float st=length(go.xyz); q.z*=q.z<0.?1.+min(2.4,st*.11):1.; vec3 p=at.xyz+(r*q.x+u*q.y+f*q.z)*at.w; vN=normalize(r*normal.x+u*normal.y+f*normal.z); vV=cameraPosition-p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`; this.sets = [[false, 90, .55], [true, COURT, 1]].map(([crown, n, fine]) => { const s = many(crown, n, V_, this.u, '.95', fine); for (const k of ['at', 'go']) { s[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); s.q.setAttribute(k, s[k]); } look(s.m, crown ? 'king' : 'soul', '.95'); g.scene.add(s.m); return s; });
    this.L = []; this.eaten = 0;
  }
  still() { this.L = []; this.eaten = 0; for (const s of this.sets) s.m.visible = false; }
  dispose() { for (const s of this.sets) { this.g.scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); } }
  // from: his chest
  loose(from) { this.L = []; this.sets.forEach((s, c) => { s.m.visible = true; for (let i = 0; i < s.at.count; i++) { const y = rnd(TAU), e = rnd(-.1, 1.1), v = rnd(6, 13); s.a.setXYZW(i, c ? 0 : rnd(.1, 1), 0, 0, Math.random()); this.L.push({ s, i, king: !!c, p: from.clone(), v: V(Math.sin(y) * v * Math.cos(e), Math.sin(e) * v, Math.cos(y) * v * Math.cos(e)), z: 0, size: c ? 1.15 : rnd(.75, 1.2), wait: c ? rnd(.1, .4) : rnd(0, .9), way: Math.random() < .5 ? 1 : -1, r: rnd(11, 19), h: rnd(2.5, 11.5), call: c ? 1.4 + i * .14 : rnd(0, 1.35), k: 1 }); } s.a.needsUpdate = true; }); }
  // to: the point of the sword once it calls, or null; age: how long it has been calling. eat(n): one has gone in
  update(h, to, age, eat) {
    if (!this.L.length) return; this.u.t.value += h; const [X, Z0, Z1] = this.box, w = pt; for (const q of this.L) { if (q.k <= 0) continue; if ((q.wait -= h) > 0) continue; q.z = Math.min(1, q.z + h * 2.5);
      if (to && age > q.call) { w.copy(to).sub(q.p); const d = w.length() || .01, pull = Math.min(36, 14 + (age - q.call) * 30); w.multiplyScalar(pull / d); w.x += -(to.z - q.p.z) / d * 5 * q.way * Math.min(1, d / 5); w.z += (to.x - q.p.x) / d * 5 * q.way * Math.min(1, d / 5); q.v.lerp(w, 1 - Math.exp(-(3.5 + (age - q.call) * 5) * h)); q.k = Math.min(q.k, clamp(d / 2.6, .12, 1)); if (d < .45 || d < pull * h * 1.5) { q.k = 0; this.eaten++; eat(q); } }
      else { const a = Math.atan2(q.p.x, q.p.z) + q.way * .5, r = q.r + Math.sin(this.u.t.value * 2 + q.i) * 2; w.set(Math.sin(a) * r, q.h + Math.sin(this.u.t.value * 1.7 + q.i * 2) * 1.6, Math.cos(a) * r).sub(q.p); w.setLength(q.king ? 8 : 11); q.v.lerp(w, 1 - Math.exp(-1.9 * h)); } // beating round the walls
      q.p.addScaledVector(q.v, h); if (q.p.y < .5) q.p.y = .5; q.p.x = clamp(q.p.x, -X, X); q.p.z = clamp(q.p.z, Z0, Z1 + 9); }
    for (const s of this.sets) { for (const q of this.L) if (q.s === s) { s.at.setXYZW(q.i, q.p.x, q.p.y, q.p.z, q.wait > 0 ? 0 : q.size * q.z * q.k); s.go.setXYZW(q.i, q.v.x, q.v.y, q.v.z, 1); } s.at.needsUpdate = s.go.needsUpdate = true; }
  }
}
// ---------- the aura ----------
export class Court {
  constructor(g) {
    this.g = g; this.near = 0; this.here = 0; this.want = 0; this.u = { t: { value: 0 }, o: { value: V() }, near: { value: 0 }, here: { value: 0 } };
    const { m, a } = many(true, COURT, `uniform vec3 o; uniform float near,here; void main(){ float s=a.w, u=smoothstep(.5,1.,near), an=a.x+t*mix(.9,1.5+.5*s,u), R=mix(3.6,1.02+.34*s,u), y=mix(-1.9,.75+1.35*a.y+.22*sin(t*1.3+a.z),smoothstep(0.,.42,near)), z=mix(1.15,.62,u), pitch=mix(1.25,.2+.25*sin(t*.9+a.z),smoothstep(.5,.9,near)); F=here; G=0.; k=color.rg; vP=position; // up out of the floor on their feet, then round him and in
      vec3 f=vec3(cos(an)*cos(pitch),sin(pitch),-sin(an)*cos(pitch)), out_=vec3(sin(an),0.,cos(an)), r=-out_, up=cross(f,r), q=position; ${TAIL} q.x+=w*w*.5*u; /* tails curl after them */ vec3 p=vec3(o.x,0.,o.z)+out_*R+vec3(0.,y,0.)+(r*q.x+up*q.y+f*q.z)*z; vN=normalize(r*normal.x+up*normal.y+f*normal.z); vV=cameraPosition-p; F*=smoothstep(-.05,.25,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, this.u, '.52'); this.m = m; for (let i = 0; i < COURT; i++) a.setXYZW(i, i / COURT * TAU, (i * .618) % 1, i * 2.1, (i * .37) % 1); if (GHOSTS !== 'original') this.spare = new Souls(g, null); /* never shown: with it the souls of his last scene are ready long before they are let loose */ look(m, 'king', '.56', 'pitch*.8'); g.scene.add(m);
  }
  still() { this.near = this.here = this.want = 0; this.m.visible = false; }
  // time: until they close in on him. Up to then they stand round him in a ring
  rise(time) { this.time = time; this.age = 0; this.near = 0; this.here = .01; this.want = 1; }
  leave() { this.want = 0; }
  update(dt, pos) {
    const U = this.u; U.t.value += dt; if (this.want) { this.age += dt; this.near = this.age < this.time ? Math.min(.5, this.age / this.time * .75) : Math.min(1, this.near + dt * 1.3); this.here = Math.min(1, this.here + dt * 1.6); } else { this.here = Math.max(0, this.here - dt * .7); this.near = Math.max(.3, this.near - dt * .5); } this.m.visible = this.here > .01; U.near.value = this.near; U.here.value = this.here; if (!this.m.visible) return; U.o.value.set(pos.x, 0, pos.z);
    const c = smooth(clamp(this.near * 2 - 1)) * this.here; if (Math.random() < dt * 46 * c) { const a = rnd(TAU), r = rnd(.25, .7); this.g.fx.p(pos.x + Math.sin(a) * r, rnd(.05, 1.7), pos.z + Math.cos(a) * r, Math.cos(a) * .8, rnd(.5, 1.6), -Math.sin(a) * .8, { l: rnd(.6, 1.2), s: rnd(.05, .12), s1: rnd(.2, .4), c: [.62, .8, .86], a: rnd(.08, .22), d: 1 }); }
  }
}
// ---------- the procession ----------
// Three lanes light up side by side from wall to wall; then a crowd of the dead pours down each. The gaps between them are safe.
export const MARCH = { half: 1.2, apart: 6.2, warn: 1.5, pour: 1.9, v: 19, dmg: 14 }, SOULS = 30; // apart: from the middle of one lane to the middle of the next. A roll out of one has to end short of the next
class Lane {
  constructor(g, t) {
    this.on = false; this.o = V(); this.len = 1; const u = this.u = { t, o: { value: V() }, d: { value: V(0, 0, 1) }, L: { value: 30 } };
    const { m, a } = many(false, SOULS, `uniform vec3 o,d; uniform float L; void main(){ float go=(t-${MARCH.warn.toFixed(2)}-a.z)*${MARCH.v.toFixed(1)}; F=smoothstep(-.5,2.,go)*smoothstep(L+1.,L-2.,go); G=.25+.75*fract(a.w*7.3); if(go<-.6||go>L+1.){ gl_Position=vec4(2.,2.,2.,1.); return; } k=color.rg; vP=position; vec3 f=d, r=vec3(d.z,0.,-d.x), q=position; ${TAIL.replaceAll('t*', 't*1.8*')} q.z*=1.+.5*step(q.z,0.); float sz=.95+.35*a.w; vec3 p=o+f*go+r*(a.x+.16*sin(go*.5+a.w*9.))+vec3(0.,a.y+.12*sin(go*.7+a.w*17.),0.)+(r*q.x+vec3(0.,q.y,0.)+f*q.z)*sz; p.y=max(p.y,.04); vN=normalize(r*normal.x+vec3(0.,normal.y,0.)+f*normal.z); vV=cameraPosition-p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, u, '1.', .55); this.m = m; this.a = a; look(m, 'soul', '1.'); g.scene.add(m);
    const n = this.lane = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v=vec2(position.x*2.,position.z+.5); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: NOISE + `varying vec2 v; uniform float t,L; void main(){ float x=abs(v.x), z=v.y*L, k=clamp(t/${MARCH.warn.toFixed(2)},0.,1.), off=smoothstep(${(MARCH.warn + MARCH.pour + .6).toFixed(2)},${(MARCH.warn + MARCH.pour).toFixed(2)},t)*smoothstep(0.,.12,t); float edge=smoothstep(.9,.95,x)*smoothstep(1.,.985,x), fill=smoothstep(k+.02,k-.04,v.y), arrow=smoothstep(.12,.0,abs(fract((z-x*1.1)*.42-t*1.5)-.5)-.1)*(1.-smoothstep(.75,.95,x)); float al=(edge*.95+fill*(.2+.24*arrow)+.07+.08*n3(vec3(v.x*3.,z*.8-t*4.,t)))*off*smoothstep(0.,.03,v.y)*smoothstep(1.,.97,v.y); if(al<.01||x>1.)discard; gl_FragColor=vec4(mix(vec3(.85,.04,.03),vec3(1.,.42,.3),edge*.4+arrow*.35*fill),al); }` })); n.renderOrder = 1; n.visible = false; g.scene.add(n);
  }
  still() { this.on = this.m.visible = this.lane.visible = false; }
  // c: a point it runs through; box: the walls. Not used if it would miss the hall, or barely cross a corner of it
  lay(c, d, yaw, [X, Z0, Z1]) {
    const to = s => Math.min(Math.abs(d.x) > .001 ? ((d.x * s > 0 ? X : -X) - c.x) / (d.x * s) : 99, Math.abs(d.z) > .001 ? ((d.z * s > 0 ? Z1 : Z0) - c.z) / (d.z * s) : 99), back = to(-1), len = back + to(1); this.on = Math.abs(c.x) < X && c.z > Z0 && c.z < Z1 && len > 9; if (!this.on) return; this.len = len; this.o.copy(c).addScaledVector(d, -back); this.u.o.value.copy(this.o); this.u.d.value.copy(d); this.u.L.value = len; this.lane.position.set(this.o.x + d.x * len / 2, .035, this.o.z + d.z * len / 2); this.lane.rotation.y = yaw; this.lane.scale.set(MARCH.half * 2, 1, len);
    for (let i = 0; i < SOULS; i++) this.a.setXYZW(i, rnd(-.8, .8), rnd(.35, 1.75), i / SOULS * MARCH.pour + rnd(-.03, .03), Math.random()); this.a.needsUpdate = true;
  }
}
export class March {
  constructor(g, box) { this.g = g; this.box = box; this.on = false; this.t = 0; this.yaw = 0; this.time = { value: 0 }; this.lanes = [0, 1, 2].map(() => new Lane(g, this.time)); } // box: how far the walls are, [x, z back, z front]
  still() { this.on = false; this.t = 0; for (const L of this.lanes) L.still(); }
  // always one lane on the knight, but not always the middle one. Never twice running from the same side
  call(P) {
    let y; do y = rnd(TAU); while (Math.abs(Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw))) < .7); this.send(P.pos.x + P.vel.x * .3, P.pos.z + P.vel.z * .3, y, Math.random() * 3 | 0);
  }
  // x, z: a point one lane runs through; his: which of the three that is
  send(x, z, y, his) {
    this.yaw = y; const d = this.d = V(Math.sin(y), 0, Math.cos(y)), c = V(x, 0, z); this.lanes.forEach((L, i) => L.lay(V(c.x + d.z * (i - his) * MARCH.apart, 0, c.z - d.x * (i - his) * MARCH.apart), d, y, this.box)); this.t = 0; this.on = true; this.hitT = 0; this.len = Math.max(...this.lanes.map(L => L.on ? L.len : 0)); sfx.souls(false); sfx.glint(true);
  }
  tell(s) { this.g.note(s); }
  // how far a point is to one side of the middle of the nearest lane
  aside(p) { let best = 99; for (const L of this.lanes) if (L.on) { const s = (p.x - L.o.x) * this.d.z - (p.z - L.o.z) * this.d.x; if (Math.abs(s) < Math.abs(best)) best = s; } return best; }
  step(h) {
    if (!this.on) return; const o = this.t, t = this.t += h, g = this.g, P = g.player, at = x => o < x && t >= x, D = this.d; this.hitT -= h; if (at(MARCH.warn - .35)) sfx.souls(false); if (at(MARCH.warn)) { sfx.march(); g.shake(.5); } if (t > MARCH.warn) g.trauma = Math.max(g.trauma, .18);
    for (const { on, o: O } of this.lanes) { if (!on) continue; if (t < MARCH.warn) { for (let n = h * 60 * t / MARCH.warn; n > Math.random(); n--) { const s = rnd(-1, 1); g.fx.p(O.x + D.z * s, rnd(.2, 2.2), O.z - D.x * s, D.x * rnd(1, 4), rnd(-.2, .5), D.z * rnd(1, 4), { l: rnd(.4, .9), s: rnd(.1, .2), s1: .5, c: [.55, .9, .76], a: .3, d: 1.5 }); } continue; } // the wall breathes where they will come through
      const s = (P.pos.x - O.x) * D.x + (P.pos.z - O.z) * D.z, side = (P.pos.x - O.x) * D.z - (P.pos.z - O.z) * D.x, head = (t - MARCH.warn) * MARCH.v, tail = (t - MARCH.warn - MARCH.pour) * MARCH.v; if (this.hitT <= 0 && g.mode === 'play' && s < head + .5 && s > tail && Math.abs(side) < MARCH.half + .1 && P.pos.y < 2.2) { const w = side < 0 ? -1 : 1; if (P.take({ x: P.pos.x - D.z * w - D.x * .5, z: P.pos.z + D.x * w - D.z * .5, dmg: MARCH.dmg, kind: 'heavy', un: true }) !== 'miss') { this.hitT = 2.5; this.tell('Stand between their paths'); } } }
    if (t > MARCH.warn + MARCH.pour + this.len / MARCH.v + .2) this.still();
  }
  draw() { this.time.value = this.t; for (const L of this.lanes) { L.m.visible = L.on && this.t > MARCH.warn - .1; L.lane.visible = L.on; } }
}
