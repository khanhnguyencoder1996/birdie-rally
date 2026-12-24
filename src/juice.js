// What makes a good thing feel good: the full hit, the end of a rally, the count of a long one, the card at the end. It watches the game and answers; without it the game is played just the same.
import { clamp, mix, smooth, at, inCourt, SIDE, HALF } from './flight.js';
import * as A from './audio.js';
import * as Cheer from './cheer.js';
const $ = (i) => document.getElementById(i), ease = (x, g, k, dt) => x + (g - x) * (1 - Math.exp(-k * dt)), kmh = (h) => h.out.length() * 3.6;
/** From here on a smash is a hard one that is called out, and a full one, in km/h: his own (an arm at its fullest gives about 200, with a jump 235), and the opponent's, who hits less hard. */
const HARD = [172, 112], FULL = [235, 190], FROM = [125, 82]; /* where it begins to be felt at all */
const CSS = `#speed{position:fixed;top:118px;padding:5px 20px 7px;border-radius:5px;background:#0b0f1194;left:50%;transform:translateX(-50%) scale(1);text-align:center;font-size:44px;line-height:1.05;font-weight:700;letter-spacing:-.01em;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 1px 8px #0009;opacity:0;transition:opacity .28s;pointer-events:none}#speed.on{opacity:1;transition:opacity .04s;animation:speed .22s cubic-bezier(.2,.9,.3,1)}#speed small{font-size:22px;font-weight:600}#speed em{display:block;font-style:normal;font-size:19px;line-height:1.35;font-weight:650;letter-spacing:0;color:#e9ff70}@keyframes speed{from{transform:translateX(-50%) scale(1.22)}}
#count{position:fixed;top:18px;left:calc(50% + 132px);height:43px;display:flex;align-items:center;padding:0 13px;border-radius:4px;background:#0b0f1180;font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;color:#dfe6df;white-space:nowrap;opacity:0;transition:opacity .35s;pointer-events:none}.live #count.on{opacity:.92}#count.pop{animation:pop .2s ease-out}@keyframes pop{from{color:#e9ff70;transform:scale(1.09)}}
#end #praise{margin:-6px 0 16px;color:#e9ff70;font-weight:600;font-size:17px;line-height:1.35;max-width:none}`;
export class Juice {
  /** o: { S, opt, save, game, user, other, bot, tally(), msg, cam, trail, pilot(), crowd } */
  constructor(o) {
    Object.assign(this, o); this.stop = this.glow = this.jolt = 0; this.k = 1; this.row = [0, 0]; this.behind = [0, 0]; this.low = [0, 0]; this.dives = 0; this.t = 0;
    this.cheer = Cheer; Cheer.prepare(); this.opt.crowd ??= .5; this.opt.best ??= 0;
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
    const el = (id, tag = 'div') => { const e = document.createElement(tag); e.id = id; $('msg').after(e); return e; }; this.speed = el('speed'); this.count = el('count');
    const p = document.createElement('p'); p.id = 'praise'; $('sets').after(p); this.praise = p;
    // the slider stands with the other sounds; put in here so that the page itself stays as it is
    const L = document.createElement('label'), r = document.createElement('input'); Object.assign(r, { id: 'o-crowd', type: 'range', min: 0, max: 1, step: .05 }); r.value = this.opt.crowd; L.append('Khán giả', r); $('o-steps').closest('label').after(L); r.oninput = () => { this.opt.crowd = +r.value; Cheer.volume(this.opt.crowd); this.save(); };
    Cheer.volume(this.opt.crowd);
  }
  /** A new match, or practice: nothing of the old one is carried over. */
  fresh() { this.row = [0, 0]; this.behind = [0, 0]; this.low = [0, 0]; this.dives = 0; this.smash = 0; this.up = false; }
  /** Overhead and down, the way a smash goes. */
  static smashes(h) { return h.kind === 'string' && h.pos.y > 1.85 && h.out.y < -.06 * h.out.length(); }
  hit(i, h, tr) {
    const v = kmh(h), sm = Juice.smashes(h), f = sm ? smooth(FROM[i], FULL[i], v) : 0, mine = i === 0, live = !this.game.drill, n = this.game.count;
    if (f > 0) { // it begins softly, well below the speed that is called out
      const w = mine ? 1 : .55, X = this.heard(h.pos, mine ? .8 : 0); Cheer.smash(f, X, w); this.jolt = Math.max(this.jolt, (.16 + .84 * f) * w * this.opt.shake); if (!this.opt.slow) this.stop = Math.max(this.stop, mix(.014, .06, f) * (mine ? 1 : .55)); this.glow = Math.max(this.glow, (.2 + .8 * f) * (mine ? 1 : .7));
    }
    if (mine && !this.pilot()) {
      if (sm && v >= HARD[0]) { this.smash = Math.max(this.smash || 0, v); const old = this.opt.best, best = v > old + 1; if (best) { this.opt.best = Math.round(v); this.save(); } this.say(v, best && old > 0); }
      const good = tr.end === 'floor' && tr.p.z < 0 && inCourt(tr.p, -1);
      if (this.user.walk.action?.kind === 'dive' && good) { this.dives++; this.dived = n; this.msg('Cứu cầu!', 1.1); Cheer.oh(.8, .12); this.crowd?.stir(.7); }
    }
    if (live) { if (n >= 8 && !this.pilot()) { const c = this.count; c.textContent = n + ' chạm'; if (n === 8 || !this.offered) { this.offered = 1; c.style.left = Math.round($('score').getBoundingClientRect().right + 6) + 'px'; } c.classList.add('on'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } this.tense(n); }
    this.sure = false; this.dice = performance.now() * .7919 % 1; /* not from the game's own stream */
  }
  /** The hall leans in as the rally gets longer. */
  tense(n) { const v = smooth(3, 24, n); Cheer.murmur(mix(.34, 1, v)); if (this.crowd) this.crowd.tense = v; }
  say(v, best) { const e = this.speed; e.innerHTML = `Đập ${Math.round(v)} <small>km/h</small>${best ? '<em>Kỷ lục mới!</em>' : ''}`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); this.saidAt = performance.now() + (best ? 1700 : 1050); }
  heard(X, d = 0) { const c = this.cam, dx = X.x - c.position.x, dz = X.z - c.position.z, D = Math.hypot(dx, X.y - c.position.y, dz) || 1, y = c.rotation.y; return { dist: d || Math.max(.6, D), pan: (dx * Math.cos(y) - dz * Math.sin(y)) / D * .75 }; }
  /** Whether nobody gets to it any more: his own winners always, the opponent's now and then, and only when it is really past him. */
  lost(left) {
    const g = this.game, b = g.bird, tr = b.tr, i = g.last === 0 ? 1 : 0, p = i ? this.other : this.user, s = i ? -1 : 1, box = g.count === 1 ? s * g.court() : null; if (s * tr.p.z < 0 || !inCourt(tr.p, s, box)) return false;
    if (i === 0 && this.dice > (g.brink ? .8 : g.count > 9 ? .6 : .3)) return false;
    if (i === 1) { const q = this.bot.plan; if (q && !(q.done && g.t > this.bot.t0 + q.t + .04) || g.t < this.bot.think) return false; } else if (p.state === 'wind' || p.state === 'swing' && p.t < p.meet + .05 || p.walk.action?.kind === 'dive') return false;
    const e = g.t - b.t0; let near = 9; for (let t = 0; t <= left; t += .06) { const q = at(tr, e + t); near = Math.min(near, Math.hypot(q.x - p.pos.x - p.walk.vel.x * Math.min(t, .3), q.z - p.pos.z - p.walk.vel.z * Math.min(t, .3)) + .5 * Math.max(0, q.y - 2.4)); }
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
    if (why === 'in' && n > 1 && Math.min(X, Z) < .05) return [won ? 'Sát vạch! Điểm cho bạn' : 'Sát vạch! Minh ăn điểm', 2];
    if (won && this.dived && n - this.dived <= 2 && why === 'in') return ['Cứu cầu, rồi ăn điểm!', 2.2];
    if (n >= 10) return [won ? `Điểm sau ${n} chạm!` : `Loạt ${n} chạm, tiếc quá!`, 2.2];
    if (won && r >= 3 && r % 2) return [`${r} điểm liền!`, 2];
    if (why === 'out' && cm > 0 && cm <= 8 && n > 1) return [won ? `Minh đánh ra ngoài ${cm} cm` : `Ra ngoài có ${cm} cm, tiếc quá!`, 2];
    return null;
  }
  point(w, why, n) {
    const g = this.game, s = g.score, p = g.bird?.p || { x: 0, z: 0 }, won = w === 0; this.row[w]++; this.row[1 - w] = 0; const z = (g.break || g.over) && g.past.at(-1) || s; for (const i of [0, 1]) this.low[i] = Math.max(this.low[i], z[1 - i] - z[i]); if (g.break || g.over) { const i = z[0] > z[1] ? 0 : 1; this.behind[i] = Math.max(this.behind[i], this.low[i]); this.low = [0, 0]; } /* a comeback is one that ended in the set */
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
  /** The card: how hard, how long, how brave, and one line of praise that the numbers bear out. */
  card() {
    const T = this.tally(), g = this.game, w = g.sets[0] > g.sets[1], f = Math.round(this.smash || 0), s = $('stats').querySelector('tbody') || $('stats'); if (this.dives) s.insertAdjacentHTML('beforeend', `<tr><td>Bay người cứu cầu</td><td>${this.dives} lần</td><td></td></tr>`);
    const last = g.past.at(-1) || [0, 0], gap = Math.abs(last[0] - last[1]), L = [], own = T.gave[0], put = (v, t) => L.push([v, t]);
    if (w && this.behind[0] >= 4) put(9 + this.behind[0], `Lội ngược dòng khi bị dẫn ${this.behind[0]} điểm. Bản lĩnh!`); if (this.dives >= 2) put(8 + this.dives, `${this.dives} lần bay người cứu cầu: không quả nào là quá xa.`);
    if (T.long >= 16) put(4 + T.long / 3, `Loạt cầu ${T.long} chạm: không ai chịu buông.`); if (f >= 240) put(9.5, `Cú đập ${f} km/h: nhanh gấp đôi xe chạy trên cao tốc.`); else if (f >= 205) put(7.5, `Cú đập ${f} km/h: đứng xem cũng thấy nặng tay.`);
    if (w && T.n >= 8 && own <= T.n * .16) put(8.2, own ? `Cả trận chỉ hỏng ${own} quả: chắc tay lắm.` : 'Cả trận không tự đánh hỏng quả nào!'); if (w && T.won[0] >= 6) put(6, `${T.won[0]} điểm ăn trực tiếp: Minh không kịp đỡ.`);
    if (!w && gap <= 3) put(7, 'Thua sát nút. Ván sau là gỡ được.'); if (!w && T.won[0] >= 4) put(5, `Bạn vẫn có ${T.won[0]} cú ăn điểm trực tiếp. Giữ lấy những cú đó.`); put(1, w ? 'Một trận đẹp. Làm thêm trận nữa chứ?' : T.long >= 8 ? `Loạt dài nhất ${T.long} chạm: chân tay đã vào nhịp rồi.` : 'Khởi động xong rồi, trận sau mới là thật.');
    L.sort((a, b) => b[0] - a[0]); this.praise.textContent = L[0][1];
  }
}
