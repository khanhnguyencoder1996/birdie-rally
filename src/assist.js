// Help for a player who only wants to play: a ring on the floor where the shuttle is met best, a pointer drawn to it, time when there is none,
// and always the answer to "where is the net?". The running is the player's own.
import { Bot } from './bot.js';
import { clamp, mix, smooth, SIDE, HALF } from './flight.js';
/** The player's pace at a run, m/s. */
export const RUN = 4.3;
/** How much of everything. The sliders in the menu stay free: a preset only sets them. */
export const PRESET = {
  much: { help: 1, head: 1, draw: 1, calm: true },
  some: { help: .6, head: 1, draw: .4, calm: false },
  none: { help: .5, head: 1, draw: 0, calm: false },
};
/** A mind like the opponent's that only answers "where should I stand, and when is it hit?": it is shown, it moves nobody. */
export class Feet {
  constructor(me, other) { this.b = new Bot(me, other, 1, 'normal', () => .5); this.b.tall = 2.36; this.b.near = true; /* a beginner's hand comes late: the feet stand for a shuttle that is easy to wait for */ this.b.lv = { ...this.b.lv, jump: 0, speed: RUN * .8 /* keys are pressed a little late and let go a little late */, react: 0 }; this.tr = null; this.plan = null; this.at = -1; }
  /** The place to stand for the shuttle on path tr (hit at t0), looked at again now and then until it is nearly here. face: the side the player holds, 0 none. */
  think(tr, t0, now, face) {
    const b = this.b; if (tr !== this.tr) { this.tr = tr; this.plan = null; this.at = -1; b.tr = tr; b.t0 = t0; }
    const left = this.plan ? t0 + this.plan.t - now : 9; if (left < -.1) { this.plan = null; return null; }
    const late = this.plan && this.plan.at.distanceTo(b.me.pos) - .35 > (left - .05) * RUN; // a place once shown stays, unless it can no longer be reached
    if (!this.plan && now - this.at > .1 || late && left > .3 && now - this.at > .15 || this.face !== face && left > .25) { this.at = now; this.face = face; b.only = face; const p = b.choose(now); if (p || !this.plan) this.plan = p; }
    return this.plan;
  }
  get left() { return this.b.leave; }
}
/** The court from above, the net across the middle, the player's half below: small, always the same way up. */
export function radar(c, { user, other, more, bird, land, yaw, stand, aim }) {
  const g = c.getContext('2d'), W = c.width, H = c.height, k = (H - 28) / (2 * HALF + 1.2), X = (x) => W / 2 + x * k, Z = (z) => H / 2 + z * k; g.clearRect(0, 0, W, H);
  g.fillStyle = '#0a2a21d9'; g.fillRect(X(-SIDE) - 9, Z(-HALF) - 9, 2 * SIDE * k + 18, 2 * HALF * k + 18);
  g.strokeStyle = '#ffffffb0'; g.lineWidth = 2; g.strokeRect(X(-SIDE), Z(-HALF), 2 * SIDE * k, 2 * HALF * k); g.beginPath(); for (const z of [-1.98, 1.98]) { g.moveTo(X(-SIDE), Z(z)); g.lineTo(X(SIDE), Z(z)); } g.moveTo(X(0), Z(-HALF)); g.lineTo(X(0), Z(-1.98)); g.moveTo(X(0), Z(1.98)); g.lineTo(X(0), Z(HALF)); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(-SIDE) - 9, Z(0)); g.lineTo(X(SIDE) + 9, Z(0)); g.stroke();
  const ux = X(user.x), uz = Z(user.z), a = Math.atan2(Math.cos(yaw), Math.sin(yaw)); g.fillStyle = '#ffffff2e'; g.beginPath(); g.moveTo(ux, uz); g.arc(ux, uz, 46, a - .62, a + .62); g.fill();
  if (land) { g.strokeStyle = land.out ? '#ff8a5c' : '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(X(land.x), Z(land.z), 6, 0, 7); g.stroke(); }
  if (aim) { const x = X(aim.x), z = Z(aim.z); g.strokeStyle = '#ff4a5c'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, z, 7, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * 4, z + b * 4); g.lineTo(x + a * 12, z + b * 12); } g.stroke(); }
  if (stand) { g.strokeStyle = '#ffc83d'; g.lineWidth = 3; g.beginPath(); g.arc(X(stand.x), Z(stand.z), 11, 0, 7); g.stroke(); }
  const dot = (x, z, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(X(x), Z(z), r, 0, 7); g.fill(); }; if (more) { dot(more[0].x, more[0].z, 6, '#ff8f9a'); dot(more[1].x, more[1].z, 7, '#35b6c4'); } dot(other.x, other.z, 7, '#35b6c4'); dot(user.x, user.z, 8, '#ff4a5c'); if (bird) dot(bird.x, bird.z, 3.5 + clamp(bird.y, 0, 5) * .7, '#fff');
}
