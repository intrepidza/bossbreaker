// Dev only: node dev/wavinfo.mjs -> loudness strip (50 ms a step), start, peak and length of every recording in audio/sfx
import fs from 'fs';
for (const f of fs.readdirSync('audio/sfx').filter(f => f.endsWith('.wav'))) {
  const b = fs.readFileSync('audio/sfx/' + f), ch = b.readUInt16LE(22), sr = b.readUInt32LE(24), at = b.indexOf('data') + 8, n = (b.length - at) / 2 / ch | 0, x = new Float32Array(n); let pk = 0, lo = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < ch; c++) s += b.readInt16LE(at + (i * ch + c) * 2) / 32768 / ch; x[i] = s; if (Math.abs(s) > pk) { pk = Math.abs(s); lo = i; } }
  const W = sr * .05 | 0, e = []; for (let i = 0; i + W <= n; i += W) { let q = 0; for (let j = 0; j < W; j++) q += x[i + j] ** 2; e.push(10 * Math.log10(q / W + 1e-9)); } const m = Math.max(...e);
  let st = 0; while (st < n && Math.abs(x[st]) < pk * .05) st++; let en = n - 1; while (en > 0 && Math.abs(x[en]) < pk * .02) en--;
  let clip = 0; for (const v of x) if (Math.abs(v) > .995) clip++;
  console.log(f.padEnd(11), `peak ${(20 * Math.log10(pk)).toFixed(1)}dB@${(lo / sr).toFixed(2)}s start ${(st / sr).toFixed(3)} end ${(en / sr).toFixed(2)} loudest ${m.toFixed(1)}dB clip ${clip}\n  |${e.map(v => ' .:-=+*#%@'[Math.max(0, Math.min(9, Math.round(9 + (v - m) / 4.5)))]).join('')}|`);
}
