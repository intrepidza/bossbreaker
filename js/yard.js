// What lies beyond Skarn's ring: ruins on the horizon, far hills, and clouds with the sun behind them.
// YARD picks it: 'new' (this file) or 'original' (bare dunes, plain sky). index.html?yard=new or ?yard=original shows either for one visit.
// Looks only, all of it well outside the ring and none of it drawn by chance, so saved replays play as before.
import * as T from 'three';
import { clamp, lerp, smooth } from './rig.js';
import { raise } from './relics.js';

export const YARD = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('yard')) || 'new';
const KING = { yaw: 3.7, r: 80, size: .94, up: 1.9 }; // his bearing is baked into the shadows he wears: change it, and build_king.sh has to be run again with the new one
const PI = Math.PI, SUN = new T.Vector3(-.55, .30, .78).normalize(); // where the sky in models.js has its sun
const dune = (x, z) => -.03 + clamp((Math.hypot(x, z) - 24) / 30) * (Math.sin(x * .13) * Math.cos(z * .11) * 3 + 2.2); // the sand, as in models.js

// ---------- one small picture of noise that repeats: clouds, hills and stone are all cut from it, which is far cheaper than working noise out for every dot ----------
function noise() {
  const N = 256, out = new Uint8Array(N * N * 4), soft = new Float32Array(N * N), puff = new Float32Array(N * N); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let o = 0, n = 4, a = .5; o < 6; o++, n *= 2, a *= .52) { const L = Float32Array.from({ length: n * n }, r), q = N / n;
    for (let j = 0; j < N; j++) { const v = j / q, b = v | 0, f = smooth(v - b), b1 = (b + 1) % n; for (let i = 0; i < N; i++) { const u = i / q, c = u | 0, e = smooth(u - c), c1 = (c + 1) % n, k = lerp(lerp(L[b * n + c], L[b * n + c1], e), lerp(L[b1 * n + c], L[b1 * n + c1], e), f); soft[j * N + i] += a * k; puff[j * N + i] += a * (1 - Math.abs(k * 2 - 1)); } } }
  for (const [A, c] of [[soft, 0], [puff, 1]]) { let lo = 9, hi = -9; for (const v of A) { lo = Math.min(lo, v); hi = Math.max(hi, v); } A.forEach((v, i) => { out[i * 4 + c] = (v - lo) / (hi - lo) * 255; }); } for (let i = 3; i < out.length; i += 4) out[i] = 255;
  const t = new T.DataTexture(out, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// ---------- the sky: only the calm one is new; the storm that rolls over it is as it was ----------
function clouds(mat, tex) {
  mat.uniforms.ct = { value: tex }; const was = mat.userData.was = mat.fragmentShader, cut = (a, b) => { if (!mat.fragmentShader.includes(a)) throw Error('yard.js: the sky in models.js has changed'); mat.fragmentShader = mat.fragmentShader.replace(a, b); };
  try {
    cut('void main(){', `uniform sampler2D ct;
      float deck(vec2 p){ vec2 a=texture2D(ct,p*.083+time*vec2(.0012,.0006)).rg; float b=texture2D(ct,p*.23+time*vec2(.0017,.0004)+a.r*.10).g, e=texture2D(ct,p*.66-time*.0012).g; return a.r*.56+b*.31+e*.13; }
      void main(){`);
    cut('calm+=sin(n.x*5.+n.y*21.+sin(n.z*7.)*1.6)*.012*smoothstep(0.,.3,y);', `if(dark<.79){ // above that the storm covers all of it
        vec2 sd=normalize(vec2(-.55,.78)), q=n.xz/(y+.15); float d=deck(q), e=deck(q+sd*.34), body=smoothstep(.36,.56,d), lit=clamp(.40+(d-e)*3.6,0.,1.), rise=smoothstep(.015,.20,y);
        vec3 gap=mix(vec3(.43,.40,.35),vec3(.140,.172,.208),pow(y,.45))+vec3(1.,.74,.46)*pow(s,7.)*.34; // colder between the clouds
        vec3 cl=mix(vec3(.150,.138,.140),vec3(.50,.42,.33),lit)*(1.-.34*smoothstep(.60,.84,d)*(1.-lit)); cl+=vec3(1.,.74,.45)*pow(s,6.)*(.10+.42*(1.-body)+.18*lit); // thin edges let the sun through
        calm=mix(calm,mix(gap,cl,body),rise); calm+=vec3(1.,.80,.55)*pow(s,420.)*.5*(1.-.6*body);
        vec3 a=normalize(vec3(sd.y,0.,-sd.x)), b=cross(a,normalize(vec3(-.55,.30,.78))); float w=atan(dot(n,a),dot(n,b)); float ray=texture2D(ct,vec2(.5+cos(w)*.19,.5+sin(w)*.19)+time*.0006).r; calm+=vec3(1.,.80,.56)*smoothstep(.45,.75,ray)*pow(s,5.)*(1.-pow(s,60.))*.13; } /* shafts of light */`);
    cut('gl_FragColor=vec4(c,1.);', `{ vec2 o=normalize(n.xz+1e-5); float far=.018+.085*pow(texture2D(ct,o*.31+.2).r,1.6)+.016*texture2D(ct,o*1.3).g, near_=.008+.055*pow(texture2D(ct,o*.47+.7).r,1.5)+.010*texture2D(ct,o*2.1).g; // two lines of hills
        float k=mix(1.,.5,smoothstep(.1,.9,dark)); vec3 hz=mix(vec3(.46,.40,.32)+vec3(1.,.72,.42)*pow(s,9.)*.26,vec3(.120,.108,.100),smoothstep(0.,1.,dark)); c=mix(c,hz*.86,smoothstep(.003,-.003,n.y-far)*.55*k); c=mix(c,hz*.80,smoothstep(.003,-.003,n.y-near_)*.6*k); c=mix(c,hz,smoothstep(.045,-.005,n.y)*.75); }
        gl_FragColor=vec4(c,1.);`);
    mat.needsUpdate = true;
  } catch (e) { mat.fragmentShader = was; console.warn(e); }
}

// ---------- building in stone: everything ends up in one mesh, so the whole horizon is a single thing to draw ----------
class Mason {
  constructor() { this.pos = []; this.nor = []; this.cut = []; this.smooth = 0; this.M = new T.Matrix4(); this.s = 77; }
  r(a = 0, b = 1) { this.s = this.s * 16807 % 2147483647; return a + this.s / 2147483647 * (b - a); }
  // stand a building at a bearing (0 is towards +z, as the knight faces at the start) and distance, turned to face the ring, sunk into its dune
  at(yaw, r, turn = 0, sink = 1, k = 1, tip = 0) { const x = Math.sin(yaw) * r, z = Math.cos(yaw) * r; this.M.compose(new T.Vector3(x, dune(x, z) - sink, z), new T.Quaternion().setFromEuler(new T.Euler(0, yaw + PI + turn, tip, 'YXZ')), new T.Vector3(k, k, k)); return this; }
  put(g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { // a shape, moved within the building
    if (g.index) g = g.toNonIndexed(); const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(1, 1, 1)).premultiply(this.M), p = g.attributes.position, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), e = new T.Vector3();
    for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i).applyMatrix4(m); b.fromBufferAttribute(p, i + 1).applyMatrix4(m); c.fromBufferAttribute(p, i + 2).applyMatrix4(m); n.subVectors(c, b).cross(e.subVectors(a, b)).normalize(); for (const q of [a, b, c]) { this.pos.push(q.x, q.y, q.z); this.nor.push(n.x, n.y, n.z); this.cut.push(1 - this.smooth); } } g.dispose(); return this;
  }
  // a rounded, draped shape standing upright; rings: [height, half width, half depth, how deep its folds]
  body(rings, x = 0, z = 0) { const n = 30, P = [], at = ([y, a, b, f], i) => { const t = (i % n) / n * 2 * PI, k = 1 + f * (Math.sin(t * 7 + y * .07) * .6 + Math.sin(t * 13 + 1) * .25) * .5; return [Math.sin(t) * a * k, y, Math.cos(t) * b * k]; }; for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) P.push(...at(rings[j], i), ...at(rings[j], i + 1), ...at(rings[j + 1], i + 1), ...at(rings[j], i), ...at(rings[j + 1], i + 1), ...at(rings[j + 1], i)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); return this.put(g, x, 0, z); }
  limb(a, b, r0, r1) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r1, r0, d.length(), 10); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); const c = A.add(B).multiplyScalar(.5); return this.put(g, c.x, c.y, c.z); }
  block(w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) { const g = new T.BoxGeometry(w, h, d), p = g.attributes.position, j = Math.min(w, h, d) * .07, o = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v > 0 ? 1 : 0).join(''), q = o[k] ||= [this.r(-j, j), this.r(-j, j), this.r(-j, j)]; p.setXYZ(i, p.getX(i) + q[0], p.getY(i) + q[1], p.getZ(i) + q[2]); } return this.put(g, x, y + h / 2, z, ry, rx, rz); }
  // a flat wall from x0 to x1; top: [[x, y], ...] its broken upper edge, left to right; holes: [x, foot, half width, height to where the arch springs, pointed?]
  wall(x0, x1, top, t, holes, x = 0, y = 0, z = 0, ry = 0) {
    const s = new T.Shape(); s.moveTo(x0, 0); s.lineTo(x1, 0); for (let i = top.length - 1; i >= 0; i--) s.lineTo(...top[i]);
    for (const [cx, y0, hw, h, pointed] of holes || []) { const q = new T.Path(), y1 = y0 + h, N = 7; q.moveTo(cx - hw, y0); q.lineTo(cx - hw, y1); for (let i = 1; i < N * 2; i++) { const u = i / N - 1; q.lineTo(...(pointed ? [cx + Math.sign(u) * hw * (2 * Math.cos(Math.asin(clamp((1 - Math.abs(u)) * .866))) - 1), y1 + (1 - Math.abs(u)) * .866 * 2 * hw] : [cx - Math.cos(i / N / 2 * PI) * hw, y1 + Math.sin(i / N / 2 * PI) * hw])); } q.lineTo(cx + hw, y1); q.lineTo(cx + hw, y0); s.holes.push(q); }
    return this.put(new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }), x - Math.sin(ry) * t / 2, y, z - Math.cos(ry) * t / 2, ry);
  }
  jag(x0, x1, h, rough, fall = 0, step = 1.1) { const a = []; for (let x = x0; x < x1; x += step * this.r(.6, 1.4)) { const y = h - fall * ((x - x0) / (x1 - x0)) + this.r(-rough, rough * .4); a.push([x, y]); if (this.r() < .5 && x + .1 < x1) a.push([x + .05, y - this.r(0, rough)]); } a.push([x1, h - fall + this.r(-rough, 0)]); return a; } // torn
  teeth(x0, x1, h, w = 1.1, miss = .25) { const a = []; for (let x = x0, i = 0; x < x1 - .01; x += w, i++) { const y = h + (i % 2 || this.r() < miss ? 0 : w * .9); a.push([x, y], [Math.min(x1, x + w - .02), y]); } return a; } // battlements, some gone
  // a round tower with a thick wall, its top broken down by brk on the side facing way
  tower(r, h, x, z, { brk = 0, way = 0, taper = .9, n = 16, crown = 0, slits = 3 } = {}) {
    const P = [], t = r * .24, H = Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, k = smooth(clamp((Math.cos(a - way) + .55) / 1.5)); return h - brk * k + (brk ? this.r(-.7, .5) : 0) + (crown && !(k > .25 && brk) && i % 2 ? crown : 0); }), C = (i, R) => [Math.sin(i / n * 2 * PI) * R, Math.cos(i / n * 2 * PI) * R], tri = (...q) => { for (const v of q) P.push(...v); }, quad = (a, b, c, d) => tri(a, b, c, a, c, d);
    for (let i = 0; i < n; i++) { const y = H[i], k = lerp(1, taper, y / h), flare = crown ? 1.13 : 1, [ax, az] = C(i, r), [bx, bz] = C(i + 1, r), [cx, cz] = C(i, r * k), [dx, dz] = C(i + 1, r * k), q = (r * k - t) / r, lip = crown && y > h - .2 ? h - r * .55 : y, m = lerp(1, taper, lip / h);
      quad([ax, 0, az], [bx, 0, bz], [bx * m, lip, bz * m], [ax * m, lip, az * m]); if (lip < y) { quad([ax * m, lip, az * m], [bx * m, lip, bz * m], [dx * flare, lip + r * .16, dz * flare], [cx * flare, lip + r * .16, cz * flare]); quad([cx * flare, lip + r * .16, cz * flare], [dx * flare, lip + r * .16, dz * flare], [dx * flare, y, dz * flare], [cx * flare, y, cz * flare]); }
      const f = lip < y ? flare : 1; quad([cx * f, y, cz * f], [dx * f, y, dz * f], [bx * q, y, bz * q], [ax * q, y, az * q]); quad([bx * q, h * .2, bz * q], [ax * q, h * .2, az * q], [ax * q, y, az * q], [bx * q, y, bz * q]); const z = H[(i + 1) % n], [ex, ez] = C(i + 1, r * lerp(1, taper, Math.max(y, z) / h) * f); quad([ex, y, ez], [ex, z, ez], [bx * q, z, bz * q], [bx * q, y, bz * q]); quad([bx * q, y, bz * q], [bx * q, z, bz * q], [ex, z, ez], [ex, y, ez]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); this.put(g, x, 0, z); return this;
  }
  column(r, h, x, z, broken = true) { const n = 9, g = new T.CylinderGeometry(r * .86, r, h, n), p = g.attributes.position, tilt = this.r(6.28); if (broken) for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + Math.sin(Math.atan2(p.getZ(i), p.getX(i)) + tilt) * r * .7); this.put(g, x, h / 2, z); this.block(r * 2.7, r * .8, r * 2.7, x, 0, z); if (!broken) this.block(r * 2.8, r * .7, r * 2.8, x, h, z); return this; }
  rubble(n, x, z, w, d, s0, s1) { for (let i = 0; i < n; i++) { const s = this.r(s0, s1); this.block(s * this.r(.8, 1.7), s, s * this.r(.7, 1.2), x + this.r(-w, w), this.r(-.3, .25) * s, z + this.r(-d, d), this.r(0, 3), this.r(-.4, .4), this.r(-.4, .4)); } return this; }
}

function ruins(m) {
  // the king's seat, straight ahead as the fight opens: his great hall with its front still standing, two broken towers, a wall falling away on both sides
  m.at(.30, 96, .12, 1.5);
  m.wall(-8, 8, [[-8, 15], [-6.2, 16.5], [-4.4, 19], [-2.6, 21.6], [-1.2, 23], [-.4, 22.2], [.3, 20.4], [1.4, 20.9], [2.2, 18.6], [3.6, 18.9], [4.6, 16.4], [6, 15.8], [6.6, 13.2], [8, 13.6]], 1.7, [[0, 9, 2.5, 4.2, true], [0, 0, 1.9, 3.4, true], [-5.3, 6.5, .85, 4.5, true], [5.3, 6.5, .85, 4, true]]);
  for (const x of [-.85, .85]) m.block(.28, 6, .5, x, 9, 0); m.block(4.6, .3, .5, 0, 12.6, 0); // what is left of the tracery
  for (const s of [-1, 1]) { m.wall(0, 26, m.jag(0, 26, s < 0 ? 14 : 12, 1.6, s < 0 ? 3 : 7), 1.3, [4, 9.5, 15, 20.5].map((x, i) => [x, 4, 1.05, s > 0 && i > 1 ? 1 : 4, true]), s * 8, 0, -.5, PI / 2); for (let i = 0; i < 4; i++) { m.block(1.1, 10 - i * 1.2, 1.8, s * 13, 0, -4 - i * 5.5); if (i !== 2) m.block(4.6, .8, .9, s * 10.9, 9.6 - i * .9, -4 - i * 5.5, 0, 0, -s * .62); } } // props leaning on the long sides
  m.tower(3.5, 25, -12.5, 1, { crown: 1.1, n: 18 }); m.put(new T.ConeGeometry(.9, 5.5, 7), -12.5, 27, 1); m.tower(3.3, 19, 13, 1.5, { brk: 9, way: 1.2, crown: 1 }); m.tower(4.6, 31, 3, -24, { brk: 8, way: -1.9, n: 18, crown: 1.3 }); m.tower(1.9, 21, -8.6, -24, { crown: .7, n: 12 }); m.put(new T.ConeGeometry(2.5, 6, 12), -8.6, 24.2, -24);
  m.wall(-41, -15.5, [...m.jag(-41, -33, 4, 1.4, -2.5), ...m.teeth(-32.5, -16, 8.4)], 1.8, [[-27, 0, 1.6, 2.4, true]], 0, 0, 1); m.tower(2.7, 12.5, -33, 1, { brk: 3, way: 2, crown: .9, n: 14 }); m.wall(16, 46, [...m.teeth(16, 25, 7.6), ...m.jag(25.5, 32, 5.4, 1.5, 3), ...m.teeth(33, 40, 6.8, 1.1, .4), ...m.jag(40.5, 46, 5, 1, 3.5)], 1.8, [], 0, 0, 1); m.tower(2.6, 13, 33, 1, { brk: 6, way: -.6, n: 14 });
  m.rubble(26, 4, 6, 24, 4, .7, 2.1);
  // the old water road: a long run of arches, two of them down
  { const a = [Math.sin(1.02) * 72, Math.cos(1.02) * 72], b = [Math.sin(2.02) * 96, Math.cos(2.02) * 96], n = 12, L = Math.hypot(b[0] - a[0], b[1] - a[1]) / n, ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u); m.M.compose(new T.Vector3(x, 1.2 - .8, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(1, 1, 1)); const h = L / 2, H = 13;
      if (i === 4 || i === 5) { const s = i === 4 ? -1 : 1; m.wall(s < 0 ? -h : h - 1.9, s < 0 ? -h + 1.9 : h, s < 0 ? [[-h, H], [-h + 1, 11.6], [-h + 1.9, 9.4]] : [[h - 1.9, 6.4], [h - .9, 7.4], [h, 10.5]], 2.6); m.rubble(7, 0, 0, 3, 2.6, .9, 2); continue; }
      if (i === 9) { m.wall(-h, h, [[-h, H], [-h + 1.2, 12.4], [-1.4, 11.5], [-.6, 10.9], [.5, 11.2], [h - 1.2, 9.6], [h, 9.9]], 2.6, [[0, 0, h - 1, 5.8]]); continue; }
      m.wall(-h, h, i < 9 ? [[-h, H], [h, H]] : [[-h, 9.9], [0, 9.6], [h, 8.8]], 2.6, [[0, 0, h - 1, i < 9 ? 7 : 4.6]]); if (i < 9) m.block(L + .1, .7, 3.1, 0, H - 1.5, 0); } }
  // a bell tower, leaning, its bell still hanging
  m.at(2.72, 80, .5, 1.6, 1, .055); { const w = 2.7; for (let i = 0; i < 4; i++) { const a = i * PI / 2; m.wall(-w, w, i === 1 ? [[-w, 21], [-.6, 20.4], [.2, 18.8], [w, 21]] : [[-w, 21], [w, 21]], .9, [[0, 14, 1.35, 3, true], [0, 5.5, .45, 2, true]], Math.sin(a) * (w - .45), 0, Math.cos(a) * (w - .45), a); } m.block(w * 2.3, .6, w * 2.3, 0, 12.4, 0); m.block(w * 2.35, .7, w * 2.35, 0, 20.6, 0);
    const roof = new T.ConeGeometry(w * 1.5, 7.5, 4, 1); roof.rotateY(PI / 4); m.put(roof, 0, 25, 0); m.put(new T.LatheGeometry([[0, .15], [1.1, 0], [1.25, 0], [1.02, .3], [.78, .9], [.7, 1.6], [.45, 2.05], [0, 2.1]].map(q => new T.Vector2(...q)), 12), 0, 14.9, 0); m.block(.3, 1.2, .3, 0, 16.8, 0);
    m.wall(-13, -2.5, m.jag(-13, -2.5, 4.5, 1, -4.5), 1.1, [[-9, 1.2, .7, 1.4, true], [-5.6, 1.2, .8, 2.6, true]], 0, 0, 1.6); m.wall(0, 11, m.jag(0, 11, 5.5, 1.2, 3.5), 1.1, [[4, 1.2, .7, 1.8, true]], -12.6, 0, 1.2, PI / 2); m.rubble(10, -6, 4, 8, 2.5, .5, 1.4); }
  // what has fallen from the stone king (relics.js), round his feet
  m.at(KING.yaw, KING.r, 0, .5); m.rubble(12, 0, 8.5, 9, 2.2, .5, 1.7); m.column(1, 2.6, -8, 5); 
  // nearer, between the dead trees: a few columns of a lost court, a doorway with no house, stumps of wall
  m.at(5.35, 45, .3, .5); [[-9, 5.6, 1], [-5.4, 7.4], [-1.8, 7.4, 2], [1.8, 2.3, 1], [5.4, 4.4, 1], [9, 1.3, 1]].forEach(([x, h, b]) => m.column(.62, h, x, 0, b === 1)); m.block(5.4, .9, 1.5, -3.6, 7.85, 0); m.column(.62, 3.2, -5.4, -5); m.column(.62, 1.6, 1.8, -5); m.put(new T.CylinderGeometry(.55, .6, 2.8, 9), 4.4, .8, 3, .7, PI / 2); m.put(new T.CylinderGeometry(.55, .6, 2, 9), 7.4, .7, 2.6, 2, PI / 2); m.rubble(9, 2, 2, 8, 2, .3, .8);
  m.at(4.28, 44, -.25, .5); m.wall(-3.4, 2.9, [[-3.4, 2.6], [-2.6, 4.2], [-2, 6.4], [-.9, 7.2], [.6, 7], [1.7, 6.1], [2.2, 4.6], [2.9, 3.9]], 1, [[0, 0, 1.25, 3, true]]); m.rubble(8, 2, 1, 4, 1.6, .3, .9); m.wall(3.6, 9, m.jag(3.6, 9, 2.1, .6, 1.2), .9, []);
  m.at(1.75, 46, .2, .5); m.wall(-6, 2, m.jag(-6, 2, 3.4, .9, 2), 1, [[-4, 1, .6, .9, true]]); m.wall(0, 5, m.jag(0, 5, 3.6, .8, 2.2), 1, [], -6, 0, 0, PI / 2); m.rubble(7, 1, 2, 4, 1.5, .3, .8);
  m.at(.72, 50, -.3, .5); m.column(.6, 4.8, -3, 0); m.column(.6, 2.2, 1, 0); m.column(.6, 6, 5, 0, false); m.rubble(6, 1, 1.5, 5, 1, .3, .8);
}

// Stone in the distance. Its light is the yard's own sun and sky, worked out simply; the air between is thicker low down and glows towards the sun, and it follows the storm
function stone(tex, sky, fog, far) {
  return new T.ShaderMaterial({ uniforms: { ct: { value: tex }, dark: sky.dark, flash: sky.flash, fdir: sky.fdir, air: { value: fog.color }, rain: { value: 1 } }, vertexShader: 'attribute float laid; attribute vec2 shade; varying float ld; varying vec2 sh; varying vec3 w,m; void main(){ ld=laid; sh=shade; m=normal; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 w,m; varying float ld; varying vec2 sh; uniform sampler2D ct; uniform float dark,flash,rain; uniform vec3 air; uniform vec2 fdir;
      void main(){ vec3 n=normalize(m), v=w-cameraPosition; float d=length(v); v/=d; vec2 q=abs(n.y)>.6?w.xz:vec2(dot(w.xz,normalize(vec2(n.z,-n.x)+1e-5)),w.y); if(ld<.5) q=vec2(w.x+w.z*.63,w.y+w.z*.21); /* carved stone is round: one even grain through all of it */
        float big=texture2D(ct,q*.035).r, fine=texture2D(ct,q*.19).g; float tone=.62+.55*big+.34*(fine-.5); tone*=1.-.35*smoothstep(.62,.8,texture2D(ct,q*vec2(.16,.022)+.3).r); // weather, and streaks run down by rain
        float row=q.y/.95, j=fract(row), fade=ld*smoothstep(75.,30.,d); tone*=1.-.28*fade*(1.-smoothstep(.0,.09,min(j,1.-j)))*step(abs(n.y),.6); float col=fract(q.x/1.7+.5*mod(floor(row),2.)); tone*=1.-.22*fade*(1.-smoothstep(.0,.05,min(col,1.-col)))*step(abs(n.y),.6); // courses of stone, seen only from near
        float sand=smoothstep(.35,.75,n.y)*.8+(1.-smoothstep(1.5,6.,w.y+fine*3.-1.))*.45; vec3 c=mix(vec3(.168,.143,.118)*tone,vec3(.200,.160,.118),clamp(sand,0.,1.));
        float k=smoothstep(0.,1.,dark), sun=max(dot(n,normalize(vec3(-20.,17.,27.))),0.); c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.03,1.,.99),k*.6); vec3 L=mix(vec3(1.,.74,.47),vec3(.72,.68,.80),k)*sun*sh.y*2.1*(1.-.72*k)+mix(vec3(.19,.15,.11),vec3(.72,.71,.69),n.y*.5+.5)*1.15*(1.-.25*k)*mix(.06,1.,sh.x*sh.x); c*=L;
        float f=flash*pow(max(dot(normalize(v.xz),fdir),0.),6.); c+=c*vec3(1.1,1.2,1.7)*f*1.4;
        float s=max(dot(v,normalize(vec3(-.55,.30,.78))),0.); vec3 a=air+(vec3(1.,.72,.42)*pow(s,9.)*.10)*(1.-k)+vec3(.20,.22,.32)*f*.35; float h=1.-exp(-max(0.,d-14.)/mix(150.,70.,k)); h=mix(h,1.,(1.-smoothstep(0.,11.,w.y))*smoothstep(35.,90.,d)*.62); h=mix(h,1.,(1.-rain)*.9); // rain closes in on them
        gl_FragColor=vec4(mix(c,a,h),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

export function dressYard(scene, arena) {
  if (YARD !== 'new') return; const tex = noise(), sky = scene.children.find(o => o.material?.uniforms === arena.sky || o.material?.uniforms?.fdir === arena.sky.fdir); if (sky) clouds(sky.material, tex);
  const m = new Mason(); ruins(m); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(m.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(m.nor, 3)); g.setAttribute('laid', new T.Float32BufferAttribute(m.cut, 1)); g.setAttribute('shade', new T.BufferAttribute(new Uint8Array(m.pos.length / 3 * 2).fill(255), 2, true));
  const far = arena.fog.far, o = new T.Mesh(g, stone(tex, arena.sky, arena.fog)); o.name = 'ruins'; o.frustumCulled = false; o.matrixAutoUpdate = false; o.onBeforeRender = () => { o.material.uniforms.rain.value = arena.fog.far / far; }; scene.add(o);
  const hold = new T.Group(), x = Math.sin(KING.yaw) * KING.r, z = Math.cos(KING.yaw) * KING.r; scene.add(hold); raise(scene, hold, new T.Matrix4().compose(new T.Vector3(x, dune(x, z) + KING.up, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), KING.yaw + PI), new T.Vector3().setScalar(KING.size)), o.material, dune);
}
