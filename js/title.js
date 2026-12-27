// Title screen: the knight's own shield, sword and axe, bloodied, crossed behind a skull on black.
import * as T from 'three';
import { V, rnd, clamp, damp } from './rig.js';
import { Stains } from './blood.js';
import { makeSkull } from './detail.js';
import { sculptSkull } from './skull.js';
import { makeCrown } from './crown.js';

const SKULL = 'new'; // the skull on the title screen: 'new' (sculpted) or 'old' (the first one)

export class Title {
  constructor(P) {
    const s = this.scene = new T.Scene(); s.background = new T.Color(0x000000); this.cam = new T.PerspectiveCamera(30, 1, .1, 30); this.t = 0; this.mx = this.my = 0; const root = this.root = new T.Group(); s.add(root); const mats = new Map();
    // independent copies: own geometry and materials, so blood here never touches the fight and wear there never shows here
    const copy = src => { const c = src.clone(true), drop = []; c.traverse(m => { if (!m.isMesh) return; if (!m.material.isMeshStandardMaterial) { drop.push(m); return; } m.geometry = m.geometry.clone(); if (!mats.has(m.material)) mats.set(m.material, m.material.clone()); m.material = mats.get(m.material); m.visible = m.castShadow = m.receiveShadow = true; }); drop.forEach(m => m.removeFromParent()); c.visible = true; c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.setScalar(1); const g = new T.Group(); g.add(c); root.add(g); return g; };
    const lay = (g, tilt, mid, x, y, z, k) => { g.rotation.set(0, Math.PI / 2, tilt, 'ZYX'); g.scale.setScalar(k); g.position.set(x + Math.sin(tilt) * mid * k, y - Math.cos(tilt) * mid * k, z); };
    const axe = copy(P.axe), sword = copy(P.sword), shield = copy(P.shield), skull = copy(SKULL === 'old' ? makeSkull(3, 2.4) : sculptSkull()); lay(axe, .82, .2, 0, .06, -.2, 1.02); lay(sword, -.86, .42, .02, .05, -.1, 1.5); shield.scale.setScalar(1.36); shield.position.set(0, .06, .02); shield.rotation.set(-.04, 0, 0); this.skull = skull; skull.scale.setScalar(3.15); skull.position.set(0, -.27, .34); skull.rotation.set(.1, -.1, .03);
    const crown = makeCrown(.0735, .098); crown.position.set(.004, .047, -.013); crown.rotation.set(-.05, .12, -.25, 'ZYX'); skull.add(crown); // slipped over to the right
    root.updateMatrixWorld(true); const st = this.st = new Stains([root]), soak = (o, x, y, z, r, a) => st.splash(o.children[0].localToWorld(V(x, y, z)), r, a);
    for (const [y, r] of [[.95, .5], [.7, .42], [.42, .28]]) soak(sword, 0, y, 0, r, .9); for (const z of [.36, .2, -.32, -.16]) soak(axe, 0, .8 + rnd(-.12, .12), z, .34, .95); soak(axe, 0, .25, 0, .25, .5);
    for (const [x, y, r, a] of [[-.17, .24, .3, .95], [.2, .05, .24, .8], [.12, .3, .16, .7], [-.2, -.12, .22, .8]]) soak(shield, x, y, .05, r, a); this.bloody(st);
    // wet runs: from the sockets, off the shield's edge, down the blades
    const wet = new T.MeshStandardMaterial({ color: 0x4a0303, roughness: .14 }), run = (o, x, y, z, L, r) => { const p = o.children[0].localToWorld(V(x, y, z)), m = new T.Mesh(new T.CapsuleGeometry(r, L, 4, 8), wet), d = new T.Mesh(new T.SphereGeometry(r * 1.75, 10, 8), wet); m.position.set(p.x, p.y - L / 2, p.z); m.scale.z = .5; d.position.set(p.x, p.y - L, p.z); d.scale.set(1, 1.35, .7); root.attach(m); root.attach(d); this.src.push(d.position.clone()); }; this.src = [];
    run(skull, .031, -.018, .08, .17, .0085); run(skull, -.028, -.018, .08, .1, .007); this.dribble(skull, st, wet, -.0028, -.0925, .075, .0062); run(shield, -.13, -.3, .02, .13, .007); run(shield, .17, -.24, .02, .09, .006); run(axe, 0, .55, .28, .1, .008); run(axe, 0, 1.12, -.3, .07, .007); run(sword, 0, .8, -.03, .09, .006);
    this.drops = this.src.map((p, i) => { const m = new T.Mesh(new T.SphereGeometry(.011, 8, 6), wet); m.scale.set(1, 1.6, 1); m.visible = false; root.add(m); return { m, p, t: -rnd(1, 7) - i * .4 }; });
    const n = 70, e = this.em = { p: new Float32Array(n * 3), s: Array.from({ length: n }, () => ({ v: rnd(.05, .22), a: rnd(6.28) })) }; for (let i = 0; i < n; i++) e.p.set([rnd(-2.6, 2.6), rnd(-1.8, 1.8), rnd(-1.6, .9)], i * 3); const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(e.p, 3)); this.eg = eg; s.add(new T.Points(eg, new T.PointsMaterial({ color: 0xc2391a, size: .014, transparent: true, opacity: .7, depthWrite: false })));
    const key = new T.SpotLight(0xffecd6, 62, 0, .55, .6); key.position.set(-2.4, 3, 4.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .01; s.add(key, key.target); this.key = key;
    const red = new T.PointLight(0xff2412, 26); red.position.set(.3, -1.1, -1.3); const red2 = new T.PointLight(0xff3a1c, 7); red2.position.set(0, -1.5, 1.4); const cool = new T.DirectionalLight(0x9db8e8, 1.5); cool.position.set(2.6, 1.6, -1.8); const fill = new T.DirectionalLight(0xffe4cc, .75); fill.position.set(1.5, .3, 4); s.add(red, red2, cool, fill, new T.HemisphereLight(0x6a6470, 0x2a0d08, .7));
    addEventListener('mousemove', ev => { this.tx = ev.clientX / innerWidth * 2 - 1; this.ty = ev.clientY / innerHeight * 2 - 1; });
  }
  // blood from the gap in the lower teeth: it wells up at the gum, keeps to the face of the jaw all the way down, then hangs off the chin
  dribble(skull, st, wet, x, y, hang, r) {
    const p = skull.children[0].localToWorld(V(x, y, 0)), ray = new T.Raycaster(), Z = V(0, 0, -1), L = []; for (let i = 0; i < 90; i++) { const wy = p.y - i * .005, h = (ray.set(V(p.x + Math.sin(i * .33) * .0022, wy, 2), Z), ray.intersectObject(skull.children[0], true)[0]); if (!h || (L.length && h.point.z < L.at(-1).z - .035)) { if (L.length > 4) break; if (!h) continue; L.length = 0; } L.push(h.point.clone().add(V(0, 0, r * .25))); }
    const top = L[0], chin = L.at(-1), end = V(chin.x, chin.y - hang, chin.z), add = (g, q, sx, sy, sz) => { const m = new T.Mesh(g, wet); m.position.copy(q); m.scale.set(sx, sy, sz); this.root.attach(m); };
    add(new T.TubeGeometry(new T.CatmullRomCurve3([...L.filter((_, i) => i % 3 === 0 || i === L.length - 1), V(chin.x, chin.y - hang * .5, chin.z), end]), 60, r, 8), V(), 1, 1, 1); add(new T.SphereGeometry(r * 1.75, 10, 8), end, 1, 1.35, .7); add(new T.SphereGeometry(r * 2, 12, 8), top, 1.5, .85, .6); st.splash(top, .055, 1); this.src.push(end);
  }
  bloody(st) { for (const [x, y, z, r, a] of [[.03, .085, .02, .2, 1], [-.05, .0, .05, .13, .9], [.03, -.075, .06, .1, .8]]) st.splash(this.skull.children[0].localToWorld(V(x, y, z)), r, a); }
  // fills and centres on the room the page leaves for it, #art, whatever the window's shape
  size(w, h) { const a = w / h, A = document.getElementById('art'); if (A?.offsetHeight) this.room = [A.offsetTop, A.offsetHeight, A.offsetWidth]; const [top, tall, wide] = this.room || [h * .2, h * .62, w * .44], view = Math.max(1.86 * h / tall, 1.8 * h / wide); this.cam.aspect = a; this.view = view; this.low = view * ((top + tall / 2) / h - .5); this.cam.position.z = view / 2 / Math.tan(15 * Math.PI / 180); this.cam.updateProjectionMatrix(); }
  update(dt) {
    this.t += dt; const t = this.t; this.mx = damp(this.mx, this.tx || 0, 3, dt); this.my = damp(this.my, this.ty || 0, 3, dt); this.root.rotation.set(Math.sin(t * .41) * .035 + this.my * .09, Math.sin(t * .33) * .15 + this.mx * .2, 0); this.cam.position.y = (this.low || 0); this.key.position.x = -2.4 + Math.sin(t * .5) * 1.1; this.key.intensity = 62 + Math.sin(t * 7.1) * 3 + Math.sin(t * 11.7) * 2;
    for (const d of this.drops) { d.t += dt; if (d.t < 0) { d.m.visible = false; continue; } const y = d.p.y - 2.4 * d.t * d.t; d.m.visible = true; d.m.position.set(d.p.x, y, d.p.z); if (y < -2.2) d.t = -rnd(2, 9); }
    this.em.s.forEach((q, i) => { let y = this.em.p[i * 3 + 1] + q.v * dt; if (y > 1.9) y = -1.9; this.em.p[i * 3 + 1] = y; this.em.p[i * 3] += Math.sin(t * .8 + q.a) * .05 * dt; }); this.eg.attributes.position.needsUpdate = true;
  }
}
