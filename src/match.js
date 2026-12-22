// The rally: shuttle, contacts, laws, score. Two players, one physics.
import * as T from 'three';
import { trace, at, aim, inCourt, clamp, mix, smooth, G, CORK, SIDE } from './flight.js';
import { demand } from './contact.js';
import { facing } from './swing.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), P3 = (p) => V(p.x, p.y, p.z);
export class Match {
  constructor({ players, racket, events, target = 21 }) { // players[0] on z > 0 (the viewer), players[1] on z < 0
    this.pl = players; this.rackets = [racket, racket]; this.on = events; this.target = target; this.t = 0; this.bird = null;
  }
  reset(server = 0) { this.score = [0, 0]; this.server = server; this.over = false; this.rally = 0; this.serve(); }
  /** Service court: +1 the server's right. */
  court(i) { return this.score[this.server] % 2 === 0 ? 1 : -1; }
  spot(i) { if (this.drill) return i === 0 ? V(0, 0, this.drill.wait ?? 3.4) : V(-.2, 0, -2.6); const s = i === 0 ? 1 : -1, c = this.court(); return i === this.server ? V(s * c * .75, 0, s * 2.55) : V(s * c * .95, 0, s * 3.45); } // his right is +x at z>0, -x at z<0
  serve() { this.state = 'serve'; this.since = this.t; this.last = null; this.count = 0; this.bird = { mode: 'hand' }; this.on.serve?.(this.server); }
  /** The shuttle's place in the server's left hand, and where the racket meets it once it is let go. */
  hand(i) { const p = this.pl[i], { f, r } = facing(p.input.yaw); return p.pos.clone().addScaledVector(f, .56).addScaledVector(r, .11 + .13 * p.sideW).setY(1.1); }
  launchServe(i, want, meet) { this.drop = { i, t: this.t + meet - .1, h: this.hand(i) }; }
  fly(pos, v, who) { const o = { x: pos.x, y: pos.y, z: pos.z, vx: v.x, vy: v.y, vz: v.z }; this.bird = { mode: 'fly', tr: trace(o), t0: this.t, p: o }; if (who !== undefined) { this.last = who; this.hitAt = this.t; this.count++; } }
  get flying() { return this.bird?.mode === 'fly'; }
  now() { const b = this.bird; return b.mode === 'fly' ? at(b.tr, this.t - b.t0) : b.p; }
  update(dt) {
    const t1 = this.t + dt, b = this.bird;
    if (b.mode === 'hand') {
      const h = this.drop?.h || this.hand(this.server); b.p = { x: h.x, y: h.y, z: h.z, vx: 0, vy: -1, vz: 0 }; this.pl[this.server].serveHand = h.clone().addScaledVector(V(0, 1, 0), .06);
      if (this.drop && t1 >= this.drop.t) { this.bird = { mode: 'fly', tr: trace({ x: h.x, y: h.y, z: h.z, vx: 0, vy: -.02, vz: 0 }), t0: this.t, p: b.p, served: true }; this.drop = null; }
      this.t = t1; return;
    }
    if (b.mode === 'dead') { this.t = t1; if (t1 - this.deadAt > (this.drill ? 1.1 : 2.3) && !this.over) this.serve(); return; }
    const n = Math.max(1, Math.ceil(dt * 480)), h = dt / n;
    for (let k = 0; k < n; k++) {
      const B = this.bird, a = at(B.tr, this.t - B.t0), c = at(B.tr, this.t - B.t0 + h), p0 = P3(a), p1 = P3(c);
      for (let i = 0; i < 2; i++) {
        const p = this.pl[i]; if (p.state === 'wind' || (this.last === i && this.t - this.hitAt < .4) || (B.served && (i !== this.server || p.t < p.meet - .012))) continue; // the shuttle is let fall clear of the racket coming down
        if (p0.distanceToSquared(p.club.g) > 4) continue;
        const hit = this.rackets[i].sweep(p.at(k / n), p.at((k + 1) / n), p0, p1, h, V(a.vx, a.vy, a.vz));
        if (hit) { this.t += h; this.fly(hit.pos, hit.out, i); p.lastHit = this.t; this.bird.from = hit.incoming; this.pl[i].serveHand = null; this.on.hit?.(i, hit, this.bird.tr); return this.t = Math.max(this.t, t1 - 1e-9); }
      }
      this.t += h;
      if (this.t - B.t0 >= B.tr.time) { this.land(B); return; }
    }
    if (this.last !== null) this.pl[this.server].serveHand = null;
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
    if (this.last === null) { w = 1 - this.server; why = 'miss-serve'; }
    else if (B.fell || side === this.last) { w = 1 - this.last; why = 'net'; }
    else { const c = this.court(), first = this.count === 1, s = this.last === 0 ? -1 : 1, box = first ? s * c : null; const good = inCourt(p, s, box); w = good ? this.last : 1 - this.last; why = good ? 'in' : 'out'; }
    this.bird = { mode: 'dead', p: { ...p, y: CORK } }; this.deadAt = this.t; this.state = 'point'; this.score[w]++; const a = this.score[w], o = this.score[1 - w]; this.server = w; this.pl.forEach((q) => q.serveHand = null); this.drop = null;
    if ((a >= this.target && a - o >= 2) || a >= this.target + 9) this.over = true;
    this.on.point?.(w, why, this.count);
  }
}
/** Feeds for practice: where they come down (metres from the net, on the learner's side) and how steeply they leave. */
export const FEEDS = { high: { z: [4.6, 5.7], x: 1.5, el: [1.0, 1.12], wait: 4.2 }, mid: { z: [3.9, 5.2], x: 1.5, el: [.42, .52], wait: 3.6 }, net: { z: [1.3, 2.0], x: 1.6, el: [.62, .75], wait: 2.6 } };
export function feed(kind, p, rnd = Math.random) {
  const k = kind === 'mix' ? ['high', 'mid', 'net'][Math.floor(rnd() * 3)] : kind, F = FEEDS[k], u = (a) => mix(a[0], a[1], rnd()), tz = u(F.z), tx = (rnd() * 2 - 1) * F.x; let el = u(F.el);
  for (let i = 0; i < 14; i++) { const v = aim(p, tx, tz, el); if (v && trace({ ...p, ...v }, .01, false).end === 'floor') return demand(V(0, -1.4, 0), V(v.vx, v.vy, v.vz)); el += .05; }
  return demand(V(0, -1.4, 0), V(0, 8, 7));
}
/** A legal service from p, high or short: the launch, as the racket face and speed that give it. */
export function service(p, side, court, force, bias = 0, pick = null) {
  const tz = -side * (pick?.z ?? mix(2.7, 6.1, Math.pow(force, .8))), tx = clamp(pick ? -side * court * pick.x : -side * court * 1.15 + bias, -SIDE + .2, SIDE - .2); let el = pick?.el ?? mix(.5, .95, force);
  for (let i = 0; i < 16; i++) { const v = aim(p, tx, tz, el); if (v) { const t = trace({ ...p, ...v }, .01, false); if (t.end === 'floor' && (t.over ?? 1) > .17) return demand(V(0, -1.4, 0), V(v.vx, v.vy, v.vz)); } el += .04; }
  return demand(V(0, -1.4, 0), V(0, 7, -side * 7));
}
