// Two computers, one line. They find each other in a room (a code of seven signs) through free public message brokers (MQTT over WebSocket), then talk
// directly to each other (WebRTC). Where no direct line comes about, the same messages go round through a broker.
// First of the places to meet is our own (line/: a Cloudflare Worker, a room of its own for each code), which also tells the way round for two who cannot reach each other
// directly (TURN: the same line, over a computer near by). The free brokers stand by, should it be out of reach.
// Whatever a broker gets to see is sealed with a key made from the room's code: who does not know the code can neither read it nor slip anything in.

/** Raise it whenever what goes over the line changes, here or in the match: pages of different versions do not play with each other, both are told to reload. */
export const VERSION = 1;
/** The packed page adds the mark of its build (game.js?v=...): two builds may reckon a flight differently. */
const BUILD = VERSION + '.' + (/[?&]v=(\w+)/.exec(import.meta.url)?.[1] || '');
/** [address, user and password, thin: it drops messages that come fast: for finding each other only]. All are asked at once, one that answers is enough. */
const BROKERS = [['wss://broker.hivemq.com:8884/mqtt'], ['wss://public.cloud.shiftr.io:443', 'public'], ['wss://test.mosquitto.org:8081/mqtt'], ['wss://broker.emqx.io:8084/mqtt', '', true]];
/** Our own place to meet; the name of the room and of the page are put behind it. */
const HOUSE = 'wss://birdie-net.musicroom.io.vn/r/';
const STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];
/** Signs that are not taken for one another (no 0 O, 1 I L, 2 Z, 5 S, 6 G, 8 B, U V) and that a Vietnamese keyboard leaves as they are: no vowel, no D, no W, so nothing can become an Ă, a Đ or an Ư. */
const SIGNS = 'CFHJKMNPQRTX3479';
export const CODE = 7;
/** ms: a direct line has this long to come about, a line this long to be silent, a broken one this long to come back. */
const DIRECT = 8000, QUIET = 8000, AGAIN = 15000, CASTS = 15 /* a second, at most, on the way round */;

const now = () => performance.now(), te = new TextEncoder(), td = new TextDecoder(), NIL = new Uint8Array(0);
const whole = (x) => Number.isSafeInteger(x) && x >= 0, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const glue = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let n = 0; for (const x of a) { o.set(x, n); n += x.length; } return o; };
const word = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => 'abcdefghijkmnpqrstuvwxyz23456789'[x & 31]).join('');
/** The time there and back, smoothed: down quickly, up slowly, for an echo that has waited for a busy page says nothing about the line. */
const calm = (old, ms) => old ? old + (ms - old) * (ms < old ? .5 : .15) : ms;
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(CODE)), (x) => SIGNS[x & 15]).join('');
/** The code in what somebody has typed or pasted (the whole link will do); shorter than it should be: not yet one. */
export function readCode(s) {
  const m = /[?&#]phong=([^&#\s]*)/i.exec(s), t = (m ? m[1] : String(s ?? '')).toUpperCase();
  return [...t].filter((c) => SIGNS.includes(c)).join('').slice(0, CODE);
}

const str = (s) => { const b = te.encode(s); return glue([b.length >> 8, b.length & 255], b); };
const packet = (head, ...parts) => { const body = glue(...parts), l = []; let n = body.length; do { const d = n & 127; n >>= 7; l.push(n ? d | 128 : d); } while (n); return glue([head], l, body); };

/** One free broker: as much of MQTT 3.1.1 as it takes to listen on a few topics and to publish. Cut off, it comes back by itself. */
class Broker {
  constructor([url, user, thin], topics, on) { Object.assign(this, { url, user, thin: !!thin, topics, on, up: false, over: false, tries: 0, no: 0, rtt: 0, pong: -1e9, ws: null }); this.dial(); }
  dial() {
    let w; this.rest = NIL; this.began = this.heard = this.pinged = now(); this.asked = 0; this.limit = 10000;
    try { w = new WebSocket(this.url, 'mqtt'); } catch { this.later(); return; }
    this.ws = w; w.binaryType = 'arraybuffer';
    // connect, subscribe and greet in one go: a broker takes them in this order, there is no need to wait for its answers
    w.onopen = () => {
      w.send(packet(0x10, str('MQTT'), [4, this.user ? 0xC2 : 2, 0, 120], str(word(16)), ...(this.user ? [str(this.user), str(this.user)] : [])));
      w.send(packet(0x82, [0, 1], ...this.topics.flatMap((t) => [str(t), [0]]))); this.on.greet(this);
    };
    w.onmessage = (e) => { if (this.ws !== w) return; this.heard = now(); if (e.data instanceof ArrayBuffer) this.eat(new Uint8Array(e.data)); };
    w.onclose = () => { if (this.ws === w) { this.no++; this.later(); } };
  }
  later() { this.up = false; this.ws = null; if (!this.over) { clearTimeout(this.timer); this.timer = setTimeout(() => this.dial(), Math.min(15000, 500 * 1.8 ** this.tries++)); } }
  /** The socket is given up without waiting for the other end to agree. */
  cut() { const w = this.ws; this.later(); try { w?.close(); } catch {} }
  /** Packets do not keep to the frames they come in: what is not whole yet waits for the rest. */
  eat(d) {
    if (this.rest.length) d = glue(this.rest, d);
    while (d.length) {
      let i = 1, n = 0, s = 0, b = 128; while (b & 128 && i < d.length && s < 28) { b = d[i++]; n |= (b & 127) << s; s += 7; }
      if (n > 65536 || b & 128 && s >= 28) { this.cut(); return; }
      if (b & 128 || d.length < i + n) break;
      this.read(d[0], d.subarray(i, i + n)); if (!this.ws) return; d = d.subarray(i + n);
    }
    this.rest = d.slice();
  }
  read(head, p) {
    const k = head >> 4;
    if (k === 2 && p[1]) this.cut();
    else if (k === 9) { if (p.subarray(2).some((c) => c & 128)) this.cut(); else { this.up = true; this.tries = 0; this.on.up(this); } }
    else if (k === 3 && !(head & 1)) { /* one kept from before, handed to every newcomer, is never ours */ const L = p[0] << 8 | p[1]; if (L + 2 <= p.length) this.on.hear(this, td.decode(p.subarray(2, 2 + L)), p.subarray(2 + L + (head & 6 ? 2 : 0))); }
  }
  pub(topic, bytes) { const w = this.ws; if (w?.readyState !== 1 || w.bufferedAmount > 200000) return false; w.send(packet(0x30, str(topic), bytes)); return true; }
  tick(t) {
    if (!this.ws) return; if (!this.up) { if (t - this.began > 9000 + this.tries * 5000) this.cut(); return; }
    if (this.asked) { if (this.heard > this.asked) this.asked = 0; else if (t - this.asked > this.limit) this.cut(); } else if (t - this.pinged > 40000) this.poke(t);
  }
  /** Is it still there? */
  poke(t = now(), limit = 10000) { if (this.ws?.readyState !== 1) return; this.asked = this.pinged = t; this.limit = limit; this.ws.send(this.ask); }
  get ask() { return new Uint8Array([0xC0, 0]); }
  end() { const w = this.ws; this.over = true; this.up = false; clearTimeout(this.timer); if (w) setTimeout(() => { this.ws = null; try { w.close(); } catch {} }, 300); }
}

/** Our own place, with the manners of a broker: ten signs say for whom a message is ('*': for all), what comes as text is from the house itself. */
class House extends Broker {
  dial() {
    let w; const [, room, me] = this.topics[1].split('/'); this.began = this.heard = this.pinged = now(); this.asked = 0; this.limit = 10000;
    try { w = new WebSocket(this.url + room + '?s=' + me); } catch { this.later(); return; }
    this.ws = w; w.binaryType = 'arraybuffer'; w.onopen = () => { if (this.ws !== w) return; this.up = true; this.tries = 0; this.on.greet(this); this.on.up(this); };
    w.onmessage = (e) => {
      if (this.ws !== w) return; this.heard = now(); if (typeof e.data === 'string') { if (e.data !== 'P') try { this.on.ways(JSON.parse(e.data).ice); } catch {} return; }
      const d = new Uint8Array(e.data), to = td.decode(d.subarray(0, 10)); if (d.length > 10) this.on.hear(this, this.topics[to[0] === '*' ? 0 : 1], d.subarray(10));
    };
    w.onclose = () => { if (this.ws === w) { this.no++; this.later(); } };
  }
  pub(topic, bytes) { const w = this.ws, to = topic.slice(topic.lastIndexOf('/') + 1); if (w?.readyState !== 1 || w.bufferedAmount > 200000) return false; w.send(glue(te.encode(to === 'a' ? '*'.repeat(10) : to), bytes)); return true; }
  get ask() { return 'p'; }
  /** It hands on all it is given: to call once is enough, who comes later calls himself. */
  get sure() { return true; }
}

/**
 * A line to one other person. on: { state(s, info), text(obj), bytes(ArrayBuffer), note(obj) }, looked up at every call, so they may be exchanged at any time.
 * state: 'off' | 'waiting' | 'joining' | 'open' | 'lost'; info says more:
 *   waiting: '' | 'version' (somebody came with another version of the page)
 *   joining: '' (nobody there yet) | 'found' (somebody is, the line is being made) | 'again' (the line broke, it is being mended)
 *   open: 'direct' | 'relay' | 'back' (after 'again': what was sent meanwhile arrives now)
 *   lost, the end of this Link: 'left' (he said goodbye) | 'gone' | 'full' | 'version' | 'net' (no way out to the internet) | 'moved' (this same person has come in by another page)
 */
export class Link {
  /** set, for tests: { version, house: address of our own place ('' none), brokers, ice: more settings for the RTCPeerConnection, direct: ms for a direct line } */
  constructor(on = {}, set = {}) { Object.assign(this, { on, set: { version: BUILD, house: HOUSE, brokers: BROKERS, ice: {}, direct: DIRECT, ...set }, state: 'off', info: '', code: '', isHost: false, rtt: 0, how: null, via: '' /* over the direct line: 'host' | 'srflx' | 'prflx' | 'relay' (TURN) */, ways: null, mate: null, pc: null, brokers: [], known: new Set(), inbox: Promise.resolve(), story: [], breaks: 0, count: 0, n: 0, out: [], patience: QUIET /* may be raised while a page is still loading */ }); }
  get alive() { return this.state !== 'off' && this.state !== 'lost'; }

  /** Makes a room (or opens the one with this code again) and waits in it: the code, as soon as others can come in. */
  open(code = newCode()) { return this.enter(code, 1); }
  /** Goes into a room, whether the other one is there yet or not: done when the line stands. */
  join(code) { return this.enter(code, 0); }
  enter(code, claim) {
    if (this.born) return Promise.reject(Error('a Link is for one time'));
    Object.assign(this, { code, claim, isHost: !!claim, sid: word(10), wall: Date.now(), start: now(), born: now(), hiAt: 0, hies: 0 }); const p = new Promise((ok, no) => { this.ok = ok; this.no = no; }); p.catch(() => {}); /* who only listens to the states need not catch */
    this.leave = () => this.close(); this.wake = () => { if (!globalThis.document?.hidden) for (const b of this.brokers) b.poke(now(), 3500); }; globalThis.addEventListener?.('pagehide', this.leave); globalThis.addEventListener?.('online', this.wake); globalThis.document?.addEventListener('visibilitychange', this.wake);
    this.clock = setInterval(() => this.tick(), 200); this.turn(claim ? 'waiting' : 'joining'); this.settle().catch((e) => { console.error(e); this.over('net'); }); return p;
  }
  /** The key and the topic of the room come from its code, by a way that is slow on purpose. */
  async settle() {
    const S = crypto.subtle, raw = await S.importKey('raw', te.encode(this.code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('room 1'), iterations: 250000 }, raw, 352));
    this.key = await S.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']); this.base = 'r5/' + hex(b.slice(32));
    // the same computer is known again in this room after a reload, and in no other room
    let id = ''; try { id = localStorage.getItem('san05id') || ''; if (!id) localStorage.setItem('san05id', id = word(20)); } catch {} this.pid = hex(new Uint8Array(await S.digest('SHA-256', te.encode((id || word(20)) + this.code))).slice(0, 8));
    this.first = await this.seal(this.write('hi')); if (!this.alive) return;
    const topics = [this.base + '/a', this.base + '/' + this.sid], on = { greet: (b) => { if (!this.mate) b.pub(topics[0], this.first); }, up: (b) => this.landed(b), hear: (b, topic, p) => this.hear(b, topic, p), ways: (l) => { if (Array.isArray(l) && l.length) { if (!this.ways) this.tale('told the way round'); this.ways = l; } } };
    this.brokers = [...this.set.house ? [new House([this.set.house], topics, on)] : [], ...this.set.brokers.map((x) => new Broker(x, topics, on))];
    this.tale('asked the brokers'); setTimeout(() => { if (this.alive && !this.pc) this.spare ||= this.fresh(); }, 60); // the first one takes a computer up to a second, in which the page stands still: now, while nothing else happens
  }
  get conf() { return { iceServers: [{ urls: STUN }, ...this.ways || []], ...this.set.ice }; }
  fresh() { try { return new RTCPeerConnection(this.conf); } catch (e) { this.tale('no WebRTC: ' + e.message); return null; } }
  landed(b) { this.tale('broker ' + b.url.split('/')[2]); if (this.seen) return; this.seen = true; this.hiAt = now() + 400; if (this.claim) this.ok(this.code); }

  // ---- what the game uses
  /** Arrives, once, in order, also over a break of the line. */
  send(d) { return this.push(0, d); }
  /** The same for the room's own talk (on.note): the match never sees it. */
  note(d) { return this.push(1, d); }
  push(k, d) {
    if (!this.mate || !this.alive) return false; const s = JSON.stringify({ q: ++this.sent, k, d }), f = { q: this.sent, s, at: 0, n: 0 }; this.out.push(f); if (s.length > 16000) console.error('send: ' + s.length + ' signs, that is too much');
    if (this.direct) { try { this.pc.a.send(s); } catch {} if (s.length < 1000) this.fast(s); /* a second copy on the quick channel: a lost packet costs no time */ } else if (this.relay) this.post([f]); return true;
  }
  /** The newest matters: may be lost or overtaken. */
  cast(d) {
    const x = d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength); if (x.length > 1100 && !this.big) { this.big = true; console.error('cast: ' + x.length + ' bytes, 1100 at most'); }
    if (!this.direct && !this.relay) return; if (this.direct && this.pc.b.bufferedAmount < 1500) { this.fast(x); return; } this.newest = x.slice(); if (this.direct) return; /* the line is slow just now: the newest goes as soon as the last one is out (wire) */
    const w = (this.castAt || 0) + 1000 / CASTS - now(); if (w < 8) this.around(); else this.castTimer ||= setTimeout(() => { this.castTimer = 0; this.around(); }, w);
  }
  /** Goodbye. Nothing is reported back for it: who calls it knows. */
  close() { if (!this.alive) return; this.farewell(); this.shut(); this.state = 'off'; this.info = ''; }

  // ---- the state
  tale(s) { this.story.push(((now() - this.start) / 1000).toFixed(2) + ' ' + s); if (this.story.length > 80) this.story.shift(); }
  turn(s, info = '') { if (this.state === s && this.info === info) return; this.state = s; this.info = info; this.tale('= ' + s + ' ' + info); this.give('state', s, info); }
  give(k, ...a) { try { this.on[k]?.(...a); } catch (e) { console.error(e); } }
  over(info) { if (!this.alive) return; if (info === 'gone') this.farewell(); this.shut(); this.turn('lost', info); this.no(Error(info)); }
  farewell() { const M = this.mate; if (!M) return; try { this.pc?.a.send('q'); } catch {} if (this.bye) for (const b of this.brokers) b.pub(this.base + '/' + M.sid, this.bye); }
  shut() {
    clearInterval(this.clock); clearTimeout(this.castTimer); globalThis.removeEventListener?.('pagehide', this.leave); globalThis.removeEventListener?.('online', this.wake); globalThis.document?.removeEventListener('visibilitychange', this.wake);
    const pc = this.pc; this.pc = null; this.spare?.close(); this.spare = null; this.direct = this.relay = false; if (pc) { clearTimeout(pc.later); setTimeout(() => pc.close(), 400); /* the goodbye has to get out first */ } for (const b of this.brokers) b.end();
  }
  /** Everything that is due; what matters most hangs on messages, not on this clock: a page in the background is given a tick a second, later one a minute. */
  tick() {
    const t = now(), M = this.mate, still = t - (this.ticked || t) - 200; this.ticked = t; if (still > 1200) { for (const o of [this, M]) if (o) for (const k of ['born', 'heard', 'at', 'againAt']) if (o[k]) o[k] = Math.min(t, o[k] + still); } /* the page stood still (loading, in the background): that time does not count, what came meanwhile is read first */
    for (const b of this.brokers) b.tick(t);
    if (!this.seen) { if (t - this.born > (this.brokers.every((b) => b.no > 1) ? 9000 : 30000)) this.over('net'); return; } /* turned away by all of them: soon; no answer: it may only be slow */
    if (!M) { if (t >= this.hiAt) { this.hiAt = t + (++this.hies < 15 ? 1000 : this.hies < 40 ? 3000 : 10000); this.tell('', 'hi', undefined, this.hies > 5 ? this.brokers.filter((b) => !b.sure) : this.brokers); } return; }
    if (this.state === 'open') {
      if (t - this.heard > this.patience) { this.broke('silence'); return; } if (t >= this.pingAt) this.ping(t);
      if (this.relay) { this.repeat(t); if (this.pc && t - this.pc.at > 14000) this.hang(); if (this.leads && !this.pc && this.redials < 3 && t > this.redialAt) { this.redials++; this.redialAt = t + 60000; this.dial(); } /* perhaps there is a direct way by now */ }
    } else if (this.againAt) { if (t - this.againAt > AGAIN) { this.over('gone'); return; } if (this.leads && t > this.dialAt + 5000) this.dial(); } else if (t - M.heard > 7000) { this.unpair(); return; }
    if (this.pc && !this.direct && this.leads && this.ways && !this.pc.ways && t - this.pc.at > 1500) this.dial(); /* called before the way round was known, and nothing has come of it */
    if (this.pc && !this.direct && t >= this.callAt) this.describe(); else if (!this.pc && !this.leads && this.state !== 'open' && !this.againAt && t >= this.callAt) { this.callAt = t + 1200; this.tell(M.sid, 'hi'); }
    if (this.state !== 'open' && (this.rounding || t - M.at > this.set.direct) && t >= this.roundAt) { this.roundAt = t + 1000; this.tell(M.sid, 'r', { rx: this.rx, y: 0 }); }
  }

  // ---- over the brokers
  write(t, o) { return JSON.stringify({ v: this.set.version, s: this.sid, w: this.wall, m: ++this.count, t, p: this.pid, h: this.claim, e: this.breaks, ...o }); }
  async seal(x) { const iv = crypto.getRandomValues(new Uint8Array(12)); return glue(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, typeof x === 'string' ? te.encode(x) : x))); }
  /** One message to somebody in the room ('': to all), through these brokers. */
  async tell(to, t, o, by = this.brokers) { try { const p = await this.seal(this.write(t, o)); for (const b of by) b.pub(this.base + '/' + (to || 'a'), p); } catch (e) { console.error(e); } }
  /** The brokers that keep up; if none of them is there, any. */
  solid() { const a = this.brokers.filter((b) => b.up), s = a.filter((b) => !b.thin); return s.length ? s : a; }
  best() { const t = now(), v = (b) => t - b.pong < 8000 ? b.rtt : 1e5; return this.solid().reduce((a, b) => !a || v(b) < v(a) ? b : a, null); }
  /** Opened in the order of arrival. What does not open was not meant for us. */
  hear(b, topic, p) {
    const own = topic === this.base + '/' + this.sid; if (p.length < 30 || p.length > 24000 || !own && topic !== this.base + '/a') return;
    const d = crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.slice(0, 12) }, this.key, p.slice(12)).catch(() => null);
    this.inbox = this.inbox.then(async () => { const x = await d; if (x && this.alive) this.read(b, own, new Uint8Array(x)); }).catch((e) => console.error(e));
  }
  read(b, own, d) {
    const t = now(), M = this.mate;
    if (d[0] === 1) { // a cast that came round: 1, his page, its number, the bytes
      if (!own || d.length < 16 || !M || td.decode(d.subarray(1, 11)) !== M.sid) return; const c = new DataView(d.buffer, d.byteOffset).getUint32(11); if (c <= M.casts || !this.relay) return; M.casts = c; M.heard = this.heard = t; this.give('bytes', d.slice(15).buffer); return;
    }
    let o; try { o = JSON.parse(td.decode(d)); } catch { return; }
    if (!o || typeof o !== 'object' || typeof o.s !== 'string' || !/^[a-z0-9]{10}$/.test(o.s) || o.s === this.sid || !whole(o.m) || typeof o.v !== 'string' || o.v.length > 40) return;
    const id = o.s + o.m; if (this.known.has(id)) return; /* the same through another broker */ this.known.add(id); if (this.known.size > 800) this.known = new Set([...this.known].slice(400));
    if (o.v !== this.set.version) { if (o.t !== 'hi' || M || t < (this.oddAt || 0)) return; this.oddAt = t + 1500; const told = this.tell(o.s, 'hi'); if (this.claim) this.turn('waiting', 'version'); else told.then(() => this.over('version')); return; }
    if (typeof o.t !== 'string' || typeof o.p !== 'string' || o.p.length > 20 || !(o.h === 0 || o.h === 1) || !whole(o.e) || !whole(o.w)) return;
    if (o.t === 'hi') { this.meet(o, own, t); return; } if (!own) return;
    if (o.t === 'full') { if (!M) this.over('full'); return; }
    if ((o.t === 'o' || o.t === 'r') && !M && !this.leading(o)) this.pair(o, t); // he has heard me before I heard him
    this.from(this.mate, o, b, t);
  }
  /** From the one I am with. */
  from(M, o, b, t) {
    if (!M || o.s !== M.sid) { if (o.t === 'o') this.tell(o.s, 'full'); return; }
    M.heard = t; if (this.relay) this.heard = t; if (o.e > M.breaks) { M.breaks = o.e; this.broke('on his side'); }
    switch (o.t) {
      case 'o': if (this.leads || !whole(o.n) || typeof o.d !== 'string' || o.n < this.n) return; if (o.n > this.n) this.take(o.n, o.d); else if (this.pc) { this.feed(this.pc, o.d); if (t - this.toldAt > 900) this.describe(); } return;
      case 'a': if (this.leads && o.n === this.n && this.pc && typeof o.d === 'string') this.answered(this.pc, o.d); return;
      case 'r': if (this.direct) return; this.acked(o.rx); if (!o.y) this.tell(M.sid, 'r', { rx: this.rx, y: 1 }); if (!this.relay) this.up('relay'); return;
      case 'f': if (Array.isArray(o.l)) for (const f of o.l.slice(0, 100)) this.frame(f); this.acked(o.a); this.tell(M.sid, 'k', { a: this.rx }, this.solid()); return;
      case 'k': this.acked(o.a); return;
      case 'p': this.acked(o.a); if (Number.isFinite(o.at) && whole(o.b)) this.tell(M.sid, 'P', { at: o.at, b: o.b, a: this.rx }, [b]); return;
      case 'P': { this.acked(o.a); const B = this.brokers[o.b], ms = t - o.at; if (!B || !(ms >= 0 && ms < 15000)) return; B.rtt = t - B.pong < 15000 ? calm(B.rtt, ms) : ms; B.pong = t; if (this.relay) this.rtt = this.best()?.rtt || ms; return; }
      case 'q': this.parted(o.why === 'moved' ? 'moved' : 'left');
    }
  }

  // ---- who is there
  /** Of two the one who made the room calls, and is the host; of two guests who meet without him the one with the smaller name. */
  leading(o) { return this.claim === o.h ? this.sid < o.s : !!this.claim; }
  meet(o, own, t) {
    const M = this.mate; if (M?.sid === o.s) { M.heard = t; if (this.leads && this.pc && !this.direct && t - this.toldAt > 900) this.describe(); return; }
    if (M && o.p !== M.pid) { this.tell(o.s, 'full'); return; } if (M && o.w < M.wall) return; /* a call of the page he had before this one, come late */
    if (M && this.was) { this.tell(M.sid, 'q', { why: 'moved' }).then(() => this.over('left')); return; } /* the same person on a fresh page: this line is over, the next one will be his */
    if (M) this.unpair(); if (!own && !this.claim && !o.h && t - this.born < 4000) return; /* two guests: the one who made the room may be a moment behind */
    this.pair(o, t); if (this.leads) this.dial(); else { this.callAt = t + 1200; this.tell(o.s, 'hi'); }
  }
  pair(o, t) {
    this.tale('met ' + (o.h ? 'the host' : 'a guest')); this.leads = this.isHost = this.leading(o); this.mate = { sid: o.s, pid: o.p, wall: o.w, at: t, heard: t, breaks: o.e, casts: 0 };
    Object.assign(this, { out: [], sent: 0, rx: 0, held: new Map(), casts: 0, rounding: false, roundAt: 0, callAt: t + 1200, toldAt: -1e9, againAt: 0, redials: 0, bye: null }); this.seal(this.write('q')).then((x) => { this.bye = x; }); this.turn('joining', 'found');
  }
  /** He has said goodbye. Before the line ever stood nobody has lost anything: one waits on. */
  parted(why) { if (this.was || why === 'moved') this.over(why); else this.unpair(); }
  /** He was there and has vanished before the line stood. */
  unpair() { this.tale('he is gone again'); this.hang(); this.mate = null; this.hiAt = 0; this.hies = 0; this.isHost = !!this.claim; this.turn(this.claim ? 'waiting' : 'joining'); }

  // ---- the direct line
  wire(n) {
    this.hang(); this.n = n; const pc = this.spare || this.fresh(); this.spare = null; if (!pc) { this.rounding = true; return null; }
    this.pc = pc; pc.at = now(); pc.got = new Set(); if (this.ways) try { pc.setConfiguration(this.conf); pc.ways = true; } catch (e) { this.tale('ways: ' + e.message); } /* the one made beforehand did not know them yet */ const a = pc.a = pc.createDataChannel('a', { negotiated: true, id: 0 }), b = pc.b = pc.createDataChannel('b', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }), mine = (f) => (e) => { if (this.pc === pc) f(e); }; a.binaryType = b.binaryType = 'arraybuffer';
    a.onopen = b.onopen = mine(() => { if (pc.said || a.readyState !== 'open' || b.readyState !== 'open') return; pc.said = true; a.send(JSON.stringify({ h: this.sid, rx: this.rx })); });
    b.bufferedAmountLowThreshold = 400; b.onbufferedamountlow = mine(() => { const x = this.newest; this.newest = null; if (x) this.fast(x); });
    a.onmessage = mine((e) => this.sure(e.data)); b.onmessage = mine((e) => this.quick(e.data)); a.onclose = mine(() => this.fell('closed')); pc.onicecandidate = mine((e) => { if (e.candidate) this.soon(pc); }); pc.onicegatheringstatechange = mine(() => { if (pc.iceGatheringState === 'complete' && pc.localDescription) { clearTimeout(pc.later); pc.later = 0; this.describe(); } });
    pc.onconnectionstatechange = mine(() => { this.tale('direct: ' + pc.connectionState); if (/failed|closed/.test(pc.connectionState)) this.fell(pc.connectionState); }); return pc;
  }
  async dial() { this.dialAt = now(); const pc = this.wire(this.n + 1); if (!pc) return; try { await pc.setLocalDescription(); this.soon(pc); } catch (e) { this.tale('offer: ' + e.message); } }
  async take(n, sdp) { const pc = this.wire(n); if (!pc) return; try { await pc.setRemoteDescription({ type: 'offer', sdp }); this.feed(pc, sdp); await pc.setLocalDescription(); this.soon(pc); } catch (e) { this.tale('answer: ' + e.message); } }
  answered(pc, sdp) { pc.job = (pc.job || Promise.resolve()).then(async () => { if (this.pc !== pc) return; if (!pc.done) { pc.done = true; await pc.setRemoteDescription({ type: 'answer', sdp }); } this.feed(pc, sdp); }).catch((e) => this.tale('answered: ' + e.message)); }
  /** Every description carries all the ways found so far: one that is lost is made up for by the next. */
  feed(pc, sdp) { for (const l of sdp.match(/^a=candidate:[^\r\n]+/gm) || []) if (pc.got.size < 60 && !pc.got.has(l)) { pc.got.add(l); pc.addIceCandidate({ candidate: l.slice(2), sdpMLineIndex: 0 }).catch(() => {}); } }
  /** New ways are told a few at a time; a page in the background, whose timers are slow, tells each at once. */
  soon(pc) { if (this.pc !== pc) return; if (globalThis.document?.hidden) this.describe(); else pc.later ||= setTimeout(() => { pc.later = 0; if (this.pc === pc) this.describe(); }, 110); }
  describe() { const d = this.pc?.localDescription; if (!this.mate || !d || this.direct) return; this.toldAt = now(); this.callAt = this.toldAt + 2000; this.tell(this.mate.sid, d.type === 'offer' ? 'o' : 'a', { n: this.n, d: d.sdp }); }
  hang() { const pc = this.pc; this.pc = null; if (pc) { clearTimeout(pc.later); pc.close(); } }
  fell(why) { if (this.direct) this.broke(why); else { this.hang(); if (this.state !== 'open') this.rounding = true; } }
  /** The ordered channel. */
  sure(d) {
    if (typeof d !== 'string') return; if (d === 'q') { this.parted('left'); return; } let o; try { o = JSON.parse(d); } catch { return; } if (!o || typeof o !== 'object') return;
    this.heard = this.mate.heard = now(); if (o.h === undefined) this.frame(o); else if (o.h === this.mate.sid) { this.acked(o.rx); this.up('direct'); }
  }
  /** The quick one: casts, the echo that measures the line, second copies. */
  quick(d) {
    if (!this.direct) return; const t = this.heard = this.mate.heard = now(); if (typeof d !== 'string') { this.give('bytes', d); return; } if (d[0] === '{') { try { this.frame(JSON.parse(d)); } catch {} return; }
    const [k, at, a] = d.split(' '); this.acked(+a); if (k === 'p') this.fast('P ' + at + ' ' + this.rx); else if (k === 'P') { const ms = t - +at; if (ms >= 0 && ms < 15000) this.rtt = calm(this.rtt, ms); }
  }
  fast(x) { const b = this.pc?.b; if (b?.readyState === 'open' && b.bufferedAmount < 6000) try { b.send(x); } catch {} /* what cannot leave at once is old when it leaves */ }

  // ---- whichever way
  up(how) {
    const t = now(), back = this.was; this.direct = how === 'direct'; this.relay = !this.direct; this.was = true; this.againAt = 0; this.rounding = false; this.heard = t; if (this.how !== how) { this.how = how; this.rtt = 0; this.hasty = 6; this.pingAt = t; this.redialAt = t + 20000; }
    if (this.direct) this.trace(this.pc); if (this.direct) for (const f of this.out) try { this.pc.a.send(f.s); } catch {} else if (this.out.length) this.post(this.out.slice(0, 40));
    if (this.state !== 'open') { this.turn('open', back ? 'back' : how); this.ok(this.code); } else this.tale('now ' + how);
  }
  /** Which way the direct line goes, for a look inside. */
  async trace(pc) {
    try { const s = await pc.getStats(); let p = null; s.forEach((x) => { if (x.type === 'transport' && x.selectedCandidatePairId) p = s.get(x.selectedCandidatePairId); }); if (!p) s.forEach((x) => { if (x.type === 'candidate-pair' && x.nominated && x.state === 'succeeded') p ||= x; });
      const a = p && s.get(p.localCandidateId)?.candidateType, b = p && s.get(p.remoteCandidateId)?.candidateType; if (!a || this.pc !== pc) return; this.via = a === 'relay' || b === 'relay' ? 'relay' : a; this.tale('way: ' + a + ' - ' + b); } catch {}
  }
  broke(why) { if (this.state !== 'open') return; this.tale('broke: ' + why); this.breaks++; this.direct = this.relay = false; this.how = null; this.hang(); this.againAt = now(); this.rounding = true; /* the way round at once, until there is a direct one again */ this.roundAt = 0; this.turn('joining', 'again'); if (!this.alive) return; if (this.leads) this.dial(); this.tick(); }
  frame(f) { if (!f || !whole(f.q) || f.q <= this.rx || f.q > this.rx + 1000) return; this.held.set(f.q, f); while (this.alive && (f = this.held.get(this.rx + 1))) { this.held.delete(++this.rx); this.give(f.k ? 'note' : 'text', f.d); } }
  acked(a) { while (whole(a) && this.out.length && this.out[0].q <= a) this.out.shift(); }
  post(L) { const t = now(); let l = [], n = 0; const go = () => { if (l.length) this.tell(this.mate.sid, 'f', { a: this.rx, l }, this.solid()); l = []; n = 0; }; for (const f of L) { f.at = t; f.n++; if (n + f.s.length > 6000) go(); l.push(JSON.parse(f.s)); n += f.s.length; } go(); }
  /** What has not been confirmed goes out again. */
  repeat(t) { const w = clamp(this.rtt * 1.5 + 200, 500, 3000), L = this.out.filter((f) => t - f.at > w * Math.min(f.n, 4)); if (L.length) this.post(L.slice(0, 40)); }
  async around() { const M = this.mate, x = this.newest; if (!x || !this.relay) return; this.newest = null; this.castAt = now(); const h = new Uint8Array(15); h[0] = 1; h.set(te.encode(this.sid), 1); new DataView(h.buffer).setUint32(11, ++this.casts); const p = await this.seal(glue(h, x)); this.best()?.pub(this.base + '/' + M.sid, p); }
  ping(t) {
    this.pingAt = t + (this.hasty-- > 0 ? 190 : 1000); if (this.direct) { this.fast('p ' + t.toFixed(2) + ' ' + this.rx); return; }
    const top = this.best(); this.brokers.forEach((b, i) => { if (b.up && (b === top || !b.thin && (this.hasty > 0 || t - (b.askAt || 0) > 3000))) { b.askAt = t; this.tell(this.mate.sid, 'p', { at: t, b: i, a: this.rx }, [b]); } });
  }
}
