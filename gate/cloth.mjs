// cloth.mjs : how shirt and shorts behave in half a minute of play (src/cloth.js). Nothing here is about taste: a knot that is nowhere, a jump, an arm beside its sleeve, a shiver.
import { game } from './page.mjs';
export async function cloth(page) {
  const P = await game(page, { seed: 3, level: 'normal' }), wrong = [];
  const R = JSON.parse(await P.ev(`(() => { const q = qa, { S, user, other } = q; S.playing = true; S.paused = false; q.setPilot('normal'); if (!user.actor.life.cloth) return 'null';
    const R = { bad: 0, hop: 0, at: '', out: 0, J: [] }, T = [[608, 14, 5, 'LeftArm', 'LeftForeArm'], [706, 14, 5, 'RightArm', 'RightForeArm'], [804, 18, 10, 'LeftLeg', 'LeftShin'], [1020, 18, 10, 'RightLeg', 'RightShin']], M = [user, other].map((p) => ({ p, c: p.actor.life.cloth }));
    for (let k = 0; k < 1800; k++) { q.step(1 / 60); for (const m of M) { const { P: X, S: Q } = m.c, n = X.length, rel = new Float64Array(n); let far = 0; for (let i = 0; i < n; i++) { rel[i] = X[i] - Q[i]; if (!Number.isFinite(X[i])) R.bad++; if (m.S) far = Math.max(far, Math.abs(Q[i] - m.S[i])); }
      if (m.a && far < .3) { let hop = 0, J = 0; for (let i = 0; i < n; i += 3) { hop = Math.max(hop, Math.hypot(rel[i] - m.a[i], rel[i + 1] - m.a[i + 1], rel[i + 2] - m.a[i + 2])); if (m.b) J = Math.max(J, Math.hypot(rel[i] - 2 * m.a[i] + m.b[i], rel[i + 1] - 2 * m.a[i + 1] + m.b[i + 1], rel[i + 2] - 2 * m.a[i + 2] + m.b[i + 2])); } if (hop > R.hop) { R.hop = hop; R.at = (m.p.walk.action?.kind || m.p.state) + ' ' + k; } if (far < .006) R.J.push(J); }
      m.b = m.a; m.a = rel; m.S = Float64Array.from(Q); const A = m.p.actor;
      for (const [at, nu, row, a, b] of T) { const o = A.X[A.i[a]], d = A.X[A.i[b]].clone().sub(o).normalize(), e = d.clone().cross({ x: .3, y: .1, z: .95 }).normalize(), h = d.clone().cross(e), g = []; for (let i = 0; i < nu; i++) { const w = (at + row * nu + i) * 3, x = X[w] - o.x, y = X[w + 1] - o.y, z = X[w + 2] - o.z; g.push(Math.atan2(x * e.x + y * e.y + z * e.z, x * h.x + y * h.y + z * h.z)); } g.sort((x, y) => x - y); let gap = g[0] + 2 * Math.PI - g[nu - 1]; for (let i = 1; i < nu; i++) gap = Math.max(gap, g[i] - g[i - 1]); if (gap > 3.5) R.out++; } } }
    R.J.sort((a, b) => a - b); R.J = R.J[R.J.length >> 1] || 0; return JSON.stringify(R); })()`));
  await P.end(); if (!R) return { wrong: [], told: 'no cloth in this version' };
  if (R.bad) wrong.push(`${R.bad} knots that are nowhere`); if (R.hop > .16) wrong.push(`a knot leaps ${(R.hop * 100).toFixed(0)} cm in one picture (${R.at})`); if (R.out > 6) wrong.push(`an arm or a leg beside its sleeve in ${R.out} pictures`); if (R.J > .009) wrong.push(`the cloth shivers by ${(R.J * 1000).toFixed(0)} mm while he hardly moves`);
  return { wrong, told: `largest leap ${(R.hop * 100).toFixed(0)} cm, limb beside its sleeve ${R.out}, shiver ${(R.J * 1000).toFixed(1)} mm` };
}
