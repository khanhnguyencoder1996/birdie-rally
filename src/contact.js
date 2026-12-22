// The cork against the racket's real mesh: nylon, frame or shaft, whichever it reaches first.
// Rigid racket free in the hand for the millisecond of contact (reference/contact_physics_facts.md, 3B).
import * as T from 'three';
import { CORK } from './flight.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), EPS = 1e-6;
export const m = .005, M = .094, CM = .3279, Ip = .000179, It = .00952 - M * (CM - .09) ** 2, BUTT = .074, COR = .72, RIM = .35;
function tree(rows) {
  const box = new T.Box3(); for (const { t } of rows) box.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c);
  if (rows.length <= 10) return { box, rows };
  const s = box.getSize(V()), k = s.x > s.y && s.x > s.z ? 'x' : s.y > s.z ? 'y' : 'z'; rows.sort((a, b) => a.mid[k] - b.mid[k]); const h = rows.length >> 1;
  return { box, l: tree(rows.slice(0, h)), r: tree(rows.slice(h)) };
}
export class Racket {
  /** k: how much larger the head is. A larger one has wider holes, wide enough for the cork; its strings then stop it as one sheet. */
  constructor(club, k = 1) {
    const solid = k > 1.02; this.throat = .47 - .15 * k;
    club.updateWorldMatrix(true, true); this.parts = []; const inv = club.matrixWorld.clone().invert();
    club.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, ix = g.index.array, mat = inv.clone().multiply(o.matrixWorld), P = Array.from({ length: g.attributes.position.count }, (_, i) => V().fromBufferAttribute(g.attributes.position, i).applyMatrix4(mat)), rows = [];
      for (let i = 0; i < ix.length; i += 3) { const t = new T.Triangle(P[ix[i]], P[ix[i + 1]], P[ix[i + 2]]); if (t.getArea() > 1e-14) rows.push({ t, mid: t.getMidpoint(V()) }); }
      const name = o.material.name.replace(/^[A-Za-z]+_/, '');
      if (solid && name === 'Nylon' && rows.length) { const b = new T.Box3().setFromPoints(P), c = b.getCenter(V()), s = b.getSize(V()).multiplyScalar(.49), at = (k) => V(c.x + Math.cos(k * Math.PI / 16) * s.x, c.y + Math.sin(k * Math.PI / 16) * s.y, c.z); for (let k = 0; k < 32; k++) { const t = new T.Triangle(c, at(k), at(k + 1)); rows.push({ t, mid: t.getMidpoint(V()) }); } }
      this.parts.push({ name, root: tree(rows) }); });
  }
  closest(p, limit) {
    let d = limit, kind = null; const at = V(), tmp = V();
    const visit = (n, name) => { if (n.box.distanceToPoint(p) >= d) return; if (n.rows) { for (const { t } of n.rows) { t.closestPointToPoint(p, tmp); const e = tmp.distanceTo(p); if (e < d) { d = e; kind = name; at.copy(tmp); } } return; } const a = n.l.box.distanceToPoint(p) < n.r.box.distanceToPoint(p); visit(a ? n.l : n.r, name); visit(a ? n.r : n.l, name); };
    for (const { root, name } of this.parts) visit(root, name); return kind ? { d, kind, at } : null;
  }
  /** First touch between racket poses a -> b while the cork goes p0 -> p1 in h seconds. */
  sweep(a, b, p0, p1, h, incoming) {
    const go = p1.clone().sub(p0), dg = b.g.clone().sub(a.g), rq = b.q.clone().multiply(a.q.clone().invert()).normalize(), half = Math.atan2(Math.hypot(rq.x, rq.y, rq.z), Math.abs(rq.w));
    const om = V(rq.x, rq.y, rq.z).normalize().multiplyScalar((rq.w < 0 ? -2 : 2) * half / h), speed = go.clone().sub(dg).length() + .62 * 2 * half;
    if (p0.distanceTo(a.g) > .72 + CORK + speed || speed < 1e-12) return null;
    const q = new T.Quaternion();
    for (let u = 0, n = 0; u <= 1 && n < 200; n++) {
      const pos = p0.clone().addScaledVector(go, u), g = a.g.clone().addScaledVector(dg, u); q.slerpQuaternions(a.q, b.q, u);
      const local = pos.clone().sub(g).applyQuaternion(q.clone().invert()), f = this.closest(local, CORK + EPS + (1 - u) * speed); if (!f) return null;
      const gap = f.d - CORK; if (gap > EPS) { u += Math.max(gap / speed, 1e-5); continue; }
      const nylon = f.kind === 'Nylon', nl = nylon ? V(0, 0, Math.sign(local.z) || 1) : local.clone().sub(f.at).normalize(), nw = nl.clone().applyQuaternion(q);
      const r = f.at.clone().sub(V(0, CM - BUTT, 0)), rw = r.clone().applyQuaternion(q), c = g.clone().add(V(0, CM - BUTT, 0).applyQuaternion(q));
      const vel = dg.clone().divideScalar(h).add(om.clone().cross(c.clone().add(rw).sub(g))), hit = impulse(incoming, vel, nw, r, nl, nylon ? COR : RIM); if (!hit) return null;
      return { ...hit, kind: nylon ? 'string' : /grip|bevel/i.test(f.kind) ? 'grip' : f.at.y < this.throat ? 'shaft' : 'frame', u, at: f.at, normal: nw, vel, incoming: incoming.clone(), pos };
    }
    return null;
  }
}
export function effective(r, nl) { const l = r.clone().cross(nl); return 1 / (1 / M + (l.x ** 2 + l.z ** 2) / It + l.y ** 2 / Ip); }
export function impulse(vin, vel, n, r, nl, cor) { const ap = vel.clone().sub(vin).dot(n); if (ap <= 0) return null; const Me = effective(r, nl), J = (1 + cor) * ap / (1 / m + 1 / Me); return { out: vin.clone().addScaledVector(n, J / m), J, approach: ap }; }
/** The racket that sends the shuttle from vin to vout: where the strings must face and how fast they must come. */
export function demand(vin, vout, at = .47) { const d = vout.clone().sub(vin), n = d.clone().normalize(), Me = effective(V(0, at - (CM - BUTT), 0), V(0, 0, 1)); return { n, v: d.length() * (1 + m / Me) / (1 + COR) + vin.dot(n) }; }
