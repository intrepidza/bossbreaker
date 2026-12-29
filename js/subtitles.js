// What the bosses say, shown while they say it.
const $ = id => document.getElementById(id);
// one entry per phrase, as they are spoken, with a breath between. An empty list shows nothing
export const WORDS = {
  intro: [['Instrument!', 0], ['You...', 1.3], ['You... Serve...', 2.2], ['You... Serve... Me...', 3.02]], // Orrun, as the fight starts. With a number: seconds into the recording, for words too close together to tell apart by the silence between them
  interlude: ['Foolish Wrath Knight!', 'I still live!', 'I still am King!'],
  defeat: ['Let that be a message to the gods!'], // over the fallen knight
};
// which phrase is being spoken t seconds into a line. The recording knows where its phrases begin; if that count does not match the text, they share the time by length
export function phrase(line, t) {
  const W = WORDS[line.name]; if (!W?.length || t < 0 || t > line.spoken + .6) return ''; if (Array.isArray(W[0])) return W.reduce((s, [w, at]) => t >= at ? w : s, ''); let at = line.phrases; if (at?.length !== W.length) { const all = W.join('').length; let n = 0; at = W.map(w => { const s = n / all * line.spoken; n += w.length; return s; }); }
  let i = -1; while (i + 1 < W.length && t >= at[i + 1] - .05) i++; return W[i] || '';
}
export class Subtitles {
  constructor(g, { on, keep }) { this.g = g; this.on = on; this.keep = keep; for (const b of document.querySelectorAll('.subs')) b.onclick = () => { this.on = !this.on; this.keep(this.on); this.label(); this.update(); b.blur(); }; this.label(); }
  label() { for (const b of document.querySelectorAll('.subs')) b.textContent = `Subtitles: ${this.on ? 'on' : 'off'}`; }
  update() { const L = this.g.boss.line, t = this.on && L?.name && ['intro', 'play', 'pause', 'dead', 'replay'].includes(this.g.mode) ? phrase(L, L.now()) : '', e = $('sub'); if (e.textContent !== t) e.textContent = t; if (e.hidden !== !t) e.hidden = !t; }
}
