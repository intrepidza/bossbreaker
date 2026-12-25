// Mother Veyra, the Bell Below. A starved nun with a cracked bell for a head and a second bell on a chain.
// She fights by toll: the number of strokes says what is coming. One: the chain sweeps round (orange, block it or roll). Two: the bell drops from the dark (red, get out, then jump the wave).
// Stage 1 of her fight: body, walk, two attacks. Shared rules (damage, stagger, shock) come from Boss.
import * as T from 'three';
import { V, I, NC, Rig, pose, makeClip, sample, clamp, lerp, damp, smooth, wrap, turn, segDist, rnd } from './rig.js';
import { Boss } from './boss.js';
import { Sheet, no, mix } from './mouth.js';
import { Stains } from './blood.js';
import { sfx } from './audio.js';
import { WATER } from './crypt.js';

const TAU = Math.PI * 2, C = h => new T.Color(h), LINKS = 46, LINK = .135, FLOOR = .07;
const HUE = { cloth: C(0x2b2830), clothHi: C(0x4c4654), wet: C(0x101318), skin: C(0x8f8676), skinLo: C(0x4d463e), bruise: C(0x4a3a44), linen: C(0x8d8471), linenLo: C(0x4e463a), bronze: C(0x6e4f26), green: C(0x3d5a4c), dark: C(0x0d0a07), edge: C(0xa98446) };
const arms = (rx, ry, rz, lx, ly, lz, o = {}) => ({ rx, ry, rz, bx: 0, by: -.5, bz: .6, lx, ly, lz, sx: 0, sy: -.5, sz: .6, ...o });
const REST = pose({ hp: .1, cp: .3, np: .16, ...arms(-.62, 1.75, .55, .34, 2.35, .72) });
const L = { // the two attacks, told in tolls
  sweep: { name: 'Chain sweep', tolls: [[.12, 'amber']], hot: ['amber', .1, 1.75], swing: { t0: 1.22, t1: 1.66, from: -2.35, to: 1.75, r: 5.7 }, dmg: 34,
    keys: [[0, { _: 1 }], [.5, { cw: -.5, hw: -.28, hp: .05, cp: .12, np: -.1, ...arms(-1.35, 2.1, -.35, .55, 2.0, .7) }], [1.18, { cw: -.82, hw: -.42, cp: .1, ...arms(-1.4, 2.35, -.75, .7, 1.9, .5) }], [1.42, { cw: .12, hw: .05, hp: .26, cp: .34, ...arms(-.5, 2.15, 1.65, .6, 2.2, -.1) }], [1.66, { cw: .85, hw: .4, hp: .24, np: .2, ...arms(.75, 1.95, 1.3, .9, 2.1, -.4) }], [2.05, { cw: .92, hw: .44, hy: -.22, ...arms(.85, 1.55, 1.0, .9, 2.0, -.3) }], [2.7, { cw: .5, hy: -.12 }], [3.25, { _: 1 }]] },
  drop: { name: 'Bell drop', tolls: [[.12, 'red'], [.6, 'red']], hot: ['red', .1, 2.45], fall: { up0: .62, up1: 1.2, mark: .95, lock: 1.98, land: 2.42, lull: .5, back0: 3.35, back1: 4.1, r: 1.95 }, dmg: 48,
    keys: [[0, { _: 1 }], [.55, { hy: -.3, hp: .3, cp: .4, ...arms(-.5, 1.5, .8, .2, 1.6, .9) }], [1.05, { hy: .12, hp: -.1, cp: -.12, np: -.55, ...arms(-.42, 4.7, .3, .3, 4.4, .35) }], [1.95, { np: -.6, ...arms(-.45, 4.85, .15, .3, 4.6, .2) }], [2.36, { hy: -.32, hp: .52, cp: .5, np: .3, ...arms(-.3, 1.75, 1.55, .3, 1.7, 1.45) }], [2.6, {}], [3.3, { hy: -.24, hp: .4 }], [3.75, { hp: -.05, cp: .02, np: .1, cw: -.3, ...arms(-.7, 2.4, -.1, .1, 2.5, .3) }], [4.35, { _: 1 }]] },
  stagger: { name: 'Staggered', keys: [[0, { _: 1 }], [.16, { hp: -.15, cp: -.35, np: -.4, ...arms(-1.3, 2.9, .2, 1.3, 2.9, .2) }], [.75, { hy: -1.05, hp: .6, cp: .55, np: .55, ...arms(-.62, .45, 1.0, .62, .45, 1.0) }], [3.3, {}], [3.95, { _: 1 }]] },
  daze: { name: 'Dazed', keys: [[0, { _: 1 }], [.12, { hp: -.12, cp: -.3, np: -.35, ...arms(-1.2, 2.6, .1, 1.1, 2.7, .1) }], [.5, { hy: -.3, hp: .4, cp: .45, np: .4, ...arms(-.7, 1.4, .9, .6, 1.5, .9) }], [1.1, {}], [1.5, { _: 1 }]] },
  taunt: { name: 'Taunt', tolls: [[.5, 'amber'], [1.1, 'amber']], keys: [[0, { _: 1, hp: .3, cp: .55, np: .6 }], [.45, { hp: 0, cp: 0, np: -.3, ...arms(-1.1, 2.2, .7, 1.1, 2.7, .7) }], [1.7, {}], [2.2, { _: 1 }]] },
  triumph: { name: 'Requiem', tolls: [[.9, 'amber'], [2.3, 'amber']], keys: [[0, { _: 1 }], [.8, { hp: .22, cp: .48, np: .5, ...arms(-.2, 2.35, .8, .2, 2.35, .8) }], [3.2, {}], [3.9, { _: 1 }]] },
  die: { name: 'Falls', dur: 99, keys: [[0, { _: 1 }], [.2, { hp: -.2, cp: -.4, np: -.5, ...arms(-1.4, 3.1, .3, 1.4, 3.1, .3) }], [1.1, { hy: -1.1, hp: .5, cp: .45, np: .5, ...arms(-.6, .5, .9, .6, .5, .9) }], [1.9, { hy: -1.15, hp: .8, cp: .7 }], [2.9, { hy: -1.5, hp: 1.3, cp: .6, np: .2, ...arms(-.8, .2, 1.8, .7, .2, 1.9) }]] },
};
const VC = Object.fromEntries(Object.entries(L).map(([k, d]) => [k, makeClip(REST, d)])), MOVES = ['sweep', 'drop'];

// ---------- body ----------
const cloth = (q, wet = 0) => { const n = no(q[0] * 9, q[1] * 5, q[2] * 9), k = mix(HUE.cloth, HUE.clothHi, smooth(clamp((n - .35) * 2))); return mix(k, HUE.wet, wet, k).multiplyScalar(.8 + .4 * no(q[0] * 70, q[1] * 70, q[2] * 70)); };
const flesh = q => { const k = mix(HUE.skin, HUE.skinLo, smooth(clamp((no(q[0] * 11 + 3, q[1] * 11, q[2] * 11) - .4) * 2.2))); return mix(k, HUE.bruise, smooth(clamp((no(q[0] * 6, q[1] * 6 + 9, q[2] * 6) - .58) * 5)) * .6, k).multiplyScalar(.85 + .3 * no(q[0] * 90, q[1] * 90, q[2] * 90)); };
function limb(S, len, r0, r1, knob) { S.grid(12, 18, (u, v) => { const a = u * TAU, y = lerp(-.03, len + .03, v), t = clamp(y / len), r = lerp(r0, r1, t) * (1 - .28 * Math.sin(t * Math.PI)) + knob * (Math.exp(-((t / .07) ** 2)) + Math.exp(-(((t - 1) / .06) ** 2))) + .004 * Math.sin(a * 3 + 1) * Math.sin(t * 9); return [Math.cos(a) * r, y, Math.sin(a) * r]; }, (u, v, q) => flesh(q), true); }
const BELL = [[.03, .02], [.12, .015], [.2, -.03], [.255, -.12], [.275, -.3], [.3, -.5], [.345, -.66], [.42, -.79], [.475, -.86], [.485, -.9], [.47, -.905]]; // radius, height, from the crown down
function bell(k, crack, seed) { // k: size. Returns the bell with its glowing throat and the light that leaks from the crack
  const g = new T.Group(), S = new Sheet(), IN = new Sheet(), P = BELL.length - 1, at = v => { const f = v * P, i = Math.min(P - 1, Math.floor(f)), u = f - i; return [lerp(BELL[i][0], BELL[i + 1][0], u) * k, lerp(BELL[i][1], BELL[i + 1][1], u) * k]; };
  const line = v => .5 * Math.sin(v * 9 + seed) * .09 + .05 * Math.sin(v * 23 + seed * 2) + .03 * Math.sin(v * 51), wide = v => crack ? .13 * smooth(clamp((v - .28) / .66)) + .018 : 0, away = (a, v) => Math.abs(wrap(a - .16 - line(v)));
  S.grid(72, 44, (u, v) => { const a = u * TAU, [r, y] = at(v), band = Math.abs(v - .34) < .02 || Math.abs(v - .68) < .02 || Math.abs(v - .74) < .012 ? .009 * k : 0, d = crack && v > .28 ? Math.max(0, 1 - away(a, v) / (wide(v) * 1.5)) : 0, chip = crack && v > .9 && away(a, .95) < .2 ? .06 * k * (v - .9) * 10 : 0, R = r + band - d * .03 * k + (no(Math.cos(a) * 5, v * 9, Math.sin(a) * 5 + seed) - .5) * .008 * k; return [Math.sin(a) * R, y + chip, Math.cos(a) * R]; },
    (u, v, q) => { const a = u * TAU, n = no(q[0] * 7 / k + seed, q[1] * 5 / k, q[2] * 7 / k), c = mix(HUE.bronze, HUE.green, smooth(clamp((n - .46) * 4)) * .85); mix(c, HUE.edge, smooth(clamp((v - .9) * 9)) * .5, c); if (Math.sin(a * 24) * Math.sin(v * 60) > .55 && v > .42 && v < .62) mix(c, HUE.dark, .5, c); if (crack && v > .28) mix(c, HUE.dark, clamp(1.4 - away(a, v) / wide(v)), c); return c.multiplyScalar(.75 + .5 * no(q[0] * 60 / k, q[1] * 60 / k, q[2] * 60 / k)); });
  IN.grid(36, 14, (u, v) => { const a = u * TAU, [r, y] = at(lerp(.12, 1, v)); return [Math.sin(a) * r * .93, y + .004, Math.cos(a) * r * .93]; }, (u, v) => new T.Color(lerp(1, .28, v), lerp(1, .28, v), lerp(1, .28, v)), true);
  const bronze = new T.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .46, side: T.DoubleSide }), throat = new T.MeshStandardMaterial({ color: 0x0a0705, roughness: .9, side: T.DoubleSide, emissive: 0xff7a1a, emissiveIntensity: .12 }); throat.onBeforeCompile = s => { s.vertexShader = 'attribute vec3 color; varying float gl;\n' + s.vertexShader.replace('#include <project_vertex>', 'gl=color.r;\n#include <project_vertex>'); s.fragmentShader = 'varying float gl;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=gl;'); };
  g.add(S.mesh(bronze)); const inn = IN.mesh(throat); inn.castShadow = false; inn.userData.clean = true; g.add(inn);
  if (crack) { const G = new Sheet(); G.grid(1, 40, (u, v0) => { const v = lerp(.3, 1, v0), [r, y] = at(v), a = .16 + line(v) + (u - .5) * wide(v) * 1.5; return [Math.sin(a) * (r - .012 * k), y, Math.cos(a) * (r - .012 * k)]; }, () => new T.Color(1, 1, 1)); const m = new T.MeshBasicMaterial({ color: 0xff7a1a, side: T.DoubleSide, transparent: true, opacity: .2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), e = G.mesh(m); e.castShadow = false; g.add(e); g.userData.leak = m; }
  for (const a of [0, 2.09, 4.19]) { const t = new T.Mesh(new T.TorusGeometry(.075 * k, .024 * k, 7, 14), bronze); t.position.set(Math.sin(a) * .05 * k, .05 * k, Math.cos(a) * .05 * k); t.rotation.y = a; t.castShadow = true; g.add(t); }
  const tongue = new T.Group(); tongue.position.y = -.08 * k; const rod = new T.Mesh(new T.CylinderGeometry(.018 * k, .026 * k, .74 * k, 7), bronze), ball = new T.Mesh(new T.SphereGeometry(.095 * k, 14, 10), bronze); rod.position.y = -.37 * k; ball.position.y = -.77 * k; ball.scale.y = 1.25; tongue.add(rod, ball); g.add(tongue); g.userData.tongue = tongue; g.userData.throat = throat; return g;
}
function makeVeyra(scene) {
  const rig = new Rig({ claws: true, pivot: 2, hipH: 2.15, spine: .5, neckY: .72, neckZ: .05, shW: .4, shY: .6, shZ: 0, ua: 1.12, fa: 1.18, hipW: .22, th: 1.08, sh: 1.08, hockY: .1, hockZ: 0, stance: [.3, .12], walk: 1.2, run: 4, strideW: 1.7, strideR: 2.6, liftW: .12, liftR: .3, heel: .1, stepMin: .5, stepT: .34, flK: 90, flC: 9 }, scene);
  const mk = o => new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: T.DoubleSide, ...o }), robeMat = mk({}), habit = mk({}), skin = mk({ roughness: .62 }), sway = { value: V() };
  // the skirt: heavy wet folds down to the water. It lags behind her, and spreads instead of sinking when she kneels
  robeMat.onBeforeCompile = s => { s.uniforms.sway = sway; s.vertexShader = 'uniform vec3 sway;\n' + s.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition; { vec4 w=modelMatrix*vec4(transformed,1.); float lo=clamp(-position.y/2.1,0.,1.); vec3 hip=modelMatrix[3].xyz; w.xyz+=sway*lo*lo; float fall=.05+.03*sin(position.x*9.+position.z*7.)-w.y; if(fall>0.){ vec2 o=normalize(w.xz-hip.xz+1e-4); w.xz+=o*fall*.62; w.y=.05+.05*sin(o.x*13.+w.x*3.)*fall; } mvPosition=viewMatrix*w; } gl_Position=projectionMatrix*mvPosition;`); };
  const robe = new Sheet(); robe.grid(84, 34, (u, v) => { const a = u * TAU, y = lerp(.16, -2.12, v), fold = Math.sin(a * 11 + Math.sin(a * 3) * 1.4 + v * 1.2) * .6 + Math.sin(a * 19 + v * 2) * .3, r = lerp(.24, .74, Math.pow(v, .8)) * (1 + fold * .13 * smooth(v * 1.3)), rag = v > .93 ? (no(a * 5, 3, 1) - .35) * .22 * (v - .93) / .07 : 0; return [Math.cos(a) * r * 1.06, y + rag, Math.sin(a) * r * .94]; }, (u, v, q) => cloth(q, smooth(clamp((v - .72) / .24)) * .85), true); const rm = robe.mesh(robeMat); rm.frustumCulled = false; rig.hips.add(rm);
  // gaunt trunk in a torn habit, ribs showing where it has rotted through
  const body = new Sheet(), bare = new Sheet(); body.grid(40, 26, (u, v) => { const a = u * TAU, y = lerp(-.36, .68, v), r = (v < .35 ? lerp(.225, .2, v / .35) : v < .8 ? lerp(.2, .36, smooth((v - .35) / .45)) : lerp(.36, .13, smooth((v - .8) / .2))) * (1 + .05 * Math.sin(a * 9 + y * 8)); return [Math.cos(a) * r * 1.12, y, Math.sin(a) * r * .74]; }, (u, v, q) => cloth(q), true);
  bare.grid(26, 34, (u, v) => { const a = lerp(.22, .78, u) * Math.PI, y = lerp(-.2, .5, v), r = (v < .4 ? lerp(.2, .26, v / .4) : lerp(.26, .345, smooth((v - .4) / .6))) + .012, rib = Math.sin(y * 62 + Math.abs(Math.cos(a)) * 5) * .014 * (1 - Math.exp(-((Math.cos(a) / .12) ** 2))), rag = 1 - .25 * no(u * 7, v * 7, 5); return [Math.cos(a) * r * 1.12 * (.7 + .3 * rag), y, Math.sin(a) * r * .74 + rib + .006]; }, (u, v, q) => { const e = Math.min(u, 1 - u, v, 1 - v) * 9 + no(q[0] * 22, q[1] * 22, 1) - .75, k = flesh(q); if (Math.sin(q[1] * 62) < -.35) mix(k, HUE.skinLo, .65, k); return mix(cloth(q), k, clamp(e * 2.5)); });
  rig.chest.add(body.mesh(habit), bare.mesh(skin));
  // wimple and ragged mantle over the shoulders, a strip of linen down the front, a girdle of little bells
  const veil = new Sheet(); veil.grid(64, 16, (u, v) => { const a = u * TAU, f = Math.sin(a * 13 + 1) * .5 + Math.sin(a * 7) * .5, r = lerp(.13, .56, Math.pow(v, .72)) * (1 + f * .09 * v), y = .7 - v * .52 - .2 * v * v + (v > .85 ? (no(a * 6, 1, 7) - .4) * .3 * (v - .85) / .15 : 0); return [Math.cos(a) * r * 1.12, y + .1 * v * Math.abs(Math.cos(a)), Math.sin(a) * r * .84]; }, (u, v, q) => mix(HUE.linen, HUE.linenLo, clamp(no(q[0] * 8, q[1] * 8, q[2] * 8) * .9 + v * .35)).multiplyScalar(.75 + .4 * no(q[0] * 60, q[1] * 60, q[2] * 60)), true); rig.chest.add(veil.mesh(habit));
  const strip = new Sheet(); for (const s of [1, -1]) strip.grid(8, 24, (u, v) => { const x = (u - .5) * lerp(.2, .3, v), y = .1 - v * 1.55; return [x + .03 * Math.sin(v * 7), y + (v > .94 ? (no(u * 9, s, 2) - .5) * .16 : 0), s * (lerp(.2, .62, Math.pow(clamp((v + .06) * .75), .8)) * .97 + .035 + .02 * Math.sin(u * 9 + v * 5))]; }, (u, v, q) => mix(HUE.linen, HUE.linenLo, clamp(no(q[0] * 9, q[1] * 6, 3) + v * .5)).multiplyScalar(.7)); const sm = strip.mesh(robeMat); sm.frustumCulled = false; rig.hips.add(sm);
  const small = new T.MeshStandardMaterial({ color: 0x7a5c2c, metalness: .6, roughness: .42 }), bg = new T.LatheGeometry(BELL.map(([r, y]) => new T.Vector2(r * .13, y * .13)), 12), girdle = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + .2, m = new T.Mesh(bg, small); m.position.set(Math.cos(a) * .27, .06, Math.sin(a) * .235); m.castShadow = true; m.userData.noCut = true; rig.hips.add(m); girdle.push(m); } const rope = new T.Mesh(new T.TorusGeometry(.255, .026, 7, 30).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0x5b4a33, roughness: 1 })); rope.scale.z = .9; rope.position.y = .1; rig.hips.add(rope);
  // a long wasted neck running up into the bell
  const nk = new Sheet(); nk.grid(14, 16, (u, v) => { const a = u * TAU, y = lerp(-.12, .5, v), r = .085 * (1 - .2 * Math.sin(v * Math.PI)) + .012 * Math.max(0, Math.sin(a * 2 + .6)) ** 3; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, (u, v, q) => mix(flesh(q), HUE.dark, smooth(clamp((v - .45) * 2)))); rig.neck.add(nk.mesh(skin));
  const head = new T.Group(); head.position.set(0, .92, 0); rig.neck.add(head); const big = bell(1.06, true, 1.7); head.add(big); const mouth = new T.Object3D(); mouth.position.set(0, .12, .28); rig.neck.add(mouth);
  // arms like peeled sticks, sleeves rotted to rags, fingers with a joint too many
  const palm = [], curl = [];
  rig.side.forEach((f, i) => {
    const a = new Sheet(), b = new Sheet(), sl = new Sheet(), h = new Sheet(); limb(a, 1.12, .072, .052, .02); limb(b, 1.18, .056, .036, .022); f.ua.add(a.mesh(skin)); f.fa.add(b.mesh(skin));
    sl.grid(26, 14, (u, v) => { const A = u * TAU, r = lerp(.125, .15, v) * (1 + .12 * Math.sin(A * 6 + v * 4)), y = lerp(-.07, .62, v) + (v > .8 ? (no(A * 3, i, 4) - .4) * .34 * (v - .8) / .2 : 0); return [Math.cos(A) * r, y, Math.sin(A) * r]; }, (u, v, q) => cloth(q), true); f.ua.add(sl.mesh(habit));
    h.grid(14, 12, (u, v) => { const A = u * TAU, y = lerp(-.05, .17, v), w = lerp(.036, .066, smooth(v * 1.3)) * (v > .9 ? .8 : 1); return [Math.cos(A) * w, y, Math.sin(A) * w * .5 - (Math.sin(A) < 0 ? .006 * Math.max(0, Math.cos(Math.cos(A) * 9)) * v : 0)]; }, (u, v, q) => flesh(q), true); f.hand.add(h.mesh(skin));
    for (let k = 0; k < 5; k++) { const th = k === 4, g = new T.Group(); g.position.set(th ? -f.s * .055 : (k - 1.5) * .034, th ? .05 : .16, th ? .015 : .003); g.rotation.set(th ? .4 : .3, 0, th ? f.s * .8 : -(k - 1.5) * .1); f.hand.add(g); let j = g; for (const [ln, r] of th ? [[.085, .015], [.075, .012]] : [[.1, .0145], [.085, .0125], [.075, .0105]]) { const S = new Sheet(); S.grid(8, 7, (u, v) => { const A = u * TAU, t = v, R = r * (1 - .22 * Math.sin(t * Math.PI)) * (v === 1 || v === 0 ? .75 : 1); return [Math.cos(A) * R, t * ln, Math.sin(A) * R]; }, (u, v, q) => flesh([q[0] + k, q[1] + i, q[2]]), true); j.add(S.mesh(skin)); const nx = new T.Group(); nx.position.y = ln; j.add(nx); curl.push({ g: nx, i, k }); j = nx; } const nail = new T.Mesh(new T.ConeGeometry(.0085, .055, 6), new T.MeshStandardMaterial({ color: 0x1a1512, roughness: .4 })); nail.position.y = .022; j.add(nail); }
    const o = new T.Object3D(); o.position.set(0, .12, .03); f.hand.add(o); palm.push(o);
  });
  // the chain and the drowned bell at the end of it live in the world, not on her
  const iron = new T.MeshStandardMaterial({ color: 0x4a4038, metalness: .7, roughness: .42, emissive: 0xff6a12, emissiveIntensity: 0 }), chain = new T.InstancedMesh(new T.TorusGeometry(.052, .0165, 6, 12).scale(.72, 1.35, 1), iron, LINKS); chain.castShadow = true; chain.frustumCulled = false; const weight = bell(.86, false, 4.1); scene.add(chain, weight); weight.traverse(m => { if (m.isMesh) m.frustumCulled = false; });
  const lamp = new T.PointLight(0xff8a30, 0, 9, 1.8); lamp.position.set(0, .05, .1); rig.neck.add(lamp);
  const H = rig.neck; return { rig, skins: [], stains: new Stains([rig.root]), sway, head, big, mouth, girdle, chain, iron, weight, lamp, palm, curl, eyes: mouth, skull: mouth,
    caps: [[rig.hips, V(0, -1.75, 0), rig.hips, V(0, 0, 0), .5], [rig.hips, V(0, 0, 0), rig.chest, V(0, .5, 0), .34], [H, V(0, .15, 0), H, V(0, .75, 0), .4], ...rig.side.flatMap(f => [[f.ua, V(), f.fa, V(), .1], [f.fa, V(), f.hand, V(), .09]])] };
}

// ---------- the fight ----------
const a = V(), b = V(), c3 = V(), pa = V(), pb = V(), pt = V(), qt = new T.Quaternion(), UP = V(0, 1, 0), AMBER = C(0xff8420), RED = C(0xff1208);
export class Veyra extends Boss {
  constructor(g, crypt) { super(g, makeVeyra, 'Mother Veyra, The Bell Below'); this.crypt = crypt; this.rig.onStep = sp => { sfx.bigStep(.35); }; }
  get short() { return 'Mother Veyra'; } get clips() { return VC; } get moves() { return MOVES; } get crits() { return false; } get tall() { return .62; } get epitaph() { return 'The bell is silent'; }
  greet() { this.toll('amber', .7); } cry() { sfx.knell(1.35, .3); this.ring(6); } makeWounds() { return { cut() { }, reset() { }, update() { } }; } // lasting wounds come later
  show(on) { for (const o of [this.rig.root, this.chain, this.weight, ...this.trails.map(t => t.m)]) o.visible = on; if (!on) this.ablaze.fire.visible = false; }
  leave() { this.reset(); }
  reset() {
    this.hp = this.hpMax = 1400; Object.assign(this, { posture: 0, postT: 0, phase: 1, state: 'stalk', clip: null, t: 0, wait: 2, last: '', queue: [], air: null, riposted: false, shock: 0, arcT: 0, bleed: 0, burn: 0, burnT: 0, bleedT: 0, guard: 0, due: false, feed: 0, surge: 0, eyeFlash: 0, eyeRed: 0, rate: 1, pace: 0, heat: 0, heatRed: 0, lastHot: 0, fell: false, crowed: false, crowT: 0, spot: null, dec: null });
    this.pos.set(0, 0, 5.5); this.vel.set(0, 0, 0); this.push = V(); this.rig.yaw = Math.PI; this.rig.S = 1; this.rig.blend = 1; this.rig.resetFeet(); this.stains.clear(); this.rig.apply(REST, .001); this.swing = { x: 0, z: 0, vx: 0, vz: 0 }; this.swayV = V(); this.sway.value.set(0, 0, 0);
    if (this.head.parent !== this.rig.neck) this.rig.neck.add(this.head); this.head.position.set(0, .92, 0); this.head.rotation.set(0, 0, 0); this.loose = null;
    this.rig.root.updateMatrixWorld(true); this.palm[1].getWorldPosition(a); this.N = Array.from({ length: LINKS + 1 }, (_, i) => { const u = i / LINKS, p = V(a.x - u * 1.7, Math.max(FLOOR, a.y - u * LINKS * LINK * .7), a.z + u * 3.2); return { p, o: p.clone() }; }); this.goal = null; this.wv = V(); this.wq = new T.Quaternion(); for (let k = 0; k < 60; k++) this.drag(1 / 60);
  }
  act(n, fade = .16) { if (!VC[n]) return; this.rig.fade(fade); this.state = n; this.clip = VC[n]; this.t = 0; this.hit = new Set(); this.evDone = new Set(); if (MOVES.includes(n)) this.last = n; this.dec = null; this.goal0 = null; this.landed = false; }
  stop(wait) { this.rig.fade(.3); this.state = 'stalk'; this.clip = null; this.goal = null; this.wait = wait ?? rnd(.4, 1.15); }
  lose(d) { this.hp -= d; return false; } // no enrage yet: her second phase comes later
  ring(v) { this.swing.vx += (Math.random() - .5) * v; this.swing.vz += v * .8; }
  // one stroke: heard, and seen as a bright ring racing over the water and a blaze inside the bell
  toll(col, k = 1) { sfx.knell(col === 'red' ? .84 : 1, k); this.crypt.toll(this.pos.x, this.pos.z, col === 'red'); this.eyeFlash = 1; this.eyeRed = col === 'red' ? 1 : 0; this.heat = 1; this.heatRed = this.eyeRed; this.ring(9); this.g.shake(.22 * k); }
  kill() { const g = this.g; this.hp = 0; g.fx.clear(); if (this.dec) this.dec.dead = true; this.goal = null; this.vel.set(0, 0, 0); this.act('die', .1); sfx.knell(.7, 1); g.slow(.35, .9); if (g.mode === 'play') { g.onWin(); this.won = true; } else this.won = false; }

  update(h) {
    const g = this.g, R = this.rig, P = g.player; this.shock -= h; this.guard -= h;
    if (this.bleed > 0) { this.bleed -= h; if (this.alive && g.mode === 'play') { this.bleedT -= h; if (this.bleedT < 0) { this.bleedT = .05; R.hips.getWorldPosition(a); g.fx.drip(a.x + rnd(-.3, .3), a.y + rnd(0, .8), a.z + rnd(-.3, .3)); } this.sear(9 * h); } }
    if (this.postT > 0) this.postT -= h; else if (this.state !== 'stagger') this.posture = Math.max(0, this.posture - 5 * h);
    if (this.state === 'stalk') this.stalk(h); else this.play(h);
    this.push.multiplyScalar(Math.exp(-7 * h)); this.pos.addScaledVector(this.vel, h).addScaledVector(this.push, h * .55); const sp = this.vel.length(); R.feet(h, this.state === 'stalk' && sp > .2, this.vel);
    if (this.clip) sample(this.clip, this.t, this.target); else this.glide(h);
    R.apply(this.target, h); this.chainStep(h); this.cloth(h); if (this.state === 'sweep') this.sweepHit(h); this.eyeFlash = Math.max(0, this.eyeFlash - h * 1.5);
    const to = this.clip?.hot, on = to && this.t > to[1] && this.t < to[2]; if (on) this.heatRed = to[0] === 'red' ? 1 : 0; this.heat = damp(this.heat, on ? .62 : 0, on ? 5 : 3, h);
    if (this.loose) this.tumble(h);
  }
  // she does not hurry: a slow, lurching walk that never quite stops
  stalk(h) {
    const g = this.g, P = g.player, R = this.rig, d = this.dist(), to = this.toP(), diff = Math.abs(wrap(to - R.yaw)), on = g.mode === 'play' && P.hp > 0; if (P.hp <= 0 && g.mode === 'dead' && !this.crowed) { this.crowT += h; if (this.crowT > .6) { this.crowed = true; this.act('triumph', .4); return; } }
    R.yaw = turn(R.yaw, to, (on ? 1.55 : .5) * h); let f = 0;
    if (on && g.active) { const tame = this.tame; if (tame) this.wait = Math.max(this.wait, .8); this.wait -= h; f = d > 7.5 ? 2.1 : d > 2.9 ? 1.25 : 0; if (g.force) { const m = g.force; g.force = null; this.act(m); return; } if (this.wait <= 0 && !g.hold && !tame && diff < .7) { this.act(this.choose()); return; } }
    this.pace += h * (.55 + f * .5); const lurch = .55 + .75 * Math.max(0, Math.sin(this.pace * TAU)); const k = 1 - Math.exp(-4 * h); this.vel.x += (Math.sin(R.yaw) * f * lurch - this.vel.x) * k; this.vel.z += (Math.cos(R.yaw) * f * lurch - this.vel.z) * k;
    if (f && Math.floor(this.pace) !== this.lastPace) { this.lastPace = Math.floor(this.pace); sfx.bigStep(.4); g.fx.spray(this.pos.x, this.pos.z, 6, 1.5); }
  }
  choose() { const d = this.dist(), w = { sweep: d < 6 ? 3 : .2, drop: d > 5.5 ? 3 : 1.5 }; if (w[this.last]) w[this.last] *= .35; return Math.random() * (w.sweep + w.drop) < w.sweep ? 'sweep' : 'drop'; }
  glide(h) { const p = this.target, s = Math.sin(this.pace * TAU), k = clamp(this.vel.length() / 1.2), tm = this.g.time, br = Math.sin(tm * 1.1); p.set(REST); p[I.hy] += -.05 * k * Math.abs(s) + br * .012; p[I.hp] += .07 * k + .05 * k * s; p[I.hr] += .06 * k * Math.sin(this.pace * Math.PI); p[I.cw] += .1 * k * Math.sin(this.pace * Math.PI); p[I.cp] += br * .03; p[I.np] += -.05 * k * s + .05 * Math.sin(tm * .7); p[I.nr] += .1 * Math.sin(tm * .53); p[I.nw] = clamp(wrap(this.toP() - this.rig.yaw), -.6, .6); p[I.ry] += .05 * br; p[I.ly] += .06 * Math.sin(tm * .9 + 1); }
  play(h) {
    const c = this.clip, g = this.g, o = this.t, t = this.t += h, at = x => o < x && t >= x || x === 0 && o === 0; this.vel.multiplyScalar(Math.exp(-6 * h)); c.tolls?.forEach(([x, col]) => { if (at(x)) this.toll(col, this.state === 'triumph' ? .8 : 1); });
    if (this.state === 'sweep') { if (t < 1.1) this.rig.yaw = turn(this.rig.yaw, this.toP(), 1.7 * h); if (at(c.swing.t0)) { sfx.heavySwing(); sfx.gale(); g.shake(.3); } if (at(c.swing.t1 + .05)) { const w = this.N[LINKS].p; sfx.thud(.9); g.shake(.5); g.fx.spray(w.x, w.z, 34, 5); } }
    if (this.state === 'drop') this.dropStep(h, o, t, at);
    if (this.state === 'stagger') { if (at(.7)) { sfx.thud(.8); g.shake(.5); g.fx.spray(this.pos.x, this.pos.z, 26, 3.4); } if (t > 3.4) this.posture = 0; }
    if (this.state === 'die') { if (at(1.05)) { sfx.thud(.9); g.fx.spray(this.pos.x, this.pos.z, 30, 3.6); g.shake(.6); } if (at(2.05)) this.behead(); if (at(5.4) && this.won) g.onFallen(); return; }
    if (t >= c.dur) this.stop(this.state === 'taunt' ? 1.2 : undefined);
  }
  dropStep(h, o, t, at) {
    const F = this.clip.fall, g = this.g, P = g.player; if (t < F.lock) this.rig.yaw = turn(this.rig.yaw, this.toP(), 1.2 * h);
    if (at(F.up0)) { sfx.heavySwing(); const w = this.N[LINKS].p; g.fx.spray(w.x, w.z, 20, 4); }
    if (at(F.mark)) { this.spot = V(P.pos.x, 0, P.pos.z); const spot = this.spot, d = this.dec = g.fx.decal(() => { if (this.state !== 'drop') d.dead = true; return spot; }, F.r, F.land - F.mark, true); }
    if (t > F.mark && t < F.lock && this.spot) { const k = 1 - Math.exp(-7 * h), l = Math.hypot(P.pos.x, P.pos.z), m = Math.min(1, 14.6 / (l || 1)); this.spot.x += (P.pos.x * m - this.spot.x) * k; this.spot.z += (P.pos.z * m - this.spot.z) * k; } // it follows, then holds still for less than half a second
    if (at(F.lock)) sfx.glint(true);
    if (at(F.land)) { this.landed = true; const { x, z } = this.spot; sfx.slam(); sfx.knell(.62, .9); g.shake(1.15); g.stop(.05); g.fx.spray(x, z, 90, 8); g.fx.rocks(x, z, 8, 5); this.crypt.ripple(x, z, 1.6); if (Math.hypot(P.pos.x - x, P.pos.z - z) < F.r + .1 && P.pos.y < 1.6) P.take({ x, z, dmg: this.clip.dmg, kind: 'heavy', un: true }); }
    if (at(F.land + F.lull)) { const { x, z } = this.spot; sfx.thud(.7); g.fx.spray(x, z, 40, 5); this.quake(x, z, { r0: F.r - .2, R: 9.5, v: 7.6, h: .8, dmg: 12, kind: 'heavy', rim: true }); } // the water draws in, then rushes out: time to land from the roll and jump
    if (at(F.back0)) { sfx.heavySwing(); g.fx.spray(this.spot.x, this.spot.z, 16, 3); }
  }

  // ---------- chain ----------
  // Between attacks it hangs and drags under its own weight. In an attack the bell is flown along a set path, so where it will be is always fair, and the links follow.
  chainStep(h) {
    const N = this.N, w = N[LINKS]; this.palm[1].getWorldPosition(a); const s = this.state, t = this.t, c = this.clip; let goal = null, bow = 0, sag = .1;
    if (s === 'sweep') { const W = c.swing, y = this.rig.yaw; this.goal0 ||= w.p.clone(); const wind = smooth((t - .3) / (W.t0 - .34)), u = clamp((t - W.t0) / (W.t1 - W.t0)), e = u * u * (3 - 2 * u) * .55 + u * .45, ang = y + (t < W.t0 ? W.from : lerp(W.from, W.to, e)), r = t < W.t0 ? lerp(2.4, 3.6, wind) : lerp(3.6, W.r, smooth(u * 3.2)), hgt = t < W.t0 ? lerp(FLOOR + .3, 1.25, wind) : t < W.t1 ? lerp(1.25, .86, u) : lerp(.86, .28, smooth((t - W.t1) / .1)); if (t < W.t1 + .12) { goal = c3.set(this.pos.x + Math.sin(ang) * r, hgt, this.pos.z + Math.cos(ang) * r); if (t < W.t0) goal.lerp(this.goal0, 1 - wind); bow = t > W.t0 ? .5 * Math.sin(u * Math.PI) : 0; sag = t > W.t0 ? .04 : .3; } }
    else if (s === 'drop') { const F = c.fall; if (t > F.up0 && t < F.back1) { this.goal0 ||= w.p.clone(); const sx = this.spot?.x ?? this.pos.x, sz = this.spot?.z ?? this.pos.z; goal = c3; if (t < F.up1) { const u = smooth((t - F.up0) / (F.up1 - F.up0)); goal.copy(this.goal0).lerp(b.set(this.pos.x + Math.sin(this.rig.yaw) * 1.4, 13.5, this.pos.z + Math.cos(this.rig.yaw) * 1.4), u * u); } else if (t < F.land) { const u = clamp((t - F.lock - .1) / (F.land - F.lock - .1)); goal.set(sx, lerp(13.5, .5, u * u), sz); if (t < F.lock) goal.lerp(b.set(this.pos.x + Math.sin(this.rig.yaw) * 1.4, 13.5, this.pos.z + Math.cos(this.rig.yaw) * 1.4), 1 - smooth((t - F.up1) / (F.lock - F.up1))); } else if (t < F.back0) goal.set(sx, .42, sz); else { const u = smooth((t - F.back0) / (F.back1 - F.back0)), y = this.rig.yaw - .7; goal.set(sx, .42, sz).lerp(b.set(this.pos.x + Math.sin(y) * 2.4, .4, this.pos.z + Math.cos(y) * 2.4), u); goal.y += Math.sin(u * Math.PI) * 1.1; } sag = t < F.land ? .06 : .55; } }
    this.goal = goal;
    if (goal) { w.o.copy(w.p); w.p.copy(goal); const dx = goal.x - a.x, dz = goal.z - a.z, D = a.distanceTo(goal), px = -dz, pz = dx; for (let i = 0; i < LINKS; i++) { const u = i / LINKS, k = Math.sin(u * Math.PI), q = N[i]; b.lerpVectors(a, goal, u); b.y = Math.max(FLOOR, b.y - k * sag * Math.min(D, 6)); b.x += px * k * bow * .35; b.z += pz * k * bow * .35; q.o.copy(q.p); q.p.lerp(b, i ? 1 - Math.exp(-46 * h) : 1); } }
    else this.drag(h);
    // which way the drowned bell hangs: along the last links, lying over once it is on the floor
    b.copy(N[LINKS - 3].p).sub(w.p); if (b.lengthSq() < 1e-5) b.set(0, 1, 0); b.normalize(); if (!goal && w.p.y < .5) b.y = Math.min(b.y, .35); if (s === 'drop' && this.landed) b.lerp(UP, .8); qt.setFromUnitVectors(UP, b.normalize()); this.wq.slerp(qt, 1 - Math.exp(-14 * h));
  }
  drag(h) {
    const N = this.N; h = Math.min(h, 1 / 60); this.palm[1].getWorldPosition(a); for (let i = 1; i <= LINKS; i++) { const q = N[i], end = i === LINKS, low = q.p.y < (end ? .46 : FLOOR + .02), k = Math.exp(-(low ? (end ? 16 : 7) : 1.1) * h); b.subVectors(q.p, q.o).multiplyScalar(k).clampLength(0, .25); q.o.copy(q.p); q.p.add(b); q.p.y -= 15 * h * h; }
    for (let it = 0; it < 14; it++) { N[0].p.copy(a); for (let i = 0; i < LINKS; i++) { const p = N[i].p, q = N[i + 1].p, d = b.subVectors(q, p).length() || 1e-5; if (d <= LINK) continue; const e = (d - LINK) / d, m = i === LINKS - 1 ? .12 : .5; if (i) p.addScaledVector(b, e * (1 - m)); q.addScaledVector(b, -e * (i ? m : 1)); } for (let i = 1; i <= LINKS; i++) { const y = i === LINKS ? .38 : FLOOR; if (N[i].p.y < y) N[i].p.y = y; } }
    const w = N[LINKS]; if (w.p.distanceTo(w.o) / h > .5 && Math.random() < h * 7) this.crypt?.ripple(w.p.x, w.p.z, .45);
  }
  sweepHit() { // the whole length of the chain bites, from her hand to the bell. Judged at thigh height: a jump clears it, and so does a roll at the right moment
    const W = this.clip.swing, P = this.g.player; if (this.t < W.t0 + .04 || this.t > W.t1 || this.hit.has('c')) return; const w = this.N[LINKS].p; this.trails[0].push(b.lerpVectors(a, w, .72), w); a.set(this.pos.x, .68, this.pos.z); b.set(w.x, .68, w.z); const low = P.state === 'roll' ? .5 : 1.25; pa.set(P.pos.x, P.pos.y + .3, P.pos.z); pb.set(P.pos.x, P.pos.y + low, P.pos.z); if (segDist(a, b, pa, pb, pt) > .42) return;
    const r = P.take({ x: this.pos.x, z: this.pos.z, dmg: this.clip.dmg, kind: 'heavy' }); if (r === 'miss') return; this.hit.add('c'); if (r === 'parry') { this.rig.flinch(-4, 3, 0); this.addPosture(30); }
  }

  // ---------- cloth, bell, death ----------
  cloth(h) {
    const S = this.sway.value, v = b.set(-(this.vel.x + this.push.x) * .16, 0, -(this.vel.z + this.push.z) * .16); this.swayV.addScaledVector(v.sub(S), 60 * h).multiplyScalar(Math.exp(-6 * h)); S.addScaledVector(this.swayV, h);
    const w = this.swing, cp = this.rig.chest.quaternion, tilt = this.rig.cur[I.np] + this.rig.cur[I.hp] * .3; w.vx += (-34 * (w.x - clamp(-tilt * .45, -.4, .4)) - 1.9 * w.vx) * h; w.vz += (-34 * w.z - 1.9 * w.vz - (this.rig.cur[I.cw] - (this.cwWas ?? 0)) / Math.max(h, 1e-4) * .5) * h; this.cwWas = this.rig.cur[I.cw]; w.x = clamp(w.x + w.vx * h, -.6, .6); w.z = clamp(w.z + w.vz * h, -.6, .6);
    if (!this.loose) { this.head.rotation.set(w.x, 0, w.z); const t = this.big.userData.tongue; t.rotation.set(clamp(-w.x * 1.5, -.42, .42), 0, clamp(-w.z * 1.5, -.42, .42)); }
    this.girdle.forEach((m, i) => { m.rotation.x = Math.sin(this.g.time * 3 + i) * .06 + w.x * .5; m.rotation.z = w.z * .6; });
  }
  behead() { // the bell comes off her neck and goes down into the water, and rings one last time
    this.rig.root.updateMatrixWorld(true); this.g.scene.attach(this.head); this.loose = { v: V(Math.sin(this.rig.yaw) * 1.6, .6, Math.cos(this.rig.yaw) * 1.6), w: V(Math.cos(this.rig.yaw) * 2.6, 0, -Math.sin(this.rig.yaw) * 2.6), n: 0 };
  }
  tumble(h) { const L_ = this.loose, H = this.head; if (L_.n > 2) return; L_.v.y -= 15 * h; H.position.addScaledVector(L_.v, h); qt.setFromAxisAngle(b.copy(L_.w).normalize(), L_.w.length() * h); H.quaternion.premultiply(qt); if (H.position.y < .5 && L_.v.y < 0) { H.position.y = .5; L_.n++; L_.v.multiplyScalar(.35); L_.v.y = L_.n < 2 ? 2 : 0; L_.w.multiplyScalar(.45); sfx.knell(L_.n < 2 ? .7 : .55, L_.n < 2 ? 1 : .5); this.crypt.toll(H.position.x, H.position.z, false); this.g.fx.spray(H.position.x, H.position.z, 40 / L_.n, 5); this.g.shake(.6 / L_.n); } }
  draw(dt) {
    const o = this.o3 ||= new T.Object3D(), N = this.N; for (let i = 0; i < LINKS; i++) { const p = N[i].p, q = N[i + 1].p; o.position.lerpVectors(p, q, .5); b.subVectors(q, p); const l = b.length() || 1e-4; o.quaternion.setFromUnitVectors(UP, b.divideScalar(l)); o.rotateY(i % 2 ? Math.PI / 2 : 0); o.scale.set(1, clamp(l / LINK, .8, 3), 1); o.updateMatrix(); this.chain.setMatrixAt(i, o.matrix); } this.chain.instanceMatrix.needsUpdate = true;
    this.weight.quaternion.copy(this.wq); this.weight.position.copy(N[LINKS].p).add(b.set(0, .36, 0).applyQuaternion(this.wq));
    const col = this.heatRed > .5 ? RED : AMBER, k = this.heat * (this.alive ? 1 : .4); for (const u of [this.big.userData, this.weight.userData]) { u.throat.emissive.copy(col); u.throat.emissiveIntensity = .1 + k * 3.4; if (u.leak) { u.leak.color.copy(col); u.leak.opacity = .3 + k * .7; } } this.iron.emissive.copy(col); this.iron.emissiveIntensity = k * (this.state === 'sweep' || this.state === 'drop' ? .85 : .15); this.lamp.color.copy(col); this.lamp.intensity = k * 26;
    for (const q of this.curl) q.g.rotation.x = (q.i ? .75 : .28) + Math.sin(this.g.time * 1.4 + q.k * .8 + q.i * 2) * .07;
    if (this.shock > 0 && this.alive && dt > 0) { this.arcT -= dt; if (this.arcT < 0) { this.arcT = .06; const on = () => { const f = [this.rig.hips, this.rig.chest, this.rig.neck, this.rig.side[0].fa, this.rig.side[1].fa][Math.random() * 5 | 0], k_ = V(rnd(-.4, .4), rnd(-.4, .5), rnd(-.4, .4)); return () => f.getWorldPosition(V()).add(k_); }; this.g.fx.bolt(on(), on(), { n: 9, t: .13, w: .1, amp: .22 }); } }
  }
}
