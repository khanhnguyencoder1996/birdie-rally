// The rally: shuttle, contacts, laws, score. Two players, one physics.
import * as T from 'three';
import { trace, at, aim, inCourt, clamp, mix, smooth, G, CORK, SIDE, DEEP } from './flight.js';
import { demand } from './contact.js';
import { facing } from './swing.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), P3 = (p) => V(p.x, p.y, p.z);
/** The two services: where the shuttle is held (to the server's right, ahead, up) and how long it falls before the strings are there. */
/** A hit counts where the strings one sees are this near to it, m: the picture of the shuttle makes up .25 (main.js, aside), the strings themselves reach .13. */
const ASTRAY = .1, DIVE_ASTRAY = .12;
export const SERVE = { fs: { r: .22, f: .9, y: 1.2, fall: .365 } /* met low and well ahead, at the height of the thigh, so that the arm swings long */, bs: { r: -.2, f: .7, y: .95, fall: .09 } /* where the performance has its strings, or the arm is folded up for it */, plain: { r: 0, f: .56, y: 1.1, fall: .1 } };
export class Match {
  /** players: [the viewer, his opponent], and in doubles the partner of each behind them: 0 and 2 on z > 0, 1 and 3 on z < 0. The list may grow or shrink before a reset.
   *  score, server, last are sides (0, 1); giver, taker, by are players. */
  constructor({ players, racket, events, target = 21 }) {
    this.pl = players; this.rackets = [racket, racket, racket, racket]; this.order = null; this.on = events; this.target = target; this.t = 0; this.bird = null;
  }
  reset(server = 0) { this.score = [0, 0]; this.sets = [0, 0]; this.past = []; this.break = false; this.server = server; this.over = false; this.rally = 0; this.order = this.pl.length > 2 ? [[0, 2], [1, 3]] : null; this.serve(); }
  /** Doubles: each pair keeps its two service courts, [right, left], and changes them only with a point won on its own service. */
  at(side, court) { return this.order ? this.order[side][court > 0 ? 0 : 1] : side; }
  /** Who serves, and who has to take it: the one standing across from him. */
  get giver() { return this.at(this.server, this.court()); }
  get taker() { return this.at(1 - this.server, this.court()); }
  /** One more point and somebody has the set, or the match: [who, whole match]. */
  get brink() { for (const w of [0, 1]) { const a = this.score[w] + 1, o = this.score[1 - w]; if ((a >= this.target && a - o >= 2) || a >= this.target + 9) return [w, this.sets[w] + 1 >= (this.need || 1)]; } return null; }
  /** Service court: +1 the server's right. */
  court(i) { return this.score[this.server] % 2 === 0 ? 1 : -1; }
  spot(i) { if (this.drill) return i === 0 ? V(0, 0, this.drill.wait ?? 3.4) : V(-.2, 0, -2.6); const s = i & 1 ? -1 : 1, c = this.court(); if (this.order) return i === this.giver ? V(s * c * .62, 0, s * 2.74) : i === this.taker ? V(s * c * 1.2, 0, s * 3.2) : (i & 1) === this.server ? V(-s * c * .42, 0, s * 4.9) : V(-s * c * 1.0, 0, s * 4.7); return i === this.server ? V(s * c * .75, 0, s * 2.78) : V(s * c * .95, 0, s * 3.45); } // his right is +x at z>0, -x at z<0
  serve() { if (this.break) { this.break = false; this.score = [0, 0]; } this.state = 'serve'; this.since = this.t; this.last = null; this.count = 0; this.bird = { mode: 'hand' }; this.on.serve?.(this.server); }
  /** The shuttle's place in the server's left hand, and where the racket meets it once it is let go. */
  hand(i) { const p = this.pl[i], { f, r } = facing(p.input.yaw); const s = SERVE[p.serveAs] || SERVE.plain; return p.pos.clone().addScaledVector(f, s.f).addScaledVector(r, s === SERVE.plain ? .11 + .13 * p.sideW : s.r).setY(s.y); }
  /** How far from that place he holds it until he gives it (Player.server): nothing is left of it when it falls. */
  near(i) { const p = this.pl[i], n = p.near8, { f, r } = facing(p.input.yaw); return n ? V().addScaledVector(r, n.x).addScaledVector(f, n.z).setY(n.y) : V(); }
  /** Where the strings meet it: it has fallen a little by then. */
  met(i) { const h = this.drop?.h.clone() || this.hand(i), a = (SERVE[this.pl[i].serveAs] || SERVE.plain).fall; return h.setY(h.y - 4.7 * a * a); }
  launchServe(i, want, meet) { this.pl[i].gives8 = meet - (SERVE[this.pl[i].serveAs] || SERVE.plain).fall; this.drop = { i, t: this.t + meet - (SERVE[this.pl[i].serveAs] || SERVE.plain).fall, h: this.hand(i) }; }
  fly(pos, v, who) { const o = { x: pos.x, y: pos.y, z: pos.z, vx: v.x, vy: v.y, vz: v.z }; if (this.far) for (const k in o) o[k] = Math.round(o[k] * 1e5) / 1e5; /* over the line both reckon with the same figures: src/pvp.js */ this.bird = { mode: 'fly', tr: trace(o), t0: this.t, p: o }; if (who !== undefined) { this.last = who & 1; this.by = who; this.hitAt = this.t; this.count++; } }
  get flying() { return this.bird?.mode === 'fly'; }
  now() { const b = this.bird; return b.mode === 'fly' ? at(b.tr, this.t - b.t0) : b.p; }
  update(dt) {
    const t1 = this.t + dt, b = this.bird;
    if (b.mode === 'hand' && this.far && this.server) { b.p = this.far.held(); this.t = t1; return; } // in the friend's hand: as he has it
    if (b.mode === 'hand') {
      const g = this.giver, h0 = this.drop?.h || this.hand(g), h = h0.clone().add(this.near(g)); const tp = !this.drop && this.pl[g].tipAt, e = tp ? smooth(.6, 1, this.pl[g].handW) : 1; b.p = tp ? { x: mix(tp.x, h.x, e), y: mix(tp.y, h.y, e), z: mix(tp.z, h.z, e), vx: 0, vy: -1, vz: 0 } : { x: h.x, y: h.y, z: h.z, vx: 0, vy: -1, vz: 0 }; this.pl[g].serveHand = !this.drop && this.pl[g].walk?.action?.kind === 'trip' ? null /* on his way the arm swings, the shuttle is in his pocket */ : h.clone().addScaledVector(V(0, 1, 0), .06);
      if (this.drop && t1 >= this.drop.t) { this.bird = { mode: 'fly', tr: trace({ x: h0.x, y: h0.y, z: h0.z, vx: 0, vy: -.02, vz: 0 }), t0: this.drop.t /* the moment itself, not the frame it lies in: on a forehand service that made up to four centimetres */, p: b.p, served: true }; this.drop = null; this.pl[g].serveHand = null; /* let go: the hand sinks on its own */ }
      this.t = t1; return;
    }
    if (b.mode === 'dead') { this.t = t1; if (!b.waits && !this.over && (this.drill || !this.on.ready ? t1 - this.deadAt > (this.drill ? 1.1 : 2.3) : this.on.ready())) this.serve(); return; }
    const n = Math.max(1, Math.ceil(dt * 480)), h = dt / n;
    for (let k = 0; k < n; k++) {
      const B = this.bird, a = at(B.tr, this.t - B.t0), c = at(B.tr, this.t - B.t0 + h), p0 = P3(a), p1 = P3(c);
      for (let i = 0; i < this.pl.length; i++) {
        const p = this.pl[i]; if (this.far && (i || !this.far.plays(B)) || p.state === 'wind' || p.state === 'dive' && Math.abs(p.t - p.meet) > .06 || (p.state === 'swing' && p.walk.action?.kind === 'stroke' && Math.abs(p.t - p.meet) > .1) || (this.order ? this.last === (i & 1) || this.count === 1 && i !== this.taker /* a service is the receiver's alone, and nobody touches his partner's shuttle */ : this.last === i && this.t - this.hitAt < .4) || (B.served && (i !== this.giver || p.t < p.meet - .012))) continue; // the shuttle is let fall clear of the racket coming down
        if (p0.distanceToSquared(p.club.g) > 4) continue;
        const hit = this.rackets[i].sweep(p.at(k / n), p.at((k + 1) / n), p0, p1, h, V(a.vx, a.vy, a.vz));
        if (hit && p.astray && p.astray((k + 1) / n) > (p.state === 'dive' ? DIVE_ASTRAY : ASTRAY)) { p.report9 = (p.report9 || 0) + 1; continue; } // the arm did not get there: a miss, as one sees it
        if (hit) { if (hit.approach > 44) { hit.out.sub(hit.incoming).multiplyScalar(44 / hit.approach).add(hit.incoming); hit.approach = 44; } /* no arm swings faster */ this.t += h; this.fly(hit.pos, hit.out, i); p.lastHit = this.t; p.outV = hit.out.length(); p.outUp = hit.out.y / Math.max(1, p.outV); this.bird.from = hit.incoming; this.pl[i].serveHand = null; this.on.hit?.(i, hit, this.bird.tr); return this.t = Math.max(this.t, t1 - 1e-9); }
      }
      this.t += h;
      if (this.t - B.t0 >= B.tr.time) { this.land(B); return; }
    }
    if (this.last !== null) for (const p of this.pl) p.serveHand = p.serveAs = null;
  }
  land(B) {
    const p = B.tr.p, net = B.tr.end === 'net'; let w, why;
    if (net && !B.fell) { // off the net and down on the hitter's side
      const v = B.tr.path[B.tr.path.length - 1], s = Math.sign(-v.vz) || 1; this.on.net?.(p); this.bird = { mode: 'fly', fell: true, tr: trace({ x: p.x, y: p.y, z: s * .06, vx: v.vx * .12, vy: Math.min(0, v.vy) * .15, vz: -v.vz * .05 }), t0: this.t, p }; return;
    }
    const side = p.z > 0 ? 0 : 1; this.on.floor?.(p);
    if (this.drill) { // no score: what became of the learner's own shot
      const hit = this.last === 0, r = !hit ? 'miss' : B.fell || side === 0 ? 'net' : inCourt(p, -1) ? 'in' : 'out'; this.bird = { mode: 'dead', p: { ...p, y: CORK } }; this.deadAt = this.t; this.state = 'point'; this.server = 1; this.pl.forEach((q) => q.serveHand = null); this.drop = null; this.on.drill?.(r, p); return;
    }
    if (this.far?.settles(B, side)) return;
    if (this.last === null) { w = 1 - this.server; why = 'miss-serve'; }
    else if (B.fell || side === this.last) { w = 1 - this.last; why = 'net'; }
    else { const c = this.court(), first = this.count === 1, s = this.last === 0 ? -1 : 1, box = first ? s * c : null; const good = inCourt(p, s, box); w = good ? this.last : 1 - this.last; why = good ? 'in' : 'out'; }
    this.give(w, why, p);
  }
  /** The rally is w's: the shuttle lies at p. */
  give(w, why, p) {
    this.bird = { mode: 'dead', p: { ...p, y: CORK } }; this.deadAt = this.t; this.state = 'point'; this.score[w]++; if (this.order && w === this.server) this.order[w].reverse(); const a = this.score[w], o = this.score[1 - w]; this.server = w; this.pl.forEach((q) => q.serveHand = null); this.drop = null;
    if ((a >= this.target && a - o >= 2) || a >= this.target + 9) { this.sets[w]++; this.past.push([...this.score]); if (this.sets[w] >= (this.need || 1)) this.over = true; else this.break = true; }
    this.on.point?.(w, why, this.count);
  }
}
/** Feeds for practice: where they come down (metres from the net, on the learner's side) and how steeply they leave. */
export const FEEDS = { high: { z: [4.6, 5.7], x: 1.5, el: [1.0, 1.12], wait: 4.2 }, mid: { z: [3.9, 5.2], x: 1.5, el: [.42, .52], wait: 3.6 }, net: { z: [1.3, 2.0], x: 1.6, el: [.62, .75], wait: 2.6 } };
export function feed(kind, p, rnd = Math.random) {
  const k = kind === 'mix' ? ['high', 'mid', 'net'][Math.floor(rnd() * 3)] : kind, F = FEEDS[k], u = (a) => mix(a[0], a[1], rnd()), tz = u(F.z), tx = (rnd() * 2 - 1) * F.x; let el = u(F.el);
  for (let i = 0; i < 14; i++) { const v = aim(p, tx, tz, el), t = v && trace({ ...p, ...v }, .01, false); if (t && t.end === 'floor' && (t.over ?? 1) > .38) return demand(V(0, -1.4, 0), V(v.vx, v.vy, v.vz)); el += .05; }
  return demand(V(0, -1.4, 0), V(0, 8, 7));
}
/** A legal service from p, high or short: the launch, as the racket face and speed that give it. */
export function service(p, side, court, force, bias = 0, pick = null, fall = .15, flat = false) { // flat: the backhand service, a push or a flick: as long as the arm can send it, and lower
  const drop = V(0, -9.4 * fall, 0); // how fast it falls onto the strings
  const tz = -side * Math.min(DEEP - .3, pick?.z ?? mix(2.7, flat ? 5.8 : 6.1, Math.pow(force, .8))), tx = clamp(pick ? -side * court * pick.x : -side * court * clamp(1.15 - side * court * bias, .72, 1.85) /* the pointer chooses the place inside the box, not a fault */, -SIDE + .2, SIDE - .2); let el = pick?.el ?? mix(.5, flat ? .68 : .95, force);
  for (let i = 0; i < 16; i++) { const v = aim(p, tx, tz, el); if (v) { const t = trace({ ...p, ...v }, .01, false); if (t.end === 'floor' && (t.over ?? 1) > .17) return demand(drop, V(v.vx, v.vy, v.vz)); } el += .04; }
  return demand(drop, V(0, 7, -side * 7));
}
