// What each boss's fight needs written down beyond the bodies, the bars and the ordinary effects (tape.js), and how a replay brings it back.
// version: raise it when that boss's (or the knight's) models or moves change so much that an old replay would look wrong. A replay from another version is not offered.
// columns: more numbers, 30 times a second. ears: more calls, written down as they happen. begin: once, as a replay starts. step: whatever the replay works out for itself, every small step of it.
import { V } from './rig.js';

const HOT = ['amber', 'red', 'blue'], never = () => false;
export const REELS = {
  skarn: { version: 1 },
  // the chain with its bell, the wheel, the lane, the great bell; what falls, reaches and rings runs by itself once it has been set going
  veyra: {
    version: 1,
    columns({ num, add }, { B }) {
      B.N.forEach((_, i) => { for (const k of ['x', 'y', 'z']) add(() => B.N[i].p[k], v => { B.N[i].p[k] = v; }, 1000, 'far', 9); }); // 9: at full spin the bell covers more than three metres from one picture to the next
      for (const k of ['x', 'y', 'z', 'w']) add(() => B.wq[k], v => { B.wq[k] = v; }, 8192);
      for (const k of ['x', 'z']) { add(() => B.swing[k], v => { B.swing[k] = v; }); num(B.sway.value, k); }
      for (const k of ['cover', 'brim', 'rung', 'charge', 'heat']) num(B, k); num(B, 'heatRed', 1, 'step'); num(B.flare, 'value'); num(B, 'aim', 1000, 'turn');
      for (const [m, keys] of [[B.wheel, ['a', 'R', 'M']], [B.lane, ['a', 'k', 'L']]]) for (const k of keys) num(m.material.uniforms[k], 'value');
    },
    ears({ hear, when, quiet }, { B, set }) {
      const F = B.falls, D = B.drowned, live = L => L.some(q => !q.off);
      hear('crypt', set, 'ripple', 'toll', 'ringAll', 'ringOne'); when('crypt', set, 'hush', () => live(set.rings) || live(set.lone) || set.sunk.some(b => b.wait >= 0));
      hear('falls', F, 'drop'); when('falls', F, 'cancel', () => live(F.list)); hear('drowned', D, 'open'); when('drowned', D, 'cancel', () => live(D.L)); hear('veyra', B, 'behead');
      quiet(set, 'step'); quiet(set, 'resonate'); quiet(F, 'update'); quiet(D, 'update'); quiet(B, 'tumble');
    },
    step(h, { B, set }) {
      set.resonate(h, never); B.falls.update(h, never); B.drowned.update(h); if (B.loose) B.tumble(h); B.hang();
      const { wheel, lane } = B, w = wheel.material.uniforms, l = lane.material.uniforms; w.t.value += h; l.t.value += h; wheel.visible = w.a.value > .02; lane.visible = l.a.value > .02; if (lane.visible) B.layLane(l.L.value);
    },
  },
  // his great arm, the cup, where his leap will land, the knight's lost weapon and the rider's line; the dead, the procession, the rider and the echoes run by themselves once called
  orrun: {
    version: 1,
    columns({ num, add, flag, node }, { B, P, set }) {
      const cup = set.cup, J = B.joust, f = B.rig.side[0]; add(() => B.arm, v => B.swell(v)); add(() => f.ua.scale.y, v => { f.ua.scale.y = f.fa.scale.y = v; });
      for (const k of ['tough', 'haunt', 'heat']) num(B, k); add(() => HOT.indexOf(B.hot), v => { B.hot = HOT[v] || 'amber'; }, 1, 'step'); for (const k of ['x', 'z']) add(() => B.spot[k], v => { B.spot[k] = v; }, 1000, 'far');
      for (const k of ['x', 'z']) num(J.o, k, 1000, 'far'); num(J, 'yaw', 1000, 'turn');
      flag(() => !!P.lost, v => { if (!v) P.lost = null; else P.lost ||= { to: V(), t: 0, T: .95 }; }); for (const k of ['x', 'z']) add(() => P.lost?.to[k], v => { if (P.lost) P.lost.to[k] = v; }, 1000, 'step'); add(() => P.lost && Math.min(30, P.lost.t), v => { if (P.lost) P.lost.t = v; }, 1000, 'step');
      node(cup, 1000); add(() => cup.scale.x, v => cup.scale.setScalar(v), 1000, 'step'); flag(() => cup.children[0].visible, v => { cup.children[0].visible = !!v; });
    },
    ears({ hear, when, quiet, loud, own }, { B, set }) {
      hear('court', B.court, 'rise', 'leave', 'still'); hear('march', B.march, 'send', 'still'); hear('joust', B.joust, 'ride', 'end', 'still'); hear('shades', B.shades, 'burst', 'gather', 'still'); hear('echo', B.echo, 'end', 'still'); hear('orrun', B, 'say'); when('orrun', B, 'silence', () => !!B.line); B.trails.forEach((t, i) => hear('tb' + i, t, 'color'));
      own('echo', B.echo, 'launch', (clip, pace, three) => [B.state, pace, three], function (name, pace, three) { const c = B.clips[name]; if (c?.hits) this.launch(c, pace, three); });
      for (const o of [B.march, B.joust, B.echo]) { quiet(o, 'step'); loud(o, 'tell'); } quiet(set, 'step');
    },
    begin({ B }) { B.learnRise(); },
    step(h, { B }) { B.cape.update(h); B.march.step(h); B.joust.step(h); B.echo.step(h); B.echo.record(B.state, B.t); },
  },
};
// Replays come from strangers too: numbers of these calls no fight could have used are pulled back in (tape.js, fair). [least, most] for each number, in order
export const BOUNDS = {
  'crypt.ripple': [[-30, 30], [-30, 30], [0, 2]], 'crypt.ringAll': [[0, 99], [0, 3], [-1, 1], [8, 16]], 'crypt.ringOne': [[0, 99], [1, 15], [.2, 6]], 'falls.drop': [[-16, 16], [-16, 16], [.2, 4], [0, 7], [-.3, .3]], 'drowned.open': [[-20, 20], [-20, 20], [0, 3]],
  'court.rise': [[.01, 20]], 'march.send': [[-20, 20], [-20, 20], [-7, 7], [0, 2]], 'joust.ride': [[-30, 30], [-30, 30], [-10, 10]], 'shades.gather': [null, [0, 1], [0, .02]], 'echo.launch': [null, [.5, 3]], 'orrun.say': [null, [0, 1]],
};
