// One body: the walker's pose on the skeleton, the stroke's trunk on top, feet held on the floor, the arm solved to the racket.
import * as T from 'three';
import { clamp, mix, smooth } from './flight.js';
import { Life } from './live.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
const PARENT = { Spine1: 'Hips', Spine2: 'Spine1', Chest: 'Spine2', Neck1: 'Chest', Neck2: 'Neck1', Head: 'Neck2', HeadEnd: 'Head', LeftShoulder: 'Chest', LeftArm: 'LeftShoulder', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm',
  RightShoulder: 'Chest', RightArm: 'RightShoulder', RightForeArm: 'RightArm', RightHand: 'RightForeArm', LeftLeg: 'Hips', LeftShin: 'LeftLeg', LeftFoot: 'LeftShin', LeftToeBase: 'LeftFoot', RightLeg: 'Hips', RightShin: 'RightLeg', RightFoot: 'RightShin', RightToeBase: 'RightFoot' };
const m4 = new T.Matrix4(), t1 = V(), t2 = V(), t3 = V(), q1 = Q(), q2 = Q();
const basis = (a, b) => { const x = a.clone().normalize(), z = x.clone().cross(b).normalize(), y = z.clone().cross(x); return Q().setFromRotationMatrix(m4.makeBasis(x, y, z)); };
export const ARM = .287368 + .271337, SWEET = .47;

/** Between two ways of lying, by a share. Near half a turn apart there are two ways round, and the shorter one changes sides from one frame to the next: the way taken a moment ago is kept. */
export class Ways {
  constructor() { this.m = new Map(); }
  q(key, a, b, w, now) {
    const r = rotv(Q().copy(b).multiply(Q().copy(a).invert()), V()), l = r.length(), m = this.m.get(key), fresh = m && now - m.at < .06; let off = fresh ? m.off : null; if (fresh && l > 1.6) { const o = r.clone().multiplyScalar(1 - 2 * Math.PI / l); if (o.length() < (w > .1 && w < .9 ? 3.9 : 3.4) /* past that it would go nearly all the way round; with hardly any share in it the change of side is not seen */ && o.distanceTo(m.r) < r.distanceTo(m.r)) r.copy(o); else if (o.distanceTo(m.r) < r.distanceTo(m.r)) off = (off || Q()).clone().multiply(turnq(o.multiplyScalar(w), Q())).multiply(turnq(r.clone().multiplyScalar(w), Q()).invert()); }
    if (off) { off = off.clone().slerp(Q(), 1 - Math.exp(-Math.max(0, now - m.at) * 15)); if (2 * Math.acos(Math.min(1, Math.abs(off.w))) < .01) off = null; } /* where it has to change sides, the difference is given back softly */
    this.m.set(key, { r: r.clone(), at: now, off }); const out = turnq(r.multiplyScalar(w), Q()).multiply(a).normalize(); return off ? out.premultiply(off).normalize() : out;
  }
}
export class Actor {
  constructor(scene, model, names, grasp) {
    this.group = new T.Group(); this.group.add(model); scene.add(this.group); this.model = model;
    const node = (n) => model.getObjectByName(n);
    this.names = names; this.bone = names.map(node); this.i = Object.fromEntries(names.map((n, k) => [n, k])); this.par = names.map((n) => this.i[PARENT[n]] ?? -1);
    this.t = this.bone.map((b) => b.position.clone()); this.rest = this.bone.map((b) => b.quaternion.clone());
    this.L = names.map(Q); this.W = names.map(Q); this.X = names.map(() => V());
    this.club = null; model.traverse((o) => { if (/_Racket$/.test(o.name)) this.club = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } });
    this.clubP = this.club.position.clone(); this.clubQ = this.club.quaternion.clone();
    for (const [n, q] of Object.entries(grasp)) node(n).quaternion.fromArray(q);
    // the free hand's fingers: open, or closed on a shuttle's feathers (the grip mirrored, half way)
    this.pinchW = 0; this.fingers = Object.entries(grasp).map(([n, q]) => { const b = node(n.replace('Right', 'Left')); return b && { b, a: b.quaternion.clone(), q: Q().set(q[0], -q[1], -q[2], q[3]), k: /Thumb/.test(n) ? .8 : /Index|Middle/.test(n) ? .62 : .8 }; }).filter(Boolean); this.tips = ['LeftHandThumb4', 'LeftHandIndex4', 'LeftHandMiddle4'].map(node).filter(Boolean);
    const I = this.i, hinge = (u, l, e) => { const u0 = this.t[l].clone().normalize(), l0 = this.t[e].clone().normalize(), h0 = u0.clone().cross(l0.clone().applyQuaternion(this.rest[l])).normalize(); return { u0: basis(u0, h0).invert(), l0: basis(l0, h0.clone().applyQuaternion(this.rest[l].clone().invert())).invert() }; };
    this.arm = { r: { u: I.RightArm, l: I.RightForeArm, h: I.RightHand, s: I.RightShoulder, ...hinge(I.RightArm, I.RightForeArm, I.RightHand) }, l: { u: I.LeftArm, l: I.LeftForeArm, h: I.LeftHand, s: I.LeftShoulder, ...hinge(I.LeftArm, I.LeftForeArm, I.LeftHand) } };
    this.eye = node('LeftEye').position.clone().lerp(node('RightEye').position, .5);
    { const n = (k) => node('LeftHand' + k), a = n('Index1') || n('Index2'), b = n('Pinky1') || n('Pinky2') || n('Ring1'), c = n('Middle1') || n('Middle2'), I2 = this.i, up = (o) => { const p = o.position.clone(); for (let q = o.parent; q && q !== this.bone[I2.LeftHand]; q = q.parent) p.applyQuaternion(q.quaternion).add(q.position); return p; }; this.palm0 = a && b && c ? up(c).cross(up(a).sub(up(b))).normalize() : null; } /* which way the free hand's palm looks, in the hand's own frame */
    this.lock = [0, 1].map(() => ({ on: false, p: V(), off: V(), vel: V(), was: null, now: V(), step: null, y: 0, tw: 0, h: 0, clear: 0, wait: 0, roll: 0 })); this.sag = 0;
    this.report = { reach: 0, twist: 0, slide: 0 }; this.sink = 0; this.life = new Life(this, names.length + (this.club.name.charCodeAt(0) % 7));
  }
  fk(from = 0) { for (let j = from; j < this.L.length; j++) { const p = this.par[j]; if (p < 0) continue; this.W[j].copy(this.W[p]).multiply(this.L[j]); this.X[j].copy(this.t[j]).applyQuaternion(this.W[p]).add(this.X[p]); } }
  setW(j, w) { this.L[j].copy(this.W[this.par[j]]).invert().multiply(w).normalize(); }
  turn(j, axis, a) { if (Math.abs(a) < 1e-5) return; q1.setFromAxisAngle(axis, a).multiply(this.W[j]); this.setW(j, q2.copy(q1)); this.fk(j); }
  aimBone(j, child, to, w = 1) { // smallest turn of bone j that points its child at `to`
    t1.copy(this.X[child]).sub(this.X[j]).normalize(); t2.copy(to).sub(this.X[j]).normalize(); q1.setFromUnitVectors(t1, t2); if (w < 1) q1.slerp(q2.identity(), 1 - w); q1.multiply(this.W[j]); this.setW(j, q2.copy(q1)); this.fk(j);
  }
  limb(u, l, e, goal, pole) { // keeps the pose's own twist: for legs and the free arm
    const a = this.t[l].length(), b = this.t[e].length(), S = this.X[u].clone(), d = goal.clone().sub(S); let D = d.length(); const max = (a + b) * .9985; if (D > max) { d.multiplyScalar(max / D); D = max; } D = Math.max(D, Math.abs(a - b) + .01);
    const dir = d.clone().normalize(), k = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - k * k));
    const p = pole.clone().sub(S); p.addScaledVector(dir, -p.dot(dir)).normalize();
    const E = S.clone().addScaledVector(dir, k).addScaledVector(p, h), G = S.addScaledVector(dir, D);
    this.aimBone(u, l, E); this.aimBone(l, e, G);
  }
  /** Where round the line from shoulder to hand the elbow goes, and how the racket is rolled about its own handle while no shuttle is near
   *  (slack 0..1: players carry it edge on and turn the face out just before the hit). The stroke wishes for a side of the elbow (want); within
   *  that both go where forearm and wrist can follow (a forearm turns about 85 degrees each way, a wrist folds the shaft back to about 115),
   *  clear of the ribs, without a jump. */
  elbow(S, dir, k, h, a, D, want, hq, q, slack) {
    const A = this.arm.r, side = V().crossVectors(dir, want), K = V(0, 1, 0).applyQuaternion(q), hrest = Q().copy(this.rest[A.h]), C0 = this.X[0], cx = this.X[this.i.Neck1].clone().sub(C0), cl = cx.lengthSq(), u = V(), E = V(), f = V(), hx = V(), m = V(), old = this.el0 && this.el0.clone().add(S), r0 = this.roll0 || 0;
    const at = (phi) => { // everything that does not depend on the roll
      const c = Math.cos(phi), s = Math.sin(phi); u.copy(dir).multiplyScalar(k).addScaledVector(want, h * c).addScaledVector(side, h * s).normalize(); E.copy(S).addScaledVector(u, a); f.copy(S).addScaledVector(dir, D).sub(E).normalize(); hx.crossVectors(u, f).normalize();
      const bend = Math.acos(clamp(K.dot(f), -1, 1)), t = clamp(m.copy(E).sub(C0).dot(cx) / cl, 0, 1.1), rib = m.copy(C0).addScaledVector(cx, t).distanceTo(E), jump = old ? E.distanceTo(old) : 0;
      return { w: basis(f, hx).multiply(A.l0).multiply(hrest).invert(), f: f.clone(), v: (Math.max(0, bend - 2) / .4) ** 2 + (Math.max(0, .21 - rib) / .05) ** 2 + 1.6 * phi * phi + (this.below || 0) * (Math.max(0, E.y - S.y + .13) / .07) ** 2 /* in defence the elbow stays under the shoulder */ + (jump / .13) ** 2 + this.calm * (Math.max(0, jump - .06) / .03) ** 2 + (this.firm || 0) * (jump / .02) ** 2 };
    };
    const rolled = (r) => q1.setFromAxisAngle(K, r).multiply(hq), twist = (P, h1) => { const rel = h1.clone().multiply(P.w); let tw = 2 * Math.atan2(rel.x * P.f.x + rel.y * P.f.y + rel.z * P.f.z, rel.w); return tw - 2 * Math.PI * Math.round(tw / (2 * Math.PI)); };
    const cost = (P, r, h1) => P.v + (Math.max(0, Math.abs(twist(P, h1)) - 1.3) / .4) ** 2 + .12 * r * r + (slack ? ((r - r0) / .5) ** 2 : 0);
    const top = 2.2 * slack, R = slack ? [-1, -.8, -.6, -.4, -.2, 0, .2, .4, .6, .8, 1].map((x) => x * top).concat(clamp(r0, -top, top)) : [0], H = R.map((r) => rolled(r).clone()); let best = null;
    for (let i = -8; i <= 8; i++) { const P = at(i * .17); R.forEach((r, j) => { const v = cost(P, r, H[j]); if (!best || v < best.v) best = { v, phi: i * .17, r }; }); }
    if (slack) { const P = at(best.phi), e = top * .1; const l = cost(P, best.r - e, rolled(best.r - e).clone()), g = cost(P, best.r + e, rolled(best.r + e).clone()), den = l + g - 2 * best.v; if (den > 1e-6) best.r = clamp(best.r + clamp(.5 * e * (l - g) / den, -e, e), -top, top); }
    { const e = .085, h1 = rolled(best.r).clone(), v0 = cost(at(best.phi), best.r, h1), l = cost(at(best.phi - e), best.r, h1), g = cost(at(best.phi + e), best.r, h1), den = l + g - 2 * v0; if (den > 1e-6) best.phi += clamp(.5 * e * (l - g) / den, -e, e); }
    const p = want.clone().multiplyScalar(Math.cos(best.phi)).addScaledVector(side, Math.sin(best.phi)); this.el0 = dir.clone().multiplyScalar(k).addScaledVector(p, h).normalize().multiplyScalar(a); this.roll0 = best.r; this.report.phi = best.phi; this.report.roll = best.r; return p;
  }
  /** Solve the right arm for a racket pose. Returns how far the hand stayed from the handle (m). */
  /** The racket hand goes round the front of its own shoulder, never through it: on a run that turned him about it was drawn in to four centimetres from the joint, and the elbow swung round in one frame. */
  /** c.due: { left: time to the hit, f: where the hand has to be then, seen from the shoulder }. The hand is never further from there than it can still go (from rest to 14 m/s in the last .11 s), and on its way it goes round the shoulder, by the racket side. */
  intime(c) {
    const { left, f } = c.due; if (!(left > 0)) return; const S = this.X[this.arm.r.u], D = left < .11 ? 14 * left * (1 - left / .22) : .77, a = c.g.clone().sub(S), la = a.length(), lb = f.length(); if (a.distanceTo(f) <= D || la < .05 || lb < .05) return;
    const u = a.clone().divideScalar(la), v = f.clone().divideScalar(lb), m = u.clone().add(v), short = .6 - m.length(); if (short > 0) m.addScaledVector(this.right, short * .8).addScaledVector(this.fwd, short * .6); m.normalize(); const qa = Q().setFromUnitVectors(u, m), qb = Q().setFromUnitVectors(m, v), p = V(), q = Q();
    const at = (k) => (k < .5 ? p.copy(u).applyQuaternion(q.identity().slerp(qa, 2 * k)) : p.copy(m).applyQuaternion(q.identity().slerp(qb, 2 * k - 1))).multiplyScalar(mix(la, lb, k)); let lo = 0, hi = 1; for (let i = 0; i < 9; i++) { const k = (lo + hi) / 2; if (at(k).distanceTo(f) > D) lo = k; else hi = k; }
    c.g = at(hi).clone().add(S); this.report.intime = (this.report.intime || 0) + 1;
  }
  round(c) { const S = this.X[this.arm.r.u], l = S.clone().sub(this.X[this.i.LeftArm]).setY(0).normalize(), F = V(l.z, 0, -l.x), h = c.g.clone().sub(this.clubP.clone().applyQuaternion(c.q.clone().multiply(this.clubQ.clone().invert()))).sub(S), f = h.dot(F), d = .24 - 6 * (h.lengthSq() - f * f) - f, s = .05, w = c.room * smooth(.22, .04, h.y) * (d > s ? d : d < -s ? 0 : (d + s) ** 2 / (4 * s)); if (w < 1e-4) return false; c.g = c.g.clone().addScaledVector(F, w); return true; }
  hold(g, q, pole, slack = 0, own = 0, str = 0, whip = false) {
    const A = this.arm.r, hq = q.clone().multiply(q1.copy(this.clubQ).invert()), hp = g.clone().sub(t1.copy(this.clubP).applyQuaternion(hq));
    (this.line0 ||= V()).copy(this.X[A.u]).sub(this.X[this.i.LeftArm]); /* how the shoulders lie before the racket one reaches for anything */ const s0 = this.X[A.u], d = hp.clone().sub(s0), far = mix(1, smooth(whip ? .99 : .95, whip ? 1.07 : 1.03, d.length() / (this.t[A.l].length() + this.t[A.h].length())), str) /* overhead the elbow opens first: a shoulder that jumps up before folds it again */ /* a performance has its own collarbone: more than that only for a hand that is out of reach */, up = far * clamp((d.y / Math.max(.2, d.length()) + .15) * .42, 0, .42);
    this.turn(A.s, this.fwd, -up); // the collarbone lifts with the arm (about the way he faces: his right side up)
    t1.copy(this.X[A.u]).sub(this.X[A.s]); t2.copy(hp).sub(this.X[A.u]); const along = clamp(t2.dot(this.fwd) * .5, -.12, .28); this.turn(A.s, UP, along * .7 * far);
    // still short: the shoulder reaches (collarbone first), then the chest turns after it
    this.neck0 = this.X[this.i.Neck1].clone(); this.head0 = this.X[this.i.Head].clone(); (this.headQ ||= Q()).copy(this.W[this.i.Head]);
    for (const [k, [j, most, pace]] of [[A.s, .32, 9], [this.i.Chest, .3, 2.8], [this.i.Spine2, .22, 2.2]].entries()) { const r = (this.after ||= [0, 1, 2].map(() => ({ a: 0, x: V(1, 0, 0) })))[k], S0 = this.X[A.u], need = hp.distanceTo(S0) - (this.t[A.l].length() + this.t[A.h].length()) * .985; let a = 0; if (need > 0) { const ax = S0.clone().sub(this.X[j]).cross(hp.clone().sub(S0).normalize()), l = ax.length(); if (l > .02) { a = Math.min(most, need / l) * (1 - own); r.x.copy(ax).multiplyScalar(1 / l); } } const v = pace * (this.dt || 1 / 60); r.a = clamp(a, r.a - v, r.a + v); if (r.a > 1e-4) this.turn(j, r.x, r.a); } /* at a pace a trunk has: it does not duck from one frame to the next */
    const S = this.X[A.u].clone(), a = this.t[A.l].length(), b = this.t[A.h].length(); let D = hp.distanceTo(S); const miss = Math.max(0, D - (a + b) * .998); D = clamp(D, .12, (a + b) * .998);
    const dir = hp.clone().sub(S).normalize(), k = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(1e-6, a * a - k * k)), want = pole.clone(); want.addScaledVector(dir, -want.dot(dir)).normalize(); const p = this.elbow(S, dir, k, h, a, D, want, hq, q, slack); if (slack) { hq.premultiply(q1.setFromAxisAngle(t1.set(0, 1, 0).applyQuaternion(q), this.roll0)); }
    const u = dir.clone().multiplyScalar(k).addScaledVector(p, h).normalize(), E = S.clone().addScaledVector(u, a), f = S.clone().addScaledVector(dir, D).sub(E).normalize(), hx = u.clone().cross(f).normalize();
    this.setW(A.u, basis(u, hx).multiply(A.u0)); this.fk(A.u);
    const wf = basis(f, hx).multiply(A.l0); // forearm before it turns
    const rel = hq.clone().multiply(q1.copy(wf).multiply(this.rest[A.h]).invert()); let tw = 2 * Math.atan2(t1.set(rel.x, rel.y, rel.z).dot(f), rel.w); tw -= 2 * Math.PI * Math.round(tw / (2 * Math.PI));
    if (Math.abs(tw) > 2.6 && this.tw0 * tw < 0) tw += 2 * Math.PI * Math.sign(this.tw0);
    this.tw0 = tw; this.report.twist = tw; q1.setFromAxisAngle(f, tw * .62).multiply(wf); this.setW(A.l, q2.copy(q1)); this.fk(A.l); this.setW(A.h, hq); this.fk(A.h);
    this.report.bend = Math.acos(clamp(t1.set(0, 1, 0).applyQuaternion(q).dot(f), -1, 1));
    return this.report.reach = miss;
  }
  /** w: walker. o: { twist, lean, side, drop, air, left: {to, w}, look: point | null, club: {g, q, pole} } */
  pose(w, o, dt) {
    this.time = (this.time || 0) + dt; this.ways ||= new Ways();
    this.calm = o.calm ?? 1; this.dt = dt; this.firm = o.club?.firm; const I = this.i, yaw = w.yaw, R = this.R = Q().setFromAxisAngle(UP, yaw); this.fwd = V(Math.sin(yaw), 0, Math.cos(yaw)); this.right = V(-Math.cos(yaw), 0, Math.sin(yaw));
    (this.seen ||= this.L.map(Q)).forEach((q, j) => q.copy(this.L[j])); this.seenDt = dt; w.q.forEach((q, j) => this.L[j].copy(q)); if (o.trunk) { const J = [I.Spine1, I.Spine2, I.Chest]; J.forEach((j, k) => this.L[j].slerp(o.trunk.q[k], o.trunk.w)); this.bent = J.map((j) => this.L[j].clone()); } else this.bent = null;
    this.X[0].copy(w.hips).applyQuaternion(R).add(w.pos); this.X[0].y += o.air || 0; this.W[0].copy(R).multiply(this.L[0]); this.fk(1);
    const ankles = [[I.LeftLeg, I.LeftShin, I.LeftFoot, I.LeftToeBase], [I.RightLeg, I.RightShin, I.RightFoot, I.RightToeBase]].map((k) => ({ k, a: this.X[k[2]].clone(), t: this.X[k[3]].clone(), knee: this.X[k[1]].clone(), w: this.W[k[2]].clone() }));
    // the trunk: turn, lean, side bend shared by three joints; the hips take a quarter of the turn
    this.X[0].y -= (o.drop || 0) + this.sag; if (o.shift) this.X[0].add(o.shift); this.X[0].addScaledVector(this.fwd, -(o.lean || 0) * .16); { const B = w.action, H = w.db.hips, own = (f) => H[Math.floor(f) * 3 + 1] / 1e4, meets = B?.kind === 'stroke' && !B.serve && B.due > .015 && B.due < .8 && B.K.cat !== 'js' && w.f < B.take.start + B.K.hit ? { t: B.due, y: this.X[0].y + own(B.take.start + B.K.hit) - own(w.f) - (o.give || 0) } : null; this.X[0].y = this.weigh(this.X[0].y, dt, B?.kind === 'dive' ? 2 : B?.kind === 'jump' || B?.K?.cat === 'js', B?.kind === 'stroke' && B.due > 0 || !!B?.T && B.hop, B?.kind === 'plant' && !B.back, meets); }
    q1.setFromAxisAngle(UP, (o.square || 0) - (o.twist || 0) * .22).multiply(this.W[0]); this.W[0].copy(q1); q1.setFromAxisAngle(this.right, -(o.lean || 0) * .3).multiply(this.W[0]); this.W[0].copy(q1); if (o.hip) { q1.setFromAxisAngle(this.fwd, o.hip).multiply(this.W[0]); this.W[0].copy(q1); } if (o.twirl || this.twirled) { this.club.quaternion.copy(this.clubQ).multiply(q1.setFromAxisAngle(UP, o.twirl || 0)); this.twirled = !!o.twirl; } this.fk(1);
    for (const j of [I.Spine1, I.Spine2, I.Chest]) { this.turn(j, UP, -(o.twist || 0) * .26); this.turn(j, this.right, -(o.lean || 0) * .235); this.turn(j, this.fwd, (o.side || 0) / 3); }
    this.unhump(w.action?.kind === 'dive' ? 75 : w.action?.kind === 'stroke' && !w.action.serve ? 44 : 25, dt);
    if (o.stroll > .01) { const p = clamp(V().copy(ankles[1].a).sub(ankles[0].a).dot(this.fwd), -.6, .6) * o.stroll; this.turn(I.LeftArm, this.right, .52 * p); this.turn(I.LeftForeArm, this.right, .16 * Math.max(0, p)); this.turn(I.RightArm, this.right, -.26 * p); }
    if (o.serve) this.serves(o.serve);
    if (o.most) this.sideOn(o.most);
    const N = o.live || {}; this.life.breathe(N.speed || 0, N.hard || 0, N.still || 0, dt);
    { /* the chest turns no faster than a back can: 16 degrees a frame, more only in the hit itself */ const G = this.reinT ||= {}, hard = 1 - (o.calm ?? 1); if (chase(G, this.W[I.Chest].clone(), dt, 380 * (1 + 4 * hard), 17 * (1 + hard), difq, addq)) { const d = difq(G.at.clone(), this.W[I.Chest]), l = d.length(); if (l > 1e-4) { d.multiplyScalar(1 / l); for (const j of [I.Spine1, I.Spine2, I.Chest]) this.turn(j, d, l / 3); this.report.reinT = (this.report.reinT || 0) + 1; } } }
    this.feet(w, o, dt, ankles);
    // head looks at the shuttle
    this.life.look(o.look, o.gaze ?? 1, dt, o.quick); if (o.chin?.k > .003) { const f = V(0, 0, 1).applyQuaternion(this.W[I.Head]), ax = V().crossVectors(o.chin.dir, UP).normalize(), e = clamp(-.2 - Math.asin(clamp(f.y, -1, 1)), 0, .75) * o.chin.k; for (const [j, s] of [[I.Neck1, .3], [I.Neck2, .35], [I.Head, .35]]) this.turn(j, ax, e * s); }
    if (Math.abs(o.ear || 0) > .003) for (const [j, k] of [[this.i.Neck1, .35], [this.i.Neck2, .35], [this.i.Head, .3]]) this.turn(j, this.fwd, -o.ear * k); /* round the head the head goes out of the arm's way: the ear to the left shoulder */
    // the free arm
    if (o.left && o.left.w > .01) { const A = this.arm.l, S = this.X[A.u], el = this.X[A.l].clone(), now = this.X[A.h].clone(), to = now.lerp(o.left.to, o.left.w), up = clamp((to.y - S.y) * .95, 0, .45) * clamp(o.left.w * 1.3, 0, 1); this.turn(A.s, this.fwd, up); const S1 = this.X[A.u].clone(); { /* on its way from one side to the other the hand goes round the shoulder, in front of it, not through it */ const l = to.distanceTo(S1); if (l < .26) to.addScaledVector(V().copy(this.fwd).multiplyScalar(.8).addScaledVector(this.right, -.6), .26 - l); } const ln = to.clone().sub(S1).normalize(), flat = (v) => v.addScaledVector(ln, -v.dot(ln)), own = el.sub(S1), ho = flat(own.clone()).length(), nd = flat(own.clone()).multiplyScalar((1 - o.left.w) * smooth(.015, .09, ho) / Math.max(1e-5, ho)).add(flat((o.left.pole || this.fwd).clone().normalize()).multiplyScalar(o.left.w)).normalize(), np = this.elL && this.elOn ? flat(this.elL.clone().applyQuaternion(R)) : flat(own.clone()); if (np.length() < .05) np.copy(nd); np.normalize();
      const quick = o.left.quick || 0, ang = Math.atan2(V().crossVectors(np, nd).dot(ln), np.dot(nd)), st = clamp(ang * (1 - Math.exp(-dt * (10 + 14 * quick))), -(9 + 6 * quick) * dt, (9 + 6 * quick) * dt); this.elV = (this.elV || 0) + clamp(st - (this.elV || 0), -(1.6 + 2.4 * quick) * dt, (1.6 + 2.4 * quick) * dt); np.applyAxisAngle(ln, this.elV); this.elL = np.clone().applyQuaternion(R.clone().invert()); this.elOn = true; this.limb(A.u, A.l, A.h, to, np.multiplyScalar(.4).add(this.X[A.u])); } else this.elOn = false;
    if (o.left?.arm?.w > .002) this.bears(o.left.arm, dt); else this.turn9 = undefined;
    if (this.palm0 && o.left && (o.left.palm > .01 || Math.abs(this.palmA || 0) > .01)) { /* loose, it looks down and in, not up like a shrug */ const A = this.arm.l, f = this.X[A.h].clone().sub(this.X[A.l]).normalize(), flat = (v) => v.addScaledVector(f, -v.dot(f)), p = flat(this.palm0.clone().applyQuaternion(this.W[A.h])), d = flat(V(0, -.75, 0).addScaledVector(this.right, .65)); let a = 0; if (p.length() > .15 && d.length() > .15) { a = Math.atan2(V().crossVectors(p, d).dot(f), p.dot(d)); a = clamp(a, -1.5, 1.5) * smooth(3.1, 2.6, Math.abs(a)) * o.left.palm; } this.palmA = (this.palmA || 0) + clamp((a - (this.palmA || 0)) * (1 - Math.exp(-dt * 9)), -7 * dt, 7 * dt); this.turn(A.l, f, this.palmA * .5); this.turn(A.h, f, this.palmA * .5); }
    if (o.clear) this.life.clear('l', o.clear.l, dt);
    (this.line0 ||= V()).copy(this.X[this.arm.r.u]).sub(this.X[I.LeftArm]); /* read by Player.coil in every frame: refreshed only in hold(), it stood still while a performance had the arm, and the shoulders were wound on and on */
    if (this.bring && !this.bring.wait) this.crossing(dt, w.action?.kind === 'stroke'); /* a performance has begun: see Player.takeOver */
    // the racket arm: solved to the racket where the strings have a place to be, the performance's own everywhere else
    { const h = this.arm.r.h, n = this.X[I.Neck1], g = this.clubP.clone().applyQuaternion(this.W[h]).add(this.X[h]).sub(n), q = this.W[h].clone().multiply(this.clubQ), p = this.ownClub, v = p ? g.clone().sub(p.g).divideScalar(dt) : V(), w = p ? rotv(q.clone().multiply(q2.copy(p.q).invert()), V()).divideScalar(dt) : V(); this.ownClub = { g, q, v: v.clampLength(0, 26), w: w.clampLength(0, 90) }; }
    const go = o.club?.lead?.(this.ownClub, this.X[I.Neck1]); if (go) Object.assign(o.club, go); if (o.club?.due) this.intime(o.club);
    const A = this.arm.r, J = [A.s, A.u, A.l, A.h], nat = o.club ? o.club.nat || 0 : 1; if (nat > 0) (this.own ||= J.map(Q)).forEach((q, k) => q.copy(o.club?.own ? o.club.own[k] : this.L[J[k]])); if (nat >= 1 && o.club?.own) { J.forEach((j, k) => this.L[j].copy(this.own[k])); this.fk(A.s); }
    if (nat >= 1 && this.after) { this.after[0].a = 0; for (const [k, j, pace] of [[1, I.Chest, 2.8], [2, I.Spine2, 2.2]]) { const r = this.after[k]; r.a = Math.max(0, r.a - pace * dt); if (r.a > 1e-4) this.turn(j, r.x, r.a); } } /* what the trunk had turned after a racket held out of reach goes back as it came, not from one frame to the next */
    this.gone8 = nat < 1 && !!o.club?.room && this.round(o.club);
    if (nat < 1) {
      if (o.club.str > 0) { const S = this.X[A.u], d = this.X[A.h].clone().sub(S).normalize(), e = this.X[A.l].clone().sub(S); e.addScaledVector(d, -e.dot(d)); const h = e.length(); if (h > .02) o.club.pole.lerp(e.multiplyScalar(1 / h), o.club.str * smooth(.03, .14, h) * (go ? 1 : .85)).normalize(); } // the elbow stays where the performance has it
      this.hold(o.club.g, o.club.q, o.club.pole, o.club.slack, Math.max(nat, o.club.past || 0, o.club.calm || 0) /* once the shuttle is away the trunk no longer reaches after the racket */, o.club.str || 0, o.club.whip); if (nat > 0) { const a = this.seenArm(); J.forEach((j, k) => this.L[j].copy(this.own[k])); this.fk(A.s); const b = this.seenArm(), l = mix(a.p.length(), b.p.length(), nat), pn = a.p.clone().normalize().lerp(b.p.clone().normalize(), nat); if (pn.length() < .05) pn.copy(b.p); this.putArm({ s: a.s.slerp(b.s, nat), q: this.upright(a.q, b.q, nat, this.ways.q('hand', a.q, b.q, nat, this.time)), p: pn.normalize().multiplyScalar(l), e: a.e.lerp(b.e, nat), u: this.ways.q('upper', a.u, b.u, nat, this.time), f: this.ways.q('fore', a.f, b.f, nat, this.time) }); if (o.club.past) this.el0.copy(this.X[A.l]).sub(this.X[A.u]); } } else { this.neck0 = this.X[I.Neck1].clone(); this.head0 = this.X[I.Head].clone(); (this.headQ ||= Q()).copy(this.W[I.Head]); this.el0 = this.X[A.l].clone().sub(this.X[A.u]); this.roll0 = 0; }
    if (o.club?.cock > .003) this.cocks(o.club.cock);
    if (this.bring?.wait) this.crossing(dt, true); /* he waits with the racket on the other side now: see Player.invite */
    const low = this.skim(A), soft = [this.even(dt, o.idle ? 1 : o.calm ?? 1), this.swivel(dt)].some(Boolean), moved = (soft && o.clear && o.clear.l > .5 && this.life.graze(), o.clear && this.life.clear('r', o.clear.r, dt, o.clear.skip)) | this.temper(dt, o.idle ? Math.max(.72, o.calm ?? 1) : o.calm ?? 1, o.club?.past || 0, o.club) | ((c) => this.keepSide(dt, mix(9, 4.5, c), 350 * (1 + 4 * (1 - c))))(o.club?.past > 0 ? 1 : o.idle ? Math.max(.72, o.calm ?? 1) : o.calm ?? 1); this.temperL(dt); this.keepLeft(dt); this.life.face(dt); this.life.after(dt);
    this.clubNow = nat > 0 || low || soft || moved || this.gone8 || o.club?.calm ? { g: this.clubP.clone().applyQuaternion(this.W[A.h]).add(this.X[A.h]), q: this.W[A.h].clone().multiply(this.clubQ) } : go ? { g: go.g.clone(), q: go.q.clone() } /* led to the strings by the performance: this is the racket one sees, not the worked-out one */ : null;
    this.group.updateMatrixWorld(true);
    this.write();
  }
  /** The free arm by its angles (Player.bears): u, f = which way upper arm and forearm point, seen from the shoulders (out, up, ahead); the elbow is a hinge, the palm looks in and down, the hand goes on in line with the forearm, no more bent than a loose one is. */
  bears(B, dt) {
    const A = this.arm.l, d = V().copy(this.X[A.u]).sub(this.X[this.arm.r.u]).setY(0).normalize(), F = d.clone().cross(UP), to = (v) => V().addScaledVector(d, v.x).addScaledVector(UP, v.y).addScaledVector(F, v.z).normalize(), u = to(B.u), f = to(B.f), hx = u.clone().cross(f).normalize(), w = B.w;
    const qu = basis(u, hx).multiply(A.u0), ql = basis(f, hx).multiply(A.l0), qh = ql.clone().multiply(this.rest[A.h]); let a = 0; if (this.palm0) { const flat = (v) => v.addScaledVector(f, -v.dot(f)), p = flat(this.palm0.clone().applyQuaternion(qh)), g = flat(V().addScaledVector(d, -.85).addScaledVector(UP, -.55)); if (p.length() > .1 && g.length() > .1) a = clamp(Math.atan2(V().crossVectors(p, g).dot(f), p.dot(g)), -1.45, 1.45); }
    this.turn9 = this.turn9 === undefined ? a : this.turn9 + clamp((a - this.turn9) * (1 - Math.exp(-dt * 14)), -9 * dt, 9 * dt); a = this.turn9; ql.premultiply(q1.setFromAxisAngle(f, a * .6)); qh.premultiply(q1.setFromAxisAngle(f, a)); qh.premultiply(q1.setFromAxisAngle(hx, B.bend || 0));
    for (const [j, q] of [[A.u, qu], [A.l, ql], [A.h, qh]]) { this.setW(j, Q().copy(this.W[j]).slerp(q, w)); this.fk(j); }
  }
  /** Drawn back for an overhead the racket elbow is behind the shoulder and at its height, the hand beside the ear; the recorded ones wait with it before the ribs. w: how much of that. */
  cocks(w) {
    const A = this.arm.r, S = this.X[A.u], r = V().copy(S).sub(this.X[this.arm.l.u]).setY(0).normalize(), F = UP.clone().cross(r), to = (x, y, z) => V().addScaledVector(r, x).addScaledVector(UP, y).addScaledVector(F, z).normalize(), bend = (j, a, b) => { const k = Math.acos(clamp(a.dot(b), -1, 1)), x = a.clone().cross(b); if (k > 1e-4 && x.lengthSq() > 1e-9) this.turn(j, x.normalize(), k * w); };
    bend(A.u, V().copy(this.X[A.l]).sub(S).normalize(), to(.9, -.05, -.42)); bend(A.l, V().copy(this.X[A.h]).sub(this.X[A.l]).normalize(), to(-.4, .88, .2)); { /* the shaft stands up beside the head */ const k = V(0, 1, 0).applyQuaternion(this.W[A.h]).normalize(), s = V(0, 1, 0).applyQuaternion(this.W[A.h].clone().multiply(this.clubQ)), g = to(-.12, .95, .28), a = Math.acos(clamp(s.dot(g), -1, 1)), x = s.clone().cross(g); if (a > 1e-3 && x.lengthSq() > 1e-9) this.turn(A.h, x.normalize(), Math.min(a, .75) * w); }
  }
  /** Side-on is side-on: shoulders that would go further round to the right than m are held back in the spine, softly from a on. */
  sideOn({ a, m, w, yaw }) { const I = this.i, q = q1.copy(this.W[I.Chest]).multiply(this.chest0 ||= this.life.bind('Chest').q.clone().invert()), x = yaw - Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)), s = Math.atan2(Math.sin(x), Math.cos(x)); if (s > a && s < 2.8) { const d = w * (s - a - (m - a) * Math.tanh((s - a) / (m - a))) * smooth(2.8, 2.3, s); for (const j of [I.Spine1, I.Spine2, I.Chest]) this.turn(j, UP, d / 3); } }
  /** The small movements of one who is about to serve (Player.server), laid on the recorded stance: trunk, racket arm from the shoulder to the wrist. */
  serves(s) { const I = this.i, w = s.w, a = s.arm; for (const j of [I.Spine1, I.Spine2, I.Chest]) { this.turn(j, UP, w * s.turn / 3); this.turn(j, s.r, -(w * s.lean - (s.tall || 0)) / 3); this.turn(j, s.f, w * s.side / 3); } [I.RightArm, I.RightForeArm, I.RightHand].forEach((j, k) => { this.turn(j, s.f, w * a[k === 2 ? 5 : k * 2]); this.turn(j, s.r, w * a[k * 2 + (k < 2 ? 1 : 0)]); }); }
  /** p: where the hand would be now, seen from the shoulder. No further from where it was than an arm takes it in this time, round the shoulder and not through it; true if it was held back. */
  arrive(p, dt, club) {
    const o = this.handP, D = club?.due; if (!o || !(dt > 0)) return false; const go = p.distanceTo(o), most = Math.max(club?.whip ? 16 : 14, D && D.left > 0 ? 1.35 * D.f.distanceTo(o) / Math.max(dt, D.left) : 0) * dt; if (go <= most) return false;
    const a = o.length(), b = p.length(); if (a < .05 || b < .05) { p.sub(o).multiplyScalar(most / go).add(o); return true; } const u = o.clone().divideScalar(a), q = Q().setFromUnitVectors(u, p.clone().divideScalar(b)), w = Math.max(1e-6, 2 * Math.acos(Math.min(1, Math.abs(q.w)))), k = Math.min(1, most / Math.hypot(w * (a + b) / 2, b - a));
    p.copy(u).applyQuaternion(Q().slerp(q, k)).multiplyScalar(mix(a, b, k)); this.report.arrive = (this.report.arrive || 0) + 1; return true;
  }
  /** Hand and racket are not thrown from one place to another: they go after what is asked of them with the pace and the push of an arm. calm: 1 away from a hit, 0 in it, where the strings have to be at the shuttle. */
  temper(dt, calm, past = 0, club = null) {
    const r = this.seenArm(), held = this.arrive(r.p, dt, club), l5 = r.p.length(), m5 = past > 0 && this.lenP !== undefined ? this.lenP + .5 * dt : 9, cut = l5 > m5 + 1e-4 || held; if (l5 > m5) r.p.multiplyScalar(m5 / l5); this.lenP = Math.min(l5, m5); const G = this.reinA ||= { p: {}, q: {} }, k = 1 / (calm * calm + .02), a = chase(G.p, r.p, dt, 300 * k, 11 / (calm + .04), difv, addv), b = chase(G.q, r.q, dt, 1500 * k, 40 / (calm + .04), difq, addq); (this.handP ||= V()).copy(G.p.at); if (!a && !b && !cut) return false;
    this.putArm({ s: null, q: G.q.at.clone(), p: G.p.at.clone(), e: r.e, u: r.u, f: r.f }); this.report.reinA = (this.report.reinA || 0) + 1; return true;
  }
  /** Last of all: the elbow is not on another side of the arm from one frame to the next, whatever asked for it. Of the places the arm allows for that hand it takes the one that is wanted if the elbow can be there by now at `most` m/s, else the one next to it; hand and racket stay where they are. */
  keepSide(dt, most, push) {
    const r = this.seenArm(), was = this.elbowWas, ax = V().copy(r.p).normalize(), a = V().copy(r.e).addScaledVector(ax, -r.e.dot(ax)), h = a.length(); if (!was) { this.elbowWas = r.e.clone(); return false; }
    const n = V().copy(was).addScaledVector(ax, -was.dot(ax)), rho = n.length(); if (h < .02 || rho < .01) { was.copy(r.e); this.sideV = 0; return false; } n.multiplyScalar(1 / rho); a.multiplyScalar(1 / h);
    const d = Math.atan2(V().crossVectors(n, a).dot(ax), n.dot(a)), R = Math.max(h, .06), A = push / R, W = most / R, want = Math.sign(d) * Math.min(Math.abs(d) / dt, Math.sqrt(1.6 * A * Math.abs(d)), W); this.sideV = (this.sideV || 0) + clamp(want - (this.sideV || 0), -A * dt, A * dt);
    const go = this.sideV * dt - d; if (Math.abs(go) * h < .002) { was.copy(r.e); return false; }
    const t = Q().setFromAxisAngle(ax, go); was.copy(r.e.applyQuaternion(t)); this.putArm({ s: null, q: r.q, p: r.p, e: r.e, u: r.u.premultiply(t), f: r.f.premultiply(t) }); this.report.kept = (this.report.kept || 0) + 1; return true;
  }
  /** The free hand goes at an arm's pace as well. */
  temperL(dt) {
    const A = this.arm.l, C = this.W[this.i.Chest], S = this.X[A.u], p = V().copy(this.X[A.h]).sub(S).applyQuaternion(Q().copy(C).invert()), G = this.reinL ||= {}; if (!chase(G, p, dt, 260, 9, difv, addv)) return;
    const el = this.X[A.l].clone(), q = this.W[A.h].clone(), to = G.at.clone().applyQuaternion(C).add(S); this.limb(A.u, A.l, A.h, to, el); this.setW(A.h, q); this.fk(A.h); this.report.reinL = (this.report.reinL || 0) + 1;
  }
  /** A player leans from the hips, he does not round his back into a hump: what a recording bends between hips and chest beyond `most` degrees comes out of the spine, and half of it goes into the hips. */
  unhump(most, dt) {
    const I = this.i, up = (n) => V(0, 1, 0).applyQuaternion(q1.copy((this.bindI ||= {})[n] ||= this.life.bind(n).q.clone().invert())).applyQuaternion(this.W[I[n]]), tilt = (v) => Math.atan2(v.dot(this.fwd), v.y), b = tilt(up('Chest')) - tilt(up('Hips')), lim = most / 57.3, x = b - lim, w = .12, over = x < -w ? 0 : x > w ? x : (x + w) * (x + w) / (4 * w);
    this.humpA = this.humpA === undefined ? over : this.humpA + clamp(over - this.humpA, -1.6 * dt, 1.6 * dt); const h = this.humpA; if (h < .005) return;
    q1.setFromAxisAngle(this.right, -h * .5).multiply(this.W[0]); this.W[0].copy(q1); this.fk(1); for (const j of [I.Spine1, I.Spine2, I.Chest]) this.turn(j, this.right, h / 3);
  }
  /** Nor is the free arm's elbow on another side of that arm from one frame to the next (see keepSide). */
  keepLeft(dt, most = 7, push = 300) {
    const A = this.arm.l, C = this.W[this.i.Chest], inv = Q().copy(C).invert(), S = this.X[A.u], ax = V().copy(this.X[A.h]).sub(S).normalize(), e = V().copy(this.X[A.l]).sub(S), a = e.clone().addScaledVector(ax, -e.dot(ax)), h = a.length(), keep = () => (this.elbowL ||= V()).copy(this.X[A.l]).sub(S).applyQuaternion(inv);
    if (!this.elbowL || dt <= 0) { this.sideL = 0; keep(); return; } const n = this.elbowL.clone().applyQuaternion(C); n.addScaledVector(ax, -n.dot(ax)); const rho = n.length(); if (h < .02 || rho < .01) { this.sideL = 0; keep(); return; } n.multiplyScalar(1 / rho); a.multiplyScalar(1 / h);
    const d = Math.atan2(V().crossVectors(n, a).dot(ax), n.dot(a)), R = Math.max(h, .06), K = push / R, want = Math.sign(d) * Math.min(Math.abs(d) / dt, Math.sqrt(1.6 * K * Math.abs(d)), most / R); this.sideL = (this.sideL || 0) + clamp(want - (this.sideL || 0), -K * dt, K * dt);
    const go = this.sideL * dt - d; if (Math.abs(go) * h >= .002) { const q = this.W[A.h].clone(), to = this.X[A.h].clone(); this.limb(A.u, A.l, A.h, to, a.applyAxisAngle(ax, go).multiplyScalar(.4).add(S)); this.setW(A.h, q); this.fk(A.h); this.report.keptL = (this.report.keptL || 0) + 1; } keep();
  }
  /** A racket head swept low skims the floor and does not go through it: the arm is raised by what is missing, coming on softly. */
  skim(A) {
    const h = A.h, g = this.clubP.clone().applyQuaternion(this.W[h]).add(this.X[h]); if (g.y > .75) return false; const q = this.W[h].clone().multiply(this.clubQ), k = V(0, 1, 0).applyQuaternion(q), s = V(1, 0, 0).applyQuaternion(q);
    const x = .02 - (g.y + .47 * k.y - Math.hypot(.16 * k.y, .12 * s.y)), w = .03, need = x < -w ? 0 : x > w ? x : (x + w) * (x + w) / (4 * w); if (need < 1e-4) return false;
    const d = g.addScaledVector(k, .47).sub(this.X[A.u]).setY(0), l = Math.max(.3, d.length()); this.turn(A.u, d.normalize().cross(UP), Math.min(.4, need / l)); return true;
  }
  /** A body has weight: the hips fall no faster than a thrown thing does and are driven up no harder than two legs can; nothing that is asked of them within that is changed. */
  weigh(T, dt, leaps, hits, stops, meets) { if (leaps === 2) { const w = this.heavy ||= { T, y: T, v: 0 }, y = T + (w.y - (w.fl ? w.T : T)) * Math.exp(-dt * 16); w.fl = 1; w.v = clamp((y - w.y) / Math.max(dt, 1e-4), -1.5, .6) /* what the legs go on with: with all of it he shot up off the floor */; w.y = y; w.T = T; return y; } if (meets && meets.t < .32) T = Math.max(T, meets.y - .25 * meets.t - 4.7 * meets.t * meets.t); /* the last bit of a rise is flown, not pushed: it has to begin in time */
    const w = this.heavy ||= { T, y: T, v: 0 }, e = w.T - w.y, c = e < 0 ? -Math.min(30 * -e, Math.sqrt(40 * -e)) : Math.min(30 * e, Math.sqrt(17 * e)), d = Math.max(dt, 1e-4), v = Math.min(clamp((T - w.T) / d, -6, 6) + c, leaps ? 9 : hits ? .35 + Math.sqrt(18.8 * Math.max(0, T - w.y + .03)) : stops ? .2 : .1 + Math.sqrt(16 * Math.max(0, T - w.y + .004)) /* no faster up than the floor's pull stops him in time: nobody shoots up past his own height */, meets ? Math.max(-3.5, Math.min((meets.y + .012 - w.y) / meets.t + 4.7 * meets.t, 1.25 + 9.4 * meets.t)) /* nor higher than he can come down from again by the time he meets the shuttle, nor so fast that he flies on up after it */ : 9);
    w.v += clamp(v - w.v, -(leaps ? 15 : 9.4) * d, (leaps ? 40 : 24) * d); w.y += w.v * d; w.T = T; if (Math.abs(w.y - T) > 1.1) { w.y = T; w.v = 0; } /* only when he is set down somewhere else */ return w.y;
  }
  /** Feet: a planted one stays where it came down (place and heading); when the body has gone too far from it, it is lifted and set down anew, one at a time. In the air a foot
   *  comes over from where it stood to where the take has it, a little ahead when the body travels faster than the take. A leg that gets short rolls up onto its toes first. */
  feet(w, o, dt, ankles) {
    const air = (o.air || 0) > .02 || !!o.prone, A = w.action, near = A?.kind === 'stroke' && A.go && Math.abs(A.due) < .07, set = !!A?.serve && !A.quit && (!A.go || w.f - A.K.take.start < A.K.hit + 4 * A.K.s), lim = set ? (A.go ? 9 : .07) : A ? (A.kind === 'act' ? .16 : .24) : w.held5 > 0 && w.landed < 1 ? .3 /* where they came down out of the split step they stay */ : w.alive?.w > .55 ? .27 : .17, Z = !A && w.alive?.w > .55 && !air ? w.alive : null; const G6 = A?.kind === 'stroke' && !A.serve && !air && w.f - A.K.take.start < A.K.free && w.tread ? w.tread(A) : null; let short = 0; this.report.slide = 0; if (A?.hop && A.T) { /* both feet leave the floor together and come down together, further apart than the shoulders */ const up = A.air ? .058 * Math.sin(Math.PI * A.air) : 0, r = V(this.right.x, 0, this.right.z).normalize(), y = V().copy(ankles[1].t).sub(ankles[0].t).dot(r), k = Math.max(0, .62 - y) / 2 * (A.air ? A.air : A.t < A.T ? 0 : 1); ankles.forEach((f, s) => { const h = Math.max(.05, f.a.y - f.t.y); f.t.y = FLOOR + up; f.a.y = f.t.y + Math.min(h, .09) + up * .5; const d = r.clone().multiplyScalar(s ? k : -k); f.t.add(d); f.a.add(d); }); } else if (w.dip > 0) for (const f of ankles) { const d = w.dip - (w.action?.hop ? Math.max(0, f.t.y + w.dip - FLOOR) * .72 : 0); f.a.y += d; f.t.y += d; } { const v = w.vel.x * this.fwd.x + w.vel.z * this.fwd.z; this.trot = (this.trot || 0) + ((A ? 0 : smooth(1.3, 2.6, v)) - (this.trot || 0)) * (1 - Math.exp(-9 * dt)); if (this.trot > .01) for (const f of ankles) { const d = Math.max(0, Math.min((f.a.y - .17) * .55 * this.trot, f.t.y - FLOOR)); f.a.y -= d; f.t.y -= d; } }
    ankles.forEach((f, s) => {
      const L = this.lock[s], M = this.lock[1 - s], want = f.t.clone().setY(0), vw = L.was ? want.clone().sub(L.was).divideScalar(dt) : V(), last6 = G6 && s === G6.H.s, down = !air && (w.con[s] > 0 || set || last6 && L.on && M.step?.at && G6.left > .2 /* first the other foot makes room, then this one goes */), flying = down && !(A?.ride && w.con[s] > 0) && L.was && !L.on && !L.step && (last6 ? L.off.distanceTo(L.lead || L.off) > .16 : f.t.y > FLOOR + .03 || vw.length() > 1.8) && (L.wait += dt) < .11 /* the take has it down already, but what is seen is still on its way there: it lands first */, con = down && !flying, arm = f.a.clone().sub(f.t), head = Math.atan2(-arm.x, -arm.z), before = L.now.clone(), fresh = !L.was; (L.was ||= V()).copy(want);
      const lead = L.lead = w.drift ? V(w.drift.x, 0, w.drift.z).multiplyScalar(.5 * Math.min(.4, w.stance[s])).clampLength(0, .15) : V();
      if ((!A && w.vel.length() < .9 || A?.kind === 'plant' && A.ride && !A.back && A.foot !== s && w.vel.length() < 3.4) && !w.easy && M.on) { /* the foot that comes after sets itself down a good stance away from the other, on its own side */ if (!w.receive) { const m = s ? 1 : -1, y = ((want.x + lead.x - M.now.x) * this.right.x + (want.z + lead.z - M.now.z) * this.right.z) * m; if (y < .44) lead.addScaledVector(V(this.right.x, 0, this.right.z).normalize(), m * Math.min(.34, .44 - y) * (A ? smooth(3.3, 2, w.vel.length()) : smooth(.9, .4, w.vel.length()))); } const d = V(want.x + lead.x - M.now.x, 0, want.z + lead.z - M.now.z), l = d.length(); if (l > .08 && l < .54) lead.addScaledVector(d, (.54 - l) / l * (A ? smooth(2.4, 1.2, w.vel.length()) : smooth(.9, .4, w.vel.length()))); } { const M = L.led ||= lead.clone(); if (fresh) M.copy(lead); else M.lerp(lead, 1 - Math.exp(-dt * 11)); lead.copy(M); }
      const own6 = G6 && !last6 && G6.i >= G6.H.a ? (() => { const m = /^(ft|bt|fk)$/.test(A.K.cat) ? 0 : clamp(.68 - G6.H.l, 0, .12), p = G6.at[s]; return { x: p.x - G6.S.x * m, z: p.z - G6.S.z * m }; })() : null, push = own6 ? V(own6.x - want.x, 0, own6.z - want.z) : !s && A?.kind === 'stroke' && A.K.real && A.K.deep && !A.serve && w.f - A.K.take.start < A.K.free ? w.yet(A, w.f - A.K.take.start) : null; if (own6) lead.set(0, 0, 0); if (push) { lead.x += push.x; lead.z += push.z; }
      if (!G6) { L.ext = 0; L.ex?.set(0, 0, 0); } else if (last6 && G6.i < G6.H.on + 1) { /* the last step goes out as far as a stride is wide, whatever is left of the way for the hips: away from the foot he pushes off with, between where it stands and where the performer had it */ const o = M.step?.at || (M.on ? M.p : G6.at[1 - s]), l = G6.H.l, g = /^(ft|bt|fk)$/.test(A.K.cat) ? Math.min(l, .74) : Math.max(.68, Math.min(l, .84)), vx = G6.at[s].x - o.x, vz = G6.at[s].z - o.z, v = Math.hypot(vx, vz) || 1, ax = G6.S.x + vx / v, az = G6.S.z + vz / v, al = Math.hypot(ax, az), k = al > .3 ? 1 / al : 0, wx = k ? ax * k : G6.S.x, wz = k ? az * k : G6.S.z, b = vx * wx + vz * wz, e = v < g ? Math.sqrt(Math.max(0, b * b + g * g - v * v)) - b : 0, hx = G6.at[s].x - G6.root.x, hz = G6.at[s].z - G6.root.z, c = hx * wx + hz * wz, m = Math.sqrt(Math.max(0, c * c + .72 * .72 - hx * hx - hz * hz)) - c /* as far as the leg goes */, q = 1 - Math.exp(-dt * 28), X = L.ex ||= V(); L.ext = clamp(Math.min(e, m), 0, .3); X.x += (wx * L.ext - X.x) * q; X.z += (wz * L.ext - X.z) * q; if (!L.on) { const u = smooth(.26, .07, G6.left); lead.x += (G6.f.x - want.x) * u; lead.z += (G6.f.z - want.z) * u; } /* it comes down where the stride wants it, the hips follow */ } if (last6 && L.ex) lead.add(L.ex); /* the foot he pushes off with is set down at once where the lunge will want it */
      if (o.prone) lead.set(0, 0, 0); if (w.settle?.s === s && L.step) lead.add(w.settle.v); /* the settling step after a landing: see Player.regain */
      if (vw.length() > 14) { vw.setLength(14); } // the root was set down elsewhere
      const B = A?.brake && A.P && A.foot === s ? A : null; let up = 0; if (B) { /* the foot that brakes is thrown out to its place and stays there */ if (!B.p0) { B.p0 = L.now.clone().setY(0); B.pv = (L.go || V()).clone().setY(0).clampLength(0, 8); } const u = clamp(B.t / B.T0, 0, 1), e = u * u * (3 - 2 * u), h = u * (1 - u) * (1 - u) * B.T0; L.step = null; if (u < 1) { L.on = false; L.off.set(mix(B.p0.x, B.P.x, e) + B.pv.x * h, 0, mix(B.p0.z, B.P.z, e) + B.pv.z * h).sub(want); L.vel.set(0, 0, 0); up = .045 * Math.sin(Math.PI * u); } else if (!B.set) { B.set = L.on = true; L.p.set(B.P.x, 0, B.P.z); L.h = head + L.tw; } }
      if (!flying) L.wait = 0; if (fresh && con) { L.on = true; L.p.copy(want); L.h = head; }
      if (Z) { /* the weight is on the other foot: this one is picked up and set down again */ const x = (((Z.beat - (s ? Math.PI : 0)) % 6.2832) + 6.2832) % 6.2832, was = L.beat; L.beat = x; if (was !== undefined && was < .85 && x >= .85 && x < 1.5 && L.on && M.on && !M.step && !L.step && !B && w.con[0] && w.con[1]) { const n = this.taps = (this.taps || 0) + 1, r = (k) => { const v = Math.sin((n + this.names.length) * k) * 43758.5453; return v - Math.floor(v) - .5; }; if (r(12.9898) < .38) { L.on = false; L.step = { t: 0, T: .2 + .04 * r(7.13), p: L.p.clone(), h: .058 + .03 * r(3.77), d: V(this.right.x, 0, this.right.z).multiplyScalar((s ? 1 : -1) * .15 * r(78.233)).addScaledVector(V(this.fwd.x, 0, this.fwd.z), .24 * r(39.42)) }; } } } else L.beat = undefined;
      if (own6 && L.on && !L.step && !B && G6.left > .16 && L.reset !== A) { /* he stands too near: a quick small step of the foot he pushes off with, so that the other one still goes out a whole stride */ const f = G6.at[1 - s], l = G6.H.l, al = (f.x - L.p.x) * G6.S.x + (f.z - L.p.z) * G6.S.z, g = Math.max(Math.min(l, .7), .86 * l); if (al < g - .08) { const u = clamp((g - al) / Math.max(.02, l - al), 0, 1), far = clamp(.34 + 1.2 * (G6.left - .16), .34, .64), d = V((own6.x - L.p.x) * u, 0, (own6.z - L.p.z) * u).clampLength(0, far), m = d.length(); L.reset = A; if (m > .06) { L.on = false; L.step = { t: 0, T: clamp(.13 + .2 * m, .15, Math.min(.24, G6.left)), p: L.p.clone(), h: .028 + .09 * m, at: L.p.clone().add(d), k: u, far }; } } }
      else if (own6 && L.step && !L.step.at && !B && L.reset !== A) { /* he was in the middle of a step: it goes on to the place where the stride wants this foot, without a jerk */ const d = V(own6.x - L.now.x, 0, own6.z - L.now.z).clampLength(0, .5), m = d.length(); L.reset = A; L.step = { t: 0, T: clamp(.09 + .22 * m, .1, .2), p: L.now.clone().setY(0), h: .02 + .05 * m, at: L.now.clone().setY(0).add(d), far: .5, v: (L.go || V()).clone().setY(0).clampLength(0, 6), u0: L.up6 || 0 }; }
      if (own6 && L.step?.at && L.step.t < .6 * L.step.T && L.step.far) L.step.at.set(own6.x - L.step.p.x, 0, own6.z - L.step.p.z).multiplyScalar(L.step.k ?? 1).clampLength(0, L.step.far).add(L.step.p).setY(0); /* where the shuttle will be met is known better from frame to frame */
      if (L.on && !B) {
        const d = Math.hypot(L.p.x - want.x - (push ? push.x : 0), L.p.z - want.z - (push ? push.z : 0)), G = w.goal, gl = A || w.easy ? 0 : Math.hypot(G.vx, G.vz), comes = gl > .8 && d < .66 && L.need < .05 && (L.p.x - want.x) * G.vx + (L.p.z - want.z) * G.vz > .5 * d * gl /* it stands ahead on his way: he comes over it, it does not step back to where the recorded runner had it */, nail = push /* the foot he pushes off with into a lunge stays where it stands: who is nearer to the shuttle than the performer was makes a shorter lunge, his back foot does not go back for a long one */, far = !comes &&
d > (nail ? own6 && G6.left < .14 ? .6 : .36 : lim) + (last6 ? L.ext || 0 : 0) + (s && A?.kind === 'stroke' && A.Q ? Math.min(.16, .5 * A.Q.tb * Math.hypot(A.Q.d.x, A.Q.d.z)) : 0) || L.need > .05;
        if (!con) { L.on = false; L.off.copy(L.p).sub(want).addScaledVector(vw, dt); /* where it was a step ago: this step is taken below */ L.vel.copy(vw).multiplyScalar(-1); }
        else if (far && !near && ((M.on || !w.con[1 - s] && !set) || !set && d > lim * 1.7 || L.need > .1)) { L.on = false; L.step = { t: 0, T: clamp(.15 + d * .3, .17, .28), p: L.p.clone(), h: clamp(.025 + d * .13, .03, .085) }; }
      }
      if (B) { /* as above */ } else if (L.step) {
        const S = L.step; S.t += dt; const u = Math.min(1, S.t / S.T), e = u * u * (3 - 2 * u), to = S.at ? S.at.clone() : want.clone().add(lead), o0 = L.off.clone(); if (S.d) to.add(S.d); if (!S.at) { const a5 = A || 0; if (S.t5 && S.a5 !== a5) S.e5 = S.t5.clone().sub(to).setY(0).clampLength(0, .6); if (S.e5) to.add(S.e5); S.t5 = to.clone(); S.a5 = a5; } L.off.copy(S.p).lerp(to, e).sub(want); up = S.h * Math.sin(Math.PI * u) ** 1.6; if (S.v) { L.off.addScaledVector(S.v, u * (1 - u) * (1 - u) * S.T); up += S.u0 * (1 - u) * (1 - u); } L.up6 = up; if (u >= 1 || !con && u > .4) { L.step = null; L.vel.copy(L.off).sub(o0).divideScalar(dt).clampLength(0, 9); if (con) { L.on = true; L.p.copy(want).add(L.off); L.h = head + L.tw; } }
      } else if (!L.on) {
        if (con) { L.on = true; L.p.copy(want).add(L.off); L.h = head + L.tw; } else { const x = L.off.sub(lead), y = last6 && G6.left > 0 ? clamp(4.2 / Math.max(.05, G6.left), 19, 26) : 19, j = L.vel.clone().addScaledVector(x, y), k = Math.exp(-y * dt); L.vel.addScaledVector(j, -y * dt).multiplyScalar(k); x.addScaledVector(j, dt).multiplyScalar(k).add(lead); }
      }
      if (L.on) { L.off.copy(L.p).sub(want); L.tw = clamp(wrap(L.h - head), -.75, .75); } else L.tw *= Math.exp(-dt * 12);
      if (!fresh && dt > 0) { const go = want.clone().add(L.off).sub(before), l = go.length(), most = 11.5 * dt; if (l > most && l < 1.4) { /* no foot is quicker than this: what is left of the way it goes in the next frames */ const end = L.on ? L.p.clone() : null, p = before.clone().addScaledVector(go, most / l).setY(0); L.off.copy(p).sub(want); if (end && !B) { L.on = false; L.step = { t: 0, T: clamp((l - most) / 8, .05, .14), p, h: .015, at: end }; } else if (!L.step) L.vel.copy(go).multiplyScalar(9 / l); } }
      const at = L.now.copy(want).add(L.off); if (!fresh && dt > 0) (L.go ||= V()).copy(at).sub(before).divideScalar(dt); const v = fresh ? 0 : Math.hypot(at.x - before.x, at.z - before.z) / dt; if (L.on && !fresh) this.report.slide = Math.max(this.report.slide, v);
      L.clear += ((L.on ? 0 : .032 * smooth(.5, 1.6, v) * smooth(.075, .035, f.t.y)) - L.clear) * (1 - Math.exp(-dt * 26));
      { const ty = L.on ? FLOOR : Math.max(FLOOR, f.t.y), tv = L.on || L.fy == null ? 0 : clamp((ty - Math.max(FLOOR, L.fy)) / dt, -6, 6); if (fresh) { L.y = L.yv = L.ye = L.ev = 0; L.yy = ty; L.held = L.on; } else if (L.held !== L.on) { L.held = L.on; L.ye = L.yy - (ty - tv * dt); L.ev = L.yv - tv; }
        const y = 27, j = L.ev + L.ye * y, k = Math.exp(-y * dt), o = L.yy; L.ye = (L.ye + j * dt) * k; L.ev = (L.ev - y * dt * j) * k; L.yy = Math.max(FLOOR, ty + L.ye); L.yv = clamp((L.yy - o) / dt, -6, 6); L.fy = f.t.y; }
      // the foot about its toes: heading held, heel up when the leg gets short
      const toe = at.clone().setY(Math.max(FLOOR - .004, L.yy + L.clear + up)), fw = f.w.clone(); if (Math.abs(L.tw) > 1e-4) { q1.setFromAxisAngle(UP, L.tw); arm.applyQuaternion(q1); fw.premultiply(q1); }
      if (toe.y + arm.y < .062) arm.y = .062 - toe.y;
      const H = this.X[f.k[0]], most = (this.t[f.k[1]].length() + this.t[f.k[2]].length()) * .992, gap = () => toe.clone().add(arm).distanceTo(H) - most; let g = gap(), roll = 0, axis = null;
      const tip = w.alive && !A?.serve && (!L.step || L.step.d) ? w.alive.toes[s] * (L.step ? 1 : smooth(FLOOR + .05, FLOOR + .01, toe.y)) : 0; /* heels a little off the floor */ if (g > 0 || L.roll > .01 || tip > .01) { const ax = axis = V().crossVectors(arm, H.clone().sub(toe)), l = ax.length(); if (l > 1e-4) { ax.multiplyScalar(1 / l); const a0 = arm.clone(); if (g > 0) { let lo = 0, hi = .75; for (let n = 0; n < 7; n++) { roll = (lo + hi) / 2; arm.copy(a0).applyAxisAngle(ax, roll); if (gap() > 0) lo = roll; else hi = roll; } g = gap(); } roll = Math.max(roll, tip);
        if (!fresh) roll = L.roll + clamp(roll - L.roll, -11 * dt, 11 * dt); /* as fast as an ankle goes: the toes leave the floor a little sooner instead */ arm.copy(a0).applyAxisAngle(ax, roll); fw.premultiply(q1.setFromAxisAngle(ax, roll)); } }
      L.roll = roll;
      L.need = Math.max(0, g); if (L.on) short = Math.max(short, L.need, (roll - .3) * .12);
      if (last6 && L.ex && !L.on && G6.left > 0 && G6.left < .2) { /* the hips sink into the last step, so that the leg reaches its place with the heel first */ const R = this.X[0], dx = G6.at[s].x + L.ex.x + arm.x - G6.root.x - (H.x - R.x), dz = G6.at[s].z + L.ex.z + arm.z - G6.root.z - (H.z - R.z), y = Math.sqrt(Math.max(.2, (most * .985) ** 2 - dx * dx - dz * dz)) + .1; short = Math.max(short, (H.y + this.sag - y) / 1.3); }
      if (o.prone && L.off.length() < .012) { L.kn = undefined; L.roll = 0; w.con[s] = 0; return; } const goal = toe.clone().add(arm); { /* out of a stretched leg the knee bends as fast as knees do: let go at full length it had folded in a single frame */ const a = this.t[f.k[1]].length(), b = this.t[f.k[2]].length(), D = Math.min(goal.distanceTo(H), (a + b) * .9985), th = Math.acos(clamp((a * a + b * b - D * D) / (2 * a * b), -1, 1)), was = L.kn; L.kn = th; if (!fresh && dt > 0 && !L.on && was !== undefined) { const t2 = clamp(th, was - 17 * dt, was + 20 * dt); if (Math.abs(t2 - th) > 1e-3) { L.kn = t2; const D2 = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(t2)); goal.sub(H).setLength(D2).add(H); if (goal.y < .06) goal.y = .06; } } }
      const knee = f.knee.clone().addScaledVector(L.off, .5) /* half way up the leg it moves half as far as the foot: with all of it a long step turned the knee round */.addScaledVector(this.fwd, .12); this.limb(...f.k.slice(0, 3), goal, knee); this.setW(f.k[2], fw); this.fk(f.k[2]); if (roll > .01) this.turn(f.k[3], axis, -roll);
      if (!air) { /* a heel that lifts leaves the toes flat on the floor */ const j = f.k[3], e = t1.set(0, .067, 0).applyQuaternion(this.W[j]), y = this.X[j].y, up = Math.asin(clamp((.004 - y) / .067, -.9, .9)) - Math.asin(clamp(e.y / .067, -1, 1)); if (up > .01 && y < .06) { const ax = t3.set(-e.z, 0, e.x).normalize(); this.turn(j, ax, clamp(up, 0, .9)); } }
      w.con[s] = L.on ? 1 : 0;
    });
    { const y = 19, x = this.sag - clamp(short * 1.3, 0, .11), j = (this.sagV || 0) + x * y, k = Math.exp(-y * dt); this.sag += (x + j * dt) * k - x; this.sagV = ((this.sagV || 0) - y * dt * j) * k; }
  }
  /** The arms as they are seen, with their pace, handed to the walker: a performance that takes them over begins from there. */
  lend(w) { const I = this.i; if (this.bent) [I.Spine1, I.Spine2, I.Chest].forEach((j, k) => { w.q[j].copy(this.bent[k]); w.pq[j].copy(this.bent[k]); w.pv[j].set(0, 0, 0); }); for (const j of [I.LeftShoulder, I.LeftArm, I.LeftForeArm, I.LeftHand, I.RightShoulder, I.RightArm, I.RightForeArm, I.RightHand]) { w.q[j].copy(this.L[j]); w.pq[j].copy(this.L[j]); if (this.seen) rotv(q1.copy(this.L[j]).multiply(q2.copy(this.seen[j]).invert()), w.pv[j]).divideScalar(this.seenDt).clampLength(0, 12); } }
  /** Arms, neck and head go on from where they are and as fast as they go when what is asked of them jumps; the difference dies away. calm: 0 round the meeting, where the racket's own path is the law. */
  even(dt, calm) {
    const I = this.i, E = this.ev ||= [I.Neck1, I.Neck2, I.Head, I.LeftShoulder, I.LeftArm, I.LeftForeArm, I.LeftHand, I.RightShoulder].map((j) => ({ j, q: null, v: V(), x: V(), xv: V(), pend: false })), y = 1.386 / .075, k = Math.exp(-y * dt); let any = false;
    for (const e of E) {
      const raw = this.L[e.j].clone(); if (!e.q) { e.q = raw; e.out = raw.clone(); continue; } const v = rotv(q1.copy(raw).multiply(q2.copy(e.q).invert()), V()).divideScalar(dt), dv = v.distanceTo(e.v), most = (e.j <= I.Head ? 3 : 8) + 40 * (1 - calm);
      if (calm <= 0) { e.x.set(0, 0, 0); e.xv.set(0, 0, 0); e.v.copy(v); e.pend = false; } else {
        if (e.pend) { e.xv.add(e.v).sub(v).clampLength(0, 14); e.v.copy(v); e.pend = false; }
        else if (dv > most) { const go = turnq(t1.copy(e.v).clampLength(0, 10).multiplyScalar(dt), Q()).multiply(e.out); rotv(go.multiply(q2.copy(raw).invert()), e.x).clampLength(0, 1.1); e.k = Math.max(.01, calm); e.pend = true; }
        else e.v.copy(v);
        const j = e.xv.clone().addScaledVector(e.x, y); e.xv.addScaledVector(j, -y * dt).multiplyScalar(k); e.x.addScaledVector(j, dt).multiplyScalar(k);
        if (e.x.lengthSq() > 1e-6) { this.L[e.j].premultiply(turnq(t1.copy(e.x).multiplyScalar(Math.min(1, calm / (e.k || 1))), q1)).normalize(); any = true; }
      }
      e.q = raw; e.out.copy(this.L[e.j]);
    }
    if (any) this.fk(1); return this.evenArm(dt, calm) || any;
  }
  /** What one sees of the racket arm, against the chest and from the shoulder: where wrist (p) and elbow (e) are, how the hand lies (q); and how upper arm and forearm are turned about themselves (u, f). */
  /** From one hold of the racket to another with its head up in both: the shaft goes over the short way and the hand turns about it meanwhile. Turned as one piece the head would fall out to the side and down on the way, because the hand turns over. */
  upright(a, b, w, q) {
    const up = V(0, 1, 0).applyQuaternion(Q().copy(this.W[this.i.Chest]).invert()), k = (h) => V(0, 1, 0).applyQuaternion(Q().copy(h).multiply(this.clubQ)), ka = k(a), kb = k(b), on = Math.min(1, Math.max(0, (Math.min(ka.dot(up), kb.dot(up)) - .1) / .3)); if (!on || w <= 0 || w >= 1) return q;
    const S = Q().setFromUnitVectors(ka, kb), d = Q().copy(b).multiply(Q().copy(S).multiply(a).invert()), m = this.over_; let x = 2 * Math.atan2(d.x * kb.x + d.y * kb.y + d.z * kb.z, d.w); x -= 2 * Math.PI * Math.round(x / 2 / Math.PI); if (m && this.time - m.at < .06 && Math.abs(x - m.x) > Math.PI) x += 2 * Math.PI * Math.sign(m.x); /* near half a turn the way of a moment ago is kept */ this.over_ = { x, at: this.time };
    return q.slerp(Q().slerp(S, w).multiply(Q().setFromAxisAngle(ka, x * w)).multiply(a), on);
  }
  /** One frame of the way begun by begin(): from the arm as it was seen then to the one asked for now. */
  crossing(dt, on) { const B = this.bring, u = (B.t += dt) / B.T; if (u >= 1 || !on) this.bring = null; else { const x = u * u * (3 - 2 * u), a = B.a, b = this.seenArm(), g = .05 * (1 - Math.exp(-B.t / .05)), p0 = V().copy(a.p).addScaledVector(B.vp, g), q0 = turnq(t1.copy(B.vq).multiplyScalar(g), Q()).multiply(a.q), l = mix(p0.length(), b.p.length(), x), d = p0.normalize().lerp(V().copy(b.p).normalize(), x); if (d.length() < .05) d.copy(b.p); this.putArm({ s: a.s.clone().slerp(b.s, x), q: this.across(q0, b.q, x, B), p: d.normalize().multiplyScalar(l), e: V().copy(a.e).lerp(b.e, x), u: this.ways.q('upper6', a.u, b.u, x, this.time), f: this.ways.q('fore6', a.f, b.f, x, this.time) }); } }
  /** The racket arm as it is seen now is where a way of T seconds to a performance's own arm begins. */
  begin(T) { const G = this.evR; this.bring = { a: this.seenArm(), t: 0, T, vp: V().copy(G?.vp || V()).clampLength(0, 3), vq: V().copy(G?.vq || V()).clampLength(0, 10) }; }
  /** From one hold of the racket (a) to another (b), seen from the chest, in one movement across in front of him: the shaft goes over the short way, by the front where that is nearly half a turn, and the hand turns about it meanwhile. M keeps which way round. */
  across(a, b, w, M) {
    const k = (h) => V(0, 1, 0).applyQuaternion(Q().copy(h).multiply(this.clubQ)), ka = k(a), kb = k(b), c = ka.angleTo(kb), I = this.i, n = V().copy(UP).cross(V().copy(this.X[I.RightArm]).sub(this.X[I.LeftArm]).setY(0).normalize()).multiplyScalar(.7).addScaledVector(UP, .7).applyQuaternion(Q().copy(this.W[I.Chest]).invert());
    const S = Q().setFromUnitVectors(ka, kb), d = Q().copy(b).multiply(Q().copy(S).multiply(a).invert()); let x = wrap(2 * Math.atan2(d.x * kb.x + d.y * kb.y + d.z * kb.z, d.w)); if (M.x !== undefined && Math.abs(x - M.x) > Math.PI) x += 2 * Math.PI * Math.sign(M.x); M.x = x;
    const s = Math.sin(c), m = s > .05 ? V().copy(ka).multiplyScalar(Math.sin((1 - w) * c) / s).addScaledVector(kb, Math.sin(w * c) / s) : V().copy(ka).lerp(kb, w); m.addScaledVector(n, 4 * w * (1 - w) * .9 * smooth(1.8, 2.7, c)).normalize();
    return Q().setFromUnitVectors(ka, m).multiply(Q().setFromAxisAngle(ka, x * w)).multiply(a);
  }
  seenArm() { const A = this.arm.r, c = Q().copy(this.W[this.i.Chest]).invert(), S = this.X[A.u], w = (j) => c.clone().multiply(this.W[j]), x = (j) => V().copy(this.X[j]).sub(S).applyQuaternion(c); return { s: this.L[A.s].clone(), q: w(A.h), p: x(A.h), e: x(A.l), u: w(A.u), f: w(A.l) }; }
  /** The arm put so. */
  putArm(o) {
    const A = this.arm.r, C = Q().copy(this.W[this.i.Chest]), a = this.t[A.l].length(), b = this.t[A.h].length(); if (o.s) { this.L[A.s].copy(o.s); this.fk(A.s); }
    const S = this.X[A.u].clone(), d = o.p.clone().applyQuaternion(C), D = clamp(d.length(), Math.abs(a - b) + .02, (a + b) * .9985); d.normalize(); const k = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - k * k)), p = o.e.clone().applyQuaternion(C); p.addScaledVector(d, -p.dot(d)); if (p.lengthSq() < 1e-8) p.copy(this.right); p.normalize();
    const E = S.clone().addScaledVector(d, k).addScaledVector(p, h), H = S.clone().addScaledVector(d, D), spin = (j, to, w) => { const ax = V().copy(to).sub(this.X[j]).normalize(); this.turn(j, ax, spun(Q().copy(C).multiply(w), this.W[j], ax)); };
    this.aimBone(A.u, A.l, E); spin(A.u, E, o.u); this.aimBone(A.l, A.h, H); spin(A.l, H, o.f); this.setW(A.h, Q().copy(C).multiply(o.q)); this.fk(A.h);
  }
  /** The racket arm goes on from where it was seen when what is asked of it jumps, and what is left of the jump dies away in hand and elbow themselves: shared out over four joints, each dying away on its own, it swept the racket round. */
  evenArm(dt, calm) {
    const y = 1.386 / .075, k = Math.exp(-y * dt), r = this.seenArm(), G = this.evR ||= { x: { q: V(), p: V(), s: 0, u: 0, f: 0 }, v: { q: V(), p: V() }, k: 1 }, x = G.x, v = G.v, axf = V().copy(r.p).sub(r.e).normalize(), axu = V().copy(r.e).normalize(), axs = V().copy(r.p).normalize(), was = G.raw; let any = false;
    const clear = () => { x.q.set(0, 0, 0); x.p.set(0, 0, 0); v.q.set(0, 0, 0); v.p.set(0, 0, 0); x.s = x.u = x.f = 0; G.pend = null; };
    if (was) {
      const vq = rotv(q1.copy(r.q).multiply(q2.copy(was.q).invert()), V()).divideScalar(dt), vp = V().copy(r.p).sub(was.p).divideScalar(dt), ve = V().copy(r.e).sub(was.e).divideScalar(dt), up = (a, b, most) => a.distanceTo(b) > most && (a.length() > b.length() || a.dot(b) < 0);
      if (calm <= 0) clear(); else {
        const D = G.pend, J = D && D.n < 3 ? D : D ? null : { q: G.vq, p: G.vp, e: G.ve, n: 0 }, leap = J && (up(vq, J.q, (D ? 40 : 14) + 40 * (1 - calm)) || up(ve, J.e, (D ? 8 : 2.6) + 12 * (1 - calm)) || up(vp, J.p, (D ? 9 : 4) + 14 * (1 - calm))); /* a second jump may follow in the very next frame */
        if (D && !leap) { v.q.add(D.q).sub(vq).clampLength(0, 14); v.p.add(D.p).sub(vp).clampLength(0, 3); G.pend = null; }
        else if (leap) {
          const o = G.out, go = turnq(t1.copy(J.q).clampLength(0, 10).multiplyScalar(dt), Q()).multiply(o.q), a = V().copy(r.e), b = V().copy(o.e); a.addScaledVector(axs, -a.dot(axs)); b.addScaledVector(axs, -b.dot(axs));
          rotv(go.multiply(q2.copy(r.q).invert()), x.q); x.p.copy(o.p).addScaledVector(t1.copy(J.p).clampLength(0, 3), dt).sub(r.p); x.s = a.length() > .01 && b.length() > .01 ? Math.atan2(V().crossVectors(a, b).dot(axs), a.dot(b)) : 0; x.u = spun(o.u, r.u, axu); x.f = spun(o.f, r.f, axf); G.k = Math.max(.01, calm); G.pend = { q: J.q.clone(), p: J.p.clone(), e: J.e.clone(), n: J.n + 1 };
        } else { const du = spun(r.u, was.u, axu), df = spun(r.f, was.f, axf), most = .35 + 1.5 * (1 - calm); if (Math.abs(du) > most) x.u = wrap(x.u - du); if (Math.abs(df) > most) x.f = wrap(x.f - df); if (Math.max(Math.abs(du), Math.abs(df)) > most && !(G.k < calm)) G.k = Math.max(.01, calm); }
        for (const n of ['q', 'p']) { const j = v[n].clone().addScaledVector(x[n], y); v[n].addScaledVector(j, -y * dt).multiplyScalar(k); x[n].addScaledVector(j, dt).multiplyScalar(k); }
        const e = Math.exp(-y * .6 * dt); x.s *= e; x.u *= e; x.f *= e;
        if (x.q.lengthSq() + x.p.lengthSq() + x.s * x.s + x.u * x.u + x.f * x.f > 1e-6) { const m = Math.min(1, calm / G.k); this.putArm({ s: null, q: turnq(t1.copy(x.q).multiplyScalar(m), Q()).multiply(r.q), p: V().copy(r.p).addScaledVector(x.p, m), e: V().copy(r.e).applyAxisAngle(axs, x.s * m), u: turnq(t1.copy(axu).multiplyScalar(x.u * m), Q()).multiply(r.u), f: turnq(t1.copy(axf).multiplyScalar(x.f * m), Q()).multiply(r.f) }); any = true; }
      }
      G.vq = vq; G.vp = vp; G.ve = ve;
    } else { G.vq = V(); G.vp = V(); G.ve = V(); }
    G.raw = r; G.out = any ? this.seenArm() : r; return any;
  }
  /** The elbow goes round the line from shoulder to hand no faster than an elbow does: when what is asked of it jumps to another side, hand and racket stay where they are, the elbow goes on as it went and what is left of the jump dies away. */
  swivel(dt) {
    const r = this.seenArm(), G = this.sw ||= { n: null, ax: V(), w: 0, j: null, x: 0, v: 0 }, y = 1.386 / .07, k = Math.exp(-y * dt), ax = V().copy(r.p).normalize(), a = V().copy(r.e).addScaledVector(ax, -r.e.dot(ax)), h = a.length();
    if (G.n) G.n.applyQuaternion(q1.setFromUnitVectors(G.ax, ax)); G.ax.copy(ax); if (h < .02) { G.w *= .8; G.j = null; G.x *= k; G.v = 0; return false; } a.multiplyScalar(1 / h);
    if (G.n && Math.abs(G.n.dot(ax)) < .5) {
      const d = Math.atan2(V().crossVectors(G.n, a).dot(ax), G.n.dot(a)), w = d / dt, like = (p) => Math.abs(w - p) * h < 2.4;
      if (like(G.w) || w * G.w > 0 && Math.abs(w) < Math.abs(G.w)) { G.w = w; G.j = null; } else if (G.j !== null && like(G.j)) { G.v += G.w - w; G.w = w; G.j = null; } /* it really goes that fast */ else { G.x = wrap(G.x - d + G.w * dt); G.j = w; G.w *= .9; this.report.jump = (this.report.jump || 0) + 1; }
      const j = G.v + G.x * y; G.v = (G.v - j * y * dt) * k; G.x = (G.x + j * dt) * k;
    }
    G.n = a; if (Math.abs(G.x) * h < .002) return false; const t = Q().setFromAxisAngle(ax, G.x); this.putArm({ s: null, q: r.q, p: r.p, e: r.e.applyQuaternion(t), u: r.u.premultiply(t), f: r.f.premultiply(t) }); return true;
  }
  write() {
    const hipParent = this.bone[0].parent; this.bone[0].position.copy(this.X[0]); hipParent.worldToLocal(this.bone[0].position); this.bone[0].quaternion.copy(this.W[0]);
    for (let j = 1; j < this.L.length; j++) this.bone[j].quaternion.copy(this.L[j]);
    this.group.updateMatrixWorld(true);
  }
  pinch(w, dt = 0) { this.pinchW = w; this.life.free(w, dt); }
  /** Between the free hand's thumb and fingers. */
  tip(out) { out.set(0, 0, 0); for (const b of this.tips) out.add(b.getWorldPosition(t3)); const a = this.tips[0].getWorldPosition(t3); return out.sub(a).multiplyScalar(.5 / (this.tips.length - 1)).addScaledVector(a, .5); }
  eyes(out) { return this.head0 ? out.copy(this.eye).applyQuaternion(this.headQ).add(this.head0) : out.copy(this.eye).applyQuaternion(this.W[this.i.Head]).add(this.X[this.i.Head]); }
}
/** How far a is turned against b about the axis x. */
const spun = (a, b, x) => { const r = Q().copy(a).multiply(Q().copy(b).invert()); return wrap(2 * Math.atan2(r.x * x.x + r.y * x.y + r.z * x.z, r.w)); };
/** Follows something that may leap (now), no faster than most and pushed no harder than a: what goes at a pace one can keep up with is followed exactly. G keeps where it is (at), its speed (v), what was asked last (was). diff(x, y) = the way from y to x, add(x, s) = x gone on by s. */
function chase(G, now, dt, a, most, diff, add) {
  if (!G.at) { G.at = now.clone(); G.was = now.clone(); G.v = V(); return false; }
  const e = diff(now, G.at), r = diff(now, G.was).divideScalar(dt); G.was.copy(now); if (r.length() > most) r.setLength(most);
  const d = e.clone().addScaledVector(r, -dt), l = d.length(), want = r.clone(); if (l > 1e-6) want.addScaledVector(d, Math.min(l / dt, Math.sqrt(1.6 * a * l)) / l);
  const dv = want.sub(G.v), m = dv.length(); if (m > a * dt) dv.multiplyScalar(a * dt / m); G.v.add(dv); if (G.v.length() > most) G.v.setLength(most);
  const s = G.v.clone().multiplyScalar(dt); if (s.distanceTo(e) < 1e-3) { G.at.copy(now); return false; } add(G.at, s); return true;
}
const difv = (x, y) => V().copy(x).sub(y), addv = (x, s) => x.add(s), difq = (x, y) => rotv(q1.copy(x).multiply(q2.copy(y).invert()), V()), addq = (x, s) => x.premultiply(turnq(s, q2)).normalize();
const UP = V(0, 1, 0), FLOOR = .02, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)); const rotv = (q, o) => { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z); return l < 1e-7 ? o.set(0, 0, 0) : o.set(q.x, q.y, q.z).multiplyScalar(s * 2 * Math.atan2(l, s * q.w) / l); }, turnq = (v, o) => { const a = v.length(); if (a < 1e-7) return o.set(0, 0, 0, 1); const s = Math.sin(a / 2) / a; return o.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2)); }; // FLOOR: the toe joint's height over the floor when the foot is flat
