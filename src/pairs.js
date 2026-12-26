// Doubles: the minds of two pairs. Who takes a coming shuttle, where his partner goes meanwhile, and how a partner made of code gets along with a person who
// runs wherever he likes: he fills the half that is left open, keeps out of the way, and takes what the person does not go for.
import * as T from 'three';
import { clamp, smooth, inCourt } from './flight.js';
import { RUN } from './assist.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Metres from the net and from the middle line: one behind the other while they attack, side by side while the others do. */
const FRONT = 2.5, BACK = 4.85, WIDE = 1.42, MID = 3.95;
/** A shuttle that is still so high over the other half, and comes down so deep, will be struck down at us. */
const HIGH = 2.7, DEPTH = 3.1;
export class Pairs {
  /** o: { game, men, minds, S, feet }. men: the players 0 1 2 3 (0 and 2 are one pair); minds: their Bots, null where a person plays. */
  constructor(o) { Object.assign(this, o); this.fresh(); }
  /** A new match, or back out of one. */
  fresh() { this.called = null; this.pend = null; this.again = 0; this.side = [0, 1].map((t) => ({ take: null, column: false, front: t, plus: t })); this.x = 0; }
  /** Whether the coming shuttle is the person's (or there is none). */
  get mine() { const g = this.game; return !!this.minds[0] || !g.flying || g.last !== 1 || g.bird.fell || this.pend !== null || this.side[0].take === 0; }
  /** Who of that side is to hit next, or null. */
  taker(t) { return this.side[t].take; }
  /** Seconds until that side hits, 9 if nobody knows. */
  until(t) {
    const k = this.side[t].take, g = this.game; if (k === null || !g.flying || g.last === t) return 9; const p = this.men[k], b = this.minds[k]; if (p.state === 'swing') return p.meet - p.t;
    if (b) return b.plan ? b.t0 + b.plan.t - g.t : 9; const f = this.S.plan; return f ? g.bird.t0 + f.t - g.t : 9;
  }
  /** Player i has hit (or served): his own pair takes up its places for the answer, the other one makes up its mind. */
  hit(i, tr) {
    const g = this.game, t = i & 1, o = 1 - t, s = t ? -1 : 1, A = this.side[t], B = this.side[o], j = i ^ 2, men = this.men; let top = 0; for (let k = 0; k < tr.path.length; k += 4) if (-s * tr.path[k].z > .8) top = Math.max(top, tr.path[k].y);
    const deep = Math.abs(tr.p.z), up = tr.end === 'floor' && top > HIGH && deep > DEPTH, h = s * men[i].pos.z; A.take = null; A.column = !up; A.front = h < 3 ? i : h > 3.8 ? j : s * men[j].pos.z < h ? j : i;
    A.plus = men[i].pos.x > men[j].pos.x ? i : j; this.x = tr.p.x; const serve = g.count === 1;
    for (const k of [i, j]) { const b = this.minds[k]; if (b && k === j) { b.tr = b.plan = b.vain = null; b.leave = false; } }
    B.take = null; let think = g.t + .12; const two = [o, o + 2]; for (const k of two) this.minds[k]?.read(tr, g.t, serve); const T0 = two.map((k) => this.minds[k]?.think).filter((x) => x !== undefined); if (T0.length) think = Math.min(...T0); for (const k of two) if (this.minds[k]) this.minds[k].think = think;
    this.pend = { t: o, tr, serve, at: serve ? g.t : think }; this.again = 0; if (serve) { B.take = g.taker; const w = this.minds[B.take ^ 2]; if (w) this.drop(w); this.pend = null; }
  }
  drop(b) { b.tr = b.plan = b.vain = null; b.leave = false; if (b.me.state === 'wind') b.me.cancel(); }
  /** How well it suits man k to take it where his plan says. */
  worth(k, p) {
    const A = this.side[k & 1], s = k & 1 ? -1 : 1; if (!p) return -9; const z = s * p.P.z, x = p.P.x; let v = Math.min(p.slack, .45) * 2.2 - flat(this.men[k].pos, p.at) * .22 + (p.P.y > 1.9 ? .12 : 0);
    if (A.column) v += k === A.front ? (z < 2.9 ? .35 : z > 3.6 ? -.5 : 0) : (z > 3.2 ? .35 : z < 2.2 ? -.35 : 0); else { const w = x * (k === A.plus ? 1 : -1); v += w > .15 ? .35 : w < -.3 ? -.45 : 0; }
    return v + (this.minds[k] ? 0 : .3); /* a person has come to play */
  }
  /** The person's own plan: where the ring would be. */
  look() { const g = this.game; return this.feet.think(g.bird.tr, g.bird.t0, g.t, this.wants()); }
  decide() {
    const { t, tr } = this.pend, g = this.game, A = this.side[t], two = [t, t + 2]; this.pend = null; const s = t ? -1 : 1, plans = two.map((k) => { const b = this.minds[k]; if (b) { const p = b.choose(g.t); return { k, p, vain: b.vain, leave: b.leave }; } return { k, p: this.look() }; });
    const near = flat(this.men[two[0]].pos, tr.p) < flat(this.men[two[1]].pos, tr.p) ? 0 : 1; let w; if (tr.end !== 'floor' || s * tr.p.z < 0 || !inCourt(tr.p, s) && plans.every((q) => !q.p)) w = plans[near];
    else { const v = plans.map((q) => q.p ? this.worth(q.k, q.p) : q.vain ? -5 + q.vain.slack : -9); w = plans[v[1] > v[0] ? 1 : 0]; }
    A.take = w.k; if (w.k === 2 && !this.minds[0]) this.called = { tr, at: g.t }; for (const q of plans) { const b = this.minds[q.k]; if (!b) continue; if (q !== w) this.drop(b); else { b.plan = q.p; b.vain = q.vain; b.leave = !q.p; } }
  }
  /** The person and his partner: who goes is looked at again while it flies. What he does not go for, or cannot get to, the partner takes; what he wants and is nearer to is his. */
  share() {
    const g = this.game, A = this.side[0], m = this.minds[2], b = g.bird, u = this.men[0], q = this.men[2]; if (this.minds[0] || !m || A.take === null || g.count === 1 || g.t < this.again) return; this.again = g.t + .08;
    const p = this.look(), e = g.t - b.t0, ask = this.S.ask && !this.S.ask.used, d = p ? Math.hypot(p.at.x - u.pos.x - u.walk.vel.x * .12, p.at.z - u.pos.z - u.walk.vel.z * .12) : 9, left = p ? p.t - e : 0;
    if (A.take === 0) {
      if (u.state === 'swing' || u.state === 'dive' || !inCourt(b.tr.p, 1)) return; const to = p && d > .01 ? ((p.at.x - u.pos.x) * u.walk.vel.x + (p.at.z - u.pos.z) * u.walk.vel.z) / d : 0, can = p && d < RUN * Math.max(0, left - .12) + .5, idle = !ask && d > .8 && e > .55 && to < .6; if (can && !idle) return;
      m.read(b.tr, b.t0, false); m.think = g.t; const w = m.choose(g.t); if (w && w.slack > -.08) { A.take = 2; m.plan = w; m.leave = false; this.called = { tr: b.tr, at: g.t, takes: true }; } else this.drop(m);
    } else if (A.take === 2 && ask && p && left > .28 && d < 1.2 && q.state !== 'swing' && q.state !== 'dive' && m.plan && d < flat(q.pos, m.plan.at) - .15) { A.take = 0; this.drop(m); }
  }
  /** Where man k waits, on his own half. */
  place(k) {
    const t = k & 1, s = t ? -1 : 1, g = this.game, A = this.side[t], q = this.men[k ^ 2], man = !this.minds[k ^ 2], hz = s * q.pos.z, x = clamp(this.x, -2.2, 2.2); let column = A.column, front = A.front, plus = A.plus;
    if (g.flying && g.last !== t && A.take !== null && A.take !== k) { /* his partner has it: the half that leaves open is his */
      const p = this.minds[k ^ 2]?.plan || (man ? this.S.plan : null), P = p?.P || g.bird.tr.p, z = s * P.z; if (z > 3.6 && (P.y > 1.75 || !p)) return V(P.x * .35, 0, s * FRONT); if (z < 2.5) return V(P.x * .2, 0, s * BACK); return V(P.x > 0 ? -WIDE : WIDE, 0, s * MID);
    }
    if (man) { /* a person stands where he stands */
      if (column) { if (hz < 3.1) A.front = front = k ^ 2; else if (hz > 3.9) A.front = front = k; } else { if (Math.abs(q.pos.x) < .6 && (hz > 5 || hz < 2.3)) { column = true; front = hz < 3 ? k ^ 2 : k; } else if (Math.abs(q.pos.x) > .35) A.plus = plus = q.pos.x > 0 ? k ^ 2 : k; }
    }
    if (column) { if (k === front) return V(x * .4, 0, s * FRONT); let X = x * .26; if (man) { /* behind a person he stands to one side: he sees past him, and so does the camera */ const o = q.pos.x - X; if (!A.off || Math.abs(o) > .5) A.off = o > 0 ? -.6 : .6; X += A.off; } return V(X, 0, s * BACK); } const w = k === plus ? 1 : -1; return V(w * WIDE + x * .16, 0, s * (MID + (w * x > .3 ? .22 : -.12)));
  }
  /** Before the bots think, every step of a rally. */
  step() {
    const g = this.game; if (!g.flying || g.bird.served) { this.minds.forEach((b) => { if (b) b.post = null; }); return; }
    if (this.pend && (g.last === this.pend.t || g.bird.tr !== this.pend.tr)) this.pend = null; if (this.pend && g.t >= this.pend.at && !g.bird.fell) this.decide(); if (!this.pend && g.last === 1 && !g.bird.fell) this.share();
    this.minds.forEach((b, k) => { if (!b) return; const t = k & 1; b.post = this.place(k); const w = this.side[1 - t].take; b.other = this.men[w ?? (this.game.last === t ? 1 - t : b.other === this.men[3 - t] ? 3 - t : 1 - t)]; });
  }
  /** A person runs where he likes, but not through his partner: two bodies touch, and he slides off at the side he was going to. */
  bump(k) {
    const p = this.men[k], q = this.men[k ^ 2], I = p.input, x = p.pos.x - q.pos.x + (p.walk.vel.x - q.walk.vel.x) * .16, z = p.pos.z - q.pos.z + (p.walk.vel.z - q.walk.vel.z) * .16, l = Math.hypot(x, z), R = .95; if (l > R || l < .01) { if (l > R + .3) this.by = 0; return; }
    const ux = x / l, uz = z / l, w = smooth(R, .6, l), into = Math.max(0, -(I.mx * ux + I.mz * uz)), along = I.mz * ux - I.mx * uz; if (!this.by && into > .1) this.by = Math.abs(along) > .08 ? Math.sign(along) : 1;
    const out = into * w + .5 * smooth(.5, .3, l), side = (this.by || 0) * into * w; I.mx += ux * out - uz * side; I.mz += uz * out + ux * side; const m = Math.hypot(I.mx, I.mz); if (m > 1) { I.mx /= m; I.mz /= m; }
  }
  /** After they have thought: nobody runs into his partner. */
  apart() {
    const rest = !this.game.flying; this.minds.forEach((b, k) => {
      if (!b && !(rest && this.idles())) { this.bump(k); return; } /* the person's own man, when he walks back by himself */ const p = this.men[k], q = this.men[k ^ 2], I = p.input, man = !this.minds[k ^ 2], R = man ? 1.4 : rest ? 1.5 : 1.15, x = p.pos.x - q.pos.x + (p.walk.vel.x - q.walk.vel.x) * .22, z = p.pos.z - q.pos.z + (p.walk.vel.z - q.walk.vel.z) * .22 /* as they will stand in a moment */, l = Math.hypot(x, z); if (l > R || l < .01) return;
      const busy = (j) => { const m = this.minds[j], a = this.men[j].walk.action; return !!m?.plan && !m.plan.done && m.t0 + m.plan.t - this.game.t < .55 || !!a && (rest ? /^(stroke|dive|jump)$/.test(a.kind) : a.kind !== 'act'); }; if (busy(k)) return; /* he does not walk on into him; of two bots one goes round the other, by the right */ const ux = x / l, uz = z / l, into = -(I.mx * ux + I.mz * uz); if (into > 0) { const c = into * smooth(.95, .6, l); I.mx += ux * c; I.mz += uz * c; } if (!man && k > 1 && !busy(k ^ 2)) return; const w = smooth(R, .5, l), round = into > 0 ? .9 * w : 0; let mx = I.mx + ux * w * 1.2 - uz * round, mz = I.mz + uz * w * 1.2 + ux * round; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; } I.mx = mx; I.mz = mz; I.to = null; I.speed = Math.max(I.speed || 0, 2.4 * w);
    });
  }
}
