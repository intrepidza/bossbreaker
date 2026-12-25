// One wind for the whole ring: gusts sweep dust and grit through, and the cape, fur, plume and trees read the same values.
import * as T from 'three';
import { V, rnd, clamp, lerp, damp } from './rig.js';
import { audio } from './audio.js';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches ? .4 : 1;
export const wind = { x: .8, z: .4, gust: .4, time: 0, uni: { t: { value: 0 }, w: { value: new T.Vector3(.8, 0, .4) } } }; // x,z: push; gust: 0 calm to about 1.6 in the storm
const NOISE = 'float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }\n';
// bend anything rooted at its origin: more the higher it is, with a quick shiver in the fine ends
export function swayTree(mat) {
  mat.onBeforeCompile = s => { s.uniforms.wt = wind.uni.t; s.uniforms.ww = wind.uni.w; s.vertexShader = 'uniform float wt; uniform vec3 ww;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position; { vec3 o=modelMatrix[3].xyz; float y=max(0.,position.y-.6), r=length(position.xz), g=length(ww); vec3 d=inverse(mat3(modelMatrix))*ww; float ph=wt*1.7+o.x*.35+o.z*.22;
    transformed+=d*(y*y*.0042*(1.+.45*sin(ph)+.2*sin(ph*2.7+1.)))+vec3(sin(wt*7.3+position.y*2.3+position.x*3.),sin(wt*5.9+position.z*3.),cos(wt*6.7+position.y*2.9))*g*r*y*.0026; }`); };
  mat.customProgramCacheKey = () => 'sway'; return mat;
}
export class Wind {
  constructor(g) {
    this.g = g; this.off = new T.Vector2(); this.a = .45; const N = 420, B = 30;
    // streaks, grit and scraps: quads that wrap round the player inside a box and stretch along the wind
    const q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(N * 4), k = new Float32Array(N);
    for (let i = 0; i < N; i++) { s.set([rnd(1), rnd(1), rnd(1), rnd(1)], i * 4); k[i] = i < 210 ? 0 : i < 375 ? 1 : 2; } q.setAttribute('s', new T.InstancedBufferAttribute(s, 4)); q.setAttribute('k', new T.InstancedBufferAttribute(k, 1)); q.instanceCount = N;
    this.u = { off: { value: this.off }, c: { value: V() }, w: wind.uni.w, t: wind.uni.t, amt: { value: 0 }, tint: { value: new T.Color(1, 1, 1) } };
    this.bits = new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: this.u, vertexShader: `attribute vec4 s; attribute float k; uniform vec2 off; uniform vec3 c,w; uniform float t,amt; varying vec2 u; varying float a,vk;
      void main(){ u=position.xy+.5; vk=k; float sp=.65+s.w*.8; vec2 b=vec2(${B}.); vec2 xz=mod(s.xy*b+off*sp-c.xz,b)-b*.5+c.xz; float y=k<.5?.12+s.z*s.z*4.2:k<1.5?.05+s.z*.9:.15+s.z*2.6; y+=sin(t*(1.2+s.w*2.)+s.x*40.)*(k>1.5?.35:.12);
        vec2 d=normalize(w.xz+1e-4); vec3 p=vec3(xz.x,y,xz.y), eye=normalize(cameraPosition-p), along=vec3(d.x,sin(t*2.+s.x*30.)*.06,d.y); vec3 side=normalize(cross(along,eye)); float L=k<.5?.9+s.w*2.4*(.4+amt):k<1.5?.09:.15, W=k<.5?.016+s.x*.022:k<1.5?.05:.1;
        if(k>1.5){ float r=t*(3.+s.w*6.)+s.x*20.; vec3 a1=along*cos(r)+vec3(0,1,0)*sin(r), a2=side; p+=a1*position.x*L+a2*position.y*W; } else p+=along*position.x*L+side*position.y*W;
        float e=length(xz-c.xz)/(b.x*.5), cam=length(cameraPosition-p); a=smoothstep(1.,.65,e)*smoothstep(.8,2.4,cam)*clamp(amt*(k>1.5?1.3:1.1)-s.z*.35,0.,1.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: 'varying vec2 u; varying float a,vk; uniform vec3 tint; void main(){ float e=vk<.5?smoothstep(0.,.45,u.x)*smoothstep(1.,.7,u.x)*smoothstep(.5,.1,abs(u.y-.5)):vk<1.5?smoothstep(.5,.2,length(u-.5)):smoothstep(.5,.38,max(abs(u.x-.5),abs(u.y-.5)*1.2)); vec3 c=vk<.5?vec3(1.,.96,.87):vk<1.5?vec3(.46,.39,.31):vec3(.20,.14,.10); float al=e*a*(vk<.5?.3:vk<1.5?.55:.8); if(al<.01)discard; gl_FragColor=vec4(c*tint,al); }' }));
    this.bits.frustumCulled = false; g.scene.add(this.bits);
    // sand snaking over the flagstones
    this.sand = new T.Mesh(new T.CircleGeometry(34, 48).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: NOISE + 'varying vec2 p; uniform vec2 off; uniform vec3 w,tint; uniform float t,amt; void main(){ vec2 d=normalize(w.xz+1e-4), n=vec2(-d.y,d.x); vec2 q=p-off*1.15; vec2 s=vec2(dot(q,d)*.16,dot(q,n)); s.y+=(ns(q*.22)-.5)*2.6; float a=ns(vec2(s.x,s.y*1.15))*.55+ns(vec2(s.x*2.3+4.,s.y*3.1))*.3+ns(vec2(s.x*5.,s.y*7.5))*.15; float patchy=smoothstep(.28,.62,ns(p*.11-off*.05)); float al=smoothstep(.44,.7,a)*patchy*clamp(amt,0.,1.3)*.4*smoothstep(34.,20.,length(p)); if(al<.006)discard; gl_FragColor=vec4(vec3(.97,.90,.78)*tint,al); }' }));
    this.sand.position.y = .024; this.sand.frustumCulled = false; g.scene.add(this.sand);
  }
  update(dt) {
    const g = this.g, st = g.storm?.level || 0; wind.time += dt; const t = wind.time; // overlapping swells: long lulls, then a hard gust
    const swell = Math.max(0, Math.sin(t * .62) * .62 + Math.sin(t * 1.37 + 1.3) * .42 + Math.sin(t * 2.9) * .14), want = (.36 + swell * 1.05 + st * (.38 + swell * .3)) * CALM; wind.gust = damp(wind.gust, want, 3.2, dt);
    this.a += (Math.sin(t * .13) * .22 + .45 + st * .5 - this.a) * (1 - Math.exp(-.6 * dt)); const f = wind.gust * 1.5; wind.x = Math.cos(this.a) * f; wind.z = Math.sin(this.a) * f; wind.uni.t.value = t; wind.uni.w.value.set(wind.x, 0, wind.z);
    this.off.x += wind.x * 6.8 * dt; this.off.y += wind.z * 6.8 * dt; this.u.amt.value = clamp((wind.gust - .1) * .95, 0, 1.35) * (1 - .85 * (g.rain?.wet || 0)); /* rain lays the dust */ this.u.tint.value.setScalar(lerp(1, .52, st)); this.u.c.value.copy(g.player.pos); audio.wind(wind.gust);
  }
}
