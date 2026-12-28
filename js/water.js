// The water in Mother Veyra's crypt: it mirrors whatever stands over it, broken up by the waves. The plain water in crypt.js is kept for slow computers.
// Looks only: it reads the crypt's own ripples and warning rings and changes nothing about the fight.
import * as T from 'three';

const LOOK = { mirror: .5 /* size of the reflection against the screen */, wave: .085, bend: 1.5 /* how far waves smear the reflection */, murk: 3.4, cap: .8 /* brightest a reflection may get, so warnings stay the brightest thing on the floor */ };

// slopes of a small patch of sea that repeats: red and green hold the tilt
function waves(N = 256) {
  let s = 4711; const R = () => (s = s * 16807 % 2147483647) / 2147483647, W = [];
  for (let i = 0; i < 46; i++) { const k = 1.5 + R() * R() * 17, a = R() * 6.283, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k), l = Math.hypot(x, y); if (l) W.push([x, y, R() * 6.283, Math.pow(l, -.35) / l]); }
  const g = new Float32Array(N * N * 2); let top = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let a = 0, b = 0; for (const [x, y, p, k] of W) { const c = Math.cos((x * i + y * j) / N * 6.28318 + p) * k; a += c * x; b += c * y; } const o = (j * N + i) * 2; g[o] = a; g[o + 1] = b; top = Math.max(top, Math.abs(a), Math.abs(b)); }
  const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) d.set([g[i * 2] / top * 127 + 128, g[i * 2 + 1] / top * 127 + 128, 0, 255], i * 4);
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// skip(): the warnings drawn on the surface, left out of the mirror
export function mirrorWater(crypt, WATER, skip) {
  const old = crypt.G.children.find(o => o.material === crypt.wm), RIPS = crypt.rips.length, TOLLS = crypt.tolls.length;
  const rt = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: 0 }), eye = new T.PerspectiveCamera(), mtx = new T.Matrix4(), U = { ...crypt.wu, mir: { value: rt.texture }, mtx: { value: mtx }, sea: { value: waves() }, wave: { value: LOOK.wave }, bend: { value: LOOK.bend }, murk: { value: LOOK.murk }, cap: { value: LOOK.cap }, mirOn: { value: 1 } };
  const m = new T.MeshStandardMaterial({ color: 0x070d0d, roughness: .1, metalness: 0, transparent: true }); m.customProgramCacheKey = () => 'mirror water';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <project_vertex>', '#include <project_vertex>\nvP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; uniform vec4 rips[${RIPS}],tolls[${TOLLS}]; uniform float time,hum,wave,bend,murk,cap; uniform sampler2D mir,sea; uniform mat4 mtx; vec3 tollGlow; vec3 wn; float lit;
      vec2 sl(vec2 q){ return texture2D(sea,q).rg*2.-1.; }`)
      .replace('#include <normal_fragment_maps>', `vec2 p=vP.xz, gr=vec2(0.); tollGlow=vec3(0.); lit=0.;
        // draughts: some of the surface lies still as glass while the rest is ruffled, and the patches drift
        float air=smoothstep(-.25,.45,sl(p*.021+time*.0031).x+.6*sl(p.yx*.034-time*.0023).y);
        mat2 tw=mat2(.8,.6,-.6,.8); gr+=wave*(.25+air)*(sl(p*.115+vec2(time*.013,time*.009))*.9+sl(tw*p*.27-vec2(time*.021,-time*.012))*.7+sl(tw*tw*p*.61+vec2(-time*.03,time*.034))*.35);
        { float l=length(p)+.01, an=atan(p.y,p.x); gr+=hum*.05*(p/l)*(sin(l*7.+time*15.+1.3*sin(an*5.))+.6*sin(l*11.3-time*19.+1.7*sin(an*7.+1.))); }
        for(int i=0;i<${RIPS};i++){ vec4 q=rips[i]; if(q.z>4.) continue; vec2 d=p-q.xy; float L=length(d)+1e-3, r=q.z*2.3, e=abs(L-r); gr+=d/L*q.w*exp(-q.z*1.25)*exp(-e*2.6)*cos((L-r)*13.)*.55*smoothstep(0.,.12,q.z+L*.2); }
        for(int i=0;i<${TOLLS};i++){ vec4 q=tolls[i]; if(q.z>3.) continue; vec2 d=p-q.xy; float L=length(d)+1e-3, r=.6+q.z*9.5, x=L-r; gr+=d/L*exp(-q.z*1.1)*exp(-abs(x)*1.7)*cos(x*8.)*.5; float line=exp(-x*x*9.)+.45*exp(-pow(x+1.1,2.)*14.); line*=exp(-q.z*1.15); lit+=line; tollGlow+=(q.w>.5?vec3(1.,.05,.03):vec3(1.,.5,.12))*line*1.5; }
        wn=normalize(vec3(-gr.x,1.,-gr.y)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 wv=normalize(cameraPosition-vP); float up=clamp(dot(wn,wv),0.,1.), fr=.03+.97*pow(1.-up,4.2), quiet=1./(1.+lit*3.);
        // what stands over the water, upside down in it, pulled about by the waves
        vec4 c=mtx*vec4(vP+vec3(wn.x,0.,wn.z)*bend,1.); vec2 uv=c.xy/c.w; vec3 rf=texture2D(mir,uv).rgb; float hi=max(rf.r,max(rf.g,rf.b)); rf*=1./(1.+hi/cap*.6);
        // a faint gleam off the wet dark itself: moonlight where it looks up at the vault, candle haze low along the walls. It is what shows the shape of the waves
        vec3 rd=reflect(-wv,wn); float low=smoothstep(.42,.02,rd.y), mid=exp(-dot(p,p)*.035); vec3 haze=mix(vec3(.045,.062,.085),vec3(.24,.115,.036),low)*(.55+.45*air);
        totalEmissiveRadiance+=tollGlow+(rf*2.1+haze*.34+vec3(.10,.14,.19)*mid*smoothstep(.55,.98,rd.y))*fr*quiet;
        // clear when looked straight down into, black and thick further off
        float thick=${WATER.toFixed(3)}/max(.05,wv.y); diffuseColor.a=clamp(max(1.-exp(-murk*thick),fr)+lit,0.,1.);`); };
  const w = new T.Mesh(old.geometry, m); w.position.copy(old.position); w.receiveShadow = true; w.renderOrder = -20; w.visible = false; w.frustumCulled = false; crypt.G.add(w);
  // the mirror: the same scene from below the surface, cut off at the water line
  const size = new T.Vector2(), at = new T.Vector3(), dir = new T.Vector3(), upv = new T.Vector3(), plane = new T.Plane(), cp = new T.Vector4(), q = new T.Vector4(), who = new T.Vector3(); let busy = false;
  w.onBeforeRender = (r, scene, cam) => { if (busy || !U.mirOn.value) return; busy = true;
    r.getDrawingBufferSize(size).multiplyScalar(LOOK.mirror).floor(); if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y);
    at.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(dir); upv.set(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(new T.Quaternion())); at.y = 2 * WATER - at.y; dir.y *= -1; upv.y *= -1; eye.position.copy(at); eye.up.copy(upv); eye.lookAt(dir.add(at)); eye.near = cam.near; eye.far = cam.far; eye.updateMatrixWorld(); eye.projectionMatrix.copy(cam.projectionMatrix);
    mtx.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    plane.set(at.set(0, 1, 0), -WATER + .01).applyMatrix4(eye.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const E = eye.projectionMatrix.elements; q.set((Math.sign(cp.x) + E[8]) / E[0], (Math.sign(cp.y) + E[9]) / E[5], -1, (1 + E[10]) / E[14]); cp.multiplyScalar(2 / cp.dot(q)); E[2] = cp.x; E[6] = cp.y; E[10] = cp.z + 1; E[14] = cp.w; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    const hid = [w, old, crypt.marks.mesh, ...skip()].filter(o => o?.visible); for (const o of hid) o.visible = false; who.copy(crypt.clear.value); crypt.clear.value.copy(eye.position).y -= 1000; /* nothing turns see-through in the reflection */
    const was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.clear(); r.render(scene, eye); r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; crypt.clear.value.copy(who); for (const o of hid) o.visible = true; busy = false; };
  return { mesh: w, old, U, LOOK, rt, get on() { return w.visible; }, set(on) { w.visible = on; old.visible = !on; } };
}

