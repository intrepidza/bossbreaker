// Dev only: contact sheet of Skarn's mouth. await import('/dev/playtest.js'); await import('/dev/mouthview.js'); await mouthSheet()
const G = window.game, { g, P, B } = G, V3 = P.pos.constructor, { I } = await import('/js/rig.js');
window.mouthSheet = (views) => {
  sheet(() => place(6), [.1]); const cv = document.getElementById('sheet'), x = cv.getContext('2d'), E = G.renderer.domElement; x.fillStyle = '#000'; x.fillRect(0, 0, 1280, 720); const at = (a, b, c) => B.rig.neck.localToWorld(new V3(a, b, c));
  const pose = (jw, hp = 1) => { G.start(); g.practice = true; g.hold = true; P.pos.set(0, 0, -12); B.hp = B.hpMax * hp; B.stalk = function () { this.vel.set(0, 0, 0); }; const ap = B.rig.apply; B.rig.apply = function (t, h) { t[I.jw] = jw; return ap.call(this, t, h); }; for (let i = 0; i < 40; i++) { G.advance(1 / 60); G.draw(1 / 60); } B.rig.apply = ap; delete B.stalk; };
  const near = G.cam.near; G.cam.near = .02; G.cam.updateProjectionMatrix(); let last;
  (views || [['closed, side', .15, [.75, .12, .6], [0, 0, .36]], ['closed, front', .15, [.12, .02, 1.25], [0, 0, .4]], ['open, side', 1.1, [.75, 0, .75], [0, -.08, .36]], ['open, front', 1.1, [.1, -.02, 1.2], [0, -.08, .3]]]).forEach(([label, jw, p, t], i) => { if (jw !== last) pose(jw); last = jw; G.cam.position.copy(at(...p)); G.cam.lookAt(at(...t)); G.renderer.render(G.scene, G.cam); const h = E.height, w = h * 640 / 360; x.drawImage(E, (E.width - w) / 2, 0, w, h, (i % 2) * 640, (i / 2 | 0) * 360, 639, 359); x.fillStyle = '#fff'; x.font = '16px sans-serif'; x.fillText(label, (i % 2) * 640 + 8, (i / 2 | 0) * 360 + 20); });
  G.cam.near = near; G.cam.updateProjectionMatrix();
};
export { };
