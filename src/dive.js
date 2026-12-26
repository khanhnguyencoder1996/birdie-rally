// The flying save: a shuttle that neither running nor a long step reaches is flown at. The last running step pushes off, the body goes low and long
// through the air with the racket arm stretched, meets the shuttle a hand's breadth to half a metre over the floor, comes down on chest, forearm and
// thigh, slides on and is up again. Trunk and legs are a performance's (takes with the tag `dive`), the way over the floor is worked out here, and the
// racket is led to the shuttle. The hit itself is everybody's contact (contact.js).
import * as T from 'three';
import { demand } from './contact.js';
import { at, aim, trace, clamp, mix, smooth, SIDE } from './flight.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), UP = V(0, 1, 0), SWEET = .47;
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), rotY = (v, a) => v.applyAxisAngle(UP, a);
/** The fastest he flies, m/s, and how much of it one push-off gives, m/s2. */
export const FLY = 5.3, PUSH = 17;
/** The strings' middle moves so far for each radian of the last flick (forearm and wrist, the hand going along), m. */
const FLICK = .72;
/** The takes, with what is read off them once: the racket shoulder in every frame, seen from the root and the way the hips face; which way he flies. */
function takes(p) {
  const d = p.db; if (d.dives) return d.dives; const a = p.actor, I = a.i, J = d.J, line = []; for (let j = I.RightArm; j >= 0; j = a.par[j]) line.unshift(j);
  return d.dives = d.takes.filter((t) => t.tag === 'dive' && t.dive).map((t) => {
    const M = t.dive, r = d.root, h = d.hips, sh = new Float32Array(t.n * 3), w = Q(), q = Q(), x = V(), o = V();
    for (let i = 0; i < t.n; i++) { const f = t.start + i; x.set(h[f * 3], h[f * 3 + 1], h[f * 3 + 2]).multiplyScalar(1e-4); w.identity(); for (const j of line) { if (j) x.add(o.copy(a.t[j]).applyQuaternion(w)); const k = (f * J + j) * 4; w.multiply(q.set(d.q[k], d.q[k + 1], d.q[k + 2], d.q[k + 3]).normalize()); } sh.set([x.x, x.y, x.z], i * 3); }
    const R = (i, k) => r[(t.start + i) * 3 + k], N = d.neck.get(t), g = (t.start + M.hit) * 3; let own = null; if (/^v_/.test(t.name)) { /* the middle of his own strings, frame by frame, seen from the root */ own = new Float32Array(t.n * 3); const arm = [I.RightForeArm, I.RightHand]; for (let i = 0; i < t.n; i++) { const f = t.start + i; x.set(h[f * 3], h[f * 3 + 1], h[f * 3 + 2]).multiplyScalar(1e-4); w.identity(); for (const j of [...line, ...arm]) { if (j) x.add(o.copy(a.t[j]).applyQuaternion(w)); const k = (f * J + j) * 4; w.multiply(q.set(d.q[k], d.q[k + 1], d.q[k + 2], d.q[k + 3]).normalize()); } x.add(o.set(0, SWEET, 0).applyQuaternion(a.clubQ0).add(a.clubP).applyQuaternion(w)); own.set([x.x, x.y, x.z], i * 3); } } return { t, M, sh, own, R, fps: t.fps || 60, beta: Math.atan2(N[M.hit * 3] - h[g] / 1e4, N[M.hit * 3 + 2] - h[g + 2] / 1e4) /* he flies head first: the way from the hips to the neck, against where the hips face at the hit */ };
  });
}
const lerpAt = (N, i, out) => { const n = N.length / 3 - 1, a = clamp(Math.floor(i), 0, n), b = Math.min(a + 1, n), u = clamp(i - a, 0, 1); return out.set(mix(N[a * 3], N[b * 3], u), mix(N[a * 3 + 1], N[b * 3 + 1], u), mix(N[a * 3 + 2], N[b * 3 + 2], u)); };
const headAt = (K, i) => { const a = clamp(Math.floor(i), 0, K.t.n - 1), b = Math.min(a + 1, K.t.n - 1); return mix(K.R(a, 2), K.R(b, 2), clamp(i - a, 0, 1)); };

/** From `from`, along phi for l metres, the hips are where his own strings (K.own) meet X level. Null: the shuttle is nearer than his racket is to his side. */
const course = (K, X, from) => { const o = rotY(lerpAt(K.own, K.M.hit, V()).setY(0), -K.beta), dx = X.x - from.x, dz = X.z - from.z, q = dx * dx + dz * dz - o.x * o.x; if (q <= 0) return null; const r = Math.sqrt(q); return { l: r - o.z, phi: wrap(Math.atan2(dx, dz) - Math.atan2(o.x, r)) }; };

/** Whether somebody who runs and takes one long step gets to the shuttle on its way tr (e seconds gone): the least that is missing, m (less than nothing: he gets there). run: the pace his will takes him there with, 0 if he only stands. */
export function lacks(p, tr, e, run) {
  const v = p.walk.vel, X = V(); let best = 9;
  for (let t = .08; e + t < tr.time - .015 && t < 1.3; t += .04) {
    const q = at(tr, e + t); if (q.y > 2.7) continue; X.set(q.x - p.pos.x, 0, q.z - p.pos.z); const l = X.length() || 1, on = (v.x * X.x + v.z * X.z) / l, w = Math.max(0, t - .1), top = Math.max(run, on), gain = run > on ? Math.min((top - on) / 9, w) : 0, far = on * w + (top - on) * (w - gain / 2) * (run > on ? 1 : 0);
    best = Math.min(best, l - far - Math.min(.95, .08 + 4.6 * t * t) /* the last step */ - (q.y > 1.9 ? .75 : 1.12) /* arm and racket */);
  }
  return best;
}
/** Nobody gets there in t seconds, whatever the performances may say (measured over all of them, with room to spare). */
const beyond = (p, q, t) => { const v = p.walk.vel, m = Math.min(t, .4); return Math.hypot(q.x - p.pos.x - v.x * m, q.z - p.pos.z - v.z * m) > 1.5 + 4.2 * t; };
/** The same by the performances themselves: how much further than his run and one long step the best of them would have to carry him (m), at the best moment of the shuttle's way. */
export function misses(p, tr, e) {
  const side = p.side; let best = 9; for (const s of [side, -side]) { p.side = s; for (let t = .16; t < Math.min(tr.time - e - .03, .86) && best > .02; t += .07) { const q = at(tr, e + t); if (q.y < .14 || q.y > 2.3 || beyond(p, q, t)) continue; const k = p.seekAt(V(q.x, q.y, q.z), t, false); if (k) best = Math.min(best, k.step); } } p.side = side; return best;
}
/** The same flight with everything after the moment e told k times as slow (it slows down over a twelfth of a second): the way through the hall stays, so does the place where it comes down. */
export function eased(tr, e, k) {
  const path = [], h = .005, r = 1 - 1 / k, end = tr.time; let u = 0, t = 0; const put = (w) => { const q = at(tr, u); path.push({ t, x: q.x, y: q.y, z: q.z, vx: q.vx * w, vy: q.vy * w, vz: q.vz * w }); };
  for (let i = 0; i < 4000; i++) { const w = u < e ? 1 : 1 - r * smooth(0, .085, t - e); put(w); if (u + h * w >= end) { t += (end - u) / w; u = end; put(w); break; } u += h * w; t += h; }
  return { ...tr, time: t, path, slow: k };
}
/** The earliest moment of the shuttle's way at which one of the performed strokes, with his run and one long step, has the strings there: seconds from now, or null. */
export function reached(p, tr, e, { most = .05, last = 0, part = -1 } = {}) {
  const side = p.side, L = []; let T = null; for (let t = .16, i = 0; t < Math.min(tr.time - e - .03, .86); t += .06, i++) { if (part >= 0 && i % 3 !== part) continue; const q = at(tr, e + t); if (q.y >= .14 && q.y <= 2.3 && !beyond(p, q, t)) L.push([t, V(q.x, q.y, q.z)]); }
  for (const [t, X] of last ? L.slice(-last) : L) { for (const s of [side, -side]) { p.side = s; const k = p.seekAt(X, t, false); if (k && k.step <= most) { T = t; break; } } if (T !== null) break; } p.side = side; return T;
}
/** The dive that meets the shuttle: where on its way, which performance, how fast he has to fly. Null when there is none. net: the yaw of the way to the net; far: how much further than he can fly he still tries; lost: it is down before he can be there, he goes for it all the same. */
export function seek(p, tr, e, { net = p.input.yaw, tmin = .31, tmax = .62, far = .25, side = 0, lost = false, least = 1.9 } = {}) {
  const L = takes(p), W = p.walk, S = W.sim, s = Math.cos(net) < 0 ? 1 : -1; let best = null; if (!L.length || tr.end !== 'floor' && !tr.fell) return null; if (lost) tmin = tmax = clamp(tr.time - e + .05, .35, .46);
  for (let t = tmin; t <= tmax + 1e-6 && (lost || e + t < tr.time - .012); t += .02) {
    const b = lost ? { x: tr.p.x, y: .32, z: tr.p.z, vx: 0, vy: -3, vz: 0 } : at(tr, e + t), X = V(b.x, b.y, b.z); if (X.y > 1 || X.y < .13 || s * X.z < .25) continue;
    for (const K of L) {
      if (X.y < (K.own ? Math.max(.13, K.own[K.M.hit * 3 + 1] - .3) : .26)) continue; const M = K.M, hz = K.fps, i1 = M.hit - hz * t, i0 = clamp(i1, M.from, M.off - 9 * hz / 60), r1 = (M.hit - i0) / (hz * t); if (r1 > 1.4) continue; const Tr = (M.off - i0) / (hz * r1), sh = lerpAt(K.sh, M.hit, V()), hR = Math.sqrt(Math.max(.2, .985 * .985 - (X.y - sh.y) ** 2));
      const from = V(p.pos.x + S.vx * Tr / 2, 0, p.pos.z + S.vz * Tr / 2), H = X.clone().setY(0); let phi = Math.atan2(X.x - from.x, X.z - from.z), Y = 0; if (K.own) { const w = course(K, X, from); if (!w || w.l <= 0) continue; phi = w.phi; Y = phi - K.beta; H.copy(from).add(V(Math.sin(phi), 0, Math.cos(phi)).multiplyScalar(w.l)); }
      else for (let k = 0; k < 4; k++) { Y = phi - K.beta; const E = rotY(V(sh.x, 0, sh.z), Y).add(V(Math.sin(phi), 0, Math.cos(phi)).multiplyScalar(hR)); H.set(X.x - E.x, 0, X.z - E.z); const x = H.x - from.x, z = H.z - from.z; if (Math.hypot(x, z) > .15) phi = Math.atan2(x, z); }
      const a = wrap(phi - net); if (Math.abs(a) > 1.68) continue; /* to the front and to the sides: with his back to the net nobody plays a shuttle lying down */ const l = (H.x - from.x) * Math.sin(phi) + (H.z - from.z) * Math.cos(phi), v = l / (t - Tr / 2), on = S.vx * Math.sin(phi) + S.vz * Math.cos(phi), most = Math.min(FLY, Math.max(0, on) + PUSH * Tr); if (v < least || !lost && v > most + far / (t - Tr / 2)) continue;
      const turn = Math.abs(wrap(Y - (K.R(M.hit, 2) - headAt(K, i0)) - W.yaw)), c = .3 * Math.max(0, v - 3.4) + (K.own ? 2.6 * Math.max(0, Math.abs(X.y - Math.max(.14, K.own[M.hit * 3 + 1])) - .06) : 1.1 * Math.abs(X.y - .45)) + (K.own ? 0 : 8 * Math.max(0, .33 - X.y)) /* a racket on the floor has no room to swing */ + .5 * Math.abs(t - .5) + .35 * turn + (v > most ? 2 : 0) + (side && Math.sign(-a || side) !== side ? .05 : 0) + .4 * Math.abs(r1 - 1);
      if (!best || c < best.c) best = { c, K, X, t, vin: V(b.vx, b.vy, b.vz), phi, Y, H, v: Math.min(v, most), most, short: Math.max(0, v - most) * (t - Tr / 2), a, turn, need: v };
    }
  }
  if (best) best.early = !lost && best.t > tmax - .03 && best.X.y > .5 && tr.time - e - best.t > .06; /* he would have to be off already and meet it high: a moment later it comes to where a flying man has his hand */ return best;
}
/** The shot out of a dive: high and safe, so that there is time to get up. to: { x, z } where he would like it, or nothing. */
export function lift(P, s, to, rnd = Math.random, err = 1) {
  const n = () => (rnd() + rnd() + rnd() - 1.5) / 1.5, x = clamp((to ? to.x : (rnd() * 2 - 1) * 1.1) + .45 * err * n(), -SIDE + .1, SIDE - .1), z0 = (to ? clamp(Math.abs(to.z), 3, 6) : mix(5.1, 5.9, rnd())) + .45 * err * n(); let v = null, c = -9;
  // as high as it goes without falling short: from deep in his own court nobody lifts it steeply over the net
  for (const el of s * P.z < 2 ? [1.42, 1.34, 1.26, 1.18, 1.1, 1.02] /* right under the net only straight up goes over it */ : [1.06, .98, .9, .82, .74]) for (let z = clamp(z0, 1.3, 6.45); z > 1.1; z -= .55) { const w = aim(P, x, -s * z, el, 26); if (!w) continue; const t = trace({ x: P.x, y: P.y, z: P.z, ...w }, .01, false); if (t.end !== 'floor' || (t.over ?? 1) < .35) continue; const k = t.time - .5 * Math.abs(z0 - z); if (k > c) { c = k; v = w; } break; }
  v ||= { vx: -P.x * .6, vy: 17, vz: -s * 19 }; return V(v.vx, v.vy, v.vz).multiplyScalar(1 + .03 * err * n());
}

/** One dive under way: the walker's action, and the racket's. */
export class Dive {
  constructor(p, q, out) {
    const W = p.walk, S = W.sim, d = p.db, { K, X, t } = q, M = K.M, hz = K.fps; this.p = p; this.q = q; this.K = K; this.T = t; this.X = X; this.t = 0; this.dt = 1 / 60; this.landed = false; this.up = false;
    // out of which moment of the run-up: the feet as they are now, in the time there is
    let i0 = M.from, c = 1e9; const fi = Math.floor(W.f), F = d.F, NF = F.length / d.N; for (let i = M.from; i <= M.off - 9 * hz / 60; i++) { const r = (M.hit - i) / (hz * t); if (r < .8 && i > M.from || r > 1.4) continue; let s = 10 * Math.abs(Math.log(Math.max(.2, r))); const f = K.t.start + i; for (let k = 12; k < 28; k++) s += (F[fi * NF + k] - F[f * NF + k]) ** 2; if (s < c) { c = s; i0 = i; } }
    this.i0 = this.i = i0; this.r1 = (M.hit - i0) / (hz * t); this.Tr = (M.off - i0) / (hz * this.r1); this.p0 = V(W.pos.x, 0, W.pos.z); this.v0 = V(S.vx, 0, S.vz); this.side = q.side || -1 /* the back of the hand up: with the arm stretched out ahead of a body that lies face down the forearm need not twist for it */;
    this.aim(q.phi); W.jump(K.t.start + i0); W.action = { kind: 'dive', take: K.t, t: 0, dv: this }; W.rate = 1; this.yaw0 = W.yaw;
    // the racket: how the strings must come, less what the flying body brings with it
    const D = demand(q.vin, out), h = .008, vs = this.shoulder(t + h).sub(this.shoulder(t - h)).divideScalar(2 * h); this.N = D.n; this.v = clamp(1.04 * D.v - vs.dot(D.n), 1, 17);
    const u = V(Math.sin(this.phi), 0, Math.cos(this.phi)), k = u.clone().applyAxisAngle(UP, -.16 * this.side); k.addScaledVector(D.n, -k.dot(D.n)); if (k.length() < .25) k.copy(u).setY(-.6); this.KK = k.normalize(); this.u = u; this.reach();
    this.w = this.v / FLICK; this.a0 = clamp((this.P.y - .09) / (FLICK * Math.max(.35, this.N.y)), .22, .5) /* no wrist lets the racket hang further back */; this.Ts = Math.min(.15, .35 * t); this.n = clamp(this.w * this.Ts / this.a0, 1, 9); this.go = clamp(.03 * this.w, .15, .5); this.ax = this.KK.clone().cross(this.N).normalize();
    this.off = wrap(W.yaw - this.Y - headAt(K, i0) + K.R(M.hit, 2)); /* reach() may have aimed him anew: what he has still to turn is known only now */ const B = p.actor, Sh = B.X[B.i.RightArm]; this.leave = p.club ? { g: p.club.g.clone().sub(Sh), q: p.club.q.clone() } : null;
  }
  /** Direction and pace of the flight for the place of the hit. */
  aim(phi) { const q = this.q, T1 = this.T - this.Tr / 2, from = this.p0.clone().addScaledVector(this.v0, this.Tr / 2), d = q.H.clone().sub(from).setY(0); if (this.K.own) { const w = course(this.K, this.X, from); if (w && w.l > 0) d.set(Math.sin(w.phi), 0, Math.cos(w.phi)).multiplyScalar(w.l); } const l = d.length() || 1; this.phi = l > .15 ? Math.atan2(d.x, d.z) : phi; this.v1 = Math.min(q.most, l / T1); this.H = from.add(d.multiplyScalar(this.v1 * T1 / l)); this.dir = V(Math.sin(this.phi), 0, Math.cos(this.phi)); this.Y = this.phi - this.K.beta; }
  /** He goes so near that the arm is long at the meeting, not stretched out of its joint and not folded. */
  reach() {
    const B = this.p.actor, r = B.arm.r, most = (B.t[r.l].length() + B.t[r.h].length()) * .975, qi = B.clubQ.clone().invert(); this.P = this.X.clone(); if (this.K.own) return;
    for (let k = 0; k < 4; k++) { const S = this.shoulder(this.T), g = this.X.clone().addScaledVector(this.KK, -SWEET), w = g.clone().sub(B.clubP.clone().applyQuaternion(this.turned(this.KK, this.N).multiply(qi))).sub(S), l = w.length(), e = l - most; if (Math.abs(e) < .004) break; const f = w.clone().setY(0).normalize(), m = f.dot(this.dir) * e; this.q.H.addScaledVector(f, clamp(e, -.3, .3)); this.aim(this.phi); if (Math.abs(m) < 1e-4) break; }
    { const S = this.shoulder(this.T), g = this.X.clone().addScaledVector(this.KK, -SWEET), w = g.clone().sub(B.clubP.clone().applyQuaternion(this.turned(this.KK, this.N).multiply(qi))).sub(S), l = w.length(), e = l - most * 1.02; if (e > 0) this.P.addScaledVector(w.multiplyScalar(1 / l), -e); /* too far even so: the arm goes as far as an arm goes, and the shuttle falls in front of it */ }
  }
  turned(k, n) { const z = n.clone().multiplyScalar(this.side), x = k.clone().cross(z).normalize(); z.copy(x).cross(k).normalize(); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, k.clone().normalize(), z)); }
  /** The root t seconds after the beginning, as long as he flies. */
  place(t) { const w = smooth(0, this.Tr, t), a = this.p0.clone().addScaledVector(this.v0, Math.min(t, this.Tr)), b = this.H.clone().addScaledVector(this.dir, this.v1 * (t - this.T)); return a.lerp(b, w); }
  frameAt(t) { const M = this.K.M, hz = this.K.fps; return t < this.T ? this.i0 + hz * this.r1 * t : M.hit + hz * (t - this.T); }
  /** The racket shoulder at that time. */
  shoulder(t) { const i = this.frameAt(t); return rotY(lerpAt(this.K.sh, i, V()), this.Y + headAt(this.K, i) - this.K.R(this.K.M.hit, 2)).add(this.place(t)); }
  /** One step of the way over the floor: the walker's part (Walker.update). */
  step(W, dt) {
    const K = this.K, M = K.M, hz = K.fps, g = W.goal, gl = Math.hypot(g.vx, g.vz), S = W.sim, x0 = W.pos.x, z0 = W.pos.z; this.t += dt; this.dt = dt; let i = this.i, j; W.action.t = this.t;
    if (i < M.down) { j = Math.min(this.frameAt(this.t), M.down); const p = this.place(this.t); W.pos.x = p.x; W.pos.z = p.z; }
    if (i >= M.down || j >= M.down) {
      if (!this.sl) { const s = Math.cos(this.p.input.yaw) < 0 ? 1 : -1, v = this.v1 * .84, room = Math.max(.25, (s * W.pos.z - 1.45) / Math.max(.05, -s * this.dir.z)), a = Math.max(6.4, s * this.dir.z < -.05 ? v * v / 2 / room : 0); this.landed = true; this.sl = { v, a, T: Math.max(.16, (v - 1.1) / a) /* he gets his hands under him while he still slides a little */ }; }
      const L = this.sl; if (i >= M.down && i < M.rise) { L.v = Math.max(0, L.v - L.a * dt); W.pos.x += this.dir.x * L.v * dt; W.pos.z += this.dir.z * L.v * dt; j = Math.min(M.rise, i + dt * hz * clamp((M.rise - M.down) / hz / L.T, .66, 2.6)); if (this.p.input.lull && (this.rest = (this.rest || 0) + dt) < .35) j = Math.min(j, M.rise - 1); /* it is down: he lies there for a moment */ }
      else if (i >= M.rise) { // hands under the chest, a knee, up; a held key hurries him and takes him along
        const T0 = (M.up - M.rise) / hz, r = this.rate = mix(this.rate ?? 1, clamp(T0 / (this.p.input.lull ? 1.05 : gl > .3 ? .74 : .84), .5, 2.2), 1 - Math.exp(-dt * 14)); j = Math.min(M.end, i + dt * hz * r); const a = Math.floor(i), b = Math.floor(j), dx = K.R(Math.min(b + 1, K.t.n - 1), 0) - K.R(b, 0), dz = K.R(Math.min(b + 1, K.t.n - 1), 1) - K.R(b, 1), y = W.yaw - headAt(K, j), c = Math.cos(y), n = Math.sin(y), m = hz * r * dt; L.v = Math.max(0, L.v - L.a * dt);
        W.pos.x += (c * dx + n * dz) * m + this.dir.x * L.v * dt; W.pos.z += (-n * dx + c * dz) * m + this.dir.z * L.v * dt; { const k = smooth(M.up - .35 * (M.up - M.rise), M.up, j); this.kx = (this.kx || 0) + (g.vx * k * .75 - (this.kx || 0)) * (1 - Math.exp(-dt * 9)); this.kz = (this.kz || 0) + (g.vz * k * .75 - (this.kz || 0)) * (1 - Math.exp(-dt * 9)); W.pos.x += this.kx * dt; W.pos.z += this.kz * dt; }
      }
    }
    this.i = j; W.f = K.t.start + j; { const o = this.off * (1 - Math.exp(-dt * 13)), m = 9 * Math.min(1, .3 + this.t / .1) * dt; this.off -= clamp(o, -m, m); } { const f = M.foot ?? M.rise; if (j > f) this.Y += clamp(wrap(g.yaw - W.yaw), -5 * dt, 5 * dt) * smooth(f, f + 8 * hz / 60, j); } /* he turns on the foot he has set down */
    W.yaw = wrap(this.Y + headAt(K, j) - K.R(M.hit, 2) + this.off); const vx = (W.pos.x - x0) / Math.max(1e-4, dt), vz = (W.pos.z - z0) / Math.max(1e-4, dt); Object.assign(S, { x: W.pos.x, z: W.pos.z, vx, vz, ax: 0, az: 0, h: W.yaw, hv: 0 });
    return this.up = j >= M.end - .01 || j >= M.up && gl > .3;
  }
  /** How far the flick has come (rad), 0 = the strings are at the shuttle. */
  angle(t) { const s = t - (this.T - this.Ts); if (s <= 0) return -this.a0; if (t <= this.T) return -this.a0 * (1 - Math.pow(s / this.Ts, this.n)); return this.go * (1 - Math.exp(-this.w * (t - this.T) / this.go)); }
  /** The racket round the meeting, at any time: hand and head go up through the shuttle's place, and with the shoulder. */
  flick(t) { const a = this.angle(t), k = this.KK.clone().applyAxisAngle(this.ax, a), n = this.N.clone().applyAxisAngle(this.ax, a), g = this.P.clone().addScaledVector(this.KK, -SWEET).addScaledVector(this.N, (FLICK - SWEET) * a).add(this.shoulder(Math.min(t, this.T + .05))).sub(this.shoulder(this.T)); if (g.y < .06) g.y = .06; return { g, q: this.turned(k, n) }; }
  /** What the physics asks for: the racket at share u of the last frame. */
  at(u) { return this.flick(this.t - this.dt * (1 - u)); }
  /** The racket that is seen, and how much of the arm is the performance's own. Sh: the shoulder now. */
  racket(W) {
    if (this.K.own) { const at = (i, yaw, pos) => rotY(lerpAt(this.K.own, i, V()), yaw).add(pos), left = this.T - this.t, f = this.flick(this.t); if (left > 0) { /* where his strings will be at the meeting, and what is missing to the shuttle */ const M = this.K.M, E = this.X.clone().sub(at(M.hit, this.Y, this.place(this.T))); const l9 = E.length(), b9 = E.clone().multiplyScalar(clamp(l9 - .2, 0, .36) / Math.max(1e-6, l9)), S9 = this.shoulder(this.T).add(b9), far = V().copy(this.X).sub(S9), l8 = far.length(), out = l8 - .955 * this.p.actor.armLong(); if (out > 0) b9.addScaledVector(far, Math.min(out, .3) / l8); b9.y = Math.max(-.16, b9.y); this.body9 = b9; this.E = E.sub(b9).clampLength(0, .6); } this.was9 = at(this.i, W.yaw, W.pos); const w = left > 0 ? smooth(Math.min(.26, this.T * .7), 0, left) : 1 - smooth(.02, .24, -left); if (this.body9) this.body = this.body9.clone().multiplyScalar(left > 0 ? w : 1 - smooth(.04, .5, -left)); return { g: f.g, q: f.q, nat: 1, nudge: this.E ? this.E.clone().add(this.body9).multiplyScalar(w) : null, seen: { at: this.was9, w }, pole: V(0, -1, 0) }; }
    const t = this.t, M = this.K.M, i = this.i, Sh = rotY(lerpAt(this.K.sh, i, V()), W.yaw).add(W.pos), dir = this.dir; let r;
    { const f = this.flick(t); if (t > this.T + .05) f.g.add(Sh).sub(this.shoulder(this.T + .05)); r = f; const w = smooth(0, Math.max(.12, this.T - this.Ts + .03), t); if (w < 1 && this.leave) { const y = Q().setFromAxisAngle(UP, wrap(W.yaw - this.yaw0)); r = { g: this.leave.g.clone().applyQuaternion(y).add(Sh).lerp(f.g, w), q: y.multiply(this.leave.q).slerp(f.q, w) }; } }
    const w = smooth(this.T + .05, this.T + .3, t); if (w > 0) { // the arm comes down long in front of him, the racket flat over the floor
      const rt = V(-dir.z, 0, dir.x), a = dir.clone().addScaledVector(rt, .22).normalize(), k = dir.clone().addScaledVector(rt, -.05).setY(.06).normalize(), z = UP.clone().multiplyScalar(this.side); z.addScaledVector(k, -z.dot(k)).normalize(); const x = k.clone().cross(z).normalize(), g = Sh.clone().addScaledVector(a, .47); g.y = Math.max(.075, Sh.y - .3); r = { g: r.g.lerp(g, w), q: r.q.slerp(Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, k, z)), w) }; }
    const n = (M.up - M.rise) / 10; return { ...r, nat: smooth(M.rise - 2 * n, M.rise + 1.5 * n, i) * (1 - smooth(M.up - 2 * n, M.up + n, i)), pole: V(-dir.z, 0, dir.x).multiplyScalar(.8).addScaledVector(UP, mix(-.5, .25, smooth(this.T, this.T + .2, t))) };
  }
}
