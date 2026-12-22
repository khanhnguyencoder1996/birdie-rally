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
    this.build();
  }
  ahead(f, k, out) {
    const g = Math.min(f + k, this.end[f]), r = this.root, dx = r[g * 3] - r[f * 3], dz = r[g * 3 + 1] - r[f * 3 + 1], h = r[f * 3 + 2], c = Math.cos(h), s = Math.sin(h);
    out[0] = c * dx - s * dz; out[1] = s * dx + c * dz; const d = r[g * 3 + 2] - h; out[2] = Math.sin(d); out[3] = Math.cos(d);
  }
  build() {
    const F = this.F = new Float32Array(this.N * NF), t = [0, 0, 0, 0], ft = this.feet;
    this.ok = [];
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
      if (take.tag === 'move' && f <= this.end[f] - 21) this.ok.push(f);
    }
    // one scale per kind of feature, so that metres of path and metres of foot compare
    this.mean = new Float32Array(NF); this.scale = new Float32Array(NF);
    const groups = [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11], [12, 13, 14, 15, 16, 17], [18, 19, 20, 21, 22, 23], [24, 25, 26]];
    for (let k = 0; k < NF; k++) { let m = 0; for (const f of this.ok) m += F[f * NF + k]; this.mean[k] = m / this.ok.length; }
    for (const g of groups) { let v = 0; for (const k of g) for (const f of this.ok) v += (F[f * NF + k] - this.mean[k]) ** 2; const sd = Math.sqrt(v / this.ok.length / g.length) || 1; for (const k of g) this.scale[k] = W[k] / sd; }
    for (let f = 0; f < this.N; f++) for (let k = 0; k < NF; k++) F[f * NF + k] = (F[f * NF + k] - this.mean[k]) * this.scale[k];
  }
  find(q, cur) {
    const F = this.F; let best = cur < 0 ? Infinity : this.cost(q, cur) * .82, at = cur;
    for (const f of this.ok) {
      if (Math.abs(f - cur) < 6) continue;
      let c = 0; const o = f * NF;
      for (let k = 0; k < NF; k++) { const d = q[k] - F[o + k]; c += d * d; if (c >= best) break; }
      if (c < best) { best = c; at = f; }
    }
    return at;
  }
  cost(q, f) { if (f > this.end[f] - 21) return Infinity; let c = 0; for (let k = 0; k < NF; k++) { const d = q[k] - this.F[f * NF + k]; c += d * d; } return c; }
  take(tag) { return this.takes.filter((t) => t.tag === tag); }
  /** What the lunges and jumps do, read off the takes. chain: bone offsets hips -> neck. */
  actions(chain) {
    if (this.lunges) return; const r = this.root, h = this.hips;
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
    this.Q = new Float32Array(NF); this.accel = 1; this.sample(this.f, this.q, this.hips); this.keep();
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
  leap(J, rate = 1.15) { this.jump(J.take.start + J.low); this.action = { kind: 'jump', J, take: J.take, vx: this.sim.vx, vz: this.sim.vz, t: 0 }; this.rate = rate; }
  /** Where the neck will have gone to t from now, if a step or jump of its own is under way. */
  ahead(t, out) {
    const a = this.action; if (!a) return null; const i = this.f - a.take.start, last = a.take.n - 1, j = Math.min(i + t * 30 * this.rate, last), N = this.db.neck.get(a.take), g = (x, k) => { const u = Math.floor(x), v = Math.min(u + 1, last); return N[u * 3 + k] + (N[v * 3 + k] - N[u * 3 + k]) * (x - u); };
    out.set(0, (g(j, 1) - g(i, 1)) * (a.kind === 'lunge' ? a.deep : 1), 0); const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = (g(j, 0) - g(i, 0)) * .8, dz = (g(j, 2) - g(i, 2)) * .8; out.x += c * dx + s * dz; out.z += -s * dx + c * dz;
    if (a.kind === 'lunge') { const m = this.gone(a, i, j); out.x += a.ux * m; out.z += a.uz * m; } else { const f = Math.min(t, Math.max(0, a.J.on - i) / 30 / this.rate); out.x += a.vx * f; out.z += a.vz * f; } return out;
  }
  gone(a, i, j) { const p = a.L.prog, g = (x) => { const u = Math.floor(x), v = Math.min(u + 1, p.length - 1); return p[u] + (p[v] - p[u]) * (x - u); }, m = a.L.far; return (g(Math.min(j, m)) - g(Math.min(i, m))) * a.k + (g(Math.max(j, m)) - g(Math.max(i, m))) * a.kr; }
  update(dt) {
    if (dt <= 0) return;
    const S = this.sim, g = this.goal, H = .16;
    this.clock -= dt;
    if (this.action) {
      const A = this.action, i = this.f - A.take.start; A.t += dt; let vx, vz, tgt = g.yaw, stop;
      if (A.kind === 'lunge') { // out on the long step, a moment low, then the push back as far as the player wants it
        const L = A.L, past = i > L.far, gx = g.vx * A.ux + g.vz * A.uz, gl = Math.hypot(g.vx, g.vz); if (past) { const want = gl < .3 ? .55 : Math.max(.05, Math.min(1, .45 - gx / gl * .55)); A.kr += (want - A.kr) * (1 - Math.exp(-dt * 12)); if (gl > .3) this.rate += (1.45 - this.rate) * (1 - Math.exp(-dt * 10)); }
        const j = Math.min(i + dt * 30 * this.rate, L.out), m = this.gone(A, i, j); vx = A.ux * m / dt; vz = A.uz * m / dt; const q = L.head(Math.floor(j)); tgt = past ? g.yaw + q : A.start + q; this.f = A.take.start + j; stop = j >= L.out - .01;
      } else {
        const J = A.J, j = Math.min(i + dt * 30 * this.rate, J.end), air = j > J.off && j < J.on, gl = Math.hypot(g.vx, g.vz); if (!air) { const k = 1 - Math.exp(-dt * (j < J.off ? 3 : 7)); A.vx += (g.vx * (j < J.off ? .8 : .5) - A.vx) * k; A.vz += (g.vz * (j < J.off ? .8 : .5) - A.vz) * k; }
        vx = A.vx; vz = A.vz; this.f = A.take.start + j; stop = j >= J.end - .01 || (j > J.on + 5 && gl > .5);
      }
      this.pos.x += vx * dt; this.pos.z += vz * dt; const n = this.predict(S, dt, g.vx, g.vz, S.h + wrap(tgt - S.h), H); this.yaw += wrap(n.h - S.h);
      Object.assign(S, { x: this.pos.x, z: this.pos.z, vx, vz, ax: 0, az: 0, h: this.yaw, hv: n.hv });
      if (stop) { this.action = null; this.rate = 1; this.clock = 0; }
    } else {
      Object.assign(S, this.predict(S, dt, g.vx, g.vz, g.yaw, H)); S.h = wrap(S.h);
      const d = this.db;
      if (this.clock <= 0 || this.f >= d.end[Math.floor(this.f)] - 21) {
        this.clock = .1; const Q = this.Q, c = Math.cos(this.yaw), s = Math.sin(this.yaw), fi = Math.floor(this.f);
        FUT.forEach((k, i) => { const n = this.predict(S, k / 30, g.vx, g.vz, g.yaw, H), dx = n.x - this.pos.x, dz = n.z - this.pos.z, dh = n.h - this.yaw;
          Q[i * 2] = c * dx - s * dz; Q[i * 2 + 1] = s * dx + c * dz; Q[6 + i * 2] = Math.sin(dh); Q[7 + i * 2] = Math.cos(dh); });
        for (let k = 0; k < 12; k++) Q[k] = (Q[k] - d.mean[k]) * d.scale[k];
        for (let k = 12; k < NF; k++) Q[k] = d.F[fi * NF + k];
        const vx = c * S.vx - s * S.vz, vz = s * S.vx + c * S.vz; Q[24] = (vx - d.mean[24]) * d.scale[24]; Q[26] = (vz - d.mean[26]) * d.scale[26];
        const n = d.find(Q, d.takes[d.takeOf[fi]].tag === 'move' && this.f < d.end[fi] - 21 ? fi : -1);
        if (n !== fi) this.jump(n);
      }
      const df = dt * 30, [dx, dz, dh] = this.rootStep(this.f, df), c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      this.pos.x += c * dx + s * dz; this.pos.z += -s * dx + c * dz; this.yaw += dh; this.f = Math.min(this.f + df, d.end[Math.floor(this.f)]);
      const k = 1 - Math.exp(-dt * 9); this.pos.x += (S.x - this.pos.x) * k; this.pos.z += (S.z - this.pos.z) * k; this.yaw += wrap(S.h - this.yaw) * (1 - Math.exp(-dt * 12));
      const ex = this.pos.x - S.x, ez = this.pos.z - S.z, e = Math.hypot(ex, ez); if (e > .12) { this.pos.x = S.x + ex * .12 / e; this.pos.z = S.z + ez * .12 / e; }
    }
    this.yaw = wrap(this.yaw); this.vel.set(S.vx, 0, S.vz);
    this.sample(this.f, this.q, this.hips); if (this.action?.kind === 'lunge') this.hips.y += Math.max(0, .9 - this.hips.y) * (1 - this.action.deep);
    const y = 1.386 / .095;
    for (let j = 0; j < this.q.length; j++) { decay(this.off[j], this.offV[j], y, dt); if (this.off[j].lengthSq() > 1e-9) this.q[j].premultiply(expq(this.off[j], qa)); }
    decay(this.hoff, this.hoffV, y, dt); this.hips.add(this.hoff);
    for (let j = 0; j < this.q.length; j++) logq(qa.copy(this.q[j]).multiply(qb.copy(this.pq[j]).invert()), this.pv[j]).divideScalar(dt);
    this.phv.copy(this.hips).sub(this.ph).divideScalar(dt); this.keep();
    const fi = Math.floor(this.f); this.con[0] = this.db.con[fi * 2]; this.con[1] = this.db.con[fi * 2 + 1];
  }
}
