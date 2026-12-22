// A player: where the feet go, where the racket is pointed, when the button is held and let go.
import * as T from 'three';
import { clamp, mix, smooth } from './flight.js';
import { Walker } from './matcher.js';
import * as SW from './swing.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), Q = () => new T.Quaternion();
/* strings over the racket shoulder with a long arm and the shaft upright in an overhead */
const TALL = 1.09;
/* hand from the shoulder at a meeting that is not overhead: nearly the whole arm (.56) */
const LONG = .535;
/* how much higher the hips stay in a lunge for a shuttle met near the tape */
const RISE = .13;
export const FULL = .8;                       // seconds of holding for full force
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const ease = (x, g, k, dt) => x + (g - x) * (1 - Math.exp(-k * dt));

export class Player {
  constructor(actor, db, x, z, yaw) {
    db.actions(['Spine1', 'Spine2', 'Chest', 'Neck1'].map((n) => actor.t[actor.i[n]]), actor);
    this.actor = actor; this.walk = new Walker(db, x, z, yaw); this.db = db; this.low = 0; this.up = 0;
    this.input = { mx: 0, mz: 0, speed: 3, yaw, target: V(x, 1.3, z).add(SW.facing(yaw).f), ray: null, roll: 0, jump: false, look: null, due: null }; this.str = 0; this.nat = 0;
    this.state = 'ready'; this.t = 0; this.hold = 0; this.p = 0; this.side = 1; this.sideW = 1; this.want = null; this.nudge = 0; this.idle = 1; this.alert = false;
    this.body = { twist: 0, lean: 0, side: 0, drop: 0, air: 0 }; this.airV = 0; this.free = { w: 0, to: V() }; this.P = null;
    this.S = V(x, 1.28, z); this.club = null; this.prev = null; this.shape = null; this.hits = []; this.lastHit = -9; this.clock = 0;
    this.update(1 / 60); this.update(1 / 60);
  }
  get pos() { return this.walk.pos; }
  get charge() { return this.state === 'wind' ? clamp(this.hold / FULL, 0, 1) : 0; }
  press() { if (this.state === 'swing' && this.t < this.shape.time + .16) return false; this.state = 'wind'; this.hold = 0; this.from = this.club; this.sought = null; this.want = null; this.nudge = 0; return true; }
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
      const c = SW.read(P.clone().add(S), S, yaw, this.side), { K } = SW.lay(c, P.y + S.y, p, idle, this.want?.n), R = this.longer(SW.reach(c, K, !ray || !!i.lead), c.d);
      if (!ray) { P.setLength(clamp(far, .3, R)); continue; }
      if (i.lead) { P = i.lead.clone().sub(S); P.setLength(clamp(P.length(), .3, R + .07)); continue; }
      if (i.meetAt) { const x = i.meetAt.clone().sub(S), al = Math.max(.12, x.clone().sub(o).dot(d)), N = o.clone().addScaledVector(d, al), e = x.sub(N), h = i.help || 0; N.addScaledVector(e, Math.min(1, h / Math.max(1e-5, e.length()))); P = N.setLength(clamp(N.length(), .3, R + .07)); continue; }
      const b = o.dot(d), q = b * b - o.lengthSq() + R * R; const N = q > 0 ? o.clone().addScaledVector(d, -b + Math.sqrt(q)) : o.clone().addScaledVector(d, Math.max(-b, .1)).setLength(R); P = k ? P.lerp(N, .7) : N;
    }
    P.add(S); if (P.y < .1) P.y = .1; return P;
  }
  /** How far from the shoulder the arm meets something at X (idle hands ready), and how far X is. */
  arm(X, p = .5) { const S = V().copy(this.S); S.up = this.S.up; const c = SW.read(X, S, this.strokeYaw(), this.side); return { R: this.longer(SW.reach(c, SW.lay(c, X.y, p).K, true), c.d), d: c.R, z: c.d.dot(c.f) }; }
  /** The reach R along d, counted from where the shoulder really is when the performance under way meets the shuttle: a turned trunk brings it nearer. */
  longer(R, d) { const g = this.walk.action?.give; if (!g) return R; if (!this.walk.action.K.whip && this.walk.action.K.cat !== 'fr') R += .05; if (this.over) R += Math.max(0, this.over.now) * Math.max(0, d.y); const k = d.dot(g); return Math.max(R, k + Math.sqrt(Math.max(.04, R * R - g.lengthSq() + k * k))); }
  /** Which face suits a shuttle at X: +1 the inside, -1 the outside, by the same rule as hands left to themselves. was: the last answer, kept near the edge. */
  suits(X, was = 0) { const ff = SW.facing(this.strokeYaw()), c = SW.read(X, V().copy(this.S).addScaledVector(ff.r, -.17), this.strokeYaw(), 1), edge = mix(.42 * (1 - c.low * .5), -1, c.high), across = mix(c.az, c.d.dot(c.r) * c.R / .3, c.high); return across < edge - .1 * was ? -1 : 1; }
  /** How far the racket shoulder will have moved in t seconds; k: how much of the present run still counts. */
  ahead(t, k = .6) { this.walk.neckAt = this.neck; const o = this.walk.ahead(t, V()); if (o && this.over) o.y += this.over.net ? -this.over.goal * Math.min(1, t / .12) : this.over.now * Math.max(0, 1 - t / .12); /* the legs give for the meeting that was chosen: they must not make it lower */ return o || this.walk.vel.clone().multiplyScalar(t * k); }
  /** A shuttle at X in t seconds that running will not reach: the long step that does. Returns whether it began. */
  stretch(X, t, along = null, fit = .45) {
    const W = this.walk; if (W.action && !W.action.hop || t < .16 || t > .62 || X.y > 1.35 || X.y < .1) return false;
    if (this.db.strokes?.length && this.state !== 'swing') { const q = this.seekAt(X, t, false); if (q && this.fits(q) || t > .4) return false; } // a whole performance reaches it: that one is played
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
  sides(X) { const bare = Object.assign(V().copy(this.S), { turned: !!this.walk.action?.give }), y = this.strokeYaw(), c = [-1, 1].map((s) => SW.read(X, bare, y, s)); return [c[0].cross, c[1].cross, ...c.map((q) => q.front / Math.max(.02, (1 - q.high) * (1 - q.low))), clamp(c[1].az, -1.5, 1.5)]; }
  strokeAt(p) { this.S.vin = this.input.vin; this.S.aim = this.input.aim; this.S.aid = Math.min(1, 2 * (this.input.help ?? .5)); return SW.stroke(this.P, this.S, this.strokeYaw(), this.side, p, this.input.roll, this.want); }
  strokeYaw() { return this.aimYaw ?? this.walk.yaw; }
  /** Racket pose for time t of the present state; s: share of this frame (0..1) between the last and the present inputs. */
  racket(t, st, ready) {
    if (this.state === 'ready') return ready;
    if (this.state === 'wind' && this.guest && this.from) return this.from; if (this.state === 'wind') { const w = smooth(0, mix(.3, .2, st.high), t), a = SW.loaded(st), L = SW.along(st, a * (1 - .0)); const G = blend(this.from && t < .05 ? blend(this.from, ready, smooth(0, .05, t)) : ready, L, w); return this.flip ? over(this.flip.from, G, smooth(0, .2, this.flip.t), st.f, true) : G; }
    if (this.state === 'swing') { const L = SW.along(st, SW.angle(st, t, this.meet)); const w = smooth(0, this.meet * .55, t); return w < 1 ? blend(this.leave, L, w) : L; }
    return blend(this.from, ready, smooth(0, .42, t));
  }
  update(dt) {
    this.prev = this.club; this.clock += dt; const I = this.input, W = this.walk, st0 = this.state;
    // feet
    const slow = this.state === 'swing' ? mix(.55, 1, smooth(.04, .16, this.t - this.meet)) /* the hit is out: one goes on */ : this.state === 'wind' ? .9 : 1, l = Math.hypot(I.mx, I.mz) || 1, m = Math.min(1, l);
    W.goal.vx = I.mx / l * m * I.speed * slow; W.goal.vz = I.mz / l * m * I.speed * slow;
    W.goal.to = I.to && (I.mx || I.mz) ? I.to : null; W.goal.gain = I.easy ? 1.23 : 3.5; W.goal.top = (I.easy ? 1.3 : I.speed) * slow;
    this.aimYaw = this.aimYaw === undefined ? I.yaw : this.aimYaw + wrap(I.yaw - this.aimYaw) * (1 - Math.exp(-dt * 7));
    W.goal.yaw = I.yaw + (this.stance || 0); W.easy = !!I.easy && this.state === 'ready'; if (W.easy && l * I.speed > .35 && (I.mx || I.mz)) W.goal.yaw = Math.atan2(I.mx, I.mz); // between the rallies one walks the way one goes
    const A0 = W.action?.kind === 'stroke'; this.perform(dt); this.invite(dt); W.update(dt); if (A0 && !W.action && (this.state === 'recover' || this.state === 'swing' && this.t > this.meet + .1)) { this.state = 'recover'; this.from = this.club; this.t = 0; }
    const A = W.action?.kind === 'stroke' ? W.action : null; this.str = ease(this.str, A ? 1 : 0, A ? 16 : 7, dt); const own = 1 - this.str;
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
    if (this.neck && this.neckWas) this.neckV = this.neck.clone().sub(this.neckWas).divideScalar(dt);
    if (this.from && this.neck && this.neckWas) { const d = this.neck.clone().sub(this.neckWas); this.from = { g: this.from.g.clone().add(d), q: this.from.q }; } this.neckWas = this.neck?.clone(); // where a movement of the racket began goes along with the body
    const p = this.state === 'wind' ? clamp(this.hold / FULL, 0, 1) : this.state === 'swing' ? this.p : .3;
    const frozen = this.state === 'swing' && this.t > this.meet, calm = this.state === 'ready' || this.state === 'recover', P = this.place(calm ? this.idle : 0, p);
    if (!this.P) this.P = P; else if (!frozen) { const d = P.clone().sub(this.P), max = 13 * dt; if (d.length() > max) d.setLength(max); this.P.add(d); } else this.P.addScaledVector(W.vel, dt);
    let st = this.state === 'swing' && frozen ? this.shape : this.strokeAt(p);
    if (this.state === 'swing' && !frozen) { /* the place moves on while the racket comes: the turn of the arm follows it, so the strings still arrive with the force that was held */ this.w0 ??= this.shape.w; st.arc = this.shape.arc; st.w = clamp(st.w, this.w0 * .6, this.w0 * 1.6); st.follow = this.shape.follow; st.time = this.shape.time; this.shape = st; }
    const sh = a.X[a.i.RightArm]; if (sh.lengthSq()) { const k = this.state === 'swing' ? 1 : 1 - Math.exp(-dt * 20); (st.lag = (this.lag ||= V())).lerp(V().copy(sh).sub(this.S), k); }
    if (this.state !== 'swing') this.shape = st;
    if (frozen) { const d = W.vel.clone().multiplyScalar(dt); st.pivot.add(d); st.S.add(d); }
    this.idle = ease(this.idle, this.state === 'wind' || this.state === 'swing' || this.alert ? 0 : 1, 9, dt); const rs = SW.stroke(this.P, this.S, this.strokeYaw(), this.side, .3, I.roll, null, this.idle); let rest = this.readyPose(rs);
    this.bear = ease(this.bear ?? 1, (this.state === 'ready' || this.state === 'recover' || this.hm) && !(I.due && I.due.t < .72) && !this.serveHand ? 1 : 0, this.state === 'ready' ? 7 : 11, dt); if (this.state === 'swing' && this.t > this.meet && this.t - dt <= this.meet) this.bear = 1; /* its way home leads to the ready carry */ if (this.bear > .003) rest = blend(rest, this.carry(dt), smooth(0, 1, this.bear));
    const pose = this.racket(this.state === 'wind' ? this.hold : this.t, st, rest);
    // drawn back, the racket goes with the shoulder as it is; it comes onto the swing's own way by the meeting
    const angle = this.state === 'swing' ? SW.angle(st, this.t, this.meet) : this.state === 'wind' ? SW.loaded(st) * smooth(0, .3, this.hold) : 0;
    this.track(dt, st, rest); const hm = this.home(dt, st, rest);
    // trunk
    const B = this.body, act = own * (this.state === 'swing' ? 1 : this.state === 'wind' ? smooth(0, .25, this.hold) : 0), back = clamp(-angle / 2.2, 0, 1), thru = clamp(angle / 1.6, 0, 1), sd = this.side;
    const low = c.low, high = c.high, wide = Math.abs(c.az);
    let twist = sd > 0 ? mix(.22, 0, front(c)) * act + act * (mix(.5, .95, high) * back - mix(.45, .75, high) * thru) : act * (-.55 * back - .22 + .4 * thru);
    let lean = own * (1 - (this.lax || 0)) * (.1 + .42 * smooth(1.05, .3, this.P.y)) + act * high * (-.18 * back + .34 * thru), side = sd > 0 ? act * (high * -.2 + (1 - high) * .16 * smooth(.5, 1.2, wide)) : act * -.1;
    if (sd < 0) twist += .55 * c.cross * smooth(.1, .8, c.az) * act; // the outside face far on the right: the trunk comes round to it
    twist -= .34 * c.front * act; lean += .16 * c.front * act; // a place in front is reached with the shoulder too
    this.S.up = this.up; const LA = W.action?.kind === 'lunge', JA = W.action?.kind === 'jump'; this.low = ease(this.low, LA ? 1 : 0, LA ? 14 : 7, dt); this.up = ease(this.up, JA ? 1 : 0, 14, dt); lean *= 1 - .75 * this.low; lean -= .1 * this.up * act * high * back;
    twist = clamp(twist + clamp(wrap(W.yaw - this.strokeYaw()), -1, 1) * act * (this.state === 'swing' ? smooth(0, this.meet, this.t) : 0), -1.1, 1.1);
    const drop = own * (1 - (this.lax || 0)) * (.27 * smooth(1.0, .25, this.P.y) + act * mix(.03, this.state === 'swing' ? -.1 : -.05, high)) * (1 - this.low) * (1 - this.up);
    const k = this.state === 'swing' ? 40 : 10; B.twist = ease(B.twist, twist, k, dt); B.lean = ease(B.lean, lean, k * .6, dt); B.side = ease(B.side, side, k * .6, dt); B.drop = ease(B.drop, drop, this.state === 'swing' ? 22 : 8, dt);
    this.stance = ease(this.stance || 0, !A && this.state === 'wind' && high > .4 && sd > 0 ? -.75 * smooth(.1, .5, this.hold) : 0, this.state === 'wind' ? 6 : 16, dt); // side-on to load an overhead (a turn to his right is a smaller yaw)
    // jump
    if (I.jump && (!W.action || W.action.hop) && !(this.state !== 'ready' && I.due && I.due.P.y > 1.8 && this.db.strokes?.length)) { const J = this.db.jumps, k = this.jumpN = ((this.jumpN ?? -1) + 1) % J.length; W.leap(J[k]); I.jump = false; } if (this.state === 'ready' || W.action) I.jump = false;
    // the free arm: up at the shuttle for an overhead, out for balance otherwise
    const chest = V().copy(this.S).addScaledVector(ff.r, -.34), over = act * high * (sd > 0 ? 1 : .3);
    const up = chest.clone().addScaledVector(ff.f, mix(.3, .12, thru)).addScaledVector(UP, mix(.5, -.22, smooth(.0, .5, thru + (this.state === 'swing' ? smooth(0, this.meet, this.t) * .55 : 0)))).addScaledVector(ff.r, -.05);
    const out = chest.clone().addScaledVector(ff.r, -.27).addScaledVector(ff.f, .16 - .5 * this.low).addScaledVector(UP, -.3 + .22 * this.low); const goal = out.lerp(up, over);
    this.free.w = ease(this.free.w, this.serveHand ? 0 : .62 + .38 * over, 8, dt); this.free.to = this.free.to.lengthSq() ? this.free.to.lerp(goal, 1 - Math.exp(-dt * 14)) : goal;
    this.pinchW = ease(this.pinchW || 0, this.serveHand ? 1 : 0, 12, dt); a.pinch(this.pinchW, dt); this.handW = clamp((this.handW || 0) + (this.serveHand ? dt / .34 : -dt / .3), 0, 1); const hw = smooth(0, 1, this.handW); if (this.serveHand) this.held = this.serveHand; else if (this.held) this.held.addScaledVector(W.vel, dt).y -= dt * .7; if (this.serveHand && hw > .97) { const e = this.serveHand.clone().addScaledVector(UP, -.012).sub(a.tip(V())); this.gripOff = (this.gripOff || V()).addScaledVector(e, .3).clampLength(0, .28); } if (this.serveHand && this.gripOff) this.serveHand.add(this.gripOff);
    // how much of the racket arm is the performance's own: all of it but round the meeting
    this.palm = ease(this.palm || 0, !this.serveHand && !this.serveAs && (hm || this.state === 'ready') && W.action?.kind !== 'act' ? 1 : 0, 7, dt);
    this.lax = ease(this.lax || 0, I.easy && this.state === 'ready' || W.action?.kind === 'act' && !W.action.play ? 1 : 0, 6, dt);
    { const t = this.t - (this.meet || 0), late = /^([fb]r|[fb]s)$/.test(A?.K.cat) /* met behind the shoulder with the body turned away: the racket's own way would lead it through the ribs */, quiet = A && this.outV < 14 && /fw|bf|fk|f[tr]|b[tr]/.test(A.K.cat) && (this.state === 'swing' && t > 0 || this.state === 'recover') /* a soft touch has no follow-through: the racket stops and is drawn home */, want = A ? (this.state === 'wind' ? 1 : this.state === 'swing' ? (t < 0 ? (A.K.whip ? smooth(.035, .1, -t) : late ? smooth(.018, .06, -t) : smooth(.045, .13, -t)) : quiet ? 0 : late ? smooth(.018, .1, t) : this.outV < 14 && A.K.deep ? smooth(.03, .16, t) : smooth(.05, A.K.whip ? mix(.3, .19, this.shape.p ?? 1) : .19, t)) : quiet ? 0 : 1) : I.easy && this.state === 'ready' || W.action?.kind === 'act' && !W.action.play ? 1 : 0; this.nat = this.state === 'swing' && A ? want : ease(this.nat, want, 11, dt); if (this.nat < .004) this.nat = 0; if (this.nat > .996) this.nat = 1; }
    const sinceMeet = this.state === 'swing' ? Math.abs(this.t - this.meet) : 9, near = smooth(.025, .08, sinceMeet), quietly = (this.state === 'ready' ? 1 : .3) * smooth(1.2, .2, Math.hypot(W.vel.x, W.vel.z)); a.life.hands(this.state === 'swing' ? smooth(.16, .03, sinceMeet) * .5 + .5 : this.state === 'wind' ? .55 : I.easy || W.action?.kind === 'act' ? 0 : .25, sd < 0 && this.state !== 'ready' || this.serveAs === 'bs' ? 1 : 0, dt);
    const O = this.overhead(A, dt); if (O) { B.lean += (O.lean - B.lean) * O.w; B.side += (O.side - B.side) * O.w; }
    const loose = hm ? this.elbow(st, 0, 0).lerp(hm.p, smooth(.34, 0, hm.t)).normalize() : null; a.pose(W, { ...B, drop: B.drop + (O ? O.now : 0), live: { speed: Math.hypot(W.vel.x, W.vel.z), hard: this.state === 'swing' ? this.p : 0, still: quietly }, gaze: I.gaze, quick: I.quick, clear: { r: near, l: 1 - hw, skip: hw > 0 ? 'hand' : '' }, left: { palm: this.palm, to: hw > 0 && this.held ? this.held.clone().lerp(this.free.to, (1 - hw) * own) : this.free.to, w: mix(this.free.w * Math.max(own, hm?.deep ? smooth(.02, .22, hm.t) : 0) * (1 - this.lax), 1, hw), pole: ff.r.clone().multiplyScalar(-1).addScaledVector(UP, mix(mix(-.35, -1.3, this.palm) /* a loose arm hangs from its elbow */, -.8, hw)).addScaledVector(ff.f, -.7 * (1 - over) * (1 - hw)) }, look: I.look, club: { g: hm ? hm.g : pose.g, q: hm ? hm.q : pose.q, pole: loose || this.elbow(st, angle, act), slack: hm ? hm.s * smooth(.32, 0, hm.t) : this.slack(), nat: hm ? 0 : this.guest ? Math.max(smooth(0, 1, this.gw), this.nat) : this.nat, own: this.guest, str: hm ? 0 : this.str, firm: hm ? smooth(.3, .02, hm.t) : 0, past: this.state === 'swing' && this.t > this.meet ? smooth(.01, .05, this.t - this.meet) : hm ? 1 : 0 }, calm: this.state === 'swing' ? (this.t < this.meet ? smooth(.06, .13, this.meet - this.t) : smooth(.06, .1, this.t - this.meet)) : 1 }, dt);
    if (this.serveHand && hw < 1) this.tipAt = a.tip(V()); else this.tipAt = null;
    const nk = a.neck0 || a.X[n]; this.neck = (this.neck || nk.clone()).lerp(nk, 1 - Math.exp(-dt * (W.action ? 60 : 25))).setX(W.pos.x + (nk.x - W.pos.x) * mix(mix(.4, .8, Math.max(this.low, this.up)), 1, this.str)).setZ(W.pos.z + (nk.z - W.pos.z) * mix(mix(.4, .8, Math.max(this.low, this.up)), 1, this.str));
    this.pp = this.prev; this.club = a.clubNow || (hm ? { g: hm.g.clone(), q: hm.q.clone() } : pose); this.angle = angle;
    if (this.state === 'swing' && this.t > this.meet + .27) { this.state = 'recover'; this.t = 0; this.from = this.club; }
    else if (this.state === 'recover' && this.t > .42) this.state = 'ready';
  }
  /** Overheads: the legs give or stretch so that the arm is long at whatever height the shuttle is met; the harder the hit, the more the trunk tilts into it and goes after it. */
  overhead(A, dt) {
    const K = A?.K, S = this.state;
    if (K && /^[fb][nul]$/.test(K.cat)) { // a lunge goes only as deep as the shuttle asks: met near the tape, the hips stay up and the back leg stretches
      const O = this.over ||= { now: 0, goal: 0 }, D = this.input.due, t = S === 'swing' ? this.t - this.meet : S === 'recover' ? this.t + .27 : -(A.due ?? 1); O.net = true; if (t < 0) O.y = S !== 'swing' && D ? D.P.y : A.X.y; O.goal = -RISE * smooth(0, .3, (O.y ?? 0) - K.sh[K.hit * 3 + 1] + .05); const max = .9 * dt; O.now += clamp(O.goal * smooth(-.3, -.06, t) * (1 - smooth(.1, .4, t)) - O.now, -max, max); return { now: O.now, lean: 0, side: 0, w: 0 };
    }
    if (this.over?.net) this.over.goal = 0;
    if (!K?.whip) { if (this.over) { this.over.now = ease(this.over.now, 0, 12, dt); this.over.y = undefined; if (Math.abs(this.over.now) < .002) this.over = null; } if (!this.over) return null; return { now: this.over.now, lean: 0, side: 0, w: 0 }; }
    const O = this.over ||= { now: 0, goal: 0 }, I = this.input, y = O.y = (S === 'swing' && I.lead ? I.lead.y : S !== 'recover' && I.due && I.due.P.y > 1.6 ? I.due.P.y : O.y) ?? A.X.y, sh = K.sh[K.hit * 3 + 1], t = S === 'swing' ? this.t - this.meet : S === 'recover' ? this.t + .27 : -(A.due ?? 1), q = S === 'wind' || S === 'ready' ? .6 : clamp(this.shape.p ?? this.p, 0, 1); if (S !== 'ready' && S !== 'wind') A.force = q;
    O.goal = clamp(sh + TALL - SW.SWEET * (1 - Math.max(.5, S === 'swing' ? this.shape.K.y : .9)) /* a shaft that leans back for a clear stands lower */ - y, -.1, .1); const now = O.goal * smooth(-.3, -.06, t) * (1 - smooth(.05, .3, t)), max = .9 * dt; O.now += clamp(now - O.now, -max, max);
    const hit = smooth(-.14, -.01, t) * (1 - smooth(.06, .24, t)), after = smooth(.03, .2, t) * (1 - smooth(.24, .5, t)) /* the fold builds up while the feet land */; O.side = (.6 - q) * .2 * hit; O.lean = Math.max(0, q - .2) * .42 * after; O.w = 1; return O;
  }
  /** Hand the arms as they are to whatever plays the whole body next. */
  lend() { this.actor.lend(this.walk); this.nat = 1; this.gw = 0; this.guest = null; }
  /** Drawn back before the performance has begun, the racket arm already goes where that performance will have it: one way back, not two. */
  invite(dt) {
    const S = this.db.strokes, A = this.walk.action, D = this.input.due, p = this.sought; let K = null, i = 0;
    if (this.state === 'wind' && A?.kind !== 'stroke' && S?.length && !this.serveHand && !this.serveAs) { if (p) { K = p.K; i = p.i + (this.clock - this.soughtAt) * 30 * p.rate; } else { const X = D?.P || this.P, c = X && this.kinds(X, D?.up); if (c) { const k = Object.keys(c).sort((a, b) => c[a] - c[b])[0]; K = S.find((s) => s.cat === k); i = K ? K.from : 0; } } }
    if (K) { const f = K.take.start + Math.round(clamp(i, K.from, K.load)), J = this.db.J, q = this.db.q, a = this.actor.i, first = !this.guest; this.guest ||= [Q(), Q(), Q(), Q()]; [a.RightShoulder, a.RightArm, a.RightForeArm, a.RightHand].forEach((j, k) => { const o = (f * J + j) * 4, g = Q().set(q[o], q[o + 1], q[o + 2], q[o + 3]).normalize(); if (first) { this.guest[k].copy(g); (this.gt ||= [Q(), Q(), Q(), Q()])[k].copy(g); } else this.guest[k].slerp(this.gt[k].slerp(g, 1 - Math.exp(-dt * 14)), 1 - Math.exp(-dt * 22)); }); }
    this.gw = clamp((this.gw || 0) + dt * (K ? 1 / .28 : this.state === 'swing' ? -2 / this.meet : -5), 0, 1); if (!this.gw && !K) this.guest = null;
  }
  /** The whole body plays the stroke: once the racket is drawn back and it is known where and when the shuttle is met, the performance that fits best takes over. */
  perform(dt) {
    const I = this.input, W = this.walk, D = I.due, A = W.action?.kind === 'stroke' ? W.action : null;
    if (this.serveAs || A?.serve) { // the service has its own stance: it is stood in while one waits, drawn back while the button is held, and played as the shuttle is let fall
      const K = this.db.strokes?.filter((k) => k.cat === this.serveAs), moving = Math.hypot(I.mx, I.mz) > .1; this.f0 = this.state;
      if (A?.serve) { if (this.state === 'swing') { A.wait = false; A.done = true; A.go = true; A.due = Math.max(0, this.meet - this.t); return; } if (A.done) { A.go = false; A.quit = true; return; } if (this.serveAs === A.K.cat && !(moving && this.state === 'ready')) { A.wait = this.state !== 'wind'; A.due = .4; return; } W.action = null; W.rate = 1; W.clock = 0; }
      if (this.serveAs && K?.length && !W.action && this.state !== 'swing' && !moving) { const k = K[Math.floor(this.clock * 7) % K.length]; this.lend(); W.strike({ K: k, i: k.from, ex: 0, ez: 0, time: 9, rate: 0 }, this.strokeYaw()); W.action.serve = W.action.wait = true; } return;
    }
    if (A?.early) { if (this.state === 'ready') { if (D && D.t >= .03) A.lost = 0; else A.lost = (A.lost || 0) + dt; if (!I.free || A.lost > .15) { W.action = null; W.rate = 1; W.clock = 0; } else if (!A.lost) A.due = D.t; this.f0 = this.state; return; } A.early = false; if (D && !this.kinds(D.P, I.jump)?.hasOwnProperty(A.K.cat)) { W.action = null; W.rate = 1; W.clock = 0; this.seek = 0; } }
    if (A) { A.keys = I.free === false; A.go = this.state === 'swing'; if (A.go) A.due = Math.max(0, this.meet - this.t); else if (this.state === 'wind' && D) A.due = D.t; this.mend(A, dt); if (this.state === 'ready') { if (this.f0 !== 'ready' && W.f - A.take.start < A.K.hit) { W.action = null; W.rate = 1; W.clock = 0; } else A.quit = true; } this.f0 = this.state; return; }
    this.f0 = this.state; if (this.state === 'ready') this.tried = 0; const early = this.state === 'ready' && I.free && D && D.t > .26 && (D.P.y > 1.7 ? D.t < .86 : D.P.y <= 1.7 && D.t < .66); /* a high shuttle is turned to and drawn back for as soon as it is seen where it comes down */ if (W.action && !W.action.hop || !this.db.strokes?.length || this.serveHand || !(early || this.state === 'wind' || this.state === 'swing' && this.meet - this.t > .06)) return; if ((this.seek = (this.seek || 0) - dt) > 0 && this.state !== 'swing') return; this.seek = .05;
    const swing = this.state === 'swing', X = swing ? I.lead || this.P : D?.P || this.P, t = swing ? this.meet - this.t : D ? D.t : .42; if (!X || t < .06 || t > 1.1 || !D && !swing && this.hold < .12) return;
    const p = this.seekAt(X, t, I.jump || D?.up); this.sought = p; this.soughtAt = this.clock; if (p && (!this.tried || p.c < this.tried)) this.tried = p.c; if (p && this.fits(p)) { this.lend(); W.strike(p, this.strokeYaw()); W.action.early = early; this.struck = p; if (!early) I.jump = false; }
  }
  /** The place of the meeting is another than the performance was chosen for: the feet go a little further, and where the kind no longer suits another takes over. */
  mend(A, dt) {
    const I = this.input, W = this.walk, D = I.due, swing = this.state === 'swing', X = swing ? I.lead || (I.ray ? this.P : I.target) /* where the shuttle will be, not where the arm got to */ : D?.P, t = swing ? this.meet - this.t : D?.t; if (!X || !A.X || !(t > .06) || this.state === 'ready' || W.f - A.take.start > A.K.hit - 1) return;
    const dx = X.x - A.X.x, dz = X.z - A.X.z, l = Math.hypot(dx, dz), c = A.K.cat, suits = (this.kinds(X, false) || {})[c] !== undefined || X.y > 1.8 && (c === 'js' || c === 'oh');
    if ((!suits || l > .5) && t > .1 && (swing ? this.t < .03 : (this.again = (this.again || 0) - dt) < 0)) { this.again = .08; const q = this.seekAt(X, t, false); if (q && (!suits || q.c < 1.6) && this.fits(q)) { W.strike(q, this.strokeYaw()); W.action.go = swing; W.action.due = t; this.struck = q; return; } }
    if (l > .08) { const s = Math.min(l - .08, 2 * dt) / l; A.res.x += dx * s; A.res.z += dz * s; A.X.x += dx * s; A.X.z += dz * s; }
    this.length(A, X, swing, dt);
  }
  /** The body stands off so that the arm is long at the meeting: shaft and hand as they will lie there, counted from where the performance has its shoulder. */
  length(A, X, swing, dt) {
    const K = A.K, W = this.walk, H = K.hit * 3; if (K.whip || K.cat === 'fr') return; const x = K.sh[H] + K.o[0] - A.rx, z = K.sh[H + 2] + K.o[1] - A.rz, c = Math.cos(A.Y), s = Math.sin(A.Y), S = Object.assign(V(A.ox + c * x + s * z + A.res.x + A.steer.x, K.sh[H + 1] - (this.over?.net ? this.over.goal : 0), A.oz - s * x + c * z + A.res.z + A.steer.z), { turned: true });
    const L = swing ? this.shape : SW.lay(SW.read(X, S, this.strokeYaw(), this.side), X.y, .7), a = this.actor, h = X.clone().addScaledVector(L.K, -SW.SWEET), q = SW.pack(h, L.K, L.N, this.side).q; h.sub(V().copy(a.clubP).applyQuaternion(q.multiply(Q().copy(a.clubQ).invert()))).sub(S); /* the wrist, a hand's length from the grip */ const l = Math.hypot(h.x, h.z); if (l < .02) return;
    const d = clamp(Math.sqrt(Math.max(.02, LONG * LONG - h.y * h.y)) - l, -.4, .4), m = clamp(d, -1.8 * dt, 1.8 * dt) / l; A.res.x -= h.x * m; A.res.z -= h.z * m;
  }
  /** The performance that would meet a shuttle at X in t seconds, if there is one. */
  seekAt(X, t, up) { const cats = this.kinds(X, up); return cats && this.walk.cast(X, t, this.strokeYaw(), cats, (...o) => this.span(X, ...o), mix(.6, .95, smooth(.25, .5, t))); }
  /** From the shoulder to the strings' middle with the arm nearly long, for a shuttle at X met on the level way (x, z), dy over the shoulder. */
  span(X, x, dy, z) { let R = .95; for (let i = 0; i < 2; i++) { const l = Math.sqrt(Math.max(.04, R * R - dy * dy)), S = Object.assign(V(X.x - x * l, X.y - dy, X.z - z * l), { turned: true }), c = SW.read(X, S, this.strokeYaw(), this.side), k = c.d.dot(SW.lay(c, X.y, .7).K); R = clamp(SW.SWEET * k + Math.sqrt(Math.max(.02, (dy > .5 ? .235 : .28) - SW.SWEET * SW.SWEET * (1 - k * k))), .5, 1); }
    return R; }
  /** Good enough to be played: the less time there is, the less one may ask, as long as the feet need not fly. */
  fits(p) { return p.c < 1.1 || p.time < .6 && p.c < mix(5.8, 2.2, smooth(.32, .58, p.time)) && p.e < .7 + 3.3 * p.time; }
  /** Which kinds of performance suit a shuttle at X, and how gladly each is taken. */
  kinds(X, up) {
    const { f, r } = SW.facing(this.strokeYaw()), d = X.clone().sub(this.S), x = d.dot(r), y = X.y, s = this.side, T = (a, b) => smooth(a, b, y); if (up && y > 1.8) return { js: -1, oh: 1 };
    const net = Math.abs(this.pos.z) < 3.1, front = .9 * smooth(-.25, .25, d.dot(f)), K = {}, give = (k, lo, hi, v) => { if (y > lo && y < hi) K[k] = v; }; // near the net a high one is killed with a short snap, a low one far off is lunged for; front: no use turning round for a shuttle that is still ahead
    if (s > 0) {
      give('oh', 1.75, 9, 1.4 * T(2.05, 1.75)); give('js', 1.95, 9, .2 + 1.4 * T(2.65, 2.45)); give('rh', 1.75, 9, (x < -.15 ? 0 : .8) + 1.4 * T(2.05, 1.75)); give('ft', 1.35, 2.05, .8 * T(1.5, 1.35) + .6 * T(1.85, 2.05));
      give('fd', .9, 1.6, .1 + .5 * T(1.05, .9) + .6 * T(1.4, 1.6)); give('fx', .75, 1.5, .1 + .5 * T(.95, .75) + .5 * T(1.35, 1.5)); give('fr', .75, 1.6, front + .4 * T(1.45, 1.6)); give('fw', .5, 1.3, .1 + .6 * T(.9, 1.3));
      give('fl', .15, 1.0, .7 * T(.75, 1)); give('fn', net ? .3 : .45, net ? 1.4 : 1.2, .1 + .4 * T(.9, 1.2)); give('fu', .1, .72, .4 * T(.5, .72)); if (net) give('fk', 1.35, 2.25, -.1 + .5 * T(1.6, 1.35)); return K;
    }
    give('bo', 1.7, 9, .8 * T(1.9, 1.7)); give('bt', 1.35, 2, .7 * T(1.5, 1.35) + .5 * T(1.8, 2)); give('bd', .9, 1.6, .5 * T(1.05, .9) + .6 * T(1.4, 1.6)); give('bx', .75, 1.5, .1 + .5 * T(.95, .75) + .5 * T(1.35, 1.5)); give('br', .75, 1.6, front + .4 * T(1.45, 1.6));
    give('bf', .55, 1.35, .15 + .5 * T(1.0, 1.35)); give('bn', .35, 1.3, .1 + .6 * T(.95, 1.3)); give('bl', .15, 1.0, .7 * T(.75, 1)); give('bu', .1, .72, .4 * T(.5, .72)); return K;
  }
  /** How free the racket is to roll about its handle: not near the meeting, not while it waits on the pointer. */
  slack() { const t = this.t, m = this.meet; return this.state === 'wind' ? smooth(0, .22, this.hold) : this.state === 'swing' ? (t < m ? 1 - smooth(-.075, -.028, t - m) : smooth(.03, .12, t - m)) : this.state === 'recover' ? 1 - smooth(0, .36, t) : 0; }
  elbow(st, angle, act) { const e = SW.pole(st, angle), R = V().addScaledVector(st.r, .55).addScaledVector(UP, -.85).addScaledVector(st.f, -.1); this.el = (this.el || R.clone()).lerp(R.lerp(e, Math.max(act, this.state === 'recover' ? .5 : 0)), .35); return this.el.clone().normalize(); }
  /** The racket while no shuttle is near: hand before the ribs, head up and ahead, a little behind the body's own turns and steps. */
  carry(dt) {
    const y = this.strokeYaw() + wrap(this.walk.yaw - this.strokeYaw()) * .6, { f, r } = SW.facing(y), n = this.neck || this.S, v = this.walk.vel, C = (this.car ||= { g: V(.27, -.36, .37), v: V() });
    const goal = V(.27, -.36, .37).add(V(-v.dot(r) * .012, -.02 * Math.min(1, v.length() / 3), -v.dot(f) * .012)), a = goal.sub(C.g).multiplyScalar(90).addScaledVector(C.v, -15); C.v.addScaledVector(a, dt); C.g.addScaledVector(C.v, dt);
    const at = (x, u, z) => V().addScaledVector(r, x).addScaledVector(UP, u).addScaledVector(f, z), k = at(-.12 + C.v.x * .12, .66, .74 + C.v.z * .1).normalize(), z = at(.2, -.5, .8); z.addScaledVector(k, -z.dot(k)).normalize(); const x = k.clone().cross(z).normalize();
    return { g: V().copy(n).add(at(C.g.x, C.g.y, C.g.z)), q: Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, k, z)) };
  }
  /** Turning from one face to the other, the racket turns about the strings' middle: that stays on the pointer. */
  readyPose(rs) { const r = SW.along(rs, 0); if (Math.abs(this.sideW) < 1) { const o = SW.stroke(this.P, this.S, this.strokeYaw(), -this.side, .3, this.input.roll, null, this.idle), q = SW.along(o, 0), u = smooth(-1, 1, this.sideW * this.side); return over(q, r, u, rs.f); } return r; }
  /** After the hit the racket is a weight on an arm: it goes on as fast as it was, as far as that carries it, and is drawn home to the ready carry in one movement. */
  home(dt, st, rest) {
    const S = this.state, A = this.walk.action, K = A?.kind === 'stroke' ? A.K : null, n = this.neck; let H = this.hm; if (S === 'wind' || this.serveHand || !n) return this.hm = null;
    if (!H) {
      if (S !== 'swing' || !this.club || !this.pp) return null; const t = this.t - this.meet, p = Math.max(clamp(this.shape.p ?? 1, 0, 1), smooth(14, 36, this.outV || 0)) /* a fast shuttle has had a fast racket */, over = K?.whip ? 1 : 0, deep = K?.deep; if (t < (K?.cat === 'fs' ? .4 /* the long service plays its own finish */ : over ? mix(.035, .2, p) : K?.cat === 'fr' ? mix(.08, .2, p) : mix(.05, .11, p))) return null;
      const d = this.clubDt || dt, v = this.club.g.clone().sub(this.pp.g).divideScalar(d).sub(this.neckV || V()), w = rot(this.club.q.clone().multiply(this.pp.q.clone().invert())).divideScalar(d);
      H = this.hm = { t: 0, s: this.nat > .5 ? 0 : this.slack(), x: this.club.g.clone().sub(n), v: v.clampLength(0, 9), q: this.club.q.clone(), deep, w, y: deep ? 7.2 : over ? mix(17, 12.5, p) : 11.5, g: V(), p: V() };
      { const X = this.actor.X, i = this.actor.i, S0 = X[i.RightArm], l = X[i.RightHand].clone().sub(S0).normalize(); H.p.copy(X[i.RightForeArm]).sub(S0).addScaledVector(l, -H.p.dot(l)); if (H.p.length() < .03) H.p.set(0, -1, 0); H.p.normalize(); } /* the elbow comes home from where it is */
      /* how far it is turned from the carry, counted the way it went there: past half a turn it still comes back the way it came */
      const o = H.o = rot(H.q.clone().multiply(rest.q.clone().invert())), l = o.length(), wl = H.w.length(), w0 = H.w.clone(); if (over && l > 1.9 && o.dot(H.w) < 0) o.multiplyScalar(1 - 2 * Math.PI / l); if (wl > .1) H.w.clampLength(0, H.y * 2.72 * clamp((over ? 2.6 : .4) - o.dot(H.w) / wl, .2, 4)).clampLength(0, over ? 45 : 16); /* from below it stops in front, it does not go over the head */ H.u = w0.sub(H.w).clampLength(0, 60); /* what is too fast for that is braked, not cut off */
    }
    H.t += dt; const y = H.y, k = Math.exp(-y * dt), to = rest.g.clone().sub(n), e = H.x.clone().sub(to), j = H.v.clone().addScaledVector(e, y); H.v.addScaledVector(j, -y * dt).multiplyScalar(k); H.x.copy(to).add(e.addScaledVector(j, dt).multiplyScalar(k));
    const o = H.o, i = H.w.clone().addScaledVector(o, y); H.w.addScaledVector(i, -y * dt).multiplyScalar(k); o.addScaledVector(i, dt).multiplyScalar(k).addScaledVector(H.u, dt); H.u.multiplyScalar(Math.exp(-42 * dt)); const a = o.length(); H.q.copy(rest.q); if (a > 1e-6) H.q.premultiply(Q().setFromAxisAngle(o.clone().multiplyScalar(1 / a), a));
    H.g.copy(n).add(H.x); if (S === 'ready' && H.t > .5 && a < .04 && H.x.distanceTo(to) < .012) this.hm = null; return H;
  }
  /** What the physics needs to put the racket anywhere inside this frame. */
  track(dt, st, rest) { this.frame = { dt, state: this.state, st, rest, t: this.state === 'wind' ? this.hold : this.t, was: this.frame?.now, v: this.walk.vel }; }
  /** Pose at share u of the last frame. The swing itself is evaluated, not interpolated: at 30 m/s a frame is half a metre. */
  at(u) {
    const F = this.frame; if (F.state !== 'swing') return this.prev ? blend(this.prev, this.club, u) : this.club;
    const t = F.t - F.dt * (1 - u), back = F.v.clone().multiplyScalar(-F.dt * (1 - u)), o = this.racketAt(Math.max(0, t), F.st); return { g: o.g.clone().add(back), q: o.q };
  }
  racketAt(t, st) { const s = this.state; this.state = 'swing'; const r = this.racket(t, st, null); this.state = s; return r; }
}
const front = (c) => c.front, rot = (q) => { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z); return l < 1e-7 ? V() : V(q.x, q.y, q.z).multiplyScalar(s * 2 * Math.atan2(l, s * q.w) / l); };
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
