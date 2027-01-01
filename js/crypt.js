// Mother Veyra's crypt: a round chapel, half drowned. Piers and pointed arches ring black water that ripples to every step, blow and toll.
// The fighting floor is the same size as Skarn's ring, so nothing about moving or fighting changes; the water is ankle deep and only for show and warning.
import * as T from 'three';
import { V, rnd, clamp, lerp, smooth, damp } from './rig.js';
import { stoneMats } from './pillar.js';
import { ground } from './ground.js';
import { wind } from './wind.js';
import { audio, sfx } from './audio.js';
import { Circles } from './circles.js';
import { mirrorWater } from './water.js';
import { oldBell, oldBronze, FOOT, WIDE } from './bells.js';

export const WATER = .16; // depth
const DARK = { hemi: .7, moon: 2.7, rim: 2.2, lamp: 58, stone: .36 }; // the crypt's light: what comes from everywhere, down through the roof, off the far wall, and from each second cluster of candles
const N = 12, PR = 17.7, TOP = 6.6, RIPS = 22, TOLLS = 5, TAU = Math.PI * 2;
const lathe = (pts, seg = 20) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
const tile = (g, u, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };
export const RING = { r: [6.2, 14], warn: [1.8, 4], at: 16.85 }; // the note swells as it goes round, first circle to last: each one's radius, seconds from circle to blow (more to run, more time); at: how far out they stand
// the same with eight bells: the tune once instead of twice, half as many circles, each bigger, so that the ring they close is as deep where two of them meet. index.html?bells=16 plays the full ring for one visit
const EIGHT = { r: [7.75, 14.2], warn: [2.5, 4], at: RING.at };
export const BELLS = typeof location !== 'undefined' && new URLSearchParams(location.search).get('bells') === '16' ? undefined : 8;
// materials drawn as a fine mesh of holes wherever they stand between the camera and the point `who`
export function veil(mats, who) { for (const m of mats) m.onBeforeCompile = s => { s.uniforms.who = who; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 who;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { vec3 w=(viewMatrix*vec4(who,1.)).xyz, q=-vViewPosition; float L=length(w), on=dot(q,w/L), off=length(q-w/L*on), k=(1.-smoothstep(1.3,2.2,off))*(1.-smoothstep(L-1.1,L-.5,on)); vec2 c=mod(gl_FragCoord.xy,4.); float d=fract(dot(floor(c),vec2(.5,.3125))+.03); if(k*.97>d) discard; }`); }; }
export class Crypt {
  constructor(g, scene, arena) {
    this.g = g; this.scene = scene; this.arena = arena; this.G = new T.Group(); scene.add(this.G); this.t = 0; const { map, normalMap } = stoneMats(), stone = (color, r = .92, o = {}) => new T.MeshStandardMaterial({ map, normalMap, color: new T.Color(color).multiplyScalar(DARK.stone), roughness: r, ...o }); // black with soot
    const grey = stone(0x6d7478), pale = stone(0x8b8d88), deep = stone(0x3d4448), wax = new T.MeshStandardMaterial({ color: 0xcbb98c, roughness: .55, emissive: 0x6a3a10, emissiveIntensity: .5 }), iron = new T.MeshStandardMaterial({ color: 0x2b2622, metalness: .6, roughness: .6 });
    const many = (geo, mat, at, shadow) => { const m = new T.InstancedMesh(geo, mat, at.length), o = new T.Object3D(); at.forEach((f, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); f(o); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = !!shadow; m.frustumCulled = false; this.G.add(m); return m; }, one = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; this.G.add(m); return m; };
    // floor and walls
    one(tile(new T.CircleGeometry(24, 48), 14, 14).rotateX(-Math.PI / 2), deep); one(tile(new T.CylinderGeometry(22, 22, 13, 48, 1, true), 34, 5), stone(0x5d656b, .95, { side: T.BackSide }), 0, 6.3);
    // piers: a drum with four slim shafts round it, base and capital
    const ring = f => Array.from({ length: N }, (_, i) => o => f(o, i / N * TAU, i)), drum = lathe([[1.15, 0], [1.15, .3], [1.0, .42], [.95, .62], [.74, .75], [.7, 3], [.7, TOP - .7], [.78, TOP - .55], [.76, TOP - .4], [1.02, TOP - .1], [1.02, TOP + .12]], 14);
    many(tile(drum, 3, 5), grey, ring((o, a) => { o.position.set(Math.sin(a) * PR, 0, Math.cos(a) * PR); o.rotation.y = a; }), true);
    many(tile(new T.CylinderGeometry(.17, .17, TOP - 1.1, 9), 1, 4), pale, Array.from({ length: N * 4 }, (_, k) => o => { const a = (k >> 2) / N * TAU, b = a + (k % 4) * Math.PI / 2; o.position.set(Math.sin(a) * PR + Math.sin(b) * .72, TOP / 2 + .1, Math.cos(a) * PR + Math.cos(b) * .72); }), true);
    // pointed arches from pier to pier, and ribs climbing to a ring round the broken eye of the vault
    const half = PR * Math.sin(Math.PI / N), arc = new T.CatmullRomCurve3([[-half, 0], [-half * .93, .95], [-half * .66, 2.0], [-half * .3, 2.8], [0, 3.25], [half * .3, 2.8], [half * .66, 2.0], [half * .93, .95], [half, 0]].map(([x, y]) => V(x, y, 0)));
    for (const [r, m] of [[.34, grey], [.17, pale]]) many(tile(new T.TubeGeometry(arc, 36, r, 7), 7, 1.5), m, ring((o, a) => { const b = a + Math.PI / N, d = PR * Math.cos(Math.PI / N) - (r < .2 ? .3 : 0); o.position.set(Math.sin(b) * d, TOP, Math.cos(b) * d); o.rotation.y = b; }));
    const prof = Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [lerp(PR + .4, 2.5, u), TOP + 7.4 * Math.sin(Math.pow(u, .72) * Math.PI / 2)]; }), rib = new T.CatmullRomCurve3(prof.map(([r, y]) => V(0, y, r))); many(tile(new T.TubeGeometry(rib, 30, .24, 7), 12, 1.4), pale, ring((o, a) => { o.rotation.y = a; }));
    one(tile(lathe([[22, TOP + 5.6], [18, TOP + 5.1], ...prof.slice(3).map(([r, y]) => [r, y + .35])], 48), 26, 8), stone(0x434b52, 1, { side: T.DoubleSide })); one(new T.TorusGeometry(2.5, .3, 8, 32).rotateX(Math.PI / 2), pale, 0, TOP + 7.4);
    one(new T.CircleGeometry(2.6, 32).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0x9fb8d6, fog: false }), 0, TOP + 9.5);
    // between the piers, along the edge of the water: bells brought down here and left. Big and small, sunk, leaning, some gone over on their sides
    const bronze = oldBronze(); this.sunk = []; let seed = 77; const R = (a, b) => { seed = seed * 16807 % 2147483647; return a + seed / 2147483647 * (b - a); };
    for (let i = 0; i < N; i++) { const mid = (i + .5) / N * TAU, big = i % 3 - 1, set = [[big * .035, R(1.05, 1.3)], [big * .035 + (big > 0 ? -.13 : .13), R(.72, .92)], [big * .035 + (big < 0 ? -.125 : big ? .115 : -.13), R(.6, .84)]]; set.forEach(([da, s], k) => { const a = mid + da, r = 16.75 + (k ? R(-.25, .45) : .1), over = k === 1 && i % 3 === 0, lean = over ? 1.42 : R(.03, .3) * (k ? 1.2 : .7); this.sunk.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, s, y: over ? WIDE * s * .86 : FOOT * s - R(.05, .3) * s, lean, yaw: R(0, TAU), r: WIDE * s * (over ? 1.05 : 1), f: 5.2 / Math.sqrt(s) + R(-.4, .4), ph: R(0, 6), amp: 0, wait: -1, p: 1.5 / s }); }); }
    { const kinds = 4, n = Array(kinds).fill(0), hue = new T.Color(); this.sunk.forEach((b, i) => { b.kind = (i + (i / 3 | 0)) % kinds; b.slot = n[b.kind]++; }); this.sm = n.map((c, j) => { const m = new T.InstancedMesh(oldBell(j + 1), bronze, c); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.G.add(m); return m; }); for (const b of this.sunk) this.sm[b.kind].setColorAt(b.slot, hue.setRGB(R(.75, 1.15), R(.8, 1.1), R(.75, 1.1))); } // four castings, each its own dents and chips
    // bells and chains hung in the gloom
    const hung = this.hung = Array.from({ length: 11 }, (_, i) => ({ a: i * 2.4 + .3, r: 6 + (i * 37 % 9), y: 7.6 + (i * 13 % 7) * .42, s: .5 + (i % 4) * .22 })); many(new T.CylinderGeometry(.018, .018, 8, 4), iron, hung.map(h => o => o.position.set(Math.sin(h.a) * h.r, h.y + 4.3 * 1, Math.cos(h.a) * h.r))); this.hm = many(oldBell(7, 36, 26).scale(.463, .463, .463).translate(0, .482, 0), bronze, hung.map(h => o => { o.position.set(Math.sin(h.a) * h.r, h.y - .15, Math.cos(h.a) * h.r); o.scale.setScalar(h.s * 1.5); }));
    // candles, massed at the feet of the piers
    const C = []; for (let i = 0; i < N; i++) for (let j = 0; j < 15; j++) { const a = i / N * TAU, b = a + Math.PI + rnd(-1.35, 1.35), r = rnd(1.0, 1.35), h = rnd(.12, .5) * (j % 5 ? 1 : 1.6), up = j % 3 ? WATER + .05 : .72; C.push([Math.sin(a) * PR + Math.sin(b) * (up > .5 ? .86 : r + .12), up, Math.cos(a) * PR + Math.cos(b) * (up > .5 ? .86 : r + .12), h, rnd(TAU)]); }
    many(new T.CylinderGeometry(.045, .058, 1, 7), wax, C.map(c => o => { o.position.set(c[0], c[1] + c[3] / 2 - .1, c[2]); o.scale.set(1, c[3] + .2, 1); })); many(new T.CylinderGeometry(1.42, 1.5, .28, 14), grey, ring((o, a) => o.position.set(Math.sin(a) * PR, .1, Math.cos(a) * PR)));
    const q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('c', new T.InstancedBufferAttribute(new Float32Array(C.flatMap(c => [c[0], c[1] + c[3] - .02, c[2], c[4]])), 4)); q.instanceCount = C.length; this.fu = { t: { value: 0 }, k: { value: 1 } };
    const fl = new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: this.fu, vertexShader: 'attribute vec4 c; uniform float t; varying vec2 u; varying float w; void main(){ u=vec2(position.x+.5,position.y); w=.8+.2*sin(t*9.+c.w*7.)*sin(t*5.3+c.w*3.); vec3 e=cameraPosition-c.xyz; vec2 s=normalize(vec2(e.z,-e.x)); vec3 p=c.xyz+vec3(s.x,0.,s.y)*position.x*.42; p.y+=position.y*.5*w-.13; p.x+=sin(t*3.+c.w)*.02*position.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'varying vec2 u; varying float w; uniform float k; void main(){ vec2 d=vec2((u.x-.5)*2.,(u.y-.42)*2.); float core=smoothstep(.2,.0,abs(d.x)*(1.+u.y*1.6)-(.17-u.y*.1))*smoothstep(.1,.3,u.y)*smoothstep(.8,.45,u.y), halo=exp(-dot(d,d)*5.)*.3; gl_FragColor=vec4((vec3(1.,.78,.4)*core*1.5+vec3(1.,.42,.12)*halo)*w*k,1.); }' })); fl.frustumCulled = false; this.G.add(fl);
    this.lamps = [0, 2, 4, 6, 8, 10].map(i => { const a = i / N * TAU, l = new T.PointLight(0xff8f3c, DARK.lamp, 30, 1.5); l.position.set(Math.sin(a) * 14, 2, Math.cos(a) * 14); /* falls off slowly: it has to reach the two of them in the middle */ this.G.add(l); return l; });
    // moonlight through the broken eye
    const beam = one(new T.CylinderGeometry(2.3, 5.2, TOP + 9, 32, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: this.fu, vertexShader: 'varying vec2 u; varying float f; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); f=pow(abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz))),1.6); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 u; varying float f; uniform float t; void main(){ float s=.75+.25*sin(u.x*50.+t*.2)*sin(u.x*23.-t*.13); gl_FragColor=vec4(vec3(.42,.55,.75)*f*s*.085*smoothstep(0.,.25,u.y),1.); }' }), 0, (TOP + 9) / 2); beam.renderOrder = 3;
    // a pillar, candle or bell between the camera and the knight is drawn as a fine mesh of holes, so he is never hidden
    this.clear = { value: new T.Vector3() }; veil([grey, pale, wax, bronze], this.clear);
    this.o = new T.Object3D(); this.o.rotation.order = 'YXZ'; this.rings = []; this.lone = []; this.marks = new Circles(scene, 44, WATER + .036); this.hum = 0; this.swingAll(0); this.water(); this.show(false);
  }
  water() {
    const v4 = n => Array.from({ length: n }, () => new T.Vector4(0, 0, 99, 0)); this.rips = v4(RIPS); this.tolls = v4(TOLLS); this.ri = this.ti = 0; const U = this.wu = { rips: { value: this.rips }, tolls: { value: this.tolls }, time: this.fu.t, hum: { value: 0 } };
    const m = this.wm = new T.MeshStandardMaterial({ color: 0x05080a, roughness: .13, metalness: 0, transparent: true, opacity: .86 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <project_vertex>', '#include <project_vertex>\nvP=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; uniform vec4 rips[${RIPS}],tolls[${TOLLS}]; uniform float time,hum; vec3 tollGlow;`).replace('#include <normal_fragment_maps>', `vec2 p=vP.xz, gr=vec2(0.); tollGlow=vec3(0.);
        gr+=.022*vec2(cos(p.x*2.1+p.y*.7+time*.9)+.6*cos(p.x*4.7-p.y*3.1-time*1.3),cos(p.y*1.9-p.x*.8-time*.7)+.6*cos(p.y*5.3+p.x*2.3+time*1.1));
        { float l=length(p)+.01, an=atan(p.y,p.x); gr+=hum*.05*(p/l)*(sin(l*7.+time*15.+1.3*sin(an*5.))+.6*sin(l*11.3-time*19.+1.7*sin(an*7.+1.))); } // the whole surface shivers while the bells sound
        for(int i=0;i<${RIPS};i++){ vec4 q=rips[i]; if(q.z>4.) continue; vec2 d=p-q.xy; float L=length(d)+1e-3, r=q.z*2.3, e=abs(L-r); gr+=d/L*q.w*exp(-q.z*1.25)*exp(-e*2.6)*cos((L-r)*13.)*.55*smoothstep(0.,.12,q.z+L*.2); }
        for(int i=0;i<${TOLLS};i++){ vec4 q=tolls[i]; if(q.z>3.) continue; vec2 d=p-q.xy; float L=length(d)+1e-3, r=.6+q.z*9.5, x=L-r; gr+=d/L*exp(-q.z*1.1)*exp(-abs(x)*1.7)*cos(x*8.)*.5; float line=exp(-x*x*9.)+.45*exp(-pow(x+1.1,2.)*14.); tollGlow+=(q.w>.5?vec3(1.,.05,.03):vec3(1.,.5,.12))*line*exp(-q.z*1.15)*1.5; }
        vec3 wn=normalize(vec3(-gr.x,1.,-gr.y)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 wv=normalize(cameraPosition-vP); float fr=pow(1.-clamp(dot(wn,wv),0.,1.),4.); vec3 rf=reflect(-wv,wn); float warm=smoothstep(.5,.0,rf.y)*(.6+.4*sin(atan(rf.x,rf.z)*12.)); totalEmissiveRadiance+=tollGlow+fr*(mix(vec3(.05,.07,.10),vec3(.30,.13,.035),warm)*.8);'); };
    const w = new T.Mesh(new T.CircleGeometry(22, 48).rotateX(-Math.PI / 2), m); w.position.y = WATER; w.receiveShadow = true; w.renderOrder = -20; this.G.add(w);
    this.sea = mirrorWater(this, WATER, () => { const B = this.g.boss; return [B.wheel, B.lane, B.falls?.marks.mesh, B.drowned_?.marks.mesh]; }); this.sea.set(true); // sea.set(false): the plain water above
  }
  // does a throw down this line reach one of the sunken bells? Returns which, and how far off
  inLine(x, z, yaw, w) { const s = Math.sin(yaw), k = Math.cos(yaw); let best = null; this.sunk.forEach((q, i) => { const dx = q.x - x, dz = q.z - z, on = dx * s + dz * k, off = Math.abs(dx * k - dz * s); if (on > 2 && off < q.r * .85 + w * .5) { const d = on - Math.sqrt(Math.max(0, q.r * q.r - Math.min(off, q.r) ** 2)) * .9; if (!best || d < best.d) best = { i, d }; } }); return best; }
  // one is struck, and the note is handed from bell to bell right round the wall. Each throws out its red circle, and when its turn comes it sounds, and hurts whoever is still inside
  ringAll(i, late = 0, way = Math.random() < .5 ? 1 : -1, many) { // many: 8 for the smaller ring; a replay without it is one with a circle for every note of the tune. late: seconds to hold off, when the throw has just knocked him down beside it; way: which way round it goes
    const q = this.sunk[i]; this.hum = 1; sfx.wallBell(q.p, 1.25, true, 'struck'); this.ripple(q.x, q.z, 1.7); q.wait = 0; q.hit = 1.5; if (this.rings.length) return false;
    const from = Math.atan2(q.x, q.z), tune = sfx.wallTune(), count = many || tune.count, beat = tune.beat, RG = many === 8 ? EIGHT : RING, ang = b => ((Math.atan2(b.x, b.z) - Math.atan2(q.x, q.z)) * way % TAU + TAU * 2) % TAU, last = count - 1, step = beat - (RG.warn[1] - RG.warn[0]) / last; // step: seconds between circles, so that the blows fall on the beat
    // one circle for each note of the tune, evenly spaced right round from the bell she struck; the bell nearest to each one sounds it
    this.rings = Array.from({ length: count }, (_, n) => { const a = from + way * n / count * TAU, x = Math.sin(a) * RG.at, z = Math.cos(a) * RG.at, b = n ? this.sunk.reduce((p, c) => Math.hypot(c.x - x, c.z - z) < Math.hypot(p.x - x, p.z - z) ? c : p) : q; return { b, n, x, z, r: lerp(...RG.r, n / last), t: -n * step - late, land: lerp(...RG.warn, n / last), k: 0, a: 0 }; });
    const passes = u => late + RG.warn[0] + u * count * beat, sounds = new Set(this.rings.map(r => r.b)); for (const b of this.sunk) if (!sounds.has(b)) { b.wait = passes(ang(b) / TAU); b.hit = .7; } // the rest only rock as it goes by
    this.felt = false; for (const b of this.hung) { const u = ang({ x: Math.sin(b.a), z: Math.cos(b.a) }) / TAU; b.wait = passes(u); b.hit = 1; } return true;
  }
  // her second stage: one bell somewhere along the wall takes it up by itself. free: only one whose circle leaves this spot alone
  loneBell(r, warn, free) { const L = this.sunk.filter(b => b !== this.lastLone && b.s > .7 && !this.lone.some(q => q.b === b) && !(free && Math.hypot(free.x - b.x, free.z - b.z) < r + .6)), b = L[Math.random() * L.length | 0]; if (!b) return; this.lastLone = b; this.ringOne(this.sunk.indexOf(b), r, warn); }
  ringOne(i, r, warn) { const b = this.sunk[i]; sfx.wallBell(b.p, .45); this.ripple(b.x, b.z, .9); this.lone.push({ b, x: b.x, z: b.z, r, t: 0, land: warn, k: 0, a: 0, alone: true }); }
  resonate(h, hit) {
    for (const q of [...this.rings, ...this.lone]) { const was = q.t; q.t += h; if (was <= 0 && q.t > 0 && !q.off) { q.b.amp = Math.max(q.b.amp, .22); q.b.t = 0; } q.k = Math.min(1, Math.max(0, q.t / q.land)); q.a = q.off || q.done ? q.a - h * 4 : q.t > 0 ? Math.min(1, q.t * 6) : 0; if (q.off || q.done || q.t < q.land) continue;
      q.done = true; const b = q.b; b.amp = 1.3; b.t = 0; this.hum = Math.max(this.hum, .6); sfx.wallBell(b.p, b.s > 1 ? .7 : .5, b.s > 1, q.n); this.ripple(q.x, q.z, 1.4); this.g.shake(b.s > 1 ? .22 : .1); this.g.fx.spray(q.x, q.z, 12, 5); if (q.alone) hit(q.x, q.z, q.r); else if (!this.felt && hit(q.x, q.z, q.r)) this.felt = true; }
    this.rings = this.rings.filter(q => q.t < 0 && !q.off || q.a > 0); this.lone = this.lone.filter(q => q.a > 0);
  }
  hush() { for (const q of [...this.rings, ...this.lone]) q.off = true; for (const b of this.sunk) b.wait = -1; } // she was broken off: the note dies where it is
  swingAll(h) { // each rocks at its own rate, small ones quicker, until it settles
    const o = this.o; let any = h === 0; for (const L of [this.sunk, this.hung]) for (const b of L) { if (b.wait >= 0 && (b.wait -= h) < 0) { b.amp = b.hit; b.t = 0; if (b.lean !== undefined && Math.random() < .6) this.ripple(b.x, b.z, .7); } if (b.amp > .004) { any = true; b.t += h; b.amp *= Math.exp(-h * .85); } else b.amp = 0; }
    if (!any && !this.moved) return; this.moved = any && h > 0; const W = b => b.amp ? b.amp * Math.sin(b.t * b.f * 2) : 0;
    this.sunk.forEach((b, i) => { const w = W(b); o.position.set(b.x, b.y + Math.abs(w) * .03, b.z); o.rotation.set(b.lean + w * .16, b.yaw, w * .07); o.scale.setScalar(b.s); o.updateMatrix(); this.sm[b.kind].setMatrixAt(b.slot, o.matrix); }); for (const m of this.sm) m.instanceMatrix.needsUpdate = true;
    this.hung.forEach((b, i) => { b.f ??= 3.4 / Math.sqrt(b.s); const w = W(b) * .55, l = .55 * b.s; o.position.set(Math.sin(b.a) * b.r + Math.sin(w) * l, b.y - .15 + (1 - Math.cos(w)) * l, Math.cos(b.a) * b.r); o.rotation.set(0, 0, w); o.scale.setScalar(b.s * 1.5); o.updateMatrix(); this.hm.setMatrixAt(i, o.matrix); }); this.hm.instanceMatrix.needsUpdate = true;
  }
  quiet() { this.rings = []; this.lone = []; this.marks.set(this.rings); this.hum = 0; for (const b of [...this.sunk, ...this.hung]) { b.amp = 0; b.wait = -1; } this.swingAll(0); }
  ripple(x, z, a = .5) { this.rips[this.ri = (this.ri + 1) % RIPS].set(x, z, 0, a); }
  toll(x, z, red) { this.tolls[this.ti = (this.ti + 1) % TOLLS].set(x, z, 0, red ? 1 : 0); } // a bright ring racing out over the water: the warning anyone can see
  show(on) { this.marks.on = on; this.marks.mesh.visible = false;
    const { arena: A, scene, g } = this; this.G.visible = on; this.day ||= { fog: [scene.fog.color.clone(), scene.fog.near, scene.fog.far], hemi: [A.hemi.color.clone(), A.hemi.groundColor.clone(), A.hemi.intensity], sun: [A.sun.color.clone(), A.sun.intensity, A.sun.position.clone()], rim: [A.rim.color.clone(), A.rim.intensity, A.rim.position.clone()] };
    const D = this.day; if (on) { scene.background = new T.Color(0x0a0f15); scene.fog.color.set(0x10171f); scene.fog.near = 14; scene.fog.far = 62; A.hemi.color.set(0x8fa3b8); A.hemi.groundColor.set(0x2a2018); A.hemi.intensity = DARK.hemi; A.sun.color.set(0xb9cdec); A.sun.intensity = DARK.moon; A.sun.position.set(-5, 30, 7); A.rim.color.set(0xffa765); A.rim.intensity = DARK.rim; A.rim.position.set(12, 7, -20); this.pits = ground.pits; }
    else { scene.background = null; scene.fog.color.copy(D.fog[0]); scene.fog.near = D.fog[1]; scene.fog.far = D.fog[2]; A.hemi.color.copy(D.hemi[0]); A.hemi.groundColor.copy(D.hemi[1]); A.hemi.intensity = D.hemi[2]; A.sun.color.copy(D.sun[0]); A.sun.intensity = D.sun[1]; A.sun.position.copy(D.sun[2]); A.rim.color.copy(D.rim[0]); A.rim.intensity = D.rim[1]; A.rim.position.copy(D.rim[2]); }
    g.fx.flood(on ? WATER : 0); g.fx.onSplash = on ? (x, z, a) => this.ripple(x, z, a) : null; for (const q of [...this.rips, ...this.tolls]) q.z = 99; if (on) audio.wind(-.25);
  }
  step(h) { this.hum *= Math.exp(-h * .75); this.wu.hum.value = this.hum; this.swingAll(h); for (const q of this.rips) q.z += h; for (const q of this.tolls) q.z += h; }
  // once a frame: feet stir the water, candles gutter
  update(dt) { this.marks.set([...this.rings, ...this.lone].filter(q => q.a > 0));
    this.t += dt; this.fu.t.value = this.t; this.lamps.forEach((l, i) => { l.intensity = DARK.lamp * (.88 + .12 * Math.sin(this.t * 7.3 + i * 2) * Math.sin(this.t * 4.1 + i)); }); const P = this.g.player, v = Math.hypot(P.vel.x, P.vel.z); wind.gust = damp(wind.gust, .12, 2, dt); wind.uni.w.value.set(.1, 0, .05);
    this.next = (this.next || 0) - dt * (1 + v); const up = P.pos.y > .1; if (!up && (this.was || this.next < 0 && v > .5)) { const big = this.was || P.state === 'roll'; this.ripple(P.pos.x, P.pos.z, big ? .9 : .28 + v * .05); if (big) this.g.fx.spray(P.pos.x, P.pos.z, 10, 2.2); else if (v > 3) this.g.fx.spray(P.pos.x, P.pos.z, 3, 1.4); this.next = 1.25; } this.was = up;
  }
}
