// Help for a player who only wants to play: feet that go to the shuttle by themselves, a pointer drawn to it, time when there is none,
// and always the answer to "where is the net?".
import { Bot } from './bot.js';
import { clamp, mix, smooth, SIDE, HALF } from './flight.js';
/** How much of everything. The sliders in the menu stay free: a preset only sets them. */
export const PRESET = {
  much: { help: 1, feet: 1, head: 1.35, draw: 1, calm: true },
  some: { help: .6, feet: .5, head: 1.18, draw: .4, calm: false },
  none: { help: .5, feet: 0, head: 1, draw: 0, calm: false },
};
/** The feet: a mind like the opponent's that only answers "where should I stand, and when is it hit?" */
export class Feet {
  constructor(me, other) { this.b = new Bot(me, other, 1, 'normal', () => .5); this.b.tall = 2.2; this.b.near = true; /* a beginner's hand comes late: the feet stand for a shuttle that is easy to wait for */ this.b.lv = { ...this.b.lv, jump: 0, speed: 4.1, react: 0 }; this.tr = null; this.plan = null; this.at = -1; }
  /** The place to stand for the shuttle on path tr (hit at t0), looked at again now and then until it is nearly here. face: the side the player holds, 0 none. */
  think(tr, t0, now, face) {
    const b = this.b; if (tr !== this.tr) { this.tr = tr; this.plan = null; this.at = -1; b.tr = tr; b.t0 = t0; }
    const left = this.plan ? t0 + this.plan.t - now : 9; if (left < -.1) { this.plan = null; return null; }
    if (now - this.at > .12 && left > .3 || this.face !== face && left > .25) { this.at = now; this.face = face; b.only = face; const p = b.choose(now); if (p || !this.plan) this.plan = p; }
    return this.plan;
  }
  get left() { return this.b.leave; }
}
/** The court from above, the net across the middle, the player's half below: small, always the same way up. */
export function radar(c, { user, other, bird, land, yaw, aim }) {
  const g = c.getContext('2d'), W = c.width, H = c.height, k = (H - 28) / (2 * HALF + 1.2), X = (x) => W / 2 + x * k, Z = (z) => H / 2 + z * k; g.clearRect(0, 0, W, H);
  g.fillStyle = '#0b0f11b8'; g.beginPath(); g.roundRect(0, 0, W, H, 10); g.fill(); g.fillStyle = '#1f5c43'; g.fillRect(X(-SIDE), Z(-HALF), 2 * SIDE * k, 2 * HALF * k);
  g.strokeStyle = '#ffffff70'; g.lineWidth = 1.5; g.strokeRect(X(-SIDE), Z(-HALF), 2 * SIDE * k, 2 * HALF * k); g.beginPath(); for (const z of [-1.98, 1.98]) { g.moveTo(X(-SIDE), Z(z)); g.lineTo(X(SIDE), Z(z)); } g.moveTo(X(0), Z(-HALF)); g.lineTo(X(0), Z(-1.98)); g.moveTo(X(0), Z(1.98)); g.lineTo(X(0), Z(HALF)); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(-SIDE) - 9, Z(0)); g.lineTo(X(SIDE) + 9, Z(0)); g.stroke();
  const ux = X(user.x), uz = Z(user.z), a = Math.atan2(Math.cos(yaw), Math.sin(yaw)); g.fillStyle = '#ffffff2e'; g.beginPath(); g.moveTo(ux, uz); g.arc(ux, uz, 46, a - .62, a + .62); g.fill();
  if (land) { g.strokeStyle = land.out ? '#ff8a5c' : '#e9ff70'; g.lineWidth = 2.5; g.beginPath(); g.arc(X(land.x), Z(land.z), 6, 0, 7); g.stroke(); }
  const dot = (x, z, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(X(x), Z(z), r, 0, 7); g.fill(); }; dot(other.x, other.z, 6, '#2fb39a'); dot(user.x, user.z, 7, '#ff8c42'); if (bird) dot(bird.x, bird.z, 3.5 + clamp(bird.y, 0, 5) * .7, '#fff');
}
