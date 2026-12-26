// Playing with a friend, as far as it is no badminton: making a room and sending its link, coming in, who is ready, what to say when the line goes. The match itself is `duel` (src/pvp.js).
import { Link, newCode, readCode, CODE } from './net.js';
import { page } from './ui.js';
import { coarse, awake } from './touch.js';
const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search);
/** Where the page is found by somebody else when it was opened here as a single file. */
const HOME = 'https://birdie-rally.vercel.app/';
const COUNT = 3000 /* ms from "both are there" to the first service */, STAY = 45000 /* ms: who looked in with the friend in the room counts as there this long after he has turned to another window: two windows on one computer are never both in front */, NAME = 12;
const CSS = `#room .r-off{display:none!important}#room p{margin:0 0 1.2rem;font-size:1.1rem;color:#cfe2d9}#r-code{margin:0 0 .9rem;font-size:3.9rem;line-height:1;font-weight:800;letter-spacing:.04em;font-variant-numeric:tabular-nums;user-select:all}#r-share{margin-bottom:1.5rem}#r-link{position:absolute;opacity:0;pointer-events:none;width:1px}
#room input{font:inherit;font-weight:600;color:var(--paint);background:none;border:0;border-bottom:2px solid #ffffff80;border-radius:0;padding:.35rem 0;width:11rem;text-align:right}#room input:focus{outline:0;border-color:var(--go)}#room input::placeholder{color:#ffffff70;font-weight:500}
#room #r-s{display:flex;gap:.7rem;align-items:center;margin:0 0 1.3rem;color:var(--paint);font-weight:650;min-height:1.5rem}#r-s::before{content:"";flex:none;width:.7rem;height:.7rem;background:var(--go);animation:r-wait 1.1s ease-in-out infinite alternate}#r-s.ok::before{background:#6fd394;animation:none}#r-s.bad::before{background:#ff8a5c;animation:none}@keyframes r-wait{from{opacity:.2}to{opacity:1}}
#r-b{margin:0 0 1.8rem}#r-f{display:flex;align-items:center;gap:.8rem;margin-top:.4rem}#r-f label{flex:1;display:flex;align-items:center;justify-content:space-between;gap:1rem;font-weight:600}#room #r-enter{text-transform:uppercase;letter-spacing:.08em;width:8.4rem}#r-enter::placeholder{letter-spacing:0;text-transform:none}#r-f .do{height:2.7rem;padding:0 1.1rem;font-size:1.08rem}#r-rule b{font-weight:700}#room button.row{width:100%}#room button.row:hover b{text-decoration:underline;text-underline-offset:.25em}
body:not(.ready) #menu[data-at=room] #load{visibility:visible;left:33rem}#ping{position:fixed;left:1.4rem;top:1.1rem;height:2.3rem;padding:0 .9rem;background:var(--ink);font-weight:600;font-variant-numeric:tabular-nums;pointer-events:none;display:flex;gap:.6rem;align-items:center}#ping::before{content:"";width:.6rem;height:.6rem;background:var(--go)}#ping.bad::before{background:#ff8a5c}`;
const HTML = `<header><button id="r-out" type="button" aria-label="Quay lại"><svg class="i"><use href="#left"/></svg></button><h2 id="r-h"></h2></header><p id="r-p"></p><div id="r-share"><div id="r-code" aria-label="Mã phòng"></div><input id="r-link" readonly tabindex="-1" aria-label="Link vào phòng"><button id="r-copy" type="button" class="do">Chép link mời</button></div><p id="r-s" role="status"></p><div class="acts" id="r-b"><button id="r-make" type="button" class="do">Tạo phòng</button><button id="r-in" type="button" class="do">Vào trận</button><button id="r-try" type="button" class="do">Thử lại</button></div><label class="row" id="r-n"><span>Tên của bạn</span><input id="r-name" maxlength="${NAME}" placeholder="để trống cũng được" autocomplete="off" spellcheck="false"></label><button class="row" id="r-rule" type="button"><span>Luật chơi</span><b></b></button><form id="r-f" class="row"><label>Có mã phòng?<input id="r-enter" placeholder="7 ký tự" autocomplete="off" spellcheck="false"></label><button class="do b">Vào</button></form>`;
/** A name as it may be shown: no signs that hide, turn or pile up, twelve letters at most. */
const clean = (s) => [...String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, NAME).join('').trim();
const put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }, off = (id, on) => $(id).classList.toggle('r-off', on), store = (S, k, v) => { try { if (v === undefined) return S.getItem(k) || ''; if (v) S.setItem(k, v); else S.removeItem(k); } catch {} return ''; };

/** phase: 'off' the menu as it always was | 'pick' make a room or go into one | 'room' in it, before the match | 'play' | 'stop' it cannot go on by itself: why, and what to do */
const R = { phase: 'off', link: null, code: '', claim: 0, name: clean(store(localStorage, 'san05ten')), foe: null, clicked: false, loaded: false, game: null, goAt: 0, hereAt: 0, why: '', tail: null /* [heading, sentence]: why one is back in the room */, since: 0, early: [], cfg: {} };

const linkOf = (code) => (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : HOME) + '?phong=' + code;
/** The address in the bar is the invitation too, and brings one back into the room after a reload; who made it comes back as the one who made it. */
function address(code, claim) { store(sessionStorage, 'san05phong', code && claim ? code : null); try { const u = new URL(location.href); if (code) u.searchParams.set('phong', code); else u.searchParams.delete('phong'); history.replaceState(history.state, '', u); } catch {} }
/** The friend, in a sentence. */
const he = (first) => R.foe?.name || (R.link?.isHost ?? R.claim ? (first ? 'Bạn bè' : 'bạn bè') : first ? 'Chủ phòng' : 'chủ phòng');
const here = () => !document.hidden && document.hasFocus(), ready = () => { if (here() && R.foe && R.link?.state === 'open') R.hereAt = performance.now(); return R.loaded && R.clicked && !!R.hereAt && performance.now() - R.hereAt < STAY; };

// ---- in and out of the room
function enter(code, claim, tail = null) { if (coarse) awake(); /* a phone that goes dark drops the line */
  quit(); Object.assign(R, { code, claim, tail, phase: 'room', foe: null, goAt: 0, hereAt: 0, why: '', since: performance.now(), early: [] }); address(code, claim);
  const l = R.link = new Link({ state: (s, i) => { if (R.link === l) changed(s, i); }, note: (d) => { if (R.link === l) told(d); }, text: (d) => pass('text', d), bytes: (d) => pass('bytes', d) }, R.cfg);
  l.patience = 20000; if (claim) l.open(code); else l.join(code); show();
}
/** The match takes what is meant for it from link.on.text and link.on.bytes (it puts itself before these when it starts); what comes before it has begun here waits for it. */
function pass(k, d) { if (R.phase === 'play') return; if (k === 'bytes') R.early = R.early.filter((x) => x[0] !== k); if (R.early.length < 300) R.early.push([k, d]); }
function quit() { const l = R.link; R.link = null; l?.close(); }
function leave() { const was = R.phase === 'play'; quit(); if (was) { R.game.duel.stop('quit'); } address(''); Object.assign(R, { phase: was || R.phase === 'pick' ? 'off' : 'pick', foe: null, tail: null, goAt: 0, why: '' }); calm(); if (was) R.game.home(); show(); }
function changed(s, i) {
  if (s === 'open') { R.since = performance.now(); tell(); if (R.phase === 'play') R.game.msg('Đã nối lại', 1.2); }
  if (s === 'joining' && i === 'again') R.since = performance.now();
  if (s === 'lost') {
    const who = he(true), low = he(), was = R.phase === 'play'; R.old = R.foe?.name || R.old; if (was) { R.game.duel.stop(i); R.phase = 'room'; R.game.home(); } calm();
    if (i === 'left' || i === 'gone') { enter(R.code, R.claim, i === 'left' ? [who + ' đã rời phòng', 'Phòng vẫn mở, mở lại link là vào được.'] : ['Mất kết nối với ' + low, 'Phòng vẫn mở, sẽ tự nối lại.']); return; } /* the room stays open: whoever comes back is met again */
    R.link = null; R.phase = 'stop'; R.why = i;
  }
  show();
}
function tell() { if (R.link?.state === 'open') R.link.note({ n: R.name, r: (R.said = ready()) ? 1 : 0, l: R.loaded ? 1 : 0, c: R.clicked ? 1 : 0, g: [R.game?.opt.target || 11, R.game?.opt.sets || 1] }); }
function told(d) {
  if (!d || typeof d !== 'object') return; if (d.go) { if (!R.link.isHost) begin(); return; }
  const g = Array.isArray(d.g) ? d.g : [], news = !R.foe; R.foe = { name: clean(d.n), ready: !!d.r, loaded: !!d.l, clicked: !!d.c, target: [5, 11, 21].includes(g[0]) ? g[0] : 11, sets: g[1] === 2 ? 2 : 1 };
  if (news) { R.tail = null; if (R.phase === 'room') call(); } look(); show();
}
/** Both are there: the host gives the word, both count down. */
function look() { if (R.link?.state === 'open' && ready() !== R.said) tell(); if (R.phase === 'room' && R.link?.state === 'open' && R.link.isHost && !R.goAt && R.foe?.ready && ready()) { tell(); R.link.note({ go: 1 }); begin(); } }
function begin() { if (R.phase === 'room' && !R.goAt) { R.goAt = performance.now() + COUNT; calm(); if (!here()) ring(); show(); } }
function play() {
  const G = R.game, l = R.link, me = l.isHost; R.phase = 'play'; R.goAt = 0; l.patience = 8000; const target = me ? G.opt.target : R.foe.target, sets = me ? G.opt.sets : R.foe.sets, early = R.early.splice(0);
  G.duel.start(l, { name: R.name, foe: R.foe.name || 'Đối thủ', target, sets }); G.enter(); for (const [k, d] of early) l.on[k]?.(d); show();
}

// ---- somebody has come while one was looking elsewhere: a sound, and the title of the page
let bell = null, blink = 0, title = '';
const wake = () => { try { bell ||= new AudioContext(); bell.resume(); } catch {} };
function ring() { const o = R.game?.opt; if (bell && !o?.mute) for (const [f, t] of [[659, 0], [880, .16], [1319, .32]]) { const a = bell.createOscillator(), g = bell.createGain(), T = bell.currentTime + t; a.type = 'triangle'; a.frequency.value = f; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(.16 * (o?.sound ?? .8), T + .012); g.gain.exponentialRampToValueAtTime(.0008, T + .5); a.connect(g).connect(bell.destination); a.start(T); a.stop(T + .55); } }
function call() {
  ring(); if (here() || blink) return; let on = false; const f = () => { if (!document.title.startsWith('●')) title = document.title; /* the page may have got its name meanwhile */ on = !on; document.title = on ? '● ' + he(true) + ' đã vào phòng' : title; }; f(); blink = setInterval(f, 900);
}
function calm() { if (blink) { clearInterval(blink); blink = 0; document.title = title; } }

// ---- what one sees
const menu = $('menu'), box = $('room');
document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); box.innerHTML = HTML; const tag = Object.assign(document.createElement('div'), { id: 'ping', hidden: true }); menu.before(tag);
/** The way out of a match with a friend is asked for twice; true while it is still being asked. */
let sure = 0; function quits() { if (R.phase !== 'play') return false; if (sure) { clearTimeout(sure); sure = 0; put('home', 'Rời trận'); leave(); return true; } put('home', 'Bấm lần nữa để rời'); sure = setTimeout(() => { sure = 0; put('home', R.phase === 'play' ? 'Rời trận' : 'Về sảnh'); }, 2600); return true; }
function show() {
  const p = R.phase, on = p !== 'off' && p !== 'play', l = R.link, s = l?.state, i = l?.info, F = R.foe, me = R.claim, t = performance.now(); if (!sure) put('home', p === 'play' ? 'Rời trận' : 'Về sảnh'); for (const id of ['r-slow', 'r-calm']) $(id).hidden = p === 'play' || p === 'room';
  if (on && !menu.hidden && page.at !== 'room' && page.at !== 'tune') page.go('room'); else if (!on && page.at === 'room') page.go(document.body.classList.contains('ready') ? 'home' : 'load'); if (p !== 'play') tag.hidden = true; if (!on) { signal(); return; }
  const inRoom = p === 'room', open = inRoom && s === 'open', lone = inRoom && !open && i !== 'again', need = inRoom && !R.goAt && R.loaded && (open && F || !me) && (!R.clicked || open && !ready());
  put('r-h', p === 'pick' ? 'Đấu với bạn' : p === 'stop' ? { full: 'Phòng đã đủ người', version: 'Hai máy khác bản', net: 'Không kết nối được', moved: 'Phòng mở ở cửa sổ khác' }[R.why] || 'Không vào được phòng' : R.tail ? R.tail[0] : me ? 'Phòng của bạn' : F?.name ? F.name + ' mời bạn' : 'Bạn được mời');
  put('r-p', p === 'pick' ? R.why || 'Mỗi người một máy, điện thoại hay máy tính đều được.' : p === 'stop' ? { full: 'Tạo phòng khác rồi gửi link cho bạn bè.', version: 'Cả hai tải lại trang rồi vào lại phòng ' + R.code + '.', net: 'Kiểm tra Internet rồi thử lại. Mạng công ty, trường học có thể chặn.', moved: 'Đóng cửa sổ kia nếu muốn chơi ở đây.' }[R.why] || '' : R.tail ? R.tail[1] : me && lone ? 'Gửi link cho bạn bè, mở ra là vào thẳng đây.' : '');
  off('r-p', !$('r-p').textContent); off('r-share', !(inRoom && me && (lone || !F))); put('r-code', R.code); const L = R.code && linkOf(R.code); if ($('r-link').value !== L) $('r-link').value = L;
  let say = '', c = ''; const long = t - R.since > 9000;
  if (inRoom) {
    if (R.goAt && s === 'open') { say = 'Bắt đầu sau ' + Math.max(1, Math.ceil((R.goAt - t) / 1000)); c = 'ok'; }
    else if (open && F) { c = F.ready || F.clicked ? 'ok' : ''; say = !F.loaded ? he(true) + ' đang tải game' : !F.clicked ? 'Đợi ' + he() + ' bấm Vào trận' : !F.ready ? 'Đợi ' + he() + ' quay lại trang' : !R.loaded ? he(true) + ' đang đợi, game sắp tải xong' : he(true) + ' đã sẵn sàng'; }
    else if (i === 'version') { say = 'Hai máy khác bản, cả hai tải lại trang'; c = 'bad'; }
    else if (i === 'again') { say = 'Mất kết nối, đang nối lại'; c = 'bad'; } else if (open || i === 'found') say = 'Đang nối hai máy';
    else if (me) say = l?.seen ? 'Đang chờ ' + (R.old || 'bạn bè') + ' vào' : !long ? 'Đang mở phòng' : 'Mạng chậm, vẫn đang mở phòng'; else say = long && !l?.seen ? 'Mạng chậm, vẫn đang thử' : !long ? 'Đang tìm phòng' : 'Chưa thấy ai, cứ để trang này mở';
  }
  put('r-s', say); $('r-s').className = c; off('r-s', !say); off('r-n', p === 'stop'); off('r-make', !(p === 'pick' || p === 'stop' && R.why === 'full')); put('r-make', p === 'stop' ? 'Tạo phòng khác' : 'Tạo phòng');
  { const host = me || l?.isHost, a = host || !F ? R.game?.opt.target || 11 : F.target, n = host || !F ? R.game?.opt.sets || 1 : F.sets; $('r-rule').lastChild.textContent = `${a} điểm, ${n === 2 ? '3 ván thắng 2' : '1 ván'}`; $('r-rule').disabled = !host; off('r-rule', !inRoom || !host && !F); }
  off('r-in', !need); off('r-try', p !== 'stop'); put('r-try', R.why === 'version' ? 'Tải lại trang' : R.why === 'moved' ? 'Chơi ở đây' : 'Thử lại'); $('r-try').classList.toggle('b', R.why === 'full'); off('r-b', ['r-make', 'r-in', 'r-try'].every((id) => $(id).classList.contains('r-off'))); off('r-f', p !== 'pick'); signal();
}
/** The small tag in the match: only when the line is slow or broken. */
function signal() {
  const l = R.link; if (R.phase !== 'play' || !l) { tag.hidden = true; return; } const quiet = performance.now() - (l.heard || 0) > 2500 && l.state === 'open', ms = Math.round(l.rtt), far = l.how === 'relay', bad = l.state !== 'open' || quiet || ms > 320 && !far || ms > 700;
  tag.hidden = !bad && !(ms > 140); tag.className = bad ? 'bad' : ''; const t = l.state !== 'open' ? 'Đang nối lại ' + Math.max(0, Math.ceil(15 - (performance.now() - R.since) / 1000)) : quiet ? 'Mạng chập chờn' : 'Mạng chậm, ' + ms + ' ms'; if (tag.textContent !== t) tag.textContent = t;
}
setInterval(() => { if (R.phase === 'off') return; if (R.goAt && performance.now() >= R.goAt && R.link?.state === 'open') play(); /* the word once given holds: a line that breaks just now is waited for */ if (R.phase === 'play') { signal(); if (R.link?.state === 'joining') R.game.msg('Đang nối lại', .6); } else { look(); show(); if (menu.hidden && R.phase === 'room' && R.foe) R.game?.msg($('r-s').textContent, .6); /* he has gone onto the court (Esc) while he waits: told there */ } }, 200);

// ---- hands
$('friend').onclick = () => { R.phase = 'pick'; R.why = ''; show(); }; $('r-rule').onclick = () => page.go('tune');
$('r-make').onclick = () => { R.clicked = true; wake(); R.why = ''; enter(newCode(), 1); };
$('r-f').onsubmit = (e) => { e.preventDefault(); const c = readCode($('r-enter').value); if (c.length < CODE) { $('r-enter').focus(); return; } R.clicked = true; wake(); R.why = ''; $('r-enter').value = ''; enter(c, 0); };
$('r-enter').oninput = (e) => { const c = readCode(e.target.value); if (e.target.value !== c) e.target.value = c; };
$('r-in').onclick = () => { R.clicked = true; wake(); tell(); look(); show(); };
$('r-try').onclick = () => { if (R.why === 'version') { location.reload(); return; } R.clicked = true; wake(); enter(R.code, R.claim); };
$('r-out').onclick = () => leave();
const SHARE = coarse && !!navigator.share, ASK = SHARE ? 'Gửi link mời' : 'Chép link mời'; put('r-copy', ASK);
$('r-copy').onclick = async () => { const f = $('r-link'); let ok = false; if (SHARE) { try { await navigator.share({ title: 'Birdie Rally', url: f.value }); return; } catch (e) { if (e.name === 'AbortError') return; } } /* the phone's own list of friends */ try { await navigator.clipboard.writeText(f.value); ok = true; } catch { f.select(); try { ok = document.execCommand('copy'); } catch {} } put('r-copy', ok ? 'Đã chép' : coarse ? 'Gửi mã ở trên nhé' : 'Bấm Ctrl + C'); setTimeout(() => put('r-copy', ASK), 1800); };
$('r-name').value = R.name; $('r-name').oninput = (e) => { R.name = clean(e.target.value); store(localStorage, 'san05ten', R.name); clearTimeout(R.typing); R.typing = setTimeout(tell, 400); };
/* letters typed here are not keys of the game */ for (const k of ['keydown', 'keyup']) box.addEventListener(k, (e) => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });
for (const k of ['focus', 'blur']) addEventListener(k, () => { if (R.phase === 'off') return; if (k === 'focus') calm(); tell(); look(); show(); }); document.addEventListener('visibilitychange', () => { if (R.phase !== 'off') { tell(); show(); } });
for (const id of ['o-target', 'o-sets']) $(id)?.addEventListener('change', () => { tell(); show(); });
addEventListener('pageshow', (e) => { if (e.persisted && R.phase !== 'off') location.reload(); }); /* brought back from the browser's memory: its line is dead */

/** What the page gives once the game stands: { duel, opt, msg, enter(): out of the menu and onto the court, home(): back to the menu, everything as before }. */
export const room = { R, show, enter, leave, quits, keep() { if (R.code && R.phase !== 'off') address(R.code, R.claim); }, hook(game) { R.game = game; R.loaded = true; tell(); look(); show(); } };
globalThis.phong = room; /* for a look inside: phong.R.link.story */

// opened by a link: into the room at once, while the game is still loading; the click comes later
{ const c = Q.has('phong') && !window.WEB ? readCode(Q.get('phong')) : ''; if (c.length === CODE) { const mine = store(sessionStorage, 'san05phong') === c, go = () => enter(c, mine ? 1 : 0); if (document.prerendering) document.addEventListener('prerenderingchange', go, { once: true }); else go(); } else if (Q.has('phong') && !window.WEB) { R.phase = 'pick'; R.why = 'Link này sai mã phòng. Xin lại link, hoặc gõ mã vào ô dưới.'; show(); } else show(); }
