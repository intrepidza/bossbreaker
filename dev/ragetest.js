// Dev only: does Skarn always enrage at 33%, whatever he is doing? await import('/dev/ragetest.js'); rageAll()
const G = window.game, { g, P, B } = G, V3 = P.pos.constructor, C = { dmg: 1, stop: 0 };
const blow = (d, o = {}, c = C) => B.damage(d, 60, B.rig.chest.getWorldPosition(new V3()), new V3(0, 0, 1), c, P, B.rig.chest, o);
window.rageOnce = (state, t, how, phase = 2) => {
  g.manual = true; G.start(); g.practice = false; g.hold = true; g.test = { held: { block: false, heavy: false, sprint: false } }; for (let k = 0; k < 10; k++) G.advance(1 / 60);
  P.pos.set(0, 0, B.pos.z - 3); P.rig.resetFeet(); B.phase = phase; B.hp = B.hpMax * .36; if (state !== 'stalk') B.act(state); if (state === 'throw') P.seize();
  for (let k = 0; k < t * 60; k++) { P.hp = 100; G.advance(1 / 60); } const was = B.state, air = !!B.air, S0 = B.hp; B.burn = B.bleed = 5; B.shock = 5; B.posture = 90; B.wantRoar = true; if (how === 'burn') { B.hp = B.hpMax * .3301; } else if (how === 'daze') blow(80, { blunt: true }); else if (how === 'huge') blow(5000); else blow(80, { charged: true });
  let started = null, lost = 0, first = null, bad = [], hp = null, n = 0;
  for (let k = 0; k < 400; k++) {
    P.hp = Math.max(P.hp, 60); G.advance(1 / 60); if (g.mode !== 'play') { bad.push('mode ' + g.mode); break; }
    if (B.guard > 0 && started === null && B.state === 'enrage') started = k;
    if (B.due || started !== null) { const h0 = B.hp, G0 = B.guard; if (n < 1e9) { blow(10, { charged: true, blunt: true }); B.wound(); B.ignite(); B.sear(3); } if (G0 > 0) { lost += h0 - B.hp; if (B.burn > 0 || B.bleed > 0 || B.shock > 0 || B.posture > 0) bad.push('debuff'); } else if (first === null) { first = (k - started) / 60; n = 1e9; if (B.hp >= h0) bad.push('still immune'); } }
    if (started !== null && B.state !== 'enrage' && B.state !== 'stalk') { bad.push('left to ' + B.state); break; } if (first !== null && B.state !== 'enrage') break;
  }
  return { from: was + (air ? ' (air)' : ''), how, phase, startsAfter: started === null ? 'NEVER' : +(started / 60).toFixed(2), lostWhileGuarded: +lost.toFixed(2), guardSeconds: first && +first.toFixed(2), size: +B.rig.S.toFixed(2), ph: B.phase, bad: [...new Set(bad)].join() };
};
window.rageAll = () => { const R = []; for (const [s, t] of [['stalk', 0], ['stagger', 1], ['daze', .4], ['roar', .4], ['howl', .5], ['flurry', .5], ['pounce', 1.2], ['throw', .3], ['stampede', .9], ['summon', .5]]) for (const how of ['hit', 'burn', 'daze', 'huge']) for (const ph of [1, 2]) R.push(rageOnce(s, t, how, ph)); return R; };
export { };
