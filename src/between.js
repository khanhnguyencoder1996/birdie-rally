// Between the rallies, and the moment before each hit: joy and regret, the walk back to one's place, a rest, the small hop as the other hits.
import { clamp } from './flight.js';
const pick = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length)];
export class Manner {
  constructor(p, db, rnd = Math.random) { this.p = p; this.rnd = rnd; this.kind = {}; for (const t of db.takes) if (t.tag === 'act') (this.kind[t.kind] ||= []).push(t); this.last = null; this.since = 0; }
  play(kind, o = {}) { const L = this.kind[kind], W = this.p.walk; if (!L?.length || W.action || this.p.state === 'swing') return false; let t = pick(L, this.rnd); if (t === this.last && L.length > 1) t = pick(L.filter((x) => x !== t), this.rnd); this.last = t; this.now = kind; const hop = kind === 'hop'; if (!hop) this.p.lend?.(); W.act(t, { from: t.from ?? 0, end: t.end ?? t.n - 2, ...(hop ? { rate: 1.35 } : {}), ...o }); W.action.play = W.action.hop = hop; /* the hop is the legs' alone: the racket stays up */ return true; }
  /** The rally is over. won: this player's point; long: how many hits it had; over: the match with it. */
  point(won, long, over) { const R = this.rnd(); this.todo = over ? { kind: won ? 'win' : 'lose', at: .45 } : won ? (R < .3 + .06 * long ? { kind: 'cheer', at: .3 } : null) : (R < .25 + .05 * long ? { kind: 'sad', at: .35 } : null); this.since = 0; this.rest = 1.2 + 2 * this.rnd(); }
  /** One step while no rally is on. to: the place to be. Returns whether he stands there. */
  idle(dt, to, hurry = false, set = false) {
    const p = this.p, I = p.input, W = p.walk; this.since += dt; if (this.todo && this.since > this.todo.at) { const k = this.todo.kind; this.todo = null; this.play(k, { stay: true }); }
    const x = to.x - p.pos.x, z = to.z - p.pos.z, l = Math.hypot(x, z), rests = this.now === 'rest' || this.now === 'wipe', act0 = W.action?.kind === 'act', acting = act0 && !(rests && (set || l > .3)); if (act0 && !acting) W.action.quit = true; I.easy = !hurry && (l > .45 || this.strolling) && this.since > .25; this.strolling = I.easy && l > .16;
    if (acting && hurry) W.action.quit = true; if (l > .08 && !(acting && !hurry) && this.since > .25) { const v = hurry ? 2.6 : clamp(l * 1.6, .25, 1.3); I.speed = v; const q = Math.min(1, l * 3) / l; I.mx = x * q; I.mz = z * q; I.to = to; } else I.mx = I.mz = 0;
    // in his place with time left: he stands easy, or wipes his forehead; as the service is set up he goes down into his stance
    this.still = l < .22 && !W.action && !set && !hurry && !this.todo ? (this.still || 0) + dt : 0; if (this.still > .3) { this.play(this.rnd() < .22 ? 'wipe' : 'rest', { stay: true }); this.still = -1; }
    return l < .22 && (!acting || this.now === 'rest') && !this.todo;
  }
  /** The other is about to hit (left seconds from now): a light hop that lands as the shuttle leaves. */
  split(left, busy) { if (busy || this.hopped || left > .3 || left < .12) { if (left > .34 || left < 0) this.hopped = false; return; } this.hopped = true; const v = Math.hypot(this.p.walk.vel.x, this.p.walk.vel.z); if (v < 2 && (this.p.state === 'ready' || this.p.state === 'recover' && this.p.t > .15)) this.play('hop'); }
}
