// Seen from behind the player aims with a mark on the other court, and his shuttle comes down on it. How it gets there is the force he holds, by one rule from
// every place: a tap is soft and high, the longer he holds the faster and the flatter. The hit itself is the contact everybody has (contact.js, demand):
// this only says which launch the strings are to give.
import * as T from 'three';
import { DRAG, G, CORK, HALF, SIDE, DEEP, clamp, mix, smooth, tape } from './flight.js';
import { demand } from './contact.js';

/** A flight in its own upright plane, from height y: how far off it comes down, after how long, and how high it is when it has gone s. */
function fly(v, e, y, s) {
  let x = 0, vx = v * Math.cos(e), vy = v * Math.sin(e), t = 0, over = -9;
  while (t < 6) {
    const k0 = Math.sqrt(vx * vx + vy * vy), h = Math.min(.02, .15 / (DRAG * k0 + .1)), a = -DRAG * k0, ay = a * vy - G;
    const x2 = vx * (1 + a * h * .5), y2 = vy + ay * h * .5, b = -DRAG * Math.sqrt(x2 * x2 + y2 * y2), by = b * y2 - G;
    const x3 = vx + x2 * b * h * .5, y3 = vy + by * h * .5, c = -DRAG * Math.sqrt(x3 * x3 + y3 * y3), cy = c * y3 - G;
    const x4 = vx + x3 * c * h, y4 = vy + cy * h, d = -DRAG * Math.sqrt(x4 * x4 + y4 * y4), dy = d * y4 - G;
    const X = x + (vx + 2 * x2 + 2 * x3 + x4) * h / 6, Y = y + (vy + 2 * y2 + 2 * y3 + y4) * h / 6;
    vx += (a * vx + 2 * b * x2 + 2 * c * x3 + d * x4) * h / 6; vy += (ay + 2 * by + 2 * cy + dy) * h / 6;
    if (x <= s && X > s) over = mix(y, Y, (s - x) / (X - x));
    if (Y <= CORK) { const u = (y - CORK) / (y - Y); return { d: mix(x, X, u), t: t + h * u, over }; }
    x = X; y = Y; t += h;
  }
  return { d: x, t, over };
}
/** The pace that brings it down d away at elevation e; null where no pace does. */
function pace(e, y, d, s) {
  let lo = 0, hi = 95, a = -d, F = fly(hi, e, y, s), b = F.d - d; if (b < 0) return null; let v = hi, side = 0;
  for (let i = 0; i < 24 && Math.abs(F.d - d) > .004; i++) { v = (lo * b - hi * a) / (b - a); if (!(v > lo && v < hi) || i > 12) v = (lo + hi) / 2; F = fly(v, e, y, s); const f = F.d - d; if (f > 0) { hi = v; b = f; if (side > 0) a /= 2; side = 1; } else { lo = v; a = f; if (side < 0) b /= 2; side = -1; } }
  return { v, t: F.t, over: F.over };
}
/** The fastest the strings can come at height y, m/s: an arm lifts slower than it strikes down, and the outside face has less of the body behind it. up: he is off the floor. */
export const strength = (y, face = 1, up = 0) => { const high = smooth(1.55, 1.95, y), low = smooth(1.15, .7, y); return face > 0 ? mix(mix(25, 19.5, low), 34 + 4 * up, high) : mix(mix(21, 17.5, low), 24, high); };
/** How far over the tape the shuttle is to pass, m: a hand's length for a tap, less for a hard one; more from further off, because a turn of the strings by a degree counts for more there. */
const clearly = (f, s, help) => mix(.25, .08, f) + (.035 * help + .01) * Math.max(0, s - 1.2);
/** The softest way to a mark: the elevation of a tap from height y at z metres from the net, for a mark `deep` metres behind it. From above a drop or a clear, from beside him a block or a lift, from below a net shot or a high lift. */
export function gentle(y, z, deep) {
  const k = smooth(1.9, 4.9, deep), high = smooth(1.5, 1.85, y), low = smooth(1.35, .95, y);
  return mix(mix(mix(.3, mix(.75, 1.05, smooth(4.2, 1.6, z)), low), .1, high), mix(mix(.75, 1, low), .8, high), k);
}
/** How much pace the strings must have for each metre a second they change the shuttle's way by (contact.js, demand). */
const LEVER = demand(new T.Vector3(), new T.Vector3(0, 0, 1)).v - 0;
/** The launch for a shuttle met at P, coming in at vin, that is to come down on T = { x, z }, struck with force f (0..1).
 *  Gives { out: the way it leaves, n, v: what the strings must do for it, e: elevation, t: seconds in the air, short: no arm gets it that far }. */
export function launch(P, vin, mark, f, { face = 1, up = 0, help = 1 } = {}) {
  const tx = mark.x, tz = mark.z, dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz), s = d * Math.abs(P.z) / Math.max(.01, Math.abs(dz)); const far = tape(mix(P.x, tx, s / d)), most = strength(P.y, face, up);
  const strings = (v, e) => { const c = v * Math.cos(e), x = dx / d * c - vin.x, y = v * Math.sin(e) - vin.y, z = dz / d * c - vin.z, l = Math.hypot(x, y, z) || 1; return l * LEVER + (vin.x * x + vin.y * y + vin.z * z) / l; };
  /* a way over the tape by m that an arm can give */
  const way = (e, m) => { const w = pace(e, P.y, d, s); if (!w || w.over < far + m || strings(w.v, e) > most) return null; w.e = e; return w; };
  const soft = clearly(0, s, help), hard = clearly(f, s, help); let e0 = gentle(P.y, Math.abs(P.z), Math.abs(tz)), a = way(e0, soft), short = false;
  for (let i = 1; !a && i < 14; i++) { a = way(e0 + i * .07 < 1.42 ? e0 + i * .07 : e0 - (i - 8) * .07, soft); if (a) e0 = a.e; }
  if (!a) { /* further than an arm sends it: as far as it goes, or under the net so close that only a steep little one gets over */
    short = true; const e = P.y < 1.6 && s < 1.2 ? 1.25 : mix(.74, .5, f); let lo = 1, hi = 95; for (let i = 0; i < 14; i++) { const v = (lo + hi) / 2; if (strings(v, e) > most) hi = v; else lo = v; }
    const w = fly(lo, e, P.y, s); let v = lo; if (w.d > d) v = pace(e, P.y, d, s)?.v ?? lo; a = { v, t: w.t, over: w.over, e };
  } else { /* the flattest and fastest that still passes the tape, comes down there and is in the arm; the force chooses between the two */
    let lo = -.75, hi = e0; if (f > 0) { for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (way(m, hard)) hi = m; else lo = m; } a = way(mix(e0, hi, f), hard) || way(hi, hard) || a; }
  }
  const c = a.v * Math.cos(a.e), out = new T.Vector3(dx / d * c, a.v * Math.sin(a.e), dz / d * c), D = demand(vin, out); return { out, n: D.n, v: D.v, speed: a.v, e: a.e, t: a.t, over: a.over - far, short, x: tx, z: tz };
}
/** How far the mark may go: a little inside the lines with much help, up to a third of a metre over them with little. */
export const reach = (help) => { const m = mix(-.33, .28, smooth(.5, .95, help)); return { x: SIDE - m, near: .8, far: HALF - m }; };
/** Where the mark lies as he serves: inside the service court, whatever side it is on. court: +1 the box on his right-hand side of the far half (x > 0), -1 the other. */
export const inBox = (A, court) => ({ x: court * clamp(A.x * court, .3, SIDE - .22), z: -clamp(-A.z, 2.3, DEEP - .35) });
