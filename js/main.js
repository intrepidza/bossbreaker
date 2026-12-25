import * as T from 'three';
import { V, clamp, lerp, damp, wrap, rnd } from './rig.js';
import { makeArena, updateFur, RAD, PILLARS } from './models.js';
import { FX } from './fx.js';
import { Player } from './player.js';
import { Boss, BC, MOVES } from './boss.js';
import { audio, sfx } from './audio.js';
import { Pack } from './hyena.js';
import { Vents } from './vents.js';
import { Storm } from './storm.js';
import { Cutscene } from './cutscene.js';

const $ = id => document.getElementById(id), canvas = $('view');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('skarn-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('skarn-' + k, JSON.stringify(v)); } catch { } } };
const opt = { sens: store.get('sens', 1), vol: store.get('vol', .7), shake: store.get('shake', matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1) };

let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('err').hidden = false; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(56, 1, .1, 260); const arena = makeArena(scene);

// ---------- input ----------
const input = { keys: new Set(), held: { block: false, sprint: false, heavy: false }, buf: null, world: V(), mx: 0, my: 0, mouse: {}, pad: {}, padOn: false,
  press(n) { this.buf = { n, t: performance.now() }; },
  // buffered: a press during recovery fires the moment recovery ends
  take(n) { if (this.buf && this.buf.n === n && g.mode === 'play') { if (performance.now() - this.buf.t < 420) { this.buf = null; return true; } this.buf = null; } return false; } };
const g = { scene, input, mode: 'title', lock: true, time: 0, active: false, practice: false, hitstop: 0, slowT: 0, slowK: 1, trauma: 0, force: null, hold: false, showHit: false };
g.fx = new FX(scene); g.stop = s => { g.hitstop = Math.max(g.hitstop, s); }; g.shake = a => { g.trauma = Math.min(1.2, g.trauma + a); }; g.slow = (k, t) => { g.slowK = k; g.slowT = t; };
g.boss = new Boss(g); g.player = new Player(g); g.pack = new Pack(g); g.vents = new Vents(g); g.storm = new Storm(g, arena); g.camYaw = () => { cam.getWorldDirection(tmp); return Math.atan2(tmp.x, tmp.z); }; const P = g.player, B = g.boss;

const KEY = { ControlLeft: 'roll', ControlRight: 'roll', KeyC: 'roll', Space: 'jump', KeyR: 'heal' };
// Browsers never let a page block Ctrl+W, so ask before leaving if Ctrl was just used to roll
let ctrlAt = -1e9; addEventListener('beforeunload', e => { if (g.mode === 'play' && !g.test && performance.now() - ctrlAt < 1500) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.key === 'Control') { ctrlAt = performance.now(); if (g.mode === 'play') e.preventDefault(); }
  if (e.target.matches?.('input')) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) && g.mode === 'play') e.preventDefault(); if (e.repeat) return;
  input.keys.add(e.code); input.padOn = false;
  if (KEY[e.code] && g.mode === 'play') input.press(KEY[e.code]); if (e.code === 'KeyQ' && g.mode === 'play') g.lock = !g.lock;
  if (g.mode === 'cut' && ['Enter', 'Escape'].includes(e.code)) { g.cut.skip(); return; }
  if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) fullscreen();
  if (e.code === 'Escape' || e.code === 'KeyP') g.mode === 'play' ? pause() : g.mode === 'pause' && resume();
  if (e.code === 'KeyH' && g.practice) g.showHit = !g.showHit;
  if (g.practice && e.code === 'Minus') { g.force = 'roar'; g.note(BC.roar.name); }
  if (g.practice && e.code === 'Equal') { g.force = 'triple'; g.note(BC.triple.name); }
  if (g.practice && e.code === 'BracketLeft') { g.pack.reset(); g.force = 'summon'; g.note(BC.summon.name); }
  if (g.practice && /^Digit[0-9]$/.test(e.code)) { g.force = MOVES[(+e.code[5] + 9) % 10]; g.note(BC[g.force].name); }
  if (e.code === 'Enter' && ['dead', 'won'].includes(g.mode) && g.endT > 2) start();
});
addEventListener('keyup', e => input.keys.delete(e.code)); addEventListener('blur', () => { input.keys.clear(); input.mouse = {}; if (g.mode === 'play' && !g.test) pause(); });
canvas.addEventListener('mousedown', e => { input.padOn = false; if (g.mode !== 'play') { if (['dead', 'won'].includes(g.mode) && g.endT > 2) start(); return; } lockPointer(); input.mouse[e.button] = true; if (e.button === 0) input.press('light'); if (e.button === 1) { e.preventDefault(); g.lock = !g.lock; } });
addEventListener('mouseup', e => { input.mouse[e.button] = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (g.mode === 'play' && (document.pointerLockElement || !hadLock)) { input.mx += clamp(e.movementX, -150, 150); input.my += clamp(e.movementY, -150, 150); } });
let hadLock = false;
function lockPointer() { if (!document.pointerLockElement) try { canvas.requestPointerLock()?.catch?.(() => { }); } catch { } }
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) hadLock = true; else if (hadLock && g.mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && g.mode === 'play' && !g.test) pause(); });

const PB = { 0: 'back', 1: 'roll', 2: 'heal', 5: 'light', 7: 'heavy', 11: 'lock', 9: 'start' }; let bT = 0;
function pollPad(dt) {
  const p = [...(navigator.getGamepads?.() || [])].find(x => x && x.connected); let x = 0, z = 0; const b = i => !!p?.buttons[i]?.pressed, was = input.pad, now = {};
  if (p) {
    for (const i in PB) now[i] = b(i); if (p.buttons.some(q => q.pressed) || Math.hypot(p.axes[0], p.axes[1]) > .3) input.padOn = true;
    const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84;
    if (input.padOn) { x = dz(p.axes[0]); z = -dz(p.axes[1]); if (g.mode === 'play') { input.mx += dz(p.axes[2]) * 1150 * dt; input.my += dz(p.axes[3]) * 750 * dt; } }
    const dn = i => now[i] && !was[i];
    if (g.mode === 'play') { if (dn(0)) input.press('jump'); if (dn(5) || dn(7)) input.press('light'); if (dn(2)) input.press('heal'); if (dn(11)) g.lock = !g.lock; if (now[1]) bT += dt; else { if (was[1] && bT < .24) input.press('roll'); bT = 0; } if (dn(9)) pause(); }
    else if (g.mode === 'cut') { if (dn(9)) g.cut.skip(); } else if (dn(9) || dn(0)) { if (g.mode === 'pause') resume(); else if (g.mode === 'title' || g.endT > 2) start(); }
    input.pad = now;
  }
  const k = input.keys, K = (a, b) => k.has(a) || k.has(b); x += K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'); z += K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown');
  const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
  if (g.mode !== 'play') x = z = 0; const s = Math.sin(view.yaw), c = Math.cos(view.yaw); input.world.set(s * z - c * x, 0, c * z + s * x);
  if (g.test) { if (g.test.move) input.world.copy(g.test.move); Object.assign(input.held, g.test.held); return; }
  input.held.block = !!input.mouse[2] || b(4); input.held.sprint = K('ShiftLeft', 'ShiftRight') || (b(1) && bT > .24); input.held.heavy = !!input.mouse[0] || b(5) || b(7);
}

// ---------- camera ----------
const view = { yaw: 0, pitch: .2, dist: 4.8, piv: V(0, 1.5, -8), fov: 56 }, tmp = V(), look = V();
function camera(dt) {
  if (g.cut?.camera(cam, dt)) { input.mx = input.my = 0; g.trauma = Math.max(0, g.trauma - dt * 1.9); const s = Math.min(1, g.trauma) ** 2 * opt.shake, t = g.real * 34; cam.position.x += Math.sin(t * 1.1) * .12 * s; cam.position.y += Math.sin(t * 1.37 + 1) * .12 * s; cam.rotateZ(Math.sin(t * .93) * .03 * s); view.fov = 0; return; }
  const mx = input.mx * .0023 * opt.sens, my = input.my * .0021 * opt.sens; input.mx = input.my = 0;
  if (g.mode === 'title') { const a = g.time * .07 + 2.6; cam.position.set(Math.sin(a) * 5.6, 1.5, 5 + Math.cos(a) * 5.6); const off = innerWidth > 700 ? 1.7 : 0; look.set(-Math.cos(a) * off, 1.75, 5 + Math.sin(a) * off); cam.lookAt(look); return; }
  const big = B.rig.S - 1, d = Math.hypot(B.pos.x - P.pos.x, B.pos.z - P.pos.z), near = clamp((5 + big * 3 - d) / 3.5), locked = g.lock && B.alive && P.hp > 0;
  if (P.doll) tmp.copy(P.doll.pelvis).setY(Math.max(.9, P.doll.pelvis.y + .3)); else tmp.copy(P.pos).setY(1.52 + P.pos.y); // watch the body, not where he stood
  view.piv.x = damp(view.piv.x, tmp.x, 13, dt); view.piv.z = damp(view.piv.z, tmp.z, 13, dt); view.piv.y = damp(view.piv.y, tmp.y, 9, dt);
  if (locked) { const to = Math.atan2(B.pos.x - view.piv.x, B.pos.z - view.piv.z); view.yaw += wrap(to - view.yaw) * (1 - Math.exp(-(d < 1.6 ? 4 : 8) * dt)); view.pitch = damp(view.pitch, lerp(.2, .36, near), 5, dt); }
  else { view.yaw -= mx; view.pitch = clamp(view.pitch + my, -.35, 1.15); }
  view.dist = damp(view.dist, lerp(4.7, 5.5, locked ? near : 0) + (locked ? big * 2.6 : 0) + (P.sprinting ? .4 : 0), 5, dt);
  const cp = Math.cos(view.pitch), fx = Math.sin(view.yaw) * cp, fy = -Math.sin(view.pitch), fz = Math.cos(view.yaw) * cp; let D = view.dist;
  // stay inside the stone ring and above ground
  const px = view.piv.x, pz = view.piv.z, lim = RAD - .5, bq = px * fx + pz * fz, A = fx * fx + fz * fz, cc = px * px + pz * pz - lim * lim, disc = bq * bq - A * cc; if (disc > 0) D = Math.min(D, (bq + Math.sqrt(disc)) / A); if (fy > 0) D = Math.min(D, (view.piv.y - .25) / fy); D = Math.max(D, 1.1);
  const so = (view.so = damp(view.so || 0, locked ? .8 : .3, 4, dt)) * clamp(D / 3), sx = -Math.cos(view.yaw) * so, sz = Math.sin(view.yaw) * so; cam.position.set(px - fx * D + sx, view.piv.y - fy * D + .12, pz - fz * D + sz);
  look.set(px + fx * 4 + sx * .6, view.piv.y + fy * 4 + (locked ? .75 + big * 1.1 : .25), pz + fz * 4 + sz * .6); cam.lookAt(look);
  if (P.state === 'stunned') { const q = Math.min(1, P.t * 3) * clamp((2 - P.t) * 2) * opt.shake; cam.rotateZ(Math.sin(g.real * 2.7) * .05 * q); cam.rotateX(Math.sin(g.real * 1.9) * .02 * q); }
  g.trauma = Math.max(0, g.trauma - dt * 1.9); const s = Math.min(1, g.trauma) ** 2 * opt.shake, t = g.real * 34;
  cam.position.x += Math.sin(t * 1.1) * .13 * s; cam.position.y += Math.sin(t * 1.37 + 1) * .13 * s; cam.rotateZ(Math.sin(t * .93 + 2) * .035 * s); cam.rotateX(Math.sin(t * 1.23) * .018 * s);
  view.fov = damp(view.fov, 56 + (P.sprinting ? 5 : P.state === 'charge' ? 13 : 0), 5, dt); if (Math.abs(cam.fov - view.fov) > .01) { cam.fov = view.fov; cam.updateProjectionMatrix(); }
}

// ---------- HUD ----------
let hpLag = 100, bLag = 1, dmgSum = 0, dmgT = 0, noteT = 0; g.dealt = (d, crit) => { dmgSum += d; dmgT = 1.6; if (crit) critT = 1.6; }; let critT = 0; g.note = s => { $('note').textContent = s; noteT = 1.5; }; g.hurtFlash = () => { $('hurt').style.opacity = .9; setTimeout(() => $('hurt').style.opacity = 0, 60); };
const flare = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.12, 'rgba(255,255,255,.8)'); r.addColorStop(.4, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); for (const [w, h] of [[62, 2.5], [2.5, 44]]) { x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(64, 64, w, h, 0, 0, 7); x.fill(); } const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false, blending: T.AdditiveBlending })); s.renderOrder = 5; scene.add(s); return s; })();
const W = (id, v) => { $(id).style.transform = `scaleX(${clamp(v)})`; };
const stBars = [...document.querySelectorAll('#st i')]; g.noStamina = () => { $('st').animate([{ transform: 'translateX(0)', filter: 'brightness(2)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none', filter: 'none' }], 240); };
function hud(dt) {
  hpLag = Math.max(P.hp, hpLag - dt * 28); const bh = B.hp / B.hpMax; if (dmgT > 0) { dmgT -= dt; if (dmgT <= 0) dmgSum = 0; } if (dmgT < .9) bLag = Math.max(bh, bLag - dt * .25);
  W('hp', P.hp / 100); W('hpl', hpLag / 100); stBars.forEach((b, i) => { const k = clamp(P.st / 25 - i); b.style.transform = `scaleX(${k})`; b.classList.toggle('part', k < 1); }); W('bh', bh); W('bhl', bLag); W('bp', B.posture / 100); $('bh').classList.toggle('feed', B.feed > 0 && B.alive); $('bp').parentNode.classList.toggle('full', B.state === 'stagger'); $('st').classList.toggle('low', P.st < 25);
  $('burn').style.opacity = P.burn > 0 && P.hp > 0 ? 1 : 0; W('bub', P.burn / 3); $('foeburn').style.opacity = B.burn > 0 && B.alive ? 1 : 0;
  $('bleed').style.opacity = P.bleed > 0 && P.hp > 0 ? 1 : 0; W('bld', P.bleed / 4);
  $('brace').style.opacity = P.brace > .15 ? 1 : 0; W('brb', P.brace / 3);
  critT -= dt; $('dmg').className = critT > 0 ? 'crit' : ''; const sh = B.alive ? clamp(B.shock / 5) : 0; $('shock').style.opacity = sh > 0 ? 1 : 0; W('shb', sh); canvas.classList.toggle('stun', P.state === 'stunned');
  $('fl').textContent = P.flasks; $('dmg').textContent = dmgSum ? Math.round(dmgSum) : ''; noteT -= dt; $('note').style.opacity = clamp(noteT * 2);
  const L = $('lock'), on = g.lock && B.alive && ['play', 'pause'].includes(g.mode); L.style.display = on ? 'block' : 'none'; if (on) { tmp.set(0, .15, .1).applyMatrix4(B.rig.chest.matrixWorld).project(cam); L.style.left = (tmp.x * .5 + .5) * 100 + '%'; L.style.top = (.5 - tmp.y * .5) * 100 + '%'; }
  B.eyes.getWorldPosition(flare.position); let e = B.eyeFlash; const rage = B.phase === 3 && B.alive && e < .22; if (rage) e = .22 + Math.sin(g.time * 9) * .03; flare.visible = e > .02; flare.scale.setScalar(.4 + Math.sin(Math.min(1, (1 - e) * 5) * Math.PI / 2) * (B.eyeRed ? 3.2 : 2.3) * e); flare.material.color.setHex(B.eyeRed || rage ? 0xff2010 : 0xffb550); flare.material.opacity = Math.min(1, e * 1.6);
}

// ---------- flow ----------
function show(id) { for (const s of ['title', 'pause', 'end']) $(s).hidden = s !== id; $('hud').classList.toggle('on', id !== 'title' && !g.cut); }
function start() {
  audio.init(); audio.volume(opt.vol); g.cut?.dispose(); g.cut = null; P.reset(); B.reset(); g.pack.reset(); g.vents.reset(); g.storm.reset(); g.fx.clear(); g.fx.wash(); PILLARS.forEach(p => p.clean()); g.dark = 0; Object.assign(g, { mode: 'play', lock: true, active: true, hitstop: 0, slowT: 0, trauma: 0, endT: 0, force: null, startT: g.time }); input.buf = null; hpLag = 100; bLag = 1; dmgSum = 0; view.yaw = 0; view.pitch = .17; view.piv.set(0, 1.5, -8); show(null); document.activeElement?.blur(); lockPointer(); $('prac').hidden = !g.practice; setTimeout(() => g.mode === 'play' && sfx.growl(1.1), 350);
}
function pause() { g.mode = 'pause'; show('pause'); input.keys.clear(); input.mouse = {}; if (document.pointerLockElement) document.exitPointerLock(); audio.suspend(true); $('resume').focus(); }
function resume() { g.mode = 'play'; show(null); audio.suspend(false); document.activeElement?.blur(); lockPointer(); }
function end(won) { g.mode = won ? 'won' : 'dead'; g.endT = 0; const t = Math.round((won && g.wonAt ? g.wonAt : g.time) - g.startT); const pc = Math.ceil(B.hp / B.hpMax * 100); setTimeout(() => { if (g.mode !== (won ? 'won' : 'dead')) return; won ? sfx.win() : sfx.lose(); $('endh').textContent = won ? 'Beast slain' : 'You died'; $('end').className = won ? 'screen won' : 'screen'; $('endp').textContent = won ? `Skarn fell in ${t / 60 | 0}:${String(t % 60).padStart(2, '0')}.` : `Skarn had ${pc}% health left.`; show('end'); if (document.pointerLockElement) { hadLock = false; document.exitPointerLock(); } $('again').focus({ preventScroll: true }); }, won ? 50 : 1500); }
g.onDeath = () => end(false); g.onWin = () => { g.wonAt = g.time; g.mode = 'cut'; input.buf = null; input.mouse = {}; g.cut = new Cutscene(g, () => { g.fromCut = true; end(true); }); };
$('go').onclick = () => { g.practice = false; start(); }; $('goprac').onclick = () => { g.practice = true; start(); }; $('resume').onclick = resume; $('again').onclick = start; $('restart').onclick = start; $('quit').onclick = () => { g.mode = 'title'; g.cut?.dispose(); g.cut = null; P.reset(); B.reset(); g.pack.reset(); g.vents.reset(); g.storm.reset(); g.fx.clear(); g.fx.wash(); audio.suspend(false); show('title'); };
for (const k of ['sens', 'vol', 'shake']) { const el = $(k); el.value = opt[k]; el.oninput = () => { opt[k] = +el.value; store.set(k, opt[k]); if (k === 'vol') audio.volume(opt.vol); }; }

// ---------- fullscreen ----------
const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function fullscreen() {
  const d = document, r = d.documentElement, was = fsOn(), sorry = () => { $('fsmsg').hidden = false; setTimeout(() => { $('fsmsg').hidden = true; }, 3500); };
  try { const p = was ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (r.requestFullscreen || r.webkitRequestFullscreen).call(r); p?.catch?.(() => { }); } catch { }
  setTimeout(() => { if (fsOn() === was) sorry(); }, 1200); // some embedded viewers ignore the request without an error
}
const fsLabel = () => document.querySelectorAll('.fs').forEach(b => { b.textContent = fsOn() ? 'Exit fullscreen' : 'Fullscreen'; });
document.querySelectorAll('.fs').forEach(b => { b.onclick = () => { fullscreen(); b.blur(); }; }); for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { fsLabel(); size(); });

// ---------- simulation ----------
const caps = []; function hitboxes() { const on = g.showHit && g.practice; B.caps.forEach(([a, x, b, y, r], i) => { const m = caps[i] ||= (() => { const q = new T.Mesh(new T.CapsuleGeometry(1, 1, 4, 10), new T.MeshBasicMaterial({ color: 0x18c0ff, wireframe: true, transparent: true, opacity: .5 })); scene.add(q); return q; })(); m.visible = on; if (!on) return; const p = x.clone().applyMatrix4(a.matrixWorld), q = y.clone().applyMatrix4(b.matrixWorld), L = p.distanceTo(q); m.geometry.dispose(); m.geometry = new T.CapsuleGeometry(r, L, 4, 10); m.position.copy(p).add(q).multiplyScalar(.5); m.quaternion.setFromUnitVectors(tmp.set(0, 1, 0), q.sub(p).normalize()); }); }
function step(h) {
  g.time += h; P.update(h); B.update(h); g.pack.update(h); g.vents.update(h); P.ablaze.update(h); B.ablaze.update(h); g.fx.step(h);
  // bodies push apart; the gnoll is much heavier
  let dx = P.pos.x - B.pos.x, dz = P.pos.z - B.pos.z, d = Math.hypot(dx, dz) || .001; const Z = B.rig.S, min = P.state === 'roll' ? .35 + .6 * Z : .35 + .8 * Z; if (d < min && B.pos.y < .6 && B.alive && !g.cut && P.hp > 0 && !['held', 'thrown', 'impaled'].includes(P.state)) { const k = (min - d) / d; P.pos.x += dx * k * .85; P.pos.z += dz * k * .85; B.pos.x -= dx * k * .15; B.pos.z -= dz * k * .15; }
  const rad = Math.hypot(P.pos.x, P.pos.z), flung = P.state === 'thrown', slid = P.state === 'knock' && P.t < .7 && P.push.length() > 2.5; // thrown or knocked onto the spikes?
  if ((flung || slid) && rad > RAD - .95 && P.spikeSafe <= 0) { const a = Math.atan2(P.pos.z, P.pos.x), q = PILLARS.find(p => Math.abs(wrap(p.a - a)) * rad < p.w / 2 + .4 && P.pos.y < p.h - .6); if (q) P.impale(q, flung ? (P.bounces ? 16 : 30) : 18); // fall damage was already taken on the first bounce
    else if (flung) { const nx = P.pos.x / rad, nz = P.pos.z / rad, v = P.vel.x * nx + P.vel.z * nz; if (v > 0) { P.vel.x -= nx * v * 1.4; P.vel.z -= nz * v * 1.4; sfx.dent(); g.shake(.5); } } }
  if (P.state !== 'impaled') for (const [o, r] of [[P, RAD - .85], [B, RAD - 1.5 * B.rig.S]]) { const l = Math.hypot(o.pos.x, o.pos.z); if (l > r) { o.pos.x *= r / l; o.pos.z *= r / l; } }
}
let beat = 0; const PAT = [1, 0, 0, .5, 0, 0, .8, 0], PAT2 = [1, 0, .5, .6, 0, .5, .9, .4];
function advance(dt) {
  g.real = (g.real || 0) + dt; if (g.endT !== undefined) g.endT += dt; pollPad(dt); if (g.mode === 'pause') return;
  let s = dt; if (g.hitstop > 0) { g.hitstop -= dt; s *= .04; } else if (g.slowT > 0) { g.slowT -= dt; s *= g.slowK; }
  g.cut?.update(dt); const n = Math.max(1, Math.ceil(s * 120)); for (let i = 0; i < n; i++) step(s / n);
  if (g.mode === 'play' && !g.test) { const b0 = beat | 0; beat += dt * [4.2, 5.2, 6.6][B.phase - 1]; if ((beat | 0) !== b0) { const v = (B.phase >= 2 ? PAT2 : PAT)[(beat | 0) % 8]; if (v) sfx.drum(v * .55); } }
  P.trail.update(s); for (const t of B.trails) t.update(s); g.fx.update(s); updateFur(s); P.cape.draw(); P.draw(s); B.draw(s); g.storm.update(dt); g.fx.updateBolts(dt, cam);
  g.dark = Math.max(0, (g.dark || 0) - dt * 2.2); renderer.toneMappingExposure = 1.05 * (1 - .5 * g.dark); // sky dims for the strike, no white flash hitboxes();
}
function size() { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, 1.75) * scale; renderer.setPixelRatio(r); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); g.fx.u.h.value = h * r / (2 * Math.tan(cam.fov * Math.PI / 360)); }
let scale = 1, slowN = 0, last = performance.now(); addEventListener('resize', size); size(); show('title');
function draw(dt) { camera(dt); hud(dt); renderer.render(scene, cam); }
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (g.manual) return;
  slowN = raw > .024 && raw < .2 ? slowN + 1 : Math.max(0, slowN - 1); if (slowN > 90 && scale > .55) { scale -= .15; slowN = 0; size(); } // drop resolution before dropping frames
  advance(dt); draw(dt);
}
// compile effect shaders now, so the first slam or lightning strike does not hitch
{ const o = V(0, -50, 0), f = () => o; g.fx.decal(f, 1, .01); g.fx.ring(0, 0, { r0: .1, R: .2, v: 1 }); g.fx.bolt(f, () => V(0, -51, 0), { t: .01 }); g.fx.drawBolt(g.fx.bolts[0], cam); renderer.compile(scene, cam); g.fx.clear(); }
requestAnimationFrame(frame); $('load').remove();
window.game = { g, P, B, BC, start, advance, draw, view, opt, cam, renderer, scene, step };
