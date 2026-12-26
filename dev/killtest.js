// Dev only: kill Mother Veyra in every state she can be in, by blade, burn and bleed, and let the end play out. await import('/dev/killtest.js'); killAll()
const G = window.game, g = G.g, P = G.P, V3 = P.pos.constructor;
const step = () => { G.advance(1 / 60); G.draw(1 / 60); };
window.killIn = (state, at, how = 'blade', o = {}) => {
  g.manual = true; g.test = { held: { block: false, heavy: false, sprint: false }, move: null }; G.face('veyra'); g.practice = !!o.practice; G.start(); g.hold = true; const B = G.B; P.equip(o.weapon || 'sword');
  if (!o.one) { B.phase = 2; B.grown = 9; } B.pos.set(4, 0, 3); P.pos.set(4, 0, -.5); let err = ''; const out = { state, how };
  try { for (let i = 0; i < 15; i++) { P.hp = 100; step(); } if (state !== 'stalk') { B.act(state); let n = 0; while (B.state === state && B.t < at && n++ < 600) { P.hp = 100; step(); } } out.was = B.state; B.hp = 1; P.hp = 100;
    const hit = () => B.damage(50, 0, B.rig.chest.getWorldPosition(new V3()), new V3(0, 0, 1), { dmg: 50, stop: 0 }, P, B.rig.chest, {});
    if (how === 'blade') hit(); if (how === 'burn') B.ignite(); if (how === 'bleed') B.wound(); let n = 0, wait = 0; while (g.mode === 'play' && n++ < 900) { P.hp = 100; step(); wait++; if (how === 'blade' && n % 30 === 0) hit(); } out.wait = +(wait / 60).toFixed(1); n = 0; while (g.mode === 'cut' && n++ < 900) step(); out.scene = +(n / 60).toFixed(1); } catch (e) { err = e.message + ' ' + (e.stack || '').split('\n')[1]; }
  return `${out.state}(${out.was}) ${how}: ended ${g.mode}, hp ${B.hp}, alive for ${out.wait}s more, scene ${out.scene}s ${err}`; };
window.killAll = () => { const L = []; for (const [s, t] of [['stalk', 0], ['sweep', .5], ['drop', .5], ['cast', .6], ['gyre', 2], ['rain', 1.5], ['hands', .6], ['shroud', .1], ['shroud', 2], ['shroud', 4], ['swell', .3], ['swell', 2], ['stagger', .5]]) for (const h of ['blade', 'burn']) L.push(killIn(s, t, h)); L.push(killIn('stalk', 0, 'bleed'), killIn('stalk', 0, 'blade', { practice: true }), killIn('stalk', 0, 'blade', { practice: true, one: true }), killIn('stalk', 0, 'blade', { one: true })); return L; };
export { };
