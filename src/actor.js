// One body: the walker's pose on the skeleton, the stroke's trunk on top, feet held on the floor, the arm solved to the racket.
import * as T from 'three';
import { clamp, smooth } from './flight.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
const PARENT = { Spine1: 'Hips', Spine2: 'Spine1', Chest: 'Spine2', Neck1: 'Chest', Neck2: 'Neck1', Head: 'Neck2', HeadEnd: 'Head', LeftShoulder: 'Chest', LeftArm: 'LeftShoulder', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm',
  RightShoulder: 'Chest', RightArm: 'RightShoulder', RightForeArm: 'RightArm', RightHand: 'RightForeArm', LeftLeg: 'Hips', LeftShin: 'LeftLeg', LeftFoot: 'LeftShin', LeftToeBase: 'LeftFoot', RightLeg: 'Hips', RightShin: 'RightLeg', RightFoot: 'RightShin', RightToeBase: 'RightFoot' };
const m4 = new T.Matrix4(), t1 = V(), t2 = V(), t3 = V(), q1 = Q(), q2 = Q();
const basis = (a, b) => { const x = a.clone().normalize(), z = x.clone().cross(b).normalize(), y = z.clone().cross(x); return Q().setFromRotationMatrix(m4.makeBasis(x, y, z)); };
export const ARM = .287368 + .271337, SWEET = .47;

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
    this.lock = [0, 1].map(() => ({ on: false, p: V(), off: V() }));
    this.report = { reach: 0, twist: 0, slide: 0 }; this.sink = 0;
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
      return { w: basis(f, hx).multiply(A.l0).multiply(hrest).invert(), f: f.clone(), v: (Math.max(0, bend - 2) / .4) ** 2 + (Math.max(0, .21 - rib) / .05) ** 2 + 1.6 * phi * phi + (jump / .13) ** 2 };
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
  hold(g, q, pole, slack = 0) {
    const A = this.arm.r, hq = q.clone().multiply(q1.copy(this.clubQ).invert()), hp = g.clone().sub(t1.copy(this.clubP).applyQuaternion(hq));
    const s0 = this.X[A.u], d = hp.clone().sub(s0), up = clamp((d.y / Math.max(.2, d.length()) + .15) * .42, 0, .42);
    this.turn(A.s, this.fwd, -up); // the collarbone lifts with the arm (about the way he faces: his right side up)
    t1.copy(this.X[A.u]).sub(this.X[A.s]); t2.copy(hp).sub(this.X[A.u]); const along = clamp(t2.dot(this.fwd) * .5, -.12, .28); this.turn(A.s, UP, along * .7);
    // still short: the shoulder reaches (collarbone first), then the chest turns after it
    this.neck0 = this.X[this.i.Neck1].clone(); this.head0 = this.X[this.i.Head].clone(); (this.headQ ||= Q()).copy(this.W[this.i.Head]);
    for (const [j, most] of [[A.s, .32], [this.i.Chest, .3], [this.i.Spine2, .22]]) { const S0 = this.X[A.u], need = hp.distanceTo(S0) - (this.t[A.l].length() + this.t[A.h].length()) * .985; if (need <= 0) break; const arm = S0.clone().sub(this.X[j]), to = hp.clone().sub(S0).normalize(), ax = arm.clone().cross(to), l = ax.length(); if (l > .02) this.turn(j, ax.multiplyScalar(1 / l), Math.min(most, need / l)); }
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
    const I = this.i, yaw = w.yaw, R = this.R = Q().setFromAxisAngle(UP, yaw); this.fwd = V(Math.sin(yaw), 0, Math.cos(yaw)); this.right = V(-Math.cos(yaw), 0, Math.sin(yaw));
    w.q.forEach((q, j) => this.L[j].copy(q));
    this.X[0].copy(w.hips).applyQuaternion(R).add(w.pos); this.X[0].y += o.air || 0; this.W[0].copy(R).multiply(this.L[0]); this.fk(1);
    const ankles = [[I.LeftLeg, I.LeftShin, I.LeftFoot, I.LeftToeBase], [I.RightLeg, I.RightShin, I.RightFoot, I.RightToeBase]].map((k) => ({ k, a: this.X[k[2]].clone(), t: this.X[k[3]].clone(), knee: this.X[k[1]].clone(), w: this.W[k[2]].clone() }));
    // the trunk: turn, lean, side bend shared by three joints; the hips take a quarter of the turn
    this.X[0].y -= o.drop || 0; this.X[0].addScaledVector(this.fwd, -(o.lean || 0) * .16);
    q1.setFromAxisAngle(UP, -(o.twist || 0) * .22).multiply(this.W[0]); this.W[0].copy(q1); q1.setFromAxisAngle(this.right, -(o.lean || 0) * .3).multiply(this.W[0]); this.W[0].copy(q1); this.fk(1);
    for (const j of [I.Spine1, I.Spine2, I.Chest]) { this.turn(j, UP, -(o.twist || 0) * .26); this.turn(j, this.right, -(o.lean || 0) * .235); this.turn(j, this.fwd, (o.side || 0) / 3); }
    // feet
    this.report.slide = 0;
    ankles.forEach((f, s) => {
      const L = this.lock[s], air = (o.air || 0) > .02, plant = !air && w.con[s] > 0, want = f.t.clone();
      if (plant && !L.on) { L.on = true; L.p.copy(want).add(L.off); L.p.y = 0; }
      else if (L.on && (!plant || Math.hypot(L.p.x - want.x, L.p.z - want.z) > (w.action ? .7 : .16))) { L.on = false; L.off.copy(L.p).sub(want); L.off.y = 0; }
      if (L.on) L.off.set(L.p.x - want.x, 0, L.p.z - want.z); else L.off.multiplyScalar(Math.exp(-dt * 13));
      const goal = f.a.clone().add(L.off); goal.y = Math.max(goal.y, .062 + Math.max(0, f.a.y - f.t.y - .05)); const toeLow = .018 - (f.t.y); if (toeLow > 0 && !air) goal.y += toeLow;
      const knee = f.knee.clone().add(L.off).addScaledVector(this.fwd, .12); this.limb(...f.k.slice(0, 3), goal, knee); this.setW(f.k[2], f.w); this.fk(f.k[2]);
    });
    // head looks at the shuttle
    if (o.look) { const h = this.X[I.Head], d = o.look.clone().sub(h), a = Math.atan2(d.dot(this.right), d.dot(this.fwd)), e = Math.atan2(d.y, Math.hypot(d.x, d.z)); const f = t3.set(0, 0, 1).applyQuaternion(this.W[I.Head]), a0 = Math.atan2(f.dot(this.right), f.dot(this.fwd)), e0 = Math.asin(clamp(f.y, -1, 1));
      const da = (clamp(a, -1.25, 1.25) - a0) * smooth(.12, .7, Math.hypot(d.x, d.z)), de = clamp(e, -.7, .85) - e0; for (const [j, k] of [[I.Neck1, .25], [I.Neck2, .25], [I.Head, .5]]) { this.turn(j, UP, -da * k); this.turn(j, this.right, de * k); } }
    // the free arm
    if (o.left && o.left.w > .01) { const A = this.arm.l, S = this.X[A.u], el = this.X[A.l].clone(), now = this.X[A.h].clone(), to = now.lerp(o.left.to, o.left.w), up = clamp((to.y - S.y) * .7, 0, .35); this.turn(A.s, this.fwd, up); this.limb(A.u, A.l, A.h, to, el.addScaledVector(o.left.pole || this.fwd, o.left.w * .4)); }
    if (o.club) this.hold(o.club.g, o.club.q, o.club.pole, o.club.slack);
    this.group.updateMatrixWorld(true);
    this.write();
  }
  write() {
    const hipParent = this.bone[0].parent; this.bone[0].position.copy(this.X[0]); hipParent.worldToLocal(this.bone[0].position); this.bone[0].quaternion.copy(this.W[0]);
    for (let j = 1; j < this.L.length; j++) this.bone[j].quaternion.copy(this.L[j]);
    this.group.updateMatrixWorld(true);
  }
  pinch(w) { if (Math.abs(w - this.pinchW) > .002) { this.pinchW = w; for (const f of this.fingers) f.b.quaternion.copy(f.a).slerp(f.q, w * f.k); } }
  /** Between the free hand's thumb and fingers. */
  tip(out) { out.set(0, 0, 0); for (const b of this.tips) out.add(b.getWorldPosition(t3)); const a = this.tips[0].getWorldPosition(t3); return out.sub(a).multiplyScalar(.5 / (this.tips.length - 1)).addScaledVector(a, .5); }
  eyes(out) { return this.head0 ? out.copy(this.eye).applyQuaternion(this.headQ).add(this.head0) : out.copy(this.eye).applyQuaternion(this.W[this.i.Head]).add(this.X[this.i.Head]); }
}
const UP = V(0, 1, 0);
