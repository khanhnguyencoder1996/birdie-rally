// Motion matching over the footwork takes: every tenth of a second the frame whose path ahead, feet and hips fit the
// controller best is found, and the change of frame is hidden by letting the pose difference die away (inertialisation).
import * as T from 'three';
const FUT = [6, 12, 20], NF = 27;
const W = [1.1, 1.1, 1.3, 1.3, 1.5, 1.5, .9, .9, 1.1, 1.1, 1.2, 1.2, .75, .5, .75, .75, .5, .75, .8, .8, .8, .8, .8, .8, 1.1, .5, 1.1];
const LUNGES = ['cross_50_0', 'cross_50_2', 'cross_50_4', 'cross_75_1', 'cross_75_2', 'cross_75_4', 'lunge_r35_0', 'lunge_r35_1', 'lunge_r75_0', 'lunge_r75_2', 'lunge_r110_0', 'lunge_r110_2', 'lunge_l110_1', 'lunge_l110_2'], JUMPS = ['jump_3'];
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

export class MotionDB {
  constructor(meta, buf) {
    this.fps = 30; this.names = meta.joints; this.J = meta.joints.length; this.takes = meta.takes; this.N = meta.frames;
    const arr = (k) => { const a = meta.arrays[k], n = a.shape.reduce((x, y) => x * y, 1), C = { '<f4': Float32Array, '<i2': Int16Array, '|u1': Uint8Array }[a.type]; return new C(buf, a.offset, n); };
    this.root = arr('root'); this.hips = arr('hips'); this.feet = arr('feet'); this.con = arr('con'); this.q = arr('q');
    this.takeOf = new Uint16Array(this.N); this.end = new Uint32Array(this.N);
    this.takes.forEach((t, i) => { for (let f = t.start; f < t.start + t.n; f++) { this.takeOf[f] = i; this.end[f] = t.start + t.n - 1; } });
    this.mend(); this.build();
  }
  /** A free arm that turns over between two frames of a take (a fault of the take) is led over in a third of a second. */
  mend() {
    const J = this.J, q = this.q, at = (f, j, o) => { const i = (f * J + j) * 4; return o.set(q[i], q[i + 1], q[i + 2], q[i + 3]).normalize(); }, a = new T.Quaternion(), b = new T.Quaternion(), arm = ['LeftArm', 'LeftForeArm', 'LeftHand'].map((n) => this.names.indexOf(n));
    for (const t of this.takes) for (const j of arm) for (let i = 0; i < t.n - 1; i++) { const f = t.start + i; if (at(f, j, a).angleTo(at(f + 1, j, b)) < 1.1) continue; const u = Math.max(0, i - 5), v = Math.min(t.n - 1, i + 6); at(t.start + u, j, a); at(t.start + v, j, b); for (let k = u + 1; k < v; k++) { const x = (k - u) / (v - u), c = a.clone().slerp(b, x * x * (3 - 2 * x)), o = ((t.start + k) * J + j) * 4; q[o] = c.x * 32767; q[o + 1] = c.y * 32767; q[o + 2] = c.z * 32767; q[o + 3] = c.w * 32767; } i = v; }
  }
  ahead(f, k, out) {
    const g = Math.min(f + k, this.end[f]), r = this.root, dx = r[g * 3] - r[f * 3], dz = r[g * 3 + 1] - r[f * 3 + 1], h = r[f * 3 + 2], c = Math.cos(h), s = Math.sin(h);
    out[0] = c * dx - s * dz; out[1] = s * dx + c * dz; const d = r[g * 3 + 2] - h; out[2] = Math.sin(d); out[3] = Math.cos(d);
  }
  build() {
    const F = this.F = new Float32Array(this.N * NF), t = [0, 0, 0, 0], ft = this.feet;
    this.pen = new Float32Array(this.N); /* standing about upright, or squatting, is no stance to wait for a shuttle in */ this.ok = []; this.stroll = []; // frames one may go to: footwork in play, and walking between the rallies
    for (let f = 0; f < this.N; f++) {
      const take = this.takes[this.takeOf[f]], o = f * NF;
      FUT.forEach((k, i) => { this.ahead(f, k, t); F[o + i * 2] = t[0]; F[o + i * 2 + 1] = t[1]; F[o + 6 + i * 2] = t[2]; F[o + 7 + i * 2] = t[3]; });
      const a = Math.max(take.start, f - 1), b = Math.min(this.end[f], f + 1), dt = (b - a) / 30;
      for (let s = 0; s < 2; s++) for (let c = 0; c < 3; c++) {
        const i = s * 6 + 3 + c;
        F[o + 12 + s * 3 + c] = ft[f * 12 + i] / 1e4; F[o + 18 + s * 3 + c] = (ft[b * 12 + i] - ft[a * 12 + i]) / 1e4 / dt;
      }
      const r = this.root, h = r[f * 3 + 2], c = Math.cos(h), s = Math.sin(h), dx = (r[b * 3] - r[a * 3]) / dt, dz = (r[b * 3 + 1] - r[a * 3 + 1]) / dt;
      F[o + 24] = c * dx - s * dz; F[o + 25] = (this.hips[b * 3 + 1] - this.hips[a * 3 + 1]) / 1e4 / dt; F[o + 26] = s * dx + c * dz;
      if (take.tag === 'move') { const v = Math.hypot(F[o], F[o + 1]) / (FUT[0] / 30), y = this.hips[f * 3 + 1] / 1e4; this.pen[f] = 22 * (Math.max(0, y - .9) + Math.max(0, .77 - y)) * Math.max(0, 1 - v / 1.2); } if (take.tag === 'move' && f <= this.end[f] - 21) this.ok.push(f); if (take.tag === 'walk' && f <= this.end[f] - 21) this.stroll.push(f);
    }
    // how long the stand lasts that a foot is in or comes to next, in frames; stands and lifts of one or two frames are noise
    this.stand = new Uint8Array(this.N * 2); for (const t of this.takes) for (let s = 0; s < 2; s++) { const at = (i) => (t.start + i) * 2 + s, run = (v, most) => { for (let i = 0; i < t.n;) { let j = i; while (j < t.n && this.con[at(j)] === this.con[at(i)]) j++; if (this.con[at(i)] === v && j - i <= most && i > 0 && j < t.n) for (let k = i; k < j; k++) this.con[at(k)] = 1 - v; i = j; } }; run(0, 2); run(1, 1); let n = 6; for (let i = t.n - 1; i >= 0;) { let j = i; while (j >= 0 && this.con[at(j)] === this.con[at(i)]) j--; if (this.con[at(i)]) n = i - j; for (let k = j + 1; k <= i; k++) this.stand[at(k)] = Math.min(255, n); i = j; } }
    // one scale per kind of feature, so that metres of path and metres of foot compare
    this.mean = new Float32Array(NF); this.scale = new Float32Array(NF);
    const groups = [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11], [12, 13, 14, 15, 16, 17], [18, 19, 20, 21, 22, 23], [24, 25, 26]];
    for (let k = 0; k < NF; k++) { let m = 0; for (const f of this.ok) m += F[f * NF + k]; this.mean[k] = m / this.ok.length; }
    for (const g of groups) { let v = 0; for (const k of g) for (const f of this.ok) v += (F[f * NF + k] - this.mean[k]) ** 2; const sd = Math.sqrt(v / this.ok.length / g.length) || 1; for (const k of g) this.scale[k] = W[k] / sd; }
    for (let f = 0; f < this.N; f++) for (let k = 0; k < NF; k++) F[f * NF + k] = (F[f * NF + k] - this.mean[k]) * this.scale[k];
  }
  find(q, cur, list = this.ok, keep = .82, less = 0) { // keep: how gladly the take goes on
    const F = this.F; let best = cur < 0 ? Infinity : Math.max(0, this.cost(q, cur) - less) * keep, at = cur;
    for (const f of list) {
      if (Math.abs(f - cur) < 6) continue;
      let c = this.pen[f]; const o = f * NF;
      for (let k = 0; k < NF; k++) { const d = q[k] - F[o + k]; c += d * d; if (c >= best) break; }
      if (c < best) { best = c; at = f; }
    }
    return at;
  }
  cost(q, f) { if (f > this.end[f] - 21) return Infinity; let c = this.pen[f]; for (let k = 0; k < NF; k++) { const d = q[k] - this.F[f * NF + k]; c += d * d; } return c; }
  take(tag) { return this.takes.filter((t) => t.tag === tag); }
  /** What the lunges and jumps do, read off the takes. chain: bone offsets hips -> neck. */
  actions(chain, body) {
    if (this.lunges) return; this.perform(body); const r = this.root, h = this.hips;
    this.neck = new Map(); const q = new T.Quaternion(), w = new T.Quaternion(), p = new T.Vector3(), o = new T.Vector3();
    for (const t of this.takes) if (t.tag !== 'move') { const N = new Float32Array(t.n * 3); for (let i = 0; i < t.n; i++) { const f = t.start + i; p.set(h[f * 3], h[f * 3 + 1], h[f * 3 + 2]).multiplyScalar(1e-4); w.identity(); chain.forEach((c, j) => { const k = (f * this.J + j) * 4; q.set(this.q[k], this.q[k + 1], this.q[k + 2], this.q[k + 3]).normalize(); w.multiply(q); p.add(o.copy(c).applyQuaternion(w)); }); N.set([p.x, p.y, p.z], i * 3); } this.neck.set(t, N); }
    this.lunges = this.takes.filter((t) => LUNGES.includes(t.name)).map((t) => {
      const s = t.start; let far = 0, D = 0; for (let i = 0; i < t.n; i++) { const d = Math.hypot(r[(s + i) * 3] - r[s * 3], r[(s + i) * 3 + 1] - r[s * 3 + 1]); if (d > D) { D = d; far = i; } }
      const ux = (r[(s + far) * 3] - r[s * 3]) / D, uz = (r[(s + far) * 3 + 1] - r[s * 3 + 1]) / D, prog = new Float32Array(t.n); for (let i = 0; i < t.n; i++) prog[i] = (r[(s + i) * 3] - r[s * 3]) * ux + (r[(s + i) * 3 + 1] - r[s * 3 + 1]) * uz;
      let hit = 0; while (prog[hit] < D * .97) hit++; let out = far; while (out < t.n - 1 && prog[out] > D * .22) out++;
      const h0 = r[s * 3 + 2], head = (i) => wrap(r[(s + i) * 3 + 2] - h0); // some takes turn on the way: head(i) = how far
      return { take: t, dir: wrap(Math.atan2(ux, uz) - h0), head, D, far, hit, out, prog };
    });
    this.jumps = this.takes.filter((t) => JUMPS.includes(t.name)).map((t) => {
      const y = (i) => h[(t.start + i) * 3 + 1], ft = this.feet, toe = (i) => Math.min(ft[(t.start + i) * 12 + 4], ft[(t.start + i) * 12 + 10]) / 1e4; let low = 0, top = 0; for (let i = 0; i < t.n; i++) if (y(i) > y(top)) top = i; for (let i = 0; i < top; i++) if (y(i) < y(low)) low = i;
      let off = top, on = top; while (toe(off) > .05) off--; while (toe(on) > .04) on++; let end = on; while (end < t.n - 1 && end < on + 11) end++;
      return { take: t, low, top, off, on, end };
    });
  }
  /** The strokes: whole-body performances, each with its meeting. Kept per frame, seen with the net straight ahead: neck, racket shoulder, hand. */
  perform({ t, par, i }) {
    const J = this.J, X = t.map(() => new T.Vector3()), W = t.map(() => new T.Quaternion()), q = new T.Quaternion(), r = this.root, h = this.hips, up = new T.Vector3(0, 1, 0);
    this.strokes = this.takes.filter((k) => k.tag === 'stroke').map((k) => {
      const N = { neck: new Float32Array(k.n * 3), sh: new Float32Array(k.n * 3), hand: new Float32Array(k.n * 3) }, o = [r[k.start * 3], r[k.start * 3 + 1]];
      for (let f = 0; f < k.n; f++) {
        const g = k.start + f; q.setFromAxisAngle(up, r[g * 3 + 2]); X[0].set(h[g * 3], h[g * 3 + 1], h[g * 3 + 2]).multiplyScalar(1e-4).applyQuaternion(q); X[0].x += r[g * 3] - o[0]; X[0].z += r[g * 3 + 1] - o[1];
        for (let j = 0; j < J; j++) { const a = (g * J + j) * 4; W[j].set(this.q[a], this.q[a + 1], this.q[a + 2], this.q[a + 3]).normalize(); if (j) { W[j].premultiply(W[par[j]]); X[j].copy(t[j]).applyQuaternion(W[par[j]]).add(X[par[j]]); } else W[0].premultiply(q); }
        N.neck.set(X[i.Neck1].toArray(), f * 3); N.sh.set(X[i.RightArm].toArray(), f * 3); N.hand.set(X[i.RightHand].toArray(), f * 3);
      }
      let out = k.free; const deep = /^(fl|fn|fu|fx|bl|bn|bu|bx)$/.test(k.cat); // out of a deep lunge one pushes back before one runs: the frame where the body goes back fastest. After an overhead the back leg comes through at once
      if (deep) { let m = 0; for (let f = k.hit + 5; f < Math.min(k.n - 2, k.hit + 18); f++) { const g = (k.start + f) * 3, v = Math.hypot(r[g + 3] - r[g], r[g + 4] - r[g + 1]); if (v > m + 1e-4) { m = v; out = f; } } } else if (/^(oh|rh)$/.test(k.cat)) out = Math.min(out, k.hit + 6); else if (k.cat === 'js') out = Math.min(out, k.hit + 10); /* the right foot is down in front: the left one swings on */
      return { whip: k.whip || 0, take: k, ...N, out, deep, cat: k.cat, load: k.load, hit: k.hit, free: k.free, end: k.end ?? k.n - 2, from: k.from ?? 0, o, y: N.hand[k.hit * 3 + 1] };
    });
  }
}

const qa = new T.Quaternion(), qb = new T.Quaternion(), va = new T.Vector3();
const logq = (q, o) => { if (q.w < 0) { q.x *= -1; q.y *= -1; q.z *= -1; q.w *= -1; } const l = Math.hypot(q.x, q.y, q.z); if (l < 1e-8) return o.set(0, 0, 0); return o.set(q.x, q.y, q.z).multiplyScalar(2 * Math.atan2(l, q.w) / l); };
const expq = (v, o) => { const a = v.length(); if (a < 1e-8) return o.set(0, 0, 0, 1); const s = Math.sin(a / 2) / a; return o.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2)); };
function decay(x, v, y, dt) { const j = v.clone().addScaledVector(x, y), e = Math.exp(-y * dt); v.addScaledVector(j, -y * dt).multiplyScalar(e); x.addScaledVector(j, dt).multiplyScalar(e); }

/** One walker: goal velocity and facing in, pose and root out. */
export class Walker {
  constructor(db, x, z, yaw) {
    this.db = db; this.pos = new T.Vector3(x, 0, z); this.yaw = yaw; this.sim = { x, z, vx: 0, vz: 0, ax: 0, az: 0, h: yaw, hv: 0 };
    this.goal = { vx: 0, vz: 0, yaw }; this.f = db.ok[90]; this.clock = 0; this.action = null; this.rate = 1;
    this.q = Array.from({ length: db.J }, () => new T.Quaternion()); this.hips = new T.Vector3(); this.con = [1, 1]; this.vel = new T.Vector3();
    this.off = this.q.map(() => new T.Vector3()); this.offV = this.q.map(() => new T.Vector3()); this.hoff = new T.Vector3(); this.hoffV = new T.Vector3();
    this.pq = this.q.map(() => new T.Quaternion()); this.pv = this.q.map(() => new T.Vector3()); this.ph = new T.Vector3(); this.phv = new T.Vector3();
    this.Q = new Float32Array(NF); this.accel = 1; this.drift = { x: 0, z: 0 }; this.stance = [.2, .2]; /* how much faster the body goes than the take, and how long each foot's next stand lasts: the feet land ahead by it */ this.sample(this.f, this.q, this.hips); this.keep();
  }
  keep() { this.q.forEach((q, i) => this.pq[i].copy(q)); this.ph.copy(this.hips); }
  sample(f, q, hips) {
    const d = this.db, a = Math.floor(f), b = Math.min(a + 1, d.end[a]), u = f - a, J = d.J, Q = d.q;
    for (let j = 0; j < J; j++) {
      const i = (a * J + j) * 4, k = (b * J + j) * 4;
      let x = Q[k], y = Q[k + 1], z = Q[k + 2], w = Q[k + 3];
      const x0 = Q[i], y0 = Q[i + 1], z0 = Q[i + 2], w0 = Q[i + 3];
      if (x * x0 + y * y0 + z * z0 + w * w0 < 0) { x = -x; y = -y; z = -z; w = -w; }
      q[j].set(x0 + (x - x0) * u, y0 + (y - y0) * u, z0 + (z - z0) * u, w0 + (w - w0) * u).normalize();
    }
    const h = d.hips; hips.set(h[a * 3] + (h[b * 3] - h[a * 3]) * u, h[a * 3 + 1] + (h[b * 3 + 1] - h[a * 3 + 1]) * u, h[a * 3 + 2] + (h[b * 3 + 2] - h[a * 3 + 2]) * u).multiplyScalar(1e-4);
  }
  rootStep(f, df) { // root travel between two times of a take, in the root's frame
    const d = this.db, r = d.root, g = (t) => { const a = Math.floor(t), b = Math.min(a + 1, d.end[a]), u = t - a; return [0, 1, 2].map((k) => r[a * 3 + k] + (r[b * 3 + k] - r[a * 3 + k]) * u); };
    const A = g(f), B = g(Math.min(f + df, d.end[Math.floor(f)])), c = Math.cos(A[2]), s = Math.sin(A[2]), dx = B[0] - A[0], dz = B[1] - A[1];
    return [c * dx - s * dz, s * dx + c * dz, B[2] - A[2]];
  }
  predict(o, dt, gx, gz, gh, H) { // the controller's own springs, dt ahead
    const e = (x, v, a, g, y) => { const j0 = v - g, j1 = a + j0 * y, k = Math.exp(-y * dt), y2 = 1 / (y * y); return [k * (-j1 * y2 + (-j0 - j1 * dt) / y) + j1 * y2 + j0 / y + g * dt + x, k * (j0 + j1 * dt) + g, k * (a - j1 * y * dt)]; };
    const y = 2 * this.accel / .17, X = e(o.x, o.vx, o.ax, gx, y), Z = e(o.z, o.vz, o.az, gz, y);
    const yh = 2 / H, d = wrap(o.h - gh), j = o.hv + d * yh, k = Math.exp(-yh * dt);
    return { x: X[0], vx: X[1], ax: X[2], z: Z[0], vz: Z[1], az: Z[2], h: gh + k * (d + j * dt), hv: k * (o.hv - j * yh * dt) };
  }
  arrive(o, g, H) { const out = []; for (let k = 1, i = 0; i < FUT.length; k++) { const x = g.to.x - o.x, z = g.to.z - o.z, l = Math.hypot(x, z), v = l > .07 ? Math.min(1, l * g.gain) * g.top / l : 0; o = this.predict(o, 1 / 30, x * v, z * v, g.yaw, H); if (k === FUT[i]) { out.push(o); i++; } } return out; }
  jump(f) { // go to frame f, keeping the difference as an offset that dies away
    const q = this.tq ??= this.q.map(() => new T.Quaternion()), q2 = this.tq2 ??= this.q.map(() => new T.Quaternion()), h = new T.Vector3(), h2 = new T.Vector3();
    this.sample(f, q, h); this.sample(Math.min(f + 1, this.db.end[f]), q2, h2);
    for (let j = 0; j < q.length; j++) {
      logq(qa.copy(this.q[j]).multiply(qb.copy(q[j]).invert()), this.off[j]);
      logq(qa.copy(q2[j]).multiply(qb.copy(q[j]).invert()), va).multiplyScalar(30); this.offV[j].copy(this.pv[j]).sub(va);
      const l = this.offV[j].length(); if (l > 9) this.offV[j].multiplyScalar(9 / l);
    }
    this.hoff.copy(this.hips).sub(h); this.hoffV.copy(this.phv).sub(h2.sub(h).multiplyScalar(30)); this.f = f;
  }
  /** The long step that brings the body `dist` along (ux, uz) in `time`: which take, from where in it, how fast. */
  plan(ux, uz, dist, time, has = 0) { // has: how far the neck is already ahead of the root that way
    const d = this.db, w = Math.atan2(ux, uz), v0 = this.sim.vx * ux + this.sim.vz * uz, fi = Math.floor(this.f); let best = null;
    for (const L of d.lunges) {
      const across = L.take.tag.startsWith('cross'), miss = wrap(w - this.yaw - L.dir + (across ? L.head(7) : 0)), r35 = L.take.tag === 'lunge_r35'; if (r35 ? miss < -.35 || miss > 1.15 : across ? miss < -.5 || miss > .85 : L.take.tag === 'lunge_l110' ? miss < -.1 || miss > .7 : Math.abs(miss) > .7) continue; // forward steps lead with the racket side: the body turns away from it
      for (let i = 7; i <= L.hit - 5; i++) {
        const rate = (L.hit - i) / 30 / time; if (rate < .8 || rate > 1.6) continue; const left = L.prog[L.hit] - L.prog[i], N = d.neck.get(L.take), da = L.dir - L.head(L.hit), lead = .8 * (N[L.hit * 3] * Math.sin(da) + N[L.hit * 3 + 2] * Math.cos(da)) - has, k = (dist - lead) / left; if (k < .3 || k > 1.3) continue;
        const v = (L.prog[i + 1] - L.prog[i]) * 30 * k * rate; let c = Math.abs(v - v0) * .45 + Math.abs(rate - 1.2) * 1.2 + Math.abs(k - .9) * .8 + (r35 ? Math.max(0, Math.abs(miss - .35) - .35) * 1.2 : across && miss > 0 ? miss * .7 : Math.abs(miss) * 1.6);
        if (c > 2.4) continue; const a = (L.take.start + i) * NF, b = fi * NF; let e = 0; for (let j = 12; j < 24; j++) e += (d.F[a + j] - d.F[b + j]) ** 2; c += e * .012;
        if (!best || c < best.c) best = { c, L, i, rate, k, miss };
      }
    }
    return best && best.c < 3 ? best : null;
  }
  lunge(p, ux, uz, deep = 1) { this.jump(p.L.take.start + p.i); this.action = { kind: 'lunge', L: p.L, take: p.L.take, ux, uz, k: p.k, kr: .8, deep, start: Math.atan2(ux, uz) - p.L.dir, t: 0 }; this.rate = p.rate; }
  /** The performance that meets a shuttle at X (time s from now) with the net at yaw Y: which take, from where in it, how much further the feet must go than it does.
   *  cats: the kinds that suit, each with what it costs to take it. reach(x, dy, z): how far from the shoulder the strings meet that way with a long arm; then where that shoulder is from the place the racket is reckoned from. */
  cast(X, time, Y, cats, reach = () => .92, least = .35) {
    const d = this.db, fi = Math.floor(this.f), cy = Math.cos(Y), sy = Math.sin(Y), S = this.sim; let best = null; if (!d.strokes) return null;
    for (const K of d.strokes) {
      const fond = cats[K.cat]; if (fond === undefined) continue; const H = K.hit * 3, sx = K.sh[H], sh = K.sh[H + 1], sz = K.sh[H + 2]; let hx = K.hand[H] - sx, hz = K.hand[H + 2] - sz - (K.whip ? .16 : 0) /* the strings above the shoulder, a little behind it: the shaft leans back there, the hand is in front; further forward a clear is out of reach */; if (K.cat === 'fr') { hx *= 1.18; hz *= 1.18; } /* a step further from the late shuttle: the arm is long there */ const flank = K.cat === 'bd' ? 1.2 : /^f[dx]$/.test(K.cat) ? 1.13 : 0; if (flank) { hx += K.cat === 'bd' ? .43 : -.43; if (K.cat !== 'bd') hz += .1; } /* beside the body the shaft lies out to the side: the strings are that much further out than the hand, or the arm is folded */ const dy = X.y - sh, over = K.hand[H + 1] - sh > .35; /* over: met right above the shoulder, no further off whatever the height it was first reckoned with */ const l = Math.hypot(hx, hz) || 1; hx /= l; hz /= l; const ox = sx - K.neck[H] + .17, oz = sz - K.neck[H + 2] - .07, far = reach(cy * hx + sy * hz, dy, cy * hz - sy * hx, cy * ox + sy * oz, sh - K.neck[H + 1] + .035, cy * oz - sy * ox) * (flank || 1), top = Math.min(1, Math.max(over ? .85 : 0, (dy - .55) / .25)), flat0 = Math.sqrt(Math.max(.02, far * far - dy * dy)), flat = flat0 + (Math.min(flat0, K.whip ? .14 : .16) - flat0) * top, low = (flank && time > .22 ? .97 : least) * (1 - top * .8) /* overhead the body stands under it */; // which way the hand is out from the shoulder at the meeting, level: the strings may be met anywhere along it, near or at full reach
      const vx = cy * S.vx - sy * S.vz, vz = sy * S.vx + cy * S.vz, mx = cy * (X.x - this.pos.x) - sy * (X.z - this.pos.z), mz = sy * (X.x - this.pos.x) + cy * (X.z - this.pos.z); // everything with the net ahead
      const tall = Math.abs(X.y - K.y - .3 * Math.sign(K.y - sh) * 0), high = Math.max(0, tall - .55);
      for (let i = K.from; i <= K.hit - 3; i++) {
        const rate = (K.hit - i) / 30 / time; if (rate < .72 || rate > 1.55) continue; const g = K.take.start + i, rx = d.root[g * 3] - K.o[0], rz = d.root[g * 3 + 1] - K.o[1], wx = mx - (sx - rx), wz = mz - (sz - rz), al = Math.min(flat, Math.max(low * flat, wx * hx + wz * hz)), short = (1 - al / flat) * (1 - top), ex = wx - al * hx, ez = wz - al * hz, e = Math.hypot(ex, ez), g1 = Math.min(g + 1, d.end[g]);
        const ux = (d.root[g1 * 3] - d.root[g * 3]) * 30 * rate + ex / time, uz = (d.root[g1 * 3 + 1] - d.root[g * 3 + 1]) * 30 * rate + ez / time; let c = fond - (flank ? K.cat === 'bd' ? .5 : .25 : 0) + e / time * .35 + Math.max(0, e - .5) * 1.5 + Math.abs(rate - 1) * .9 + Math.hypot(ux - vx, uz - vz) * .22 + high * 2 + short * 1.2 /* a long arm looks right, a folded one does not */; if (best && c >= best.c) continue;
        const a = g * NF, b = fi * NF; let m = 0; for (let j = 12; j < 24; j++) m += (d.F[a + j] - d.F[b + j]) ** 2; c += m * .012; const turn = wrap(d.root[g * 3 + 2] + Y - this.yaw); c += Math.max(0, Math.abs(turn) - .5) * .8;
        if (!best || c < best.c) best = { give: X.clone().set(cy * ox + sy * oz, sh - K.neck[H + 1] + .035, cy * oz - sy * ox), c, K, i, rate, ex, ez, e, turn, time, m, short, far, dv: Math.hypot(ux - vx, uz - vz), X: X.clone() };
      }
    }
    return best;
  }
  /** Give the body to a performance found by cast(). */
  strike(p, Y) {
    const d = this.db, K = p.K, g = K.take.start + p.i, was = this.yaw, most = .3 + 3.8 * p.time; if (p.e > most) { p.ex *= most / p.e; p.ez *= most / p.e; } /* no faster than feet go: the arm makes up the rest */ this.jump(g); const c = Math.cos(Y), s = Math.sin(Y);
    this.action = { kind: 'stroke', K, take: K.take, Y, i0: p.i, t: 0, ox: this.pos.x, oz: this.pos.z, rx: d.root[g * 3], rz: d.root[g * 3 + 1], res: { x: c * p.ex + s * p.ez, z: -s * p.ex + c * p.ez }, steer: { x: 0, z: 0 }, off: wrap(was - d.root[g * 3 + 2] - Y), due: p.time, X: p.X, give: p.give, go: false, v: { x: this.sim.vx, z: this.sim.vz }, lag: { x: 0, z: 0 } }; this.rate = p.rate;
  }
  /** Root of a performance at frame j (from the take's start), in the court. */
  way(A, j) {
    const r = this.db.root, a = A.take.start + Math.floor(j), b = Math.min(a + 1, A.take.start + A.take.n - 1), u = j - Math.floor(j), g = (k) => r[a * 3 + k] + (r[b * 3 + k] - r[a * 3 + k]) * u, x = g(0) - A.rx, z = g(1) - A.rz, c = Math.cos(A.Y), s = Math.sin(A.Y), w = Math.min(1, Math.max(0, (j - A.i0) / Math.max(1, A.K.hit - A.i0))), e = w * w * (3 - 2 * w);
    return { x: A.ox + c * x + s * z + A.res.x * e, z: A.oz - s * x + c * z + A.res.z * e, h: g(2) };
  }
  /** A short piece of acting on the spot (a clenched fist, a hanging head, the hop as the other hits). It gives way as soon as the feet are wanted. */
  act(take, { from = 0, end = take.n - 2, rate = 1, stay = false } = {}) {
    const d = this.db, g = take.start + from; this.jump(g); this.action = { kind: 'act', take, end, stay, t: 0, h0: d.root[g * 3 + 2], Y: this.yaw, ox: this.pos.x, oz: this.pos.z, rx: d.root[g * 3], rz: d.root[g * 3 + 1] }; this.rate = rate;
  }
  leap(J, rate = 1.15) { this.jump(J.take.start + J.low); this.action = { kind: 'jump', J, take: J.take, vx: this.sim.vx, vz: this.sim.vz, t: 0 }; this.rate = rate; }
  /** Where the neck will have gone to t from now, if a step or jump of its own is under way. */
  ahead(t, out) {
    const a = this.action; if (!a) return null;
    if (a.kind === 'act') return null; if (a.kind === 'stroke') { const K = a.K, i = this.f - a.take.start, j = Math.min(K.end, i + (i < K.hit ? Math.min(t, a.due) / Math.max(.03, a.due) * (K.hit - i) + Math.max(0, t - a.due) * 30 : t * 30)), N = K.neck, g = (x, k) => { const u = Math.floor(x), v = Math.min(u + 1, a.take.n - 1); return N[u * 3 + k] + (N[v * 3 + k] - N[u * 3 + k]) * (x - u); }, p = this.way(a, i), q = this.way(a, j), r = this.db.root, c = Math.cos(a.Y), s = Math.sin(a.Y), rel = (x, k) => g(x, k) - (((v) => { const u = Math.floor(v), w = Math.min(u + 1, a.take.n - 1), z = (a.take.start + u) * 3, y = (a.take.start + w) * 3; return r[z + (k ? 1 : 0)] + (r[y + (k ? 1 : 0)] - r[z + (k ? 1 : 0)]) * (v - u) - a.K.o[k ? 1 : 0]; })(x)), dx = rel(j, 0) - rel(i, 0), dz = rel(j, 2) - rel(i, 2), n = this.neckAt, u = n && i < K.hit ? Math.min(1, t / .12) : 0, x1 = rel(i, 0), z1 = rel(i, 2), ex = u ? u * (p.x + c * x1 + s * z1 - n.x) : 0, ey = u ? u * (g(i, 1) - n.y) : 0, ez = u ? u * (p.z - s * x1 + c * z1 - n.z) : 0; /* what is left of the pose before it dies away on the way */ return out.set(q.x - p.x + c * dx + s * dz + ex, g(j, 1) - g(i, 1) + ey, q.z - p.z - s * dx + c * dz + ez); }
    const i = this.f - a.take.start, last = a.take.n - 1, j = Math.min(i + t * 30 * this.rate, last), N = this.db.neck.get(a.take), g = (x, k) => { const u = Math.floor(x), v = Math.min(u + 1, last); return N[u * 3 + k] + (N[v * 3 + k] - N[u * 3 + k]) * (x - u); };
    out.set(0, (g(j, 1) - g(i, 1)) * (a.kind === 'lunge' ? a.deep : 1), 0); const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = (g(j, 0) - g(i, 0)) * .8, dz = (g(j, 2) - g(i, 2)) * .8; out.x += c * dx + s * dz; out.z += -s * dx + c * dz;
    if (a.kind === 'lunge') { const m = this.gone(a, i, j); out.x += a.ux * m; out.z += a.uz * m; } else { const f = Math.min(t, Math.max(0, a.J.on - i) / 30 / this.rate); out.x += a.vx * f; out.z += a.vz * f; } return out;
  }
  gone(a, i, j) { const p = a.L.prog, g = (x) => { const u = Math.floor(x), v = Math.min(u + 1, p.length - 1); return p[u] + (p[v] - p[u]) * (x - u); }, m = a.L.far; return (g(Math.min(j, m)) - g(Math.min(i, m))) * a.k + (g(Math.max(j, m)) - g(Math.max(i, m))) * a.kr; }
  update(dt) {
    if (dt <= 0) return; const px = this.pos.x, pz = this.pos.z;
    const S = this.sim, g = this.goal, H = .16;
    this.clock -= dt; this.stay = (this.stay || 0) + dt; /* how long this piece of a take has been playing: a step begun is stepped out */
    if (this.action) {
      const A = this.action, i = this.f - A.take.start; A.t += dt; let vx, vz, tgt = g.yaw, stop, hop = null;
      if (A.kind === 'lunge') { // out on the long step, a moment low, then the push back as far as the player wants it
        const L = A.L, past = i > L.far, gx = g.vx * A.ux + g.vz * A.uz, gl = Math.hypot(g.vx, g.vz); if (past) { const want = gl < .3 ? .55 : Math.max(.05, Math.min(1, .45 - gx / gl * .55)); A.kr += (want - A.kr) * (1 - Math.exp(-dt * 12)); if (gl > .3) this.rate += (1.6 - this.rate) * (1 - Math.exp(-dt * 10)); } else if (i > L.hit + 3 && gl > .3) this.rate += (1.6 - this.rate) * (1 - Math.exp(-dt * 12)); // low for a moment only
        const j = Math.min(i + dt * 30 * this.rate, L.out), m = this.gone(A, i, j); vx = A.ux * m / dt; vz = A.uz * m / dt; const q = L.head(Math.floor(j)); tgt = past ? g.yaw + q : A.start + q; this.f = A.take.start + j; stop = j >= L.out - .01;
      } else if (A.kind === 'stroke') { if ((A.serve && !A.go && !A.quit && (A.wait || i >= A.K.load)) || (A.early && i >= A.K.load)) A.stop = true; else A.stop = false; // the performance keeps to the shuttle's time until it is met, then to its own; the player's keys bend its way a little before and take over after
        const K = A.K, left = Math.max(1 / 240, A.due), want = i < K.hit ? (A.go ? (K.hit - i) / 30 / left : K.whip ? /* an overhead: loaded .27 s before, the racket hanging down the back when the arm is let go .135 s before */ (i < K.load ? Math.min(1.7, Math.max(.35, (K.load - i) / 30 / Math.max(left - (K.hit - K.load) / 30, .04))) : left > .15 + (K.whip - i) / 30 ? .12 : Math.min(1.3, Math.max(0, (K.whip + .3 - i) / 30 / Math.max(left - .13, .034)))) : i < K.load ? Math.min(1.7, Math.max(.35, (K.hit - i) / 30 / Math.max(left, .04))) : Math.max(0, Math.min(1.2, (K.hit - .5 - i) / 30 / Math.max(left, .12))) * .55) : K.deep && i > K.hit + 1 ? 1.65 : K.whip && A.force !== undefined ? .8 + .3 * A.force + (i > K.hit + 5 ? .15 : 0) : i > K.hit + 3 ? 1.2 : 1; if (A.stop) this.rate = 0; else this.rate = A.go && i < K.hit ? want : this.rate + (want - this.rate) * (1 - Math.exp(-dt * 16)); A.due -= dt;
        const j = Math.min(i + dt * 30 * this.rate, A.go || i >= K.hit ? K.end : Math.max(i, K.whip ? K.whip + .4 : K.hit - 2.5)), gl = Math.hypot(g.vx, g.vz), p = this.way(A, j), past = j > K.hit, k = past ? (K.whip ? Math.min(1, (j - K.hit) / Math.max(3, K.out - K.hit)) : Math.min(1, (j - K.hit) / Math.max(4, K.free - K.hit)) ** 2 * .8) : A.keys ? .12 : 0, own = past && (K.deep || K.whip) ? k : 0, p0 = own ? this.way(A, i) : p; /* feet that run by themselves already go where the performance needs them; the push out of a lunge is one's own pace, not one's own on top of the wished one */
        A.steer.x += g.vx * k * dt - (p.x - p0.x) * own; A.steer.z += g.vz * k * dt - (p.z - p0.z) * own;
        vx = (p.x + A.steer.x - this.pos.x) / dt; vz = (p.z + A.steer.z - this.pos.z) / dt; this.f = A.take.start + j; A.off *= Math.exp(-dt * 8); this.yaw = wrap(A.Y + p.h + A.off);
        this.pos.x += vx * dt; this.pos.z += vz * dt; A.v.x += (vx - A.v.x) * (1 - Math.exp(-dt * 20)); A.v.z += (vz - A.v.z) * (1 - Math.exp(-dt * 20)); Object.assign(S, { x: this.pos.x, z: this.pos.z, vx: A.v.x, vz: A.v.z, ax: 0, az: 0, h: this.yaw, hv: 0 });
        let free = K.free; if (K.deep) { const a = this.way(A, K.out), b = this.way(A, K.out + 1); if ((b.x - a.x) * g.vx + (b.z - a.z) * g.vz > -.2 * gl * Math.hypot(b.x - a.x, b.z - a.z)) free = K.out; } else free = K.out;
        if (j >= K.end - .01 || (j > free && gl > .4) || (j > K.free + 4 && A.quit)) { this.action = null; this.rate = 1; this.clock = 0; } A.at = j;
      } else if (A.kind === 'act') {
        const j = Math.min(i + dt * 30 * this.rate, A.end), a = A.take.start + Math.floor(j), b = Math.min(a + 1, A.take.start + A.take.n - 1), u = j - Math.floor(j), r = this.db.root, G = (k) => r[a * 3 + k] + (r[b * 3 + k] - r[a * 3 + k]) * u, y = A.Y - A.h0, c = Math.cos(y), s = Math.sin(y), x = G(0) - A.rx, z = G(1) - A.rz;
        vx = (A.ox + c * x + s * z - this.pos.x) / dt; vz = (A.oz - s * x + c * z - this.pos.z) / dt; this.f = A.take.start + j;
        if (A.hop) { hop = this.predict(S, dt, g.vx, g.vz, g.yaw, H); vx = hop.vx; vz = hop.vz; if (!this.db.con[a * 2] && !this.db.con[a * 2 + 1]) A.up = true; } /* the body goes on its way; the feet come down before they run */ const turn = A.stay ? 0 : wrap(g.yaw - A.Y) * (1 - Math.exp(-dt * 2)); A.Y += turn; tgt = A.Y + G(2) - A.h0; stop = j >= A.end - .01 || A.quit || (!A.stay && Math.hypot(g.vx, g.vz) > .5 && (!A.hop || A.up && this.db.con[a * 2] + this.db.con[a * 2 + 1] > 1));
      } else {
        const J = A.J, j = Math.min(i + dt * 30 * this.rate, J.end), air = j > J.off && j < J.on, gl = Math.hypot(g.vx, g.vz); if (!air) { const k = 1 - Math.exp(-dt * (j < J.off ? 3 : 7)); A.vx += (g.vx * (j < J.off ? .8 : .5) - A.vx) * k; A.vz += (g.vz * (j < J.off ? .8 : .5) - A.vz) * k; }
        vx = A.vx; vz = A.vz; this.f = A.take.start + j; stop = j >= J.end - .01 || (j > J.on + 5 && gl > .5);
      }
      if (A.kind !== 'stroke') { this.pos.x += vx * dt; this.pos.z += vz * dt; const n = this.predict(S, dt, g.vx, g.vz, S.h + wrap(tgt - S.h), H); this.yaw += wrap(n.h - S.h);
      Object.assign(S, { x: this.pos.x, z: this.pos.z, vx, vz, ax: hop?.ax || 0, az: hop?.az || 0, h: this.yaw, hv: n.hv }); }
      if (stop) { this.action = null; this.rate = 1; this.clock = 0; }
    } else {
      Object.assign(S, this.predict(S, dt, g.vx, g.vz, g.yaw, H)); S.h = wrap(S.h);
      const d = this.db;
      if (this.clock <= 0 || this.f >= d.end[Math.floor(this.f)] - 21) {
        this.clock = .1; const Q = this.Q, c = Math.cos(this.yaw), s = Math.sin(this.yaw), fi = Math.floor(this.f);
        const way = g.to && this.arrive(S, g, H); // on the way to a place one slows down before it: the take that is looked for comes to a stand too
        FUT.forEach((k, i) => { const n = way ? way[i] : this.predict(S, k / 30, g.vx, g.vz, g.yaw, H), dx = n.x - this.pos.x, dz = n.z - this.pos.z, dh = n.h - this.yaw;
          Q[i * 2] = c * dx - s * dz; Q[i * 2 + 1] = s * dx + c * dz; Q[6 + i * 2] = Math.sin(dh); Q[7 + i * 2] = Math.cos(dh); });
        for (let k = 0; k < 12; k++) Q[k] = (Q[k] - d.mean[k]) * d.scale[k];
        for (let k = 12; k < NF; k++) Q[k] = d.F[fi * NF + k];
        const vx = c * S.vx - s * S.vz, vz = s * S.vx + c * S.vz; Q[24] = (vx - d.mean[24]) * d.scale[24]; Q[26] = (vz - d.mean[26]) * d.scale[26];
        const easy = this.easy && d.stroll.length > 0, n = d.find(Q, d.takes[d.takeOf[fi]].tag === (easy ? 'walk' : 'move') && this.f < d.end[fi] - 21 ? fi : -1, easy ? d.stroll : d.ok, easy ? .6 : Math.min(.82, .5 + .9 * (this.stay || 0)), easy ? 6 : 3);
        if (n !== fi) { this.jump(n); this.stay = 0; }
      }
      const df = dt * 30, [dx, dz, dh] = this.rootStep(this.f, df), c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      this.pos.x += c * dx + s * dz; this.pos.z += -s * dx + c * dz; this.yaw += dh; this.f = Math.min(this.f + df, d.end[Math.floor(this.f)]);
      const k = 1 - Math.exp(-dt * 9); this.pos.x += (S.x - this.pos.x) * k; this.pos.z += (S.z - this.pos.z) * k; this.yaw += wrap(S.h - this.yaw) * (1 - Math.exp(-dt * 12));
      const ex = this.pos.x - S.x, ez = this.pos.z - S.z, e = Math.hypot(ex, ez); if (e > .12) { this.pos.x = S.x + ex * .12 / e; this.pos.z = S.z + ez * .12 / e; }
    }
    this.yaw = wrap(this.yaw); this.vel.set(S.vx, 0, S.vz);
    this.sample(this.f, this.q, this.hips); if (this.action?.kind === 'lunge') this.hips.y += Math.max(0, .9 - this.hips.y) * (1 - this.action.deep); this.dip = this.action?.hop ? Math.max(0, this.hips.y - .95) * .72 : 0; this.hips.y -= this.dip; /* a split step hardly leaves the floor */
    const y = 1.386 / .095;
    for (let j = 0; j < this.q.length; j++) { decay(this.off[j], this.offV[j], y, dt); if (this.off[j].lengthSq() > 1e-9) this.q[j].premultiply(expq(this.off[j], qa)); }
    decay(this.hoff, this.hoffV, y, dt); this.hips.add(this.hoff);
    for (let j = 0; j < this.q.length; j++) logq(qa.copy(this.q[j]).multiply(qb.copy(this.pq[j]).invert()), this.pv[j]).divideScalar(dt);
    this.phv.copy(this.hips).sub(this.ph).divideScalar(dt); this.keep();
    const fi = Math.floor(this.f); this.con[0] = this.db.con[fi * 2]; this.con[1] = this.db.con[fi * 2 + 1];
    { const d = this.db, r = Math.max(.3, this.rate), g = Math.min(fi + 1, d.end[fi]), h = this.yaw - d.root[fi * 3 + 2], c = Math.cos(h), s = Math.sin(h), x = (d.root[g * 3] - d.root[fi * 3]) * 30 * this.rate, z = (d.root[g * 3 + 1] - d.root[fi * 3 + 1]) * 30 * this.rate, k = 1 - Math.exp(-dt * 12); this.drift.x += ((this.pos.x - px) / dt - (c * x + s * z) - this.drift.x) * k; this.drift.z += ((this.pos.z - pz) / dt - (-s * x + c * z) - this.drift.z) * k; for (let i = 0; i < 2; i++) this.stance[i] = d.stand[fi * 2 + i] / 30 / r; }
  }
}
