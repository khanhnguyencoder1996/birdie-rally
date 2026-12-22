// A player who decides: reads the shuttle's path, gets behind it, picks a shot, and gives the racket the face and speed
// that shot needs. The hit itself is the same contact as everybody's.
import * as T from 'three';
import { trace, at, aim, clamp, mix, smooth, SIDE, HALF, G } from './flight.js';
import { demand } from './contact.js';
import * as SW from './swing.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/* from under the knees or out of a lunge nobody lifts faster than this, m/s: a flatter or shorter lift is played instead */
const LOW = 35;
export const LEVELS = {
  easy: { tall: 2.36, jump: 0, speed: 2.05, react: .42, aim: .95, time: .022, smash: .08, power: .6, margin: .9, press: .3, ease: 7 },
  normal: { tall: 2.46, jump: .2, speed: 2.35, react: .33, aim: .7, time: .017, smash: .18, power: .7, margin: .75, press: .44, ease: 5 },
  hard: { tall: 2.56, jump: .5, speed: 2.7, react: .25, aim: .48, time: .011, smash: .32, power: .88, margin: .52, press: .65, ease: 2.4 },
};
export class Bot {
  constructor(me, other, side, level = 'normal', rnd = Math.random) { this.me = me; this.other = other; this.side = side; this.lv = LEVELS[level]; this.rnd = rnd; this.net = side > 0 ? Math.PI : 0; this.plan = null; }
  n() { return (this.rnd() + this.rnd() + this.rnd() - 1.5) / 1.5; }
  /** The other side has hit (or served): think again. */
  read(tr, now, serve) { this.plan = null; this.tr = tr; this.t0 = now; this.think = now + this.lv.react * (serve ? 1.2 : 1) * (1 + .2 * this.n()); }
  rest() { this.plan = null; this.tr = null; if (this.me.state === 'wind') this.me.cancel(); }
  choose(now) {
    const s = this.side, me = this.me, { f, r } = SW.facing(this.net), tr = this.tr, out = tr.end === 'floor' && (Math.abs(tr.p.x) > SIDE + .1 + .12 * this.n() || Math.abs(tr.p.z) > HALF + .12 + .15 * this.n()); this.leave = tr.end !== 'floor' || s * tr.p.z < 0 || out; if (this.leave) { this.why = 'leave ' + tr.end + ' ' + tr.p.x.toFixed(1) + ',' + tr.p.z.toFixed(1); return null; }
    let best = null; const e = now - this.t0, leap = this.rnd() < this.lv.jump;
    for (const p of tr.path) {
      if (p.t < e + .18 || s * p.z < .35 || p.y < .22 || p.y > (leap && s * p.z < 5.6 ? 2.8 : this.tall || this.lv.tall || 2.6)) continue; const P = V(p.x, p.y, p.z);
      for (const sd of this.only ? [this.only] : p.y > 1.7 ? [1] : [1, -1]) {
        const off = this.near ? (p.y > 1.7 ? [.12, .36] : sd > 0 ? [mix(.62, .84, clamp((p.y - .4) / .6, 0, 1)), .34] : [-.42, .52]) : p.y > 1.7 ? [.14, mix(.46, .3, smooth(1.9, 2.4, p.y))] : sd > 0 ? [mix(.7, .96, clamp((p.y - .4) / .6, 0, 1)), .36] : [-.52, .6];
        const spot = P.clone().addScaledVector(r, -off[0]).addScaledVector(f, -off[1]).setY(0); if (s * spot.z < .45) spot.z = s * .45;
        const far = spot.distanceTo(me.pos), run = Math.max(0, far - .12) / this.lv.speed + .16, step = p.y < 1.3 && far > .9 ? Math.max(0, far - 1.25) / this.lv.speed + .5 : 9, up = p.y > (this.tall || this.lv.tall || 2.6) + .02, need = Math.min(run, step) + (up ? .2 : 0), slack = p.t - e - need;
        const v = (slack < 0 ? slack * 9 : Math.min(slack, .35) * 1.2) + (up ? 1.3 : p.y > 1.7 ? .2 + 1.0 * smooth(1.8, (this.tall || this.lv.tall || 2.6) - .04, p.y) : p.y > 1.5 ? .05 : p.y > 1.0 ? .4 : 0) /* a high one is met with a long arm, never with a folded one */ - (p.t - e) * .32 + (sd > 0 ? .12 : 0);
        if (!best || v > best.v) best = { v, t: p.t, P, at: spot, sd, vin: V(p.vx, p.vy, p.vz), slack, up };
      }
    }
    this.why = best ? 'slack ' + best.slack.toFixed(2) + ' y' + best.P.y.toFixed(1) + ' in ' + (best.t - e).toFixed(2) + ' s, ' + best.at.distanceTo(me.pos).toFixed(1) + ' m' : 'none'; return best && best.slack > -.35 ? best : null;
  }
  /** The feet are where they are: of the moments near the planned one, the one the arm really reaches. */
  reach(p, now) {
    const e = now - this.t0, me = this.me, yaw = me.strokeYaw(), high = p.up ? 2.85 : 2.55; let best = null; p.plan ??= p.t;
    for (let t = Math.max(e + .1, p.plan - .1); t <= p.plan + .12; t += .008) {
      if (t > this.tr.time - .02) break; const q = at(this.tr, t), P = V(q.x, q.y, q.z), S = me.S.clone().add(me.ahead(t - e, .55)), c = SW.read(P, S, yaw, p.sd), R = me.longer(SW.reach(c, SW.lay(c, P.y, .8, 0, P.y > 1.7 ? c.f.clone().multiplyScalar(.9).setY(.43) : null).K, true), c.d) - .04, gap = Math.max(0, c.d.clone().dot(c.d) && P.distanceTo(S) - R) + Math.max(0, (P.y > 1.7 ? .34 : .8 * R) - P.distanceTo(S)) * .5 + Math.max(0, P.y - high);
      const v = gap * 6 + Math.abs(t - p.plan) * .8 + (P.y > 1.6 ? 1.5 * smooth(2.54, 1.8, P.y) : 0); if (!best || v < best.v) best = { v, t, P, vin: V(q.vx, q.vy, q.vz), gap };
    }
    if (best) { p.t = best.t; p.P = best.P; p.vin = best.vin; p.gap = best.gap; }
  }
  /** How hard a shot would be to answer: the pace the other needs to get to it, 0 = standing there, 1 = flat out. They are seen a moment from now, going on the way they go. */
  pressure(x, z, T, h) {
    const o = this.other, p = o.pos.clone().addScaledVector(o.walk.vel, .3), d = Math.hypot(x - p.x, z - p.z), arm = h > 1.6 ? 1.0 : 1.25;
    return Math.max(0, d - arm) / Math.max(.12, T - .34) / 3.1;
  }
  /** Where to send it, and the launch that gets there over the net: every shot this place allows is thought through, and the one is taken that asks of the other
   *  what this level wants to ask. Late or stretched, it looks for time instead. */
  shot(P, was, up) {
    const s = this.side, R = this.rnd, lv = this.lv, deep = s * P.z, wide = SIDE - .22 - lv.margin * .4, p = this.plan, fast = p ? p.vin.length() : 0, late = clamp(1 - (p?.slack ?? .3) / .22, 0, 1) * (up ? 0 : 1), out = [];
    const add = (name, z0, z1, el, like, n = 2) => { for (let i = 0; i < n; i++) out.push({ name, z: mix(z0, z1, R()), el: Array.isArray(el) ? mix(el[0], el[1], R()) : el, like, x: (R() * 2 - 1) * wide }); };
    if (P.y > 1.95) {
      if (up || deep < 5.6) add('smash', 3.2, 5.2, mix(-.3, -.13, clamp((deep - 1.5) / 3.5, 0, 1)), up ? 3 : lv.smash * 2.6 - .5, 3);
      add('drop', 1.2, 2.1, [.06, .16], .15, 3); add('clear', 5.5, 6.25, [.62, .85], .1); add('punch', 5.2, 6.1, [.34, .46], .05);
    } else if (deep < 2.4 && P.y > 1.5) { add('kill', 2.6, 4.6, -.22, lv.smash * 4, 3); add('net', .7, 1.4, .5, .1); add('push', 4.4, 5.6, .22, .2); }
    else if (deep < 2.6) { add('net', .7, 1.4, 1.05, .35, 3); add('lift', 5.3, 6.2, [.85, 1.02], .2); add('push', 4.6, 5.6, [.5, .62], .05); }
    else if (P.y > .95) { add('drive', 4, 5.6, .16, .2, 3); add('push', 4.6, 5.7, [.3, .4], .1); add('lift', 5.2, 6.1, [.7, .85], .1); add('block', 1.1, 2.0, .3, fast > 14 ? .5 : -.1); }
    else { add('lift', 5, 6.1, [.75, .95], .3, 3); if (deep < 4.6 || fast > 14) add('block', 1.0, 1.9, fast > 14 ? .55 : .8, fast > 14 ? .55 : 0); if (fast > 14 && P.y > .6) add('drive', 4, 5.4, .3, .1); }
    let best = null; const err = lv.aim * (1 + .5 * late);
    for (const c of out) {
      const tx = clamp(c.x + err * .8 * this.n(), -SIDE + .08, SIDE - .08); let tz = clamp(c.z + err * this.n() * .8, .5, 6.6), el = c.el, got = null;
      for (let i = 0; i < 9 && !got; i++, el += .08) { const v = aim(P, tx, -s * tz, el); if (v && P.y < .95 && v.speed > LOW && i < 6) { el -= .16; tz = Math.max(4.6, tz - .12); continue; } if (!v) continue; const t = trace({ x: P.x, y: P.y, z: P.z, ...v }, .01, false); if (t.end === 'floor' && (t.over ?? 1) > .09 + lv.aim * .32) got = { name: c.name, vout: V(v.vx, v.vy, v.vz), speed: v.speed, x: tx, z: tz, T: t.time }; }
      if (!got) continue; const q = this.pressure(tx, -s * tz, got.T, el > .5 && c.z > 4 ? 2 : 1), e = Math.min(1.6, q) - lv.press;
      const v = c.like * (1 - late * .7) - (e < 0 ? e * e * 2.2 : e * e * lv.ease) + late * (Math.min(1.7, got.T) * 1.1 - (c.name === 'smash' || c.name === 'net' ? .5 : 0)) - (this.lastShot === c.name ? .22 : 0) - (this.lastX * tx > .5 ? .12 : 0) - .33 * Math.log(-Math.log(clamp(R(), 1e-6, 1 - 1e-6)));
      if (!best || v > best.v) best = { ...got, v };
    }
    if (best) return best;
    const v = aim(P, 0, -s * 5, .8); return { name: 'lift', vout: V(v.vx, v.vy, v.vz), speed: v.speed, x: 0, z: 5, T: 1.4 };
  }
  /** The service: short to the middle line or wide, high to the back, or a flick over somebody who leans in. Not the same twice running, and the wait before it changes. */
  service() {
    const R = this.rnd, lv = this.lv, d = Math.abs(this.other.pos.z), K = [['T', 1.2, 2.15, .4, .42], ['wide', .7, 2.3, 2.0, .46], ['high', .8, 5.95, 1.1, .98], ['flick', lv.press * .9, 5.4, 1.5, .66]]; let best = null;
    for (const [name, w, z, x, el] of K) { const v = Math.log(w) + (z < 3 ? (d - 3.45) : (3.45 - d)) * 1.3 - (this.lastServe === name ? .8 : 0) - .7 * Math.log(-Math.log(clamp(R(), 1e-6, 1 - 1e-6))); if (!best || v > best.v) best = { v, name, z: z + (z < 3 ? .25 * lv.margin : -.35 * lv.margin) + .12 * this.n(), x: x + .3 * this.n(), el }; }
    this.lastServe = best.name; return best;
  }
  update(now, dt, live) {
    const me = this.me, I = me.input, s = this.side; I.yaw = this.net; I.speed = this.lv.speed; I.mx = I.mz = 0; I.to = null; I.due = this.plan && this.tr && this.t0 + this.plan.t - now > -.02 ? { t: this.t0 + this.plan.t - now, P: this.plan.P, up: this.plan.up } : null;
    // where he waits for the answer: behind the shot he played, a little to the side the straight answer comes to
    const near = { net: 2.7, drop: 2.8, block: 2.8, kill: 2.9, smash: 3.0, drive: 3.2 }[this.lastShot] ?? 3.55; let goal = V(live && (!this.tr || this.plan?.done) ? clamp((this.lastX || 0) * .16, -.35, .35) : 0, 0, s * (live ? near : 3.3));
    if (live && this.tr && now >= this.think && !this.plan && !this.leave) { this.plan = this.choose(now); if (!this.plan) this.leave = true; }
    if (!live || !this.tr) this.leave = false;
    const p = this.plan;
    if (p) {
      const left = this.t0 + p.t - now; if (!p.done || left > 0) goal = p.at; /* once it is hit one goes on to where one waits */ I.target = p.P; me.fixedSide = p.sd; if (me.state === 'ready') me.side = p.sd;
      if (p.up && !p.off && left < .4 && !me.walk.action) { p.off = true; I.jump = true; } if (!p.up && !p.done && left > .16 && left < .6) me.stretch(p.P, left);
      if (me.state === 'wind' && !p.done) this.reach(p, now); if (left < (p.P.y > 1.6 ? .86 : .66) && me.state !== 'wind' && me.state !== 'swing' && !p.done) { me.press(); }
      if (me.state === 'wind' && left < .19 && !p.done) {
        p.shot = this.shot(p.P, p.shot, p.up); const vt = p.shot.vout.clone(); vt.x += this.n() * this.lv.aim * .9; vt.y += this.n() * this.lv.aim * .7; const D = demand(p.vin, vt), v = clamp(D.v * 1.05 - me.walk.vel.dot(D.n), 1.2, 36 * this.lv.power + 4);
        this.lastShot = p.shot.name; this.lastX = p.shot.x; me.release({ n: D.n, v }, Math.max(.1, left + this.lv.time * this.n()), clamp(v / 26, .1, 1)); p.done = true;
      }
      if (left < -.18) { this.plan = null; this.tr = null; me.fixedSide = 0; }
    } else if (me.state !== 'swing') { me.fixedSide = 0; I.target = V(me.pos.x, 1.32, me.pos.z).addScaledVector(SW.facing(this.net).f, .62).addScaledVector(SW.facing(this.net).r, .12); }
    if (this.home) goal = this.home; const d = goal.clone().sub(me.pos).setY(0), l = d.length();
    if (l > .06 && !(this.home && me.state !== 'ready' && me.state !== 'recover')) { const k = clamp(l * 3.4, 0, 1) * (p || this.home ? 1 : .8); I.mx = d.x / l * k; I.mz = d.z / l * k; I.to = goal; }
  }
}
