// The looks of the jousting ghost, made light from the knight and horse sculpted in Blender (dev/blender/joust_game.py). RIDER picks them: 'new' (this file) or 'original' (the first one, still built in joust.js). index.html?rider=original shows the first one for one visit.
// Looks only. Where he rides, when he can be dodged and what he hurts are still decided in joust.js, so saved replays play as before. Until the files have come, or if they never do, the first ghost is drawn.
// Drawn in two layers, like the kings in spectres.js: what is nearly solid (horse, steel, lance) hides what is behind it, then the veil of cloth and hair is laid over. Every cloth and hair has two shapes, hanging and at a gallop, and goes from one to the other with his speed.
import * as T from 'three';
import { clamp, lerp, smooth } from './rig.js';
import { NOISE } from './shades.js';
import { GLOW } from './light.js';

export const RIDER = typeof location !== 'undefined' && new URLSearchParams(location.search).get('rider') === 'original' ? 'original' : 'new';
const BONES = 20, TAU = Math.PI * 2, D = Math.PI / 180, raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
let R = null, files = null; export const ready = r => { R = r; }; // what draws him, so he can be made ready before he first rides in
const picture = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new T.Texture(i); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; ok(t); }; i.onerror = () => no(new Error(n)); i.src = `img/${n}.webp`; });
const load = () => files ||= Promise.all([fetch('img/champion.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), picture('champion_n'), picture('champion_m')]);

const BEND = `attribute vec4 bone, kin; attribute vec2 net; uniform mat4 B[${BONES}]; uniform float t,run; varying vec3 P,E; varying vec2 U; varying vec4 K; mat4 bend(){ float a=bone.z/255., b=bone.w/255.; return B[0]*(1.-a-b)+B[int(bone.x+.5)]*a+B[int(bone.y+.5)]*b; }\n`;
const COLD = `uniform float t,show,hot; varying vec3 P,E; varying vec2 U; varying vec4 K; const vec3 LO=vec3(.30,.43,.51), HI=vec3(.90,.98,1.), SKY=vec3(.24,.88,.40); vec3 born(vec3 c, float z){ return c+vec3(.5,.9,1.)*smoothstep(show*1.25-.26,show*1.25-.12,z)*step(show,.98); }\n`; // born: the bright edge as he forms and as he fades
const SOLID = [BEND + 'varying vec3 X,Y,Z; void main(){ mat4 M=bend(); vec4 m=modelViewMatrix*(M*vec4(position,1.)); mat3 N=normalMatrix*mat3(M); X=N[0]; Y=N[1]; Z=N[2]; P=position; E=-m.xyz; U=net; K=kin; gl_Position=projectionMatrix*m; }',
  NOISE + COLD + `varying vec3 X,Y,Z; uniform sampler2D facing,made; void main(){ float z=n3(P*5.+vec3(0.,-t*.8,0.)); if(z>show*1.25-.12) discard; vec3 q=texture2D(facing,U).xyz*2.-1., w=texture2D(made,U).rgb, n=normalize(X*q.x+Y*q.y+Z*q.z), v=normalize(E); float kind=floor(K.x+.5), rim=1.-abs(dot(n,v)), day=.5+.5*dot(n,normalize(SKY)), ao=w.g, grain=n3(P*vec3(17.,17.,17.))-.5, sp=max(dot(reflect(-v,n),normalize(vec3(.3,.8,.5))),0.); vec3 c; float al=.96;
    if(kind<.5){ c=mix(LO*.36,mix(HI,LO,.38),day*day)*(1.+.28*grain); c=mix(vec3(.03,.07,.10),c,.18+.82*ao); c+=HI*(.66*pow(rim,2.3)*(.35+.65*ao)+.10*pow(sp,10.)); float low=K.y/255.; al=.74+.24*rim-.34*low*smoothstep(.30,.75,n3(P*9.+vec3(0.,-t*1.2,0.))+low*.4); }
    else if(kind<1.5){ float d2=day*day; c=mix(vec3(.07,.12,.16),vec3(.60,.72,.79),d2)*(1.+.35*grain)+vec3(.62,.70,.74)*pow(sp,22.)*.9+vec3(.16,.20,.22)*pow(sp,4.); vec3 gold=mix(vec3(.30,.24,.13),vec3(.97,.87,.62),d2)+vec3(.40,.36,.26)*pow(sp,12.); c=mix(c,gold,smoothstep(.25,.65,w.r)); c=mix(vec3(.02,.05,.07),c,.22+.78*ao); c+=HI*.55*pow(rim,2.4); al=.88+.10*rim; }
    else if(kind<2.5) c=mix(vec3(.05,.08,.11),vec3(.24,.32,.38),day)+HI*.35*pow(rim,2.);
    else { float lit=day*day, r=pow(rim,1.5); c=(mix(LO*.5,HI*.92,lit)+HI*.3*r)*(.35+.65*ao); c=mix(c,vec3(1.7,.20,.09)*(.30+.55*lit+.55*r)*(.62+.5*ao),hot); al=.97; } /* the whole lance turns red: it cannot be blocked */
    c=mix(c,vec3(.008,.012,.018),smoothstep(.25,.7,w.b)); gl_FragColor=vec4(born(c,z),al); }`];
const VEIL = [BEND + 'attribute vec3 facing,far_,facing2; varying vec3 N; void main(){ float fly=clamp(run,0.,1.), v=net.y, w=v*v*(kin.x>1.5?.55:.75); vec3 q=mix(position,far_,fly); q.x+=w*(.05+.06*run)*sin(q.y*6.+q.z*4.+t*(5.+4.*run)); q.y+=w*(.03+.06*run)*sin(q.z*5.-t*(4.+6.*run)+q.x*3.); q.z+=w*.05*sin(q.y*5.+t*3.)*(1.-fly); mat4 M=bend(); vec4 m=modelViewMatrix*(M*vec4(q,1.)); N=normalMatrix*(mat3(M)*mix(facing,facing2,fly)); P=q; E=-m.xyz; U=net*vec2(2.,1.); K=kin; gl_Position=projectionMatrix*m; }',
  NOISE + COLD + `varying vec3 N; float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); } float fine(vec2 p){ return mix(n2(p),.5,smoothstep(.35,1.1,fwidth(p.x))); }
    float band(float x, float a, float b){ float s=max(fwidth(x),.0015); return smoothstep(a-s,a+s,x)*smoothstep(b+s,b-s,x); }
    void main(){ float z=n3(P*5.+vec3(0.,-t*.8,0.)); if(z>show*1.25-.12) discard; vec3 n=normalize(N), v=normalize(E); float kind=floor(K.x+.5), rim=1.-abs(dot(n,v)), al; vec3 c;
      if(kind>1.5){ float s=fine(vec2(U.x*46.,U.y*1.8))*.7+fine(vec2(U.x*120.,U.y*2.6))*.3; al=smoothstep(.10+.45*U.y,.70+.30*U.y,s+.20)*(1.-U.y*U.y)*.70; c=mix(LO*.75,HI,.10+.52*s+.15*rim); }
      else { float cape=step(.5,kind), th=fine(vec2(U.x*110.,U.y*3.4)), big=n2(vec2(U.x*24.+7.,U.y*2.4)), wear=n2(vec2(U.x*46.+3.,U.y*15.))+.12*(1.-step(.5,kind)), rag=big*.55+th*.45, cut_=smoothstep(mix(.60,.30,cape),1.03,U.y)*.76, r=pow(rim,1.6), orn=0.; 
        if(cape<.5){ float e=min(U.x,1.-U.x), dx=abs(e-.17), dy=abs(U.y-.43), dia=abs(fract(U.x*44.)-.5)*2.+abs(U.y-.665)*40.; orn=band(U.y,.640,.690)*(1.-.75*smoothstep(.62,.50,dia)*smoothstep(.030,.012,fwidth(U.x)*2.))+band(U.y,.618,.627)+band(U.y,.703,.712); orn=max(orn,max(band(dx,-1.,.0110+.010*smoothstep(.045,.085,dy))*band(dy,-1.,.090),band(dy,-1.,.0148+.014*smoothstep(.032,.062,dx))*band(dx,-1.,.066))); orn=max(orn,band(e,.006,.017)*step(U.y,.63)); }
        al=mix(.24,.17,cape)+.62*r+.34*(th-.42); al=max(al,orn*.66); al*=smoothstep(cut_-.02,cut_+.16,rag)*smoothstep(.20,.27,wear+(1.-U.y)*.16)*(1.-.45*smoothstep(.70,1.,U.y)); c=mix(LO,HI,clamp(r*1.1+.35*(th-.4),0.,1.)); c=mix(c,vec3(.98,.86,.58),orn*.85); }
      al=clamp(al,0.,1.); if(al<.012) discard; gl_FragColor=vec4(born(c,z),al); }`];

const m1 = new T.Matrix4(), m2 = new T.Matrix4(), p = new T.Vector3(), X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1);
// turn about a point: o = from × (turned by a round the axis, about c)
const about = (o, from, c, a, axis = X, b = 0) => { m1.makeTranslation(c[0], c[1], c[2]); if (b) m1.multiply(m2.makeRotationAxis(Z, b)); m1.multiply(m2.makeRotationAxis(axis, a)); m1.multiply(m2.makeTranslation(-c[0], -c[1], -c[2])); return o.multiplyMatrices(from, m1); };
const mix4 = (A, B, k) => A.map((v, i) => lerp(v, B[i], k));
// how a leg goes, each bone's angle in degrees, forward from straight down: standing, rearing (he tips back himself, so these are seen from him), and through a stride
const STAND = [[-58, 4, 0, 28], [30, -42, 2, 26]], REAR = [[[-28, 40, -52, -96], [-40, 16, -92, -128]], [[14, -70, -36, -6], [6, -76, -31, -2]]];
const STRIDE = [q => { const f = Math.sin(q), lift = Math.max(0, Math.cos(q + .25)), down = Math.max(0, -Math.cos(q)); const a = 8 + 46 * f + 16 * lift, c = a - 3 - 104 * lift * lift; return [-48 + 13 * f, a, c, c + 26 * down - 34 * lift]; }, q => { const f = Math.sin(q), lift = Math.max(0, Math.cos(q + .25)), down = Math.max(0, -Math.cos(q)); const a = -40 + 27 * f - 8 * lift, c = -8 + 36 * f - 40 * lift; return [20 + 21 * f + 10 * lift, a, c, c + 22 * down - 36 * lift]; }];

// J: the joust (joust.js). Once the files are here he is drawn in place of the first ghost
export async function mount(J) {
  if (RIDER === 'original' || typeof document === 'undefined') return; let d, facing, made; try { [d, facing, made] = await load(); } catch (e) { files = null; console.warn('The new jousting ghost could not load; the first one stays.', e); return; }
  const A = (s, Type, n, norm = false) => new T.BufferAttribute(new Type(raw(s)), n, norm), at = s => new T.BufferAttribute(Float32Array.from(new Int16Array(raw(s)), v => v / 8000), 3), B = Array.from({ length: BONES }, () => new T.Matrix4()), uniforms = { ...J.u, B: { value: B } };
  const geo = s => { const g = new T.BufferGeometry(); g.setAttribute('position', at(s.p)); g.setAttribute('net', A(s.uv, Uint16Array, 2, true)); g.setAttribute('bone', A(s.b, Uint8Array, 4)); g.setAttribute('kin', A(s.k, Uint8Array, 4)); g.setIndex(A(s.i, Uint16Array, 1)); return g; };
  const solid = geo(d.solid), veil = geo(d.veil), V = d.veil; veil.setAttribute('facing', A(V.n, Int8Array, 3, true)); veil.setAttribute('far_', at(V.q)); veil.setAttribute('facing2', A(V.m, Int8Array, 3, true));
  // own: how much of a light he counts as for the glow (light.js reads it from the alpha of the picture): all of it for the lance, little for the rest, or he would burn white
  const mat = ([vertexShader, fragmentShader], depthWrite, own, more) => new T.ShaderMaterial({ transparent: true, depthWrite, side: T.DoubleSide, forceSinglePass: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ConstantAlphaFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, blendAlpha: GLOW ? own : 1 /* without the glow nothing fills the alpha in again, and the page would shine through him */, uniforms: { ...uniforms, ...more }, vertexShader, fragmentShader }), look = new T.Group();
  const tex = { facing: { value: facing }, made: { value: made } }, I = solid.index.array, K = solid.attributes.kin, red = [], pale = []; for (let i = 0; i < I.length; i += 3) (K.getX(I[i]) > 2 ? red : pale).push(I[i], I[i + 1], I[i + 2]); I.set([...pale, ...red]); solid.addGroup(0, pale.length, 0); solid.addGroup(pale.length, red.length, 1);
  [[solid, [mat(SOLID, true, .15, tex), mat(SOLID, true, 1, tex)]], [veil, mat(VEIL, false, .32)]].forEach(([g, m], i) => { const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 4 + i * .1; look.add(q); });
  const show = () => { J.root.add(look); J.body.visible = false; J.look = { root: look, B, pose: up => pose(J, d, B, up) }; J.look.pose(0); };
  if (R) { R.initTexture(facing); R.initTexture(made); const s = new T.Scene(); s.add(look); const cam = new T.PerspectiveCamera(); await R.compileAsync(s, cam, J.g.scene).catch(() => { }); } show();
}
const SOLE = .078;
// rear: how far he is up on his hind legs, 0 to 1 (joust.js)
function pose(J, d, B, rear) {
  const t = J.t, run = clamp(J.v / 9), w = J.ran / 3.5 * TAU, [body, neck, man, lance] = B; const pitch = -.62 * rear + .070 * run * Math.sin(w + 1), lean = .22 * rear - .16 * (1 - rear) * (1 - run) + run * (.05 + .05 * Math.sin(w + 2.2)), couch = smooth(clamp((t - .7) / .55)), breath = Math.sin(t * 5) * .02 * (1 - run);
  m2.identity(); about(body, m2.clone(), d.hip, pitch); about(neck, body, d.neck, .16 * rear - .05 * run * Math.sin(w + .2) + .07 * run + breath); about(man, body, d.seat, lean); man.multiply(m1.makeTranslation(0, .018 * run * Math.sin(w + 2.6), 0)); about(lance, man, d.grip, lerp(-1.36, .02, couch) - (pitch + lean) * (1 - .12 * run), X, .17 * (1 - couch));
  let low = 9; d.legs.forEach((L, j) => { const g = J.legs.find(l => !!l.back === !!L.back && Math.sign(l.up.position.x) === Math.sign(L.j[0][0])), k = L.back, stamp = Math.sin(t * 9 + g.o * 2) * (k ? 0 : rear), still = mix4(STAND[k], REAR[k][g.o % 3 > .2 ? 1 : 0], rear), go = STRIDE[k](w + g.o), rest = d.rest[k]; let from = body, was = 0;
    for (let i = 0; i < 4; i++) { const a = lerp(still[i], go[i], run) + stamp * [4, 7, 12, 14][i] - rest[i]; about(B[4 + 4 * j + i], from, L.j[i], -(a - was) * D); from = B[4 + 4 * j + i]; was = a; } p.fromArray(L.j[4]).applyMatrix4(from); low = Math.min(low, p.y - SOLE); });
  const rise = lerp(-low, Math.max(-low, .02) + .05 * Math.max(0, Math.sin(w + .4)), run); m1.makeTranslation(0, rise, 0); for (const b of B) b.premultiply(m1); // his lowest hoof on the floor, never through it
}
