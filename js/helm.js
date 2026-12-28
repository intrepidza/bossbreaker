// The knight's helmet: a wide eye slit with a second one running from its middle down through the jaw, swept and hollowed cheeks, and nothing inside but the dark and two small blue flames.
// Drawn on one surface: a is the angle round his head (0 is his face), v runs from the jaw (0) to the crown (1). In the space of rig.neck
import * as T from 'three';
import { V } from './rig.js';

const TAU = Math.PI * 2, mix = (a, b, u) => a + (b - a) * u, st = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
// ---------- the surface. Rows: height, half width, depth in front, depth behind ----------
const ROW = [[-.034, .092, .121, .092], [0, .1, .1315, .097], [.05, .108, .139, .107], [.1, .1145, .1415, .118], [.15, .1185, .139, .1265], [.2, .117, .131, .1275], [.24, .105, .115, .115], [.274, .081, .087, .09], [.295, .046, .05, .052], [.303, 0, 0, 0]];
const cat = (p, q, r, s, u) => .5 * (2 * q + (r - p) * u + (2 * p - 5 * q + 4 * r - s) * u * u + (3 * q - p - 3 * r + s) * u ** 3);
const row = v => { const n = ROW.length - 1, x = Math.min(.99999, Math.max(0, v)) * n, i = x | 0, u = x - i, k = j => ROW[Math.min(n, Math.max(0, j))]; return [0, 1, 2, 3].map(c => cat(k(i - 1)[c], k(i)[c], k(i + 1)[c], k(i + 2)[c], u)); };
// the cheeks: a ridge sweeps from under the outer end of the eye slit in and down to the jaw; between it and the middle slit the plate is hollowed
const CHEEK = { top: .119, out: .1035, foot: .037, deep: .015 };
const ridge = y => { const u = Math.min(1, Math.max(0, (CHEEK.top - y) / (CHEEK.top + .034))); return mix(CHEEK.out, CHEEK.foot, 1 - (1 - u) ** 2.1); };
const hollow = (a, y) => { if (Math.cos(a) < .2) return 0; const q = Math.abs(a) * .132, e = ridge(y); return st(e + .0012, e - .0035, q) * st(CHEEK.top + .004, CHEEK.top - .008, y) * mix(.42, 1, st(.008, e - .002, q)); };
// the back: a hollow each side of a ridge down the middle, wide under the brow and drawn in to the nape, so he looks slim from behind
const NAPE = { top: .17, out: .083, foot: .02, deep: .0085 };
const seam = y => { const u = Math.min(1, Math.max(0, (NAPE.top - y) / (NAPE.top + .034))); return mix(NAPE.out, NAPE.foot, 1 - (1 - u) ** 1.7); };
const scoop = (a, y) => { if (Math.cos(a) > -.2) return 0; const q = (Math.PI - Math.abs(a)) * .12, e = seam(y); return st(e + .0012, e - .0035, q) * st(NAPE.top + .004, NAPE.top - .008, y) * st(.001, .006, q); };
const surf = (a, v, off = 0) => { const [y, w, f, b] = row(v), c = Math.cos(a), s = Math.sin(a), d = c > 0 ? f : b, up = c > 0 ? st(.18, .24, y) : 1;
  const keel = c > 0 ? .009 * Math.exp(-((a / .3) ** 2)) * (1 - st(.2, .26, y)) : 0, comb = mix(.007, .011, st(.18, .24, y)) * up * Math.exp(-((s * w / .011) ** 2)); // the face comes to a keel; a ridge runs over the crown
  const chin = c > 0 ? -.013 * Math.cos(a) ** 2 * (1 - st(-.03, .03, y)) : 0, l = Math.hypot(s * w, c * d) || 1, k = 1 + (off + keel + comb - CHEEK.deep * hollow(a, y) - NAPE.deep * scoop(a, y)) / Math.max(l, .02);
  return V(s * w * k, y + chin + comb * .8 + (y > .25 ? off * st(.25, .3, y) : 0), c * d * k); };
const vOf = y => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (row(m)[0] < y) a = m; else b = m; } return a; };
const normal = (a, v) => { const e = .0025, p = surf(a + e, v).sub(surf(a - e, v)), q = surf(a, Math.min(.995, v + e)).sub(surf(a, v - e)); return p.cross(q).normalize(); };

// ---------- the opening: over 0 inside it. s: distance round the face, y: height ----------
const ARC = .132, EYE = { y: .15, half: .1, tall: .0215, thin: .0165, slant: .009, r: .0045 }, DOWN = { top: .0135, foot: .0135, end: -.2, r: .0022 }; // r: how round the corners are
const slab = (x, y, w, h, r) => { const a = Math.abs(x) - w + r, b = Math.abs(y) - h + r; return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0); }; // a square with its corners just taken off
const open = (s, y) => { const q = Math.abs(s), u = Math.min(1, q / EYE.half), eye = slab(s, y - (EYE.y - .003 + EYE.slant * u * u), EYE.half, mix(EYE.tall, EYE.thin, u * u), EYE.r), t = Math.min(1, Math.max(0, (y - DOWN.end) / (EYE.y - DOWN.end))), mid = (EYE.y + DOWN.end) / 2, bar = slab(s, y - mid, mix(DOWN.foot, DOWN.top, t), (EYE.y - DOWN.end) / 2, DOWN.r), k = .004, m = Math.max(0, k - Math.abs(eye - bar)) / k; return Math.max(eye, bar) + m * m * k * .25; };
const gap = (a, v) => Math.cos(a) < 0 ? -1 : open(a * ARC, row(v)[0]);
const SIDE = [16, 3, 12, 3, 13], NU = 94, RISE = [...Array.from({ length: 43 }, (_, i) => i / 42), ...[.109, .112, .115, .118, .121, .124, .161, .165, .169, .173].map(vOf)].sort((a, b) => a - b), NV = RISE.length - 1; // extra rows where the hollows begin
const shell = () => { const pos = [], nor = [], col = [], ix = [], segs = [], id = new Map(), at = (a, v) => { const k = a.toFixed(6) + v.toFixed(6); if (!id.has(k)) { const p = surf(a, v), n = normal(a, v); if (v > .985) n.set(0, 1, 0); id.set(k, pos.length / 3); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); const c = 1 - .74 * hollow(a, row(v)[0]) ** .6 - .5 * scoop(a, row(v)[0]); col.push(c, c, c); } return id.get(k); };
  const cut = (p, q) => { const [a, b] = p[2] > 0 ? [p, q] : [q, p]; let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (gap(mix(a[0], b[0], m), mix(a[1], b[1], m)) > 0) lo = m; else hi = m; } return [mix(a[0], b[0], hi), mix(a[1], b[1], hi), 0]; };
  const tri = c => { const out = [], e = []; for (let i = 0; i < 3; i++) { const p = c[i], q = c[(i + 1) % 3]; if (p[2] <= 0) out.push(p); if ((p[2] > 0) !== (q[2] > 0)) { const m = cut(p, q); out.push(m); e.push(m); } } if (e.length === 2) segs.push(e); for (let i = 1; i + 1 < out.length; i++) { const t = [out[0], out[i], out[i + 1]].map(p => at(p[0], p[1])); ix.push(...t); } };
  // the columns of the grid follow the ridges of the cheeks and of the back, so those stay clean lines
  const A = (i, y) => { const k = i - NU / 2, q = Math.abs(k), e = ridge(y), a = (e - .0035) / ARC, b = (e + .0012) / ARC, f = seam(y), stops = [0, a, b, Math.PI - (f + .0012) / .12, Math.PI - (f - .0035) / .12, Math.PI]; let left = q, t = 0; while (t < 4 && left > SIDE[t]) left -= SIDE[t++]; return Math.sign(k) * mix(stops[t], stops[t + 1], left / SIDE[t]); };
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => { const v = RISE[y], a = A(x, row(v)[0]); return [a, v, gap(a, v)]; }); tri([q[0], q[1], q[2]]); tri([q[0], q[2], q[3]]); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); o.setIndex(ix); return { o, segs }; };
// the cut edge joined up into one line, evenly spaced
const loopOf = segs => { const key = p => p[0].toFixed(5) + ',' + p[1].toFixed(5), next = new Map(); for (const [a, b] of segs) for (const [p, q] of [[a, b], [b, a]]) { const k = key(p); if (!next.has(k)) next.set(k, []); next.get(k).push(q); } const ends = segs.flat().filter(q => next.get(key(q)).length === 1); let p = ends[0] || segs[0][0], was = null; const L = [p]; for (let i = 0; i < segs.length + 2; i++) { const n = (next.get(key(p)) || []).find(q => key(q) !== was && key(q) !== key(p)); if (!n) break; was = key(p); p = n; if (key(p) === key(L[0])) break; L.push(p); }
  const pts = L.map(q => surf(q[0], q[1])), len = [0]; for (let i = 1; i < L.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1])); const N = 200, all = len[L.length - 1], out = []; let j = 0; for (let i = 0; i <= N; i++) { const d = i / N * all; while (j < L.length - 2 && len[j + 1] < d) j++; const u = (d - len[j]) / (len[j + 1] - len[j] || 1), a = L[j], b = L[j + 1]; out.push([mix(a[0], b[0], u), mix(a[1], b[1], u)]); } return out; };
// a strip run round the loop. prof: [how far out over the plate, how far off it]
const strip = (loop, prof) => { const pos = [], ix = [], n = loop.length, m = prof.length; loop.forEach(([a, v], i) => { const p = surf(a, v), nn = normal(a, v), b = loop[Math.min(n - 1, i + 1)], c = loop[Math.max(0, i - 1)], t = surf(b[0], b[1]).sub(surf(c[0], c[1])).normalize(), o = V().crossVectors(t, nn).normalize(), e = .002, y = row(v)[0]; const s = a * ARC, gx = open(s + e, y) - open(s - e, y), gy = open(s, y + e) - open(s, y - e), away = V(Math.cos(a) * -gx, -gy, Math.sin(a) * gx); if (o.dot(away) < 0) o.negate(); for (const [w, h] of prof) { const q = p.clone().addScaledVector(o, w).addScaledVector(nn, h); pos.push(q.x, q.y, q.z); } });
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k + 1 < m; k++) { const a = i * m + k, b = (i + 1) * m + k; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g0 = new T.BufferGeometry(); g0.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g0.setIndex(ix); g0.computeVertexNormals(); const c = n >> 2, i = c * m + (m >> 1); if (V().fromBufferAttribute(g0.attributes.normal, i).dot(normal(...loop[c])) < 0) { for (let k = 0; k < ix.length; k += 3) [ix[k], ix[k + 1]] = [ix[k + 1], ix[k]]; g0.setIndex(ix); g0.computeVertexNormals(); } return g0; };
const bead = (pts, r, shut) => new T.TubeGeometry(new T.CatmullRomCurve3(pts, shut), pts.length, r, 6, shut); // a round bead along any line on the shell
const grid = (nu, nv, f) => { const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv).toArray()); if (i < nu && j < nv) { const k = j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setIndex(ix); return o; };

// ---------- the flames: small ones deep in the hollow, always turned to face the camera, so they never leave the helmet ----------
const eyes = () => { const g = new T.BufferGeometry(), c = [], q = [], ix = [], N = 14; [-1, 1].forEach((e, k) => { for (let i = 0; i <= N; i++) for (const x of [-1, 1]) { c.push(e, 0, 0); q.push(x, i / N); if (x > 0 && i < N) { const a = k * (N + 1) * 2 + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } }); [-1, 1].forEach(e => { const a = c.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.push(e, 1, 0); q.push(x, y); } ix.push(a, a + 1, a + 2, a, a + 2, a + 3); }); /* and a bright round seat for each, the eye itself */ g.setAttribute('position', new T.Float32BufferAttribute(c, 3)); g.setAttribute('q', new T.Float32BufferAttribute(q, 2)); g.setIndex(ix); return g; };
const NOISE = 'float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }';
const flame = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, a: { value: new T.Color(0xe8f7ff) }, b: { value: new T.Color(0x58aaff) }, c: { value: new T.Color(0x1746c8) }, base: { value: .1425 }, size: { value: new T.Vector2(.0165, .031) } },
  vertexShader: `attribute vec2 q; uniform vec2 size; uniform float t,base; varying vec2 u; varying float s,orb; ${NOISE}
    vec3 way(float k){ float e=position.x, w=(n(vec2(t*1.9-k*1.6,e*3.+5.))-.5)*.007*k*k; return vec3(e*.043+w, base+size.y*k, .11); }
    void main(){ u=q; s=position.x*3.7+4.; vec3 p=(modelViewMatrix*vec4(way(q.y),1.)).xyz, d=(modelViewMatrix*vec4(way(q.y+.03)-way(q.y-.03),0.)).xyz; orb=position.y; if(orb>.5){ p=(modelViewMatrix*vec4(way(.2),1.)).xyz; p.xy+=q*.0105; } else { vec2 f=d.xy+vec2(0.,.35*length(d)); p.xy+=normalize(vec2(f.y,-f.x))*q.x*size.x; } gl_Position=projectionMatrix*vec4(p,1.); }`,
  fragmentShader: `varying vec2 u; varying float s,orb; uniform float t; uniform vec3 a,b,c; ${NOISE}
    void main(){ if(orb>.5){ float l=length(u*vec2(1.,.92)), m=1.-smoothstep(.3,.62,l+.12*n(vec2(atan(u.x,u.y)*2.,t*3.+s))), e=.9+.1*n(vec2(t*5.,s)); gl_FragColor=vec4((mix(b,a,smoothstep(.5,.12,l))*m*1.2+b*pow(max(0.,1.-l),2.)*.3)*e,m); } else { float y=u.y, T=t*1.15+s*9.; float tall=.74+.26*n(vec2(T*2.3,s)), k=y/tall; float x=u.x+(n(vec2(y*4.-T*3.,s))-.5)*.8*y;
      float w=.66*smoothstep(-.03,.15,k)*pow(max(0.,1.-k),.8); float tear=n(vec2(x*3.2+s*5.,y*7.-T*4.2)); w-=.24*tear*smoothstep(.2,.8,k); float d=abs(x)/max(w,.001); float body=w>0.&&k<1.?1.-smoothstep(.5,1.,d):0.;
      float core=body*(1.-smoothstep(.15,.85,d))*(1.-smoothstep(.2,.62,k)); vec3 o=mix(c,b,smoothstep(1.,.3,d)*(1.-.45*k))*body*1.25+a*core*1.15; float glow=pow(max(0.,1.-length(vec2(u.x,(y-.17)*3.4))),2.); o+=b*glow*.16; gl_FragColor=vec4(o,body*mix(.8,.45,k)); } #include <colorspace_fragment>
    }`.replace('#include', '\n#include') });

// Nine pieces, as many as the first helmet had: a saved replay counts them (tape.js, kind). Five go on in models.js and four in detail.js, on either side of the plume
export const STIFF = .07; // blows scratch it like the rest of his armour but hardly bend it: a deep dent would push the face plate through the dark and the flames behind it
let cut; const line = () => cut ||= (() => { const { o, segs } = shell(); return { o, loop: loopOf(segs) }; })();
export function helm(steel) {
  const { o, loop } = line(), plate = steel.clone(), black = new T.MeshBasicMaterial({ color: 0, fog: false, side: T.DoubleSide }), back = black.clone(), edge = new T.MeshStandardMaterial({ color: 0x4b4d50, metalness: .7, roughness: .5, side: T.DoubleSide }); plate.vertexColors = true; back.side = T.BackSide;
  const mesh = (g, m, solid = true) => { const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = solid; q.userData.stiff = STIFF; return q; };
  // the dark in the slits: a wall across his head and a curtain behind the lower slit, so that nothing of the neck or of the plume's root shows
  const wall = grid(16, 14, (u, v) => { const y = mix(-.02, .2, v), z = .062 + .055 * st(.165, .2, y), [, w, f] = row(vOf(y)); return V((u * 2 - 1) * .93 * w * Math.sqrt(1 - (z / f) ** 2), y, z); }), curtain = grid(16, 14, (u, v) => surf((u * 2 - 1) * 1.3, vOf(mix(-.033, .085, v)), -.016 - .05 * v * v)), dark = new T.BufferGeometry(), n = wall.attributes.position.count;
  dark.setAttribute('position', new T.Float32BufferAttribute([...wall.attributes.position.array, ...curtain.attributes.position.array], 3)); dark.setIndex([...wall.index.array, ...[...curtain.index.array].map(i => i + n)]);
  const fire = mesh(eyes(), flame(), false); fire.frustumCulled = false; fire.onBeforeRender = () => { fire.material.uniforms.t.value = performance.now() / 1000; }; // its own clock: the wind stands still in the crypt and the hall
 
  return [mesh(o, plate), mesh(o, back, false), mesh(dark, black, false), fire, mesh(strip(loop, [[0, -.013], [0, .002]]), edge)];
}
// the trimmings, by material: gold edges, gold studs, the plates over his nape, the hinges
export function trim() {
  const { loop } = line(), round = (v, off, a0, a1, n, shut) => Array.from({ length: n }, (_, i) => surf(mix(a0, a1, i / (shut ? n : n - 1)), v, off)), g0 = (DOWN.foot + .003) / ARC, foot = round(.004, .0006, g0, TAU - g0, 100);
  const even = foot.map((q, i) => { const c = V(), m = Math.min(4, i, foot.length - 1 - i); for (let k = -m; k <= m; k++) c.add(foot[i + k]); return c.divideScalar(2 * m + 1); }); // eased over the step at the foot of each ridge
  const gold = [strip(loop, [[0, .001], [.0004, .0034], [.0016, .0046], [.0036, .0046], [.005, .0034], [.0056, -.001]]), bead(even, .0042, false), bead(round(vOf(.196), .0008, -Math.PI, Math.PI, 60, true), .0038, true)], studs = [], hinges = [];
  const stud = (list, a, y, r, k = .55) => { const v = vOf(y), p = surf(a, v); list.push(new T.SphereGeometry(r, 7, 5).scale(1, 1, k).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), normal(a, v))).translate(p.x, p.y, p.z)); };
  for (const s of [1, -1]) { stud(hinges, s * 1.52, .15, .0165, .5); stud(studs, s * 1.52, .15, .0085, 1.15); for (let i = 0; i < 6; i++) stud(studs, s * (1.95 + i * .2), .182, .0048); for (const a of [.35, .75, 1.15]) stud(studs, s * a, .184, .0046); }
  const nape = [0, 1, 2].map(i => new T.CylinderGeometry(.1075 + i * .0075, .1145 + i * .0085, .034, 26, 1, true, 1.75, 2.78).scale(1.02, 1, 1).translate(0, -.016 - i * .024, -.001 - i * .003));
  return { gold, studs, nape, hinges };
}
