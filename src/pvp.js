// Two people, one match, each in his own game: he is the near player for himself, the friend stands at the far end. Over the line go the pose his
// own screen shows and what he has done (services, hits, how a rally ended). Everything that comes in is mirrored: x, z -> -x, -z, half a turn about the upright.
import * as T from 'three';
import { clamp, mix, smooth, at, trace, CORK } from './flight.js';
import { Match } from './match.js';
import * as DV from './dive.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), $ = (i) => document.getElementById(i), none = () => {}, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), r5 = (v) => Math.round(v * 1e5) / 1e5;
const J = 24, STATE = ['ready', 'recover', 'wind', 'swing', 'dive'], KIND = ['', 'stroke', 'act', 'jump', 'lunge', 'dive', 'plant', 'brake'], HOW = ['string', 'frame', 'shaft'];
/** The share of its true pace a shuttle on its way to the friend never falls under. */
const LOW = .22;

// ---- what goes over the line
/** A turn in six bytes: the largest of its four parts is left out, the others have fifteen bits each. */
const M15 = 32767, R2 = Math.SQRT1_2;
function putQ(D, o, x, y, z, w) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), aw = Math.abs(w); let m = 3, l = aw, a = x, b = y, c = z; if (ax > l) { m = 0; l = ax; } if (ay > l) { m = 1; l = ay; } if (az > l) m = 2;
  const s = (m === 0 ? x : m === 1 ? y : m === 2 ? z : w) < 0 ? -1 : 1; if (m === 0) { a = y; b = z; c = w; } else if (m === 1) { b = z; c = w; } else if (m === 2) c = w;
  const f = (v) => clamp(Math.round((v * s / R2 * .5 + .5) * M15), 0, M15); D.setUint16(o, f(a) | (m & 2) << 14, true); D.setUint16(o + 2, f(b) | (m & 1) << 15, true); D.setUint16(o + 4, f(c), true);
}
function getQ(D, o, q, i) {
  const A = D.getUint16(o, true), B = D.getUint16(o + 2, true), f = (v) => (v / M15 * 2 - 1) * R2, a = f(A & M15), b = f(B & M15), c = f(D.getUint16(o + 4, true) & M15), m = A >> 15 << 1 | B >> 15, d = Math.sqrt(Math.max(0, 1 - a * a - b * b - c * c));
  q[i] = m === 0 ? d : a; q[i + 1] = m === 1 ? d : m === 0 ? a : b; q[i + 2] = m === 2 ? d : m === 3 ? c : b; q[i + 3] = m === 3 ? d : c;
}
/** A cast: a head, one or more stills of the body (each with its age), and what has been told and not yet confirmed, as text. */
const MAGIC = 0x5b, HEAD = 34, BODY = 192, MOST = 1100, enc = new TextEncoder(), dec = new TextDecoder();
/** The body as its own Actor has just written it. */
function still(D, me, u, o) {
  const X = me.X[0], q0 = me.W[0], g = me.life.g || {}, B = u.walk.action, dv = u.dv; let p = 2; const u8 = (v) => D.setUint8(p++, clamp(Math.round(v), 0, 255)), i16 = (v) => { D.setInt16(p, clamp(Math.round(v), -32767, 32767), true); p += 2; };
  for (const v of [X.x, X.y, X.z]) { D.setFloat32(p, v, true); p += 4; } putQ(D, p, q0.x, q0.y, q0.z, q0.w); p += 6; for (let j = 1; j < J; j++) { const q = me.L[j]; putQ(D, p, q.x, q.y, q.z, q.w); p += 6; }
  i16(u.walk.vel.x * 1000); i16(u.walk.vel.z * 1000);
  u8(Math.max(0, STATE.indexOf(u.state)) | (u.walk.con[0] > 0 ? 8 : 0) | (u.walk.con[1] > 0 ? 16 : 0) | (o.stand ? 32 : 0) | (u.fetching ? 64 : 0) | (u.fetch !== undefined ? 128 : 0));
  u8(Math.max(0, KIND.indexOf(B?.kind || '')) | (u.serveAs === 'fs' ? 16 : u.serveAs === 'bs' ? 32 : 0) | (dv?.landed ? 64 : 0) | (o.hand ? 128 : 0));
  i16(u.state === 'swing' || u.state === 'dive' ? (u.meet - u.t) * 1000 : 32767); i16(u.t * 1000); u8((u.p || 0) * 255);
  i16(wrap(g.ey || 0) * 1e4); i16((g.ep || 0) * 1e4); u8((g.w || 0) * 255); u8((me.pinchW || 0) * 255); i16(wrap((u.twirl8?.a || 0) + (me.grip || 0)) * 1e4); u8(me.life.tight * 255); u8(me.life.back * 255); u8(me.life.air * 120 + 60); u8(me.life.effort * 255); u8((dv?.v1 || 0) * 20);
  const h = o.hand || X; i16((h.x - X.x) * 5000); i16((h.y - X.y) * 5000); i16((h.z - X.z) * 5000); i16(o.due === null ? 32767 : o.due * 1000); u8(o.c & 255);
}
/** The same, read and mirrored. */
function unstill(D, p, s) {
  const S = { s: s - D.getUint16(p, true) * 1e-4, q: new Float32Array(J * 4) }, u8 = () => D.getUint8(p++), i16 = () => { const v = D.getInt16(p, true); p += 2; return v; }; p += 2;
  S.x = -D.getFloat32(p, true); S.y = D.getFloat32(p + 4, true); S.z = -D.getFloat32(p + 8, true); p += 12; for (let j = 0; j < J; j++) { getQ(D, p, S.q, j * 4); p += 6; }
  { const q = S.q, x = q[0], y = q[1], z = q[2], w = q[3]; q[0] = z; q[1] = w; q[2] = -x; q[3] = -y; } // half a turn about the upright, before all else
  S.vx = -i16() / 1000; S.vz = -i16() / 1000; const a = u8(), b = u8(); S.state = STATE[a & 7] || 'ready'; S.con = [a & 8 ? 1 : 0, a & 16 ? 1 : 0]; S.stand = !!(a & 32); S.fetching = !!(a & 64); S.fetch = !!(a & 128); S.kind = KIND[b & 15] || ''; S.serveAs = b & 16 ? 'fs' : b & 32 ? 'bs' : null; S.landed = !!(b & 64); const hand = b & 128;
  { const l = i16(); S.left = l === 32767 ? null : l / 1000; } S.t = i16() / 1000; S.p = u8() / 255; S.ey = wrap(i16() / 1e4 + Math.PI); S.ep = i16() / 1e4; S.w = u8() / 255; S.pinch = u8() / 255; S.twirl = i16() / 1e4; S.tight = u8() / 255; S.back = u8() / 255; S.air = (u8() - 60) / 120; S.effort = u8() / 255; S.v1 = u8() / 20;
  const hx = i16() / 5000, hy = i16() / 5000, hz = i16() / 5000; S.hand = hand ? { x: S.x - hx, y: S.y + hy, z: S.z - hz } : null; { const d = i16(); S.due = d === 32767 ? null : d / 1000; } S.c = u8(); return S;
}

/** The moment at which the flight tr, told anew, is at P (somewhere after the moment e). */
function when(tr, P, e) { const L = tr.path; let m = 1e9, t = e; for (let i = 1; i < L.length; i++) { const a = L[i - 1], c = L[i]; if (c.t < e - .02) continue; const x = c.x - a.x, y = c.y - a.y, z = c.z - a.z, u = clamp(((P.x - a.x) * x + (P.y - a.y) * y + (P.z - a.z) * z) / Math.max(1e-12, x * x + y * y + z * z), 0, 1), d = Math.hypot(P.x - a.x - x * u, P.y - a.y - y * u, P.z - a.z - z * u); if (d < m) { m = d; t = a.t + (c.t - a.t) * u; } } return t; }
/** How far the still b is from the straight way between a and c: the furthest of hands, feet, head and strings. */
function between(a, b, c) { const u = (b.s - a.s) / Math.max(1e-6, c.s - a.s); let m = 0; for (let i = 0; i + 2 < b.x.length; i += 3) m = Math.max(m, Math.hypot(b.x[i] - mix(a.x[i], c.x[i], u), b.x[i + 1] - mix(a.x[i + 1], c.x[i + 1], u), b.x[i + 2] - mix(a.x[i + 2], c.x[i + 2], u))); return m; }

export class Duel {
  /** env() gives what the game has, looked up when a match begins. */
  constructor(env) { this.env = env; this.on = false; this.note = null; }
  /** Both are in the room. link: a Link (net.js); name: one's own; foe: the friend's; target, sets: the host's choice counts. */
  start(link, { name = '', foe = '', target = 11, sets = 1, quiet = false } = {}) {
    if (this.on) this.stop('again');
    const E = this.E = this.env(), { S, game, user, other, bot, manner, gaze } = E; this.link = link; this.on = true; this.quiet = this.steady = quiet; this.name = String(name || ''); this.foe = String(foe || 'Đối thủ'); this.board = [this.name || 'Bạn', this.foe].map((s) => s.toUpperCase()); this.rules = { target: +target || 11, need: +sets > 1 ? 2 : 1 }; this.me = Math.floor(Math.random() * 1e9) + 1; this.you = 0; this.id = 0; this.n = 0; if (this.memo?.mate !== link.mate?.pid) this.memo = null; /* somebody else has come */ if (!this.memo) this.first = undefined; this.fresh(); this.wall = performance.now(); this.beat9 = 1 / 60; this.told = -9;
    // the line: what is meant for the match is taken here, everything else goes where it went before
    const L = link.on; if (L && typeof L === 'object') { const text = L.text, bytes = L.bytes; this.tied = { L, text, bytes }; L.text = (o, ...r) => this.text(o) || text?.call(L, o, ...r); L.bytes = (b, ...r) => this.bytes(b) || bytes?.call(L, b, ...r); }
    // the far player is no longer worked out here: he is shown as he comes over the line
    this.kept = { walk: other.walk, vals: Object.fromEntries(['state', 't', 'meet', 'p', 'serveAs', 'serveHand', 'fetch', 'fetching', 'club', 'prev', 'dv', 'pinchW', 'twirl8'].map((k) => [k, other[k]])), target: game.target, need: game.need, on: game.on };
    const w = other.walk; other.walk = { pos: V().copy(w.pos), vel: V(), yaw: w.yaw, con: [1, 1], sim: { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0 }, action: null, ph: V(0, .9, 0), rate: 1, clock: 0 }; other.update = (dt) => this.puppet(dt); user.press = () => this.holds() ? false : Object.getPrototypeOf(user).press.call(user);
    bot.update = bot.read = bot.rest = none; bot.plan = null; manner[1].idle = () => this.stands; manner[1].split = manner[1].point = none; gaze[1].step = none;
    const was = game.on, D = this; game.far = this; game.update = (dt) => { Match.prototype.update.call(game, dt); this.after(); }; game.now = () => this.shown(Match.prototype.now.call(game));
    game.on = Object.assign(Object.create(was), {
      hit(i, h, tr) { if (!i) D.mine(h); was.hit(i, h, tr); }, ready: () => this.calls(), serve(i) { was.serve(i); if (!D.hush && i === 0) { D.n++; D.tell({ k: 'serve', n: D.n, s: [...game.score, ...game.sets] }); } },
      point(w, y, n) { if (!D.hush) D.tell({ k: 'word', n: D.n, w, y, c: n, s: [...game.score, ...game.sets] }); was.point(w, y, n); }
    });
    // the page round it
    this.words(); for (const i of ['new', 'drillgo']) $(i)?.style.setProperty('display', 'none'); for (const i of ['o-level', 'o-target', 'o-sets', 'o-feed']) if ($(i)) $(i).disabled = true;
    this.clicks = (e) => this.click(e); $('end').addEventListener('click', this.clicks, true); this.hides = () => this.leaves(document.hidden); document.addEventListener('visibilitychange', this.hides); if (!quiet) this.beat = setInterval(() => { if (document.hidden) this.run(0, E.step); }, 200); this.gone = !quiet && document.hidden;
    this.idle(); if (quiet) { S.paused = false; S.playing = true; } else E.pause(false); link.send({ g: 1, k: 'hi', me: this.me }); if (this.gone) this.tell({ k: 'away' }); E.msg('Đang vào trận…', 3);
  }
  /** It is over, or the line is gone: the game against Minh is as it was. */
  stop(why) {
    if (!this.on) return; const E = this.E, { S, game, user, other, bot, manner, gaze, foe } = E, K = this.kept, host = this.link.isHost; if (this.id && !game.over && why !== 'quit') this.memo = { book: this.book(), host, mate: this.link.mate?.pid, at: performance.now() }; this.on = false; clearInterval(this.beat); document.removeEventListener('visibilitychange', this.hides); $('end').removeEventListener('click', this.clicks, true); if (this.tied) { this.tied.L.text = this.tied.text; this.tied.L.bytes = this.tied.bytes; this.tied = null; }
    for (const [o, ks] of [[other, ['update']], [user, ['press']], [bot, ['update', 'read', 'rest']], [manner[1], ['idle', 'split', 'point']], [gaze[1], ['step']], [game, ['update', 'now', 'far']]]) for (const k of ks) delete o[k];
    game.on = K.on; game.target = K.target; game.need = K.need; other.walk = K.walk; Object.assign(other, K.vals); other.walk.action = null; other.state = 'ready'; other.t = 0; other.serveAs = other.serveHand = other.dv = null; foe.club.quaternion.copy(foe.clubQ); if (E.fun) E.fun.stop = 0; S.wait = 0;
    this.words(true); this.card(false); for (const i of ['new', 'drillgo']) $(i)?.style.removeProperty('display'); for (const i of ['o-level', 'o-target', 'o-sets', 'o-feed']) if ($(i)) $(i).disabled = false;
    E.drill(false); for (let i = 0; i < 30; i++) other.update(1 / 60); if (!this.quiet) { E.pause(true); $('new').hidden = true; $('go').textContent = 'Vào sân'; } this.why = why;
  }
  /** Nothing is played until both are there. */
  idle() { const g = this.E.game; this.hush = true; this.E.drill(false); this.hush = false; g.over = true; g.state = 'point'; g.deadAt = g.t; g.bird = { mode: 'dead', p: null }; }
  fresh() { this.seq = this.heard = 0; this.sent = []; this.wait = new Map(); this.todo = []; this.line(); this.want = [false, false]; this.out = this.slip = null; this.stands = false; this.gone = this.gone || false; this.off = false; }
  /** Nothing is known of the friend's clock and body yet. */
  line() { this.Q = null; this.S = []; this.late = []; this.newer = []; this.D = null; this.T = -1e9; this.his = null; this.got = null; this.new9 = []; this.last9 = null; this.castAt = -9; this.seenAt = null; this.err = null; this.beyond = false; this.gap = 1 / 60; this.shot = null; this.newest9 = undefined; this.keepAt = undefined; this.eased = 0; }

  // ---- telling and hearing
  /** Something that has to arrive: over the sure channel, and with every cast until the friend has confirmed it (whichever is there first counts). */
  tell(o) { const g = this.E.game; o = { g: 1, i: ++this.seq, t: r5(g.t), ...o }; this.sent.push(o); this.urgent = true; this.link.send(o); return o; }
  text(o) { if (!this.on || !o || o.g !== 1) return false; if (o.k === 'hi') this.hi(o); else this.hear(o); return true; }
  hear(o) { if (!(o.i > this.heard) || this.wait.has(o.i)) return; this.wait.set(o.i, o); for (let n; n = this.wait.get(this.heard + 1);) { this.wait.delete(++this.heard); if (/^(go|again|away|back)$/.test(n.k)) this['on_' + n.k](n); else this.todo.push(n); } }
  /** The other page is there, or there again (it was loaded anew): the host opens the match, or goes on with the one that was. */
  hi(o) { const back = this.you && this.you !== o.me; if (this.you !== o.me) { this.you = o.me; if (back) { this.fresh(); if (this.gone) this.tell({ k: 'away' }); } } if (!o.re) this.link.send({ g: 1, k: 'hi', me: this.me, re: 1, was: this.book() }); if (this.link.isHost && (!this.id || back)) this.go(this.book() || o.was); }
  /** The state of the match, the host's side first. */
  book() { if (!this.id) return this.memo && performance.now() - this.memo.at < 9e4 && this.memo.host === this.link.isHost ? this.memo.book : null; /* a match broken off a moment ago, by a page loaded anew or a line that was gone */ const g = this.E.game, host = this.link.isHost, f = host ? (a) => [...a] : (a) => [a[1], a[0]]; return { s: f(g.score), z: f(g.sets), p: g.past.map(f), v: host ? g.server : 1 - g.server, b: !!g.break, o: !!g.over && g.past.length > 0, r: this.rules, n: this.n }; }
  go(was = null) { if (was?.o) was = null; this.first = this.first === undefined ? (Math.random() < .5 ? 0 : 1) : 1 - this.first; const o = this.tell({ k: 'go', id: (this.id || 0) + 1, n: Math.max(this.n, was?.n || 0) + 1, f: was ? was.v : this.first, r: was?.r || this.rules, was }); this.on_go(o); }
  on_go(o) {
    const { game, S } = this.E, host = this.link.isHost, f = host ? (a) => [...a] : (a) => [a[1], a[0]], v = host ? o.f : 1 - o.f; this.id = o.id; this.rules = o.r; this.todo.length = 0; this.want = [false, false]; this.card(false); this.out = this.slip = null; this.stands = false;
    this.hush = true; this.E.drill(false); game.target = o.r.target; game.need = o.r.need; game.reset(v); if (o.was) { game.score = f(o.was.s); game.sets = f(o.was.z); game.past = o.was.p.map(f); game.break = o.was.b; game.server = v; game.serve(); } this.n = o.n; this.hush = false; this.E.place(); this.E.hud(); S.wait = 0; this.memo = null; if (o.was && o.was.s[0] + o.was.s[1] + o.was.z[0] + o.was.z[1] > 0) this.E.msg('Đánh tiếp trận dở', 2); this.stood(); this.note?.push({ k: 'go', n: o.n, v });
  }
  /** Until his body comes over the line he stands in his place; from there he is led over into it. */
  stood() { const a = this.E.foe, s = this.E.game.spot(1); if (this.Q) return; a.X[0].set(s.x, a.X[0].y, s.z); a.fk(1); a.write(); this.X0 = a.X[0].clone(); this.Q = new Float32Array(J * 4); a.W[0].toArray(this.Q, 0); for (let j = 1; j < J; j++) a.L[j].toArray(this.Q, j * 4); this.beyond = true; }
  on_again() { this.want[1] = true; if (this.link.isHost && this.want[0]) this.go(); else this.card(); }
  /** "Đấu lại": a new match begins when both have asked for it. */
  again() { if (!this.id || this.want[0] || !this.E.game.over) return; this.want[0] = true; this.tell({ k: 'again' }); if (this.link.isHost && this.want[1]) this.go(); else this.card(); }
  on_away() { this.off = true; this.E.msg(this.foe + ' đang tạm rời', 2); }
  on_back() { if (this.off) this.E.msg(this.foe + ' đã trở lại', 1.4); this.off = false; this.seenAt = this.E.game.t; }
  /** One's own page is hidden, or seen again. */
  leaves(on) { if (this.gone === on) return; this.gone = on; if (on) this.goneAt = this.E.game.t; else this.backAt = this.E.game.t; this.tell({ k: on ? 'away' : 'back' }); }
  /** The friend does not play just now: he has said so, or nothing has come from him for a while. */
  get away() { return this.off || this.seenAt !== null && this.E.game.t - this.seenAt > 1.6; }
  /** Nobody serves to somebody who is not there. */
  holds() { const g = this.E.game; return this.away && g.state === 'serve' && g.server === 0 && g.bird.mode === 'hand'; }

  // ---- a match of two judges
  /** The near racket plays only what is his to play: the shuttle that comes to him, and his own service. */
  plays(B) { const g = this.E.game; return B.served ? g.server === 0 : g.last === 1 && !B.fell && B.tr.end === 'floor' && B.tr.p.z > 0; }
  /** A shuttle is down. The side it flew to says in or out, the side that hit it the net and its own floor. Returns whether the matter is dealt with here. */
  settles(B, side) {
    const g = this.E.game, mine = g.last === null ? g.server === 0 : B.fell || side === g.last ? g.last === 0 : g.last === 1;
    if (!mine) { g.bird = { mode: 'dead', waits: g.t, p: { ...B.tr.p, y: CORK } }; return true; } // it lies there until his word comes
    if (g.last === 1 && g.count === 1 && (this.gone || this.backAt > g.hitAt - 1)) { this.tell({ k: 'let', n: this.n }); this.lets(); return true; } // served to somebody whose page was away
    return false;
  }
  /** The rally does not count. */
  lets() { const g = this.E.game, E = this.E; g.bird = { mode: 'dead', p: { ...(g.bird.tr?.p || g.bird.p || { x: 0, z: 0 }), y: CORK } }; g.deadAt = g.t; g.state = 'point'; g.drop = null; E.stand[0] = E.stand[1] = false; E.manner[0].point(true, 0, false); E.manner[0].todo = null; E.pilot?.()?.rest(); E.S.ask = E.S.shot = null; this.out = null; E.msg('Giao lại quả này', 1.8); }
  /** Who serves next says when: both are back in their places, or six seconds are over. */
  calls() { const g = this.E.game, s = g.t - g.deadAt; return g.server === 0 && !this.gone && !this.away && s > 1.1 && (this.E.stand[0] && this.stands || s > 6); }
  /** One's own hit goes over. */
  mine(h) { const g = this.E.game, b = g.bird, p = b.p; this.slip = null; this.out = { tr: b.tr, n: this.n, c: g.count, at: g.hitAt, f: 0, v: 1, low: 1 }; this.tell({ k: 'hit', n: this.n, c: g.count, t: g.hitAt, p: [p.x, p.y, p.z, p.vx, p.vy, p.vz], q: Math.max(0, HOW.indexOf(h.kind)), f: [h.incoming.x, h.incoming.y, h.incoming.z].map((v) => Math.round(v * 100) / 100), m: [h.at.x, h.at.y].map((v) => Math.round(v * 1000) / 1000), a: Math.round(h.approach * 10) / 10 }); }
  on_serve(o) { const g = this.E.game; if (o.n <= this.n) return; this.n = o.n; if (g.state !== 'point') this.odd('serve', o); this.count(o.s); g.server = 1; this.out = this.slip = null; this.hush = true; g.serve(); this.hush = false; }
  on_drop(o) { const g = this.E.game; if (o.n !== this.n || g.state !== 'serve' || g.last !== null || !sane(o.p, 3)) return this.odd('drop', o); const [x, y, z] = o.p, p = { x: -x, y, z: -z, vx: 0, vy: -.02, vz: 0 }; g.bird = { mode: 'fly', tr: trace(p), t0: this.came(o), p, served: true }; }
  /** When, on one's own clock, what is told in o begins here: in step with his body; what comes much too late (the line was gone) begins now, so that one has all the time there is to answer it. */
  came(o) { const g = this.E.game; return this.D === null || this.T - o.t > .35 ? g.t : o.t + this.D; }
  on_hit(o) {
    const g = this.E.game, b = g.bird; if (o.n !== this.n || g.state !== 'serve' || !sane(o.p, 6) || !sane(o.f, 3) || !sane(o.m, 2)) return this.odd('hit', o); const [x, y, z, a, c, d] = o.p, P = V(-x, y, -z), t0 = this.came(o), O = this.out, was = b.mode === 'fly' ? at(b.tr, O ? O.f + O.v * (t0 - g.t) : t0 - b.t0) : b.p;
    // what is left between the shuttle as it was seen and the place of the hit is taken back over a few pictures
    this.slip = was && o.c > 1 ? { x: was.x - P.x, y: was.y - P.y, z: was.z - P.z, t: t0 } : null; if (this.note) this.note.push({ k: 'hit', n: o.n, c: o.c, t: o.t, gap: was ? Math.hypot(was.x - P.x, was.y - P.y, was.z - P.z) : 0, late: this.T - o.t, lay: b.mode === 'dead', ...this.strings(o.t, P), out: this.out && { low: this.out.low, mean: this.out.f / Math.max(.01, t0 - this.out.at), f: this.out.f, W: this.out.W, near: this.out.near, due: this.out.due, sure: this.out.sure, len: this.out.tr.time } });
    g.fly(P, V(-a, c, -d), 1); const B = g.bird; B.t0 = t0; g.hitAt = t0; g.count = o.c; B.from = V(-o.f[0], o.f[1], -o.f[2]); this.out = null; this.E.user.serveHand = null;
    g.on.hit(1, { kind: HOW[o.q] || 'string', pos: P, out: V(-a, c, -d), incoming: B.from, approach: o.a, at: V(o.m[0], o.m[1], 0) }, B.tr);
  }
  /** He has had the flight to him told slower from the moment e on: the shuttle here does the same. */
  on_ease(o) { const g = this.E.game, b = g.bird, O = this.out; if (o.n !== this.n || g.last !== 0 || g.count !== o.c || b.mode !== 'fly' || !DV.eased) return; const P = O && O.f > o.e ? at(b.tr, O.f) : null; Object.assign(b.tr, DV.eased(b.tr, o.e, clamp(+o.x || 1, 1, 3))); if (P) O.f = when(b.tr, P, o.e); if (O) b.t0 = g.t - O.f; }
  on_word(o) {
    const g = this.E.game, b = g.bird; if (o.n !== this.n || g.state !== 'serve') return this.odd('word', o); const p = b.tr?.p || b.p || { x: 0, y: 0, z: 0 }; if (b.mode === 'fly') { if (this.note) this.note.push({ k: 'early', n: o.n, left: b.tr.time - (g.t - b.t0), y: g.now().y }); g.on.floor?.(p); }
    if (this.note && this.out) this.note.push({ k: 'fall', n: o.n, low: this.out.low, mean: this.out.f / Math.max(.01, g.t - this.out.at) }); g.count = o.c; g.t = Math.max(g.t, 0); this.out = this.slip = null; this.hush = true; g.give(1 - o.w, o.y, p); this.hush = false; this.count(o.s);
  }
  on_let(o) { if (o.n === this.n && this.E.game.state === 'serve') this.lets(); }
  /** The friend's count beside one's own: they are the same; if ever they are not, the host's holds. */
  count(s) { const g = this.E.game, m = [s[1], s[0], s[3], s[2]]; if (g.break || m[0] === g.score[0] && m[1] === g.score[1] && m[2] === g.sets[0] && m[3] === g.sets[1]) return; this.odd('count', { s, m: [...g.score, ...g.sets] }); if (this.link.isHost) this.tell({ k: 'sum', s: [...g.score, ...g.sets] }); else { g.score = [m[0], m[1]]; g.sets = [m[2], m[3]]; this.E.hud(); } }
  on_sum(o) { const g = this.E.game; if (this.link.isHost) return; g.score = [o.s[1], o.s[0]]; g.sets = [o.s[3], o.s[2]]; this.E.hud(); }
  odd(k, o) { if (this.note) this.note.push({ k: 'odd', what: k, n: this.n, state: this.E.game.state, o }); }

  // ---- the friend's clock
  /** T: the moment of his clock that is shown now; D: one's own clock less that. The buffer is as long as the line is restless. */
  clock(t1, dt) {
    for (const [a, s] of this.newer) this.late.push([a, a - s]); this.newer.length = 0; const L = this.late; while (L.length && L[0][0] < t1 - 3) L.shift(); if (!L.length) { if (this.D !== null) this.T = t1 - this.D; return; }
    const a = L.map((l) => l[1]).sort((x, y) => x - y), n = a.length, want = a[Math.min(n - 1, Math.floor(n * .97))] + this.gap * (this.gap > .04 ? 1.1 : 1.25) + (n < 20 ? .02 : 0);
    if (this.D === null || Math.abs(want - this.D) > .6) { if (this.D !== null) this.beyond = true; this.D = want; } else this.D += clamp((want - this.D) * 3, -.1, .45) * dt; this.T = t1 - this.D;
  }
  bytes(buf) {
    if (!this.on) return false; const B = buf?.buffer || buf; if (!B || B.byteLength < HEAD) return false; const D = new DataView(B); if (D.getUint8(0) !== MAGIC) return false; const g = this.E.game, n = D.getUint8(1), s = D.getFloat64(8, true), off = D.getUint8(2) & 1, c = D.getUint8(3);
    if (D.getUint16(32, true) !== (this.me & 65535)) return true; /* meant for the page that was here before this one was loaded */ const ack = D.getUint16(6, true); while (this.sent.length && this.sent[0].i <= ack) this.sent.shift(); let p = HEAD; const fresh = !(s <= this.newest9);
    for (let i = 0; i < n; i++, p += BODY) { const S = unstill(D, p, s), L = this.S; let k = L.length; while (k > 0 && L[k - 1].s > S.s + 5e-4) k--; if (k > 0 && Math.abs(L[k - 1].s - S.s) < 5e-4) continue; L.splice(k, 0, S); }
    if (p < B.byteLength) try { for (const o of JSON.parse(dec.decode(new Uint8Array(B, p)))) this.hear(o); } catch { /* torn */ }
    if (fresh) { if (!off && this.newest9 > 0 && s - this.newest9 < .5) this.gap += (clamp(s - this.newest9, .012, .2) - this.gap) * .08; this.newest9 = s; this.his = { D: D.getFloat64(16, true) }; if (c) { this.got = { c, n: D.getUint16(4, true), t0: D.getFloat64(24, true) }; } this.seenAt = g.t; }
    if (!off) { const l = this.lag; if (document.hidden || l < Math.max(.05, 2.2 * this.beat9)) this.newer.push([g.t + l, s]); /* one's own page stood still: that says nothing about the line */ } return true;
  }
  /** What has gone by on the wall since the game's clock was last put right. */
  get lag() { return this.steady ? this.lag9 || 0 : Math.max(0, (performance.now() - this.wall) / 1000); }

  // ---- one step
  /** In place of the far player's own step: what has come in, what is due, his body, and one's own shuttle on its way to him. */
  puppet(dt) {
    const g = this.E.game, t1 = g.t + dt, b = g.bird; if (g.last === 1 && b.mode === 'fly' && b.tr.slow && this.eased !== b.tr.time) { this.eased = b.tr.time; this.tell({ k: 'ease', n: this.n, c: g.count, e: g.t - b.t0, x: b.tr.slow }); this.note?.push({ k: 'ease', x: b.tr.slow }); } /* one's own help has had the shuttle told slower from now on */ this.clock(t1, dt); const calm = this.D === null; while (this.todo.length && (calm || this.todo[0].t <= this.T)) { const o = this.todo.shift(); this['on_' + o.k]?.(o); }
    this.figure(this.T, dt); this.glide(t1, dt); this.warn(dt);
  }
  /** After the game's own step: what has come of it, and the cast. */
  after() {
    const E = this.E, g = E.game, b = g.bird; if (!this.on) return; if (b.served && g.server === 0 && this.shot !== b) { this.shot = b; const p = b.tr.path[0]; this.tell({ k: 'drop', n: this.n, t: b.t0, p: [r5(p.x), r5(p.y), r5(p.z)] }); }
    const relay = this.link.how === 'relay', least = relay ? 1 / 15 : 1 / 76; if (!(this.keepAt > g.t - 1 / 76 + 1e-6)) this.keep(); if (this.held9 || g.t - this.castAt < least - 1e-6 && !(this.urgent && !relay && g.t - this.castAt > .004) || this.link.state && this.link.state !== 'open') return; this.cast(relay);
  }
  /** One still of one's own body. */
  keep() {
    const { game: g, user: u, me, stand } = this.E, b = g.bird, D = new DataView(new ArrayBuffer(BODY)), come = g.flying && g.last === 1 && !b.fell; let due = null; if (come) { if ((u.state === 'swing' || u.state === 'dive') && u.t < u.meet) due = u.meet - u.t; else if (u.state !== 'dive' && u.input.due?.t > 0) due = u.input.due.t; }
    still(D, me, u, { stand: stand[0], hand: g.server === 0 && b.mode === 'hand' ? b.p : null, due, c: come ? g.count : 0 }); this.keepAt = g.t; const I = me.i, x = []; for (const k of ['Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot']) x.push(me.X[I[k]].x, me.X[I[k]].y, me.X[I[k]].z); const c = u.club; if (c) { const h = V(0, .47, 0).applyQuaternion(c.q).add(c.g); x.push(h.x, h.y, h.z); } this.new9.push({ s: g.t, D, x }); if (this.new9.length > 24) this.new9.shift();
  }
  cast(relay) {
    const g = this.E.game, N = this.new9, b = g.bird, come = g.flying && g.last === 1; let L; if (!N.length) return; const room = 4;
    L = N.slice(); for (;;) { let k = -1, v = 1e9; for (let i = 0; i < L.length - 1; i++) { const a = i ? L[i - 1] : this.last9; if (!a) continue; const w = between(a, L[i], L[i + 1]) + (g.last === 0 && Math.abs(L[i].s - g.hitAt) < .02 ? 9 : 0); if (w < v) { v = w; k = i; } } if (k < 0 || !(L.length > room || relay && v < .01)) break; L.splice(k, 1); } /* a still is left out where the ones before and after say the same, never one of the two round one's own hit */ if (L.length === 1 && this.last9) L.unshift(this.last9); this.last9 = N[N.length - 1]; const s = this.last9.s; N.length = 0; L = L.filter((x) => s - x.s < 6);
    let txt = null; if (this.sent.length) { let k = this.sent.length, left = MOST - HEAD - L.length * BODY; for (; k > 0; k--) { txt = enc.encode(JSON.stringify(this.sent.slice(0, k))); if (txt.length <= left) break; } if (!k) txt = null; }
    const A = new Uint8Array(HEAD + L.length * BODY + (txt ? txt.length : 0)), D = new DataView(A.buffer); D.setUint8(0, MAGIC); D.setUint8(1, L.length); D.setUint8(2, this.gone ? 1 : 0); D.setUint8(3, come ? g.count & 255 : 0); D.setUint16(4, this.n & 65535, true); D.setUint16(6, this.heard & 65535, true); D.setFloat64(8, s, true); D.setFloat64(16, this.D ?? NaN, true); D.setFloat64(24, come ? b.t0 : NaN, true); D.setUint16(32, this.you & 65535, true);
    L.forEach((x, i) => { const o = HEAD + i * BODY; A.set(new Uint8Array(x.D.buffer), o); D.setUint16(o, Math.min(65535, Math.round((s - x.s) * 1e4)), true); }); if (txt) A.set(txt, HEAD + L.length * BODY); this.castAt = g.t; this.urgent = false; this.link.cast(A); if (this.note) { this.casts = (this.casts || 0) + 1; this.sum = (this.sum || 0) + A.length; this.most = Math.max(this.most || 0, A.length); }
  }
  /** The game follows the clock on the wall, however few pictures there are: a page that was away catches up, and what lies further back than two seconds is let be. */
  run(dt, step) {
    const { S, game: g } = this.E; S.wait = 0; if (!this.steady) { const now = performance.now(); dt = Math.max(0, (now - this.wall) / 1000); this.wall = now; this.beat9 += (Math.min(dt, .1) - this.beat9) * .1; }
    if (dt > 2) { const d = dt - 2; g.t += d; this.beyond = true; if (g.bird?.mode === 'fly') g.bird.t0 += d; if (this.seenAt !== null) this.seenAt += d; dt = 2; }
    const n = Math.max(1, Math.ceil(dt / .036)); for (let i = 0; i < n && this.on; i++) { this.held9 = i < n - 1; step(dt / n); } this.held9 = false; if (!this.on) return; if (g.over && this.id && !S.ended && !S.paused && !S.endAt && g.t - g.deadAt > 3) this.E.finish(true); /* back from the menu */ if (S.ended && !this.carded) this.card();
  }

  // ---- the friend's body
  /** Shown as it was at the moment T of his clock. */
  figure(t, dt) {
    const a = this.E.foe, S = this.S; while (S.length > 2 && S[1].s < t - .25) S.shift(); if (S.length < 2) return; let k = S.length - 1; while (k > 1 && S[k - 1].s > t) k--; const A = S[k - 1], B = S[k], h = Math.max(1e-3, B.s - A.s), over = t - B.s, q = this.q ||= new Float32Array(J * 4); let u = clamp((t - A.s) / h, 0, 1);
    for (let j = 0; j < J; j++) T.Quaternion.slerpFlat(q, j * 4, A.q, j * 4, B.q, j * 4, u); const x = this.X ||= V(); x.set(mix(A.x, B.x, u), mix(A.y, B.y, u), mix(A.z, B.z, u));
    if (over > 0) { // nothing newer is there: he goes on as he moved, and comes to rest
      const e = .06 * (1 - Math.exp(-over / .06)); x.x += (B.x - A.x) / h * e; x.y += (B.y - A.y) / h * e * .5; x.z += (B.z - A.z) / h * e; for (let j = 0; j < J; j++) { const i = j * 4, d = Math.min(1, Math.abs(A.q[i] * B.q[i] + A.q[i + 1] * B.q[i + 1] + A.q[i + 2] * B.q[i + 2] + A.q[i + 3] * B.q[i + 3])), w = 2 * Math.acos(d); if (w > 1e-3) T.Quaternion.slerpFlat(q, i, A.q, i, B.q, i, 1 + Math.min(e / h, .5 / w)); }
    }
    // after a gap, or a change of the clock, he is led from where he was seen to where he is
    if (this.beyond && over <= 0 && this.Q) { const E = this.err = { t: 0, q: new Float32Array(J * 4), x: V().copy(this.X0).sub(x) }; if (E.x.length() > 2.5) this.err = null; else for (let j = 0; j < J; j++) { qa.fromArray(this.Q, j * 4); qb.fromArray(q, j * 4).invert(); qa.multiply(qb).normalize(); if (qa.w < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); qa.toArray(E.q, j * 4); } this.beyond = false; } else if (over > .004) this.beyond = true;
    if (this.err) { const E = this.err, w = 1 - smooth(0, .22, E.t += dt); if (w <= 0) this.err = null; else { x.addScaledVector(E.x, w); for (let j = 0; j < J; j++) { qb.identity(); qa.fromArray(E.q, j * 4); qb.slerp(qa, w).multiply(qa.fromArray(q, j * 4)).toArray(q, j * 4); } } }
    (this.Q ||= new Float32Array(J * 4)).set(q); (this.X0 ||= V()).copy(x);
    a.X[0].copy(x); a.W[0].fromArray(q, 0); a.L[0].copy(a.W[0]); for (let j = 1; j < J; j++) a.L[j].fromArray(q, j * 4); a.fk(1); this.lives(A, B, u, t, dt);
  }
  /** What hangs on the body and lives by itself, and what the rest of the game asks of the far player. */
  lives(A, B, u, t, dt) {
    const { foe: a, other: p, stand } = this.E, W = p.walk, G = a.life, I = a.i, since = t - A.s, m = (k) => mix(A[k], B[k], u), h = I.RightHand; a.head0 = a.X[I.Head]; a.headQ = a.W[I.Head]; a.neck0 = a.X[I.Neck1];
    { const g = G.g ||= { y: 0, p: 0, vy: 0, vp: 0, ey: 0, ep: 0, w: 1 }; g.ey = g.y = wrap(A.ey + wrap(B.ey - A.ey) * u); g.ep = g.p = m('ep'); g.w = m('w'); } G.t += dt; G.effort = m('effort'); G.air = m('air'); G.U.uBreath.value = (G.air - .3) * .0075; G.busy = this.E.game.flying;
    G.hands(m('tight'), m('back'), dt); a.pinch(m('pinch'), dt); { const w = A.twirl + wrap(B.twirl - A.twirl) * u; a.clubQ.copy(a.clubQ0).multiply(qa.setFromAxisAngle(UP, w)); a.club.quaternion.copy(a.clubQ); a.grip = w; } G.face(dt); G.after(dt); a.write();
    p.prev = p.club; p.club = { g: a.clubP.clone().applyQuaternion(a.W[h]).add(a.X[h]), q: a.W[h].clone().multiply(a.clubQ) };
    W.pos.set(a.X[0].x, 0, a.X[0].z); const ax = (m('vx') - W.vel.x) / dt, az = (m('vz') - W.vel.z) / dt; W.sim.ax = mix(W.sim.ax, ax, .2); W.sim.az = mix(W.sim.az, az, .2); W.vel.set(m('vx'), 0, m('vz')); W.con[0] = A.con[0]; W.con[1] = A.con[1]; if ((W.action?.kind || '') !== A.kind) W.action = A.kind ? { kind: A.kind, take: { kind: A.kind, name: '-' }, t: 0 } : null;
    p.state = A.state; p.t = A.t + since; p.meet = A.left === null ? p.t : p.t + A.left - since; p.p = A.p; p.serveAs = A.serveAs; p.fetching = A.fetching; p.fetch = A.fetch ? 9 : undefined; p.pinchW = A.pinch; if (A.state === 'dive') { p.dv ||= { heard: false }; p.dv.landed = A.landed; p.dv.v1 = A.v1; } else p.dv = null;
    this.stands = stand[1] = A.stand; this.handed = A.hand && B.hand ? { x: mix(A.hand.x, B.hand.x, u), y: mix(A.hand.y, B.hand.y, u), z: mix(A.hand.z, B.hand.z, u), vx: 0, vy: -1, vz: 0 } : A.hand ? { ...A.hand, vx: 0, vy: -1, vz: 0 } : null;
  }
  /** The shuttle in the server's hand, as the server has it. */
  held() { if (this.handed) return this.handed; const p = this.E.foe.tip(V()); return { x: p.x, y: p.y, z: p.z, vx: 0, vy: -1, vz: 0 }; }
  /** How far the friend's strings are from P at the moment t of his clock (for the tests). */
  strings(t, P) {
    const S = this.S; let k = S.length - 1; if (k < 1) return {}; while (k > 1 && S[k - 1].s > t) k--; const A = S[k - 1], B = S[k], u = clamp((t - A.s) / Math.max(1e-3, B.s - A.s), 0, 1), a = this.E.foe, X = a.X.map((v) => v.clone()), L = a.L.map((q) => q.clone()), W = a.W.map((q) => q.clone()), q = new Float32Array(J * 4); for (let j = 0; j < J; j++) T.Quaternion.slerpFlat(q, j * 4, A.q, j * 4, B.q, j * 4, u);
    a.X[0].set(mix(A.x, B.x, u), mix(A.y, B.y, u), mix(A.z, B.z, u)); a.W[0].fromArray(q, 0); for (let j = 1; j < J; j++) a.L[j].fromArray(q, j * 4); a.fk(1); const h = a.i.RightHand, g = a.clubP.clone().applyQuaternion(a.W[h]).add(a.X[h]), c = a.W[h].clone().multiply(a.clubQ), l = P.clone().sub(g).applyQuaternion(c.invert()); a.X.forEach((v, i) => v.copy(X[i])); a.L.forEach((v, i) => v.copy(L[i])); a.W.forEach((v, i) => v.copy(W[i]));
    return { plane: Math.abs(l.z), mid: Math.hypot(l.x, l.y - .47), span: B.s - A.s, beyond: t > B.s };
  }

  // ---- the shuttle on its way to the friend
  /** It flies a little slower than on his court, spread over its way, so that it is at his racket when his hit is seen here. goal: how far it was on his court at the moment of his that is shown now. */
  glide(t1, dt) {
    const g = this.E.game, b = g.bird, O = this.out; if (!O || g.last !== 0 || b.mode !== 'fly') return; if (b.fell || b.tr.end !== 'floor' || b.tr.p.z > 0) { this.out = null; return; }
    const G = this.got, told = G && G.c === (O.c & 255) && G.n === (this.n & 65535), t0 = told ? G.t0 : this.his && this.D !== null ? O.at + this.his.D : null, f0 = t1 - dt - b.t0; if (t0 === null || !Number.isFinite(t0)) return; const goal = this.T - t0; O.W ??= t1 - O.at - goal;
    const next = this.todo.find((o) => o.n === this.n && (o.k === 'hit' && o.c === O.c + 1 || o.k === 'word')), sure = next?.k === 'hit' ? O.sure = next.t - t0 : null; // his hit is known already, a few hundredths before it is seen: the last bit is made exact
    const due = sure ?? (next ? b.tr.time : this.meets(b.tr, t0, O, goal)), left = due - goal + dt, want = sure !== null ? clamp((due - f0) / Math.max(left, dt), .05, 2) : left > .03 ? clamp((due - f0) / left, LOW, 1.12) : clamp(1 + (goal - f0) / .12, LOW, 1.3); O.v += (want - O.v) * (sure !== null ? 1 : 1 - Math.exp(-dt / .045)); O.f = f0 + O.v * dt; O.low = Math.min(O.low, O.v); b.t0 = t1 - O.f;
  }
  /** Where on its way he will have it on his strings, in seconds of its flight: as his own game says, before that where it first comes within his reach. */
  meets(tr, t0, O, goal) {
    const N = this.S[this.S.length - 1]; if (N && N.due !== null && N.c === (O.c & 255) && N.s > t0) { O.due = N.s + N.due - t0; if (O.due > goal - .02) return Math.min(tr.time, O.due); }
    if (O.near === undefined || goal > O.near) { const p = this.E.other.walk, x = p.pos.x, z = p.pos.z; O.near = tr.time; for (let e = Math.max(.1, goal); e < tr.time; e += .02) { const q = at(tr, e); if (q.z > -.2 || q.y > 2.75) continue; if (Math.hypot(q.x - x, q.z - z) < 1.3 + 2.4 * Math.max(0, e - .35)) { O.near = Math.min(tr.time, e + .07); break; } } } return O.near;
  }
  /** The shuttle as it is seen: the last of a gap dies away. */
  shown(p) { const s = this.slip, g = this.E.game; if (!s || !g.flying) return p; const k = 1 - smooth(0, .11, g.t - s.t); if (k <= 0) { this.slip = null; return p; } p.x += s.x * k; p.y += s.y * k; p.z += s.z * k; return p; }
  /** For one's own split step: when his hit will be seen here. And word of a friend who is not there. */
  warn(dt) {
    const E = this.E, g = E.game, N = this.S[this.S.length - 1], O = this.out; E.bot.t0 = 0; E.bot.plan = O && g.last === 0 && g.flying && N && N.due !== null && N.c === (O.c & 255) && this.D !== null ? { t: N.s + N.due + this.D } : null; if (E.bot.plan) this.soon9 = E.bot.plan;
    if (this.away && !g.over && g.t - this.told > 1) { this.told = g.t; E.msg(this.link.state === 'joining' ? 'Đang nối lại…' : this.foe + ' đang tạm rời', 1.4); }
  }

  // ---- words on the page
  /** Minh is somebody else now. */
  named(t) { return this.on && !String(t).startsWith(this.foe) ? String(t).replace(/Minh/g, () => this.foe) : t; }
  /** The texts of the page (or of one part of it) that name him; back: as they were. */
  words(back = false, root = document.body) { if (back) { for (const [n, s] of this.texts || []) n.nodeValue = s; this.texts = null; return; } const end = $('end'), all = root !== end, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); if (all) this.texts = []; for (let n; n = w.nextNode();) if (/Minh/.test(n.nodeValue) && !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) && !(all && end.contains(n))) { if (all) this.texts.push([n, n.nodeValue]); n.nodeValue = n.nodeValue.replace(/Minh/g, () => this.foe); } }
  /** The card at the end: what does not belong to a match with a friend is not there. */
  card(on = this.E.S.ended) {
    if (on && !this.carded) this.words(false, $('end')); this.carded = on; const w = this.want, b = $('again'); for (const i of ['next', 'next-t', 'e-drill']) $(i)?.style[on ? 'setProperty' : 'removeProperty']('display', 'none'); if (!on) { b.textContent = 'Đấu lại'; b.disabled = false; return; }
    b.classList.remove('b'); b.disabled = w[0]; b.textContent = w[0] ? 'Đang chờ ' + this.foe + '…' : w[1] ? this.foe + ' muốn đấu lại · Đồng ý' : 'Đấu lại';
  }
  click(e) { const i = e.target?.id, E = this.E; if (!/^(again|e-menu|next|e-drill)$/.test(i || '')) return; e.stopImmediatePropagation(); e.preventDefault(); if (performance.now() - E.S.cardAt < 700) return; if (i === 'again') this.again(); else if (i === 'e-menu') { E.finish(false); this.carded = false; E.pause(true); } }
}
const qa = new T.Quaternion(), qb = new T.Quaternion(), UP = V(0, 1, 0), sane = (a, n) => Array.isArray(a) && a.length === n && a.every((v) => Number.isFinite(v) && Math.abs(v) < 300);
