// How the fights are lit beyond their lamps: an edge of light round the boss, metal that reflects the arena it stands in, and glow on whatever burns.
// LIGHT picks it: 'new' (this file) or 'original' (nothing here runs). index.html?light=new or ?light=original shows either for one visit.
// Looks only, and worked out between frames, never inside a step of the fight, so saved replays play as before.
import * as T from 'three';

export const LIGHT = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('light')) || 'new';
// rim: strength of the edge (none for Skarn: he stands out in daylight, and every hair of his fur would count as an edge; little for Orrun: js/majesty.js gives him a cold edge of his own); shine: how strongly metal reflects; glow: how much light spills, gain: how much more of it from small bright things than from warnings on the floor, from: how bright a thing must be to spill any, pale: how much of that colourless things keep
const LOOK = {
  yard: { rim: 0, shine: .55, glow: 1.3, gain: 2, from: .88, pale: .03, tint: [.62, .74, 1] },
  crypt: { rim: .4, shine: 1.1, glow: 1.7, gain: 1.75, from: .7, pale: .2, tint: [.55, .72, .95] },
  hall: { rim: .3, shine: 1.1, glow: 1.7, gain: 2.6, from: .7, pale: .2, tint: [.62, .74, .95] },
};
const SIDE = 128; // size of each side of the picture that metal reflects
const HIM = 1; // the mark the knight leaves wherever he can be seen
const WARN = 5; // the layer the orange and red warnings are also put on, so they can be given a glow of their own

export const GLOW = LIGHT === 'new' && !matchMedia('(pointer: coarse)').matches; // phones and tablets do without the glow
// Only what gives off light may glow: sunlit gold would look like an orange warning. So solid things write how much light they make themselves into the alpha of the picture, which nothing else uses; seal() fills it in again afterwards.
if (GLOW) { const S = T.ShaderLib.physical; S.fragmentShader = S.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#ifdef OPAQUE\ngl_FragColor.a=smoothstep(.25,.9,max(totalEmissiveRadiance.r,max(totalEmissiveRadiance.g,totalEmissiveRadiance.b)));\n#endif'); }

// from a colour on the screen back to the light it stood for: three's ACES film curve, backwards
const UNTONE = `varying vec2 u; uniform sampler2D t; uniform float e; void main(){ vec3 c=texture2D(t,u).rgb; c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));
  c=clamp(inverse(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602))*c,0.,.97); vec3 A=1.-.983729*c, B=.0245786-.4329510*c, C=-(.000090537+.238081*c); c=(-B+sqrt(B*B-4.*A*C))/(2.*A);
  gl_FragColor=vec4(max(vec3(0.),inverse(mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777))*c*.6/e),1.); }`;

export class Light {
  constructor(g, renderer, scene, cam, arena) {
    Object.assign(this, { g, r: renderer, scene, cam, arena, maps: {}, metals: [], next: 0, on: LIGHT === 'new', edge: { k: { value: 0 }, c: { value: new T.Color() } } });
    this.glow = GLOW; if (this.on) { this.blank = this.map = this.soften(new T.WebGLCubeRenderTarget(SIDE, { type: T.HalfFloatType })); this.gather(); this.polish(); } // Skarn's ring is made ready with the rest of the page
  }
  // ---------- the edge of light ----------
  rim(root) {
    const E = this.edge; root.traverse(o => { for (const m of o.isMesh ? [o.material].flat() : []) {
      if (!m.isMeshStandardMaterial || m.userData.rim || (this.g.who || 'skarn') === 'skarn') continue; m.userData.rim = true; const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
      // three names a material's shader after the text of onBeforeCompile unless told otherwise, so keep the name it had
      const name = Object.hasOwn(m, 'customProgramCacheKey') ? key : () => prev.toString(); m.customProgramCacheKey = () => name() + ' rim';
      m.onBeforeCompile = (s, r) => { prev.call(m, s, r); s.uniforms.rimK = E.k; s.uniforms.rimC = E.c; s.fragmentShader = 'uniform float rimK; uniform vec3 rimC;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ float e=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6), up=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz); outgoingLight+=rimC*rimK*e*(.25+.75*smoothstep(-.35,.7,up)); }\n#include <opaque_fragment>`); };
      m.needsUpdate = true;
    } });
  }
  // ---------- reflections: a picture of the arena all round its middle, taken once, without anyone in it ----------
  picture(place) {
    const { r, scene, g } = this, sea = place === 'crypt' && g.boss.crypt?.sea, wet = sea?.on, hid = scene.children.filter(o => o.visible && !o.isLight && this.people.has(o)); for (const o of hid) o.visible = false; if (wet) sea.set(false);
    // Drawn on the screen itself, a side at a time, and copied from there before the real frame covers it. Drawn anywhere else, every shader in the arena would have to be made a second time, which took three seconds or more.
    const rt = new T.WebGLCubeRenderTarget(SIDE, { type: T.HalfFloatType }), eye = new T.CubeCamera(.1, 200, rt), auto = r.shadowMap.autoUpdate, port = r.getViewport(new T.Vector4()), side = new T.FramebufferTexture(SIDE, SIDE), k = SIDE / r.getPixelRatio();
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { t: { value: side }, e: { value: r.toneMappingExposure } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: UNTONE })), flat = new T.Scene(), still = new T.Camera(); quad.frustumCulled = false; flat.add(quad);
    eye.position.set(0, 1.7, 0); eye.coordinateSystem = r.coordinateSystem; eye.updateCoordinateSystem(); eye.updateMatrixWorld(true); r.shadowMap.autoUpdate = false;
    eye.children.forEach((c, i) => { r.setRenderTarget(null); r.setViewport(0, 0, k, k); r.render(scene, c); r.copyFramebufferToTexture(new T.Vector2(), side); r.setRenderTarget(rt, i); r.render(flat, still); });
    r.setRenderTarget(null); r.setViewport(port); r.shadowMap.autoUpdate = auto; side.dispose(); quad.geometry.dispose(); quad.material.dispose(); for (const o of hid) o.visible = true; if (wet) sea.set(true); return this.soften(rt);
  }
  soften(rt) { const p = new T.PMREMGenerator(this.r), t = p.fromCubemap(rt.texture).texture; p.dispose(); rt.dispose(); return t; } // blurred by degrees, for metal from polished to dull
  polish() { for (const m of this.metals) if (m.envMap !== this.map) m.envMap = this.map; }
  // every shader the arena is about to need, asked for at once, so the graphics driver can make them side by side. Drawing asks for them one by one and waits for each
  ready() {
    const { r, scene, cam, g } = this, sea = g.boss.crypt?.sea; scene.traverse = scene.traverseVisible; /* only what is in this arena */
    try { r.compile(scene, cam); if (g.place === 'crypt' && sea?.on) { r.setRenderTarget(sea.rt); r.compile(scene, cam); } } finally { delete scene.traverse; r.setRenderTarget(null); }
  }
  // light laid over the picture (flames, sunbeams) also has to say how much of a light it is: a flame is, the faint beam of sun through a window is not. Its colour comes out exactly as before
  sheer(m) {
    if (!GLOW || m.blending !== T.AdditiveBlending || m.userData.sheer || m.isSpriteMaterial) return; m.userData.sheer = true; const own = m.isShaderMaterial, at = own ? m.fragmentShader.lastIndexOf('}') : 0;
    Object.assign(m, { blending: T.CustomBlending, blendSrc: own ? T.OneFactor : T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: own ? T.OneFactor : T.ZeroFactor, blendDstAlpha: T.OneFactor });
    if (own) m.fragmentShader = m.fragmentShader.slice(0, at) + ' gl_FragColor=clamp(gl_FragColor,0.,1.); gl_FragColor.rgb*=gl_FragColor.a; gl_FragColor.a=smoothstep(.4,.9,max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b))); }'; m.needsUpdate = true;
  }
  gather() { // whatever has come into being since the last look: armour changes, new ghosts, broken pieces
    const S = new Set(); this.scene.traverse(o => { for (const m of [o.material ?? []].flat()) { this.sheer(m); if (o.isMesh && m.isMeshStandardMaterial && (m.metalness > .3 || m.userData.mirror)) S.add(m); } }); this.metals = [...S];
    for (const o of [this.g.player.rig.root, this.g.player.cape?.mesh, this.g.player.sword, this.g.player.axe]) o?.traverse(q => { for (const m of q.isMesh ? [q.material].flat() : []) if (GLOW && !m.stencilWrite) Object.assign(m, { stencilWrite: true, stencilRef: HIM, stencilZPass: T.ReplaceStencilOp }); });
    for (const o of [this.g.boss.rig.root, this.g.boss.cape?.mesh, this.g.boss.cape?.trim]) if (o) this.rim(o);
  }
  before() {
    if (!this.on) return; const { g } = this, L = LOOK[g.place || 'yard'], dark = g.inside ? .5 * (g.boss.hall?.fu.cold.value || 0) : this.arena.sky.dark.value; // Skarn's storm, or Orrun's hall gone cold
    if (this.place !== g.place || performance.now() > this.next) {
      this.people = new Set([g.boss, g.player].flatMap(q => [q.rig.root, q.cape?.mesh, q.cape?.trim]).filter(Boolean).map(o => { while (o.parent && o.parent !== this.scene) o = o.parent; return o; }));
      this.place = g.place; this.next = performance.now() + 900; const first = !this.maps[g.place]; this.map = this.maps[g.place] || this.blank; this.gather(); this.polish(); if (first) { this.ready(); this.map = this.maps[g.place] = this.picture(g.place); this.polish(); }
    }
    this.edge.k.value = L.rim; this.edge.c.value.setRGB(...L.tint); const shine = L.shine * (1 - .6 * dark) * (1 - .5 * (g.dark || 0));
    for (const m of this.metals) m.envMapIntensity = shine;
  }
  // ---------- glow: the finished picture is copied, its bright parts blurred and laid back over it. The picture itself is not touched, so nothing already there changes ----------
  build() {
    const V = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', mk = (fragmentShader, uniforms, o) => new T.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u;\n' + fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o }), v = value => ({ value });
    this.pick = mk('uniform sampler2D t; uniform vec2 px; uniform float from,pale,gain; vec3 b(vec2 o){ vec4 q=texture2D(t,u+o*px); vec3 c=q.rgb; float own=smoothstep(.02,.5,q.a); float h=max(c.r,max(c.g,c.b)), l=min(c.r,min(c.g,c.b)); float cold=smoothstep(.06,.18,(min(c.g,c.b)-c.r)/max(h,.01)); /* ghosts, lightning and his eyes are cold and not very bright, so they count sooner */ return own*c*mix(vec3(1.,.84,.7),vec3(1.),cold)*gain*max(smoothstep(from,1.,h)*mix(pale,1.,smoothstep(.15,.6,(h-l)/max(h,.01))),cold*.85*smoothstep(.15,.42,h)); } void main(){ vec3 p=b(vec2(-1.,-1.)), q=b(vec2(1.,-1.)), r=b(vec2(-1.,1.)), s=b(vec2(1.,1.)); gl_FragColor=vec4(mix((p+q+r+s)*.25,max(max(p,q),max(r,s)),.8),1.); /* a candle flame is only a few dots wide: keep its brightest */ }', { t: v(null), px: v(new T.Vector2()), from: v(.8), pale: v(.3), gain: v(1) });
    this.blur = mk('uniform sampler2D t; uniform vec2 d; uniform float sq; vec3 s(float k){ vec3 c=texture2D(t,u+d*k).rgb; return mix(c,c*c,sq); } /* squared once, so colours stay deep (orange does not drift to yellow) and the rim of a warning outshines its filling */ void main(){ vec3 c=s(0.)*.227+(s(1.385)+s(-1.385))*.316+(s(3.231)+s(-3.231))*.0703; gl_FragColor=vec4(c,1.); }', { t: v(null), d: v(new T.Vector2()), sq: v(0) });
    this.lay = mk('uniform sampler2D a,b,c; uniform float k; void main(){ vec3 g=texture2D(a,u).rgb*.55+texture2D(b,u).rgb*.75+texture2D(c,u).rgb*.9; float m=max(g.r,max(g.g,g.b)); /* dimmed as a whole, never colour by colour: red has to stay red */ gl_FragColor=vec4(g*(1.-exp(-m*k))/max(m,1e-4),0.); }', { a: v(null), b: v(null), c: v(null), k: v(1) }, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneMinusDstColorFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
    // warnings are drawn without knowing what stands in front of them: keep only what can be seen of them in the finished picture
    this.seen = mk('uniform sampler2D w,t; uniform vec2 px; void main(){ float a=(texture2D(t,u+px*vec2(-1.,-1.)).a+texture2D(t,u+px*vec2(1.,-1.)).a+texture2D(t,u+px*vec2(-1.,1.)).a+texture2D(t,u+px).a)*.25; gl_FragColor=texture2D(w,u)*smoothstep(.02,.1,a); }', { w: v(null), t: v(null), px: v(new T.Vector2()) }, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    this.fill = mk('void main(){ gl_FragColor=vec4(0.,0.,0.,1.); }', {}, { transparent: true, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.ZeroFactor });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.pick); this.quad.frustumCulled = false; this.flat = new T.Scene(); this.flat.add(this.quad); this.still = new T.Camera(); this.size = new T.Vector2(); this.zero = new T.Vector2(); this.ink = new T.Color();
    this.rts = [0, 1, 2].map(() => [0, 1].map(() => new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, depthBuffer: false })));
  }
  warnings() { const { g } = this, B = g.boss; let n = 0; for (const m of [...g.fx.decals.map(d => d.m), B.marks?.mesh, B.crypt?.marks.mesh, B.falls?.marks.mesh, B.drowned_?.marks.mesh, B.wheel, B.lane, B.joust?.lane, ...(B.march?.lanes || []).map(L => L.lane)]) if (m?.isMesh && m.visible) { m.layers.enable(WARN); n++; } return n; }
  seal() { if (!GLOW) return; if (!this.quad) this.build(); const r = this.r, auto = r.autoClear; r.autoClear = false; this.quad.material = this.fill; r.render(this.flat, this.still); r.autoClear = auto; }
  after() {
    if (!this.on || !this.glow) return this.seal(); if (!this.quad) this.build(); const { r, scene, cam, size, quad } = this, L = LOOK[this.g.place || 'yard'], auto = r.autoClear, sh = r.shadowMap.autoUpdate; r.getDrawingBufferSize(size);
    if (this.w !== size.x || this.h !== size.y) { this.w = size.x; this.h = size.y; this.shot?.dispose(); this.shot = new T.FramebufferTexture(size.x, size.y); this.shot.minFilter = this.shot.magFilter = T.LinearFilter; this.rts.forEach((q, i) => q.forEach(t => t.setSize(Math.max(1, size.x >> i + 2), Math.max(1, size.y >> i + 2)))); }
    const pass = (m, to) => { quad.material = m; r.setRenderTarget(to); r.render(this.flat, this.still); };
    r.copyFramebufferToTexture(this.zero, this.shot); r.autoClear = false; r.shadowMap.autoUpdate = false;
    const P = this.pick.uniforms; P.t.value = this.shot; P.px.value.set(1 / size.x, 1 / size.y); P.from.value = L.from; P.pale.value = L.pale; P.gain.value = L.gain; pass(this.pick, this.rts[0][0]);
    if (this.warnings()) { const was = cam.layers.mask; cam.layers.set(WARN); const S = this.seen.uniforms; r.getClearColor(this.ink); const ca = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.rts[0][1]); r.clear(); const back = scene.background; scene.background = null; /* or it is painted over everything that glows */ r.render(scene, cam); scene.background = back; r.setClearColor(this.ink, ca); cam.layers.mask = was; S.w.value = this.rts[0][1].texture; S.t.value = this.shot; S.px.value.set(1 / size.x, 1 / size.y); pass(this.seen, this.rts[0][0]); }
    this.rts.forEach(([a, b], i) => { const B = this.blur.uniforms, from = i ? this.rts[i - 1][0] : a; B.sq.value = i ? 0 : 1; B.t.value = from.texture; B.d.value.set(1 / from.width, 0); pass(this.blur, b); B.sq.value = 0; B.t.value = b.texture; B.d.value.set(0, 1 / b.height); pass(this.blur, a); });
    const U = this.lay.uniforms; U.a.value = this.rts[0][0].texture; U.b.value = this.rts[1][0].texture; U.c.value = this.rts[2][0].texture; const k = L.glow * (this.g.cut ? .5 : 1); /* the death scenes are full of light already */ this.lay.stencilWrite = true; this.lay.stencilRef = HIM; this.lay.stencilWriteMask = 0;
    // light from behind the knight must not lie over him as if he were glass: he gets only a little of it. In the opening shot he gets it all, for his own eyes light his helmet
    for (const [f, part] of [[T.NotEqualStencilFunc, 1], [T.EqualStencilFunc, this.g.mode === 'intro' ? 1 : .15]]) { this.lay.stencilFunc = f; U.k.value = k * part; pass(this.lay, null); } pass(this.fill, null); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
  }
}
