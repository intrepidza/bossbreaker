// Orrun's looks, made light from the king sculpted in Blender (dev/blender/king.py, king_game.py): face, hair, armour, mail, ribs, cloth, sword. ORRUN picks them: 'new' (this file) or 'original' (the first ones, still built in orrun.js). index.html?orrun=original shows the first ones for one visit.
// Looks only. The first king is built exactly as before and then re-dressed here, piece for piece: a saved replay counts his pieces (tape.js, kind), so none is added, taken away or moved. What he has no use for is hidden. His blade is as long as it was, and nothing that hits or is hit reads these shapes.
import * as T from 'three';
import { V, clamp, smooth, lerp } from './rig.js';
import { Stains } from './blood.js';

export const ORRUN = typeof location !== 'undefined' && new URLSearchParams(location.search).get('orrun') === 'original' ? 'original' : 'new';

const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, at = (a, n, norm) => new T.BufferAttribute(a, n, norm), I16 = (s, k) => Float32Array.from(new Int16Array(raw(s)), v => v * k);
const geo = (d, uv = 1 / 400) => { const g = new T.BufferGeometry(); g.setAttribute('position', at(I16(d.p, d.s), 3)); g.setAttribute('normal', at(new Int8Array(raw(d.n)), 3, true)); if (d.uv) g.setAttribute('uv', at(I16(d.uv, uv), 2)); if (d.c?.length) g.setAttribute('color', at(Float32Array.from(new Uint8Array(raw(d.c)), v => ((v / 255 + .055) / 1.055) ** 2.4), d.jaw ? 1 : 3)); if (d.a) g.setAttribute('make', at(new Uint8Array(raw(d.a)), 4, true)); g.setIndex(at(new Uint16Array(raw(d.i)), 1)); return g; };
const picture = async (n, srgb, flip = false) => { const t = await new T.TextureLoader().loadAsync('img/' + n + '.webp'); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.flipY = flip; t.needsUpdate = true; return t; };

// Fetched as the game opens, long before anyone reaches his hall
const load = ORRUN === 'original' || typeof document === 'undefined' ? null : Promise.all([fetch('img/orrun.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), picture('orrun_face', true), picture('orrun_face_n'), picture('orrun_hair', true), picture('orrun_scroll'), picture('orrun_tabard', true), picture('orrun_blade', true), picture('orrun_cloak', true, true), picture('knight_mail', true), picture('knight_mail_n')])
  .then(([J, face, faceN, hair, scroll, tabard, blade, cloak, mail, mailN]) => { for (const t of [face, faceN, hair, tabard, blade, cloak]) t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return kit = { J, face, faceN, hair, scroll, tabard, blade, cloak, mail, mailN }; }).catch(e => { console.warn('The new Orrun could not load; he keeps his first looks.', e); });
let kit = null;

// ---------- how he is drawn ----------
// A soft reflection of the hall, as strong as its sky, so black plate and gold have something to mirror; and the cold light that runs along every edge of him, brighter when the dead kings are with him
const MIRROR = k => `#include <lights_fragment_end>\n#if NUM_HEMI_LIGHTS > 0
  { vec3 r=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix); float k=material.roughness, up=r.y+.12*sin(r.x*5.+r.z*3.), q=(up-.2)/(.16+k*.4), e=.18+.75*smoothstep(-.12-k*.5,.28+k*.5,up)-.38*smoothstep(.3-k*.2,.95+k*.3,up)+.22*exp(-q*q), f=pow(1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.),5.); reflectedLight.indirectSpecular+=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,smoothstep(-.35,.25,r.y))*e*(material.specularColor+(1.-material.specularColor)*f*.35*(1.-k))*${k.toFixed(2)}; }\n#endif`;
const EDGE = k => `#include <emissivemap_fragment>\n { float e_=1.-abs(dot(normalize(normal),normalize(vViewPosition))); totalEmissiveRadiance+=vec3(.42,.52,.70)*pow(e_,2.6)*${k.toFixed(2)}+vec3(.42,.85,.95)*pow(e_,2.5)*.62*spirit; }`;
// make: how much metal, how rough, and what it is: 0 plate, 1 gold, 2 mail, 3 a twisted cord of gold, 4 a border with leaves etched in gold, 5 ruby
function metalMat(spirit) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, side: T.DoubleSide }); m.userData.skin = 'king metal'; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { spirit, kScroll: { value: kit.scroll }, kMail: { value: kit.mail }, kMailN: { value: kit.mailN } }); s.vertexShader = 'attribute vec4 make; attribute vec2 uv; varying vec4 vMk; varying vec2 vQ;\n'.replace('attribute vec2 uv; ', '') + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMk=make; vQ=uv;');
    s.fragmentShader = 'uniform float spirit; uniform sampler2D kScroll,kMail,kMailN; varying vec4 vMk; varying vec2 vQ; float kGold,kKind,kRope;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\nkKind=floor(vMk.z*255./40.+.5); kGold=vMk.x; kRope=1.; { float leaf=texture2D(kScroll,vQ).r; vec3 ring=texture2D(kMail,vQ).rgb; float tw=abs(fract(vQ.x+vQ.y)-.5)*2., far=clamp(fwidth(vQ.x)*2.2,0.,1.);
        if(kKind>1.5&&kKind<2.5) diffuseColor.rgb*=ring*1.5; else if(kKind>2.5&&kKind<3.5){ kRope=mix(smoothstep(0.,.62,tw),.62,far); diffuseColor.rgb*=.16+1.02*kRope; } else if(kKind>3.5&&kKind<4.5){ leaf=smoothstep(.25,.7,leaf)*step(.05,vMk.x); diffuseColor.rgb=mix(diffuseColor.rgb*.45,vec3(.80,.50,.15),leaf); } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(vMk.y,.05,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=kGold*((kKind<.5)?.55:.86);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 mn=texture2D(kMailN,vQ).xyz*2.-1.; if(kKind>1.5&&kKind<2.5){ vec3 q0=dFdx(-vViewPosition), q1=dFdy(-vViewPosition), a=cross(q1,normal), b=cross(normal,q0); vec2 s0=dFdx(vQ), s1=dFdy(vQ); vec3 t=a*s0.x+b*s1.x, w=a*s0.y+b*s1.y; float d=max(dot(t,t),dot(w,w)), k=d==0.?0.:inversesqrt(d); normal=normalize(t*mn.x*k*.8+w*mn.y*k*.8+normal*mn.z); } }`)
      .replace('#include <emissivemap_fragment>', EDGE(.3).replace('pow(e_,2.6)*', 'pow(e_,2.6)*(kKind>1.5&&kKind<3.5?.35:1.)*') + '\nif(kKind>4.5) totalEmissiveRadiance+=diffuseColor.rgb*.35;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif(kKind<.5) material.specularColor*=.5; /* the plate stays black where the light strikes it */').replace('#include <lights_fragment_end>', MIRROR(1.0)); }; return m;
}
function softMat(spirit) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide }); m.userData.skin = 'king soft'; m.onBeforeCompile = s => { s.uniforms.spirit = spirit; s.vertexShader = 'attribute vec4 make; varying float vRo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRo=make.y;'); s.fragmentShader = 'uniform float spirit; varying float vRo;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(vRo,.1,1.);').replace('#include <emissivemap_fragment>', EDGE(0)); }; return m;
}
const glowing = (m, spirit, name, more) => { m.userData.skin = name; m.onBeforeCompile = s => { s.uniforms.spirit = spirit; s.fragmentShader = 'uniform float spirit;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', EDGE(0)); more?.(s); }; return m; };

// ---------- cloth that gives way to his legs ----------
// The mail skirt and the red cloth hang from his belt. Whenever he is drawn, each point of them that would be inside a leg is moved out of it
const COLS = 13, ROWS = 23, off = new Float32Array(COLS * ROWS); // the net the red cloth was cut to
const a = V(), b = V(), c = V(), d = V(), inv = new T.Matrix4(), m4 = new T.Matrix4();
function hang(rig, cloths) {
  const rest = cloths.map(({ m }) => { const g = m.geometry; g.setAttribute('normal', at(new Float32Array(g.attributes.position.array.length), 3)); return g.attributes.position.array.slice(); }), legs = rig.side.flatMap(f => [[f.th, .45, .137, 1], [f.sh, .36, .11, 0]]), ends = legs.map(() => [V(), V()]);
  return () => {
    inv.copy(rig.hips.matrixWorld).invert(); legs.forEach(([o, l], i) => { m4.multiplyMatrices(inv, o.matrixWorld); ends[i][0].setFromMatrixPosition(m4); ends[i][1].set(0, l, 0).applyMatrix4(m4); });
    cloths.forEach(({ m, out, net }, n) => { const p = m.geometry.attributes.position, A = p.array, R = rest[n]; if (net) off.fill(0);
      for (let i = 0; i < A.length; i += 3) { a.set(R[i], R[i + 1], R[i + 2]); for (let it = 0; it < 2; it++) for (let k = 0; k < legs.length; k++) { const [, , r, thigh] = legs[k]; if (!thigh && !net) continue; const [from, to] = ends[k]; b.subVectors(to, from); const t = clamp(c.subVectors(a, from).dot(b) / b.lengthSq(), 0, 1.04); d.copy(from).addScaledVector(b, t); c.subVectors(a, d); const l = c.length(), w = r * (thigh ? lerp(1, .88, t) : 1) + out; if (l >= w) continue;
          if (net) a.z = Math.max(a.z, d.z + Math.sqrt(Math.max(0, w * w - c.x * c.x - c.y * c.y))); /* the cloth in front goes forward, never round */ else { c.y *= .25; c.z += 1e-4; a.copy(d).addScaledVector(c.normalize(), w); } }
        if (net) off[net[i / 3]] = Math.max(off[net[i / 3]], a.z - R[i + 2]); else { A[i] = a.x; A[i + 1] = a.y; A[i + 2] = a.z; } }
      if (net) { // pushed out at one point, it takes its neighbours along: cloth does not fold over a knee like paper
        for (let y = 0; y < ROWS; y++) { const o = y * COLS; for (let x = 1; x < COLS; x++) off[o + x] = Math.max(off[o + x], off[o + x - 1] - .007); for (let x = COLS - 2; x >= 0; x--) off[o + x] = Math.max(off[o + x], off[o + x + 1] - .007); } for (let x = 0; x < COLS; x++) { for (let y = 1; y < ROWS; y++) off[y * COLS + x] = Math.max(off[y * COLS + x], off[(y - 1) * COLS + x] - .006); for (let y = ROWS - 2; y >= 0; y--) off[y * COLS + x] = Math.max(off[y * COLS + x], off[(y + 1) * COLS + x] - .016); }
        for (let i = 0; i < A.length; i += 3) { A[i] = R[i]; A[i + 1] = R[i + 1]; A[i + 2] = R[i + 2] + Math.min(off[net[i / 3]], (net[i / 3] / COLS | 0) * .024); } /* and at the belt it is held */ }
      p.needsUpdate = true; m.geometry.computeVertexNormals(); });
  };
}

// ---------- the change of dress ----------
const JAW = .4, follow = (g, as) => { const p = g.attributes.position, q = new Float32Array(p.count * 3), s = Math.sin(JAW), k = Math.cos(JAW); for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .022, z = p.getZ(i) + .006, w = as(p.getY(i), p.getZ(i), i); q[i * 3 + 1] = (y * k - z * s - y) * w; q[i * 3 + 2] = (y * s + z * k - z) * w; } g.morphAttributes.position = [new T.Float32BufferAttribute(q, 3)]; g.morphTargetsRelative = true; return g; };
function dress(B) {
  const { J } = kit, { rig, spirit } = B, [l, r] = rig.side, metal = metalMat(spirit), soft = softMat(spirit), worn = [], swap = new Map(), kids = o => o.children.filter(m => m.isMesh);
  const put = (m, g, mat, shade = true) => { swap.set(m.geometry, g); g.computeBoundingSphere(); m.geometry = g; if (mat) { m.material = mat; worn.push(m); } m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.castShadow = shade; m.receiveShadow = true; m.updateMorphTargets(); return m; }, hide = (...L) => { for (const m of L) if (m) { swap.set(m.geometry, null); m.visible = false; } };
  const on = (o, j, slots) => { const L = kids(o), [x, y] = slots; if (J.metal[j]) put(L[x], geo(J.metal[j]), metal); if (J.soft[j]) put(L[y], geo(J.soft[j]), soft); return L; };
  { const L = on(rig.chest, 'chest', [0, 1]); hide(L[2]); } const H = on(rig.hips, 'hips', [1]), skirt = put(H[0], geo(J.skirt), metal), tabard = put(H[2], geo(J.tabard, 1 / 30000), glowing(new T.MeshStandardMaterial({ map: kit.tabard, roughness: .86, side: T.DoubleSide }), spirit, 'king cloth'));
  on(rig.neck, 'neck', [9, 0]); on(l.th, 'th0', [0, 1]); hide(kids(l.th)[2]); on(l.sh, 'sh0', [0]); { const L = on(l.ft, 'ft0', [0, 1]); if (!J.soft.ft0) hide(L[1]); } on(r.th, 'th1', [0]); on(r.sh, 'sh1', [0]); { const L = on(r.ft, 'ft1', [0, 1]); if (!J.soft.ft1) hide(L[1]); }
  { const L = kids(l.ua); put(L[L.length - 1], geo(J.metal.ua0), metal); } { const L = on(r.ua, 'ua1', [0]); hide(L[1]); } on(r.fa, 'fa1', [0]); hide(kids(r.hand)[0]); /* his fist is part of the sword it holds */ { const L = kids(B.sword); put(L[1], geo(J.metal.sword), metal); hide(L[2], L[3]); }
  // the blade keeps its own material: the warnings are lit in it
  { const g = geo(J.blade, 1 / 30000), m = B.bladeMesh, k = B.bladeMat, was = k.onBeforeCompile, key = k.customProgramCacheKey.bind(k); g.deleteAttribute('color'); g.deleteAttribute('make'); g.setAttribute('blood', at(new Float32Array(g.attributes.position.count), 1)); put(m, g); k.map = kit.blade; k.color.setHex(0xffffff); k.side = T.DoubleSide; k.onBeforeCompile = (s, R) => { was?.(s, R); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', MIRROR(.8)); }; k.customProgramCacheKey = () => key() + ' king'; k.needsUpdate = true; }
  // head: skull, crown and jaw stay. The face is new, with the flesh of its torn edge; so are neck and hair
  const X = kids(B.head), [face, , , lids] = X, locks = X.find(m => m.material.defines && 'LOCKS' in m.material.defines), F = J.face, g = geo(F, 1 / 30000), up = new Uint8Array(raw(F.up)); follow(g, (y, z, i) => lerp(smooth(clamp((-.04 - y) / .05)), up[i] ? 0 : 1, smooth(clamp((z - .04) / .014))) * smooth(clamp((y + .165) / .05)));
  put(face, g, glowing(new T.MeshStandardMaterial({ map: kit.face, normalMap: kit.faceN, normalMapType: T.ObjectSpaceNormalMap, roughness: .55, side: T.DoubleSide }), spirit, 'king face')); { const q = new T.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) q.setAttribute(n, g.attributes[n]); q.morphAttributes.position = g.morphAttributes.position; q.morphTargetsRelative = true; q.setIndex(at(new Uint16Array(raw(F.raw)), 1)); put(lids, q, glowing(new T.MeshStandardMaterial({ color: 0x4f0f0a, roughness: .32, side: T.DoubleSide }), spirit, 'king wound')); }
  { const h = geo(J.hair, 1 / 30000), k = h.attributes.color, n = k.count, C = new Float32Array(n * 3), tone = new Uint8Array(raw(J.hair.c)), jaw = new Uint8Array(raw(J.hair.jaw)); for (let i = 0; i < n; i++) C.fill(tone[i] / 255, i * 3, i * 3 + 3); h.setAttribute('color', at(C, 3)); follow(h, (y, z, i) => jaw[i] / 255);
    const M = new T.MeshStandardMaterial({ map: kit.hair, vertexColors: true, roughness: .62, side: T.DoubleSide, alphaTest: .34 }); glowing(M, spirit, 'king hair', s => { s.uniforms.drift = B.drift; s.vertexShader = 'uniform vec3 drift;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; { float d=clamp((-.12-position.y)/.45,0.,1.); transformed.xz+=drift.xz*d*d*.3+vec2(sin(drift.y*1.7+position.x*22.),cos(drift.y*1.3+position.z*19.))*.012*d; }'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }); put(locks, h, M); }
  B.head.traverse(m => { if (m.isMesh && m.material !== B.ember) m.receiveShadow = true; }); // the skull took no shadow before, and shone like a lamp in the dark of the hall
  // and the half of it that lies under his face is not drawn at all
  { let big = null; B.skull.traverse(m => { if (m.isMesh && m.visible && m.geometry.index && !worn.includes(m) && m.material.roughness === .68 && (big?.geometry.index.count || 0) < m.geometry.index.count) big = m; }); if (big) { const q = big.geometry, x = q.attributes.position, I = q.index.array, keep = [], h = new T.BufferGeometry(); for (let i = 0; i < I.length; i += 3) if (Math.max(x.getX(I[i]), x.getX(I[i + 1]), x.getX(I[i + 2])) > -.019) keep.push(I[i], I[i + 1], I[i + 2]); for (const n in q.attributes) h.setAttribute(n, q.attributes[n]); h.setIndex(keep); h.computeBoundingSphere(); swap.set(q, h); big.geometry = h; } }
  const speak = B.speak; B.speak = k => { speak(k); lids.morphTargetInfluences[0] = k; };
  // cloak: his own cloth with its tears and ermine, in old velvet with gold at the hem
  { const k = B.cape.mesh.material; k.map = kit.cloak; k.color.setHex(0xffffff); k.roughness = .9; k.needsUpdate = true; B.cape.trim.material.color.setRGB(1.5, 1.45, 1.36); }
  // blood lands on what is new as it did on what was there
  const kept = B.stains.m.filter(q => q.m.visible && !worn.includes(q.m)); B.stains.m = [...kept, ...new Stains(worn).m];
  const fall = hang(rig, [{ m: skirt, out: .006 }, { m: tabard, out: .014, net: Array.from({ length: tabard.geometry.attributes.uv.count }, (_, i) => Math.round(tabard.geometry.attributes.uv.getY(i) * (ROWS - 1)) * COLS + Math.round(tabard.geometry.attributes.uv.getX(i) * (COLS - 1))) }]), girdle = B.girdle; B.girdle = () => { girdle(); fall(); };
  // the doubles his attacks leave behind were made from the first king
  for (const E of B.echo ? [B.echo, ...B.echo.sides] : []) E.stage.traverse(m => { if (!m.isMesh || !swap.has(m.geometry)) return; const q = swap.get(m.geometry); if (!q) m.visible = false; else { const same = q.attributes.position === m.geometry.attributes.position; m.geometry = q; m.updateMorphTargets(); if (!same) { m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); } } });
}

// Called as he is built, before his doubles are made and before tape.js numbers his parts. If the files are still on their way he starts as he was, and changes when nobody is fighting him
export function enthrone(B, g) {
  if (ORRUN === 'original') return; if (kit) { dress(B); return; }
  load?.then(k => { if (!k) return; if (g.mode === 'title' || g.boss !== B) dress(B); else { const was = B.reset; B.reset = function (...q) { delete B.reset; dress(B); return was.apply(this, q); }; } });
}
