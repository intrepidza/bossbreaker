// The looks of Orrun's dead, made light from the ghosts sculpted in Blender (dev/blender/ghosts_game.py): three different kings and one hooded soul. GHOSTS picks them: 'new' (this file) or 'original' (the first ones, still built in shades.js). index.html?ghosts=original shows the first ones for one visit.
// Looks only. Where each ghost flies, when it comes and what it hurts are still decided in kings.js and shades.js, so saved replays play as before. Until the file has come, or if it never does, the first ghosts are drawn.
// Each is drawn in two layers: what is nearly solid (face, hands, gold) hides what is behind it, then the veil of cloth and hair is laid over.
import * as T from 'three';

export const GHOSTS = typeof location !== 'undefined' && new URLSearchParams(location.search).get('ghosts') === 'original' ? 'original' : 'new';
const waiting = []; let shapes = null, ahead = () => { };
const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const geo = d => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(raw(d.p)), v => v / 10000), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(raw(d.n)), 3, true)); g.setAttribute('look', new T.BufferAttribute(new Uint8Array(raw(d.a)), 4)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(raw(d.uv)), 2, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(raw(d.i)), 1)); return g; };

// ---------- how they are drawn ----------
// look: how light (0 is a hole), how solid, how much it turns with the head, and what it is made of: 0 flesh, 1 gold, 2 cloth, 3 hair, 4 the hood
const PAINT = `vec4 paint(float fade, float green, float t, float thin, float near){ vec3 n=normalize(vN), v=normalize(vV); float kind=floor(Lk.w+.5), f=abs(dot(n,v)), rim=1.-f; vec3 lo=mix(vec3(.30,.43,.51),vec3(.13,.42,.30),green), hi=mix(vec3(.90,.98,1.),vec3(.62,1.,.78),green), c; float al;
  float mist=n3(vP*vec3(8.,8.,4.)+vec3(0.,0.,t*4.)), gone=smoothstep(1.-fade-.12,1.-fade+.16,mist+.12);
  if(kind<1.5){ float day=.5+.5*dot(n,normalize(vec3(.25,.85,.35))), r=rim*rim*rim; c=mix(lo*.62,mix(hi,lo,.10),day*.95); if(kind>.5) c=mix(vec3(.34,.25,.10),vec3(1.,.86,.52),day*day)+vec3(.35,.32,.25)*pow(max(dot(reflect(-v,n),normalize(vec3(.3,.8,.5))),0.),12.); c=mix(c,hi,r*.75); c=mix(vec3(.010,.014,.022),c,smoothstep(.0,.95,Lk.x)); al=.97*smoothstep(.05,.8,Lk.y+(mist-.5)*.35); }
  else if(kind>2.5&&kind<3.5){ float s=fine(vec2(vU.x*46.,vU.y*1.8))*.7+fine(vec2(vU.x*120.,vU.y*2.6))*.3; al=smoothstep(.10+.45*vU.y,.70+.30*vU.y,s+.18)*(1.-vU.y*vU.y)*.62; c=mix(lo*.75,hi,.08+.50*s+.15*rim); }
  else { float th=fine(vec2(vU.x*70.,vU.y*2.6)), big=n2(vec2(vU.x*22.+7.,vU.y*2.2)), wear=n2(vec2(vU.x*40.+3.,vU.y*11.)), rag=big*.55+th*.45, cut_=smoothstep(.22,1.02,vU.y)*.74, r=pow(rim,1.6); al=.15+.68*r+.30*(th-.42); if(kind>3.5) al=max(al,(1.-smoothstep(.24,.42,vU.y))*(.50+.45*r)); al*=smoothstep(cut_-.02,cut_+.20,rag)*smoothstep(.20,.28,wear+(1.-vU.y)*.2)*(1.-.5*smoothstep(.45,1.,vU.y)); al*=Lk.y; c=mix(lo,hi,clamp(r*1.1+.35*(th-.4),0.,1.)); }
  return vec4(c,clamp(al,0.,1.)*gone*near*(kind<1.5?min(1.,thin*1.4):thin)); }\n`;
const NOISE2 = 'float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); } float fine(vec2 p){ return mix(n2(p),.5,smoothstep(.35,1.1,fwidth(p.x))); }\n' /* threads too thin to draw from afar melt together instead of flickering */;
const VARY = 'varying vec3 vN,vV,vP; varying vec4 Lk; varying vec2 vU;';
const NOD = 'vec3 nod(vec3 q, float a, float w){ a*=w; float c=cos(a), s=sin(a); q-=vec3(0.,.02,.33); q.yz=vec2(c*q.y-s*q.z, s*q.y+c*q.z); return q+vec3(0.,.02,.33); } vec3 nodn(vec3 n, float a, float w){ a*=w; float c=cos(a), s=sin(a); return vec3(n.x, c*n.y-s*n.z, s*n.y+c*n.z); }\n';
// The first ghosts' own vertex program, with the new shape fed into it. tilt: how far the ghost is tipped back, so his head can stay level
const vertex = (src, tilt) => { let s = src.replace(/attribute vec3 color;/, 'attribute vec4 look; attribute vec2 uv_;').replace(/varying vec3 vN,vV,vP;/, VARY).replace(/varying vec2 k;/, ''); s = s.replace(/k=color\.rg;/, 'Lk=vec4(look.xyz/255.,look.w); vU=uv_*vec2(2.,1.);').replace(/\bnormal\.(?=[xyz])/g, 'nq.').replace(/([ ,])q=position;/, tilt ? `$1q=nod(position,${tilt},look.z/255.), nq=nodn(normal,${tilt},look.z/255.);` : '$1q=position, nq=normal;'); return s.replace('void main()', NOD + 'void main()'); };

// m: a mesh of the first ghosts, many at once. kind: 'king' or 'soul'. o: {fade, green, thin}: words of the fragment program; o.near: how close to the eye they fade; o.tilt; o.vary: anything more it is handed
export function haunt(m, kind, noise, o) { if (GHOSTS === 'original') return; const job = () => dress(m, kind, noise, o); if (shapes) job(); else waiting.push(job); }
function dress(m, kind, noise, o) {
  const old = m.geometry, mat = m.material, many = Object.entries(old.attributes).filter(([, a]) => a.isInstancedBufferAttribute), kinds = kind === 'king' ? shapes.kings : [shapes.soul], N = kinds.length, count = old.instanceCount;
  // three kings share one list of places: the first takes places 0 and 3, the second 1 and 4, the third 2 and 5
  const lists = many.map(([name, a]) => { if (N === 1) return [name, () => a]; const b = new T.InstancedInterleavedBuffer(a.array, a.itemSize * N, 1); b.setUsage(T.DynamicDrawUsage); Object.defineProperty(a, 'needsUpdate', { set(v) { if (v) b.needsUpdate = true; } }); return [name, i => new T.InterleavedBufferAttribute(b, a.itemSize, i * a.itemSize)]; });
  const vs = vertex(mat.vertexShader, o.tilt), fs = solid => noise + NOISE2 + `uniform float t; ${VARY} ${o.vary || ''}\n` + PAINT + `void main(){ ${solid ? 'if(!gl_FrontFacing) discard;' : ''} float d=length(vV); vec4 q=paint(${o.fade},${o.green},t,${o.thin},smoothstep(.5,${o.near},d)); if(q.a<.012) discard; gl_FragColor=q; }`;
  const paint = [true, false].map(solid => new T.ShaderMaterial({ transparent: true, depthWrite: solid, side: T.DoubleSide, uniforms: mat.uniforms, vertexShader: vs, fragmentShader: fs(solid) })), made = [], put = [];
  kinds.forEach((K, i) => ['solid', 'veil'].forEach((layer, j) => { const g = new T.InstancedBufferGeometry(), s = K[layer]; g.setIndex(s.index); for (const n in s.attributes) g.setAttribute(n === 'uv' ? 'uv_' : n, s.attributes[n]); for (const [n, f] of lists) g.setAttribute(n, f(i)); g.instanceCount = Math.ceil((count - i) / N); const q = new T.Mesh(g, paint[j]); q.frustumCulled = false; q.renderOrder = m.renderOrder + j * .1; put.push(q); made.push(g); }));
  const none = new T.BufferGeometry(); none.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3)); none.setDrawRange(0, 0); m.geometry = none; mat.visible = false; /* the first shape is truly not drawn: even empty, it would hand its missing colour to the knight's axe, and white cracks would show on it */ m.add(...put); old.dispose(); m.userData.lists = Object.fromEntries(many);
  ahead(m); none.addEventListener('dispose', () => { for (const g of made) g.dispose(); for (const p of paint) p.dispose(); });
}
// g: the game; R: what draws it, so each kind is made ready as soon as it is dressed and none begins with a hitch
export async function wakeDead(g, R) {
  if (GHOSTS === 'original') return; let J; try { J = await fetch('img/ghosts.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); } catch (e) { console.warn('The new ghosts could not load; the first ones stay.', e); return; }
  const both = d => ({ solid: geo(d.solid), veil: geo(d.veil) }); ahead = m => { R?.compileAsync(m, g.cam, g.scene).catch(() => { }); }; shapes = { kings: J.kings.map(both), soul: both(J.soul) }; while (waiting.length) waiting.pop()(); // any made later (the souls let loose at his end) are dressed as they are made
}
