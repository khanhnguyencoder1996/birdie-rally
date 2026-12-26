// What makes a good thing feel good: the full hit, the end of a rally, the count of a long one, the card at the end. It watches the game and answers; without it the game is played just the same.
import { clamp, mix, smooth, at, inCourt, SIDE, HALF } from './flight.js';
import * as A from './audio.js';
import * as Cheer from './cheer.js';
const $ = (i) => document.getElementById(i), ease = (x, g, k, dt) => x + (g - x) * (1 - Math.exp(-k * dt)), kmh = (h) => h.out.length() * 3.6;
/** From here on a smash is a hard one that is called out, and a full one, in km/h: his own (an arm at its fullest gives about 200, with a jump 235), and the opponent's, who hits less hard. */
const HARD = [172, 112], FULL = [235, 190], FROM = [125, 82]; /* where it begins to be felt at all */
const CSS = `#speed{display:flex;align-items:baseline;gap:.5rem;margin-top:.1rem;font-size:4.2rem;line-height:1;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 .1rem 1.1rem #0a2a21b0;opacity:0;transition:opacity .28s}#speed.on{opacity:1;transition:opacity .04s;animation:speed .22s cubic-bezier(.2,.9,.3,1)}#speed small{font-size:1.5rem;font-weight:700;letter-spacing:0}#speed.on~*,#slot:has(#speed.on)>:not(#speed){visibility:hidden}@keyframes speed{from{transform:scale(1.22)}}
#count{display:flex;align-items:center;gap:.4rem;height:2.3rem;padding:0 .9rem;background:var(--ink);font-size:1.16rem;font-weight:700;font-variant-numeric:tabular-nums;opacity:0;transition:opacity .2s}#count svg{width:1.05rem;height:1.05rem}.live #count.on{opacity:1}#slot:has(#msg.on,#hint.on) #count{opacity:0}#count.pop b{animation:pop .2s ease-out}@keyframes pop{from{transform:scale(1.35)}}`;
export class Juice {
  /** o: { S, opt, save, game, user, other, bot, tally(), msg, cam, trail, pilot(), crowd } */
  constructor(o) {
    Object.assign(this, o); this.stop = this.glow = this.jolt = 0; this.k = 1; this.row = [0, 0]; this.t = 0;
    this.cheer = Cheer; Cheer.prepare(); this.opt.crowd ??= .5; this.opt.best ??= 0;
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
    const el = (id, tag = 'div') => { const e = document.createElement(tag); e.id = id; $('msg').after(e); return e; }; this.speed = el('speed'); this.count = el('count');
    this.count.innerHTML = '<svg class="i"><use href="#bird"/></svg><b></b>'; const r = $('o-crowd'); r.value = this.opt.crowd; r.oninput = () => { this.opt.crowd = +r.value; Cheer.volume(this.opt.crowd); this.save(); };
    Cheer.volume(this.opt.crowd);
  }
  /** A new match, or practice: nothing of the old one is carried over. */
  fresh() { this.row = [0, 0]; }
  /** Overhead and down, the way a smash goes. */
  static smashes(h) { return h.kind === 'string' && h.pos.y > 1.85 && h.out.y < -.06 * h.out.length(); }
  hit(i, h, tr) {
    const v = kmh(h), sm = Juice.smashes(h), mine = i === 0, f = sm ? smooth(FROM[mine ? 0 : 1], FULL[mine ? 0 : 1], v) : 0, live = !this.game.drill, n = this.game.count;
    if (f > 0) { // it begins softly, well below the speed that is called out
      const w = mine ? 1 : .55, X = this.heard(h.pos, mine ? .8 : 0); Cheer.smash(f, X, w); this.jolt = Math.max(this.jolt, (.16 + .84 * f) * w * this.opt.shake); if (!this.opt.slow) this.stop = Math.max(this.stop, mix(.014, .06, f) * (mine ? 1 : .55)); this.glow = Math.max(this.glow, (.2 + .8 * f) * (mine ? 1 : .7));
    }
    if (mine && !this.pilot()) {
      if (sm && v >= HARD[0]) { const old = this.opt.best, best = v > old + 1; if (best) { this.opt.best = Math.round(v); this.save(); } this.say(v, best && old > 0); }
      const good = tr.end === 'floor' && tr.p.z < 0 && inCourt(tr.p, -1);
      if (this.user.walk.action?.kind === 'dive' && good) { this.dived = n; this.msg('Cứu cầu!', 1.1); Cheer.oh(.8, .12); this.crowd?.stir(.7); }
    }
    if (live) { if (n >= 8 && !this.pilot()) { const c = this.count; c.lastChild.textContent = n; c.classList.add('on'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } this.tense(n); }
    this.sure = false; this.dice = performance.now() * .7919 % 1; /* not from the game's own stream */
  }
  /** The hall leans in as the rally gets longer. */
  tense(n) { const v = smooth(3, 24, n); Cheer.murmur(mix(.34, 1, v)); if (this.crowd) this.crowd.tense = v; }
  say(v, best) { const e = this.speed; e.innerHTML = `${Math.round(v)}<small>km/h${best ? ', kỷ lục!' : ''}</small>`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); this.saidAt = performance.now() + (best ? 1700 : 1050); }
  heard(X, d = 0) { const c = this.cam, dx = X.x - c.position.x, dz = X.z - c.position.z, D = Math.hypot(dx, X.y - c.position.y, dz) || 1, y = c.rotation.y; return { dist: d || Math.max(.6, D), pan: (dx * Math.cos(y) - dz * Math.sin(y)) / D * .75 }; }
  /** Whether nobody gets to it any more: his own winners always, the opponent's now and then, and only when it is really past him. */
  lost(left) {
    const g = this.game, b = g.bird, tr = b.tr, i = g.last === 0 ? 1 : 0, s = i ? -1 : 1, all = this.men.filter((q, k) => (k & 1) === i), box = g.count === 1 ? s * g.court() : null; if (s * tr.p.z < 0 || !inCourt(tr.p, s, box)) return false;
    if (i === 0 && this.dice > (g.brink ? .8 : g.count > 9 ? .6 : .3)) return false;
    const e = g.t - b.t0; return all.every((p) => this.gone(p, i, e, left, tr)); }
  /** That one of them does not get to it any more. */
  gone(p, i, e, left, tr) {
    const g = this.game, m = this.minds(this.men.indexOf(p)), q = m?.plan; if (m) { if (q && !(q.done && g.t > m.t0 + q.t + .04) || g.t < m.think) return false; } else if (p.state === 'wind' || p.state === 'swing' && p.t < p.meet + .05 || p.walk.action?.kind === 'dive') return false;
    let near = 9; for (let t = 0; t <= left; t += .06) { const q = at(tr, e + t); near = Math.min(near, Math.hypot(q.x - p.pos.x - p.walk.vel.x * Math.min(t, .3), q.z - p.pos.z - p.walk.vel.z * Math.min(t, .3)) + .5 * Math.max(0, q.y - 2.4)); }
    return near > (i ? 1.15 : 2.5) || p.state === 'recover' && near > .9;
  }
  /** The game's clock: it holds its breath for a full hit, and runs at half speed for the last moment of a shuttle nobody reaches. Sounds go on. */
  pace(dt) {
    const g = this.game, b = g.bird; if (this.pilot() && !this.show) return 1; if (this.stop > 0) { this.stop -= dt; return .05; }
    let w = 1; if (g.flying && !g.drill && g.last !== null && !b.fell && !b.served && b.tr.end === 'floor') { const left = b.tr.time - (g.t - b.t0); if (left < .42 && left > 0) { this.sure ||= this.lost(left); if (this.sure) w = .48; } }
    { const u = this.user; if (u.state === 'dive' && u.dv && u.t < u.dv.T + .05) w = Math.min(w, .7); } /* he flies: one sees whether it comes off */ return this.k = ease(this.k, w, w < this.k ? 24 : 10, dt);
  }
  /** What the end of this rally was, in a few words; null for an ordinary one. [text, seconds] */
  line(w, why, n) {
    const g = this.game, p = g.bird?.p || { x: 0, z: 0 }, won = w === 0, r = this.row[0], X = SIDE - Math.abs(p.x), Z = HALF - Math.abs(p.z), cm = Math.round(-Math.min(X, Z) * 100); if (g.over || g.break) return null;
    if (why === 'in' && n > 1 && Math.min(X, Z) < .05) return ['Sát vạch!', 2];
    if (won && this.dived && n - this.dived <= 2 && why === 'in') return ['Cứu cầu ghi điểm!', 2.2];
    if (n >= 10) return [`Loạt cầu ${n} chạm`, 2.2];
    if (won && r >= 3 && r % 2) return [`${r} điểm liền!`, 2];
    if (why === 'out' && cm > 0 && cm <= 8 && n > 1) return [`Ra ngoài ${cm} cm`, 2];
    return null;
  }
  point(w, why, n) {
    const g = this.game, s = g.score, p = g.bird?.p || { x: 0, z: 0 }, won = w === 0; this.row[w]++; this.row[1 - w] = 0;
    this.k = 1; this.sure = false; this.offAt = performance.now() + 1300; if (this.saidAt) this.saidAt = performance.now() + 120; /* one thing to read at a time */ const near = why === 'out' && Math.min(SIDE - Math.abs(p.x), HALF - Math.abs(p.z)) > -.1, said = this.pilot() ? null : this.line(w, why, n);
    // how much there was to clap for: a won rally more than a fault, a long one more than a short one
    const v = clamp((why === 'in' ? .42 : .14) + .036 * Math.min(n, 18) + (this.dived ? .2 : 0) + (g.break ? .2 : 0) + (g.brink ? .06 : 0) - (n < 3 ? .12 : 0), .08, 1) * (won ? 1 : .74), full = g.over ? 1 : v, secs = g.over ? 6.5 : mix(1.1, 3.4, v), d = why === 'in' ? .42 : .6;
    Cheer.murmur(.1); this.talkAt = performance.now() + 1700; if (near || why === 'net' && n >= 8) { Cheer.oh(near ? .75 : .5, .1); this.crowd?.stir(.5); } Cheer.applaud(full, secs, d); this.crowd?.clap(full, secs, d + .1); if (g.over) { Cheer.cheer(won ? 1 : .6, d); this.crowd?.rise(won ? 1 : .42, 6, d); } else if (v > .82) { Cheer.cheer(.55, d); }
    this.dived = null; return said;
  }
  /** The next service: the hall goes quiet for it. */
  serve() { this.dived = null; this.talkAt = 0; Cheer.hush(); Cheer.murmur(this.game.brink ? .26 : .16); if (this.crowd) this.crowd.tense = this.game.brink ? .5 : 0; this.count.classList.remove('on'); }
  /** After the view has been set: the short jolt of a full hit, for the picture alone (the pointer's line is worked out before it), in real time, for the game's clock may be holding its breath. */
  frame(dt) {
    this.t += dt; const now = performance.now(), c = this.cam; if (this.saidAt && now > this.saidAt) { this.saidAt = 0; this.speed.classList.remove('on'); } if (this.offAt && now > this.offAt) { this.offAt = 0; this.count.classList.remove('on'); } if (this.talkAt && now > this.talkAt) { this.talkAt = 0; Cheer.murmur(.5); }
    if (this.jolt > .004 && !this.S.paused) { const a = this.jolt, t = this.t; c.fov *= 1 - .030 * a; c.updateProjectionMatrix(); c.rotation.x += .0080 * a * Math.sin(t * 118); c.rotation.z += .0060 * a * Math.sin(t * 97 + 1); c.rotation.y += .0036 * a * Math.sin(t * 131 + 2); c.updateMatrixWorld(true); this.jolt *= Math.exp(-dt * 15); } else this.jolt = 0;
    const m = this.trail.m.material; this.glow = Math.max(0, this.glow - dt * 1.15); m.opacity = 1 + .85 * this.glow; m.color.setScalar(1 + 1.5 * this.glow);
    Cheer.step(this.S.paused); this.crowd?.step(dt, this.game, this.shuttle);
  }
}
