// Blood that stays: stains painted onto character vertices, and splats left on the ground.
import * as T from 'three';
import { V, rnd, clamp } from './rig.js';
import { ground } from './ground.js';

// Capped so fur and steel always show through: a solid red gnoll would look like its red 'unblockable' glow.
const CAP = .5;
// ---------- stains on a character ----------
const GLSL = `varying float vBl; varying vec3 vBp;
float bh(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float bn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
// Battle wear on metal: soot, bright gouges and a buckled surface. Drawn under the blood.
const WEAR = {
  color: `float wn=bn(vBp*vec3(11.,9.,11.)), soot=smoothstep(.95-vW*.8,1.15-vW*.8,wn+bn(vBp*37.)*.25)*.85;
float l1=abs(bn(vec3(vBp.x*46.+vBp.y*30.,vBp.y*5.-vBp.x*4.,vBp.z*46.))-.5), l2=abs(bn(vec3(vBp.x*40.-vBp.y*34.+9.,vBp.y*6.+vBp.z*5.,vBp.z*40.))-.5);
float gouge=max(smoothstep(.05,.015,l1)*smoothstep(.56,.66,bn(vBp*vec3(9.,7.,9.)+4.)+vW*.08),smoothstep(.05,.015,l2)*smoothstep(.62,.7,bn(vBp*vec3(8.,7.,8.)+21.)+vW*.08))*smoothstep(.1,.45,vW);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.088,.075),soot); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.88,.8),gouge);\n`,
  rough: '\nroughnessFactor=mix(mix(roughnessFactor,.85,soot),.3,gouge);', metal: '\nmetalnessFactor*=1.-soot*.6;',
  normal: '\nnormal=normalize(normal+vW*.75*(vec3(bn(vBp*15.),bn(vBp*15.+7.3),bn(vBp*15.+13.7))-.5));'
};
export class Stains {
  constructor(roots, cape, { armour } = {}) { // armour: metal under these roots can be battered // cape vertices live in world space, so its pattern is keyed to uv instead
    this.m = []; const seen = new Set();
    const addMesh = (m, isCape) => {
      if (!m.isMesh || !m.material.isMeshStandardMaterial || m.userData.clean) return;
      const g = m.geometry; if (!g.attributes.blood) g.setAttribute('blood', new T.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
      if (!g.boundingSphere) g.computeBoundingSphere(); this.m.push({ m, isCape });
      const mat = m.material; if (seen.has(mat)) return; seen.add(mat);
      const prev = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null; mat.customProgramCacheKey = () => 'blood' + (prev ? mat.userData.skin || 'fur' : '') + (isCape ? 'cape' : '') + (armour && mat.metalness > .3 && !mat.userData.soft ? 'wear' : '');
      mat.onBeforeCompile = (s, r) => {
        prev?.(s, r); const wr = armour && mat.metalness > .3 && !isCape && !mat.userData.soft; if (wr) s.vertexShader = 'attribute float wear; varying float vW;\n' + s.vertexShader.replace('#include <project_vertex>', 'vW=wear;\n#include <project_vertex>'); s.vertexShader = 'attribute float blood; varying float vBl; varying vec3 vBp;\n' + s.vertexShader.replace('#include <project_vertex>', `vBl=blood; vBp=${isCape ? 'vec3(uv.x*.45,uv.y,0.)' : 'position'};\n#include <project_vertex>`);
        s.fragmentShader = (wr ? 'varying float vW;\n' : '') + GLSL + s.fragmentShader
          .replace('#include <color_fragment>', '#include <color_fragment>\n' + (wr ? WEAR.color : '') + 'float bs=bn(vBp*vec3(21.,13.,21.))*.65+bn(vBp*vec3(58.,37.,58.))*.35; bs=vBl<.01?0.:smoothstep(bs-.1,bs+.1,vBl*1.15); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.003,.004),bs*.93);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + (wr ? WEAR.rough : '') + '\nroughnessFactor=mix(roughnessFactor,.42,bs);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>' + (wr ? WEAR.metal : '') + '\nmetalnessFactor*=1.-bs*.9;')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (wr ? WEAR.normal : ''));
      }; mat.needsUpdate = true;
    };
    for (const r of roots) r.traverse(m => addMesh(m, false)); for (const c of [cape || []].flat()) addMesh(c, true);
    this.plates = []; const geos = new Set(); // each battered geometry keeps its pristine shape for the next fight
    for (const r of armour || []) r.traverse(m => { if (!m.isMesh || !(m.material.metalness > .3 && !m.material.userData.soft || m.userData.bends) || m.userData.noWear || geos.has(m.geometry)) return; const g = m.geometry; geos.add(g); g.setAttribute('wear', new T.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); this.plates.push({ m, orig: g.attributes.position.array.slice() }); });
  }
  // soak everything within R of a world point; runs further downwards, like it is dripping
  splash(at, R, amt) {
    const c = V(), v = V();
    for (const { m, isCape } of this.m) {
      const g = m.geometry, E = m.matrixWorld; if (!isCape) { c.copy(g.boundingSphere.center).applyMatrix4(E); if (c.distanceTo(at) > R * 1.8 + g.boundingSphere.radius * E.getMaxScaleOnAxis()) continue; }
      const p = g.attributes.position, b = g.attributes.blood, a = b.array; let hit = false;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(E); const dy = v.y - at.y, k = 1 - Math.hypot(v.x - at.x, dy < 0 ? dy * .55 : dy, v.z - at.z) / R;
        if (k > 0) { a[i] += (CAP - a[i]) * Math.min(1, amt * Math.min(1, k * 1.6)); hit = true; }
      }
      if (hit) b.needsUpdate = true;
    }
  }
  // a hard blow: wear the metal around a world point and push it in along dir
  batter(at, dir, R, amt) {
    const v = V(), d = V(), inv = new T.Matrix4();
    for (const { m } of this.plates) {
      const E = m.matrixWorld, p = m.geometry.attributes.position, w = m.geometry.attributes.wear, bend = .085 * (m.userData.stiff ?? 1); inv.copy(E).invert(); let hit = false;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(E); const k = 1 - v.distanceTo(at) / R; if (k <= 0) continue; const x = v.x * 19 + v.y * 23, z = v.z * 21 - v.y * 17;
        const add = (1 - w.array[i]) * Math.min(1, amt * Math.min(1, k * 1.6)); w.array[i] += add; hit = true;
        v.addScaledVector(dir, add * bend * (.55 + .45 * Math.sin(x) * Math.cos(z))).applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z);
      }
      if (hit) p.needsUpdate = w.needsUpdate = true;
    }
  }
  repair() { for (const { m, orig } of this.plates) { const g = m.geometry; g.attributes.position.array.set(orig); g.attributes.wear.array.fill(0); g.attributes.position.needsUpdate = g.attributes.wear.needsUpdate = true; } }
  clear() { this.repair(); for (const { m } of this.m) { const b = m.geometry.attributes.blood; b.array.fill(0); b.needsUpdate = true; } }
}

// ---------- splats on the ground ----------
function splatTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff';
  const dot = (a, r, s) => { x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, s, 0, 7); x.fill(); };
  const n = 40, w = Array.from({ length: n }, () => rnd(.72, 1.2)); x.beginPath(); // ragged centre
  for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, r = (kind === 3 ? 84 : 46) * (w[i % n] * .5 + w[(i + 1) % n] * .5); x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.fill();
  if (kind < 3) for (let i = 0; i < 15 + kind * 5; i++) { const a = rnd(6.28), L = rnd(48, 112), s = rnd(2, 8); for (let r = 30; r < L; r += 2) dot(a, r, s * (1 - r / L * .75)); dot(a, L, s * rnd(.6, 1.1)); }
  for (let i = 0; i < (kind === 3 ? 14 : 34); i++) dot(rnd(6.28), rnd(70, 122), rnd(1, 4.5));
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
const DIM = new T.Color(.45, .3, .3), FULL = new T.Color(1, 1, 1), UP = new T.Vector3(0, 1, 0), sn = new T.Vector3(), sq = new T.Quaternion();
export class Splats {
  constructor(scene, per = 220) {
    this.per = per; this.o = new T.Object3D(); this.o.rotation.order = 'YXZ'; this.grow = [];
    const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    this.k = [0, 1, 2, 3].map(i => {
      const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0x5a0806, alphaMap: splatTexture(i), transparent: true, opacity: .93, depthWrite: false, roughness: .62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), per);
      m.receiveShadow = true; m.frustumCulled = false; m.count = 0; for (let k = 0; k < per; k++) m.setColorAt(k, FULL); scene.add(m); return { m, n: 0, s: [] };
    });
  }
  set(K, i, s, f) { const o = this.o; o.position.set(s.x, .014 + s.y + (this.lift || 0), s.z); o.quaternion.setFromAxisAngle(UP, s.a); if (s.y < -.01) { o.position.y += .03; o.quaternion.premultiply(sq.setFromUnitVectors(UP, ground.tilt(s.x, s.z, sn).lerp(UP, .35).normalize())); } o.scale.set(s.w * f, 1, s.l * f); o.updateMatrix(); K.m.setMatrixAt(i, o.matrix); K.m.instanceMatrix.needsUpdate = true; K.m.setColorAt(i, s.y < -.01 ? DIM : FULL); K.m.instanceColor.needsUpdate = true; }
  // yaw + stretch turn a blot into a directional streak; t = seconds to spread
  add(x, z, size, { yaw, stretch = 1, t = .1, pool = false } = {}) {
    if (Math.hypot(x, z) > 23) return; const K = this.k[pool ? 3 : Math.random() * 3 | 0], i = K.n++ % this.per, y = ground.at(x, z), fit = y < -.01 ? Math.min(1, .65 / size) : 1, s = { x, z, y, a: yaw ?? rnd(6.28), w: size * fit, l: size * fit * Math.min(stretch, y < -.01 ? 1.4 : 9) }; K.s[i] = s;
    K.m.count = Math.min(this.per, K.n); this.grow = this.grow.filter(q => q.K !== K || q.i !== i); this.set(K, i, s, .1); this.grow.push({ K, i, s, t: 0, T: t });
  }
  update(h) { this.grow = this.grow.filter(q => { q.t += h; const u = clamp(q.t / q.T); this.set(q.K, q.i, q.s, .1 + .9 * (1 - (1 - u) ** 3)); return u < 1; }); }
  cut(x, z, r) { for (const K of this.k) K.s.forEach((s, i) => { if (s && Math.hypot(s.x - x, s.z - z) < r) { this.set(K, i, s, 0); K.s[i] = null; } }); this.grow = this.grow.filter(q => q.K.s[q.i] === q.s); } // the floor they were on is gone
  clear() { this.grow = []; for (const K of this.k) { K.n = 0; K.s = []; K.m.count = 0; } }
}
