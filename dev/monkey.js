// Dev only: random real keys and mouse through whole real fights, watching for a boss who is alive with no health, or any error. await import('/dev/monkey.js'); monkey('veyra', 25)
const G = window.game, g = G.g, P = G.P, cv = document.querySelector('canvas'), $ = i => document.getElementById(i);
const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true })), mouse = (b, down) => (down ? cv : window).dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', { button: b, bubbles: true }));
window.monkey = (who, secs = 20, o = {}) => {
  const end = performance.now() + secs * 1000, R = { fights: 0, won: 0, lost: 0, minutes: 0, bad: [], ends: {} }, B0 = () => G.B, held = new Set(); g.manual = true; g.test = null; g.practice = false; let hist = []; const say = m => { hist.push(m); if (hist.length > 26) hist.shift(); };
  const set = (k, on) => { if (held.has(k) === on) return; on ? held.add(k) : held.delete(k); typeof k === 'number' ? mouse(k, on) : key(k, on); }, off = () => { for (const k of [...held]) set(k, false); };
  while (performance.now() < end && R.bad.length < 3) {
    off(); G.face(who); G.start(); g.intro?.finish(); const B = B0(); R.fights++; hist = []; const immortal = Math.random() < (o.immortal ?? .8); let t = 0, was = '', hp = B.hp, over = 0, stuck = 0; const lose = B.lose; B.lose = function (d) { const h = this.hp, r = lose.call(this, d); say(`${t.toFixed(2)} ${P.weapon} ${P.state} takes ${(+d).toFixed(1)}: ${(+h).toFixed(1)} > ${(+this.hp).toFixed(1)} [${this.state} ${this.t.toFixed(2)} phase ${this.phase} due ${this.due} guard ${this.guard.toFixed(2)} mode ${g.mode}]${r ? ' STAGE' : ''}`); return r; };
    try { for (; t < 260 && !['won'].includes(g.mode); t += 1 / 60) {
      if (performance.now() > end + 4000) break; if (immortal && g.mode === 'play') { P.hp = 100; } if (g.mode === 'dead') { R.lost++; break; }
      if (g.mode === 'pause' && Math.random() < .1) $('resume').click();
      if (Math.random() < .12) { const d = B.pos.distanceTo(P.pos), k = Math.random(); set('KeyW', d > 2.6 || k < .2); set('KeyS', k > .93); set('KeyA', k > .4 && k < .55); set('KeyD', k > .55 && k < .7); set('ShiftLeft', Math.random() < .25); set(0, Math.random() < .55); set(2, Math.random() < .12); }
      if (Math.random() < .02) { const c = ['Space', 'ControlLeft', 'KeyR', 'KeyX', 'KeyC'][Math.random() * 5 | 0]; key(c, true); key(c, false); } if (Math.random() < .0006 && g.mode === 'play') { key('Escape', true); key('Escape', false); }
      G.advance(1 / (Math.random() < .03 ? 20 : 60)); if (B.state !== was) { was = B.state; say(`${t.toFixed(2)} -> ${was} (${g.mode})`); }
      if (!Number.isFinite(B.hp) || !Number.isFinite(B.pos.x)) { R.bad.push({ why: 'bad number', t, hist: [...hist] }); break; } if (g.mode === 'play' && B.alive && B.hp <= 0) { if (++stuck > 3) { R.bad.push({ why: 'alive with no health', t, hist: [...hist] }); break; } } else stuck = 0; if (g.mode === 'play' && B.phase === 1 && B.hp <= 2) { R.bad.push({ why: 'held at 1 in stage one', t, hist: [...hist] }); break; } } } catch (e) { R.bad.push({ why: 'ERROR ' + e.message, at: (e.stack || '').split('\n').slice(1, 5).join(' < ').replace(/http:\/\/localhost:5178/g, ''), t, hist: [...hist] }); }
    delete B.lose; if (g.mode === 'won') R.won++; R.ends[g.mode] = (R.ends[g.mode] || 0) + 1; R.minutes += t / 60; }
  off(); R.minutes = +R.minutes.toFixed(1); return R; };
export { };
