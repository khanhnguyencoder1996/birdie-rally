// A player: where the feet go, where the racket is pointed, when the button is held and let go.
import * as T from 'three';
import { clamp, mix, smooth } from './flight.js';
import { Walker } from './matcher.js';
import * as SW from './swing.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), Q = () => new T.Quaternion();
export const FULL = .8;                       // seconds of holding for full force
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const ease = (x, g, k, dt) => x + (g - x) * (1 - Math.exp(-k * dt));

export class Player {
  constructor(actor, db, x, z, yaw) {
    db.actions(['Spine1', 'Spine2', 'Chest', 'Neck1'].map((n) => actor.t[actor.i[n]]));
    this.actor = actor; this.walk = new Walker(db, x, z, yaw); this.db = db; this.low = 0; this.up = 0;
    this.input = { mx: 0, mz: 0, speed: 3, yaw, target: V(x, 1.3, z).add(SW.facing(yaw).f), ray: null, roll: 0, jump: false, look: null };
    this.state = 'ready'; this.t = 0; this.hold = 0; this.p = 0; this.side = 1; this.sideW = 1; this.want = null; this.nudge = 0; this.idle = 1; this.alert = false;
    this.body = { twist: 0, lean: 0, side: 0, drop: 0, air: 0 }; this.airV = 0; this.free = { w: 0, to: V() }; this.P = null;
    this.S = V(x, 1.28, z); this.club = null; this.prev = null; this.shape = null; this.hits = []; this.lastHit = -9; this.clock = 0;
    this.update(1 / 60); this.update(1 / 60);
  }
  get pos() { return this.walk.pos; }
  get charge() { return this.state === 'wind' ? clamp(this.hold / FULL, 0, 1) : 0; }
  press() { if (this.state === 'swing' && this.t < this.shape.time + .16) return false; this.state = 'wind'; this.hold = 0; this.from = this.club; this.want = null; this.nudge = 0; return true; }
  /** The other face while the racket is drawn back: it turns over there, the force stays. */
  turn(face) { if (this.side !== face && this.state === 'wind') this.flip = { from: this.club, t: 0 }; this.side = this.fixedSide = face; }
  /** Let the racket go. want: { n, v } from a hitter who has chosen; time: seconds to the meeting, near the stroke's own. */
  release(want = null, time = 0, force = null) {
    if (this.state !== 'wind') return null;
    this.p = force ?? clamp(this.hold / FULL, 0, 1); this.want = want; this.state = 'swing'; this.t = 0; this.from = this.club; this.shape = this.strokeFor(this.p, time); this.w0 = this.shape.w;
    this.meet = time || this.shape.time; this.leave = this.from; return this.shape;
  }
  cancel() { if (this.state !== 'ready') { this.state = 'recover'; this.t = 0; this.from = this.club; } }
  /** The place of the strings' middle: on the player's line of sight, at the arm's reach. */
  place(idle, p = .3) {
    const i = this.input, S = this.S, yaw = this.strokeYaw(), ray = i.ray, o = ray ? ray.o.clone().sub(S) : null, d = ray?.d; let P = this.P ? this.P.clone().sub(S) : SW.facing(yaw).f.clone();
    const far = ray ? 1e9 : i.target.distanceTo(S); if (!ray) P = i.target.clone().sub(S);
    for (let k = 0; k < 4; k++) {
      const c = SW.read(P.clone().add(S), S, yaw, this.side), { K } = SW.lay(c, P.y + S.y, p, idle, this.want?.n), R = SW.reach(c, K, !ray || !!i.lead);
      if (!ray) { P.setLength(clamp(far, .3, R)); continue; }
      if (i.lead) { P = i.lead.clone().sub(S); P.setLength(clamp(P.length(), .3, R + .07)); continue; }
      if (i.meetAt) { const x = i.meetAt.clone().sub(S), al = Math.max(.12, x.clone().sub(o).dot(d)), N = o.clone().addScaledVector(d, al), e = x.sub(N), h = i.help || 0; N.addScaledVector(e, Math.min(1, h / Math.max(1e-5, e.length()))); P = N.setLength(clamp(N.length(), .3, R + .07)); continue; }
      const b = o.dot(d), q = b * b - o.lengthSq() + R * R; const N = q > 0 ? o.clone().addScaledVector(d, -b + Math.sqrt(q)) : o.clone().addScaledVector(d, Math.max(-b, .1)).setLength(R); P = k ? P.lerp(N, .7) : N;
    }
    P.add(S); if (P.y < .1) P.y = .1; return P;
  }
  /** How far from the shoulder the arm meets something at X (idle hands ready), and how far X is. */
  arm(X, p = .5) { const S = V().copy(this.S); S.up = this.S.up; const c = SW.read(X, S, this.strokeYaw(), this.side); return { R: SW.reach(c, SW.lay(c, X.y, p).K, true), d: c.R, z: c.d.dot(c.f) }; }
  /** Which face suits a shuttle at X: +1 the inside, -1 the outside, by the same rule as hands left to themselves. was: the last answer, kept near the edge. */
  suits(X, was = 0) { const ff = SW.facing(this.strokeYaw()), c = SW.read(X, V().copy(this.S).addScaledVector(ff.r, -.17), this.strokeYaw(), 1), edge = mix(.42 * (1 - c.low * .5), -1, c.high), across = mix(c.az, c.d.dot(c.r) * c.R / .3, c.high); return across < edge - .1 * was ? -1 : 1; }
  /** How far the racket shoulder will have moved in t seconds; k: how much of the present run still counts. */
  ahead(t, k = .6) { return this.walk.ahead(t, V()) || this.walk.vel.clone().multiplyScalar(t * k); }
  /** A shuttle at X in t seconds that running will not reach: the long step that does. Returns whether it began. */
  stretch(X, t, along = null, fit = .45) {
    const W = this.walk; if (W.action || t < .16 || t > .62 || X.y > 1.35 || X.y < .1) return false;
    const S = this.S, y = 1.0, d = V(X.x - S.x, 0, X.z - S.z), l = d.length(); if (l < .5) return false; d.divideScalar(l);
    const arm = Math.sqrt(Math.max(.2, .84 * .84 - (X.y - y) ** 2)), run = Math.max(0, W.vel.dot(d)), need = l - arm; if (X.y > 1.1 ? need - run * t * .9 < .08 : need < .34 || (t > .46 && need - run * t * .9 < .08)) return false; // a low shuttle is always taken out of a long step, as players do
    if (along && along.dot(d) < fit) return false;
    const nk = this.neck, has = (nk.x - W.pos.x) * d.x + (nk.z - W.pos.z) * d.z, dist = need, p = W.plan(d.x, d.z, dist, t, has); if (!p) return false;
    W.lunge(p, d.x, d.z, mix(.72, 1, smooth(1.1, .4, X.y)) * mix(.75, 1, smooth(.4, .9, p.k))); this.lunged = { p, dist, t }; return true;
  }
  /** The stroke for the place where the shuttle will be met, not for where the racket waits: arm and shaft lie otherwise there, and the same turn of the arm is another speed. */
  strokeFor(p, time) {
    const L = this.input.lead; if (!L) return this.strokeAt(p); const P0 = this.P, cr = this.S.wrong, X = L.clone().sub(this.ahead(time || .135)), S = V().copy(this.S);
    this.S.wrong = this.sides(X); S.up = this.S.up; this.P = X; const st = this.strokeAt(p); this.P = P0; this.S.wrong = cr; return st;
  }
  /** How far each face is on its wrong side, and out in front, for something at X: [outside, inside, front outside, front inside]. */
  sides(X) { const bare = V().copy(this.S), y = this.strokeYaw(), c = [-1, 1].map((s) => SW.read(X, bare, y, s)); return [c[0].cross, c[1].cross, ...c.map((q) => q.front / Math.max(.02, (1 - q.high) * (1 - q.low))), clamp(c[1].az, -1.5, 1.5)]; }
  strokeAt(p) { this.S.vin = this.input.vin; this.S.aim = this.input.aim; this.S.aid = Math.min(1, 2 * (this.input.help ?? .5)); return SW.stroke(this.P, this.S, this.strokeYaw(), this.side, p, this.input.roll, this.want); }
  strokeYaw() { return this.aimYaw ?? this.walk.yaw; }
  /** Racket pose for time t of the present state; s: share of this frame (0..1) between the last and the present inputs. */
  racket(t, st, ready) {
    if (this.state === 'ready') return ready;
    if (this.state === 'wind') { const w = smooth(0, mix(.3, .2, st.high), t), a = SW.loaded(st), L = SW.along(st, a * (1 - .0)); const G = blend(this.from && t < .05 ? blend(this.from, ready, smooth(0, .05, t)) : ready, L, w); return this.flip ? over(this.flip.from, G, smooth(0, .2, this.flip.t), st.f, true) : G; }
    if (this.state === 'swing') { const L = SW.along(st, SW.angle(st, t, this.meet)); const w = smooth(0, this.meet * .55, t); return w < 1 ? blend(this.leave, L, w) : L; }
    return blend(this.from, ready, smooth(0, .42, t));
  }
  update(dt) {
    this.prev = this.club; this.clock += dt; const I = this.input, W = this.walk, st0 = this.state;
    // feet
    const slow = this.state === 'swing' ? .55 : this.state === 'wind' ? .9 : 1, l = Math.hypot(I.mx, I.mz) || 1, m = Math.min(1, l);
    W.goal.vx = I.mx / l * m * I.speed * slow; W.goal.vz = I.mz / l * m * I.speed * slow;
    this.aimYaw = this.aimYaw === undefined ? I.yaw : this.aimYaw + wrap(I.yaw - this.aimYaw) * (1 - Math.exp(-dt * 7));
    W.goal.yaw = I.yaw + (this.stance || 0);
    W.update(dt);
    const a = this.actor, n = a.i.Neck1, ff = SW.facing(this.strokeYaw());
    // where the racket shoulder is when the trunk has come round
    const base = this.neck ? this.neck : V(W.pos.x, 1.33, W.pos.z); this.S.copy(base).addScaledVector(ff.r, .17).addScaledVector(ff.f, .07); this.S.y -= .035;
    // how far each face is on its wrong side is read off the direction alone and comes on in time: read off the place itself, hold and place would chase each other
    { const S = this.S, X = I.ray ? (I.lead ? I.lead : onSphere(I.ray, S, .6)) : I.target, k = this.cr && this.state !== 'swing' ? 1 - Math.exp(-dt * 12) : 1, w = this.sides(X); this.cr = this.cr ? this.cr.map((v, i) => v + (w[i] - v) * k) : w; S.wrong = this.cr; }
    // side: forehand or backhand, by the place in front of the body
    const probe = this.place(this.idle), c = SW.read(probe, V().copy(this.S).addScaledVector(ff.r, -.17), this.strokeYaw(), this.side), edge = mix(.42 * (1 - c.low * .5), -1, c.high), across = mix(c.az, c.d.dot(c.r) * c.R / .3, c.high);
    if (this.state !== 'swing') { if (!this.fixedSide) { if (across < edge - .1) this.side = -1; else if (across > edge + .1) this.side = 1; } else this.side = this.fixedSide; }
    const was = this.sideW; this.sideW += clamp(this.side - this.sideW, -dt * 9, dt * 9);
    // place
    if (this.flip && ((this.flip.t += dt) > .2 || this.state !== 'wind')) this.flip = null;
    if (this.state === 'wind') this.hold += dt; else this.t += dt;
    const p = this.state === 'wind' ? clamp(this.hold / FULL, 0, 1) : this.state === 'swing' ? this.p : .3;
    const frozen = this.state === 'swing' && this.t > this.meet, calm = this.state === 'ready' || this.state === 'recover', P = this.place(calm ? this.idle : 0, p);
    if (!this.P) this.P = P; else if (!frozen) { const d = P.clone().sub(this.P), max = 13 * dt; if (d.length() > max) d.setLength(max); this.P.add(d); } else this.P.addScaledVector(W.vel, dt);
    let st = this.state === 'swing' && frozen ? this.shape : this.strokeAt(p);
    if (this.state === 'swing' && !frozen) { /* the place moves on while the racket comes: the turn of the arm follows it, so the strings still arrive with the force that was held */ this.w0 ??= this.shape.w; st.arc = this.shape.arc; st.w = clamp(st.w, this.w0 * .6, this.w0 * 1.6); st.follow = this.shape.follow; st.time = this.shape.time; this.shape = st; }
    const sh = a.X[a.i.RightArm]; if (sh.lengthSq()) { const k = this.state === 'swing' ? 1 : 1 - Math.exp(-dt * 20); (st.lag = (this.lag ||= V())).lerp(V().copy(sh).sub(this.S), k); }
    if (this.state !== 'swing') this.shape = st;
    if (frozen) { const d = W.vel.clone().multiplyScalar(dt); st.pivot.add(d); st.S.add(d); }
    this.idle = ease(this.idle, this.state === 'wind' || this.state === 'swing' || this.alert ? 0 : 1, 9, dt); const rs = SW.stroke(this.P, this.S, this.strokeYaw(), this.side, .3, I.roll, null, this.idle), rest = this.readyPose(rs);
    const pose = this.racket(this.state === 'wind' ? this.hold : this.t, st, rest);
    // drawn back, the racket goes with the shoulder as it is; it comes onto the swing's own way by the meeting
    const angle = this.state === 'swing' ? SW.angle(st, this.t, this.meet) : this.state === 'wind' ? SW.loaded(st) * smooth(0, .3, this.hold) : 0;
    this.track(dt, st, rest);
    // trunk
    const B = this.body, act = this.state === 'swing' ? 1 : this.state === 'wind' ? smooth(0, .25, this.hold) : 0, back = clamp(-angle / 2.2, 0, 1), thru = clamp(angle / 1.6, 0, 1), sd = this.side;
    const low = c.low, high = c.high, wide = Math.abs(c.az);
    let twist = sd > 0 ? mix(.22, 0, front(c)) * act + act * (mix(.5, .95, high) * back - mix(.45, .75, high) * thru) : act * (-.55 * back - .22 + .4 * thru);
    let lean = .1 + .42 * smooth(1.05, .3, this.P.y) + act * high * (-.18 * back + .34 * thru), side = sd > 0 ? act * (high * -.2 + (1 - high) * .16 * smooth(.5, 1.2, wide)) : act * -.1;
    if (sd < 0) twist += .55 * c.cross * smooth(.1, .8, c.az) * act; // the outside face far on the right: the trunk comes round to it
    twist -= .34 * c.front * act; lean += .16 * c.front * act; // a place in front is reached with the shoulder too
    this.S.up = this.up; const LA = W.action?.kind === 'lunge', JA = W.action?.kind === 'jump'; this.low = ease(this.low, LA ? 1 : 0, LA ? 14 : 7, dt); this.up = ease(this.up, JA ? 1 : 0, 14, dt); lean *= 1 - .75 * this.low; lean -= .1 * this.up * act * high * back;
    twist = clamp(twist + clamp(wrap(W.yaw - this.strokeYaw()), -1, 1) * act * (this.state === 'swing' ? smooth(0, this.meet, this.t) : 0), -1.1, 1.1);
    const drop = (.27 * smooth(1.0, .25, this.P.y) + act * mix(.03, this.state === 'swing' ? -.1 : -.05, high)) * (1 - this.low) * (1 - this.up);
    const k = this.state === 'swing' ? 40 : 10; B.twist = ease(B.twist, twist, k, dt); B.lean = ease(B.lean, lean, k * .6, dt); B.side = ease(B.side, side, k * .6, dt); B.drop = ease(B.drop, drop, this.state === 'swing' ? 22 : 8, dt);
    this.stance = ease(this.stance || 0, this.state === 'wind' && high > .4 && sd > 0 ? -.75 * smooth(.1, .5, this.hold) : 0, this.state === 'wind' ? 6 : 16, dt); // side-on to load an overhead (a turn to his right is a smaller yaw)
    // jump
    if (I.jump && !W.action) { const J = this.db.jumps, k = this.jumpN = ((this.jumpN ?? -1) + 1) % J.length; W.leap(J[k]); } I.jump = false;
    // the free arm: up at the shuttle for an overhead, out for balance otherwise
    const chest = V().copy(this.S).addScaledVector(ff.r, -.34), over = act * high * (sd > 0 ? 1 : .3);
    const up = chest.clone().addScaledVector(ff.f, mix(.3, .12, thru)).addScaledVector(UP, mix(.5, -.22, smooth(.0, .5, thru + (this.state === 'swing' ? smooth(0, this.meet, this.t) * .55 : 0)))).addScaledVector(ff.r, -.05);
    const out = chest.clone().addScaledVector(ff.r, -.27).addScaledVector(ff.f, .16 - .5 * this.low).addScaledVector(UP, -.3 + .22 * this.low); const goal = out.lerp(up, over);
    this.free.w = ease(this.free.w, this.serveHand ? 0 : .62 + .38 * over, 8, dt); this.free.to = this.free.to.lengthSq() ? this.free.to.lerp(goal, 1 - Math.exp(-dt * 14)) : goal;
    this.pinchW = ease(this.pinchW || 0, this.serveHand ? 1 : .25, 12, dt); a.pinch(this.pinchW); if (this.serveHand) { const e = this.serveHand.clone().addScaledVector(UP, -.012).sub(a.tip(V())); this.gripOff = (this.gripOff || V()).addScaledVector(e, .3).clampLength(0, .28); this.serveHand.add(this.gripOff); }
    a.pose(W, { ...B, left: { to: this.serveHand || this.free.to, w: this.serveHand ? 1 : this.free.w, pole: ff.r.clone().multiplyScalar(-1).addScaledVector(UP, -.8) }, look: I.look, club: { g: pose.g, q: pose.q, pole: this.elbow(st, angle, act), slack: this.slack() } }, dt);
    const nk = a.neck0 || a.X[n]; this.neck = (this.neck || nk.clone()).lerp(nk, 1 - Math.exp(-dt * (W.action ? 60 : 25))).setX(W.pos.x + (nk.x - W.pos.x) * mix(.4, .8, Math.max(this.low, this.up))).setZ(W.pos.z + (nk.z - W.pos.z) * mix(.4, .8, Math.max(this.low, this.up)));
    this.club = pose; this.angle = angle;
    if (this.state === 'swing' && this.t > this.meet + .27) { this.state = 'recover'; this.t = 0; this.from = pose; }
    else if (this.state === 'recover' && this.t > .42) this.state = 'ready';
  }
  /** How free the racket is to roll about its handle: not near the meeting, not while it waits on the pointer. */
  slack() { const t = this.t, m = this.meet; return this.state === 'wind' ? smooth(0, .22, this.hold) : this.state === 'swing' ? (t < m ? 1 - smooth(-.075, -.028, t - m) : smooth(.03, .12, t - m)) : this.state === 'recover' ? 1 - smooth(0, .36, t) : 0; }
  elbow(st, angle, act) { const e = SW.pole(st, angle), R = V().addScaledVector(st.r, .55).addScaledVector(UP, -.85).addScaledVector(st.f, -.1); this.el = (this.el || R.clone()).lerp(R.lerp(e, Math.max(act, this.state === 'recover' ? .5 : 0)), .35); return this.el.clone().normalize(); }
  /** Turning from one face to the other, the racket turns about the strings' middle: that stays on the pointer. */
  readyPose(rs) { const r = SW.along(rs, 0); if (Math.abs(this.sideW) < 1) { const o = SW.stroke(this.P, this.S, this.strokeYaw(), -this.side, .3, this.input.roll, null, this.idle), q = SW.along(o, 0), u = smooth(-1, 1, this.sideW * this.side); return over(q, r, u, rs.f); } return r; }
  /** What the physics needs to put the racket anywhere inside this frame. */
  track(dt, st, rest) { this.frame = { dt, state: this.state, st, rest, t: this.state === 'wind' ? this.hold : this.t, was: this.frame?.now, v: this.walk.vel }; }
  /** Pose at share u of the last frame. The swing itself is evaluated, not interpolated: at 30 m/s a frame is half a metre. */
  at(u) {
    const F = this.frame; if (F.state !== 'swing') return this.prev ? blend(this.prev, this.club, u) : this.club;
    const t = F.t - F.dt * (1 - u), back = F.v.clone().multiplyScalar(-F.dt * (1 - u)), o = this.racketAt(Math.max(0, t), F.st); return { g: o.g.clone().add(back), q: o.q };
  }
  racketAt(t, st) { const s = this.state; this.state = 'swing'; const r = this.racket(t, st, null); this.state = s; return r; }
}
const front = (c) => c.front;
const onSphere = (ray, S, R) => { const o = ray.o.clone().sub(S), b = o.dot(ray.d), q = b * b - o.lengthSq() + R * R; return ray.o.clone().addScaledVector(ray.d, q > 0 ? -b + Math.sqrt(q) : Math.max(.1, -b)); };
const mid = (p) => p.g.clone().add(V(0, SW.SWEET, 0).applyQuaternion(p.q));
/** From one face of the racket to the other: about the strings' middle, by way of the head standing up and forward, where the hand can go. */
export function over(a, b, u, f, hand = false) {
  if (u <= 0) return a; if (u >= 1) return b;
  const K = V().copy(f).multiplyScalar(.75).addScaledVector(UP, .65).normalize(), z = V().crossVectors(K, UP).normalize().multiplyScalar(-1);
  const x = V().crossVectors(K, z).normalize(), m = Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, K, z)), q = u < .5 ? a.q.clone().slerp(m, u * 2) : m.slerp(b.q, u * 2 - 1);
  if (hand) return { g: a.g.clone().lerp(b.g, u), q }; // drawn back, it turns in the hand
  return { g: mid(a).lerp(mid(b), u).sub(V(0, SW.SWEET, 0).applyQuaternion(q)), q };
}
export function blend(a, b, u) { if (u <= 0) return a; if (u >= 1) return b; return { g: a.g.clone().lerp(b.g, u), q: a.q.clone().slerp(b.q, u) }; }
