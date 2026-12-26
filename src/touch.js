// Playing with two thumbs. The left one runs: a stick that begins wherever it is put down. The right one plays: pulled over the glass it moves the mark on the
// other court, held it gathers force, lifted it strikes; put down on "Đập" he leaves the floor for a high one. Whether fingers or a mouse play is known from
// the last thing that touched the page.
const $ = (i) => document.getElementById(i), body = document.body;
const REACH = 54 /* px the stick goes out to */, DEAD = 8, SLOP = 6 /* px a finger may tremble before the mark follows it */, GAIN = 3 /* a finger has less room than a mouse */;
/** Whether the device is made for fingers: decided once, for how rich the picture is to be. */
export const coarse = matchMedia('(pointer: coarse)').matches;
export class Touch {
  /** o: { view, free(): do fingers count now, run({ x, z } | null), down(leap), up(), aim(dx, dy), stop(), change(on) } */
  constructor(o) {
    this.o = o; this.on = false; this.left = this.right = null; this.stick = $('stick'); this.knob = this.stick.lastElementChild; this.leap = $('leap');
    addEventListener('pointerdown', (e) => this.set(e.pointerType === 'touch'), true); addEventListener('pointermove', (e) => { if (this.on && e.pointerType === 'mouse' && (e.movementX || e.movementY)) this.set(false); }, true);
    for (const el of [o.view, this.leap]) { el.addEventListener('pointerdown', (e) => this.begin(e, el === this.leap)); /* no mouse made up from a finger, no zoom, no magnifying glass */ el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); }
    addEventListener('pointermove', (e) => this.go(e)); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => this.end(e)); addEventListener('contextmenu', (e) => { if (this.on) e.preventDefault(); }); addEventListener('gesturestart', (e) => e.preventDefault());
    $('halt').addEventListener('pointerdown', () => { if (this.on) o.stop(); }); /* at once: with the other thumb on the glass a phone makes no click of it */ this.set(coarse);
  }
  set(on) { if (on === this.on) return; this.on = on; body.classList.toggle('touch', on); if (!on) this.drop(); this.o.change(on); }
  begin(e, leap) {
    if (e.pointerType !== 'touch' || !this.o.free()) return; const x = e.clientX, y = e.clientY;
    if (!leap && x < innerWidth * .46) { if (this.left) return; this.left = { id: e.pointerId, x, y }; this.stick.classList.add('on'); this.place(x, y, 0, 0); return; }
    if (this.right) return; this.right = { id: e.pointerId, x, y, free: false }; this.leap.classList.toggle('on', leap); this.o.down(leap);
  }
  go(e) {
    const L = this.left, R = this.right;
    if (L && e.pointerId === L.id) { let dx = e.clientX - L.x, dy = e.clientY - L.y, l = Math.hypot(dx, dy); if (l > REACH) { const k = 1 - REACH / l; L.x += dx * k; L.y += dy * k; dx -= dx * k; dy -= dy * k; l = REACH; } /* the stick comes along: to turn round is never a long way */ this.place(L.x, L.y, dx, dy); const m = l < DEAD ? 0 : .4 + .6 * Math.min(1, (l - DEAD) / (REACH * .55)); this.o.run(m ? { x: dx / l * m, z: -dy / l * m } : null); }
    else if (R && e.pointerId === R.id) { let dx = e.clientX - R.x, dy = e.clientY - R.y; if (!R.free) { const l = Math.hypot(dx, dy); if (l < SLOP) return; R.free = true; dx *= 1 - SLOP / l; dy *= 1 - SLOP / l; } R.x = e.clientX; R.y = e.clientY; this.o.aim(dx * GAIN, dy * GAIN); }
  }
  end(e) { if (this.left?.id === e.pointerId) this.loose(); else if (this.right?.id === e.pointerId) { this.right = null; this.leap.classList.remove('on'); this.o.up(); } }
  loose() { this.left = null; this.stick.classList.remove('on'); this.stick.style.transform = this.knob.style.transform = ''; this.o.run(null); }
  /** All fingers count as lifted, and nothing is struck by it. */
  drop() { if (this.left) this.loose(); this.right = null; this.leap.classList.remove('on'); }
  place(x, y, dx, dy) { this.stick.style.transform = `translate(${x}px,${y}px)`; this.knob.style.transform = `translate(${dx}px,${dy}px)`; }
}
/** A short knock in the hand, where the phone can. */
export const knock = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
/** The whole screen for the game, and a screen that stays lit. Not on an iPhone, which does not give it, nor on an iPad, where a finger pulled down leaves it again. */
export function whole() { const e = document.documentElement; if (document.fullscreenEnabled && !/^Apple/.test(navigator.vendor) && !document.fullscreenElement) e.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); awake(); }
let lamp = null; export function awake() { if (lamp || !navigator.wakeLock) return; lamp = navigator.wakeLock.request('screen').then((l) => l.addEventListener('release', () => { lamp = null; })).catch(() => { lamp = null; }); }
