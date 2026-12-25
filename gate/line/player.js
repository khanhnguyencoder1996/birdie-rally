// somebody who runs by himself with W A S D (work/runner.js, the same hand and eyes), told step by step: before() ahead of each step of the game.
// skill 0 = somebody new, 1 = somebody who has played for an hour, -1 = never moves
export function pretend(q, skill, R) {
  const { S, user, game } = q, G = skill > 0 ? { see: .24, late: .1, hand: .22, home: 1, err: .12 } : { see: .33, late: .18, hand: .36, home: .6, err: .22 };
  const c = { came: 0, met: 0, in: 0, net: 0, out: 0, left: 0, missed: 0 }, pick = () => { const o = q.other.pos, near = R() < (skill > 0 ? .28 : .15); return skill > 0 ? { x: (R() < .75 ? -(Math.sign(o.x) || 1) : Math.sign(R() - .5)) * (1 + R() * 1.3) + (R() - .5) * .3, z: near ? -1.3 - R() * 1.2 : -4.4 - R() * 1.9 } : { x: (R() - .5) * 4.6, z: near ? -1.2 - R() * 2 : -3.4 - R() * 2.9 }; };
  let mk = pick(), cur = null, home = false, backAt = 0, goal = null, on = null; const rl = [];
  const hook = () => { // the match puts its own answers in place when it begins: looked at again at every step
    if (game.on === on) return; on = game.on; const H = on.hit, P = on.point;
    on.hit = (i, h, tr) => { H(i, h, tr); if (i === 1) { c.came++; goal = null; home = false; cur = { t: game.t, see: game.t + G.see + R() * G.late, rel: .05 + R() * (skill > 0 ? .25 : .45), done: false, dx: (R() - .5) * G.err * 2, dz: (R() - .5) * G.err * 2, hold: skill > 0 ? [.05, .3, .55, .9][Math.floor(R() * 4)] : 0, soon: R() * .5 }; mk = pick(); } else if (cur) { c.met++; cur = null; home = R() < G.home; backAt = game.t + .2 + R() * .25; const p = tr.p; if (tr.end !== 'floor' || p.z > 0) c.net++; else if (Math.abs(p.x) < 2.61 && p.z > -6.72) c.in++; else c.out++; } };
    on.point = (w, y, k) => { P(w, y, k); rl.push(k); if (cur) { if (w === 0) c.left++; else c.missed++; } cur = null; home = false; };
  };
  const keys = (dx, dz, near) => { const l = Math.hypot(dx, dz); S.keys.clear(); if (l < near) return; const a = Math.atan2(dz, dx), x = Math.cos(a), z = Math.sin(a); if (x > .38) S.keys.add('KeyD'); if (x < -.38) S.keys.add('KeyA'); if (z < -.38) S.keys.add('KeyW'); if (z > .38) S.keys.add('KeyS'); };
  return { c, rl, stop: false, before() {
    hook(); if (this.stop) { S.keys.clear(); if (S.held) q.letGo(); return; }
    if (game.state === 'serve' && game.server === 0 && game.bird.mode === 'hand' && game.t - game.since > 1.8) { if (!S.held && user.state === 'ready') q.press(1); else if (S.held && user.hold > .35 + R() * .5) q.letGo(); }
    const vel = user.walk.vel, b = game.bird, wide = b.tr && b.tr.end === 'floor' && b.tr.p.z > 0 && Math.abs(b.tr.p.x) < 2.75 && b.tr.p.z < 6.9;
    if (cur && game.t > cur.see && game.flying) {
      const pl = S.plan; if (skill >= 0 && pl) { if (!goal || game.t > cur.look) { goal = pl.at.clone(); cur.look = game.t + .15; } const stop = skill > 0 ? .24 : .18; keys(goal.x + cur.dx - user.pos.x - vel.x * stop, goal.z + cur.dz - user.pos.z - vel.z * stop, .24); } else if (skill >= 0 && wide) { const p = b.tr.p; keys(p.x + cur.dx - user.pos.x - vel.x * .1, p.z - .5 + cur.dz - user.pos.z - vel.z * .1, .3); } else S.keys.clear();
      const m = S.plan ? { t: b.t0 + S.plan.t - game.t } : q.meeting() || (wide ? { t: b.tr.time - (game.t - b.t0) } : null); if (!S.held && !cur.done && m && m.t < (skill > 0 ? Math.max(.2, cur.hold + .12) + cur.soon : .8)) q.press(S.suit < 0 && skill > 0 ? -1 : 1); if (S.held && m && (skill > 0 ? S.ask && S.ask.t >= cur.hold : m.t < cur.rel)) { q.letGo(); cur.done = true; } else if (S.held && !m && user.hold > 1) { q.letGo(); cur.done = true; }
    } else if (!cur && home && game.flying && game.t > backAt) keys(0 - user.pos.x - vel.x * .22, 3.5 - user.pos.z - vel.z * .22, .35); else S.keys.clear();
    q.mouse(Math.max(-14, Math.min(14, (mk.x - S.aim.x) * 100)), Math.max(-14, Math.min(14, (mk.z - S.aim.z) * 100)));
  } };
}
