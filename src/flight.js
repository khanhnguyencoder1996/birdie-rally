// Shuttle flight: quadratic drag, RK4. Metres, seconds, y up, the net on z = 0.
export const G = 9.81, VT = 6.7, DRAG = G / VT ** 2, NET = 1.524, HALF = 6.7, CORK = .013;
/** Half the court's width, and how far back a service may come down: singles, or doubles with the tramlines and the shorter service court. */
export let SIDE = 2.59, DEEP = HALF;
export const widen = (two) => { SIDE = two ? 3.05 : 2.59; DEEP = two ? 5.94 : HALF; };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** Height of the tape: 1.524 at the middle, 1.55 at the posts. */
export const tape = (x) => 1.524 + .026 * Math.min(1, (x / 3.05) ** 2);

export function step(p, h) {
  const x = p.vx, y = p.vy, z = p.vz;
  const a = -DRAG * Math.sqrt(x * x + y * y + z * z), b = a * y - G;
  const x2 = x * (1 + a * h * .5), y2 = y + b * h * .5, z2 = z * (1 + a * h * .5);
  const c = -DRAG * Math.sqrt(x2 * x2 + y2 * y2 + z2 * z2), d = c * y2 - G;
  const x3 = x + x2 * c * h * .5, y3 = y + d * h * .5, z3 = z + z2 * c * h * .5;
  const e = -DRAG * Math.sqrt(x3 * x3 + y3 * y3 + z3 * z3), f = e * y3 - G;
  const x4 = x + x3 * e * h, y4 = y + f * h, z4 = z + z3 * e * h;
  const k = -DRAG * Math.sqrt(x4 * x4 + y4 * y4 + z4 * z4);
  p.x += (x + 2 * x2 + 2 * x3 + x4) * h / 6; p.y += (y + 2 * y2 + 2 * y3 + y4) * h / 6; p.z += (z + 2 * z2 + 2 * z3 + z4) * h / 6;
  p.vx += (a * x + 2 * c * x2 + 2 * e * x3 + k * x4) * h / 6;
  p.vy += (b + 2 * d + 2 * f + k * y4 - G) * h / 6;
  p.vz += (a * z + 2 * c * z2 + 2 * e * z3 + k * z4) * h / 6;
}

/** Fly from p to the net or the floor. Returns { end, p, time, path: [{t,x,y,z,vx,vy,vz}] } sampled every h seconds. */
export function trace(o, h = .005, keep = true) {
  const p = { x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy, vz: o.vz }, path = keep ? [{ t: 0, ...p }] : null;
  let t = 0, over = null;
  while (t < 8) {
    const x = p.x, y = p.y, z = p.z;
    step(p, h); t += h;
    if ((z < 0) !== (p.z < 0)) {
      const f = z / (z - p.z), hy = mix(y, p.y, f), hx = mix(x, p.x, f);
      over = hy - tape(hx);
      if (over < CORK && Math.abs(hx) < 3.05) { p.x = hx; p.y = hy; p.z = 0; t -= h * (1 - f); if (keep) path.push({ t, ...p }); return { end: 'net', p, time: t, path, over }; }
    }
    if (p.y <= CORK) { const f = (y - CORK) / (y - p.y); p.x = mix(x, p.x, f); p.y = CORK; p.z = mix(z, p.z, f); t -= h * (1 - f); if (keep) path.push({ t, ...p }); break; }
    if (keep) path.push({ t, ...p });
  }
  return { end: 'floor', p, time: t, path, over };
}
export function at(tr, t) {
  const n = tr.path.length - 1, f = clamp(t / .005, 0, n), i = Math.min(Math.floor(f), n - 1), a = tr.path[i], b = tr.path[i + 1], u = clamp((t - a.t) / Math.max(1e-6, b.t - a.t), 0, 1);
  return { x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), z: mix(a.z, b.z, u), vx: mix(a.vx, b.vx, u), vy: mix(a.vy, b.vy, u), vz: mix(a.vz, b.vz, u) };
}
/** Launch velocity that lands on (tx, tz) with the given launch elevation (rad). Null when out of reach. */
export function aim(o, tx, tz, elev, maxSpeed = 95) {
  const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz), cx = dx / d, cz = dz / d;
  const fly = (v) => { const h = v * Math.cos(elev); const p = { x: 0, y: o.y, z: 0, vx: h, vy: v * Math.sin(elev), vz: 0 }; let t = 0;
    while (p.y > CORK && t < 6) { step(p, .01); t += .01; } return p.x; };
  let lo = 1, hi = maxSpeed; if (fly(hi) < d) return null;
  for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (fly(m) < d) lo = m; else hi = m; }
  const h = hi * Math.cos(elev); return { vx: cx * h, vy: hi * Math.sin(elev), vz: cz * h, speed: hi };
}
export const inCourt = (p, side, serve = null) => side * p.z > 0 && Math.abs(p.z) <= (serve ? DEEP : HALF) + .02 && Math.abs(p.x) <= SIDE + .02 && (!serve || (Math.abs(p.z) >= 1.98 && p.x * serve >= -.02));
