// Orrun's voice: one plain recording of a line made deep and many. A deeper king in front, a crowd of him behind that never quite agrees, a floor an octave down, whispers of the dead, and his hall round it all.
// Made once when it loads, never in the file, so every number here can be changed and heard. Try them with the sliders on dev/sounds.html.
export const KING = {
  depth: 4,    // semitones down. Past about 6 the words go to mud
  pace: .92,   // 1 is the speed it was spoken at; lower is slower
  crowd: 5,    // how many more of him stand behind the first
  apart: .55,  // how far they drift from him in pitch and time, 0 to 1
  under: .4,   // the voice an octave below
  dead: .35,   // whispers
  hall: .35,   // echo of the throne room
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// longer or shorter by k without changing the pitch: overlapping slices, each slid to where it fits the last one best
function stretch(x, k, sr) {
  const N = sr * .046 | 0, H = N >> 1, S = sr * .012 | 0, len = x.length * k | 0, y = new Float32Array(len + N), win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)); let was = 0;
  for (let o = 0; o < len; o += H) { const want = o / k | 0; let best = want; if (o) { let top = -Infinity; const ref = was + H; for (let d = -S; d <= S; d += 3) { const p = want + d; if (p < 0 || p + H >= x.length || ref + H >= x.length) continue; let c = 0, e = 1e-6; for (let i = 0; i < H; i += 6) { c += x[p + i] * x[ref + i]; e += x[p + i] ** 2; } c /= Math.sqrt(e); if (c > top) { top = c; best = p; } } } for (let i = 0; i < N; i++) y[o + i] += (x[best + i] || 0) * win[i]; was = best; }
  return y;
}
const rest = () => new Promise(q => setTimeout(q, 0)); // lets the game draw a frame between voices
export async function kingVoice(buf, set = {}) {
  const o = { ...KING, ...set }, sr = buf.sampleRate; let x = new Float32Array(buf.length); for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += d[i] / buf.numberOfChannels; }
  let pk = 1e-6; for (const v of x) pk = Math.max(pk, Math.abs(v)); let a = 0, z = x.length - 1; while (a < z && Math.abs(x[a]) < pk * .03) a++; while (z > a && Math.abs(x[z]) < pk * .015) z--; x = x.slice(Math.max(0, a - sr * .02 | 0), Math.min(x.length, z + sr * .08 | 0)).map(v => v / pk * .8); // silence at either end goes
  const mouth = [], step = sr * o.pace / 60, w = sr * .02 | 0; for (let t = 0; t < x.length; t += step) { let q = 0; for (let i = Math.max(0, t - w | 0); i < Math.min(x.length, t + w); i++) q += x[i] * x[i]; mouth.push(Math.sqrt(q / (2 * w))); } { const loud = [...mouth].sort((a, b) => a - b)[mouth.length * .93 | 0]; for (let i = 0; i < mouth.length; i++) mouth[i] = clamp((mouth[i] / loud - .06) * 1.1, 0, 1) ** .75; } // how wide his mouth is, sixty times a second
  const spoken = x.length / sr / o.pace, tail = .15 + o.hall * 3, C = new OfflineAudioContext(2, (spoken + tail) * sr | 0, sr), mix = C.createGain(), send = C.createGain(); mix.connect(C.destination);
  const say = async (semis, at, gain, pan, to = mix) => { const rate = 2 ** (semis / 12), y = stretch(x, rate / o.pace, sr), b = C.createBuffer(1, y.length, sr), s = C.createBufferSource(), g = C.createGain(), p = C.createStereoPanner(); b.copyToChannel(y, 0); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; p.pan.value = pan; s.connect(g); g.connect(p); p.connect(to); s.start(at); await rest(); return p; };
  const eq = (type, f, gain, q = .7) => { const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; b.Q.value = q; return b; };
  // the king himself: weight in the chest, and enough edge left to make out the words
  const front = C.createGain(), low = eq('lowshelf', 170, 4.5), edge = eq('peaking', 2700, 4.5, .8); front.connect(low); low.connect(edge); edge.connect(mix); edge.connect(send); await say(-o.depth, 0, .8, 0, front);
  // the crowd: fixed places, so the same numbers always give the same sound. Each one wavers slowly
  const crowd = C.createGain(), n = Math.round(o.crowd); crowd.gain.value = .62 / Math.sqrt(Math.max(1, n)); crowd.connect(eq('highshelf', 3800, -5)).connect(mix); crowd.connect(send);
  for (let i = 0; i < n; i++) { const h = q => { const v = Math.sin((i + 1) * q) * 43758.5; return v - Math.floor(v); }, side = (i % 2 ? 1 : -1) * (.35 + .55 * h(7.1)), d = C.createDelay(.2), l = C.createOscillator(), lg = C.createGain(); d.delayTime.value = .012 + o.apart * (.012 + .05 * h(12.9)); l.frequency.value = .25 + h(3.3) * .9; lg.gain.value = .0022 * o.apart; l.connect(lg); lg.connect(d.delayTime); l.start(); d.connect(crowd); await say(-o.depth + (i % 2 ? 1 : -1) * o.apart * (.12 + .5 * h(5.7)), 0, 1, side, d); }
  if (o.under > 0) { const f = eq('lowpass', 620, 0); f.connect(mix); await say(-o.depth - 12, .006, o.under * 1.15, 0, f); }
  if (o.dead > 0) { // whispers: the shape of the words, laid over nothing but breath
    const src = C.createGain(), breath = C.createBufferSource(), nb = C.createBuffer(1, sr * 2, sr), nd = nb.getChannelData(0), out = C.createGain(), abs = Float32Array.from({ length: 1025 }, (_, i) => Math.abs(i / 512 - 1)); let sd = 4711; for (let i = 0; i < nd.length; i++) nd[i] = (sd = sd * 16807 % 2147483647) / 1073741823.5 - 1; breath.buffer = nb; breath.loop = true; breath.start(); out.gain.value = o.dead * 5; await say(-1, 0, 1, 0, src);
    for (let i = 0; i < 12; i++) { const f = 420 * 1.27 ** i, band = () => { const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 5; return b; }, ws = C.createWaveShaper(), lp = C.createBiquadFilter(), g = C.createGain(); ws.curve = abs; lp.type = 'lowpass'; lp.frequency.value = 22; g.gain.value = 0; src.connect(band()).connect(ws).connect(lp).connect(g.gain); breath.connect(band()).connect(g); g.connect(out); }
    for (const [t, p] of [[.045, -.8], [.13, .8]]) { const d = C.createDelay(.3), q = C.createStereoPanner(); d.delayTime.value = t; q.pan.value = p; out.connect(d).connect(q); q.connect(mix); q.connect(send); } }
  if (o.hall > 0) { const L = (.6 + o.hall * 2.6) * sr | 0, ir = C.createBuffer(2, L, sr); let sd = 99; for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let v = 0; for (let i = 0; i < L; i++) { const u = i / L; sd = sd * 16807 % 2147483647; v += (sd / 1073741823.5 - 1 - v) * (.55 - .45 * u); d[i] = v * (1 - u) ** 3; } } const cv = C.createConvolver(), g = C.createGain(), pre = C.createDelay(.1), hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180; pre.delayTime.value = .028; cv.buffer = ir; g.gain.value = o.hall * 1.5; send.connect(hp).connect(pre).connect(cv).connect(g).connect(mix); }
  const r = await C.startRendering(); let top = 1e-6; for (let c = 0; c < 2; c++) for (const v of r.getChannelData(c)) top = Math.max(top, Math.abs(v)); for (let c = 0; c < 2; c++) { const d = r.getChannelData(c), f = sr * .05 | 0; for (let i = 0; i < d.length; i++) d[i] *= .9 / top * clamp((d.length - i) / f, 0, 1); } r.spoken = spoken; r.mouth = mouth; r.phrases = []; let hush = 99; mouth.forEach((m, i) => { if (m > .14) { if (hush > 15) r.phrases.push(i / 60); hush = 0; } else hush++; }); /* when each phrase begins: anything after a quarter second of quiet */ return r;
}
