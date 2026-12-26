// Playing with two thumbs. The left one runs: a stick that begins wherever it is put down. The right one plays: pulled over the glass it moves the mark on the
// other court, held it gathers force, lifted it strikes; put down on "Đập" he leaves the floor for a high one. The round strings under it show where a thumb
// rests, and move to where this one rests (learn). Whether fingers or a mouse play is known from the last thing that touched the page.
const $ = (i) => document.getElementById(i), body = document.body, root = document.documentElement;
const REACH = 58 /* px the stick goes out to */, DEAD = 7, SLOP = 6 /* px a finger may tremble before the mark follows it */, GAIN = 3 /* a finger has less room than a mouse */, LEFT = .46 /* of the width is the left thumb's */;
/** Where the thumbs rest, in px from their own side and from below: w a phone lying, t one held upright. About 17 mm in and 14 up: a thumb that lies there is neither bent nor stretched. */
const REST = { wr: [106, 90], tr: [92, 138], wl: [116, 108], tl: [100, 138] };
/** Whether the device is made for fingers: decided once, for how rich the picture is to be. */
export const coarse = matchMedia('(pointer: coarse)').matches;
export class Touch {
  /** o: { view, free(): do fingers count now, run({ x, z } | null), down(leap), up(), aim(dx, dy), stop(), change(on), rests: { wr, tr, wl, tl } kept between visits, keep() } */
  constructor(o) {
    this.o = o; this.on = false; this.left = this.right = null; this.stick = $('stick'); this.knob = this.stick.lastElementChild; this.leap = $('leap'); this.beat = $('beat'); this.rests = o.rests || {};
    addEventListener('pointerdown', (e) => this.set(e.pointerType === 'touch'), true); addEventListener('pointermove', (e) => { if (this.on && e.pointerType === 'mouse' && (e.movementX || e.movementY)) this.set(false); }, true);
    const still = (e) => e.preventDefault(); /* no mouse made up from a finger, no zoom, no magnifying glass, and no click on what comes up under it */
    for (const el of [o.view, this.beat, this.leap]) { el.addEventListener('pointerdown', (e) => this.begin(e)); el.addEventListener('touchstart', still, { passive: false }); }
    for (const k of ['touchstart', 'touchend', 'touchcancel']) addEventListener(k, (e) => this.sift(e.touches), { capture: true, passive: true });
    addEventListener('pointermove', (e) => this.go(e)); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => this.end(e)); addEventListener('contextmenu', (e) => { if (this.on) e.preventDefault(); }); addEventListener('gesturestart', still);
    const H = $('halt'); H.addEventListener('pointerdown', () => { if (this.on) o.stop(); }); H.addEventListener('touchstart', still, { passive: false }); /* at once: with the other thumb on the glass a phone makes no click of it */
    addEventListener('resize', () => this.lay()); this.lay(); this.set(coarse);
  }
  set(on) { if (on === this.on) return; this.on = on; body.classList.toggle('touch', on); if (!on) this.drop(); this.o.change(on); }
  begin(e) {
    if (e.pointerType !== 'touch' || !this.o.free()) return; const x = e.clientX, y = e.clientY, t = e.target.closest?.('button'), leap = t === this.leap;
    if (!t && x < innerWidth * LEFT) { /* the newest finger has the stick: an older one may have gone without a word */ this.left = { id: e.pointerId, x, y, px: x, py: y }; this.stick.classList.add('on'); this.place(x, y, 0, 0); this.o.run(null); this.learn('l', x, y); return; }
    if (this.right) return; this.right = { id: e.pointerId, x, y, px: x, py: y, x0: x, y0: y, free: false, leap }; (leap ? this.leap : this.beat).classList.add('on'); this.o.down(leap);
  }
  go(e) {
    const L = this.left, R = this.right;
    if (L && e.pointerId === L.id) {
      L.px = e.clientX; L.py = e.clientY; let dx = L.px - L.x, dy = L.py - L.y, l = Math.hypot(dx, dy); if (l > REACH) { const k = 1 - REACH / l; L.x += dx * k; L.y += dy * k; dx -= dx * k; dy -= dy * k; l = REACH; } /* the stick comes along: to turn round is never a long way */
      this.place(L.x, L.y, dx, dy); const m = l < DEAD ? 0 : .4 + .6 * Math.min(1, (l - DEAD) / (REACH * .55)); this.stick.style.setProperty('--a', Math.atan2(dy, dx).toFixed(3) + 'rad'); this.stick.style.setProperty('--m', m.toFixed(2)); this.o.run(m ? { x: dx / l * m, z: -dy / l * m } : null);
    } else if (R && e.pointerId === R.id) { R.px = e.clientX; R.py = e.clientY; let dx = R.px - R.x, dy = R.py - R.y; if (!R.free) { const l = Math.hypot(dx, dy); if (l < SLOP) return; R.free = true; dx *= 1 - SLOP / l; dy *= 1 - SLOP / l; } R.x = e.clientX; R.y = e.clientY; this.o.aim(dx * GAIN, dy * GAIN); }
    else if (e.pointerType === 'touch' && (e.target === this.o.view || e.target.closest?.('#pad')) && !(e.clientX < innerWidth * LEFT ? L : R)) this.begin(e); /* put down before the game took fingers: it counts from now on */
  }
  end(e) { if (this.left?.id === e.pointerId) this.loose(); else if (this.right?.id === e.pointerId) this.lift(); }
  lift() { const R = this.right; this.right = null; this.leap.classList.remove('on'); this.beat.classList.remove('on'); if (!R.leap) this.learn('r', R.x0, R.y0); this.o.up(); }
  loose() { this.left = null; this.stick.classList.remove('on'); this.stick.style.transform = this.knob.style.transform = ''; this.stick.style.setProperty('--m', 0); this.o.run(null); }
  /** A finger of ours that is not among those on the glass has been lifted without a word: when the phone's own bars, a call or a gesture took it. */
  sift(T) { const on = (f) => [...T].some((t) => Math.hypot(t.clientX - f.px, t.clientY - f.py) < 70); if (this.left && !on(this.left)) this.loose(); if (this.right && !on(this.right)) this.lift(); }
  /** All fingers count as lifted, and nothing is struck by it. */
  drop() { if (this.left) this.loose(); this.right = null; this.leap.classList.remove('on'); this.beat.classList.remove('on'); }
  place(x, y, dx, dy) { this.stick.style.transform = `translate(${x}px,${y}px)`; this.knob.style.transform = `translate(${dx}px,${dy}px)`; }
  /** Where this thumb was put down: the place it rests at moves there, a fifth of the way at a time. */
  learn(side, x, y) {
    const W = innerWidth, H = innerHeight, k = (W > H ? 'w' : 't') + side, r = side === 'r', p = this.rests[k] || REST[k], X = Math.min(W * (r ? .4 : .36), Math.max(r ? 70 : 76, r ? W - x : x)), Y = Math.min(H * .5, Math.max(72, H - y));
    this.rests[k] = [p[0] + (X - p[0]) * .2, p[1] + (Y - p[1]) * .2].map((v) => Math.round(v * 10) / 10); this.lay(); this.o.keep?.();
  }
  /** The buttons go to where the thumbs rest; not for a hair's breadth. */
  lay(now) { const o = innerWidth > innerHeight ? 'w' : 't'; for (const s of ['r', 'l']) { const p = this.rests[o + s] || REST[o + s], c = this.shown?.[s]; if (!now && c && c[2] === o && Math.hypot(c[0] - p[0], c[1] - p[1]) < 14) continue; (this.shown ??= {})[s] = [p[0], p[1], o]; root.style.setProperty(`--${s}x`, Math.round(p[0]) + 'px'); root.style.setProperty(`--${s}y`, Math.round(p[1]) + 'px'); } }
}
/** A short knock in the hand, where the phone can. */
export const knock = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
/** The whole screen for the game, and a screen that stays lit. Not on an iPhone, which does not give it, nor on an iPad, where a finger pulled down leaves it again. */
export function whole() { const e = document.documentElement; if (document.fullscreenEnabled && !/^Apple/.test(navigator.vendor) && !document.fullscreenElement) e.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); awake(); }
let lamp = null; export function awake() { if (lamp || !navigator.wakeLock) return; lamp = navigator.wakeLock.request('screen').then((l) => l.addEventListener('release', () => { lamp = null; })).catch(() => { lamp = null; }); }
