// Dev only: scripted player for balance runs. await import('/dev/bot.js'); fight(0.9)
const V3 = P.pos.constructor;
window.fight = (skill, maxS = 300, weapon = 'sword') => {
  G.start(); P.equip(weapon); g.practice = false; g.hold = false; g.test = { held: { block: false, heavy: false, sprint: false } }; const st = { t: 0, rage: 0, pups: 0, burns: 0, runs: 0 }, done = new Set(); let last = null, hold = 0, wasB = 0;
  for (let i = 0; i < maxS * 60 && g.mode === 'play'; i++) {
    st.t = Math.round(i / 60); const Z = B.rig.S, d = B.dist() - 1.1 * (Z - 1), to = Math.atan2(B.pos.x - P.pos.x, B.pos.z - P.pos.z), go = y => new V3(Math.sin(y), 0, Math.cos(y)); g.test.move = null; hold -= 1 / 60; g.test.held.heavy = hold > 0; if (B.phase === 3) st.rage = 1; if (P.burn > 0 && !wasB) st.burns++; wasB = P.burn > 0;
    const dodge = y => { if (Math.random() < skill && P.free && P.st > 0) { hold = 0; g.test.held.heavy = false; g.test.move = go(y); g.input.press('roll'); } };
    if (B.clip !== last) { last = B.clip; done.clear(); if (B.state === 'summon') st.pups++; if (B.state === 'stampede') st.runs++; }
    for (const x of g.pack.list) if (x.state === 'leap' && x.t < .03 && Math.hypot(x.pos.x - P.pos.x, x.pos.z - P.pos.z) < 4.6) dodge(x.yaw + 1.57);
    for (const r of g.fx.rings) if (r.hit && !r.done && !r.asked) { const w = (Math.hypot(P.pos.x - r.x, P.pos.z - r.z) - r.r) / r.v; if (w > 0 && w < .24 && P.free) { r.asked = true; if (Math.random() < skill) { hold = 0; g.test.held.heavy = false; g.input.press('jump'); } } }
    const c = B.clip; let danger = false;
    if (c && !['stagger', 'daze', 'howl', 'enrage'].includes(B.state)) [...(c.hits || []).map(x => x.t[0]), ...(c.decal || B.state === 'pounce' ? c.ev : []).map(e => e[0]), ...(c.cone ? [c.cone.t[0] - .25] : [])].forEach((x, k) => { if (B.t < x + .1) danger = true; if (B.t > x - .15 * B.rate && B.t < x && !done.has(k)) { done.add(k); dodge(to + 1.2); } });
    if (B.state === 'stampede') { danger = true; if (B.vel.length() > 5 && B.dist() < B.vel.length() * .24 + 1.2 * Z && !done.has('ram')) { done.add('ram'); dodge(to + 1.57); } }
    const v = g.vents.list.find(q => q.state !== 'idle' && q.inside(P.pos, .4));
    if (v && !g.test.move && Math.random() < skill) g.test.move = go(Math.atan2(P.pos.x - v.c.x, P.pos.z - v.c.z));
    else if (!danger && !g.test.move) {
      const x = g.pack.near(6); if ((P.hp < 50 || P.bleed > 0 && P.hp < 65) && P.flasks && P.free && (d > 3 || B.state === 'laugh')) g.input.press('heal');
      else if (x) { const D = Math.hypot(x.pos.x - P.pos.x, x.pos.z - P.pos.z); if (D < 2.8 && P.free && P.st > 20) g.input.press('light'); else if (D > 2) g.test.move = go(Math.atan2(x.pos.x - P.pos.x, x.pos.z - P.pos.z)); }
      else if (d > 3.4) g.test.move = go(to); else if (P.free && P.st > 35) { g.input.press('light'); if (hold <= 0 && Math.random() < .2) hold = 1.7; } else if (d > 2.2) g.test.move = go(to);
    }
    if (P.burn > .6 && P.free && !danger && !g.test.move && P.st >= 25) { g.test.move = go(to + 1.57); g.input.press('roll'); }
    G.advance(1 / 60); if (!isFinite(P.pos.x + P.pos.y + B.pos.x + B.rig.cur[0] + P.rig.cur[3] + B.hp)) { st.nan = 1; break; }
  }
  return { mode: g.mode === 'cut' ? 'won' : g.mode, ...st, hp: Math.round(P.hp), boss: Math.round(B.hp) };
};
