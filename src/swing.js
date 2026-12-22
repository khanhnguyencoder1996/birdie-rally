// The racket's way through the place the player points at.
// Everything follows from that place against the body: how the shaft lies, where the strings face at the meeting
// point, the plane of the swing. The racket turns in that plane about the shoulder side; time early or late, or a place
// further forward or back, and the strings face another way. Nothing here knows where the shuttle should go.
import * as T from 'three';
import { clamp, mix, smooth } from './flight.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), m = new T.Matrix4();
export const SWEET = .47;
/* the neutral face looks at the middle of the far court, as players stand to it; how much of that */
const MID = 1;
/* met to one side of the body the shuttle goes to that side: a quarter of a radian is a corner */
const LAT = .27;
/* a shuttle that comes across the court would go on across: the strings turn against it. The turn that sends it off in direction go */
const BACK = .85, facing_ = (go, c, p) => { const J = 1.6 * speed(c, p).v, x = c.vin.dot(c.r), z = Math.max(0, -c.vin.dot(c.f)); return Math.atan2(Math.sin(go) * J - x, Math.cos(go) * J + z); };
export const facing = (yaw) => ({ f: V(Math.sin(yaw), 0, Math.cos(yaw)), r: V(-Math.cos(yaw), 0, Math.sin(yaw)) });
const rot = (v, a, t) => v.clone().applyAxisAngle(a, t);

/** What the place is, seen from the racket shoulder. side: +1 forehand, -1 backhand. */
export function read(P, S, yaw, side) {
  const { f, r } = facing(yaw), d = P.clone().sub(S), R = d.length() || 1e-4; d.divideScalar(R);
  const x = d.dot(r), z = d.dot(f), az = Math.atan2(x, Math.max(z, -.3) + 1e-6), el = Math.asin(clamp(d.y, -1, 1));
  const high = smooth(.42, .95, el), low = smooth(-.3, -.75, el), front = S.wrong ? S.wrong[side > 0 ? 3 : 2] * (1 - high) * (1 - low) : (1 - high) * (1 - low) * (1 - (side > 0 ? smooth(.04, -.3, az) : smooth(.4, 1, -az)));
  // the face the place does not ask for (inside face on the left, outside face on the right): the shaft points out past the body, as in a body defence
  const cross = S.wrong ? S.wrong[side > 0 ? 1 : 0] : (1 - high) * smooth(-1.15, -.8, el) * (side > 0 ? smooth(.04, -.3, az) : S.turned ? smooth(-.1, .4, az) : smooth(-.45, -.05, az)); // turned: the trunk has come round with the stroke, a shuttle ahead is in front of the outside face
  return { vin: S.vin || null, aid: S.aid ?? 1, aim: S.aim || 0, mid: Math.atan2(-P.x * r.x * .8, Math.abs(P.z) + 4), lane: S.wrong ? S.wrong[4] : az, d, R, f, r, az, el, high, low, front, side, cross, up: S.up || 0, z: Math.abs(P.z), y: P.y }; // S.up: off the ground in a jump, 0..1
}
/** Speed of the strings' middle that this place and this force give. From under, the arm lifts: full force at the net is a shuttle on the far base line. */
export function speed(c, p) { const { side, low, high, front } = c, under = smooth(1.5, .8, c.y), top = side > 0 ? mix(mix(19, 13.5, under), 33 + 5 * c.up, high) : mix(mix(16, 12, under), 21, high); return { top, v: mix(5.2, mix(top, 11, front * .8), Math.pow(p, 1.12)) }; }
/** About how fast the shuttle leaves, and how far the strings must open for it to leave at elevation e: they face between the way it came and the way it goes. */
const off = (c, p) => 1.6 * speed(c, p).v + (c.vin ? .45 * Math.max(0, -c.vin.dot(c.f)) : 0);
const tilt = (e, c, J) => { const fall = c.vin ? -c.vin.y : 3.5 + 2.5 * c.high, z = c.vin ? Math.max(0, -c.vin.dot(c.f)) : 0; return Math.min(1.25, z ? Math.atan2(Math.sin(e) * J + fall, Math.cos(e) * J + z) : e + Math.asin(clamp(fall * Math.cos(e) / J, 0, .6))); };
/** The flattest the strings may face from here for a shuttle of that speed to pass the tape: a slow one falls sooner, so a soft stroke opens the face more. */
export function clear(c, p) {
  const J = off(c, p), s = Math.max(.3, c.z), D = .2185, u = Math.exp(Math.min(2.2, D * s)), k = D * J, drop = 9.81 / (2 * k * k) * (u * u / 2 - .5 - Math.log(u)), e = Math.atan((1.78 - c.y + drop) / s);
  return tilt(e, c, J);
}
/** The most the strings may open for a flat, hard shot from here to come down inside the far line. */
export function inside(c, p) {
  const J = off(c, p), s = Math.max(.3, c.z) + 6.15, D = .2185, u = Math.exp(D * s), k = D * J, drop = 9.81 / (2 * k * k) * (u * u / 2 - .5 - Math.log(u)), e = Math.atan((drop - c.y) / s);
  return tilt(e, c, J);
}
/** How the racket lies when the strings are at height h in direction c.d: the way it faces (N) and its shaft (K).
 *  idle 1 = carried in front, head up; 0 = as it must be to meet a shuttle there. */
export function lay(c, h, p, idle = 0, want = null) {
  // the steepest the body will close the strings from here: as far down as the net lets a shuttle go (tape 1.55, a hand's breadth over it)
  const { f, r, d, az, high, low, front, side } = c, down = -Math.atan((c.y - 1.7) / Math.max(1, c.z)), zf = clamp(d.dot(f), -.4, 1), sg = side > 0 ? 1 : -1;
  // a place out in front sends across the body, one beside or behind sends out past the line on that side
  const lat = Math.max(d.dot(r) * c.R + .17, high > .99 ? -.28 : -9) /* over the other shoulder it is the reach that is long, not the shot that is wide */, go = want ? 0 : MID * mix(.3, 1, c.aid) * clamp(c.mid, -.4, .4) + LAT * Math.tanh((lat - (side > 0 ? mix(.34, .28, high) : mix(.06, .26, high))) / .45) + .22 * Math.tanh(c.aim * r.x / .3), turn = want || !c.vin ? go : go + BACK * c.aid * clamp(facing_(go, c, p) - go, -.3, .3); // the court is 5.2 m wide: a quarter of a radian each way is its corners
  // low places open the strings, high ones in front close them, high ones over the head open them again
  const side0 = mix(.06, .95, smooth(1.7, .3, h)) + (1 - p) * .2 * smooth(1.9, 1.2, h), over = mix(.62 - .8 * p * smooth(5.2, 2.8, c.z), clamp(down + .1 + (1 - p) * .1, -.4, .1), smooth(.12 - .5 * c.up, .72 - .2 * c.up, zf)) + (1 - p) * .1;
  const net = mix(mix(1.14, mix(.92, .5, smooth(.5, 1.45, h)), Math.sqrt(p)), clamp(down + .04 + (1 - p) * .08, -.3, .3), smooth(1.45, 1.7, h));
  const lay1 = mix(mix(side0, net, front), over, high), lay0 = want ? lay1 : mix(Math.min(lay1, mix(lay1, inside(c, p), c.aid)), lay1, smooth(.34, .55, lay1)), lift = want ? lay0 : mix(Math.max(lay0, clear(c, p)), lay0, clamp(idle, 0, 1));
  const N = want ? want.clone() : rot(f, UP, -turn).multiplyScalar(Math.cos(lift)).addScaledVector(UP, Math.sin(lift));
  const K = d.clone().addScaledVector(UP, (side > 0 ? .55 : .3) * (1 - high) * (1 - low) + .1 * low); if (side < 0) K.addScaledVector(r, -.15 * (1 - high));
  const kill = smooth(1.45, 1.7, h), wide = sg > 0 ? smooth(.05, .8, c.lane) : 1; K.lerp(d.clone().multiplyScalar(.9).addScaledVector(r, ((sg > 0 ? .85 : -.8) + sg * 1.6 * smooth(.45, 1.15, h) * p) * mix(.25, 1, wide)).addScaledVector(UP, 1.1 * (1 - wide) * smooth(.7, 1.2, h)).lerp(UP.clone().multiplyScalar(.75).addScaledVector(f, .4).addScaledVector(r, sg * .15), kill), front);
  if (c.cross) { // the shaft's angle in the plane across the body, from the outside (0) through up; always by way of up
    const o = r.clone().multiplyScalar(-sg); K.normalize(); let a = Math.atan2(K.y, K.dot(o)); if (a < -1.6) a += 2 * Math.PI;
    a = mix(a, mix(-.85, .8, smooth(.55, 1.45, h)), c.cross); const z = K.dot(f) * (1 - c.cross); K.copy(o).multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)).addScaledVector(f, z);
  }
  K.addScaledVector(N, -K.dot(N)).normalize();
  { // down in a lunge the shoulder is low too: the shaft lies flatter in the strings' plane, so that the hand is not over it (the joint is about .1 m under the place d counts from)
    const most = (1 - idle) * (1 - high), y = Math.min(0, (d.y * c.R + .2) / SWEET), H = V().crossVectors(UP, N), l = H.length(); if (most > 0 && K.y < y && l > .2) { H.multiplyScalar(1 / l); const E = V().crossVectors(N, H), b = clamp(mix(K.y, y, most) / E.y, -1, 1), s = Math.abs(K.dot(H)) > .02 ? Math.sign(K.dot(H)) : Math.sign(H.dot(r) * sg) || 1; K.copy(E).multiplyScalar(b).addScaledVector(H, s * Math.sqrt(1 - b * b)); }
  }
  if (idle > 0) { const k = idle * (1 - low) * (1 - .8 * high), Ki = UP.clone().multiplyScalar(.5).addScaledVector(f, .3).addScaledVector(d, .1).addScaledVector(r, side > 0 ? -.62 : -.7).normalize(); K.lerp(Ki, k).normalize(); N.lerp(f, k); N.addScaledVector(K, -N.dot(K)).normalize(); }
  return { N, K };
}
/** Distance from the shoulder to the strings' middle that leaves the elbow comfortably bent. */
export function reach(c, K, full = false) { const ext = (full ? mix(.545, .6, c.high) : mix(mix(.51, .6, c.high), .53, c.low)) + .11 * c.front * (1 - .75 * c.cross), k = c.d.dot(K); return Math.max(.42, SWEET * k + Math.sqrt(Math.max(.012, ext * ext - SWEET * SWEET * (1 - k * k)))); }
/** A stroke through P. p: 0..1 force; roll: wrist (rad); want: { n, v } for a hitter that has already chosen (the opponent). */
export function stroke(P, S, yaw, side, p, roll = 0, want = null, idle = 0) {
  const c = read(P, S, yaw, side), { f, r, high, low, front } = c, { N, K } = lay(c, P.y, p, idle, want?.n);
  if (roll) N.applyAxisAngle(K, roll * side);
  const axis = K.clone().cross(N).normalize(), G = P.clone().addScaledVector(K, -SWEET);
  const pivot = S.clone(); if (side > 0) pivot.addScaledVector(r, .1 * (1 - high) * (1 - front)).addScaledVector(f, -.04 * (1 - high)); else pivot.addScaledVector(f, .2 * (1 - high)).addScaledVector(r, -.06);
  const arm = G.clone().sub(pivot), kap = mix(.5, .42, front) * smooth(-.22, .04, arm.dot(K)); // where the arm's circle would carry the hand back against the hit, forearm and wrist do it alone
  const sp = speed(c, p), top = sp.top, v = want?.v ?? sp.v, tip = (a) => { const q = along({ ...c, P, axis, arm, kap, N, K, G, pivot, S, arc: 1.5, p, side }, a); return q.g.addScaledVector(V(0, SWEET, 0).applyQuaternion(q.q), 1); }, e = want ? .02 : .1, gain = Math.max(.2, v / 56, tip(e).sub(tip(-e)).dot(N) / (2 * e)), w = v / gain;
  const big = side > 0 ? mix(mix(2.15, 2.1, low), 2.85, high) : mix(mix(1.75, 1.8, low), 2.1, high);
  const q = want ? clamp((v - 5) / (top - 5), 0, 1) : p, arc = mix(.62, mix(big, mix(1, .6, smooth(1.45, 1.7, P.y)), front), Math.pow(q, .85)) * mix(1, .6, c.cross), follow = mix(.45, side > 0 ? mix(1.6, 2.75, high) : 1.25, Math.sqrt(q)) * mix(1, .7, front);
  const n = 2.5, time = clamp(n * arc / w, .135, .27);
  return { ...c, P: P.clone(), S: S.clone(), N, K, axis, G, pivot, arm, kap, w, v, arc, follow, time, side, p: q, yaw, roll };
}
/** Racket pose at angle a in the swing's plane (0 = meeting the shuttle, negative = still drawn back). */
export function along(st, a, out = {}) {
  const { axis, arm, kap, high, low, front, side, f, r } = st, back = smooth(0, st.arc + .4, -a), thru = smooth(0, 2.2, a);
  const q = kap * a - (side < 0 ? .7 * smooth(.3, 1.4, -a) * (1 - high * .5) : .2 * smooth(.3, 1.4, -a) * (1 - high)), h = arm.clone().applyAxisAngle(axis, q).multiplyScalar(mix(1, mix(.86, .66, high), back) * mix(1, .82, thru));
  const g = st.pivot.clone().add(h).addScaledVector(r, -.34 * high * Math.max(0, side) * smooth(.5, 2.4, a)).addScaledVector(UP, -.06 * high * smooth(.8, 2.4, a));
  g.addScaledVector(UP, -.13 * front * back).addScaledVector(r, .07 * front * back); if (st.lag) g.addScaledVector(st.lag, smooth(.05, 1.1, -a) + .6 * smooth(.4, 1.6, a));
  // these only shape the way in and out: within reach of an early or a late meeting the hand keeps to its circle, or the hit has another speed than the arm gave it
  const off = a < 0 ? smooth(.12, .55, -a) : smooth(.55, 1.4, a);
  // keep the handle clear of the ribs
  const o = g.clone().sub(st.S).addScaledVector(r, .17), fz = o.dot(f), fx = o.dot(r); if (o.y < .12) { const need = .27 * Math.sqrt(Math.max(0, 1 - (fx / .36) ** 2)); if (fz < need) g.addScaledVector(f, (need - fz) * smooth(.12, -.02, o.y) * mix(.15, 1, smooth(-.62, -.3, o.y)) * smooth(.15, 1.3, Math.abs(a))); }
  // across the chest the hand stays in front of it
  if (side < 0 && high < 1) { const e = g.clone().sub(st.S), x = e.dot(r), need = .34 * smooth(-.02, -.3, x) * (1 - high), z = e.dot(f); if (z < need) g.addScaledVector(f, (need - z) * off); const over = -.4 - x; if (over > 0) g.addScaledVector(r, over * (1 - high) * off); }
  // drawn back for a shuttle on the racket side, the hand waits beside the shoulder and under the eyes
  if (side > 0 && high < 1) { const e = g.clone().sub(st.S), w = smooth(.15, .9, -a) * (1 - high) * smooth(-.05, .35, st.P.clone().sub(st.S).dot(r)), dx = .12 - e.dot(r), dy = clamp((st.P.y - st.S.y) * .75, -.34, -.1) - e.y; if (dx > 0) g.addScaledVector(r, dx * w); if (dy < 0) g.addScaledVector(UP, dy * w); }
  // and for a shuttle on the other side the outside face waits at that hip, the elbow toward the shuttle
  if (side < 0 && high < 1) { const e = g.clone().sub(st.S), t = st.P.clone().sub(st.S).dot(r), w = smooth(.15, .9, -a) * (1 - high) * smooth(-.05, -.5, t), dx = -.27 - e.dot(r), y1 = mix(-.12, -.3, low), dy = y1 - e.y; if (dx < 0) g.addScaledVector(r, dx * w); g.addScaledVector(UP, dy * w * .8); const dz = .27 - g.clone().sub(st.S).dot(f); if (dz > 0) g.addScaledVector(f, dz * w); }
  // into and through a hit beside or in front of the body the arm stays long for a while: the hand does not fall back to the chest with the strings still on their way
  if (high < 1 && (a < 0 || side > 0)) { const C = st.S.clone(); if (st.lag) C.add(st.lag); const e = g.clone().sub(C), l = e.length(), min = st.G.distanceTo(C) * (a > 0 ? mix(1, .88, smooth(.3, 1.7, a)) : side > 0 ? mix(1, .55, smooth(.2, 1.9, -a)) : mix(1, .5, smooth(.1, 1.3, -a))); if (l < min) g.addScaledVector(e, (min / l - 1) * (1 - high) * smooth(0, .14, Math.abs(a))); }
  // drawn back or gone through, the hand never leaves the arm's length
  if (high < 1) { const e = g.clone().sub(st.S), l = e.length(), max = Math.max(.5, st.G.distanceTo(st.S)); if (l > max) g.addScaledVector(e, (max / l - 1) * (1 - high) * smooth(.04, .25, Math.abs(a))); }
  const K = st.K.clone().applyAxisAngle(axis, a), N = st.N.clone().applyAxisAngle(axis, a);
  { // the shaft and the hand go round the head, not through it
    const C = st.S.clone().addScaledVector(r, -.17).addScaledVector(UP, .25).addScaledVector(f, .03), far = off * (side > 0 ? 0 : 1); if (far > 0) { const w = C.clone().sub(g), u = clamp(w.dot(K), -.12, .62), n = g.clone().addScaledVector(K, u).sub(C), l = n.length(), need = mix(.23, .17, smooth(0, .2, u)); if (l < need) { const D = f, b = n.dot(D); g.addScaledVector(D, (Math.sqrt(Math.max(0, b * b - l * l + need * need)) - b) * far); } }
  }
  const pron = (side > 0 ? -mix(.5, .9, high) : .5) * smooth(.12, 1.5, -a) + (side > 0 ? mix(.45, 1.1, high) : -.4) * smooth(.15, 1.6, a) * st.p;
  N.applyAxisAngle(K, pron * (1 - front * .6));
  return pack(g, K, N, side, out);
}
export function pack(g, K, N, side, out = {}) { // shaft = local +y, strings face local +-z; the hand turns the other face forward on the backhand
  const z = N.clone().multiplyScalar(side), x = K.clone().cross(z).normalize(); z.copy(x).cross(K).normalize();
  out.g = g; out.q = (out.q || new T.Quaternion()).setFromRotationMatrix(m.makeBasis(x, K.clone().normalize(), z)); return out;
}
/** Angle in the plane at time t after release, for a swing that meets at st.time (or a nudged time).
 *  The racket is at its speed a little before and after the meeting, so a hit a hair early or late is still a full hit. */
const HOLD = .018, power = (st, T) => clamp(st.w * T / Math.max(.2, st.arc - st.w * HOLD), 1.3, 4.5);
export function angle(st, t, time = st.time) {
  const T = time - HOLD, w = st.w, n = power(st, T);
  if (t <= T) return -w * HOLD - w * T / n * (1 - Math.pow(clamp(t / T, 0, 1), n));
  if (t <= time + HOLD) return w * (t - time);
  const k = st.follow / w; return w * HOLD + st.follow * (1 - Math.exp(-(t - time - HOLD) / k));
}
export const loaded = (st) => -st.w * HOLD - Math.min(Math.max(.2, st.arc - st.w * HOLD), st.w * (st.time - HOLD) / power(st, st.time - HOLD));
export function pole(st, a) { // where the elbow points
  const { f, r, high, low, front, side } = st, back = smooth(0, 1.6, -a), P = V();
  if (side > 0) P.addScaledVector(r, mix(.55, 1, high)).addScaledVector(UP, mix(-.85, mix(-.15, .45, back), high)).addScaledVector(f, mix(-.35, mix(.45, .25, back), high));
  else P.addScaledVector(r, mix(.75, 1, high)).addScaledVector(UP, mix(-.45, .35, high)).addScaledVector(f, mix(.35, .75, back));
  return P.lerp(V().addScaledVector(r, .6).addScaledVector(UP, -.8), front * .7).normalize();
}
