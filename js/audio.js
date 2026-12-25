// All sound is synthesised, no samples.
let ac, out, noiseBuf, vol = .7;
export const audio = {
  init() {
    if (ac) { ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    out = ac.createGain(); out.gain.value = vol; out.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    wind();
  },
  volume(v) { vol = v; if (out) out.gain.value = v; },
  suspend(b) { if (ac) b ? ac.suspend() : ac.resume(); },
};
const r = (a, b) => a + Math.random() * (b - a);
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
function wind() {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = .8; g.gain.value = .035; l.frequency.value = .11; lg.gain.value = 190;
  l.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); g.connect(out); s.start(); l.start();
}
const metal = (p, d, base) => [1, 1.51, 2.32, 3.17, 4.61].forEach((m, i) => tone(i ? 'sine' : 'triangle', base * m * r(.98, 1.02), base * m * .99, p / (1 + i * .5), .002, d / (1 + i * .4)));
export const sfx = {
  swing: (p = 1) => noise('bandpass', 500 * p, 2100 * p, 1.4, .32, .06, .14),
  heavySwing: () => { noise('bandpass', 260, 1300, 1.2, .5, .09, .2); },
  claw: () => { noise('bandpass', 380, 1500, 1.1, .5, .05, .15); },
  flesh: (big) => { noise('lowpass', 2600, 200, .8, .75, .002, big ? .2 : .12); tone('sine', big ? 150 : 190, 45, .8, .002, big ? .24 : .14); noise('bandpass', 900, 400, 3, .35, .01, .1, .02); },
  thud: k => { tone('sine', 120, 34, .95 * k, .003, .3); noise('lowpass', 1300, 90, .8, .85 * k, .002, .24); metal(.13 * k, .3, r(170, 260)); },
  clink: () => metal(.05, .16, r(700, 1100)),
  dent: () => { metal(.13, .28, r(150, 200)); noise('lowpass', 1200, 120, .8, .5, .002, .12); },
  splat: big => { noise('bandpass', 1400, 320, 2.2, .4, .012, big ? .3 : .18, .03); noise('lowpass', 900, 200, 3, .35, .02, .22, .1); },
  thunder: () => { noise('highpass', 6500, 1800, .7, .8, .001, .12); noise('bandpass', 2400, 300, .8, .9, .002, .35); noise('lowpass', 700, 50, .7, 1, .01, 1.7, .05); tone('sine', 72, 26, .9, .004, 1.2); tone('sawtooth', 118, 122, .07, .05, .9, .1); },
  thunderFar: v => { noise('lowpass', 240, 60, .7, .42 * v, .25, 2.4); noise('lowpass', 420, 90, .8, .2 * v, .05, .9, .35); tone('sine', 48, 30, .22 * v, .3, 1.8); },
  boom: () => { tone('sine', 130, 18, 1, .002, 2.2); noise('lowpass', 5000, 50, .7, 1, .001, 1.9); noise('bandpass', 900, 180, .8, .8, .01, 1.2, .06); tone('sine', 2100, 1900, .06, .05, 2.4, .1); },
  zap: () => { noise('highpass', 5200, 2400, 1, .5, .001, .2); tone('sawtooth', 900, 90, .2, .002, .16); tone('square', 124, 118, .09, .01, .4); },
  block: () => { metal(.16, .32, r(330, 370)); noise('lowpass', 1800, 150, .7, .7, .002, .13); tone('sine', 120, 50, .6, .002, .16); },
  parry: () => { metal(.24, 1.1, 720); noise('highpass', 5000, 2500, .7, .4, .001, .09); tone('sine', 170, 60, .6, .002, .2); },
  guardBreak: () => { metal(.22, .7, 210); noise('lowpass', 3000, 120, .7, .9, .002, .35); },
  hurt: () => { noise('lowpass', 1500, 130, .8, .9, .002, .18); tone('sine', 130, 38, .9, .002, .22); voice(190, 160, 110, .2, .25, 12, 600); },
  roll: () => { noise('lowpass', 900, 220, .7, .35, .05, .3); noise('bandpass', 1900, 900, 1, .1, .04, .14); },
  step: v => noise('lowpass', r(500, 750), 130, .8, .1 * v, .003, .07),
  bigStep: v => { noise('lowpass', 400, 80, .8, .28 * v, .004, .12); tone('sine', 75, 38, .26 * v, .003, .12); },
  slam: () => { tone('sine', 95, 24, 1, .003, .75); noise('lowpass', 2200, 60, .7, 1, .002, .6); noise('bandpass', 700, 250, 1, .4, .05, .9, .08); },
  glint: red => { tone('sine', red ? 640 : 1500, red ? 560 : 1900, .15, .004, red ? .5 : .3); tone('sine', red ? 960 : 2260, red ? 840 : 2300, .09, .004, .35); if (red) tone('sawtooth', 82, 70, .28, .02, .5); },
  growl: (d = .6) => voice(62, 88, 58, .7, d, 27, 480),
  bark: () => voice(130, 210, 95, .6, .25, 38, 900),
  snarl: (d = .7) => voice(95, 150, 170, .6, d, 44, 1000),
  rear: (d = .9) => voice(70, 120, 185, .75, d, 33, 760),
  howl: () => { voice(120, 340, 210, .9, 1.7, 17, 900); voice(90, 255, 130, .6, 1.8, 29, 650); },
  giggle: i => { const p = [1, 1.12, 1.25, 1.42, 1.6, 1.5, 1.7, 1.45, 1.3, 1.1, .95][i % 11] * r(.97, 1.04); voice(330 * p, 470 * p, 250 * p, .62, .15, 34, 1250); tone('triangle', 520 * p, 330 * p, .07, .01, .11); },
  hiss: () => { noise('highpass', 2600, 5200, .8, .16, .5, .75); noise('lowpass', 160, 420, 1, .4, .8, .45); },
  fire: () => { noise('lowpass', 1500, 320, .7, .75, .05, 1.65); noise('bandpass', 420, 190, .8, .6, .03, 1.5); tone('sine', 70, 34, .6, .01, .5); },
  burn: () => { noise('highpass', 3800, 1800, .8, .35, .004, .2); noise('lowpass', 900, 200, .8, .5, .002, .15); },
  yip: p => voice(430 * p, 690 * p, 380 * p, .4, .13, 38, 1700),
  yipFar: (t, i) => { tone('triangle', 620 + i * 60, 900 + i * 50, .05, .04, .16, t); tone('triangle', 880 + i * 40, 560, .05, .02, .2, t + .22); },
  pupGrowl: () => voice(150, 215, 185, .4, .5, 44, 1050),
  pupYelp: dead => voice(620, 880, dead ? 210 : 420, .5, dead ? .42 : .2, 26, 1900),
  snap: () => { noise('highpass', 3200, 1200, 1, .5, .001, .05); tone('sine', 240, 80, .5, .002, .08); },
  brace: k => { tone('triangle', 150 + k * 110, 190 + k * 150, .12, .03, .22); noise('lowpass', 700, 180, .8, .22, .01, .16); },
  bash: () => { metal(.26, .55, 190); tone('sine', 140, 30, 1, .002, .4); noise('lowpass', 2400, 90, .8, 1, .002, .3); },
  crit: () => { metal(.2, .5, 980); noise('highpass', 4200, 1500, .8, .6, .001, .16); tone('sine', 210, 48, .8, .002, .3); },
  crackle: () => noise('highpass', r(3800, 6500), 2600, 1.5, .09, .001, .05),
  inhale: () => noise('bandpass', 300, 1500, 1.6, .5, .5, .12),
  roar: () => { voice(105, 235, 150, 1, 1.1, 31, 800); voice(210, 450, 280, .7, 1, 47, 1350); noise('bandpass', 900, 500, .7, .7, .05, .9); tone('sine', 58, 34, .8, .05, .9); },
  stun: () => { tone('sine', 3150, 3050, .13, .02, 1.9); tone('sine', 95, 40, .8, .004, .5); },
  enrage: () => { voice(75, 210, 130, 1, 2, 23, 620); voice(150, 390, 230, .7, 1.8, 41, 1100); tone('sine', 62, 30, .9, .3, 1.6); noise('lowpass', 500, 90, .8, .6, .4, 1.4); },
  yelp: () => voice(280, 420, 120, .55, .4, 24, 1200),
  die: () => { voice(170, 120, 38, .9, 2.2, 21, 700); },
  drink: () => [0, .14, .28].forEach(t => tone('sine', 260, 420, .16, .02, .08, t)),
  heal: () => [523, 659, 784].forEach((f, i) => tone('sine', f, f, .1, .03, .5, i * .07)),
  charge: () => tone('triangle', 300, 620, .15, .02, .22),
  lose: () => { tone('sine', 73, 55, .6, .4, 3); tone('triangle', 110, 104, .2, .5, 2.6); },
  win: () => [147, 220, 294, 370, 440].forEach((f, i) => tone('triangle', f, f, .16, .5, 3, i * .16)),
  drum: v => { tone('sine', 88, 36, .4 * v, .003, .32); noise('lowpass', 420, 80, .8, .18 * v, .002, .1); },
};
