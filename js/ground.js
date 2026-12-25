// The lie of the land: how far the floor drops at any spot. Everything that touches the ground asks here - legs, bodies, rubble, blood, cloth.
// Only looks sink. The fight itself is judged as if the floor were level, so a crater never makes anyone easier or harder to hit.
import * as T from 'three';
const S = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const HOLE = 12;
export const ground = {
  pits: [], // { x, z, r: radius of the hole, d: depth, k: 0-1 how open it is }
  vents: [], // sectors { r0, r1, a0, a1 }: iron grates that stay standing on their own footing
  vent(x, z) { let m = 9; const r = Math.hypot(x, z), a = Math.atan2(z, x); for (const q of this.vents) { const e = a - (q.a0 + q.a1) / 2, da = (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) - (q.a1 - q.a0) / 2) * r, dr = Math.max(q.r0 - r, r - q.r1); m = Math.min(m, Math.max(da, dr)); } return m; }, // metres to the nearest grate
  at(x, z) {
    let y = 0; for (const p of this.pits) { const dx = x - p.x, dz = z - p.z, u = (dx * dx + dz * dz) / (p.r * p.r); if (u < 1) y = Math.min(y, -p.d * p.k * (.14 * S((1 - Math.sqrt(u)) / .035) + .86 * Math.pow(1 - u, .9))); }
    return y && this.vents.length ? y * S((this.vent(x, z) - .1) / .45) : y;
  },
  tilt(x, z, out) { const e = .18, gx = (this.at(x + e, z) - this.at(x - e, z)) / (2 * e), gz = (this.at(x, z + e) - this.at(x, z - e)) / (2 * e); return out.set(-gx, 1, -gz).normalize(); },
};
// lets a floor material be cut open: pixels over a hole are not drawn
export const cuts = { holes: { value: Array.from({ length: HOLE }, () => new T.Vector3()) }, grates: { value: Array.from({ length: 8 }, () => new T.Vector4(99, 99, 0, 0)) } };
export const CUT = `uniform vec3 holes[${HOLE}]; uniform vec4 grates[8];
  float toGrate(vec2 p){ float m=9.,r=length(p),a=atan(p.y,p.x); for(int i=0;i<8;i++){ vec4 q=grates[i]; float e=a-q.z; m=min(m,max((abs(atan(sin(e),cos(e)))-q.w)*r,max(q.x-r,r-q.y))); } return m; }\n`;
export function cuttable(mat, grain) {
  mat.onBeforeCompile = s => { s.uniforms.holes = cuts.holes; s.uniforms.grates = cuts.grates; if (grain) s.uniforms.grain = { value: grain };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <project_vertex>', '#include <project_vertex>\nvF=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF; ' + (grain ? 'uniform sampler2D grain; ' : '') + CUT).replace('#include <map_fragment>', `for(int i=0;i<${HOLE};i++) if(holes[i].z>0. && distance(vF.xz,holes[i].xy)<holes[i].z && toGrate(vF.xz)>.1) discard;\n#include <map_fragment>\n${grain ? 'diffuseColor.rgb*=.62+.5*texture2D(grain,vF.xz*.8).r+.26*texture2D(grain,vF.zx*.23+.3).r;' : ''}`); };
  mat.customProgramCacheKey = () => grain ? 'cut-grain' : 'cut'; return mat;
}
