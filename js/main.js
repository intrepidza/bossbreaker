import * as T from 'three';
import { V, clamp, lerp, damp, wrap, rnd } from './rig.js';
import { makeArena, updateFur, RAD, PILLARS } from './models.js'; import { dressYard } from './yard.js';
import { FX } from './fx.js';
import { Player, BRACE, LUNGE } from './player.js';
import { Boss, BC, MOVES } from './boss.js';
import { wearHead } from './head.js';
import { wearCoats } from './pack.js';
import { wakeDead } from './spectres.js';
import { ready as rideReady } from './champion.js';
import { Veyra } from './veyra.js';
import { Crypt } from './crypt.js';
import { Orrun } from './orrun.js';
import { Hall } from './hall.js';
import { Doom } from './doom.js';
import { Reaping } from './reaping.js';
import { audio, music, sfx } from './audio.js';
import { Replay } from './replay.js';
import { Tape } from './tape.js';
import { Subtitles } from './subtitles.js';
import { Pack } from './hyena.js';
import { Vents } from './vents.js';
import { Storm } from './storm.js';
import { Rain } from './rain.js';
import { Wind } from './wind.js';
import { Title } from './title.js';
import { Cutscene } from './cutscene.js';
import { Intro } from './intro.js';
import { Touch } from './touch.js';
import { Light } from './light.js';
import { fastest, submit, cleanName, clock, net, TOP, replays, fetchReplay, keepReplay } from './leaderboard.js';

const $ = id => document.getElementById(id), canvas = $('view');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('skarn-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('skarn-' + k, JSON.stringify(v)); } catch { } } };
const opt = { sens: store.get('sens', 1), vol: store.get('vol', .7), music: store.get('music', true), shake: store.get('shake', matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1) };

let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('err').hidden = false; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(56, 1, .1, 260); const arena = makeArena(scene); dressYard(scene, arena);
const yard = scene.children.filter(o => !o.isLight), own = f => { const n = scene.children.length, r = f(); yard.push(...scene.children.slice(n)); return r; }; // everything that belongs to Skarn's ring, so it can be put away for another arena

// ---------- input ----------
const input = { keys: new Set(), held: { block: false, sprint: false, heavy: false }, buf: null, world: V(), mx: 0, my: 0, mouse: {}, pad: {}, padOn: false,
  press(n) { this.buf = { n, t: performance.now() }; },
  // buffered: a press during recovery fires the moment recovery ends
  take(n) { if (this.buf && this.buf.n === n && g.mode === 'play') { if (performance.now() - this.buf.t < 420) { this.buf = null; return true; } this.buf = null; } return false; } };
const g = { scene, input, mode: 'title', lock: true, time: 0, active: false, practice: false, hitstop: 0, slowT: 0, slowK: 1, trauma: 0, force: null, hold: false, showHit: false };
g.fx = new FX(scene); g.stop = s => { g.hitstop = Math.max(g.hitstop, s); }; g.shake = a => { g.trauma = Math.min(1.2, g.trauma + a); }; g.slow = (k, t) => { g.slowK = k; g.slowT = t; };
g.boss = new Boss(g); g.player = new Player(g); g.pack = new Pack(g); g.vents = own(() => new Vents(g)); g.storm = new Storm(g, arena); g.wind = own(() => new Wind(g)); g.cam = cam; g.rain = new Rain(g, arena); const title = new Title(g.player); g.camYaw = () => { cam.getWorldDirection(tmp); return Math.atan2(tmp.x, tmp.z); }; const P = g.player, skarn = g.boss; let B = skarn, set = null; const met = {}; // set: the arena in use, if it is not Skarn's ring; met: the others and their arenas, once built

const KEY = { ControlLeft: 'roll', ControlRight: 'roll', KeyC: 'roll', Space: 'jump', KeyR: 'heal', KeyX: 'swap' };
// Browsers never let a page block Ctrl+W, so ask before leaving if Ctrl was just used to roll
let ctrlAt = -1e9; addEventListener('beforeunload', e => { if (g.mode === 'play' && !g.test && performance.now() - ctrlAt < 1500) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.key === 'Control') { ctrlAt = performance.now(); if (g.mode === 'play') e.preventDefault(); }
  if (e.target.matches?.('input')) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) && g.mode === 'play') e.preventDefault(); if (e.repeat) return;
  input.keys.add(e.code); input.padOn = false;
  if (KEY[e.code] && g.mode === 'play') input.press(KEY[e.code]); if (e.code === 'KeyQ' && g.mode === 'play') g.lock = !g.lock;
  if (g.mode === 'intro' && ['Enter', 'Escape', 'Space'].includes(e.code)) { e.preventDefault(); g.intro.finish(); return; }
  if (tape.on) { if (e.code === 'Escape') tape.stop(); else if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) fullscreen(); return; }
  if (g.mode === 'cut' && ['Enter', 'Escape'].includes(e.code)) { g.cut.skip(); return; }
  if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) fullscreen();
  if (e.code === 'Escape' || e.code === 'KeyP') g.mode === 'play' ? pause() : g.mode === 'pause' && resume();
  if (e.code === 'KeyH' && g.practice) g.showHit = !g.showHit; if (e.code === 'KeyE' && g.practice && g.mode === 'play') arm(!g.armed);
  if (g.practice && g.who === 'orrun' && e.code === 'Minus') { g.force = 'march'; g.note('Procession of the dead'); }
  if (g.practice && g.who === 'orrun') { const m = { BracketLeft: ['ward', 'Guard'], BracketRight: ['plunge', 'Plunge'], Backslash: ['draught', 'The royal draught'] }[e.code]; if (m) { g.force = m[0]; g.note(m[1]); } }
  if (g.practice && g.who === 'orrun' && e.code === 'Semicolon') { g.force = 'joust'; g.note('The jousting ghost'); }
  if (g.practice && g.who === 'orrun' && e.code === 'Equal') { g.force = 'echo'; g.note('An attack, then its echo'); }
  if (g.practice && B === skarn && e.code === 'Minus') { g.force = 'roar'; g.note(BC.roar.name); }
  if (g.practice && B === skarn && e.code === 'Equal') { g.force = 'triple'; g.note(BC.triple.name); }
  if (g.practice && B === skarn && e.code === 'BracketLeft') { g.pack.reset(); g.force = 'summon'; g.note(BC.summon.name); }
  if (g.practice && B === skarn && e.code === 'BracketRight') { g.force = 'stampede'; g.note(BC.stampede.name); }
  if (g.practice && /^Digit[0-9]$/.test(e.code)) { const m = B.moves[(+e.code[5] + 9) % 10]; if (m) { g.force = m; g.note(B.clips[m].name); } }
  if (e.code === 'Enter' && ['dead', 'won'].includes(g.mode) && g.endT > 2) start();
});
addEventListener('keyup', e => input.keys.delete(e.code)); addEventListener('blur', () => { input.keys.clear(); input.mouse = {}; if (g.mode === 'play' && !g.test) pause(); });
canvas.addEventListener('mousedown', e => { input.padOn = false; if (g.mode === 'intro') { lockPointer(); g.intro.finish(); return; } if (g.mode !== 'play') { if (['dead', 'won'].includes(g.mode) && g.endT > 2) start(); return; } lockPointer(); input.mouse[e.button] = true; if (e.button === 0) input.press('light'); if (e.button === 1) { e.preventDefault(); g.lock = !g.lock; } });
addEventListener('mouseup', e => { input.mouse[e.button] = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (g.mode === 'play' && (document.pointerLockElement || !hadLock)) { input.mx += clamp(e.movementX, -150, 150); input.my += clamp(e.movementY, -150, 150); } });
let hadLock = false;
function lockPointer() { if (!touch.on && !document.pointerLockElement) try { canvas.requestPointerLock()?.catch?.(() => { }); } catch { } }
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) hadLock = true; else if (hadLock && g.mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && g.mode === 'play' && !g.test) pause(); });

const PB = { 0: 'back', 1: 'roll', 2: 'heal', 3: 'swap', 5: 'light', 7: 'heavy', 11: 'lock', 9: 'start', 8: 'arm' }; let bT = 0;
function pollPad(dt) {
  const p = [...(navigator.getGamepads?.() || [])].find(x => x && x.connected); let x = 0, z = 0; const b = i => !!p?.buttons[i]?.pressed, was = input.pad, now = {};
  if (p) {
    for (const i in PB) now[i] = b(i); if (p.buttons.some(q => q.pressed) || Math.hypot(p.axes[0], p.axes[1]) > .3) input.padOn = true;
    const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84;
    if (input.padOn) { x = dz(p.axes[0]); z = -dz(p.axes[1]); if (g.mode === 'play') { input.mx += dz(p.axes[2]) * 1150 * dt; input.my += dz(p.axes[3]) * 750 * dt; } }
    const dn = i => now[i] && !was[i];
    if (g.mode === 'play') { if (dn(0)) input.press('jump'); if (dn(5) || dn(7)) input.press('light'); if (dn(2)) input.press('heal'); if (dn(3)) input.press('swap'); if (dn(11)) g.lock = !g.lock; if (dn(8) && g.practice) arm(!g.armed); if (now[1]) bT += dt; else { if (was[1] && bT < .24) input.press('roll'); bT = 0; } if (dn(9)) pause(); }
    else if (tape.on) { if (dn(9) || dn(1)) tape.stop(); } else if (g.mode === 'intro') { if (dn(9) || dn(0)) g.intro.finish(); } else if (g.mode === 'cut') { if (dn(9)) g.cut.skip(); } else if (replay.watching) { if (dn(9) || dn(0) || dn(1)) replay.close(); } else if (dn(9) || dn(0)) { if (g.mode === 'pause') resume(); else if (idle()) reveal(); else if (g.mode === 'title' || g.endT > 2) start(); }
    input.pad = now;
  }
  const k = input.keys, K = (a, b) => k.has(a) || k.has(b); x += K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'); z += K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown');
  const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
  touch.update(dt, tape.on); x += touch.x; z += touch.z; if (g.mode !== 'play') x = z = 0; const s = Math.sin(view.yaw), c = Math.cos(view.yaw); input.world.set(s * z - c * x, 0, c * z + s * x);
  if (g.test) { if (g.test.move) input.world.copy(g.test.move); Object.assign(input.held, g.test.held); return; }
  input.held.block = !!input.mouse[2] || b(4) || touch.held.block; input.held.sprint = K('ShiftLeft', 'ShiftRight') || (b(1) && bT > .24) || touch.held.sprint; input.held.heavy = !!input.mouse[0] || b(5) || b(7) || touch.held.heavy;
}

// ---------- camera ----------
const view = { yaw: 0, pitch: .2, dist: 4.8, piv: V(0, 1.5, -8), fov: 56 }, tmp = V(), look = V();
function camera(dt) {
  if (g.cut?.camera(cam, dt)) { input.mx = input.my = 0; g.trauma = Math.max(0, g.trauma - dt * 1.9); const s = Math.min(1, g.trauma) ** 2 * opt.shake, t = g.real * 34; cam.position.x += Math.sin(t * 1.1) * .12 * s; cam.position.y += Math.sin(t * 1.37 + 1) * .12 * s; cam.rotateZ(Math.sin(t * .93) * .03 * s); view.fov = 0; return; }
  const mx = input.mx * .0023 * opt.sens, my = input.my * .0021 * opt.sens; input.mx = input.my = 0;
  const big = B.rig.S - 1 + B.tall, d = Math.hypot(B.pos.x - P.pos.x, B.pos.z - P.pos.z), near = clamp((5 + big * 3 - d) / 3.5), locked = g.lock && B.alive && P.hp > 0;
  if (P.doll) tmp.copy(P.doll.pelvis).setY(Math.max(.9, P.doll.pelvis.y + .3)); else tmp.copy(P.pos).setY(1.52 + P.pos.y); // watch the body, not where he stood
  view.piv.x = damp(view.piv.x, tmp.x, 13, dt); view.piv.z = damp(view.piv.z, tmp.z, 13, dt); view.piv.y = damp(view.piv.y, tmp.y, 9, dt);
  if (locked) { const to = Math.atan2(B.pos.x - view.piv.x, B.pos.z - view.piv.z); view.yaw += wrap(to - view.yaw) * (1 - Math.exp(-(d < 1.6 ? 4 : 8) * dt)); view.pitch = damp(view.pitch, lerp(.2, .36, near) + (B.aside ? .07 : 0), 5, dt); }
  else { view.yaw -= mx; view.pitch = clamp(view.pitch + my, -.35, 1.15); }
  view.dist = damp(view.dist, lerp(4.7, 5.5, locked ? near : 0) + (locked ? big * 2.6 : 0) + (P.sprinting ? .4 : 0), 5, dt);
  const cp = Math.cos(view.pitch), fx = Math.sin(view.yaw) * cp, fy = -Math.sin(view.pitch), fz = Math.cos(view.yaw) * cp; let D = view.dist;
  // stay inside the stone ring and above ground
  const px = view.piv.x, pz = view.piv.z, under = g.inside, lim = under ? 20.8 : RAD - .5 /* indoors whatever stands between turns see-through (veil() in crypt.js) */, bq = px * fx + pz * fz, A = fx * fx + fz * fz, cc = px * px + pz * pz - lim * lim, disc = bq * bq - A * cc; if (disc > 0) D = Math.min(D, (bq + Math.sqrt(disc)) / A); if (fy > 0) D = Math.min(D, (view.piv.y - .25) / fy); D = Math.max(D, 1.1);
  const so = (view.so = damp(view.so || 0, locked ? B.aside ?? .8 : .3, 4, dt)) * clamp(D / 3), sx = -Math.cos(view.yaw) * so, sz = Math.sin(view.yaw) * so; cam.position.set(px - fx * D + sx, view.piv.y - fy * D + .12, pz - fz * D + sz);
  const lean = locked && B.aside ? .12 : .6; look.set(px + fx * 4 + sx * lean, view.piv.y + fy * 4 + (locked ? .75 + big * 1.1 : .25), pz + fz * 4 + sz * lean); cam.lookAt(look);
  if (P.state === 'stunned') { const q = Math.min(1, P.t * 3) * clamp((2 - P.t) * 2) * opt.shake; cam.rotateZ(Math.sin(g.real * 2.7) * .05 * q); cam.rotateX(Math.sin(g.real * 1.9) * .02 * q); }
  g.trauma = Math.max(0, g.trauma - dt * 1.9); const s = Math.min(1, g.trauma) ** 2 * opt.shake, t = g.real * 34;
  cam.position.x += Math.sin(t * 1.1) * .13 * s; cam.position.y += Math.sin(t * 1.37 + 1) * .13 * s; cam.rotateZ(Math.sin(t * .93 + 2) * .035 * s); cam.rotateX(Math.sin(t * 1.23) * .018 * s);
  if (g.intro) { view.fov = 56; if (Math.abs(cam.fov - 56) > .01) { cam.fov = 56; cam.updateProjectionMatrix(); } g.intro.frame(cam); return; }
  view.fov = damp(view.fov, 56 + (P.sprinting ? 5 : P.state === 'charge' ? 13 : 0), 5, dt); if (Math.abs(cam.fov - view.fov) > .01) { cam.fov = view.fov; cam.updateProjectionMatrix(); }
}

// ---------- HUD ----------
// a gold mark over the weapon knocked out of his hand; at the edge of the picture when it lies out of sight
const lp = P.pos.clone(); function seekMark() { const L = P.lost, m = $('lost'), on = !!L && g.mode === 'play' && P.hp > 0; m.hidden = !on; if (!on) return; lp.set(L.to.x, 2.1, L.to.z).applyMatrix4(cam.matrixWorldInverse); const back = lp.z > -.1; lp.applyMatrix4(cam.projectionMatrix); let x = lp.x, y = lp.y; if (back) { x = -x; y = -1; } const k = Math.max(Math.abs(x) / .92, Math.abs(y) / .82, back ? 1e-3 : 0), out = back || k > 1; if (out) { const q = Math.max(k, 1e-3); x /= q; y /= q; } m.style.left = (x * .5 + .5) * 100 + '%'; m.style.top = (.5 - y * .5) * 100 + '%'; m.firstElementChild.style.transform = `rotate(${out ? Math.atan2(x, y) : Math.PI}rad)`; m.lastElementChild.textContent = P.weapon === 'axe' ? 'Axe' : 'Sword'; }
let hpLag = 100, bLag = 1, dmgSum = 0, dmgT = 0, noteT = 0; g.dealt = (d, crit) => { dmgSum += d; dmgT = 1.6; if (crit) critT = 1.6; }; let critT = 0; g.note = s => { $('note').textContent = s; noteT = 1.5; }; g.mended = () => { $('mend').animate([{ opacity: 0 }, { opacity: .85, offset: .12 }, { opacity: 0 }], 950); $('hp').animate([{ background: '#7dff8a' }, { background: '#a92520' }], 900); }; g.hurtFlash = () => { $('hurt').style.opacity = .9; setTimeout(() => $('hurt').style.opacity = 0, 60); };
const flare = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.12, 'rgba(255,255,255,.8)'); r.addColorStop(.4, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); for (const [w, h] of [[62, 2.5], [2.5, 44]]) { x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(64, 64, w, h, 0, 0, 7); x.fill(); } const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false, blending: T.AdditiveBlending })); s.renderOrder = 5; scene.add(s); return s; })();
const W = (id, v) => { $(id).style.transform = `scaleX(${clamp(v)})`; };
const stBars = [...document.querySelectorAll('#st i')]; g.noStamina = () => { $('st').animate([{ transform: 'translateX(0)', filter: 'brightness(2)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none', filter: 'none' }], 240); };
function hud(dt) {
  hpLag = Math.max(P.hp, hpLag - dt * 28); const bh = B.hp / B.hpMax; if (dmgT > 0) { dmgT -= dt; if (dmgT <= 0) dmgSum = 0; } if (dmgT < .9) bLag = Math.max(bh, bLag - dt * .25);
  W('hp', P.hp / 100); W('hpl', hpLag / 100); stBars.forEach((b, i) => { const k = clamp(P.st / 25 - i); b.style.transform = `scaleX(${k})`; b.classList.toggle('part', k < 1); }); W('bh', B.hp > 0 ? Math.max(.012, bh) : 0); /* never looks empty while it lives */ W('bhl', bLag); W('bp', B.posture / 100); $('bh').classList.toggle('feed', (B.feed > 0 || B.state === 'enrage' && B.t > .75 && B.surge > 0) && B.alive); $('bp').parentNode.classList.toggle('full', B.state === 'stagger'); $('st').classList.toggle('low', P.st < 25);
  $('burn').style.opacity = P.burn > 0 && P.hp > 0 ? 1 : 0; W('bub', P.burn / 3); $('burnt').textContent = P.burnRolls ? 'On fire: roll once more' : 'On fire: roll twice'; $('foeburn').textContent = [B.burn > 0 && 'On fire', B.bleed > 0 && 'Bleeding'].filter(Boolean).join(', '); $('foeburn').style.opacity = B.alive ? 1 : 0; $('arm').textContent = P.lost ? `Your ${P.weapon} is on the ground` : P.weapon === 'axe' ? 'Axe' : 'Sword and shield'; seekMark();
  $('bleed').style.opacity = P.bleed > 0 && P.hp > 0 ? 1 : 0; W('bld', P.bleed / 4);
  $('lunge').style.opacity = P.lungeT > .14 ? 1 : 0; W('lub', P.lungeT / LUNGE);
  $('brace').style.opacity = P.brace > .15 ? 1 : 0; W('brb', P.brace / BRACE);
  critT -= dt; $('dmg').className = critT > 0 ? 'crit' : ''; const sh = B.alive ? clamp(B.shock / 5) : 0; $('shock').style.opacity = sh > 0 ? 1 : 0; W('shb', sh); const to = B.alive ? clamp((B.tough || 0) / 5) : 0; $('tough').style.opacity = to > 0 ? 1 : 0; W('tob', to); canvas.classList.toggle('stun', P.state === 'stunned');
  $('fl').textContent = P.flasks; $('fk').classList.toggle('empty', !P.flasks); $('dmg').textContent = dmgSum ? Math.round(dmgSum) : ''; noteT -= dt; $('note').style.opacity = clamp(noteT * 2);
  const L = $('lock'), on = g.lock && B.alive && ['play', 'pause', 'replay'].includes(g.mode); L.style.display = on ? 'block' : 'none'; if (on) { tmp.set(0, .15, .1).applyMatrix4(B.rig.chest.matrixWorld).project(cam); L.style.left = (tmp.x * .5 + .5) * 100 + '%'; L.style.top = (.5 - tmp.y * .5) * 100 + '%'; }
  B.eyes.getWorldPosition(flare.position); let e = B.eyeFlash; const rage = B.phase === 3 && B.alive && e < .22; if (rage) e = .22 + Math.sin(g.time * 9) * .03; flare.visible = e > .02; flare.scale.setScalar(.4 + Math.sin(Math.min(1, (1 - e) * 5) * Math.PI / 2) * (B.eyeRed ? 3.2 : 2.3) * e); flare.material.color.setHex(B.eyeRed || rage ? 0xff2010 : 0xffb550); flare.material.opacity = Math.min(1, e * 1.6);
}

// ---------- flow ----------
const SONG = { veyra: 'veyra', orrun: 'orrun' }; // Skarn has the first one, 'fight'
function tune(fade) { const want = !opt.music ? null : g.mode === 'title' ? 'title' : ['intro', 'play', 'pause', 'replay'].includes(g.mode) && !g.practice ? SONG[g.who] || 'fight' : null; want ? music.play(want) : music.stop(fade); } // each fight has its track from the boss's entrance until one of them falls ; practice is quiet
// browsers keep a page silent until the first click or key press
function wake(e) { if (g.mode !== 'title' || e?.target.closest?.('#go,#goprac,#music')) return; audio.init(); audio.volume(opt.vol); tune(); }
for (const e of ['pointerdown', 'click', 'keydown']) addEventListener(e, wake, true);
// The page opens on the name and the centrepiece alone. Browsers keep sound off until the first click or key, so that press opens the menu and starts the music together.
const idle = () => g.mode === 'title' && $('title').classList.contains('idle');
function reveal() { audio.init(); audio.volume(opt.vol); tune(); $('title').classList.remove('idle'); }
addEventListener('click', e => { if (idle()) { e.preventDefault(); e.stopPropagation(); reveal(); } }, true);
// Beating Skarn opens the way to Mother Veyra, for good on this computer. Practice (and she, until then) is tucked away: the ~ key shows or hides those buttons on the title screen
const beaten = () => store.get('beaten', false) || store.get('best', 0) > 0; // a saved best time is a win from before this was kept
// who a win opens the way to: beating one puts the next on the title screen for good
const NEXT = { skarn: { who: 'veyra', key: 'beaten', say: 'Face Mother Veyra' }, veyra: { who: 'orrun', key: 'beaten-veyra', say: 'Face Orrun' } };
const wayOpen = () => { const all = !$('goprac').hidden; $('go').textContent = beaten() ? 'Face Skarn' : 'Enter the ring'; /* one boss among others, once there are others */ $('goveyra').hidden = !beaten() && !all; $('goorrun').hidden = !store.get('beaten-veyra', false) && !all; }; wayOpen();
addEventListener('keydown', e => { if (g.mode !== 'title' || $('title').hidden || e.repeat || e.ctrlKey || e.altKey || e.metaKey || !(e.code === 'Backquote' || e.key === '~')) return; secret(); }, true); function secret() { const h = !$('goprac').hidden; for (const id of ['goprac', 'goveyraprac', 'goorrunprac']) $(id).hidden = h; wayOpen(); }
const touch = new Touch(g, input, { pause: () => pause(), skip: () => tape.on ? tape.stop() : g.mode === 'intro' ? g.intro.finish() : g.cut?.skip(), secret: () => { if (g.mode === 'title' && !idle()) secret(); } }); // phones and tablets
addEventListener('keydown', e => { if (!idle() || e.repeat || e.ctrlKey || e.altKey || e.metaKey || /^(Tab|Escape|Shift|Control|Alt|Meta|F\d*|f|CapsLock)/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); reveal(); addEventListener('keyup', () => setTimeout(() => g.mode === 'title' && $('go').focus({ preventScroll: true })), { once: true }); }, true); // the focus waits for the key to come up, so one press can't also start the fight
document.addEventListener('visibilitychange', () => { if (g.mode === 'title') audio.suspend(document.hidden); });
const musicLabel = () => { $('music').textContent = $('music2').textContent = `Music: ${!opt.music ? 'off' : music.state === 'loading' ? 'loading' : music.state === 'failed' ? 'could not load, click to retry' : 'on'}`; }; music.onstate = musicLabel; musicLabel();
$('music').onclick = () => { audio.init(); audio.volume(opt.vol); if (opt.music && !music.on) { tune(); return; } opt.music = !opt.music; store.set('music', opt.music); musicLabel(); tune(); }; // the very first click only wakes the sound
$('music2').onclick = () => { if (opt.music && music.state === 'failed') { tune(); return; } opt.music = !opt.music; store.set('music', opt.music); musicLabel(); tune(.3); };
function show(id) { tune(); if (id === 'title') requestAnimationFrame(() => title.size(innerWidth, innerHeight)); /* once it is laid out */ if (id !== 'title') $('title').classList.remove('idle'); $('vig').hidden = g.mode === 'title'; for (const s of ['title', 'pause', 'end', 'board']) $(s).hidden = s !== id; $('hud').classList.toggle('on', id !== 'title' && !g.cut && g.mode !== 'intro'); }
// ---------- which boss, which arena ----------
// Every boss but Skarn, and the place they fight in, is only built the first time someone goes to face them.
const PLACE = { skarn: 'yard', veyra: 'crypt', orrun: 'hall' }, BUILD = { veyra: () => { const a = new Crypt(g, scene, arena); return { arena: a, boss: new Veyra(g, a) }; }, orrun: () => { const a = new Hall(g, scene, arena); return { arena: a, boss: new Orrun(g, a) }; } };
function face(who) {
  if (g.place === PLACE[who]) return; B.leave?.(); if (set) { met[g.who].boss.show(false); set.show(false); set = null; } const home = who === 'skarn'; // put the last place away first: each remembers the daylight it found
  if (!home) met[who] ||= BUILD[who](); g.place = PLACE[who]; g.who = who; g.inside = !home; for (const o of yard) o.visible = home; skarn.rig.root.visible = home; B = g.boss = home ? skarn : met[who].boss; if (home) g.storm.reset(); else { set = met[who].arena; B.show(true); set.show(true); tape.meet(who, B, set); }
  $('foe').querySelector('span').firstChild.textContent = B.name; const [a, b] = B.name.split(', '); $('name-card').firstChild.textContent = a; $('name-card').lastElementChild.textContent = b; $('prac').hidden = true; for (const k in PLACE) $('prac' + k).hidden = k !== who; $('armbtn').firstChild.textContent = B.short + "'s attacks: "; $('pracwho').textContent = B.short;
}
// everything back as it is when a fight begins
function fresh() {
  g.cut?.dispose(); g.cut = null; g.intro?.hide(); g.intro = null; P.reset(); B.reset(); g.pack.reset(); g.vents.reset(); g.storm.reset(); g.fx.clear(); g.fx.wash(); PILLARS.forEach(p => p.clean()); g.dark = 0; Object.assign(g, { mode: 'play', lock: true, active: true, hitstop: 0, slowT: 0, trauma: 0, endT: 0, force: null, startT: g.time, clock: 0 }); input.buf = null; hpLag = 100; bLag = 1; dmgSum = 0; view.yaw = 0; view.pitch = .17; view.piv.set(0, 1.5, -8);
}
function start() {
  if (!g.place) face('skarn');
  music.endStop(.3); if (opt.music) music.readyEnd(g.who || 'skarn'); if (music.fighting) music.stop(.4); { const next = SONG[NEXT[g.who]?.who]; if (next && !g.practice) music.fetch(next); } /* the next boss's music loads during this fight */ // a restart begins the track afresh
  audio.init(); audio.volume(opt.vol); fresh();
  // practice drops straight in, as do test runs and anyone who prefers less motion
  if (!g.practice && !g.test && !g.manual && !matchMedia('(prefers-reduced-motion: reduce)').matches) { g.mode = 'intro'; g.intro = new Intro(g, () => { g.intro = null; g.mode = 'play'; g.startT = g.time; input.buf = null; input.mouse = {}; show(null); }); }
  show(null); document.activeElement?.blur(); lockPointer(); touch.begin(); $('prac').hidden = $('armbtn').hidden = !g.practice; arm(false); replay.begin(); tape.begin(); if (g.practice) g.note(touch.on ? `Pause to let ${B.short} attack` : `Press E when you want ${B.short} to attack`); setTimeout(() => g.mode === 'play' && B.greet(), 350);
}
// practice: Skarn's own attacks, off until asked for. The number keys still call up single moves.
function arm(on) { g.armed = on; $('armed').textContent = $('armbtn').lastChild.textContent = on ? 'on' : 'off'; if (!on) g.pack.scatter(); if (g.mode === 'play') g.note(`${B.short} will ${on ? '' : 'not '}attack`); }
// the fight, written down as moves (tape.js): watched again from the end screen, from where the player saw it
const tape = new Tape(g, { fresh, settle, finale: done => { tune(.7); deathScene(done); }, over: () => { $('tapehint').hidden = true; music.endStop(.6); if (g.mode === 'title') { fresh(); g.mode = 'title'; tape.still = false; show('board'); $('hud').classList.remove('on'); $('back').focus(); } else { show('end'); $('tapewatch').focus({ preventScroll: true }); } } }); const watch = (R, says) => { if (!tape.play(R)) return; $('tapehint').textContent = touch.on ? says : `${says}. Esc to close`; $('tapehint').hidden = false; show(null); }; $('tapewatch').onclick = () => watch(tape.last, 'Replay'); $('tape').addEventListener('keydown', e => e.stopPropagation()); // Enter there is the button, not a rematch
const subs = new Subtitles(g, { on: store.get('subtitles', true), keep: v => store.set('subtitles', v) });
const replay = new Replay(g, canvas, { sound: () => audio.tap(), hush: b => audio.suspend(b), on: store.get('record', true), keep: v => store.set('record', v) }); // a video of the fight, kept until the next one
function pause() { g.mode = 'pause'; replay.hold(true); show('pause'); input.keys.clear(); input.mouse = {}; if (document.pointerLockElement) document.exitPointerLock(); audio.suspend(true); $('resume').focus(); }
function resume() { g.mode = 'play'; replay.hold(false); show(null); audio.suspend(false); document.activeElement?.blur(); lockPointer(); }
function end(won) { g.mode = won ? 'won' : 'dead'; g.endT = 0; tune(1.2); const ms = g.killMs; const pc = Math.ceil(B.hp / B.hpMax * 100); const me = g.ending = {}, close = () => { if (g.mode !== (won ? 'won' : 'dead') || g.ending !== me) return; if (!won && B.parting) { setTimeout(close, 60); return; } /* he has something to say first */ if (!won) sfx.lose(); /* a win has the music of the death scene */ $('endh').textContent = won ? B.epitaph : 'You died'; $('end').className = won ? 'screen won' : 'screen'; $('endp').textContent = won ? `${B.short} fell in ${clock(ms)}` : `${B.short} had ${pc}% health left.`; const next = won && !g.practice && NEXT[g.who]; if (next) { $('nextboss').textContent = next.say; if (!g.test) { store.set(next.key, true); wayOpen(); } } $('nextboss').hidden = !next; if (!won) tape.finish(false); $('tape').hidden = !tape.last; show('end'); replay.finish(g.who || 'skarn'); if (document.pointerLockElement) { hadLock = false; document.exitPointerLock(); } $('again').focus({ preventScroll: true }); won ? offerScore(ms) : $('score').hidden = true; }; setTimeout(close, won ? 50 : 3400); } // a loss first shows Skarn's howl and the pack at the body
g.onDeath = () => end(false); g.onWin = () => { g.killMs = Math.round(g.clock * 1000); g.mode = 'cut'; tune(.7); input.buf = null; input.mouse = {}; deathScene(() => { g.fromCut = true; end(true); }); };
function deathScene(over) { g.cut = new (B === skarn ? Cutscene : g.who === 'veyra' ? Doom : Reaping)(g, over); if (opt.music) { const c = g.cut, skip = c.skip; music.end(g.who || 'skarn', () => g.cut === c && !c.over ? c.t : null); c.skip = function () { if (!c.over && c.t >= .3) music.endStop(.9); return skip.call(c); }; } } // the scene has music of its own
$('go').onclick = () => { g.practice = false; face('skarn'); start(); }; $('goprac').onclick = () => { g.practice = true; face('skarn'); start(); }; $('goveyra').onclick = () => { g.practice = false; face('veyra'); start(); }; $('nextboss').onclick = () => { g.practice = false; face(NEXT[g.who].who); start(); }; $('goveyraprac').onclick = () => { g.practice = true; face('veyra'); start(); }; $('goorrun').onclick = () => { g.practice = false; face('orrun'); start(); }; $('goorrunprac').onclick = () => { g.practice = true; face('orrun'); start(); }; g.onFallen = () => end(true); $('resume').onclick = resume; $('armbtn').onclick = () => arm(!g.armed); $('again').onclick = start; $('restart').onclick = start; $('quit').onclick = $('totitle').onclick = () => { replay.drop(); tape.drop(); tape.still = false; music.endStop(.5); g.mode = 'title'; g.cut?.dispose(); g.cut = null; P.reset(); B.reset(); g.pack.reset(); g.vents.reset(); g.storm.reset(); g.fx.clear(); g.fx.wash(); audio.suspend(false); show('title'); };
for (const k of ['sens', 'vol', 'shake']) { const el = $(k); el.value = opt[k]; el.oninput = () => { opt[k] = +el.value; store.set(k, opt[k]); if (k === 'vol') audio.volume(opt.vol); }; }

// ---------- leaderboard ----------
const BEST = who => who === 'skarn' ? 'best' : 'best-' + who; // your own best against each, kept on this computer
let scoreRun = 0; // answers for an earlier win or an already closed panel are dropped
function list(ol, rows, boss, mine, has, msg) { // names come from strangers: text only, never markup
  ol.replaceChildren(...rows.map(r => { const li = document.createElement('li'), n = document.createElement('span'), t = document.createElement('b'); n.textContent = r.name; t.textContent = clock(r.time_ms); li.append(n, t); if (has && tape.plays(boss, has.get(r.id))) { const b = document.createElement('button'); b.className = 'b'; b.textContent = 'Watch'; b.setAttribute('aria-label', `Watch ${r.name}'s fight`); b.onclick = () => watchTop(r, b, msg, boss); b.addEventListener('keydown', e => e.stopPropagation()); li.append(b); li.classList.add('film'); } if (r.id === mine) li.classList.add('me'); return li; }));
}
// someone's fight from the list: fetched only when asked for
async function watchTop(r, b, msg, boss) {
  const run = scoreRun; if (b.disabled) return; b.disabled = true; b.textContent = 'Loading'; msg.textContent = '';
  try { const file = await fetchReplay(r.id), ok = () => run === scoreRun && ['title', 'won'].includes(g.mode); if (!ok()) return; face(boss); const R = await tape.open(file, boss); if (!ok()) return; audio.init(); audio.volume(opt.vol); watch(R, `${r.name}, ${clock(r.time_ms)}`); }
  catch (e) { console.warn(e); if (run === scoreRun) msg.textContent = 'That replay could not be played.'; }
  b.disabled = false; b.textContent = 'Watch';
}
async function load(ol, msg, mine, run, boss) {
  msg.textContent = 'Loading times'; ol.replaceChildren();
  try { const rows = await fastest(boss); if (run !== scoreRun) return; list(ol, rows, boss, mine); msg.textContent = rows.length ? '' : 'No times yet. Be the first.'; replays().then(has => { if (run === scoreRun && has.size) list(ol, rows, boss, mine, has, msg); }, () => { }); /* the times stand without them */ }
  catch (e) { await new Promise(r => setTimeout(r, 30)); if (run !== scoreRun) return; msg.textContent = e.closed ? 'This list is not open yet.' : net.blocked ? 'Online times don\'t work on this page. Your own best is still kept.' : 'The leaderboard can\'t be reached right now.'; if (net.blocked || e.closed) $('saveform').hidden = $('sharemsg').hidden = true; }
}
function offerScore(ms) {
  const run = ++scoreRun, boss = g.who, best = store.get(BEST(boss), 0), fair = !g.practice && !g.test, form = $('saveform'), msg = $('savemsg'), film = tape.last?.won ? tape.last : null; $('sharemsg').hidden = !fair || !film; $('score').hidden = false; form.hidden = !fair; $('save').disabled = false; $('name').value = store.get('name', '');
  msg.textContent = fair ? (best && ms >= best ? `Your best is ${clock(best)}.` : best ? 'A new personal best.' : '') : 'Practice wins are not ranked.'; if (fair && (!best || ms < best)) store.set(BEST(boss), ms);
  load($('tops'), $('topmsg'), null, run, boss); if (fair && !touch.on) $('name').focus({ preventScroll: true });
  form.onsubmit = async e => {
    e.preventDefault(); const name = cleanName($('name').value); if (!name) { msg.textContent = 'Enter a name first.'; $('name').focus(); return; }
    store.set('name', name); $('save').disabled = true; msg.textContent = 'Saving';
    try { const { id, rank } = await submit(name, ms, boss); if (run !== scoreRun) return; form.hidden = true; msg.textContent = rank ? `Saved. You are number ${rank}.` : 'Saved.'; $('sharemsg').hidden = true; $('again').focus({ preventScroll: true }); load($('tops'), $('topmsg'), id, run, boss);
      if (film && rank && rank <= TOP) { const told = msg.textContent; msg.textContent = told + ' Adding your replay.'; let kept = false; try { kept = await keepReplay(id, tape.kind, await tape.file(film)); } catch (e) { console.warn('The replay was not saved.', e); } if (run === scoreRun) { msg.textContent = told + (kept ? ' Your replay is saved with it.' : ''); if (kept) load($('tops'), $('topmsg'), id, run, boss); } } }
    catch { if (run === scoreRun) { $('save').disabled = false; msg.textContent = 'Could not save your time. Try again.'; } }
  };
}
const tabs = [...document.querySelectorAll('#whose button')], whose = boss => { for (const b of tabs) b.setAttribute('aria-pressed', b.dataset.boss === boss); load($('alltops'), $('allmsg'), null, ++scoreRun, boss); }; for (const b of tabs) b.onclick = () => whose(b.dataset.boss); // one list for each boss
$('times').onclick = () => { show('board'); $('hud').classList.remove('on'); whose(g.who || 'skarn'); $('back').focus(); }; $('back').onclick = () => { scoreRun++; show('title'); $('times').focus(); };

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
const caps = []; function hitboxes() { for (let i = B.caps.length; i < caps.length; i++) if (caps[i]) caps[i].visible = false; const on = g.showHit && g.practice; B.caps.forEach(([a, x, b, y, r], i) => { const m = caps[i] ||= (() => { const q = new T.Mesh(new T.CapsuleGeometry(1, 1, 4, 10), new T.MeshBasicMaterial({ color: 0x18c0ff, wireframe: true, transparent: true, opacity: .5 })); scene.add(q); return q; })(); m.visible = on; if (!on) return; const p = x.clone().applyMatrix4(a.matrixWorld), q = y.clone().applyMatrix4(b.matrixWorld), L = p.distanceTo(q); m.geometry.dispose(); m.geometry = new T.CapsuleGeometry(r, L, 4, 10); m.position.copy(p).add(q).multiplyScalar(.5); m.quaternion.setFromUnitVectors(tmp.set(0, 1, 0), q.sub(p).normalize()); }); }
function step(h) {
  g.time += h; P.update(h); B.update(h); if (set) set.step(h); else { g.pack.update(h); g.vents.update(h); } P.ablaze.update(h); B.ablaze.update(h); g.fx.step(h);
  // bodies push apart; the gnoll is much heavier
  let dx = P.pos.x - B.pos.x, dz = P.pos.z - B.pos.z, d = Math.hypot(dx, dz) || .001; const Z = B.rig.S, min = (P.state === 'roll' ? .35 + .6 * Z : .35 + .8 * Z) + (B.girth || 0); if (d < min && B.pos.y < .6 && !(B.state === 'stampede' && P.state === 'roll') && !(P.state === 'dash' && P.pastYaw != null) && B.alive && !g.cut && P.hp > 0 && !['held', 'thrown', 'impaled'].includes(P.state)) { const k = (min - d) / d; P.pos.x += dx * k * .85; P.pos.z += dz * k * .85; B.pos.x -= dx * k * .15; B.pos.z -= dz * k * .15; }
  const rad = Math.hypot(P.pos.x, P.pos.z), flung = P.state === 'thrown', slid = P.state === 'knock' && P.t < .7 && P.push.length() > 2.5; // thrown or knocked onto the spikes?
  if (!set && (flung || slid) && rad > RAD - .95 && P.spikeSafe <= 0) { const a = Math.atan2(P.pos.z, P.pos.x), q = PILLARS.find(p => Math.abs(wrap(p.a - a)) * rad < p.w / 2 + .4 && P.pos.y < p.h - .6); if (q) P.impale(q, flung ? (P.bounces ? 16 : 30) : 18); // fall damage was already taken on the first bounce
    else if (flung) { const nx = P.pos.x / rad, nz = P.pos.z / rad, v = P.vel.x * nx + P.vel.z * nz; if (v > 0) { P.vel.x -= nx * v * 1.4; P.vel.z -= nz * v * 1.4; sfx.dent(); g.shake(.5); } } }
  if (P.state !== 'impaled') for (const [o, r] of [[P, RAD - .85], [B, RAD - 1.5 * B.rig.S]]) { const l = Math.hypot(o.pos.x, o.pos.z); if (l > r) { o.pos.x *= r / l; o.pos.z *= r / l; } }
}

function advance(dt) {
  g.real = (g.real || 0) + dt; if (g.endT !== undefined) g.endT += dt; pollPad(dt); if (g.mode === 'pause') return; if (g.mode === 'title') { title.update(dt); return; }
  if (set) { set.clear.value.copy(view.piv); tape.hush(() => set.update(dt)); } else tape.hush(() => g.wind.update(dt)); if (tape.on ? tape.advance(dt) : tape.still) return; if (!tape.on) tape.tick(dt);
  g.intro?.update(dt); if (g.mode === 'play') g.clock += dt; // real fight time: pauses and the cutscene do not count
  let s = dt; if (g.hitstop > 0) { g.hitstop -= dt; s *= .04; } else if (g.slowT > 0) { g.slowT -= dt; s *= g.slowK; }
  try { if (g.cut && !tape.on) tape.hush(() => g.cut.update(dt)); else g.cut?.update(dt); } catch (e) { console.error(e); g.cut.finish(); } /* whatever goes wrong in a death scene, the win still counts */ const n = Math.max(1, Math.ceil(s * 120)); tape.before(); for (let i = 0; i < n; i++) step(s / n); tape.after();
  tape.hush(() => settle(s, dt));
}
// the drawing half of a frame. s: how much time passed in the ring; dt: and in the room
function settle(s, dt) {
  P.trail.update(s); for (const t of B.trails) t.update(s); g.fx.update(s); updateFur(s); P.cape.draw(); P.draw(s); B.draw(s); g.storm.update(dt); g.rain.update(dt); g.fx.updateBolts(dt, cam);
  g.dark = Math.max(0, (g.dark || 0) - dt * 2.2); renderer.toneMappingExposure = 1.05 * (1 - .5 * g.dark); hitboxes(); // sky dims for the strike, no white flash
}
function size() { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, 1.75) * scale; renderer.setPixelRatio(r); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); title.size(w, h); g.fx.u.h.value = h * r / (2 * Math.tan(cam.fov * Math.PI / 360)); }
const light = new Light(g, renderer, scene, cam, arena); let scale = 1, slowN = 0, last = performance.now(); addEventListener('resize', size); size(); show('title');
function draw(dt) { if (g.mode === 'title') { renderer.toneMappingExposure = 1.05; renderer.render(title.scene, title.cam); light.seal(); subs.update(); return; } tape.view(cam) || camera(dt); tape.snap(cam); hud(dt); light.before(); renderer.render(scene, cam); light.after(); subs.update(); replay.frame(dt); }
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (g.manual) return;
  slowN = raw > .024 && raw < .2 ? slowN + 1 : Math.max(0, slowN - 1); if (slowN > 90 && set && B.crypt?.sea.on) { B.crypt.sea.set(false); slowN = 0; } /* the plain water first */ else if (slowN > 90 && light.glow) { light.glow = false; slowN = 0; } /* then the glow */ else if (slowN > 90 && scale > .55) { scale -= .15; slowN = 0; size(); } // drop resolution before dropping frames
  advance(dt); draw(dt);
}
// compile effect shaders now, so the first slam or lightning strike does not hitch
{ const o = V(0, -50, 0), f = () => o; g.fx.decal(f, 1, .01); g.fx.ring(0, 0, { r0: .1, R: .2, v: 1 }); g.fx.craters.add(0, 0, 1); g.fx.bolt(f, () => V(0, -51, 0), { t: .01 }); g.fx.drawBolt(g.fx.bolts[0], cam); renderer.compile(scene, cam); g.fx.clear(); g.mode = 'play'; camera(.016); renderer.render(scene, cam); g.fx.wash(); g.mode = 'title'; } // one hidden frame of the ring, so the first fight starts without a hitch
requestAnimationFrame(frame); $('load').remove();
wearHead(g, renderer); wearCoats(g, renderer); wakeDead(g, renderer); rideReady(renderer); // last: see head.js, pack.js, spectres.js and champion.js
window.game = { light, title, replay, tape, g, P, get B() { return B; }, BC, face, start, advance, draw, view, opt, cam, renderer, scene, step };
