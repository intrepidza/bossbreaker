// Dev only: deterministic contact sheets and move tests. In the console: await import('/dev/playtest.js')
const G = window.game, { g, P, B } = G; Object.assign(window, { G, g, P, B }); g.manual = true; g.test = { held: { block: false, heavy: false, sprint: false } };
window.place = (d, who = P) => { P.pos.set(0, 0, B.pos.z - d); P.rig.resetFeet(); P.rig.apply(P.target, .001); P.cape.reset(); };
window.sheet = (setup, times, o = {}) => {
  let c = document.getElementById('sheet'); if (!c) { c = document.createElement('canvas'); c.id = 'sheet'; c.style.cssText = 'position:fixed;inset:0;z-index:99;width:1280px;height:720px'; c.width = 1280; c.height = 720; document.body.append(c); }
  const x = c.getContext('2d'), cols = o.cols || 4, rows = Math.ceil(times.length / cols), w = 1280 / cols, h = 720 / rows, who = o.who || B; G.start(); g.practice = true; g.hold = true; g.test = { held: { block: false, heavy: false, sprint: false } }; setup(); let t = 0;
  times.forEach((T, i) => { while (t < T) { o.each?.(t); G.advance(1 / 60); if (o.game) G.draw(1 / 60); t += 1 / 60; } if (!o.game) G.draw(0); const s = o.size || 4.6, a = (o.abs ?? who.rig.yaw) + (o.ang ?? -1.1), cy = o.y || 1.6, mx = o.mid ? (P.pos.x + B.pos.x) / 2 : who.pos.x, mz = o.mid ? (P.pos.z + B.pos.z) / 2 : who.pos.z;
    if (!o.game) { G.cam.position.set(mx + Math.sin(a) * s * 1.25, cy + .5, mz + Math.cos(a) * s * 1.25); G.cam.lookAt(mx, cy, mz); G.renderer.render(G.scene, G.cam); }
    const E = G.renderer.domElement, sw = E.width, sh = E.height, cw = Math.min(sw, sh * w / h), ch = cw * h / w; x.drawImage(E, (sw - cw) / 2, (sh - ch) / 2, cw, ch, (i % cols) * w, (i / cols | 0) * h, w, h); x.fillStyle = '#fff'; x.font = '16px sans-serif'; x.fillText(T.toFixed(2) + ' ' + who.state, (i % cols) * w + 8, (i / cols | 0) * h + 20); });
};
// Run one boss move against a scripted response; returns every contact
window.duel = (move, dist, react, o = {}) => {
  G.start(); g.practice = false; g.hold = true; g.test = { held: { block: false, heavy: false, sprint: false } }; place(dist); if (o.p2) B.phase = 2; if (o.rage) { B.phase = 3; B.rig.S = 1.5; B.rig.resetFeet(); } g.force = move; const log = [], take = P.take; P.take = q => { const r = take.call(P, q); log.push(`${B.t.toFixed(2)} ${r}${q.dmg}`); return r; }; let begun = false;
  for (let i = 0; i < 420; i++) { if (B.state === move) begun = true; else if (begun && B.state === 'stalk' && !g.fx.rings.length) break; react?.(B.state === move ? B.t : -1); G.advance(1 / 60); } P.take = take; return { log, hp: Math.round(P.hp), st: Math.round(P.st), post: Math.round(B.posture), d: +B.dist().toFixed(2) };
};
export { };
