// Between the rallies nobody is steered: a way from where he stands to where he wants to be, and how he wants to face there, is put together out of long
// uncut pieces of recorded people who simply walked (setting off, turning, stopping, a step back or aside). Their own steps carry him, at their own pace.
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), NF = 31, STEP = 2 /* frames a node */, S = 3 /* nodes a step of the search, a fifth of a second */, K = 10;
export class Ways {
  constructor(db) {
    this.db = db; const T = db.takes.filter((t) => t.tag === 'walk'); this.ok = !!db.hop && T.length > 0; if (!this.ok) return;
    this.base = T[0].start; const n = this.n = db.hop.length / K, F = this.F = new Float32Array(n * NF), o = new Float32Array(NF); this.left = new Uint16Array(n); this.d = new Float32Array(n * 3); this.v = new Float32Array(n); this.calm = new Uint8Array(n); this.used = null;
    for (let i = 0; i < n; i++) { const f = this.base + i * STEP; this.feat(f, o); F.set(o, i * NF); const e = db.takes[db.takeOf[f]], end = e.start + e.n - 1; this.left[i] = (end - f) / STEP; const g = Math.min(f + S * STEP, end), R = db.root, h = R[f * 3 + 2], c = Math.cos(h), s = Math.sin(h), x = R[g * 3] - R[f * 3], z = R[g * 3 + 1] - R[f * 3 + 1]; this.d[i * 3] = c * x - s * z; this.d[i * 3 + 1] = s * x + c * z; this.d[i * 3 + 2] = R[g * 3 + 2] - h; }
    for (let i = 0; i < n; i++) { const f = this.base + i * STEP, R = db.root, a = Math.max(db.takes[db.takeOf[f]].start, f - 3), b = Math.min(this.end(f), f + 3); this.v[i] = Math.hypot(R[b * 3] - R[a * 3], R[b * 3 + 1] - R[a * 3 + 1]) * 30 / Math.max(1, b - a); const w = Math.abs(R[b * 3 + 2] - R[a * 3 + 2]) * 30 / Math.max(1, b - a), ft = db.feet, k = f * 12, wide = Math.hypot(ft[k] - ft[k + 6], ft[k + 2] - ft[k + 8]) / 1e4, sag = Math.abs(ft[k + 2] - ft[k + 8]) / 1e4; this.calm[i] = this.v[i] < .3 && w < 1 && (db.con[f * 2] || db.con[f * 2 + 1]) && wide < .44 && sag < .34 ? 1 : 0; } // he stands: both feet down, together, no way on
  }
  /** Does he stand easy in frame f? */
  still(f) { const i = Math.floor((f - this.base) / STEP); return i >= 0 && i < this.n && !!this.calm[i]; }
  end(f) { const t = this.db.takes[this.db.takeOf[f]]; return t.start + t.n - 1; }
  /** What tells one moment of walking from another: the feet and how they go, the body's way and turn, how high the hips are, how the trunk leans. */
  feat(f, o) {
    const d = this.db, t = d.takes[d.takeOf[f]], a = Math.max(t.start, f - 1), b = Math.min(t.start + t.n - 1, f + 1), hz = 30 * t.s / Math.max(1, b - a), R = d.root, ft = d.feet, hp = d.hips, h = R[f * 3 + 2], c = Math.cos(h), s = Math.sin(h), x = (R[b * 3] - R[a * 3]) * hz, z = (R[b * 3 + 1] - R[a * 3 + 1]) * hz;
    for (let k = 0; k < 12; k++) { o[k] = ft[f * 12 + k] / 1e4; o[12 + k] = (ft[b * 12 + k] - ft[a * 12 + k]) / 1e4 * hz * .09; } o[24] = (c * x - s * z) * .38; o[25] = (s * x + c * z) * .38; o[26] = wrap(R[b * 3 + 2] - R[a * 3 + 2]) * hz * .1; o[27] = hp[f * 3] / 1e4; o[28] = hp[f * 3 + 1] / 1.4e4 * 1.96; o[29] = hp[f * 3 + 2] / 1e4; o[30] = d.trunk ? d.trunk[f * 2] / 1e4 * .35 : 0; return o;
  }
  /** from: { f, x, z, yaw, vx, vz }, to: { x, z, yaw }. -> { legs: [[from frame, to frame], ...], x, z, yaw (where it ends if nothing is put right), time, cost } or null */
  plan(from, to, o) { const g = this.search(from, to, o); let r; do r = g.next(); while (!r.done); return r.value; }
  /** The same bit by bit: each step of it takes a millisecond or so. */
  *search(from, to, { pace = 1, beam = 170, most = 9, free = .3, rnd = null, room = null } = {}) {
    const n = this.n, F = this.F, H = this.db.hop, C = this.db.hopc, D = this.d, q = this.feat(Math.floor(from.f), this.q ||= new Float32Array(NF)); if (from.vx !== undefined) { const c = Math.cos(from.yaw), s = Math.sin(from.yaw); q[24] = (c * from.vx - s * from.vz) * .38; q[25] = (s * from.vx + c * from.vz) * .38; }
    // how he may begin: every walk whose moment is near enough to the one he is in
    let B = []; const at = (d) => .1 + 5 * d + 26 * d * d; /* a change that hardly shows costs little, one that would jolt him a second and more */ { const best = []; for (let i = 0; i < n; i++) { if (this.left[i] < 12) continue; let e = 0; for (let k = 0, j = i * NF; k < NF; k++) { const u = F[j + k] - q[k]; e += u * u; } best.push([e, i]); } best.sort((a, b) => a[0] - b[0]); const got = []; for (const [e, i] of best) { if (got.length >= 90) break; if (got.some((j) => Math.abs(i - j) < 4)) continue; got.push(i); B.push({ i, x: from.x, z: from.z, y: from.yaw, c: at(Math.sqrt(e)) * .8 + (rnd ? .25 * rnd() : 0), t: 0, far: 0, since: 0, up: null, j: true }); } } yield;
    const goal = Math.hypot(to.x - from.x, to.z - from.z); let win = null, cap = 1e9, count = 0; const ahead = (s) => { const x = to.x - s.x, z = to.z - s.z, l = Math.hypot(x, z), turn = l > .7 ? Math.abs(wrap(Math.atan2(x, z) - s.y)) * Math.min(1, l / 1.6) + .5 * Math.abs(wrap(to.yaw - Math.atan2(x, z))) * Math.min(1, l / 1.6) : Math.abs(wrap(to.yaw - s.y)); return pace * (l / 1.15 + turn / 2.6); };
    for (let step = 0; step < most * 5 && B.length; step++) {
      const M = new Map(), put = (p, i, c, jumped) => { if (this.left[i] < S + 1) return; const k = i * 3, cc = Math.cos(p.y), ss = Math.sin(p.y), dx = D[k], dz = D[k + 1], x = p.x + cc * dx + ss * dz, z = p.z - ss * dx + cc * dz, l = Math.hypot(dx, dz), y = p.y + D[k + 2]; if (room && !room(x, z, p.t + .2)) return; count++; const back = l > .05 && goal > .6 ? Math.max(0, Math.abs(Math.atan2(dx, dz)) - .6) * Math.min(1.3, goal - .3) * l * 3.4 : 0 /* a step or two aside or back, yes: a longer way he turns to */, s = { i: i + S, x, z, y, c: c + pace * .2 + back, t: p.t + .2, far: p.far + l, since: jumped ? 0 : p.since + 1, up: p, j: jumped, a: i }; s.s = s.c + ahead(s); if (s.s > cap) return; const key = Math.round(x / .22) + ',' + Math.round(z / .22) + ',' + Math.round(y / .33) + ',' + (s.i >> 3), w = M.get(key); if (!w || w.s > s.s) M.set(key, s); };
      for (const p of B) { put(p, p.i, p.c, p.j && !p.up); if (p.up && p.since >= 1) for (let k = 0; k < K; k++) { const c = C[p.i * K + k]; if (c === 255) break; put(p, H[p.i * K + k], p.c + at(c / 400) + (p.since < 4 ? .25 : 0), true); } }
      B = [...M.values()].sort((a, b) => a.s - b.s).slice(0, beam);
      for (const s of B) if (this.calm[s.i]) { const e = Math.hypot(to.x - s.x, to.z - s.z), u = Math.abs(wrap(to.yaw - s.y)), r = e / (.16 + .13 * s.far), v = u / free, c = s.c + .8 * r * r + .7 * v * v + (r > 1 ? 3 * (r - 1) : 0) + (v > 1.5 ? 3 * (v - 1.5) : 0); if (c < cap) { cap = c; win = s; win.done = c; win.e = e; win.u = u; } }
      B = B.filter((s) => s.s < cap); yield;
    }
    this.count = count; if (!win) return null; const legs = []; let e = win.i, p = win; while (p.up) { if (p.j) { legs.unshift([this.base + p.a * STEP, this.base + e * STEP]); e = p.up.i; } p = p.up; } if (legs.length && p) { /* the first leg begins at p.i */ } return { legs, x: win.x, z: win.z, yaw: win.y, time: win.t, far: win.far, cost: win.done, e: win.e, u: win.u };
  }
}
