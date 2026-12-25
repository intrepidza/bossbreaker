// Red warning circles lying on the water, any number in one draw: a bright rim, and a fill that grows until the blow.
import * as T from 'three';

export class Circles {
  constructor(scene, max, y) {
    const q = this.q = new T.InstancedBufferGeometry(), at = (n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(T.DynamicDrawUsage); q.setAttribute(n, a); return a; }; this.max = max;
    q.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); q.setIndex([0, 2, 1, 0, 3, 2]); this.c = at('c', 4); this.r = at('r', 1); q.instanceCount = 0;
    this.mesh = new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute vec4 c; attribute float r; varying vec2 v; varying float k,a,R; void main(){ v=position.xz; k=c.z; a=c.w; R=r; gl_Position=projectionMatrix*viewMatrix*vec4(c.x+position.x*r,' + y.toFixed(3) + ',c.y+position.z*r,1.); }',
      fragmentShader: 'varying vec2 v; varying float k,a,R; void main(){ float d=length(v); if(d>1.||a<.01)discard; float w=.15/R, edge=smoothstep(1.-w,1.-w*.5,d), fill=smoothstep(k,k-.12,d), hot=smoothstep(.72,1.,k); float al=(edge*.9+fill*(.34+hot*.3)*min(1.,2.2/R)+.1*min(1.,2.2/R))*a; gl_FragColor=vec4(mix(vec3(.85,.03,.02),vec3(1.,.3,.16),edge*.4+hot*.5),al); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  set(L) { const n = Math.min(L.length, this.max); for (let i = 0; i < n; i++) { const q = L[i]; this.c.setXYZW(i, q.x, q.z, q.k, q.a); this.r.setX(i, q.r); } this.q.instanceCount = n; this.mesh.visible = n > 0 && this.on !== false; this.c.needsUpdate = this.r.needsUpdate = true; }
}
