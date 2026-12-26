// Where two players find each other: one Durable Object per room, which hands on what one page sends to the others in it, and tells every page the way round (Cloudflare's TURN).
// It keeps nothing and reads nothing: what goes through is sealed by the pages with a key made from the room's code (src/net.js), the room's name here is a hash of that code.
// A room in which nobody speaks sleeps (hibernation): waiting for a friend costs nothing.
import { DurableObject } from 'cloudflare:workers';

const ALL = '*'.repeat(10) /* addressee: everybody else */, SEATS = 8, LARGEST = 24000 /* bytes of one message */, PACE = 90 /* messages a second from one page: a match on the way round sends about 20 */;
/** Seconds the way round stays open for one who came in; a page that comes back gets a new one. */
const TTL = 6 * 3600;

export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = /^\/r\/([0-9a-f]{24})$/.exec(u.pathname), who = u.searchParams.get('s') || '';
    if (u.pathname === '/') return new Response('birdie-net\n'); if (!m || !/^[a-z0-9]{10}$/.test(who)) return new Response('no such room\n', { status: 404 });
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('a WebSocket, please\n', { status: 426 });
    if (!(env.ORIGINS || '').split(' ').includes(req.headers.get('Origin') || '')) return new Response('not from here\n', { status: 403 });
    if (env.GATE && !(await env.GATE.limit({ key: req.headers.get('CF-Connecting-IP') || '-' })).success) return new Response('too many\n', { status: 429 });
    return env.ROOM.get(env.ROOM.idFromName(m[1]), { locationHint: 'apac-se' }).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.pace = new WeakMap(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'P')); /* "still there?" is answered without waking the room */ }
  fetch(req) {
    const who = new URL(req.url).searchParams.get('s'); for (const s of this.ctx.getWebSockets(who)) shut(s, 4001, 'come back'); // the same page again: its old socket may not know yet that it is dead
    if (this.ctx.getWebSockets().filter((s) => s.readyState === 1).length >= SEATS) return new Response('full\n', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server, [who]); this.ctx.waitUntil(this.ways(server)); return new Response(null, { status: 101, webSocket: client });
  }
  /** The first ten bytes say for whom it is, the rest is handed on as it came. */
  webSocketMessage(ws, d) {
    if (typeof d === 'string' || d.byteLength < 11 || d.byteLength > LARGEST) { shut(ws, 1008, 'not a message'); return; }
    const t = Date.now(), p = this.pace.get(ws); if (!p || t - p.t > 1000) this.pace.set(ws, { t, n: 1 }); else if (++p.n > PACE) return; /* what comes too fast is let fall */
    const b = new Uint8Array(d), to = String.fromCharCode(...b.subarray(0, 10)); for (const s of to === ALL ? this.ctx.getWebSockets() : this.ctx.getWebSockets(to)) if (s !== ws && s.readyState === 1) try { s.send(d); } catch {}
  }
  webSocketClose(ws, code) { shut(ws, code === 1005 || code === 1006 ? 1000 : code, ''); }
  webSocketError(ws) { shut(ws, 1011, ''); }
  /** Name and password for the way round, made for this room and good for some hours. The key they are made with never leaves this place. */
  async ways(ws) {
    const { TURN_KEY_ID: id, TURN_KEY_TOKEN: key, TURN_TEST: test } = this.env; let ice = null; if (test) ice = JSON.parse(test);
    else if (id && key) {
      const t = Date.now(); if (!this.ice || t - this.iceAt > 600000) { this.iceAt = t; this.ice = this.mint(id, key).catch((e) => { console.error('turn', e.message); this.ice = null; return null; }); } ice = await this.ice;
    }
    if (ice && ws.readyState === 1) try { ws.send(JSON.stringify({ ice })); } catch {}
  }
  async mint(id, key) {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: TTL }) }); if (!r.ok) throw Error(r.status);
    const c = [(await r.json()).iceServers].flat().find((x) => x?.credential); if (!c) throw Error('no name in the answer');
    return [{ urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: c.username, credential: c.credential }]; // two are enough: many make a browser slow in looking for its ways
  }
}
/** Closed, whatever it was told and however dead it is. */
function shut(ws, code, why) { try { ws.close(code, why); } catch { try { ws.close(1000); } catch {} } }
