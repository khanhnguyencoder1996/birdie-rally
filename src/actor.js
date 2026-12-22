// One body: the walker's pose on the skeleton, the stroke's trunk on top, feet held on the floor, the arm solved to the racket.
import * as T from 'three';
import { clamp, smooth } from './flight.js';
import { Life } from './live.js';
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
    { const n = (k) => node('LeftHand' + k), a = n('Index1') || n('Index2'), b = n('Pinky1') || n('Pinky2') || n('Ring1'), c = n('Middle1') || n('Middle2'), I2 = this.i, up = (o) => { const p = o.position.clone(); for (let q = o.parent; q && q !== this.bone[I2.LeftHand]; q = q.parent) p.applyQuaternion(q.quaternion).add(q.position); return p; }; this.palm0 = a && b && c ? up(c).cross(up(a).sub(up(b))).normalize() : null; } /* which way the free hand's palm looks, in the hand's own frame */
    this.lock = [0, 1].map(() => ({ on: false, p: V(), off: V(), vel: V(), was: null, now: V(), step: null, y: 0, tw: 0, h: 0, clear: 0 })); this.sag = 0;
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
      return { w: basis(f, hx).multiply(A.l0).multiply(hrest).invert(), f: f.clone(), v: (Math.max(0, bend - 2) / .4) ** 2 + (Math.max(0, .21 - rib) / .05) ** 2 + 1.6 * phi * phi + (jump / .13) ** 2 + this.calm * (Math.max(0, jump - .06) / .03) ** 2 + (this.firm || 0) * (jump / .02) ** 2 };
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
  hold(g, q, pole, slack = 0, own = 0) {
    const A = this.arm.r, hq = q.clone().multiply(q1.copy(this.clubQ).invert()), hp = g.clone().sub(t1.copy(this.clubP).applyQuaternion(hq));
    const s0 = this.X[A.u], d = hp.clone().sub(s0), up = clamp((d.y / Math.max(.2, d.length()) + .15) * .42, 0, .42);
    this.turn(A.s, this.fwd, -up); // the collarbone lifts with the arm (about the way he faces: his right side up)
    t1.copy(this.X[A.u]).sub(this.X[A.s]); t2.copy(hp).sub(this.X[A.u]); const along = clamp(t2.dot(this.fwd) * .5, -.12, .28); this.turn(A.s, UP, along * .7);
    // still short: the shoulder reaches (collarbone first), then the chest turns after it
    this.neck0 = this.X[this.i.Neck1].clone(); this.head0 = this.X[this.i.Head].clone(); (this.headQ ||= Q()).copy(this.W[this.i.Head]);
    for (const [j, most] of [[A.s, .32], [this.i.Chest, .3], [this.i.Spine2, .22]]) { const S0 = this.X[A.u], need = hp.distanceTo(S0) - (this.t[A.l].length() + this.t[A.h].length()) * .985; if (need <= 0) break; const arm = S0.clone().sub(this.X[j]), to = hp.clone().sub(S0).normalize(), ax = arm.clone().cross(to), l = ax.length(); if (l > .02) this.turn(j, ax.multiplyScalar(1 / l), Math.min(most, need / l) * (1 - own)); }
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
    this.calm = o.calm ?? 1; this.firm = o.club?.firm; const I = this.i, yaw = w.yaw, R = this.R = Q().setFromAxisAngle(UP, yaw); this.fwd = V(Math.sin(yaw), 0, Math.cos(yaw)); this.right = V(-Math.cos(yaw), 0, Math.sin(yaw));
    (this.seen ||= this.L.map(Q)).forEach((q, j) => q.copy(this.L[j])); this.seenDt = dt; w.q.forEach((q, j) => this.L[j].copy(q));
    this.X[0].copy(w.hips).applyQuaternion(R).add(w.pos); this.X[0].y += o.air || 0; this.W[0].copy(R).multiply(this.L[0]); this.fk(1);
    const ankles = [[I.LeftLeg, I.LeftShin, I.LeftFoot, I.LeftToeBase], [I.RightLeg, I.RightShin, I.RightFoot, I.RightToeBase]].map((k) => ({ k, a: this.X[k[2]].clone(), t: this.X[k[3]].clone(), knee: this.X[k[1]].clone(), w: this.W[k[2]].clone() }));
    // the trunk: turn, lean, side bend shared by three joints; the hips take a quarter of the turn
    this.X[0].y -= (o.drop || 0) + this.sag; this.X[0].addScaledVector(this.fwd, -(o.lean || 0) * .16);
    q1.setFromAxisAngle(UP, -(o.twist || 0) * .22).multiply(this.W[0]); this.W[0].copy(q1); q1.setFromAxisAngle(this.right, -(o.lean || 0) * .3).multiply(this.W[0]); this.W[0].copy(q1); this.fk(1);
    for (const j of [I.Spine1, I.Spine2, I.Chest]) { this.turn(j, UP, -(o.twist || 0) * .26); this.turn(j, this.right, -(o.lean || 0) * .235); this.turn(j, this.fwd, (o.side || 0) / 3); }
    const N = o.live || {}; this.life.breathe(N.speed || 0, N.hard || 0, N.still || 0, dt);
    this.feet(w, o, dt, ankles);
    // head looks at the shuttle
    this.life.look(o.look, o.gaze ?? 1, dt, o.quick);
    // the free arm
    if (o.left && o.left.w > .01) { const A = this.arm.l, S = this.X[A.u], el = this.X[A.l].clone(), now = this.X[A.h].clone(), to = now.lerp(o.left.to, o.left.w), up = clamp((to.y - S.y) * .95, 0, .45) * clamp(o.left.w * 1.3, 0, 1); this.turn(A.s, this.fwd, up); const S1 = this.X[A.u].clone(), ln = to.clone().sub(S1).normalize(), flat = (v) => v.addScaledVector(ln, -v.dot(ln)), own = el.sub(S1), ho = flat(own.clone()).length(), nd = flat(own.clone()).multiplyScalar((1 - o.left.w) * smooth(.015, .09, ho) / Math.max(1e-5, ho)).add(flat((o.left.pole || this.fwd).clone().normalize()).multiplyScalar(o.left.w)).normalize(), np = this.elL && this.elOn ? flat(this.elL.clone().applyQuaternion(R)) : flat(own.clone()); if (np.length() < .05) np.copy(nd); np.normalize();
      const ang = Math.atan2(V().crossVectors(np, nd).dot(ln), np.dot(nd)), st = clamp(ang * (1 - Math.exp(-dt * 10)), -9 * dt, 9 * dt); this.elV = (this.elV || 0) + clamp(st - (this.elV || 0), -1.6 * dt, 1.6 * dt); np.applyAxisAngle(ln, this.elV); this.elL = np.clone().applyQuaternion(R.clone().invert()); this.elOn = true; this.limb(A.u, A.l, A.h, to, np.multiplyScalar(.4).add(this.X[A.u])); } else this.elOn = false;
    if (this.palm0 && o.left && (o.left.palm > .01 || Math.abs(this.palmA || 0) > .01)) { /* loose, it looks down and in, not up like a shrug */ const A = this.arm.l, f = this.X[A.h].clone().sub(this.X[A.l]).normalize(), flat = (v) => v.addScaledVector(f, -v.dot(f)), p = flat(this.palm0.clone().applyQuaternion(this.W[A.h])), d = flat(V(0, -.75, 0).addScaledVector(this.right, .65)); let a = 0; if (p.length() > .15 && d.length() > .15) { a = Math.atan2(V().crossVectors(p, d).dot(f), p.dot(d)); a = clamp(a, -1.5, 1.5) * smooth(3.1, 2.6, Math.abs(a)) * o.left.palm; } this.palmA = (this.palmA || 0) + clamp((a - (this.palmA || 0)) * (1 - Math.exp(-dt * 9)), -7 * dt, 7 * dt); this.turn(A.l, f, this.palmA * .5); this.turn(A.h, f, this.palmA * .5); }
    if (o.clear) this.life.clear('l', o.clear.l, dt);
    // the racket arm: solved to the racket where the strings have a place to be, the performance's own everywhere else
    const A = this.arm.r, J = [A.s, A.u, A.l, A.h], nat = o.club ? o.club.nat || 0 : 1; if (nat > 0) (this.own ||= J.map(Q)).forEach((q, k) => q.copy(o.club?.own ? o.club.own[k] : this.L[J[k]])); if (nat >= 1 && o.club?.own) { J.forEach((j, k) => this.L[j].copy(this.own[k])); this.fk(A.s); }
    if (nat < 1) {
      if (o.club.str > 0) { const S = this.X[A.u], d = this.X[A.h].clone().sub(S).normalize(), e = this.X[A.l].clone().sub(S); e.addScaledVector(d, -e.dot(d)); const h = e.length(); if (h > .02) o.club.pole.lerp(e.multiplyScalar(1 / h), o.club.str * smooth(.03, .14, h) * .85).normalize(); } // the elbow stays where the performance has it
      this.hold(o.club.g, o.club.q, o.club.pole, o.club.slack, Math.max(nat, o.club.past || 0) /* once the shuttle is away the trunk no longer reaches after the racket */); if (nat > 0) { J.forEach((j, k) => this.L[j].slerp(this.own[k], nat)); this.fk(A.s); if (o.club.past) this.el0.copy(this.X[A.l]).sub(this.X[A.u]); } } else { this.neck0 = this.X[I.Neck1].clone(); this.head0 = this.X[I.Head].clone(); (this.headQ ||= Q()).copy(this.W[I.Head]); this.el0 = this.X[A.l].clone().sub(this.X[A.u]); this.roll0 = 0; }
    const soft = this.even(dt, o.calm ?? 1), moved = o.clear && this.life.clear('r', o.clear.r, dt, o.clear.skip); this.life.face(dt); this.life.after(dt);
    this.clubNow = nat > 0 || soft || moved ? { g: this.clubP.clone().applyQuaternion(this.W[A.h]).add(this.X[A.h]), q: this.W[A.h].clone().multiply(this.clubQ) } : null;
    this.group.updateMatrixWorld(true);
    this.write();
  }
  /** Feet: a planted one stays where it came down (place and heading); when the body has gone too far from it, it is lifted and set down anew, one at a time. In the air a foot
   *  comes over from where it stood to where the take has it, a little ahead when the body travels faster than the take. A leg that gets short rolls up onto its toes first. */
  feet(w, o, dt, ankles) {
    const air = (o.air || 0) > .02, A = w.action, near = A?.kind === 'stroke' && A.go && Math.abs(A.due) < .07, lim = A ? (A.kind === 'act' ? .16 : .24) : .17; let short = 0; this.report.slide = 0; if (w.dip > 0) for (const f of ankles) { const d = w.dip - Math.max(0, f.t.y + w.dip - FLOOR) * .72; f.a.y += d; f.t.y += d; }
    ankles.forEach((f, s) => {
      const L = this.lock[s], M = this.lock[1 - s], con = !air && w.con[s] > 0, want = f.t.clone().setY(0), vw = L.was ? want.clone().sub(L.was).divideScalar(dt) : V(), arm = f.a.clone().sub(f.t), head = Math.atan2(-arm.x, -arm.z), before = L.now.clone(), fresh = !L.was; (L.was ||= V()).copy(want);
      const lead = L.lead = w.drift ? V(w.drift.x, 0, w.drift.z).multiplyScalar(.5 * Math.min(.4, w.stance[s])).clampLength(0, .15) : V();
      if (vw.length() > 14) { vw.setLength(14); } // the root was set down elsewhere
      if (fresh && con) { L.on = true; L.p.copy(want); L.h = head; }
      if (L.on) {
        const d = Math.hypot(L.p.x - want.x, L.p.z - want.z), far = d > lim || L.need > .05;
        if (!con) { L.on = false; L.off.copy(L.p).sub(want); L.vel.copy(vw).multiplyScalar(-1); }
        else if (far && !near && ((M.on || !w.con[1 - s]) || d > lim * 1.7 || L.need > .1)) { L.on = false; L.step = { t: 0, T: clamp(.15 + d * .3, .17, .28), p: L.p.clone(), h: clamp(.025 + d * .13, .03, .085) }; }
      }
      let up = 0;
      if (L.step) {
        const S = L.step; S.t += dt; const u = Math.min(1, S.t / S.T), e = u * u * (3 - 2 * u), to = want.clone().add(lead); L.off.copy(S.p).lerp(to, e).sub(want); up = S.h * Math.sin(Math.PI * u); if (u >= 1 || !con && u > .4) { L.step = null; L.vel.set(0, 0, 0); if (con) { L.on = true; L.p.copy(want).add(L.off); L.h = head + L.tw; } }
      } else if (!L.on) {
        if (con) { L.on = true; L.p.copy(want).add(L.off); L.h = head + L.tw; } else { const x = L.off.sub(lead), y = 19, j = L.vel.clone().addScaledVector(x, y), k = Math.exp(-y * dt); L.vel.addScaledVector(j, -y * dt).multiplyScalar(k); x.addScaledVector(j, dt).multiplyScalar(k).add(lead); }
      }
      if (L.on) { L.off.copy(L.p).sub(want); L.tw = clamp(wrap(L.h - head), -.75, .75); } else L.tw *= Math.exp(-dt * 12);
      const at = L.now.copy(want).add(L.off), v = fresh ? 0 : Math.hypot(at.x - before.x, at.z - before.z) / dt; if (L.on && !fresh) this.report.slide = Math.max(this.report.slide, v);
      L.clear += ((L.on ? 0 : .032 * smooth(.5, 1.6, v) * smooth(.075, .035, f.t.y)) - L.clear) * (1 - Math.exp(-dt * 26)); L.y += ((L.on ? FLOOR - f.t.y : Math.max(0, FLOOR - f.t.y)) - L.y) * (1 - Math.exp(-dt * 30));
      // the foot about its toes: heading held, heel up when the leg gets short
      const toe = at.clone().setY(Math.max(FLOOR - .004, f.t.y + L.y + L.clear + up)), fw = f.w.clone(); if (Math.abs(L.tw) > 1e-4) { q1.setFromAxisAngle(UP, L.tw); arm.applyQuaternion(q1); fw.premultiply(q1); }
      if (toe.y + arm.y < .062) arm.y = .062 - toe.y;
      const H = this.X[f.k[0]], most = (this.t[f.k[1]].length() + this.t[f.k[2]].length()) * .992, gap = () => toe.clone().add(arm).distanceTo(H) - most; let g = gap(), roll = 0, axis = null;
      if (g > 0) { const ax = axis = V().crossVectors(arm, H.clone().sub(toe)), l = ax.length(); if (l > 1e-4) { ax.multiplyScalar(1 / l); const a0 = arm.clone(); let lo = 0, hi = .75; for (let n = 0; n < 7; n++) { roll = (lo + hi) / 2; arm.copy(a0).applyAxisAngle(ax, roll); if (gap() > 0) lo = roll; else hi = roll; } fw.premultiply(q1.setFromAxisAngle(ax, roll)); g = gap(); } }
      L.need = Math.max(0, g); if (L.on) short = Math.max(short, L.need, (roll - .3) * .12);
      const goal = toe.clone().add(arm), knee = f.knee.clone().add(L.off).addScaledVector(this.fwd, .12); this.limb(...f.k.slice(0, 3), goal, knee); this.setW(f.k[2], fw); this.fk(f.k[2]); if (roll > .01) this.turn(f.k[3], axis, -roll);
      if (!air) { /* a heel that lifts leaves the toes flat on the floor */ const j = f.k[3], e = t1.set(0, .067, 0).applyQuaternion(this.W[j]), y = this.X[j].y, up = Math.asin(clamp((.004 - y) / .067, -.9, .9)) - Math.asin(clamp(e.y / .067, -1, 1)); if (up > .01 && y < .06) { const ax = t3.set(-e.z, 0, e.x).normalize(); this.turn(j, ax, clamp(up, 0, .9)); } }
      w.con[s] = L.on ? 1 : 0;
    });
    this.sag += (clamp(short * 1.3, 0, .11) - this.sag) * (1 - Math.exp(-dt * 14));
  }
  /** The arms as they are seen, with their pace, handed to the walker: a performance that takes them over begins from there. */
  lend(w) { const I = this.i; for (const j of [I.LeftShoulder, I.LeftArm, I.LeftForeArm, I.LeftHand, I.RightShoulder, I.RightArm, I.RightForeArm, I.RightHand]) { w.q[j].copy(this.L[j]); w.pq[j].copy(this.L[j]); if (this.seen) rotv(q1.copy(this.L[j]).multiply(q2.copy(this.seen[j]).invert()), w.pv[j]).divideScalar(this.seenDt).clampLength(0, 12); } }
  /** Arms, neck and head go on from where they are and as fast as they go when what is asked of them jumps; the difference dies away. calm: 0 round the meeting, where the racket's own path is the law. */
  even(dt, calm) {
    const I = this.i, E = this.ev ||= [I.Neck1, I.Neck2, I.Head, I.LeftShoulder, I.LeftArm, I.LeftForeArm, I.LeftHand, I.RightShoulder, I.RightArm, I.RightForeArm, I.RightHand].map((j) => ({ j, q: null, v: V(), x: V(), xv: V(), pend: false })), y = 1.386 / .075, k = Math.exp(-y * dt); let any = false;
    for (const e of E) {
      const raw = this.L[e.j].clone(); if (!e.q) { e.q = raw; continue; } const v = rotv(q1.copy(raw).multiply(q2.copy(e.q).invert()), V()).divideScalar(dt), dv = v.distanceTo(e.v), most = (e.j <= I.Head ? 3 : 8) + 40 * (1 - calm);
      if (calm <= 0) { e.x.set(0, 0, 0); e.xv.set(0, 0, 0); e.v.copy(v); e.pend = false; } else {
        if (e.pend) { e.xv.add(e.v).sub(v).clampLength(0, 14); e.v.copy(v); e.pend = false; }
        else if (dv > most) { const go = turnq(t1.copy(e.v).clampLength(0, 10).multiplyScalar(dt), Q()).multiply(e.q); rotv(turnq(e.x, Q()).multiply(go).multiply(q2.copy(raw).invert()), e.x).clampLength(0, 1.1); e.pend = true; }
        else e.v.copy(v);
        const j = e.xv.clone().addScaledVector(e.x, y); e.xv.addScaledVector(j, -y * dt).multiplyScalar(k); e.x.addScaledVector(j, dt).multiplyScalar(k);
        if (e.x.lengthSq() > 1e-6) { this.L[e.j].premultiply(turnq(t1.copy(e.x).multiplyScalar(calm), q1)).normalize(); any = true; }
      }
      e.q = raw;
    }
    if (any) this.fk(1); return any;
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
const UP = V(0, 1, 0), FLOOR = .02, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)); const rotv = (q, o) => { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z); return l < 1e-7 ? o.set(0, 0, 0) : o.set(q.x, q.y, q.z).multiplyScalar(s * 2 * Math.atan2(l, s * q.w) / l); }, turnq = (v, o) => { const a = v.length(); if (a < 1e-7) return o.set(0, 0, 0, 1); const s = Math.sin(a / 2) / a; return o.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2)); }; // FLOOR: the toe joint's height over the floor when the foot is flat
