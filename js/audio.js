// Effects are recordings, listed in BANK. The ones made in code stand in when a file is missing; glint, chime, wind and part of shatter are always made in code: Tim chose those over recordings, 2026-12-31. Music: title.mp3, fight.mp3 (Skarn), veyra_fight.mp3 and orrun_fight.mp3 in audio/.
import { kingVoice } from './kingvoice.js';
let gale, pour, tapped, last, ac, out, noiseBuf, vol = .7;
export const audio = {
  init() {
    if (ac) { ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    out = ac.createGain(); out.gain.value = vol; out.connect(comp); const lim = ac.createDynamicsCompressor(), trim = ac.createGain(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .09; trim.gain.value = .88; comp.connect(lim); lim.connect(trim); last = ac.createDynamicsCompressor(); last.threshold.value = -2; last.knee.value = 0; last.ratio.value = 20; last.attack.value = .001; last.release.value = .12; last.connect(ac.destination); trim.connect(last); /* and one more where the music joins in: together they must not overload either */ // a wall for the loudest moments, so many sounds at once never crackle; trim undoes the lift it adds
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    wind(); audio.ready = loadBank(); audio.ready.then(() => { rainfall() || downpour(); }); audio.ready.then(learn);
  },
  volume(v) { vol = v; if (out) out.gain.value = v; if (master) master.gain.value = v; },
  wind(k) { if (gale) { gale.g.gain.setTargetAtTime(.018 + k * .042, ac.currentTime, .25); gale.f.frequency.setTargetAtTime(300 + k * 330, ac.currentTime, .3); } },
  rain(k) { if (pour && Math.abs(k - pour.k) > .004) { pour.k = k; pour.g.gain.setTargetAtTime(k * 1.2, ac.currentTime, .3); } },
  tap() { if (!ac) return null; if (!tapped) last.connect(tapped = ac.createMediaStreamDestination()); return tapped.stream; }, // everything that is heard, for a recording
  suspend(b) { if (ac) b ? ac.suspend() : ac.resume(); },
};
// ---------- music ----------
// Each track starts again while its last notes are still dying away, so there is no gap at the join.
// lead: silence skipped at the front; overlap: seconds from the end at which the next pass comes in; rise: fade-in. Level is set so Skarn's warnings stay clear over it.
const TRACKS = {
  title: { url: 'audio/title.mp3', level: .6, lead: .1, overlap: 1.3, rise: 1 },
  fight: { url: 'audio/fight.mp3', level: .35, lead: .5, overlap: 4.7, rise: .5 },
  veyra: { url: 'audio/veyra_fight.mp3', level: .8, lead: 0, overlap: 8.2, rise: .1 }, // her opening is loud from the first instant
  orrun: { url: 'audio/orrun_fight.mp3', level: .65, lead: .2, overlap: 8.2, rise: .5 }, // these two are louder than Skarn's on purpose
};
// one for each boss's death, played once through. from: where to come in, so that its great moment meets the scene's
const SCORES = {
  skarn: { url: 'audio/skarn_end.mp3', level: .85, from: .55 }, // the last stab as he is blown apart
  veyra: { url: 'audio/veyra_end.mp3', level: .72, from: 0 }, // falls silent as the bell comes down
  orrun: { url: 'audio/orrun_end.mp3', level: .85, from: 4.8 }, // drums with the lightning, the peak with the last blow
};
let ending = null;
let master, on = null; // on: what is playing now
// a file, tried again if the connection hiccups. One that is not there at all is not asked for twice
const grab = async (url, tries = 3) => { for (let i = 1; ; i++) { try { const q = await fetch(url); if (q.ok) return await q.arrayBuffer(); if (q.status === 404) tries = 0; throw new Error(`${url}: ${q.status}`); } catch (e) { if (i >= tries) throw e; await new Promise(w => setTimeout(w, 700 * i)); } } };
let heard = false; // whether any music has arrived: until then the effects leave it most of the connection
const fetchTrack = T => T.loading ||= grab(T.url).finally(() => { heard = true; }).then(b => ac.decodeAudioData(b)).catch(e => { T.loading = null; throw e; });
function cue() { // keeps a few seconds booked ahead
  if (!on?.song) return; const me = on, { T, song } = me, now = ac.currentTime; if (me.next && me.next > now + 5) return;
  const s = ac.createBufferSource(), at = Math.max(me.next, now + .05); s.buffer = song; s.connect(me.fader); s.start(at, T.lead); me.playing.push(s); s.onended = () => { me.playing = me.playing.filter(q => q !== s); }; me.next = at + song.duration - T.lead - T.overlap;
}
setInterval(cue, 1000);
export const music = {
  state: '', onstate: null, tell(s) { music.state = s; music.onstate?.(); }, // loading, playing or failed
  get on() { return !!on?.playing.length && ac?.state === 'running'; },
  get track() { return on?.name ?? null; },
  get fighting() { return !!on && on.name !== 'title'; },
  fetch(name) { if (ac) fetchTrack(TRACKS[name]).catch(() => { }); }, // have it ready before it is wanted
  async play(name) {
    if (!ac || on?.name === name) return; music.stop(); const T = TRACKS[name], me = on = { name, T, fader: ac.createGain(), playing: [], next: 0, song: null };
    if (!master) { master = ac.createGain(); master.gain.value = vol; master.connect(last); } me.fader.connect(master); me.fader.gain.setValueAtTime(0, ac.currentTime);
    let song; music.tell('loading'); try { song = await fetchTrack(T); } catch (e) { console.warn('Music could not load.', e); if (on === me) { on = null; music.tell('failed'); } return; }
    if (name === 'title') fetchTrack(TRACKS.fight).catch(() => {}); // have it ready for the fight
    if (on !== me) return; me.song = song; me.fader.gain.setValueAtTime(0, ac.currentTime); me.fader.gain.linearRampToValueAtTime(T.level, ac.currentTime + T.rise); cue(); music.tell('playing');
  },
  readyEnd(who) { if (ac) fetchTrack(SCORES[who]).catch(() => { }); },
  // now(): seconds into the scene, or nothing once it is over. A file that comes late joins in at the right place
  async end(who, now) {
    if (!ac) return; music.endStop(.1); const S = SCORES[who], me = ending = {}; let song; try { song = await fetchTrack(S); } catch { return; } const t = now(); if (ending !== me || t == null) return;
    if (!master) { master = ac.createGain(); master.gain.value = vol; master.connect(last); } const s = me.s = ac.createBufferSource(), g = me.g = ac.createGain(); g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(S.level, ac.currentTime + (S.from || t > .1 ? .12 : .01)); s.buffer = song; s.connect(g); g.connect(master); s.onended = () => { if (ending === me) ending = null; }; s.start(0, S.from + t);
  },
  endStop(fade = .8) { const e = ending; ending = null; if (!e?.s) return; const t = ac.currentTime, v = e.g.gain.value; e.g.gain.cancelScheduledValues(t); e.g.gain.setValueAtTime(v, t); e.g.gain.linearRampToValueAtTime(0, t + fade); e.s.stop(t + fade + .05); },
  get ending() { return !!ending?.s; },
  stop(fade = 1.6) {
    if (music.state) music.tell(''); if (!on) return; const { fader, playing } = on, t = ac.currentTime, g = fader.gain, v = g.value; on = null; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + fade); for (const s of playing) s.stop(t + fade + .05);
  },
};
// ---------- spoken lines ----------
// audio/sfx/orrun_intro.mp3, orrun_interlude.mp3 and orrun_defeat.mp3 (the player's defeat, not his) are one plain voice; kingvoice.js makes a king of it once, when the game has loaded
const lines = {}; let said = null;
async function learn() { for (const n of ['intro', 'interlude', 'defeat']) try { const q = await fetch(`audio/sfx/orrun_${n}.mp3`); if (q.ok) lines[n] = await kingVoice(await ac.decodeAudioData(await q.arrayBuffer())); } catch { /* he only growls */ } }
export const speech = {
  get ready() { return !!lines.intro && !!lines.interlude; },
  about(name) { return lines[name] && { spoken: lines[name].spoken, phrases: lines[name].phrases }; },
  // starts the line, with the music held down under it. mouth(): how far open his jaw is now; t: ask about a given moment instead
  say(name = 'intro', k = .8) {
    const line = lines[name]; if (!ac || !line) return null; speech.hush(.05); const s = ac.createBufferSource(), g = ac.createGain(), t0 = ac.currentTime, L = line; s.buffer = L; g.gain.value = k; s.connect(g); g.connect(out); s.start(); const me = said = { s, g }; if (master) { master.gain.setTargetAtTime(vol * .45, t0, .12); }
    s.onended = () => { if (said === me) { said = null; if (master) master.gain.setTargetAtTime(vol, ac.currentTime, .4); } };
    return { name, phrases: L.phrases, spoken: L.spoken, mouth: t => L.mouth[Math.round(Math.max(0, t ?? ac.currentTime - t0 - (ac.outputLatency || .02)) * 60)] || 0, now: () => ac.currentTime - t0 };
  },
  hush(fade = .3) { if (!said) return; const { s, g } = said, t = ac.currentTime; said = null; g.gain.setTargetAtTime(0, t, fade / 3); s.stop(t + fade); if (master) master.gain.setTargetAtTime(vol, t, .3); },
};
const r = (a, b) => a + Math.random() * (b - a);
// ---------- recordings ----------
// audio/sfx/flesh1.wav, flesh2.wav ... n = how many there are. Replace a file under the same name and it just works: silence at the
// front is skipped, the volume is evened out and long tails fade, all here, never in the file. A missing file falls back to the synth.
// at: share of the peak that counts as the start; max: seconds kept; db: loudness of the loudest moment; top: highest peak allowed, for clips with a sharp click in them; solo: a new one fades out the last; plain: a single file with no number in its name; loop: the file is a seamless loop, so it is cut at its quietest point instead of its ends
// bed: used instead of db for a steady sound: levelled by its middle loudness, so one stray snap in a quiet take does not keep all of it too quiet; air: how much its crackle is lifted, in dB; swell: it grows for this many seconds, then gets out of the way
// ext: the file type, if it is not a .wav; only: the numbers to use, if not all of them
// voice: Skarn has one throat. A sound of higher or equal rank cuts off the one before; a lower one is swallowed, so a grunt never hides a warning.
// Listed in the order they are fetched: what is heard first and most often comes first.
const BANK = {
  swing: { n: 4, at: .3, max: .5, db: -17 },
  flesh: { n: 4, at: .4, max: .7, db: -16 },
  block: { n: 4, at: .3, max: .7, db: -16 },
  step: { n: 4, at: .3, max: .3, db: -22 },
  bigStep: { n: 4, at: .3, max: .5, db: -15 },
  claw: { n: 4, at: .3, max: .4, db: -18 },
  splat: { n: 4, at: .12, max: .5, db: -20, top: .4 },
  roar: { n: 4, at: .3, max: 2.2, db: -11, voice: 3 },
  growl: { n: 4, at: .25, max: 1.1, db: -19, voice: 2 },
  snarl: { n: 4, at: .25, max: 1, db: -18, voice: 2 },
  rear: { n: 4, at: .25, max: 1, db: -18, voice: 2 },
  heavySwing: { n: 4, at: .3, max: .5, db: -15.5 },
  whirlwind: { n: 1, at: .1, max: .6, db: -17, loop: true },
  roll: { n: 4, at: .25, max: .5, db: -20 },
  hurt: { n: 4, at: .3, max: .5, db: -17 },
  rainLoop: { n: 4, only: [1, 3], at: .1, max: 6, db: -20, loop: true, ext: 'mp3' }, // two takes of each run together at different speeds, so the join is never heard as a pattern
  gulp: { n: 4, only: [1, 3, 4], at: .15, max: .9, db: -19, ext: 'mp3' },
  healing: { n: 1, at: .1, max: 2, db: -19 },
  parry: { n: 4, at: .3, max: 1, db: -15 },
  slam: { n: 4, at: .4, max: 2.4, db: -13, solo: true },
  yelp: { n: 4, at: .25, max: .5, db: -17, voice: 3 },
  // the fire vents in Skarn's arena: the warning, then two layers of the column of fire. (The old fire1-4.wav are still in the folder, unused)
  ventWarn: { n: 4, at: .03, max: 1.48, bed: -21, air: 12, swell: 1.25, ext: 'mp3' }, ventBurst: { n: 4, at: .1, max: 2, db: -13, ext: 'mp3' }, bonfire: { n: 1, at: .03, max: 2, bed: -18, air: 9, ext: 'mp3' },
  thunder: { n: 4, at: .3, max: 2.6, db: -12, solo: true },
  burst: { n: 4, at: .3, max: .9, db: -13 },
  laugh: { n: 4, at: .2, max: 2, db: -17, voice: 3 },
  howl: { n: 4, at: .12, max: 2.2, db: -14, voice: 3, layer: true },
  pupGrowl: { n: 4, at: .25, max: .6, db: -23 },
  yip: { n: 4, at: .2, max: .45, db: -21, ext: 'mp3' }, farThunder: { n: 4, at: .12, max: 2.5, db: -16, ext: 'mp3' }, bubbles: { n: 4, only: [1, 3, 4], at: .1, max: 1.2, db: -19, ext: 'mp3' }, // gulp 2 is too faint to lift, bubbles 2 is mostly spray
  pupYelp: { n: 4, at: .25, max: .5, db: -21 },
  enrage: { n: 4, at: .2, max: 2.4, db: -8.5, voice: 3 },
  clack: { n: 4, at: .5, max: .4, db: -17, top: .6 },
  crit: { n: 4, at: .3, max: .5, db: -11 },
  bash: { n: 4, at: .3, max: .5, db: -8 },
  inhale: { n: 4, at: .2, max: .58, db: -24 },
  loss: { n: 1, at: .1, max: 4, db: -7, plain: true },
  die: { n: 4, at: .2, max: 2.4, db: -11, voice: 3 },
  // Mother Veyra's
  toll: { n: 4, only: [1, 2, 4], at: .5, max: 4.5, db: -13, ext: 'mp3' }, // 3 fights her music on every note, and 2 on all but F and C
  wallToll: { n: 1, at: .06, max: 5, db: -11.15, top: 1.3, ext: 'mp3' }, // a distant church bell, for the bells along the wall (WALL)
  bellSlam: { n: 4, at: .3, max: 2.6, db: -11, ext: 'mp3' },
  bellCrash: { n: 4, at: .45, max: 1.5, db: -7, top: 1.5, ext: 'mp3' },
  hands: { n: 4, at: .2, max: 1.4, db: -15, ext: 'mp3' },
  // Orrun's
  plateHit: { n: 4, at: .4, max: .55, db: -15, ext: 'mp3' }, growlKing: { n: 4, at: .15, max: 1.9, db: -14, ext: 'mp3' }, stab: { n: 4, at: .4, max: 2, db: -10, ext: 'mp3' }, wail: { n: 4, at: .2, max: 2.8, db: -13, solo: true, ext: 'mp3' }, breath: { n: 4, at: .15, max: 1.5, db: -19, ext: 'mp3' }, march: { n: 4, at: .12, max: 3.6, db: -12, solo: true, ext: 'mp3' }, neigh: { n: 2, at: .15, max: 1.9, db: -13, ext: 'mp3' }, gallop: { n: 2, at: .12, max: 2.4, db: -11, ext: 'mp3' }, boneGrow: { n: 4, at: .2, max: 2.1, db: -13, ext: 'mp3' }, glass: { n: 4, at: .3, max: 2.4, db: -13, ext: 'mp3' },
  bone: { n: 4, at: .4, max: .8, db: -14, ext: 'mp3' }, chop: { n: 4, at: .4, max: .6, db: -14, ext: 'mp3' },
};
let throat = null;
const loadBank = async () => { // a few at a time and in the order listed, so what is needed first, and the music, are not stuck behind thirty megabytes of the rest
  const jobs = Object.entries(BANK).flatMap(([name, B]) => { B.takes = []; return Array.from({ length: B.n }, (_, i) => i).filter(i => !B.only || B.only.includes(i + 1)).map(i => async () => { try { const d = await ac.decodeAudioData(await grab(`audio/sfx/${name}${B.plain ? '' : i + 1}.${B.ext || 'wav'}`)); const M = measure(B.loop ? recut(d) : B.bed ? await even(d, B) : d, B); if (B.bed) M.gain = 1; B.takes.push({ ...M, no: i + 1 }); } catch { /* the synth stands in */ } }); }), t0 = performance.now(), wait = () => new Promise(q => setTimeout(q, 100));
  await Promise.all(Array.from({ length: 10 }, async (_, w) => { while (jobs.length) { if (w > 3 && !heard && performance.now() - t0 < 8000) { await wait(); continue; } await jobs.shift()?.(); } }));
};
function recut(buf) { // turns a loop round so that it starts and ends in its quietest moment: one whole whoosh, ready to overlap with the next
  const n = buf.length, sr = buf.sampleRate, w = sr * .06 | 0, d0 = buf.getChannelData(0); let low = 1e9, cut = 0; for (let i = 0; i < n; i += w >> 2) { let q = 0; for (let j = 0; j < w; j++) q += d0[(i + j) % n] ** 2; if (q < low) { low = q; cut = (i + (w >> 1)) % n; } }
  const out = ac.createBuffer(buf.numberOfChannels, n, sr), ease = sr * .006 | 0; for (let c = 0; c < buf.numberOfChannels; c++) { const a = buf.getChannelData(c), b = out.getChannelData(c), step = a[n - 1] - a[0]; for (let i = 0; i < n; i++) { const k = (i + cut) % n; b[i] = a[k] + (k < ease ? step * (1 - k / ease) : 0); } } return out; // the small jump at the old join is smoothed away
}
async function even(buf, { bed, air }) { // levels a steady sound and brings its crackle forward without adding hiss
  const sr = buf.sampleRate, oc = new OfflineAudioContext(1, buf.length, sr), s = oc.createBufferSource(); s.buffer = buf; let n = s; for (const [type, f, q, gain] of [['highpass', 55, 1, 0], ['peaking', 1900, .55, air], ['lowpass', 5500, .5, 0]]) { const b = oc.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; n.connect(b); n = b; } n.connect(oc.destination); s.start();
  const x = (await oc.startRendering()).getChannelData(0), w = sr / 10 | 0, L = []; for (let i = 0; i + w <= x.length; i += w) { let e = 0; for (let j = i; j < i + w; j++) e += x[j] ** 2; L.push(Math.sqrt(e / w)); }
  const g = 10 ** (bed / 20) / L.sort((a, b) => a - b)[L.length >> 1], out = ac.createBuffer(1, x.length, sr), y = out.getChannelData(0); for (let i = 0; i < x.length; i++) y[i] = .55 * Math.tanh(x[i] * g / .55); return out; // a snap may stand out, but not hurt
}
function measure(buf, B) { // where the sound starts and ends, and the gain that brings it to B.db
  const n = buf.length, sr = buf.sampleRate, x = new Float32Array(n); for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / buf.numberOfChannels; }
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); if (pk < .001) throw 0; let a = 0, z = n - 1; while (Math.abs(x[a]) < pk * B.at) a++; while (Math.abs(x[z]) < pk * .015) z--; a = Math.max(0, a - sr * .004 | 0);
  const w = sr * .05 | 0; let top = 0; for (let i = a; i < z; i += w >> 1) { let q = 0; for (let j = i; j < Math.min(n, i + w); j++) q += x[j] * x[j]; top = Math.max(top, q / w); }
  return { buf, from: a / sr, len: Math.min(B.max, (z - a) / sr), gain: Math.min(8, (B.top || 1.2) / pk, 10 ** (B.db / 20) / Math.sqrt(top)) };
}
let lag = 0; // seconds until the next recording starts
function rec(name, k = 1, rate = 1, dur = 9, rank = BANK[name].voice, skip = 0) { // skip: seconds left out at the front. Plays one of the takes, never the same twice running; false if there are none
  const B = BANK[name]; if (!ac || !B.takes?.length) return false; if (rank !== undefined && throat && throat.rank > rank) return true; let q; do q = B.takes[Math.random() * B.takes.length | 0]; while (q === B.last && B.takes.length > 1); B.last = q; if (!B.plain) rate *= r(.96, 1.04);
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + lag, T = Math.min(dur, q.len / rate, B.swell ? B.swell + .15 : 9), fade = B.swell ? .15 : Math.min(.35, T * .3), v = q.gain * k; s.buffer = q.buf; s.playbackRate.value = rate; s.connect(g); g.connect(out);
  g.gain.setValueAtTime(.0001, t); if (B.swell) { g.gain.linearRampToValueAtTime(v * .45, t + .03); g.gain.linearRampToValueAtTime(v, t + B.swell * .85); } else g.gain.linearRampToValueAtTime(v, t + .003); g.gain.setValueAtTime(v, t + T - fade); g.gain.linearRampToValueAtTime(0, t + T); s.start(t, q.from + skip); s.stop(t + T + .02);
  const hush = o => { if (!o) return; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, .05); o.s.stop(t + .3); }, me = { s, g, rank, name };
  if (B.solo) { hush(B.now); B.now = me; } if (rank !== undefined) { if (!(B.layer && throat?.name === name)) hush(throat); throat = me; }
  s.onended = () => { if (B.now === me) B.now = null; if (throat === me) throat = null; };
  return true;
}
const spark = (k, rate, dur, skip) => { const T = BANK.thunder.now; BANK.thunder.now = null; const ok = rec('thunder', k, rate, dur, undefined, skip); BANK.thunder.now = T; return ok; }; // a short, high piece of recorded lightning. It must not cut off real thunder
function env(peak, a, d, t0 = 0) {
  const g = ac.createGain(), t = ac.currentTime + t0; g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); return g;
}
function noise(type, f0, f1, q, peak, a, d, t0 = 0) {
  if (!ac) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), t = ac.currentTime + t0;
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  s.connect(f); f.connect(env(peak, a, d, t0)); s.start(t, r(0, 1.5)); s.stop(t + a + d + .05);
}
function tone(type, f0, f1, peak, a, d, t0 = 0) {
  if (!ac) return; const o = ac.createOscillator(), t = ac.currentTime + t0; o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(env(peak, a, d, t0)); o.start(t); o.stop(t + a + d + .05);
}
function voice(f0, f1, f2, peak, dur, rough = 30, form = 700) { // throat: saw + rough AM through two formants
  if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), o2 = ac.createOscillator(), am = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
  o.type = 'sawtooth'; o2.type = 'square';
  for (const [x, m] of [[o, 1], [o2, .503]]) { x.frequency.setValueAtTime(f0 * m, t); x.frequency.linearRampToValueAtTime(f1 * m, t + dur * .4); x.frequency.linearRampToValueAtTime(f2 * m, t + dur); x.connect(am); x.start(t); x.stop(t + dur + .1); }
  lfo.frequency.value = rough; lg.gain.value = .5; lfo.connect(lg); lg.connect(am.gain); am.gain.value = .6; lfo.start(t); lfo.stop(t + dur + .1);
  const g = env(peak, dur * .15, dur * .85);
  for (const [f, q] of [[form, 3], [form * 2.4, 5]]) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * .7, t); b.frequency.linearRampToValueAtTime(f, t + dur * .4); b.frequency.linearRampToValueAtTime(f * .6, t + dur); am.connect(b); b.connect(g); }
  noise('bandpass', form * 1.5, form, 1.2, peak * .35, dur * .2, dur * .7);
}
// Three bass notes stepping down, E - C - A; the last one is held and left to die away.
// Saws through a closing filter keep the pitch audible on small speakers.
const FALL = [[82.41, 0, .4], [65.41, .46, .4], [55, .92, 3.4]]; // Hz, start, length
function threeNotes() {
  if (!ac) return; const t0 = ac.currentTime + .05;
  FALL.forEach(([hz, at, len], i) => {
    const t = t0 + at, held = i === 2, f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(950, t); f.frequency.exponentialRampToValueAtTime(held ? 150 : 320, t + len * (held ? .8 : 1));
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(held ? .66 : .56, t + .03); g.gain.exponentialRampToValueAtTime(held ? .4 : .34, t + len * (held ? .6 : .8)); g.gain.exponentialRampToValueAtTime(.001, t + len); f.connect(g); g.connect(out);
    for (const [type, m, det, v] of [['sawtooth', 1, -6, .42], ['sawtooth', 1, 7, .42], ['triangle', 2, 0, .2], ['sine', 1, 0, .8]]) { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.value = hz * m; o.detune.value = det; a.gain.value = v; o.connect(a); a.connect(type === 'sine' ? g : f); o.start(t); o.stop(t + len + .05); }
  });
}
// the recorded rain, always running and turned up and down by audio.rain. False if there is no recording: then the one below, made in code, stands in
const RAIN = .72;
function rainfall() {
  const L = BANK.rainLoop.takes; if (!L?.length) return false; const g = ac.createGain(); g.gain.value = 0; g.connect(out);
  L.forEach((q, i) => { const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = q.buf; s.loop = true; s.playbackRate.value = [1, .87][i] || 1; a.gain.value = q.gain * RAIN * .7; s.connect(a); a.connect(g); s.start(0, i * 2.3); });
  pour = { g, k: 0 }; return true;
}
function downpour() { // a broad hiss, a lower drumming on the stone, and a slow swell so it never sits still
  const g = ac.createGain(), sw = ac.createOscillator(), sg = ac.createGain(), m = ac.createGain(); g.gain.value = 0; g.connect(m); m.gain.value = .85; sw.frequency.value = .17; sg.gain.value = .15; sw.connect(sg); sg.connect(m.gain); m.connect(out); sw.start();
  for (const [type, f, q, v, rate, at] of [['bandpass', 4300, .45, .085, 1, 0], ['bandpass', 1300, .5, .06, .83, .7], ['lowpass', 330, .6, .09, .61, 1.3]]) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; b.type = type; b.frequency.value = f; b.Q.value = q; a.gain.value = v; s.connect(b); b.connect(a); a.connect(g); s.start(0, at); }
  pour = { g, k: 0 };
}
function wind() {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = .8; g.gain.value = 0; l.frequency.value = .11; lg.gain.value = 190;
  l.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); g.connect(out); s.start(); l.start(); gale = { g, f };
}
const metal = (p, d, base) => [1, 1.51, 2.32, 3.17, 4.61].forEach((m, i) => tone(i ? 'sine' : 'triangle', base * m * r(.98, 1.02), base * m * .99, p / (1 + i * .5), .002, d / (1 + i * .4)));
// Mother Veyra's music is in D minor, and all her bells are tuned to it. A bell carries a minor third inside it, so only bells on D, G and A stay in the key.
const D4 = 293.66, NOTES = [D4 / 2, 196, 220, D4, 392, 440, D4 * 2], SMALL = NOTES.slice(0, 3), BURST = NOTES.slice(3, 6), CAST = { 1: 267.4, 2: 257.3, 4: 294, wall: 467 }; // CAST: the note each recorded toll was struck at, and wallToll
const WALL = 'wall'; // the recorded bell along the wall: 'wall' is the distant church bell, null the same toll as her other bells
const near = (hz, set = NOTES) => set.reduce((a, n) => Math.abs(Math.log2(n / hz)) < Math.abs(Math.log2(a / hz)) ? n : a);
// The tune of the bells along the wall, heard so many times as the ring goes round. There is one red circle for each note (crypt.js). beat: seconds from note to note
// Notes are named as here, with A4 at 440: Ableton calls that one A3. F, and the C her throw strikes, are played on recording 2, whose brighter third is the one they need to stay in the key
const TUNES = {
  main: { notes: ['A4', 'D4', 'G4', 'A4', 'D4', 'A4', 'D5', 'D4'], beat: .386, times: 2 },
  falling: { notes: ['A4', 'F4', 'G4', 'D4'], beat: .579, times: 3 },
};
const pitch = n => 440 * 2 ** (({ C: -9, D: -7, F: -4, G: -2, A: 0, Bb: 1 })[n.slice(0, -1)] / 12 + +n.at(-1) - 4);
let song = TUNES.main; // the one the game plays
let verse = 0; // how far the lone bells of her second stage have come through it
let struck = 0; // bells that ring over and over take turns, instead of being picked at random
function ring(hz, k, dur, no = 4) { // the recorded bell at exactly this note; false if it is not there
  const far = no === 'wall' && BANK.wallToll.takes?.[0], q = far || BANK.toll.takes?.find(t => t.no === no) || BANK.toll.takes?.[0]; if (!ac || !q) return false; const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime, rate = hz / CAST[far ? 'wall' : q.no], T = Math.min(dur, q.len / rate), fade = Math.min(1.2, T * .55), v = q.gain * k;
  s.buffer = q.buf; s.playbackRate.value = rate; s.connect(g); g.connect(out); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.setValueAtTime(v, t + T - fade); g.gain.linearRampToValueAtTime(0, t + T); s.start(t, q.from); s.stop(t + T + .02); return true;
}
const BELLS = .5; // every bell of Mother Veyra's, together: they drowned everything else at 1
export const sfx = {
  swing: (p = 1) => rec('swing', 1, p) || noise('bandpass', 500 * p, 2100 * p, 1.4, .32, .06, .14),
  heavySwing: () => { if (rec('heavySwing')) return; noise('bandpass', 260, 1300, 1.2, .5, .09, .2); },
  claw: () => { if (rec('claw')) return; noise('bandpass', 380, 1500, 1.1, .5, .05, .15); },
  flesh: big => rec('flesh', big ? 1.15 : .8, big ? .92 : 1.06) || sfx.thump(big),
  thump: big => { if (rec('bigStep', big ? 1.1 : .8, .74)) { rec('bash', big ? .26 : .16, .72); return; }  noise('lowpass', 2600, 200, .8, .75, .002, big ? .2 : .12); tone('sine', big ? 150 : 190, 45, .8, .002, big ? .24 : .14); noise('bandpass', 900, 400, 3, .35, .01, .1, .02); },
  thud: k => { if (rec('bigStep', 1.5 * k, .66)) { rec('flesh', .5 * k, .7); return; }  tone('sine', 120, 34, .95 * k, .003, .3); noise('lowpass', 1300, 90, .8, .85 * k, .002, .24); metal(.13 * k, .3, r(170, 260)); },
  glance: () => { rec('block', .85, r(1.15, 1.3)) || sfx.clack(); rec('plateHit', .3, r(1.3, 1.6)) || metal(.07, .3, r(900, 1300)); }, // a blow that does nothing still has to be heard
  clink: () => { rec('plateHit', .14, r(1.35, 1.7)) || metal(.05, .16, r(700, 1100)); },
  // The knight being hurt is recordings only: Tim could hear the sounds made in code under them. Each keeps its old one for when no recording has loaded.
  // land: he hits the ground, or something hits all of him; scrap: a piece of his armour bouncing away. thud, clink and stick are still made in code, for the bosses and the scenes
  land: k => { if (!rec('plateHit', .8 * k, .74)) { sfx.thud(k); return; } rec('flesh', .95 * k, .74); rec('bigStep', 1.1 * k, .8); },
  // pound: a boss's weapon or hands coming down hard, often on him; feed: Skarn drinking from the wound he has bitten; lodge: his own weapon, knocked away, sticking in the floor
  pound: k => { if (!rec('bigStep', 1.5 * k, .68)) { sfx.thud(k); return; } rec('bash', .4 * k, .62); },
  feed: () => { if (!rec('splat', 1.3, .7)) { sfx.drink(); return; } rec('flesh', .6, .68); },
  lodge: () => { rec('stab', .4, 1.15, 1) || sfx.stick(); },
  scrap: () => { rec('plateHit', .16, r(1.5, 1.9)) || sfx.clink(); },
  dent: () => { if (rec('plateHit', .55, .8)) { rec('block', .35, .74); return; } metal(.13, .28, r(150, 200)); noise('lowpass', 1200, 120, .8, .5, .002, .12); },
  splat: big => { if (rec('splat', big ? 1.2 : .85, big ? .92 : 1.05)) return; noise('bandpass', 1400, 320, 2.2, .4, .012, big ? .3 : .18, .03); noise('lowpass', 900, 200, 3, .35, .02, .22, .1); },
  burst: () => { if (rec('burst')) return; noise('lowpass', 2400, 110, 1.2, 1, .002, .42); noise('bandpass', 1100, 260, 2.4, .7, .01, .4, .03); noise('bandpass', 1700, 500, 3, .35, .03, .5, .16); tone('sine', 150, 32, .9, .002, .34); },
  // Mother Veyra's bell: cracked bronze, so the partials sit slightly wrong against each other and beat
  // her bell coming down in the water; k: loudness
  bellSlam: (k = 1) => { if (rec('bellSlam', k * BELLS)) return; sfx.slam(); sfx.knell(.62, .9 * k); },
  // a smaller bell answering: the same strike, fewer voices, soon gone
  chime: (p = 1, k = 1, f = near(92 * p, SMALL), third = 1.1892) => { k *= BELLS; for (const [m, v, d] of [[1, .4, 1.5], [third, .26, 1.1], [2, .28, .8], [2.997, .14, .4]]) tone('sine', f * m, f * m, v * .5 * k, .004, d); noise('bandpass', 1900 * p, 700, 1.4, .2 * k, .002, .1); },
  // p: pitch, taken to the nearest note of her scale (1 is D, .84 A, .6 G, .5 low D); k: loudness. One recorded bell plays every size of bell; quiet ones are cut short, since many of those sound together
  knell: (p = 1, k = 1, hz = near(D4 * p), take = 4) => { if (ring(hz, k * BELLS, k > .75 ? 9 : 1.7, take)) return; k *= BELLS; const f = hz / 2; for (const [m, v, d] of [[.5, .34, 3.4], [1, .4, 3], [1.012, .22, 2.6], [1.183, .3, 2.2], [1.506, .2, 1.8], [2, .3, 1.5], [2.03, .16, 1.2], [2.514, .15, 1], [3.01, .12, .7], [4.17, .09, .45], [5.43, .06, .3]]) tone('sine', f * m, f * m * .997, v * .5 * k, .004, d); noise('bandpass', 1900 * p, 700, 1.4, .26 * k, .002, .14); noise('bandpass', 520 * p, 480, 9, .3 * k, .004, .5); },
  wallTune: name => { if (name) { song = TUNES[name]; verse = 0; } return { count: song.notes.length * song.times, beat: song.beat }; }, // how many notes and how far apart; a name changes the tune (dev/bells.html)
  // one of the bells along the wall. p: its size, heard in the knock of the strike. n: its place in the ring, and so in the tune; 'struck': the one her throw hits, leading in; nothing: a lone bell, which takes the tune on by one note
  wallBell: (p, k, big, n) => {
    const { notes } = song; let note; if (n === 'struck') { note = 'C3'; verse = 2; } /* a note the tune never has, so it cannot repeat one; a lone bell still to land takes G, then D */ else if (n >= 0) { note = notes[n % notes.length]; big = true; k = .75; verse = 0; } else { note = notes[verse %= notes.length]; verse = (verse + 1) % notes.length; }
    const hz = pitch(note), bright = 'CF'.includes(note[0]); big ? sfx.knell(p, k, hz, WALL || (bright ? 2 : 4)) : sfx.chime(p, k, hz, bright ? 1.2599 : 1.1892);
  },
  // a falling bell bursting: a hard crack, a bright broken clang, pieces scattering, water
  shatter: (p = 1, k = 1) => { k *= BELLS * .7; /* the loudest were being squashed, so halving them takes more */ const hz = near(345 * p, BURST); if (rec('bellCrash', .62 * k, p < .85 ? p * .92 : .95)) { // three layers: the crash, a real bell ringing as it breaks, and a cracked clang on the instant it lands, over a hard knock of stone
      ring(hz, 1.15 * k, 1.05, struck++ % 2 ? 1 : 4); for (const [st, d] of [[0, .8], [5, .55], [10, .42], [15, .3], [19, .2]]) { const m = 2 ** (st / 12); tone('triangle', hz * m, hz * m, .2 * k / Math.sqrt(m), .002, d); } noise('lowpass', 1900, 90, .8, .45 * k, .001, .16); tone('sine', 105, 36, .6 * k, .002, .26); return; } noise('lowpass', 3200, 120, .8, .75 * k, .002, .3); for (const [m, d] of [[1, .7], [1.34, .5], [1.91, .4], [2.63, .3], [3.7, .22]]) tone('triangle', 330 * p * m, 322 * p * m, .13 * k / Math.sqrt(m), .002, d); noise('highpass', 5200, 2600, .8, .3 * k, .002, .22, .03); for (let i = 0; i < 4; i++) tone('sine', r(1500, 3800), r(1400, 3500), .035 * k, .002, .12, r(.08, .5)); tone('sine', 90, 34, .55 * k, .003, .3); },
  thunder: () => { if (rec('thunder')) return; noise('highpass', 6500, 1800, .7, .8, .001, .12); noise('bandpass', 2400, 300, .8, .9, .002, .35); noise('lowpass', 700, 50, .7, 1, .01, 1.7, .05); tone('sine', 72, 26, .9, .004, 1.2); tone('sawtooth', 118, 122, .07, .05, .9, .1); },
  thunderFar: v => { if (rec('farThunder', v)) return;  noise('lowpass', 240, 60, .7, .42 * v, .25, 2.4); noise('lowpass', 420, 90, .8, .2 * v, .05, .9, .35); tone('sine', 48, 30, .22 * v, .3, 1.8); },
  boom: () => { tone('sine', 130, 18, 1, .002, 2.2); noise('lowpass', 5000, 50, .7, 1, .001, 1.9); noise('bandpass', 900, 180, .8, .8, .01, 1.2, .06); tone('sine', 2100, 1900, .06, .05, 2.4, .1); },
  zap: () => { if (spark(.4, 1.7, .45)) return;  noise('highpass', 5200, 2400, 1, .5, .001, .2); tone('sawtooth', 900, 90, .2, .002, .16); tone('square', 124, 118, .09, .01, .4); },
  block: () => rec('block') || sfx.clack(),
  clack: () => rec('clack') || sfx.stick(),
  stick: () => { if (rec('stab', .34, 1.1, 1.1)) return;  metal(.16, .32, r(330, 370)); noise('lowpass', 1800, 150, .7, .7, .002, .13); tone('sine', 120, 50, .6, .002, .16); },
  parry: () => { if (rec('parry')) return; metal(.24, 1.1, 720); noise('highpass', 5000, 2500, .7, .4, .001, .09); tone('sine', 170, 60, .6, .002, .2); },
  guardBreak: () => { if (rec('block', .8, .72)) { rec('bash', .3, .8); rec('plateHit', .5, .72); return; } metal(.22, .7, 210); noise('lowpass', 3000, 120, .7, .9, .002, .35); },
  hurt: () => { if (rec('hurt', 1.15)) { rec('flesh', 1, .84); rec('plateHit', .6, .9); return; } noise('lowpass', 1500, 130, .8, .9, .002, .18); tone('sine', 130, 38, .9, .002, .22); voice(190, 160, 110, .2, .25, 12, 600); },
  roll: () => { if (rec('roll')) return; noise('lowpass', 900, 220, .7, .35, .05, .3); noise('bandpass', 1900, 900, 1, .1, .04, .14); },
  step: v => rec('step', v) || noise('lowpass', r(500, 750), 130, .8, .1 * v, .003, .07),
  bigStep: v => { if (rec('bigStep', v)) return; noise('lowpass', 400, 80, .8, .28 * v, .004, .12); tone('sine', 75, 38, .26 * v, .003, .12); },
  slam: () => { if (rec('slam')) return; tone('sine', 95, 24, 1, .003, .75); noise('lowpass', 2200, 60, .7, 1, .002, .6); noise('bandpass', 700, 250, 1, .4, .05, .9, .08); },
  glint: red => { tone('sine', red ? 640 : 1500, red ? 560 : 1900, .15, .004, red ? .5 : .3); tone('sine', red ? 960 : 2260, red ? 840 : 2300, .09, .004, .35); if (red) tone('sawtooth', 82, 70, .28, .02, .5); },
  growl: (d = .6) => rec('growl', d < .5 ? .7 : 1, 1, d * 1.2, d < .5 ? 0 : 2) || voice(62, 88, 58, .7, d, 27, 480),
  bark: () => rec('snarl', 1, 1.15, .45) || voice(130, 210, 95, .6, .25, 38, 900),
  snarl: (d = .7) => rec('snarl', 1, 1, d * 1.2) || voice(95, 150, 170, .6, d, 44, 1000),
  rear: (d = .9) => rec('rear', 1, 1, d * 1.15) || voice(70, 120, 185, .75, d, 33, 760),
  howl: (k = 1) => { if (rec('howl', 1, k)) return; voice(120 * k, 340 * k, 210 * k, .9, 1.7, 17, 900); voice(90 * k, 255 * k, 130 * k, .6, 1.8, 29, 650); },
  giggle: i => { if (BANK.laugh.takes?.length) { if (!i) rec('laugh'); return; } /* one recording covers the whole laugh */ const p = [1, 1.12, 1.25, 1.42, 1.6, 1.5, 1.7, 1.45, 1.3, 1.1, .95][i % 11] * r(.97, 1.04); voice(330 * p, 470 * p, 250 * p, .62, .15, 34, 1250); tone('triangle', 520 * p, 330 * p, .07, .01, .11); },
  // a vent warning (js/vents.js), then its fire. A burst dies away in a second and the column stands for 1.7, so the bonfire carries it on. Tim's choice, version C in dev/vents.html, with bonfire 1 only: the other takes crackled too loudly
  hiss: () => { if (rec('ventWarn')) return; noise('highpass', 2600, 5200, .8, .16, .5, .75); noise('lowpass', 160, 420, 1, .4, .8, .45); },
  fire: () => { const lit = rec('ventBurst', .45, 1, 1.95); if (rec('bonfire', .95, 1, 1.95) || lit) return; noise('lowpass', 1500, 320, .7, .75, .05, 1.65); noise('bandpass', 420, 190, .8, .6, .03, 1.5); tone('sine', 70, 34, .6, .01, .5); },
  douse: () => { if (rec('ventBurst', .3, 1.35, .6)) return; noise('highpass', 5200, 1400, .8, .34, .01, .7); noise('lowpass', 700, 160, .8, .4, .004, .25); },
  // on: he has just caught fire. After that it is asked for every half second, so each piece of the bonfire is a different one and overlaps the next
  burn: on => { if (on) rec('ventBurst', .55, 1.1, 1.1); if (rec('bonfire', .6, 1, .8, undefined, r(0, 1.1))) return; noise('highpass', 3800, 1800, .8, .35, .004, .2); noise('lowpass', 900, 200, .8, .5, .002, .15); },
  yip: p => rec('yip', .5, p) || voice(430 * p, 690 * p, 380 * p, .4, .13, 38, 1700),
  yipFar: (t, i) => { lag = t; try { if (rec('yip', .22, .95 + i * .06)) return; } finally { lag = 0; }  tone('triangle', 620 + i * 60, 900 + i * 50, .05, .04, .16, t); tone('triangle', 880 + i * 40, 560, .05, .02, .2, t + .22); },
  pupGrowl: () => rec('pupGrowl') || voice(150, 215, 185, .4, .5, 44, 1050),
  pupYelp: dead => rec('pupYelp', dead ? 1.2 : 1, dead ? .82 : 1.05) || voice(620, 880, dead ? 210 : 420, .5, dead ? .42 : .2, 26, 1900),
  tear: () => { if (rec('splat', .5, .8)) { rec('flesh', .2, 1.3, .25); return; }  noise('bandpass', 700, 1900, 2.4, .32, .01, .16); noise('lowpass', 1100, 240, 2, .3, .01, .14, .07); },
  // a hyena's teeth closing on him
  snap: () => { if (rec('bone', .5, 1.35, .3)) { rec('flesh', .5, 1.2); return; } noise('highpass', 3200, 1200, 1, .5, .001, .05); tone('sine', 240, 80, .5, .002, .08); },
  brace: k => { if (rec('bigStep', .45 + .2 * k, 1.1)) { rec('plateHit', .16 + .08 * k, .85 + .25 * k); return; }  tone('triangle', 150 + k * 110, 190 + k * 150, .12, .03, .22); noise('lowpass', 700, 180, .8, .22, .01, .16); },
  bash: () => { if (rec('bash')) return; metal(.26, .55, 190); tone('sine', 140, 30, 1, .002, .4); noise('lowpass', 2400, 90, .8, 1, .002, .3); },
  swap: () => { if (rec('plateHit', .3, 1.3, .4)) { rec('swing', .45, .8); return; }  metal(.09, .22, 420); noise('bandpass', 1500, 500, 1.2, .22, .05, .18); tone('sine', 110, 60, .3, .01, .12); },
  axe: () => { if (rec('whirlwind')) return; // once a turn: the whooshes overlap into one long whirl
    noise('bandpass', 170, 760, 1.1, .62, .1, .26); tone('sine', 90, 52, .3, .06, .22); },
  gale: () => { if (rec('whirlwind', .8, .9)) return; noise('bandpass', 320, 1150, 1.5, .55, .3, .9); noise('lowpass', 600, 220, .8, .4, .2, 1); },
  // something under the water, coming up; then the hands breaking the surface
  burble: () => { if (rec('bubbles', .6)) return;  for (let i = 0; i < 7; i++) { const f = r(90, 230), t = i * r(.08, .13); tone('sine', f, f * r(1.7, 2.6), .16, .01, .09, t); } noise('lowpass', 260, 520, 2, .2, .5, .3); },
  grasp: () => { if (rec('hands', .9)) return; noise('lowpass', 2600, 400, .8, .5, .004, .35); noise('bandpass', 700, 1500, 3, .16, .05, .5, .03); for (let i = 0; i < 4; i++) tone('sawtooth', r(120, 190), r(70, 110), .035, .05, .4, i * .04); },
  // a blade going through plate into what is under it: the cut, the clang, and the plate ringing on. meat: 0 all armour, 1 all flesh
  armour: (big, meat = .3) => {
    const m = .5 + .55 * meat, c = 1.15 - .55 * meat; /* always both */ rec('flesh', (big ? 1.15 : .85) * m, big ? .86 : .98) || sfx.thump(big); rec('splat', (big ? 1.1 : .8) * m, big ? .9 : 1.04);
    rec('plateHit', (big ? 1.5 : 1.15) * c, big ? .82 : 1); rec('block', (big ? 1.1 : .85) * c, big ? .72 : .9); // recordings only: the rings made in code that lay over them are gone
  },
  // a blade on Mother Veyra: steel into dry bone, with only a little of the wet. on 'bell': the bell on her neck takes it and rings; 'cloth': the skirt, where most blows land: still bone, with a thump of wet cloth over it
  bone: (big, on = 'bone') => {
    const k = (big ? 1.4 : 1.15) * (on === 'bell' ? .5 : 1); rec('bone', k, big ? .86 : 1.04) || sfx.clack(); rec('chop', (on === 'bell' ? .3 : .85) * k, big ? .82 : 1) || rec('clack', .6 * k, big ? .8 : .98); /* an axe going into dry wood: the splitting crack of the bone */ if (on !== 'bell') rec('block', .12 * k, 1.4, .3), rec('flesh', on === 'cloth' ? .42 : .25, big ? .9 : 1.05);
    if (on === 'bell') { ring(struck++ % 2 ? 392 : 440, (big ? .9 : .6) * BELLS, big ? 1.6 : 1.1); rec('block', big ? 1.1 : .8, .85); }
  },
  // Orrun: a drowned, regal groan, and plate settling with each step
  king: (k = 1) => { if (rec('growlKing', Math.min(1.2, k), .92)) return; voice(88, 118, 62, .62 * k, 1.5, 8, 520); voice(59, 74, 44, .4 * k, 1.7, 13, 330); noise('bandpass', 900, 380, 1.4, .1 * k, .3, 1.1); },
  plate: v => { rec('bigStep', v * .7); rec('plateHit', .13 * v, r(1.2, 1.5), .3); },
  // the dead in him. Drawn in: a rising breath with voices in it. Let out: a rush of air and a crowd of wails
  // march: the procession going by. stab: his sword into the floor. boneGrow: his arm
  neigh: () => { rec('neigh') || sfx.souls(true); }, gallop: () => { rec('gallop') || sfx.souls(true); }, // the jousting ghost
  march: () => { rec('march') || sfx.souls(true); }, stab: () => { rec('stab') || (sfx.thud(1), sfx.clink()); }, boneGrow: (k = 1) => { rec('boneGrow', k) || sfx.clack(); },
  souls: out => { if (rec(out ? 'wail' : 'breath')) return; if (!out) { noise('bandpass', 300, 1500, 2.4, .34, .5, .12); for (let i = 0; i < 3; i++) voice(r(150, 210), r(240, 330), r(330, 420), .07, .6, r(5, 8), r(700, 1100)); return; } noise('lowpass', 2600, 120, .7, .9, .004, .9); noise('bandpass', 1500, 340, 1.3, .5, .03, 1.3); tone('sine', 92, 28, .8, .004, .9); for (let i = 0; i < 7; i++) voice(r(230, 360), r(420, 720), r(150, 240), r(.1, .19), r(.9, 1.7), r(5, 9), r(800, 1700)); },
  // a tall window blown in: the crack, the sheet coming apart, then pieces ringing on the stone for a second after
  glass: (k = 1) => { if (rec('glass', k)) return; noise('highpass', 5200, 2600, .8, .7 * k, .001, .16); noise('bandpass', 3300, 1500, 1.2, .55 * k, .004, .5); noise('highpass', 7600, 4800, .7, .24 * k, .05, 1.0); noise('lowpass', 420, 70, .8, .5 * k, .002, .3); for (let i = 0; i < 16; i++) { const f = r(2100, 6800), t = r(.03, 1.15); tone('sine', f, f * .995, r(.02, .06) * k, .001, r(.05, .22), t); if (i % 2) tone('triangle', f * 1.47, f * 1.46, .018 * k, .001, .07, t); } },
  gather: () => { if (rec('whirlwind', .45, 1.25)) return;  tone('sine', 220, 660, .09, .42, .2); noise('bandpass', 900, 2600, 2, .1, .46, .16); },
  lunge: () => { if (rec('heavySwing', 1, 1.15)) { rec('whirlwind', .5, 1.45); return; }  noise('bandpass', 700, 3200, 1.3, .42, .07, .3); noise('highpass', 6500, 3800, .8, .1, .05, .55); [1319, 1760, 2637].forEach((f, i) => tone('sine', f, f * .985, .045, .01, .5, .03 + i * .045)); tone('sine', 120, 62, .3, .01, .22); },
  crit: () => { if (rec('crit')) return; metal(.2, .5, 980); noise('highpass', 4200, 1500, .8, .6, .001, .16); tone('sine', 210, 48, .8, .002, .3); },
  crackle: () => spark(.09, 2, .09, r(0, .5)) || noise('highpass', r(3800, 6500), 2600, 1.5, .09, .001, .05),
  inhale: () => rec('inhale') || noise('bandpass', 300, 1500, 1.6, .5, .5, .12),
  roar: () => { if (rec('roar')) return; voice(105, 235, 150, 1, 1.1, 31, 800); voice(210, 450, 280, .7, 1, 47, 1350); noise('bandpass', 900, 500, .7, .7, .05, .9); tone('sine', 58, 34, .8, .05, .9); },
  // the ringing in his ears is made in code and stays: Tim likes it. The blow under it is a recording
  stun: () => { tone('sine', 3150, 3050, .13, .02, 1.9); rec('flesh', 1, .6) && rec('bigStep', .9, .7) || tone('sine', 95, 40, .8, .004, .5); },
  enrage: () => { if (rec('enrage')) return; voice(75, 210, 130, 1, 2, 23, 620); voice(150, 390, 230, .7, 1.8, 41, 1100); tone('sine', 62, 30, .9, .3, 1.6); noise('lowpass', 500, 90, .8, .6, .4, 1.4); },
  yelp: () => rec('yelp') || voice(280, 420, 120, .55, .4, 24, 1200),
  die: () => { if (rec('die')) return; voice(170, 120, 38, .9, 2.2, 21, 700); },
  drink: () => rec('gulp') || [0, .14, .28].forEach(t => tone('sine', 260, 420, .16, .02, .08, t)),
  heal: () => { if (rec('healing')) return; [523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f * 1.004, .12, .03, .8, i * .06)); noise('highpass', 5200, 8200, .8, .1, .05, .6); tone('triangle', 196, 262, .14, .06, .6); },
  charge: () => tone('triangle', 300, 620, .15, .02, .22),
  death: () => { if (rec('loss', 1, 1)) return; noise('lowpass', 900, 70, .8, .45, .004, .4); threeNotes(); },
  lose: () => BANK.loss.takes?.length || tone('triangle', 110, 110, .1, .8, 2.2), // a quiet octave over the held note of death()
  drum: () => { }, // a drum made in code used to stand in when there was no fight music (practice, or music off). Tim turned it down; the name stays because saved replays may call it
};
