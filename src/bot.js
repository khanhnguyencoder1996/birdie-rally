// A player who decides: reads the shuttle's path, gets behind it, picks a shot, and gives the racket the face and speed
// that shot needs. The hit itself is the same contact as everybody's.
import * as T from 'three';
import { trace, at, aim, clamp, mix, smooth, SIDE, HALF, DEEP, G } from './flight.js';
import { demand } from './contact.js';
import * as SW from './swing.js';
import * as DV from './dive.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/** From the shoulder to the strings with the arm up, m: what the recorded overheads have. */
export const LONG = 1;
/* from under the knees or out of a lunge nobody lifts faster than this, m/s: a flatter or shorter lift is played instead */
const LOW = 35, STEP = 1; /* m: how far the last step to a low shuttle carries the hips */
export const LEVELS = {
  easy: { tall: 2.42, jump: .1, speed: 2.75, swift: .35, react: .36, aim: .78, time: .0175, smash: .18, power: .73, margin: .82, press: .38, ease: 5.2, dive: .3 },
  normal: { tall: 2.54, jump: .4, speed: 3.95, swift: .9, react: .18, aim: .42, time: .0112, smash: .38, power: .87, margin: .54, press: .78, ease: 2.3, dive: .9 },
  hard: { tall: 2.64, jump: .65, speed: 4.45, swift: 1.05, react: .13, aim: .27, time: .008, smash: .55, power: .97, margin: .4, press: .97, ease: 1.35, dive: 1 },
};
/** Two of them cover the court better than one: on the easy level each is a little slower and gentler, so that somebody new wins more than he loses. */
export const EASY2 = { ...LEVELS.easy, speed: 2.6, react: .42, aim: .9, smash: .06, press: .2, power: .68, dive: .15 };
/** What two men across the net change about each shot: down and flat wins, up gives the attack away. */
const PAIR = { smash: .7, kill: .6, drive: .45, push: .35, punch: .1, net: -.1, drop: -.1, clear: -.45, lift: -.15 };
export class Bot {
  constructor(me, other, side, level = 'normal', rnd = Math.random) { this.me = me; this.other = other; this.side = side; this.lv = LEVELS[level]; this.rnd = rnd; this.net = side > 0 ? Math.PI : 0; this.plan = null; this.rivals = null; /* doubles: both men over there */ this.post = null; /* and where his pair wants him when the shuttle is not his (pairs.js) */ }
  n() { return (this.rnd() + this.rnd() + this.rnd() - 1.5) / 1.5; }
  /** The other side has hit (or served): think again. */
  read(tr, now, serve) { this.box9 = !!serve; this.let9 = null; this.plan = null; this.vain = null; this.leap = this.rnd() < this.lv.jump; this.flies = this.lv.dive > 0 && this.rnd() < this.lv.dive; this.throws = this.rnd() < .85 /* and even at one he will not get to */; this.fancy = 1.05 + .5 * this.rnd(); this.tr = tr; this.t0 = now; this.think = now + this.lv.react * (serve ? 1.2 : 1) * (1 + .2 * this.n()); }
  rest() { this.plan = null; this.tr = null; if (this.me.state === 'wind') this.me.cancel(); }
  choose(now) {
    const s = this.side, me = this.me, { f, r } = SW.facing(this.net), tr = this.tr, out = tr.end === 'floor' && (Math.abs(tr.p.x) > SIDE + .1 + .12 * this.n() || Math.abs(tr.p.z) > (this.box9 ? DEEP : HALF) + .12 + .15 * this.n()); this.leave = tr.end !== 'floor' || s * tr.p.z < 0 || out; if (this.leave) { this.why = 'leave ' + tr.end + ' ' + tr.p.x.toFixed(1) + ',' + tr.p.z.toFixed(1); return null; }
    let best = null; const e = now - this.t0, leap = this.leap;
    for (const p of tr.path) {
      if (p.t < e + .18 || s * p.z < .35 || p.y < .22 || p.y > (leap && s * p.z < 5.6 ? 2.8 : this.tall || this.lv.tall || 2.6)) continue; const P = V(p.x, p.y, p.z);
      const up5 = p.y > (this.tall || this.lv.tall || 2.6) + .02; for (const sd of this.only ? [this.only] : p.y > 1.7 ? [1] : [1, -1]) {
        const off = this.near ? (p.y > 1.7 ? [.12, .36] : sd > 0 ? [mix(.62, .84, clamp((p.y - .4) / .6, 0, 1)), .34] : [-.42, .52]) : p.y > 1.7 ? P.dot(r) < -.6 ? [-.48, .02] /* round the head he stands to the right of it */ : up5 ? [.27, .05] : [.2, mix(.12, -.1, smooth(1.9, 2.3, p.y))] : ((d5, l5) => sd > 0 ? [mix(l5, 1.16, d5), mix(mix(.36, .1, smooth(.9, 1.2, p.y)), -.4, d5)] : [-mix(mix(.52, 1.1, smooth(.7, 1.1, p.y)), 1.16, d5), mix(mix(.6, .22, smooth(.8, 1.1, p.y)), -.14, d5)])(smooth(3.9, 4.8, s * p.z), mix(.7, 1.05, clamp((p.y - .4) / .6, 0, 1))) /* beside him, and in the rear corners late: behind him already */;
        const spot = P.clone().addScaledVector(r, -off[0]).addScaledVector(f, -off[1]).setY(0); if (s * spot.z < .45) spot.z = s * .45;
        const far = spot.distanceTo(me.pos), run = Math.max(0, far - .25) / this.lv.speed + .34 * smooth(.05, .5, far), step = p.y < 1.3 && far > .9 ? Math.max(0, far - 1.25) / this.lv.speed + .5 : 9, up = p.y > (this.tall || this.lv.tall || 2.6) + .02, need = Math.min(run, step) + (up ? .2 : 0), slack = p.t - e - need;
        const v = (slack < 0 ? slack * 9 : Math.min(slack, .35) * 1.2) + (up ? 1.3 : p.y > 1.7 ? .2 + 1.0 * smooth(1.8, (this.tall || this.lv.tall || 2.6) - .04, p.y) : p.y > 1.0 ? Math.max(.05, .45 - 1.1 * Math.abs(p.y - (this.fancy || 1.3))) : 0) /* a high one is met with a long arm, never with a folded one */ - (p.t - e) * .32 + (sd > 0 ? .12 : 0) - (this.rivals ? .6 * smooth(.85, .3, p.y) : 0) /* with a partner behind him he goes in early and does not wait till it is at his shoes */;
        if (!best || v > best.v) best = { v, t: p.t, P, at: spot, sd, vin: V(p.vx, p.vy, p.vz), slack, up };
      }
    }
    if (best) { best.spot = best.at; best.at = this.brink(best.P, best.spot, best.sd); }
    this.why = best ? 'slack ' + best.slack.toFixed(2) + ' y' + best.P.y.toFixed(1) + ' in ' + (best.t - e).toFixed(2) + ' s, ' + best.at.distanceTo(me.pos).toFixed(1) + ' m' : 'none'; this.vain = best && best.slack <= -.35 ? best : null; return best && best.slack > -.35 ? best : null;
  }
  /** Where the last step to a low shuttle begins: from there the lunge carries the hips on to `spot`, their place at the hit. It lies behind that place, or on the side he comes from, and never further off than he is already. */
  brink(P, spot, sd) {
    const { f, r } = SW.facing(this.net), w = STEP * smooth(1.15, .85, P.y), d = this.me.pos.clone().sub(spot), b = clamp(-d.dot(f), 0, w), a = clamp(-d.dot(r) * sd, 0, Math.sqrt(w * w - b * b) * .8);
    return spot.clone().addScaledVector(f, -b).addScaledVector(r, -a * sd);
  }
  /** The feet are where they are: of the moments near the planned one, the one the arm really reaches. */
  reach(p, now) {
    const pl = this.me.walk.action?.plan; if (pl && pl.tr === this.tr && pl.e > now - this.t0) { let e9 = pl.e; { const M = this.me.P, A = this.me.walk.action; if (M && A.kind === 'stroke' && A.K?.cat !== 'js' && at(this.tr, e9).y > 1.9 && at(this.tr, e9).y - M.y > .04) { /* higher than his strings come: he waits the moment it takes to come down to them */ let c = 1e9, b = e9; for (let k = e9; k < Math.min(e9 + .15, this.tr.time - .02); k += .008) { const w = at(this.tr, k), l = Math.hypot(w.x - M.x, w.y - M.y, w.z - M.z); if (l < c) { c = l; b = k; } } e9 = b; } } const q = at(this.tr, e9); p.plan ??= p.t; p.t = e9; p.P = V(q.x, q.y, q.z); p.vin = V(q.vx, q.vy, q.vz); p.gap = 0; return; }
    const e = now - this.t0, me = this.me, yaw = me.strokeYaw(), high = p.up ? 2.85 : 2.55, own = me.strings(); let best = null; p.plan ??= p.t;
    for (let t = Math.max(e + .1, p.plan - .1); t <= p.plan + .12; t += .008) {
      if (t > this.tr.time - .02) break; const q = at(this.tr, t), P = V(q.x, q.y, q.z), S = P.y > 1.7 && !own ? me.there(t - e, p.spot || p.at) : me.S.clone().add(me.ahead(t - e, .55)); if (p.up && me.walk.action?.K?.cat !== 'js' && me.walk.action?.kind !== 'stroke') S.y += .3; const c = SW.read(P, S, yaw, p.sd), l = SW.lay(c, P.y, .8, 0, P.y > 1.7 ? c.f.clone().multiplyScalar(.9).setY(.43) : null), R = Math.max(me.longer(SW.reach(c, l.K, true), c.d, l.N) - .04, P.y > 1.7 && !own ? LONG : 0), gap = Math.max(0, c.d.clone().dot(c.d) && P.distanceTo(S) - R) + Math.max(0, (P.y > 1.7 ? .34 : .8 * R) - P.distanceTo(S)) * .5 + Math.max(0, P.y - high);
      const v = (own ? P.distanceTo(own) * 5 + gap * 1.5 : gap * 6) + Math.abs(t - p.plan) * .8 + (P.y > 1.6 ? 1.5 * smooth(2.54, 1.8, P.y) : 0) + (p.up ? 4 * Math.max(0, 2.72 - P.y) : 0); if (!best || v < best.v) best = { v, t, P, vin: V(q.vx, q.vy, q.vz), gap };
    }
    if (best) { p.t = best.t; p.P = best.P; p.vin = best.vin; p.gap = best.gap; }
  }
  /** How hard a shot would be to answer: the pace the other needs to get to it, 0 = standing there, 1 = flat out. They are seen a moment from now, going on the way they go. */
  pressure(x, z, T, h) {
    let d = 99; for (const o of this.rivals || [this.other]) d = Math.min(d, Math.hypot(x - (o.pos.x + o.walk.vel.x * .3), z - (o.pos.z + o.walk.vel.z * .3))); const arm = h > 1.6 ? 1.0 : 1.25;
    return Math.max(0, d - arm) / Math.max(.12, T - .34) / 3.1;
  }
  /** Where to send it, and the launch that gets there over the net: every shot this place allows is thought through, and the one is taken that asks of the other
   *  what this level wants to ask. Late or stretched, it looks for time instead. */
  shot(P, was, up) {
    const s = this.side, R = this.rnd, lv = this.lv, deep = s * P.z, wide = SIDE - .22 - lv.margin * .4, p = this.plan, fast = p ? p.vin.length() : 0, late = clamp(1 - (p?.slack ?? .3) / .22, 0, 1) * (up ? 0 : 1), out = [];
    const add = (name, z0, z1, el, like, n = 2) => { if (this.rivals) like += PAIR[name] || 0; for (let i = 0; i < n; i++) out.push({ name, z: mix(z0, z1, R()), el: Array.isArray(el) ? mix(el[0], el[1], R()) : el, like, x: (R() * 2 - 1) * wide }); };
    if (P.y > 1.95) {
      if (up || deep < 5.6) add('smash', 3.2, 5.2, mix(-.3, -.13, clamp((deep - 1.5) / 3.5, 0, 1)), up ? 3 : lv.smash * 2.6 - .5, 3);
      add('drop', 1.2, 2.1, [.06, .16], .15, 3); add('clear', 5.5, 6.25, [.62, .85], .1); add('punch', 5.2, 6.1, [.34, .46], .05);
    } else if (deep < 2.4 && P.y > 1.5) { add('kill', 2.6, 4.6, -.22, lv.smash * 4, 3); add('net', .7, 1.4, .5, .1); add('push', 4.4, 5.6, .22, .2); }
    else if (deep < 2.6) { add('net', .7, 1.4, 1.05, .35, 3); add('lift', 5.3, 6.2, [.85, 1.02], .2); add('push', 4.6, 5.6, [.5, .62], .05); }
    else if (P.y > .95) { add('drive', 4, 5.6, .16, .2, 3); add('push', 4.6, 5.7, [.3, .4], .1); add('lift', 5.2, 6.1, [.7, .85], .1); add('block', 1.1, 2.0, .3, fast > 14 ? .5 : -.1); }
    else { add('lift', 5, 6.1, [.75, .95], .3, 3); if (deep < 4.6 || fast > 14) add('block', 1.0, 1.9, fast > 14 ? .55 : .8, fast > 14 ? .55 : 0); if (fast > 14 && P.y > .6) add('drive', 4, 5.4, .3, .1); }
    let best = null; const err = lv.aim * (1 + .5 * late), B = this.me, weak = this.weak = up || !p || P.y > 1.75 || B.sought?.K && B.walk.action?.kind !== 'lunge' ? 0 : smooth(.05, -.25, V().copy(P).sub(B.pos).addScaledVector(B.walk.vel, -Math.max(0, this.left || 0)).dot(SW.facing(this.net).f)), most = Math.min(mix(99, 17, weak) /* behind the shoulder: a flick of the wrist */, P.y < .95 ? LOW : P.y < 1.75 ? mix(36, 43, (P.y - .95) / .8) : 99); /* the fastest an arm gives a shuttle from there */
    for (const c of out) {
      const tx = clamp(c.x + err * .8 * this.n(), -SIDE + .08, SIDE - .08); let tz = clamp(c.z + err * this.n() * .8, .5, 6.6), el = c.el, got = null;
      for (let i = 0; i < 9 && !got; i++, el += .08) { const v = aim(P, tx, -s * tz, el); if (v && v.speed > most) { el -= .16; tz = Math.max(4.2, tz - .16); continue; } if (!v) continue; const t = trace({ x: P.x, y: P.y, z: P.z, ...v }, .01, false); if (t.end === 'floor' && (t.over ?? 1) > .09 + lv.aim * .32) got = { name: c.name, vout: V(v.vx, v.vy, v.vz), speed: v.speed, x: tx, z: tz, T: t.time }; }
      if (!got) continue; const q = this.pressure(tx, -s * tz, got.T, el > .5 && c.z > 4 ? 2 : 1), e = Math.min(1.6, q) - lv.press;
      const v = c.like * (1 - late * .7) - (e < 0 ? e * e * 2.2 : e * e * lv.ease) + late * (Math.min(1.7, got.T) * 1.1 - (c.name === 'smash' || c.name === 'net' ? .5 : 0)) - (c.name === 'kill' ? 0 : this.rush * Math.max(0, got.speed - 17) * .13) - (this.lastShot === c.name ? .22 : 0) - (this.lastX * tx > .5 ? .12 : 0) + (was?.name === c.name ? .6 : 0) /* the body is on its way for it: he changes his mind for something clearly better only */ - .33 * Math.log(-Math.log(clamp(R(), 1e-6, 1 - 1e-6)));
      if (!best || v > best.v) best = { ...got, v };
    }
    if (best) return best;
    for (const [z, e] of [[4.6, .72], [3.9, .7], [3.1, .68], [2.3, .66], [1.5, .64]]) { const v = aim(P, (R() - .5) * 2, -s * z, e); if (v && v.speed <= most) return { name: z > 3 ? 'lift' : 'block', vout: V(v.vx, v.vy, v.vz), speed: v.speed, x: 0, z, T: 1.2 }; }
    const v = aim(P, 0, -s * 5, .8); return { name: 'lift', vout: V(v.vx, v.vy, v.vz), speed: v.speed, x: 0, z: 5, T: 1.4 };
  }
  /** The service: short to the middle line or wide, high to the back, or a flick over somebody who leans in. Not the same twice running, and the wait before it changes. */
  service() {
    const R = this.rnd, lv = this.lv, d = Math.abs(this.other.pos.z), K = this.rivals ? [['T', 2.4, 2.15, .4, .42], ['wide', .7, 2.3, 2.3, .46], ['flick', lv.press * .55, 5.2, 1.6, .66]] /* in doubles a high one is a gift */ : [['T', 1.2, 2.15, .4, .42], ['wide', .7, 2.3, 2.0, .46], ['high', .8, 5.95, 1.1, .98], ['flick', lv.press * .9, 5.4, 1.5, .66]]; let best = null;
    for (const [name, w, z, x, el] of K) { const v = Math.log(w) + (z < 3 ? (d - 3.45) : (3.45 - d)) * 1.3 - (this.lastServe === name ? .8 : 0) - .7 * Math.log(-Math.log(clamp(R(), 1e-6, 1 - 1e-6))); if (!best || v > best.v) best = { v, name, z: z + (z < 3 ? .25 * lv.margin : -.35 * lv.margin) + .12 * this.n(), x: x + .3 * this.n(), el }; }
    this.lastServe = best.name; return best;
  }
  /** A shuttle he lets go, or that has got past him, he still goes along with: side-on after it, a few easy steps back under it with the racket up, short of the place where it
   *  comes down; the racket sinks as it falls past, and he looks down to the line with it. Nobody waits in his stance, face to the net, while a shuttle is in the air on his side. */
  lets(now, live) {
    const s = this.side, me = this.me, I = me.input, wr = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)); let G = this.let9; I.turn9 = null;
    if (!live) { if (G && now < G.end + G.hold) I.turn9 = G.turn; else this.let9 = null; return; } /* it lies there: a look at the place still */
    const tr = G?.tr || this.tr, p = this.plan, missed = p?.done && now > this.t0 + p.t + .05; if (!tr || tr.end !== 'floor' || s * tr.p.z < .3 || !(G || this.leave || missed || this.weak9)) return;
    const end = this.t0 + tr.time, left = end - now; if (!G) { if (this.vain && !missed && left > .3) return; /* too late for it he runs all the same */
      const L = V(tr.p.x, 0, tr.p.z), a = wr(Math.atan2(L.x - me.pos.x, L.z - me.pos.z) - this.net), d = V(-L.x, 0, s * 3.2 - L.z).setLength(.8).add(L).sub(me.pos), l = d.length(); let hi = null; for (let i = tr.path.length - 1; i > 0 && !hi; i--) if (tr.path[i].y > 2.3) hi = tr.path[i];
      if (hi && (s * hi.z < .5 || hi.t < now - this.t0 + .3)) hi = null; const at = me.pos.clone().setY(0).addScaledVector(d, Math.min(1, Math.min(2.6, 2 * Math.max(0, left - .35)) / Math.max(l, .001))); if (s * at.z < .6) at.z = s * .6; if (l < .35 || left < .35) at.copy(me.pos).addScaledVector(me.walk.vel, .3).setY(0);
      G = this.let9 = { tr, end, L, hi, at, sg: Math.abs(a) > 2.75 ? ((h) => !hi && Math.abs(h) > .5 ? Math.sign(h) : -1)(wr((me.actor.life.g?.y ?? this.net) - this.net)) /* the side his head is turned to already */ : Math.sign(a) || -1, turn: 0, hold: .55 + .35 * this.rnd() }; }
    { const a = wr(Math.atan2(G.L.x - me.pos.x, G.L.z - me.pos.z) - this.net) * G.sg; I.turn9 = G.turn = G.sg * clamp((a < -.6 ? a + 2 * Math.PI : a) - .55, 0, 1.6); }
    const e = now - this.t0, sinks = G.hi ? G.hi.t + .04 : tr.time - .38; I.mx = I.mz = 0; I.to = null; I.soft = true; if (G.hi && G.sg < 0 && e < G.hi.t - .02) I.due = { t: G.hi.t - e, P: V(G.hi.x, G.hi.y, G.hi.z), up: false };
    if (e > sinks) { I.easy = true; return; } const d = G.at.clone().sub(me.pos).setY(0), l = d.length(); if (l > .12) { const k = clamp(l * 3.4, 0, 1) / l; I.mx = d.x * k; I.mz = d.z * k; I.to = G.at; I.speed = clamp(1.3 * l / Math.max(.3, sinks - e), 1, .95 * this.lv.speed); }
  }
  /** A shuttle in his court that he cannot run to any more: he flies at it, if he is one who does. */
  dives(now) {
    const me = this.me, tr = this.tr, e = now - this.t0; if (!this.flies || !tr || now < this.think || tr.end !== 'floor' || this.side * tr.p.z < .3 || Math.abs(tr.p.x) > SIDE + .02 || Math.abs(tr.p.z) > HALF + .02 || tr.time - e > 1 || tr.time - e < (this.throws ? .1 : .34) || !(me.state === 'ready' || me.state === 'recover' || me.state === 'wind') || me.walk.action && !me.walk.action.hop && me.state !== 'wind') return false;
    const left = tr.time - e, L = DV.lacks(me, tr, e, this.lv.speed); if (this.plan && !this.plan.done && !this.vain && me.sought && me.fits(me.sought) || L < -1.5) return false; let q = left < .34 ? null : DV.seek(me, tr, e, { net: this.net }); if (q && (q.early || q.c > 1.5 && left > .5 || (this.looks = (this.looks || 0) + 1) % 2 && left > .4 || DV.misses(me, tr, e) < .12)) return false;
    if (!q) { const l = Math.hypot(tr.p.x - me.pos.x, tr.p.z - me.pos.z); if (!this.throws || left > .34 || L < .3 || l < 1.4 || l > 2.9 || !(q = DV.seek(me, tr, e, { net: this.net, lost: true }))) return false; }
    this.lastShot = 'lift'; this.lastX = 0; if (!me.dive(q, DV.lift(q.X, this.side, null, this.rnd, .5 + this.lv.aim))) return false; if (this.plan) this.plan.done = true; this.plan = null; this.saved = (this.saved || 0) + 1; return true;
  }
  update(now, dt, live) {
    if (this.me.state === 'dive' || live && this.dives(now)) { const I = this.me.input; I.yaw = this.net; I.speed = this.lv.speed; I.swift = this.lv.swift || 0; I.due = I.way = I.to = null; const d = V(0, 0, this.side * 3.5).sub(this.me.pos).setY(0), l = d.length(); I.mx = l > .6 ? d.x / l : 0; I.mz = l > .6 ? d.z / l : 0; return; }
    const me = this.me, I = me.input, s = this.side; I.yaw = this.net; I.speed = this.lv.speed; I.swift = this.lv.swift || 0; I.soft = false; I.mx = I.mz = 0; I.to = null; I.due = this.plan && this.tr && this.t0 + this.plan.t - now > -.02 ? { t: this.t0 + this.plan.t - now, P: this.plan.P, up: this.plan.up } : null; I.bound = true; I.way = I.due && !this.plan.up ? { tr: this.tr, e: now - this.t0, at: (t) => { const q = now - this.t0 + t < this.tr.time ? at(this.tr, now - this.t0 + t) : null; return q && s * q.z > .3 ? V(q.x, q.y, q.z) : null; } } : null;
    // where he waits for the answer: behind the shot he played, a little to the side the straight answer comes to
    const near = { net: 2.7, drop: 2.8, block: 2.8, kill: 2.9, smash: 3.0, drive: 3.2 }[this.lastShot] ?? 3.55; let goal = V(live && (!this.tr || this.plan?.done) ? clamp((this.lastX || 0) * .16, -.35, .35) : 0, 0, s * (live ? near : 3.3)); if (this.post) goal.copy(this.post);
    if (live && this.tr && now >= this.think && !this.plan && !this.leave) { this.plan = this.choose(now); if (!this.plan) this.leave = true; }
    else if (live && this.plan && !this.plan.done && me.state === 'ready' && this.plan.P.y < 2.1 && now > (this.again || 0)) { /* there sooner than he thought: nobody stands and lets it fall past him to his waist, he takes it higher */
      this.again = now + .1; const L = this.leave, N = this.vain, w = this.why, q = this.choose(now); this.leave = L; this.vain = N; if (q && q.P.y > Math.max(1.8, this.plan.P.y + .25) && q.slack > .03 && this.t0 + q.t - now > .4) this.plan = q; else this.why = w;
    }
    if (!live || !this.tr) this.leave = false; if (live && this.leave && this.vain && this.tr && this.t0 + this.tr.time - now > .22) goal = this.vain.at; /* too late for it he runs all the same, and gives it up just before it lands */
    const p = this.plan;
    if (p) {
      const left = this.t0 + p.t - now; if (!p.done || left > 0) goal = p.at; /* once it is hit one goes on to where one waits */ I.target = p.P; me.fixedSide = p.sd; if (me.state === 'ready') me.side = p.sd;
      if (p.up && !p.off && left < .4 && !me.walk.action) { p.off = true; I.jump = true; } if (!p.up && !p.done && left > .16 && left < .6) me.stretch(p.P, left);
      if (!p.fore && !p.done && left < (p.P.y > 1.6 ? .94 : .74)) { p.fore = true; this.rush = clamp((.38 - left) / .22, 0, 1); p.shot = this.shot(p.P, p.shot, p.up); I.force = clamp(demand(p.vin, p.shot.vout).v / 26, .1, 1); } /* the body turns to the shuttle a moment before the arm goes back, and how depends on what he means to play */
      if (me.state === 'wind' && !p.done) this.reach(p, now); if (me.state === 'wind' && !p.done && !p.up && (p.P.y > 1.6 || !me.sought?.K.deep) && me.spotAt && me.clock - me.soughtAt < .12 && me.walk.action?.kind !== 'stroke') { /* he knows by now which stroke it will be: not a place under the shuttle but the one where that stroke has its feet */
        const h = me.spotAt, o = p.at.clone(); if (h.distanceTo(o) < .36 /* further off it is another stroke he only toys with */ && s * h.z > .5) { p.at = o.lerp(h, 1 - Math.exp(-dt * 10)); p.spot = p.at.clone(); goal = p.at; } }
      this.left = left; if (left < (p.P.y > 1.6 ? .86 : .66) && me.state !== 'wind' && me.state !== 'swing' && !p.done) { this.rush = clamp((.38 - left) / .22, 0, 1); p.shot = this.shot(p.P, p.shot, p.up); const D = demand(p.vin, p.shot.vout); I.force = clamp(D.v / 26, .1, 1); /* he knows what he is going to play when he begins to draw back */ me.press(); }
      if (me.state === 'wind' && left < .19 && !p.done) {
        this.rush = clamp((.38 - left - me.hold) / .22, 0, 1); p.shot = this.shot(p.P, p.shot, p.up); const vt = p.shot.vout.clone(); vt.x += this.n() * this.lv.aim * .9; vt.y += this.n() * this.lv.aim * .7; const D = demand(p.vin, vt), v = clamp(D.v * 1.05 - me.walk.vel.dot(D.n), 1.2, Math.min(mix(99, 12, this.weak || 0), 36 * this.lv.power + 4));
        if (this.weak > .55) { me.cancel(); p.done = true; this.beaten = (this.beaten || 0) + 1; return; } this.lastShot = p.shot.name; this.lastX = p.shot.x; this.eta = now + left + .78 * (p.shot.T ?? 1.2); /* about then the other will play it */ me.release({ n: D.n, v }, Math.max(.1, left + this.lv.time * this.n()), clamp(v / 26, .1, 1)); p.done = true;
      }
      if (left < -.18) { this.plan = null; this.tr = null; me.fixedSide = 0; }
    } else if (me.state !== 'swing') { me.fixedSide = 0; I.target = V(me.pos.x, 1.32, me.pos.z).addScaledVector(SW.facing(this.net).f, .62).addScaledVector(SW.facing(this.net).r, .12); }
    if (this.home) goal = this.home; const d = goal.clone().sub(me.pos).setY(0), l = d.length();
    this.stays = !p && !this.home && goal !== this.vain?.at && (this.stays ? l < .55 : l < .3 && me.walk.vel.length() < .6); /* within a step of his place he has arrived: the small steps of waiting do the rest */ if (l > .06 && !this.stays && !(this.home && me.state !== 'ready' && me.state !== 'recover')) { const k = clamp(l * 3.4, 0, 1); I.mx = d.x / l * k; I.mz = d.z / l * k; I.to = goal; if (p && !p.done && !this.home) { const left = this.t0 + p.t - now, back = 1 - .1 * smooth(.6, 1.5, Math.abs(Math.atan2(I.mx, I.mz * -s))), K5 = me.state === 'wind' ? me.sought?.K : null, high = p.P.y > 1.6 || !!K5 && !K5.deep, a5 = K5?.brisk ?? .45, on5 = (me.walk.vel.x * d.x + me.walk.vel.z * d.z) / l, l5 = Math.max(0, l - .18 * Math.max(0, on5)), t5 = Math.max(.05, left - .18), need = high ? (t5 > .6 ? (l5 - .4 * a5) / (t5 - .4) : 3 * l5 / t5 - 2 * a5) / back /* an even run, and over the last six tenths of a second it dies away to the pace the stroke itself has: he sees a moment ahead, legs do not answer at once */ : Math.max(0, (p.spot ? p.spot.distanceTo(me.pos) : l) - (p.P.y < 1.3 ? .55 : .15)) / Math.max(.2, left - .16) / back / .92; I.speed = clamp((high ? 1.08 : 1.22) * need, high ? (left < .8 ? .7 : 1.5) : .8 * this.lv.speed, 4.6); /* to a high one the run dies away as he gets there: whoever is there far too early stands, and has to start again */ } /* as fast as the shuttle asks from the first step: nobody trots along and then flies the last two metres */ if (!p && !this.home && goal !== this.vain?.at) { const D = this.other.input.due, T = Math.max(.25, (D && D.t > 0 && D.t < 3 ? D.t : (this.eta ?? now) - now) - .3); I.speed = clamp(1.2 * l / T, .6 * this.lv.speed, .95 * this.lv.speed); { const c = (D && D.t > 0 && D.t < 3 ? D.t : (this.eta ?? now) - now); I.speed *= live && this.tr && now < this.think ? .3 /* it is hit: down on both feet, and he looks where it goes */ : live ? 1 : .62 + .38 * smooth(.1, .36, c); } /* the run home breaks as the other hits, wherever he is */ if (me.ret?.flat && me.ret.t < .3) I.speed *= .05; /* after a flat stroke he stays down on wide feet: the next one may come back at once */ I.soft = true; } /* back to where one waits one goes in one run that ends as the other hits: with more time the whole of it is slower, he does not stop half way and creep on */ }
    this.lets(now, live);
  }
}
