// Playing on a phone or tablet: a stick under the left thumb, buttons under the right one, and the pages rearranged to fit.
// Nothing here shows, listens for play or changes a page until a finger is used; a mouse, key or gamepad puts it away again.
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const R = 54, DEAD = .14, RUN = 1.5, WALK = 1.2, LEASH = 1.9; // the stick: radius in px, then in radii: slack in the middle, where a sprint starts, where it ends, how far the thumb gets before the stick follows it
const LOOK = 2.6; // a swipe counts for this many pixels of mouse
// the buttons: name, word on it, middle measured from the right and the bottom edge, width
const PADS = [['light', 'Attack', 70, 72, 90], ['roll', 'Roll', 165, 50, 70], ['block', 'Block', 151, 134, 74], ['jump', 'Jump', 66, 166, 66], ['heal', 'Heal', 238, 96, 56], ['swap', 'Axe', 146, 212, 54], ['lock', 'Lock', 64, 240, 52]];

const CSS = `
.touch{display:none!important}body.tch .touch{display:block!important}body.tch dl.touch{display:grid!important}body.tch .keys{display:none!important}
#tc{position:fixed;inset:0;display:none;touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
body.tch #tc.on{display:block}#tc.idle>*{visibility:hidden}
#tc *{pointer-events:none}#tc .pad{position:absolute;pointer-events:auto;display:grid;place-content:center;border-radius:50%;background:rgba(23,18,15,.5);border:2px solid rgba(239,230,210,.5);color:var(--bone);font-weight:600;line-height:1;text-shadow:0 1px 4px #000;translate:50% 50%}
#tc .pad.down{background:rgba(239,230,210,.38);border-color:var(--bone)}#tc .pad.lit{border-color:#e9c983;color:#e9c983}#tc .pad.off{opacity:.4}#tc [data-n=light]{background:rgba(163,32,28,.55)}
#stick{position:absolute;border-radius:50%;border:2px solid rgba(239,230,210,.4);background:rgba(23,18,15,.3);translate:-50% -50%;opacity:.55}#stick.held{opacity:1}#stick.run{border-color:#e9c983;box-shadow:0 0 14px rgba(233,201,131,.6)}#stick i{position:absolute;left:50%;top:50%;width:46%;height:46%;border-radius:50%;background:rgba(239,230,210,.6);translate:-50% -50%}
#tcp,#tcs{position:fixed;right:calc(14px + env(safe-area-inset-right));top:calc(12px + env(safe-area-inset-top));margin:0;min-height:44px;padding:4px 16px;font-size:17px;background:rgba(23,18,15,.6);color:var(--bone);touch-action:manipulation}body:not(.tch) #tcp,body:not(.tch) #tcs{display:none}
#turn{position:fixed;inset:0;display:none;place-content:center;text-align:center;padding:24px;background:rgba(23,18,15,.94);font-size:24px;font-weight:600;pointer-events:none}body.tch #turn.on{display:grid}
body.tch,body.tch *{-webkit-tap-highlight-color:transparent;-webkit-user-select:none}body.tch input[type=text]{-webkit-user-select:text}body.tch{overscroll-behavior:none}body.tch canvas{touch-action:none}body.tch .screen{touch-action:pan-y;overscroll-behavior:contain;padding-left:calc(16px + env(safe-area-inset-left));padding-right:calc(16px + env(safe-area-inset-right))}
/* the bars: his own top left, the boss's between the thumbs */
body.tch #me{left:calc(14px + env(safe-area-inset-left));top:calc(14px + env(safe-area-inset-top));width:min(300px,32vw)}body.tch #arm,body.tch #skip,body.tch #prac>*{display:none}
body.tch #prac{right:50%;translate:50%;top:calc(12px + env(safe-area-inset-top));padding:6px 12px;font-size:0;white-space:nowrap}body.tch #prac::before{content:"Practice: you cannot die";font-size:15px}
body.tch #foe{bottom:calc(14px + env(safe-area-inset-bottom));width:min(480px,100vw - var(--thumbs))}body.tch #foe div:first-child{font-size:16px}body.tch #foeburn{font-size:14px;margin-left:8px}body.tch #shock,body.tch #tough{width:auto;font-size:13px}
body.tch #sub{bottom:84px;max-width:calc(100vw - var(--thumbs));font-size:18px}body.tch #note{font-size:20px;padding:0 20px}body.tch #tapehint{right:auto;left:50%;translate:-50%;top:calc(18px + env(safe-area-inset-top))}
/* the pages: from the top when they are taller than the screen, so the first line can be reached */
body.tch :is(#pause,#end,#board){place-content:safe center}body.tch #end:not(.won){align-content:start}body.tch :is(#pause,#board)>div{width:min(560px,90vw)}body.tch :is(#pause,#board) h2{font-size:36px;margin-bottom:10px}body.tch #end h2{font-size:clamp(40px,14vh,90px)}body.tch #alltops{min-height:0}body.tch #end p{margin:6px 0 10px}
body.tch #title{display:flex;flex-direction:column;align-items:center;padding-top:calc(64px + env(safe-area-inset-top))}body.tch #title>*{flex:none}body.tch #title h1{--w:min(90vw,100vh,640px);height:calc(var(--w)*.15);margin:10px auto 0;touch-action:none}body.tch #art{height:min(44vh,88vw);align-self:stretch}body.tch #start{order:1}body.tch #title p{order:2}body.tch #title dl{order:3;width:min(520px,100%);margin:14px 0 0;background:#000;grid-template-columns:auto minmax(0,1fr)}body.tch #title dd{text-align:left}body.tch #title #subs1{display:none}
body.tch #title :is(#music,#corner){top:calc(12px + env(safe-area-inset-top))}body.tch #title #corner{flex-direction:row}body.tch #title :is(#music,#corner button){font-size:16px;padding:4px 14px}
@media(max-width:480px){body.tch #title :is(#music,#corner button){font-size:14px;padding:4px 9px}body.tch #title #music{left:10px}body.tch #title #corner{right:10px;gap:6px}}`;

export class Touch {
  // o: pause(), skip() out of a scene, secret() what the ~ key does on the title screen
  constructor(g, input, o) {
    this.g = g; this.input = input; Object.assign(this, o); this.on = false; this.x = this.z = 0; this.held = { block: false, sprint: false, heavy: false }; this.fingers = new Map(); this.tall = 0; this.said = '';
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    const add = (tag, id, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; return e; }, pad = this.pad = add('div', 'tc', '<div id="stick"><i></i></div>'); this.stick = pad.firstChild; this.keys = {};
    for (const [n, word] of PADS) { const b = this.keys[n] = document.createElement('div'); b.className = 'pad'; b.dataset.n = n; b.textContent = word; pad.append(b); }
    const p = this.pauseBtn = add('button', 'tcp', 'Pause'), s = this.skipBtn = add('button', 'tcs', 'Skip'), t = this.turn = add('div', 'turn', 'Turn your phone sideways to fight'); p.hidden = s.hidden = true; $('hud').after(pad, p, s); document.body.append(t);
    p.onclick = () => this.pause(); s.onclick = () => this.skip();
    // which kind of player is this? A finger brings the controls up, anything else puts them away
    addEventListener('pointerdown', e => this.use(e.pointerType !== 'mouse'), true); addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) this.use(false); }, true);
    addEventListener('keydown', e => { if (!e.target.matches?.('input') && e.code) this.use(false); }, true); // phones send keys only while a name is typed
    pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // no made-up mouse clicks, no zoom on a double tap
    pad.addEventListener('pointerdown', e => this.down(e)); pad.addEventListener('pointermove', e => this.move(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => this.up(e));
    // no ~ key on a phone: hold the name on the title screen instead
    const h = document.querySelector('#title h1'); let hold = 0; h.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') hold = setTimeout(() => this.secret(), 1000); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) h.addEventListener(n, () => clearTimeout(hold));
    addEventListener('resize', () => this.lay()); this.use(matchMedia('(hover:none) and (pointer:coarse)').matches); this.lay();
  }
  use(b) {
    if (b === this.on) return; this.on = b; document.body.classList.toggle('tch', b); this.clear(); $('begin').textContent = b ? 'Tap to start' : 'Click to start'; dispatchEvent(new Event('resize')); // the title's centrepiece finds its new place
  }
  lay() { // a little smaller on a small phone, larger on a tablet
    const k = this.k = clamp(Math.min(innerHeight / 390, innerWidth / 740), .8, 1.4), safe = s => `calc(${s}px + env(safe-area-inset-`; document.body.style.setProperty('--thumbs', Math.round(540 * k) + 'px');
    for (const [n, , x, y, w] of PADS) Object.assign(this.keys[n].style, { right: safe(x * k) + 'right))', bottom: safe(y * k) + 'bottom))', width: w * k + 'px', height: w * k + 'px', fontSize: Math.round((n === 'light' ? 19 : 16) * k) + 'px' });
    this.stick.style.width = this.stick.style.height = R * 2 * k + 'px'; this.rest();
  }
  rest() { const s = this.stick; s.classList.remove('held', 'run'); s.style.left = `calc(${112 * this.k}px + env(safe-area-inset-left))`; s.style.top = `calc(100% - ${108 * this.k}px - env(safe-area-inset-bottom))`; s.firstChild.style.transform = ''; }
  clear() { this.fingers.clear(); this.x = this.z = 0; this.held.block = this.held.sprint = this.held.heavy = false; for (const n in this.keys) this.keys[n].classList.remove('down'); if (this.k) this.rest(); }
  down(e) {
    if (e.pointerType === 'mouse' || this.g.mode !== 'play') return; e.preventDefault(); const n = e.target.dataset?.n, f = { n: n || 'look', x: e.clientX, y: e.clientY };
    if (n) {
      this.keys[n].classList.add('down'); if (n === 'block') this.held.block = true; else if (n === 'lock') this.g.lock = !this.g.lock; else this.input.press(n); if (n === 'light') this.held.heavy = true;
    } else if (e.clientX < innerWidth * .45 && ![...this.fingers.values()].some(q => q.n === 'stick')) { f.n = 'stick'; this.stick.style.left = f.x + 'px'; this.stick.style.top = f.y + 'px'; this.stick.classList.add('held'); }
    this.fingers.set(e.pointerId, f); try { this.pad.setPointerCapture(e.pointerId); } catch { }
  }
  move(e) {
    const f = this.fingers.get(e.pointerId); if (!f) return;
    if (f.n === 'look') { this.input.mx += (e.clientX - f.x) * LOOK; this.input.my += (e.clientY - f.y) * LOOK; f.x = e.clientX; f.y = e.clientY; return; }
    if (f.n !== 'stick') return; const r = R * this.k; let dx = e.clientX - f.x, dy = e.clientY - f.y, d = Math.hypot(dx, dy) / r;
    if (d > LEASH) { const q = (d - LEASH) / d; f.x += dx * q; f.y += dy * q; dx -= dx * q; dy -= dy * q; d = LEASH; this.stick.style.left = f.x + 'px'; this.stick.style.top = f.y + 'px'; }
    const m = clamp((d - DEAD) / (.9 - DEAD), 0, 1), l = d * r || 1; this.x = dx / l * m; this.z = -dy / l * m; // up the screen is forward
    this.held.sprint = d > (this.held.sprint ? WALK : RUN); this.stick.classList.toggle('run', this.held.sprint); const c = Math.min(1, 1 / (d || 1)); this.stick.firstChild.style.transform = `translate(${dx * c}px,${dy * c}px)`;
  }
  up(e) {
    const f = this.fingers.get(e.pointerId); if (!f) return; this.fingers.delete(e.pointerId); if (f.n === 'look') return; if (f.n === 'stick') { this.x = this.z = 0; this.held.sprint = false; this.rest(); return; }
    if ([...this.fingers.values()].some(q => q.n === f.n)) return; this.keys[f.n].classList.remove('down'); if (f.n === 'light') this.held.heavy = false; if (f.n === 'block') this.held.block = false;
  }
  // every frame, before the fight reads its input
  update(dt, watching) {
    if (this.on && this.input.padOn) this.use(false); if (!this.on) return; const g = this.g, P = g.player, play = g.mode === 'play', scene = g.mode === 'intro' || g.mode === 'cut' || watching;
    this.pad.classList.toggle('on', play || g.mode === 'dead'); this.pad.classList.toggle('idle', !play); // over the fallen knight it only catches taps meant for the buttons
    if (!play && (this.fingers.size || this.held.heavy)) this.clear(); this.pauseBtn.hidden = !play; this.skipBtn.hidden = !scene; const say = watching ? 'Close' : 'Skip'; if (this.skipBtn.textContent !== say) this.skipBtn.textContent = say;
    const tall = innerWidth < innerHeight && innerWidth < 600; this.turn.classList.toggle('on', tall && (play || g.mode === 'intro')); this.tall = tall && play ? this.tall + dt : 0; if (this.tall > .8) { this.tall = 0; this.pause(); } // held upright there is no room to fight: wait for the phone to be turned
    if (!play) return; const K = this.keys, say2 = P.weapon === 'axe' ? 'Sword' : 'Axe'; if (this.said !== say2) K.swap.textContent = this.said = say2; K.lock.classList.toggle('lit', g.lock); K.heal.classList.toggle('off', !P.flasks); K.block.classList.toggle('off', P.weapon === 'axe');
  }
  // a fight begins with a tap, the one moment a page may ask for the whole screen. Where that is not allowed (iPhones) it plays as it is
  async begin() {
    if (!this.on) return; const d = document, r = d.documentElement; try { if (!d.fullscreenElement && !d.webkitFullscreenElement) await (r.requestFullscreen || r.webkitRequestFullscreen)?.call(r, { navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { }
  }
}
