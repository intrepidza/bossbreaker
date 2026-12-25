// Dev only: contact sheet of Skarn's hands. await import('/dev/playtest.js'); await import('/dev/handview.js'); handSheet()
const G = window.game, { g, P, B } = G, V3 = P.pos.constructor;
window.handSheet = (views) => {
  sheet(() => place(6), [.1]); const cv = document.getElementById('sheet'), x = cv.getContext('2d'), E = G.renderer.domElement; x.fillStyle = '#000'; x.fillRect(0, 0, 1280, 720);
  G.start(); g.practice = true; g.hold = true; P.pos.set(0, 0, -12); B.stalk = function () { this.vel.set(0, 0, 0); }; for (let i = 0; i < 60; i++) { G.advance(1 / 60); G.draw(1 / 60); } delete B.stalk; const near = G.cam.near; G.cam.near = .02; G.cam.updateProjectionMatrix();
  (views || [['back of the hand', 0, [.15, .25, -1]], ['palm', 0, [.1, .2, 1]], ['side', 0, [1, .2, .15]], ['fingertips', 1, [-.35, .95, .5]]]).forEach(([label, i, d]) => { const n = views ? views.findIndex(v => v[0] === label) : ['back of the hand', 'palm', 'side', 'fingertips'].indexOf(label), h = B.rig.side[i].hand, t = h.localToWorld(new V3(0, .2, .03)); G.cam.position.copy(h.localToWorld(new V3(...d).multiplyScalar(.95).add(new V3(0, .2, 0)))); G.cam.lookAt(t); G.renderer.render(G.scene, G.cam); const H = E.height, w = H * 640 / 360; x.drawImage(E, (E.width - w) / 2, 0, w, H, (n % 2) * 640, (n / 2 | 0) * 360, 639, 359); x.fillStyle = '#fff'; x.font = '16px sans-serif'; x.fillText(label, (n % 2) * 640 + 8, (n / 2 | 0) * 360 + 20); });
  G.cam.near = near; G.cam.updateProjectionMatrix();
};
export { };
