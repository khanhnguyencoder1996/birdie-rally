// pictures.js : the fixed set of pictures, always the same cases, from the game's own camera. Wants probe.js, tests.js and draw.js in the page. PICS.<name>() -> a sheet (jpeg as text)
(() => {
  const q = window.qa, { S, user, game } = q, D = window.DRAW, H = 1 / 60, X = window.TESTS, tick = () => { q.step(H); q.camera(H); }, shot = (t) => { D.zoom = 2.1; D.keep(); return D.now(['game'], t)[0]; }, way = { W: 'KeyW', S: 'KeyS', A: 'KeyA', D: 'KeyD' }, clean = () => { S.keys.clear(); if (S.held) q.letGo(); };
  const ready = (x, z) => { X.setup(x, z); for (let i = 0; i < 40; i++) q.camera(H); };
  const DIR = ['W', 'WD', 'D', 'SD', 'S', 'SA', 'A', 'WA'], word = { W: 'to the net', WD: 'net, right', D: 'right', SD: 'back, right', S: 'back', SA: 'back, left', A: 'left', WA: 'net, left' };
  window.PICS = {
    start() { const R = []; X.hands(); for (const k of DIR) { ready(0, 3.9); [...k].forEach((c) => S.keys.add(way[c])); const r = [shot(word[k] + ', key down')]; for (let i = 1; i <= 42; i++) { tick(); if ([6, 12, 18, 28, 42].includes(i)) r.push(shot(`${(i / 60).toFixed(2)} s`)); } clean(); R.push(r); } return D.sheet(R); },
    stop() { const R = []; X.hands(); for (const k of ['W', 'D', 'S', 'A', 'WD', 'SA']) { ready(k.includes('D') ? -1.6 : k.includes('A') ? 1.6 : 0, k.includes('W') ? 5.6 : k.includes('S') ? 2.4 : 3.9); [...k].forEach((c) => S.keys.add(way[c])); for (let i = 0; i < 38; i++) tick(); clean(); const r = [shot(word[k] + ', key let go')]; for (let i = 1; i <= 48; i++) { tick(); if ([5, 10, 18, 30, 48].includes(i)) r.push(shot(`${(i / 60).toFixed(2)} s`)); } R.push(r); } return D.sheet(R); },
    /** One shuttle for each kind of stroke: he runs to it with the keys, clicks, holds; the pictures lie round the moment of the hit. */
    strokes() {
      const R = []; X.hands(); for (const [name, x, z, h, steep, face, hold] of [['high, from the back', .3, 5.8, 2.2, 1.05, 1, .7], ['smash', .2, 4.6, 2.2, 1.0, 1, 1], ['round the head', -1.0, 5.5, 2.1, .95, 1, .6], ['drive, forehand', .9, 4.6, 1.8, .1, 1, .3], ['drive, backhand', -.9, 4.6, 1.8, .1, -1, .3], ['lift, forehand', .9, 2.4, 1.5, .8, 1, .4], ['lift, backhand', -.9, 2.4, 1.5, .8, -1, .4], ['at the net', .5, 1.6, 1.4, .95, 1, .03], ['low, far back', 1.6, 6.0, 1.8, .4, 1, .5], ['at the body', 0, 4.2, 1.8, .05, -1, .1]]) {
        ready(0, 3.9); X.send(x, z, h, steep); game.count = 5; game.bird.t0 = game.hitAt = game.t; PROBE.cut(1, 5); S.aim.x = -.6; S.aim.z = -5; let on = false, off = false, at = null, t0 = game.t, now9 = 0, hitI = 0; const L = [], G = game.on.hit; game.on.hit = (i, hh, tr) => { G(i, hh, tr); if (i === 0 && at === null) { at = L.length; hitI = now9; } };
        for (let i = 0; i < 200 && (at === null ? game.flying : i <= hitI + 24); i++) { S.keys.clear(); const pl = S.plan; if (pl && at === null) { const dx = pl.at.x - user.pos.x, dz = pl.at.z - user.pos.z; if (Math.abs(dx) > .25) S.keys.add(dx > 0 ? 'KeyD' : 'KeyA'); if (Math.abs(dz) > .25) S.keys.add(dz > 0 ? 'KeyS' : 'KeyW'); } if (!on && game.t - t0 > .05) on = q.press(face); if (on && !off && S.ask && S.ask.t >= hold - .001) { q.letGo(); off = true; } now9 = i; tick(); /* few drawings: on the way every 8th step, in the swing every 3rd, at the hit, and twice after it */ if (at === null ? i % (user.state === 'swing' ? 3 : 8) === 0 : i === hitI || i === hitI + 6 || i === hitI + 22) L.push(shot(`${name} ${user.walk.action?.K?.t?.name || ''}`)); }
        game.on.hit = G; clean(); const m = at ?? L.length - 3; R.push([-4, -2, -1, 0, 1, 2].map((d) => L[Math.max(0, Math.min(L.length - 1, m + d))]));
      }
      return D.sheet(R);
    },
    /** Four dives and the way up from the floor. */
    dive() {
      const R = []; X.hands(); for (const [x, z, h, steep, have, run] of [[2.1, 4.2, 2.2, .1, .8, 1], [-2.1, 4.4, 2.2, .1, .8, 1], [.6, 1.5, 1.8, .2, .75, 1], [-1.9, 2.2, 2, .1, .75, 1]]) {
        ready(0, 4.0); const tr = X.send(x, z, h, steep); game.count = 5; PROBE.cut(1, 5); game.bird.t0 = game.hitAt = game.t - Math.max(0, tr.time - have); let on = false, from = null; const L = [];
        for (let i = 0; i < 230; i++) { S.keys.clear(); if (run && i > 8 && user.state !== 'dive' && from === null) { if (Math.abs(x - user.pos.x) > .5) S.keys.add(x > user.pos.x ? 'KeyD' : 'KeyA'); if (Math.abs(z - user.pos.z) > .5) S.keys.add(z > user.pos.z ? 'KeyS' : 'KeyW'); } if (!on && game.flying && tr.time - (game.t - game.bird.t0) <= .45) { q.press(x < user.pos.x ? -1 : 1); q.letGo(); on = true; } tick(); if (user.state === 'dive' && from === null) from = i; if (from !== null && [0, 10, 22, 36, 55, 80, 110, 145].includes(i - from)) L.push(shot(`dive ${((i - from) / 60).toFixed(1)} s ${user.dv?.K?.t?.name || user.state}`)); if (from !== null && i - from > 170) break; }
        clean(); if (!L.length) L.push(shot('no dive')); R.push(L);
      }
      return D.sheet(R);
    },
  };
})();
