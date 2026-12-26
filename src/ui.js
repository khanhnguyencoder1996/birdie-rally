// The page round the game: which screen is open, rows of words to choose from, and the one line of text under the scoreboard. What the screens look like: shell.html.
const $ = (i) => document.getElementById(i), menu = $('menu'), body = document.body;

/** A row of words, one of them chosen. For the rest of the game it is a <select>: value, disabled, onchange. */
function seg(el) {
  const B = [...el.children]; let v = null, off = false;
  const show = () => { const some = B.some((b) => b.value === v); B.forEach((b, i) => { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', b.value === v); b.tabIndex = b.value === v || !some && !i ? 0 : -1; b.disabled = off; }); };
  Object.defineProperties(el, { value: { get: () => v, set: (x) => { v = String(x); show(); } }, disabled: { get: () => off, set: (x) => { off = !!x; show(); } } });
  const take = (b) => { if (!b || off || b.value === v) return; el.value = b.value; el.dispatchEvent(new Event('change')); };
  el.setAttribute('role', 'radiogroup'); el.addEventListener('click', (e) => { take(e.target.closest('button')); });
  el.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code]; if (!d) return; e.preventDefault(); const b = B[(B.findIndex((x) => x.value === v) + d + B.length) % B.length]; take(b); b.focus(); });
  show();
}
document.querySelectorAll('.seg').forEach(seg);

/** The screens: 'load' while the game comes in | 'home' the court from above | 'stop' in the middle of a match | 'tune' the settings | 'room' a match with a friend | 'play' none of them. */
export const page = {
  at: 'load', was: 'home', since: 0 /* when this screen came up */,
  go(n) { if (n === this.at) return; if (n === 'tune') this.was = this.at; this.at = menu.dataset.at = body.dataset.at = n; this.since = performance.now(); this.on?.(n); menu.hidden = n === 'play'; if (menu.contains(document.activeElement)) document.activeElement.blur(); for (const e of menu.querySelectorAll('.sheet')) e.scrollTop = 0; },
  /** Out of the settings, to where one came from. */
  back() { this.go(this.was); },
  ready() { body.classList.add('ready'); if (this.at === 'load') this.go('home'); },
};
body.dataset.at = 'load';
/** A finger that was put down on another screen presses nothing on this one: the click that follows it would fall on whatever has come up under it (it had fallen on the button that turns the sound off, each time the match was stopped). */
let put9 = 0; addEventListener('pointerdown', () => { put9 = performance.now(); }, true); addEventListener('click', (e) => { if (e.detail && put9 < page.since) { e.stopPropagation(); e.preventDefault(); } }, true);
/** A list scrolled with a thumb over a slider does not move the slider. */
for (const e of document.querySelectorAll('input[type=range]')) { let v = null, x = 0, y = 0; const back = () => { if (v !== null && e.value !== v) { e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); } v = null; }; e.addEventListener('pointerdown', (p) => { if (p.pointerType !== 'touch') return; v = e.value; x = p.clientX; y = p.clientY; }); e.addEventListener('pointercancel', back); e.addEventListener('pointerup', (p) => { if (v !== null && Math.abs(p.clientY - y) > 14 && Math.abs(p.clientY - y) > Math.abs(p.clientX - x)) setTimeout(back, 0); else v = null; }); }
$('h-tune').onclick = $('s-tune').onclick = () => page.go('tune'); $('t-back').onclick = () => page.back();

/** Something that changes is seen to change. */
export const put = (id, t) => { const e = $(id); t = String(t); if (e.textContent === t) return false; e.textContent = t; return true; };
const again = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
/** The score: the points, who serves (the shuttle beside his name), and in a match of several sets a box for each that is won. */
export function board(game) {
  const D = game.drill; $('score').hidden = !!D; $('drill').hidden = !D; if (D) { put('d0', D.n); put('d2', D.in); return; }
  for (const i of [0, 1]) { const old = +$('s' + i).textContent; if (put('s' + i, game.score[i]) && game.score[i] > old) again($('s' + i), 'up'); $('p' + i).classList.toggle('srv', game.server === i); const u = $('g' + i), n = game.need > 1 ? game.need : 0, k = n + ':' + game.sets[i]; if (u.dataset.k !== k) { u.dataset.k = k; u.innerHTML = Array.from({ length: n }, (_, j) => `<i${j < game.sets[i] ? ' class="on"' : ''}></i>`).join(''); } }
}
/** One line at a time, for so many seconds of real time. w: whose point it is (0 the player, 1 the other), if it is one. */
const until = { msg: 0, hint: 0 };
export function line(t, s, w) { const e = $('msg'); put('msg', t); if (w === 0 || w === 1) e.dataset.w = w; else delete e.dataset.w; e.classList.add('on'); until.msg = performance.now() + s * 1000; }
/** What to do now, for somebody new: keys as they look (a letter, or 'ml' 'mr' 'mv' for the mouse), and a word or two. */
export function hint(keys, t, s = .5) {
  const e = $('hint'), k = keys.join() + '|' + t; if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = keys.map((x) => /^[mt][lrv]$/.test(x) ? `<svg class="i"><use href="#${x}"/></svg>` : `<kbd>${x}</kbd>`).join(''); e.append(t); }
  e.classList.add('on'); until.hint = performance.now() + s * 1000;
}
export function fade() { const now = performance.now(); for (const k of ['msg', 'hint']) if (until[k] && now > until[k]) { until[k] = 0; $(k).classList.remove('on'); } }
