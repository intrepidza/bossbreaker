// Dev only: what does holding left click do? await import('/dev/playtest.js'); await import('/dev/holdtest.js'); holdAll()
const V3 = P.pos.constructor;
window.holdOne = (w, move, { sprint = false, hold = 1.5, swapFirst = false, st = 100 } = {}) => {
  G.start(); g.practice = true; g.hold = true; g.test = { held: { block: false, heavy: false, sprint }, move: null }; P.pos.set(0, 0, B.pos.z - 13); P.rig.resetFeet(); B.stalk = () => B.vel.set(0, 0, 0);
  if (swapFirst) { for (let i = 0; i < (w === 'axe' ? 1 : 2); i++) { g.input.press('swap'); for (let k = 0; k < 50; k++) G.advance(1 / 60); } } else P.equip(w); g.test.move = move ? new V3(0, 0, move) : null; for (let k = 0; k < 30; k++) G.advance(1 / 60); P.st = st;
  g.input.press('light'); const s = []; let glow = 0; for (let k = 0; k < 130; k++) { g.test.held.heavy = k < hold * 60; G.advance(1 / 60); glow = Math.max(glow, P.glow); if (s.at(-1) !== P.state) s.push(P.state); } delete B.stalk; g.test.move = null; return `${P.weapon}: ${s.join(' > ')} | sword glow ${glow.toFixed(2)}`;
};
window.holdAll = () => Object.fromEntries(['axe', 'sword'].flatMap(w => [['standing', 0], ['walking', .4], ['running', 1], ['sprinting', 1, { sprint: true }], ['after swapping', 1, { swapFirst: true }], ['low stamina', 1, { st: 15 }]].map(([n, m, o]) => [`${w} ${n}`, holdOne(w, m, o)])));
