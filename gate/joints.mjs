// joints.mjs : what every joint of a figure does, in degrees. ONE definition for the motion data (data.mjs) and for play (body.js), so that the two never disagree.
// Neutral is the rest pose of the figure itself (upright, arms a little out, wrists straight, feet flat): every value is 0 there unless said otherwise, and the
// limits in limits.json are what a trained body reaches from it. The wrist is measured on the hand's own knuckles, not on the bone's axis (that one lies 23 degrees off).
export const JOINTS = ['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head', 'HeadEnd', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftLeg', 'LeftShin', 'LeftFoot', 'LeftToeBase', 'RightLeg', 'RightShin', 'RightFoot', 'RightToeBase'];
const PARENT = { Spine1: 'Hips', Spine2: 'Spine1', Chest: 'Spine2', Neck1: 'Chest', Neck2: 'Neck1', Head: 'Neck2', HeadEnd: 'Head', LeftShoulder: 'Chest', LeftArm: 'LeftShoulder', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm', RightShoulder: 'Chest', RightArm: 'RightShoulder', RightForeArm: 'RightArm', RightHand: 'RightForeArm', LeftLeg: 'Hips', LeftShin: 'LeftLeg', LeftFoot: 'LeftShin', LeftToeBase: 'LeftFoot', RightLeg: 'Hips', RightShin: 'RightLeg', RightFoot: 'RightShin', RightToeBase: 'RightFoot' };
export const PAR = JOINTS.map((n) => JOINTS.indexOf(PARENT[n])), I = Object.fromEntries(JOINTS.map((n, i) => [n, i]));
const D = 180 / Math.PI, cl = (v) => Math.max(-1, Math.min(1, v));
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mulS = (a, k) => [a[0] * k, a[1] * k, a[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qinv = (a) => [-a[0], -a[1], -a[2], a[3]];
export const rot = (q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
/** The turn between two ways of lying, degrees. */
export const between = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * D;
const ang = (a, b) => Math.acos(cl(dot(a, b) / (len(a) * len(b) || 1e-9))) * D, along = (a, n) => { const k = dot(a, n); return [a[0] - n[0] * k, a[1] - n[1] * k, a[2] - n[2] * k]; };
/** Places and world turns of a pose given as local turns; at: place of the hips. */
export function fk(L, T, at = [0, 0, 0]) { const W = [], X = []; for (let j = 0; j < JOINTS.length; j++) { const p = PAR[j]; if (p < 0) { W[j] = L[j]; X[j] = at; } else { W[j] = qmul(W[p], L[j]); X[j] = add(X[p], rot(W[p], T[j])); } } return { X, W }; }
/** rig: { t: places in the parent, r: local turns at rest, knuckles: { Right: { mid, idx, pin }, Left } in the hand's frame }. Gives of(X, W) -> { name: degrees }. */
export function human(rig) {
  const { X: RX, W: RW } = fk(rig.r, rig.t), up = [0, 1, 0], fwd = [0, 0, 1], left = [1, 0, 0], IR = RW.map(qinv);
  const since = (W, j) => qmul(W[j], IR[j]); // how the part has turned since rest
  const dir = (X, a, b) => unit(sub(X[b], X[a]));
  const twist = (r, ax) => { const p = r[0] * ax[0] + r[1] * ax[1] + r[2] * ax[2]; let a = 2 * Math.atan2(p, r[3]); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; return a * D; };
  const S = {}; for (const s of ['Right', 'Left']) {
    const A = I[s + 'Arm'], F = I[s + 'ForeArm'], H = I[s + 'Hand'], L = I[s + 'Leg'], K = I[s + 'Shin'], T = I[s + 'Foot'], B = I[s + 'ToeBase'], C = I[s + 'Shoulder'], k = rig.knuckles[s], sg = s === 'Left' ? 1 : -1, out = [sg, 0, 0];
    const d = unit(k.mid), r = unit(along(sub(k.idx, k.pin), d)), palm = s === 'Right' ? cross(d, r) : cross(r, d); // the hand: along the middle knuckle, toward the thumb, out of the palm
    const o = { A, F, H, L, K, T, B, C, sg, out, d, r, palm }; o.h0 = rot(IR[A], unit(cross(dir(RX, A, F), dir(RX, F, H)))); // the elbow's hinge as the upper arm carries it
    const fore = dir(RX, F, H), u = dir(RX, A, F), e1 = unit(along(mulS(u, -1), fore)), th = unit(along(rot(RW[H], r), fore)); o.tw0 = Math.atan2(dot(cross(e1, th), fore), dot(e1, th)) * D;
    { const s0 = dir(RX, K, T); o.kf0 = Math.atan2(-s0[2], -s0[1]) * D; o.ks0 = Math.asin(cl(dot(s0, out))) * D; const f0 = dir(RX, T, B); o.an0 = 180 - ang(s0, f0); const kf = unit(along(fwd, s0)), ff = unit(along(f0, s0)); o.yaw0 = Math.atan2(dot(cross(kf, ff), s0), dot(kf, ff)) * D; o.roll0 = Math.asin(cl(dot(out, s0))) * D; }
    S[s] = o;
  }
  return {
    rest: { X: RX, W: RW }, S,
    of(X, W) {
      const O = {}, h = since(W, I.Hips), c = since(W, I.Chest), hd = since(W, I.Head), rel = qmul(qinv(h), c), nk = qmul(qinv(c), hd);
      { const f = rot(rel, up); O['trunk twist'] = twist(rel, up); O['trunk forward'] = Math.atan2(f[2], f[1]) * D; O['trunk sideways'] = Math.asin(cl(f[0])) * D; }
      { const f = rot(nk, up); O['head turn'] = twist(nk, up); O['head forward'] = Math.atan2(f[2], f[1]) * D; O['head sideways'] = Math.asin(cl(f[0])) * D; }
      { let m = 0; for (const [a, b] of [[I.Hips, I.Spine1], [I.Spine1, I.Spine2], [I.Spine2, I.Chest]]) m = Math.max(m, between(since(W, a), since(W, b))); O['one joint of the back'] = m; }
      { let m = 0; for (const [a, b] of [[I.Chest, I.Neck1], [I.Neck1, I.Neck2], [I.Neck2, I.Head]]) m = Math.max(m, between(since(W, a), since(W, b))); O['one joint of the neck'] = m; }
      for (const s of ['Right', 'Left']) {
        const o = S[s], P = s === 'Right' ? 'R ' : 'L ', ic = qinv(c), ih = qinv(h);
        // shoulder girdle and upper arm, seen from the chest
        O[P + 'collarbone'] = between(c, since(W, o.C)); const u = dir(X, o.A, o.F), uc = rot(ic, u); O[P + 'arm behind'] = Math.asin(cl(-uc[2])) * D; O[P + 'arm across'] = Math.asin(cl(-uc[0] * o.sg)) * D;
        const f = dir(X, o.F, o.H), bend = ang(u, f); O[P + 'elbow'] = bend; O[P + 'elbow sideways'] = Math.asin(cl(dot(f, rot(W[o.A], o.h0)))) * D;
        // the hand on the forearm: d along the middle knuckle, r to the thumb, n out of the palm
        const d = rot(W[o.H], o.d), r = rot(W[o.H], o.r), n = rot(W[o.H], o.palm); O[P + 'wrist'] = ang(f, d); O[P + 'wrist to the palm'] = Math.atan2(-dot(f, n), dot(f, d)) * D; O[P + 'wrist to the thumb'] = -Math.asin(cl(dot(f, r))) * D;
        if (bend > 25) { const e1 = unit(along(mulS(u, -1), f)), th = unit(along(r, f)); let a = Math.atan2(dot(cross(e1, th), f), dot(e1, th)) * D - o.tw0; a -= 360 * Math.round(a / 360); O[P + 'forearm turned in'] = a * -o.sg * -1; }
        // hip, seen from the pelvis
        const th = rot(ih, dir(X, o.L, o.K)); O[P + 'thigh lifted'] = Math.acos(cl(-th[1])) * D; O[P + 'thigh behind'] = Math.asin(cl(-th[2])) * D; O[P + 'hip out'] = Math.asin(cl(dot(th, o.out))) * D;
        // knee, seen from the thigh
        const sh = dir(X, o.K, o.T), t = since(W, o.L), q = rot(qinv(t), sh); let kf = Math.atan2(-q[2], -q[1]) * D - o.kf0; kf -= 360 * Math.round(kf / 360); if (kf < -90) kf += 360; O[P + 'knee'] = kf; O[P + 'knee sideways'] = Math.asin(cl(dot(q, o.out))) * D - o.ks0;
        // ankle and foot, seen from the shin
// where the kneecap points is read off the bend of the knee itself, not off the shin bone: the game turns that bone about its own length without anything to see. A straight leg says nothing about it.
        const ft = dir(X, o.T, o.B), sq = along(ft, sh), kn = along(dir(X, o.L, o.K), sh), k = len(kn) > .42 ? unit(kn) : null, under = k && dot(sq, k) < -.5 * len(sq) && len(sq) > .2; O[P + 'toes up'] = o.an0 - (under ? 180 + ang(sh, ft) : 180 - ang(sh, ft)); /* past the line of the shin: folded back under */ if (k && len(sq) > .5 && !under) { const g = unit(sq); let y = Math.atan2(dot(cross(k, g), sh), dot(k, g)) * D - o.yaw0; y -= 360 * Math.round(y / 360); O[P + 'foot turned out'] = -y * o.sg; }
        O[P + 'foot rolled'] = Math.asin(cl(dot(rot(since(W, o.T), o.out), sh))) * D - o.roll0;
        O[P + 'toes bent'] = between(since(W, o.T), since(W, o.B));
      }
      return O;
    },
  };
}
/** The rig out of a .glb (its JSON part): what human() wants. */
export function rigOf(glb) {
  const N = Object.fromEntries(glb.nodes.filter((n) => n.name).map((n) => [n.name, n])), par = {}; glb.nodes.forEach((n) => (n.children || []).forEach((c) => { par[c] = n; }));
  const t = JOINTS.map((n) => N[n].translation || [0, 0, 0]), r = JOINTS.map((n) => N[n].rotation || [0, 0, 0, 1]), knuckles = {};
  for (const s of ['Right', 'Left']) { const at = (k) => { let n = N[s + 'Hand' + k], p = [...(n.translation || [0, 0, 0])]; for (let q = par[glb.nodes.indexOf(n)]; q && q.name !== s + 'Hand'; q = par[glb.nodes.indexOf(q)]) p = add(rot(q.rotation || [0, 0, 0, 1], p), q.translation || [0, 0, 0]); return p; }; knuckles[s] = { mid: at('Middle2'), idx: at('Index2'), pin: at('Pinky2') }; }
  return { t, r, knuckles };
}
