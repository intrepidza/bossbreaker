// Craters left by Skarn's slams: a hole cut in the floor with a broken bowl set into it (the fine relief of the plates is parallax on a
// height map), ringed by slabs heaved up out of the paving. ground.js knows their shape, so everyone steps down into them. Nothing here blocks or hurts anyone.
import * as T from 'three';
import { rnd, clamp, smooth, lerp } from './rig.js';
import { ground, cuts, CUT, HOLE } from './ground.js';

const MAX = HOLE, PER = 15, RIM = .7, N = 320, DEEP = .11, HOLED = .86; // craters kept, slabs each, rim as a share of the picture, texture size, relief of the plates in metres per metre of radius; the hole's share of the broken patch
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); };

function paint(seed) { // colour + opacity, and normal + depth
  const H = new Float32Array(N * N), col = new Uint8Array(N * N * 4), nor = new Uint8Array(N * N * 4), G = 4.6;
  const rays = Array.from({ length: 13 }, (_, i) => ({ a: (i + h2(i, seed) * .8) / 13 * 6.283, L: lerp(.78, 1, h2(i, seed + 3)), k: h2(i, seed + 5) * 9 }));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1, r = Math.hypot(x, y), a = Math.atan2(y, x), o = (j * N + i) * 4, rim = RIM * (.93 + .17 * (vn(Math.cos(a) * 2.6 + seed * 7, Math.sin(a) * 2.6) - .5) + .05 * h2(Math.floor((a + 3.2) * 4.2), seed));
    // plates: nearest and second nearest seed on a jittered grid
    const wx = x + (vn(x * 3 + seed * 9, y * 3) - .5) * .34 + (vn(x * 13, y * 13 + seed) - .5) * .05, wy = y + (vn(x * 3, y * 3 + seed * 11) - .5) * .34 + (vn(x * 13 + 7, y * 13) - .5) * .05, fine = r < .3 + .12 * (vn(a * 1.5 + 9, seed) - .5) ? 1.9 : 1, gx = (wx * G + seed * 13) * fine, gy = (wy * G + seed * 5) * fine, // warped, so no two plates match; smaller shards towards the middle
      ci = Math.floor(gx), cj = Math.floor(gy); let d1 = 9, d2 = 9, id = 0, ox = 0, oy = 0;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const px = ci + u + h2(ci + u, cj + v), py = cj + v + h2(cj + v + 40, ci + u), d = Math.hypot(gx - px, gy - py); if (d < d1) { d2 = d1; d1 = d; id = h2(px, py); ox = gx - px; oy = gy - py; } else if (d < d2) d2 = d; }
    const gap = (1 - clamp((d2 - d1) / (.03 + .2 * vn(x * 5 + 3, y * 5 + seed) ** 2))) * clamp(.35 + 1.1 * vn(x * 4, y * 4 + seed * 3)), // some joints gape, some are hairlines
      grit = vn(gx * 6, gy * 6) * .6 + vn(gx * 15, gy * 15) * .4, core = 1 - smooth(clamp((r - .1) / .24)), u = clamp(r / rim);
    let crack = 0; for (const q of rays) { let da = Math.abs(Math.atan2(Math.sin(a - q.a + (vn(r * 11, q.k) - .5) * .34), Math.cos(a - q.a + (vn(r * 11, q.k) - .5) * .34))) * r; const w = .055 * clamp((q.L - r) / .34); if (w > 0 && r > .3) crack = Math.max(crack, clamp(1.6 - da / w)); }
    let depth, R, g, b, al;
    if (r < rim) {
      const bowl = Math.pow(1 - u * u, .8), tilt = ((id - .5) * ox + (h2(id * 91, 3) - .5) * oy) * .75 + (id - .5) * .26; depth = clamp(.1 + bowl * .72 - tilt * (1 - core) + gap * .3 * (1 - core) + (grit - .5) * lerp(.06, .28, core));
      const v = lerp(.8, 1.12, h2(id * 57, 9)) * (.86 + grit * .28), e = clamp(core + gap * .85 + bowl * .34), wall = clamp((u - .9) / .1); // stone, earth showing through; the cut edge of the paving is raw and pale
      R = lerp(134 * v, 56 + grit * 26, e); g = lerp(125 * v, 47 + grit * 21, e); b = lerp(111 * v, 34 + grit * 16, e); const ao = (1 - .5 * depth) * (1 - .5 * bowl * bowl) * (1 - .55 * gap * (1 - core)) * (1 - .3 * wall * (1 - wall) * 4); R *= ao; g *= ao; b *= ao; al = 1;
    } else { const f = clamp((r - rim) / (1 - rim)); depth = crack * .5; const dust = .42 * (1 - f) ** 2 * (.5 + grit); al = clamp(crack * (1 - f * .4) + dust); R = lerp(150, 30, crack); g = lerp(139, 23, crack); b = lerp(122, 18, crack); if (r > .985) al = 0; }
    H[j * N + i] = r < rim ? clamp(depth - .72 * Math.pow(1 - u * u, .8) + .12) : depth; col[o] = R; col[o + 1] = g; col[o + 2] = b; col[o + 3] = al * 255;
  }
  const at = (i, j) => H[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4, k = N * .5 * DEEP * RIM * 1.5, nx = (at(i + 1, j) - at(i - 1, j)) * .5 * k, ny = (at(i, j + 1) - at(i, j - 1)) * .5 * k, l = Math.hypot(nx, ny, 1); nor[o] = (nx / l * .5 + .5) * 255; nor[o + 1] = (ny / l * .5 + .5) * 255; nor[o + 2] = (1 / l * .5 + .5) * 255; nor[o + 3] = at(i, j) * 255; }
  return [col, nor].map((d, k) => { const t = new T.DataTexture(d, N, N); t.colorSpace = k ? T.NoColorSpace : T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; });
}

export class Craters {
  constructor(scene) {
    this.age = { value: Array(MAX).fill(0) }; const looks = [paint(1), paint(2)], RINGS = [0, .12, .24, .36, .48, .6, .7, .79, .87, .93, .965, 1, 1.03, 1.12, 1.3, 1 / RIM / HOLED], ARC = 56; // rings of the mesh, as shares of the hole's radius: one lies exactly on its lip
    const dish = () => { const g = new T.BufferGeometry(), n = RINGS.length * (ARC + 1), p = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = []; RINGS.forEach((r, i) => { for (let j = 0; j <= ARC; j++) { const a = j / ARC * Math.PI * 2, k = i * (ARC + 1) + j, x = Math.cos(a) * r * RIM * HOLED / 2, z = Math.sin(a) * r * RIM * HOLED / 2; p.set([x, 0, z], k * 3); uv.set([x + .5, .5 - z], k * 2); if (i && j) ix.push(k - ARC - 2, k - 1, k - ARC - 1, k - ARC - 1, k - 1, k); } }); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(ix); return g; };
    this.list = Array.from({ length: MAX }, (_, i) => {
      const [map, normalMap] = looks[i % 2], yaw = { value: 0 }, mine = { value: i }, born = { value: 0 }, m = new T.Mesh(dish(), new T.MeshStandardMaterial({ map, normalMap, transparent: true, roughness: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
      m.material.onBeforeCompile = s => { // walk the line of sight down into the height map
        s.uniforms.yaw = yaw; s.uniforms.holes = cuts.holes; s.uniforms.grates = cuts.grates; s.uniforms.age = this.age; s.uniforms.born = born; s.uniforms.mine = mine; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float yaw,born,mine; uniform float age[' + HOLE + ']; vec2 cUv; ' + CUT)
          .replace('#include <map_fragment>', `for(int i=0;i<${HOLE};i++) if(holes[i].z>0. && age[i]>born && distance(vW.xz,holes[i].xy)<holes[i].z*.995) discard; /* a newer crater has dug this away */ if(toGrate(vW.xz)<.1) discard;
            vec3 e=normalize(vW-cameraPosition); float cs=cos(yaw),sn=sin(yaw); vec2 q=vec2(e.x*cs-e.z*sn,-(e.x*sn+e.z*cs))/max(.22,-e.y)*${(DEEP * RIM / 2).toFixed(4)};
            cUv=vMapUv; float z=0.,was=0.; for(int k=0;k<26;k++){ float d=texture2D(normalMap,cUv).a; if(z>=d){ float a=d-z,b=texture2D(normalMap,cUv-q/26.).a-was; cUv-=q/26.*(a/(a-b-1e-4)); break; } was=z; z+=1./26.; cUv+=q/26.; }
            vec4 inC=texture2D(map,cUv); inC.a=mix(texture2D(map,vMapUv).a,inC.a,step(length(vMapUv-.5),${(RIM / 2 * .9).toFixed(3)})); diffuseColor*=inC; if(diffuseColor.a<.02 || vW.y<-.015 && length(vMapUv-.5)>${(RIM * HOLED / 2 * 1.01).toFixed(4)}) discard;`)
          .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replaceAll('vNormalMapUv', 'cUv')); };
      m.receiveShadow = true; m.visible = false; m.renderOrder = -30 + i; m.position.y = .008; m.frustumCulled = false; scene.add(m); return { m, yaw, born, i, t: 0, R: 0, on: false, dying: 0, slabs: [] };
    });
    const g = new T.CylinderGeometry(.5, .4, 1, 5, 1); this.o = new T.Object3D(); this.o.rotation.order = 'YXZ'; this.n = 0;
    this.sm = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1 }), MAX * PER); this.sm.castShadow = this.sm.receiveShadow = true; this.sm.frustumCulled = false; const c = new T.Color(); for (let i = 0; i < MAX * PER; i++) { const v = rnd(.12, .21); this.sm.setColorAt(i, c.setRGB(v, v * .93, v * .82)); } scene.add(this.sm); this.wash();
  }
  // R: radius of the broken bowl. keep(x, z) says where slabs may stand.
  add(x, z, R, keep = () => true) {
    const near = this.list.filter(c => c.on && Math.hypot(c.x - x, c.z - z) < R * .75); for (const c of near) c.dying = Math.max(c.dying, .01); // a new crater swallows the old one under it
    const c = this.list[this.n++ % MAX]; Object.assign(c, { x, z, R, t: 0, on: true, dying: 0 }); c.yaw.value = c.m.rotation.y = rnd(6.28); c.m.position.x = x; c.m.position.z = z; c.m.scale.set(R * 2 / RIM, 1, R * 2 / RIM); c.m.material.opacity = 1; c.m.visible = true; c.m.renderOrder = this.n - 1e4; c.born.value = this.age.value[c.i] = this.n;
    c.pit = { x, z, r: R * HOLED, d: clamp(.19 * R, .3, .6), k: 0 }; this.lay(near.length ? null : c);
    for (const q of this.list) if (q.on && q !== c) q.slabs = q.slabs.map(s => s && Math.hypot(s.x - x, s.z - z) < R * .95 ? null : s);
    c.slabs = Array.from({ length: PER }, (_, i) => { const a = (i + rnd(-.3, .3)) / PER * 6.283, r = R * rnd(.9, 1.1), px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (Math.random() < .12 || !keep(px, pz)) return null; return { x: px, z: pz, a, tilt: -rnd(.2, .55), roll: rnd(-.18, .18), w: rnd(.3, .52) * R * .75, l: rnd(.26, .42) * R * .75, h: rnd(.1, .17), y: rnd(.0, .06) + ground.at(px, pz), d: rnd(0, .05) }; }); this.dirty = true;
  }
  update(h) {
    let moving = this.dirty; for (const c of this.list) { if (!c.on) continue; if (c.t < .4) moving = true; c.t += h; const k = smooth(c.t / .09) * (1 - smooth(c.dying / 1.1)); if (k !== c.pit.k) { c.pit.k = k; c.stir = true; this.bent = true; } if (c.dying) { moving = true; c.dying += h; if (c.dying > 1.1) cuts.holes.value[c.i].z = 0; /* flat again: the floor closes under it before it fades, or the sky shows through */ c.m.material.opacity = clamp((1.5 - c.dying) / .4); if (c.dying > 1.5) { c.on = false; c.m.visible = false; this.lay(); } } }
    if (this.bent) { this.bent = false; this.shape(); }
    const live = this.list.filter(c => c.on && !c.dying); if (live.length >= MAX - 1) live.reduce((a, b) => a.t > b.t ? a : b).dying = .01; // the oldest makes room before its slot is needed
    if (!moving) return; this.dirty = false; const o = this.o;
    for (const c of this.list) for (let i = 0; i < PER; i++) { const s = c.on && c.slabs[i]; if (!s) o.scale.setScalar(0); else { const u = clamp((c.t - s.d) / .13), up = u < 1 ? smooth(u) * 1.25 : 1 + .25 * Math.exp(-(c.t - s.d - .13) * 14), sink = c.dying ? c.dying / 1.5 : 0; o.position.set(s.x, lerp(-.35, s.y, up) - sink * .5, s.z); o.rotation.set(s.tilt * up, s.a, s.roll); o.scale.set(s.w, s.h, s.l); } o.updateMatrix(); this.sm.setMatrixAt(c.i * PER + i, o.matrix); }
    this.sm.instanceMatrix.needsUpdate = true;
  }
  // tells ground.js and the floor where the holes are
  lay(only) { ground.pits = this.list.filter(c => c.on).map(c => c.pit); this.list.forEach((c, i) => { const h = cuts.holes.value[i]; if (!only || c === only) c.stir = true; h.x = c.on ? c.x : 0; h.y = c.on ? c.z : 0; h.z = c.on && c.dying <= 1.1 ? c.pit.r : 0; }); this.bent = true; }
  // presses every dish into the shape of the ground beneath it
  shape() {
    const stirred = this.list.filter(c => c.on && c.stir); // only those the change can reach
    for (const c of this.list) { if (!c.on || !stirred.some(q => q === c || Math.hypot(q.x - c.x, q.z - c.z) < q.pit.r + c.R / RIM)) continue; const g = c.m.geometry, p = g.attributes.position, s = c.m.scale.x, cs = Math.cos(c.yaw.value), sn = Math.sin(c.yaw.value); for (let i = 0; i < p.count; i++) { const x = p.getX(i) * s, z = p.getZ(i) * s; p.setY(i, ground.at(c.x + x * cs + z * sn, c.z - x * sn + z * cs)); } p.needsUpdate = true; g.computeVertexNormals(); }
    for (const c of stirred) c.stir = false;
  }
  clearLine(ax, az, bx, bz, w) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1; for (const c of this.list) if (c.on) { const u = clamp(((c.x - ax) * dx + (c.z - az) * dz) / L); if (Math.hypot(c.x - ax - dx * u, c.z - az - dz * u) < c.R + w) { c.on = c.m.visible = false; c.slabs = []; } } this.dirty = true; this.lay(); this.update(0); }
  wash() { for (const c of this.list) { c.on = c.m.visible = false; c.slabs = []; c.dying = 0; } this.dirty = true; this.lay(); this.update(0); }
}
