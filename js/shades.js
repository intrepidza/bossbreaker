// The dead Orrun carries: hooded, hollow-eyed shades that burst out of his chest in every direction, reaching, and tear away to nothing. Visual only.
import * as T from 'three';
import { V, rnd, clamp, lerp, smooth } from './rig.js';
import { Sheet, no } from './mouth.js';
import { haunt } from './spectres.js';

const TAU = Math.PI * 2, MAX = 20, LIFE = 1.25, REACH = 6.4, K = (r, g) => new T.Color(r, g, 0); // colour carries: r, how dark (0 is a hole); g, how solid
// one shade, flying along +z: tattered shroud streaming behind, two long arms, then the face, drawn last so its hollows show
export function shade(crowned = false, k = 1) { // k: how finely it is made; .5 for a crowd
  const n = v => Math.round(v * k), S = new Sheet(), prof = [[.5, .15], [.4, .2], [.22, .23], [.05, .31], [-.25, .27], [-.7, .2], [-1.2, .13], [-1.75, .03]], at = s => { const f = clamp(s) * (prof.length - 1), i = Math.min(prof.length - 2, f | 0), u = f - i; return [lerp(prof[i][0], prof[i + 1][0], u), lerp(prof[i][1], prof[i + 1][1], u)]; };
  S.grid(n(36), n(40), (u, s) => { const a = u * TAU, [z, r0] = at(s), r = r0 * (1 + (.05 + .2 * s) * Math.sin(a * 7 + s * 5) + .25 * (no(Math.cos(a) * 3, s * 7, Math.sin(a) * 3) - .5) * s); return [Math.sin(a) * r * 1.15, .1 + Math.cos(a) * r * .95 - .12 * smooth(s * 2) + .05 * s, z]; }, (u, s) => K(1, Math.pow(1 - s, 1.2) * smooth(s * 9)));
  const tube = (P, r0, r1, m = 12) => S.grid(n(8), n(m), (u, v) => { const f = v * (P.length - 1), i = Math.min(P.length - 2, f | 0), k = f - i, c = [0, 1, 2].map(j => lerp(P[i][j], P[i + 1][j], k)), a = u * TAU, r = lerp(r0, r1, v); return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]]; }, () => K(1, 1));
  for (const s of [1, -1]) { tube([[s * .26, .02, .1], [s * .44, -.1, .42], [s * .27, .04, .86]], .055, .026); for (let i = 0; i < 4; i++) { const x = s * (.2 + i * .042); tube([[s * .27, .04, .84], [x + s * .01, .07 - Math.abs(i - 1.5) * .012, .97], [x - s * .02, .02, 1.07]], .013, .004, 6); } }
  const hole = (x, y, cx, cy, w, h) => Math.exp(-(((x - cx) / w) ** 4) - (((y - cy) / h) ** 4)); S.grid(n(40), n(32), (u, v) => { const a = u * TAU, b = v * Math.PI, x = Math.sin(b) * Math.sin(a), y = Math.cos(b), z = Math.sin(b) * Math.cos(a), jaw = y < 0 ? 1 + y * .28 : 1; return [x * .135 * jaw, .12 + y * .2 - (y < 0 ? .03 : 0), .42 + z * .15]; },
    (u, v, q) => { if (q[2] < .44) return K(1, .6); const y = q[1] - .12, d = Math.max(hole(Math.abs(q[0]), y, .057, .038, .034, .036), hole(q[0], y, 0, -.128, .034, .052), .7 * hole(q[0], y, 0, -.03, .01, .016)); return K(1 - d, 1); }); // two sockets and a mouth fallen open
  if (crowned) { S.grid(40, 4, (u, v) => { const a = u * TAU, up = v > .5 ? .055 * Math.max(0, Math.cos(a * 7)) ** 2 : 0, r = 1 + v * .12; return [Math.sin(a) * .128 * r, .235 + v * .07 + up, .42 + Math.cos(a) * .142 * r]; }, () => K(1, 3)); }
  return S.mesh(null).geometry;
}
export const NOISE = 'float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }\n';
export class Shades {
  constructor(g) {
    this.g = g; this.t = 9; const src = shade(), q = new T.InstancedBufferGeometry(); q.setIndex(src.index); for (const n of ['position', 'normal', 'color']) q.setAttribute(n, src.attributes[n]); this.a = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); q.setAttribute('a', this.a); q.instanceCount = MAX;
    this.u = { t: { value: 9 }, o: { value: V() } };
    this.mesh = new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec4 a; attribute vec3 color; uniform float t; uniform vec3 o; varying vec3 vN,vV,vP; varying vec2 k; varying float L;
        void main(){ float l=(t-a.z)/${LIFE.toFixed(2)}, s=a.w; L=l; k=color.rg; vP=position; if(l<=0.||l>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
          float e=1.-pow(1.-l,2.3), D=.1+e*${REACH.toFixed(1)}*(.75+.4*s), z=smoothstep(0.,.2,l)*(1.+.45*s)*(1.+.2*l), an=a.x+.8*l*(s-.5), c=cos(a.y);
          vec3 f=vec3(sin(an)*c,sin(a.y),cos(an)*c), r=vec3(cos(an),0.,-sin(an)), u=cross(f,r), q=position; float w=clamp((.1-q.z)/1.8,0.,1.);
          q.x+=sin(q.z*5.+t*14.+s*20.)*.26*w; q.y+=cos(q.z*4.+t*11.+s*31.)*.2*w; q.z*=1.+.7*(1.-l)*step(q.z,0.); float ro=(s-.5)*1.1; q.xy=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*q.xy;
          vec3 p=o+f*D+(r*q.x+u*q.y+f*q.z)*z; p.y=max(p.y,.04); vN=normalize(r*normal.x+u*normal.y+f*normal.z); vV=cameraPosition-p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: NOISE + `varying vec3 vN,vV,vP; varying vec2 k; varying float L; uniform float t; void main(){ float d=length(vV), rim=pow(1.-abs(dot(normalize(vN),vV/d)),1.5), n=n3(vP*vec3(9.,9.,4.)+vec3(0.,0.,t*5.)); float gone=smoothstep(.45,1.,L); float al=(.36+.62*rim+.3*n)*k.y*smoothstep(gone-.12,gone+.16,n+.12); al=mix(.88*(1.-gone),al,k.x)*smoothstep(0.,.08,L)*smoothstep(.5,1.6,d)*(1.-gone*.6);
        if(al<.01)discard; gl_FragColor=vec4(mix(vec3(.015,.02,.03),mix(vec3(.5,.57,.62),vec3(.95,.98,1.),rim),k.x),al); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; g.scene.add(this.mesh); haunt(this.mesh, 'soul', NOISE, { fade: '1.-smoothstep(.45,1.,L)', green: '.12', thin: 'smoothstep(0.,.08,L)', near: '1.6', tilt: 'a.y*.7', vary: 'varying float L;' }); // the looks made in Blender (spectres.js)
    this.ring = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: NOISE + 'varying vec2 v; uniform float t; void main(){ float r=length(v), e=1.-exp(-3.4*t), n=n3(vec3(v*9.,t*2.))*.6+n3(vec3(v*24.,t*3.))*.4; float al=smoothstep(e-.34,e-.04,r+n*.12-.06)*smoothstep(e+.02,e-.03,r)*(.35+n)*smoothstep(1.2,.1,t)*.8; if(al<.01||r>1.)discard; gl_FragColor=vec4(.8,.86,.9,al); }' })); this.ring.scale.setScalar(7.5); this.ring.renderOrder = 2; this.ring.visible = false; g.scene.add(this.ring);
  }
  still() { this.t = 9; this.mesh.visible = this.ring.visible = false; }
  // o: the middle of his chest. face: one shade always goes straight for whoever stands there
  burst(o, face) {
    this.t = 0; this.u.o.value.copy(o); this.ring.position.set(o.x, .05, o.z); for (let i = 0; i < MAX; i++) { const low = i < 13, n = low ? 13 : MAX - 13; this.a.setXYZW(i, face + (i + (low ? 0 : .5)) / n * TAU + (i ? rnd(-.16, .16) : 0), low ? rnd(-.12, .1) : rnd(.35, .95), i ? rnd(0, .24) : 0, Math.random()); } this.a.needsUpdate = true;
    const fx = this.g.fx; for (let i = 0; i < 110; i++) { const a = rnd(TAU), v = rnd(4, 13), y = rnd(-.2, .7); fx.p(o.x, o.y + rnd(-.3, .3), o.z, Math.sin(a) * v, y * v * .6, Math.cos(a) * v, { l: rnd(.4, 1.1), s: rnd(.05, .16), s1: rnd(.2, .5), c: [.75, .82, .88], a: rnd(.15, .4), d: 2.8 }); }
  }
  // cold breath drawn into him from all round, just before. k: 0 to 1
  gather(o, k, h) { const fx = this.g.fx; for (let n = h * (60 + 160 * k); n > Math.random(); n--) { const a = rnd(TAU), b = rnd(-.5, 1), r = rnd(1.4, 2.8), x = Math.sin(a) * r, z = Math.cos(a) * r, T_ = rnd(.25, .4); fx.p(o.x + x, Math.max(.1, o.y + b), o.z + z, -x / T_, -b / T_, -z / T_, { l: T_, s: rnd(.05, .1), s1: .015, c: [.78, .85, .92], a: .55 }); } }
  update(dt) {
    this.t += dt; const on = this.t < LIFE + .3; this.mesh.visible = on; this.ring.visible = this.t < 1.25; this.u.t.value = this.t; if (!on) return; const L = this.g.fx.light, k = Math.exp(-this.t * 3.2) * 26; if (L.intensity < k) { L.color.setRGB(.8, .9, 1); L.position.copy(this.u.o.value); L.position.y += 2.4; L.intensity = k; }
  }
}
