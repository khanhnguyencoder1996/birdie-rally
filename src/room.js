// Playing with a friend, as far as it is no badminton: making a room and sending its link, coming in, who is ready, what to say when the line goes. The match itself is `duel` (src/pvp.js).
import { Link, newCode, readCode, CODE } from './net.js';
const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search);
/** Where the page is found by somebody else when it was opened here as a single file. */
const HOME = 'https://birdie-rally.vercel.app/';
const COUNT = 3000 /* ms from "both are there" to the first service */, STAY = 45000 /* ms: who looked in with the friend in the room counts as there this long after he has turned to another window: two windows on one computer are never both in front */, NAME = 12;
const CSS = `#menu .r-off{display:none!important}#go,#new,#friend,#drillgo{margin-bottom:5px}.r-row #go{margin:0}#room{margin:14px 0 18px}#room h2{margin:0 0 6px;font-size:23px;line-height:1.2;font-weight:650}#room p{margin:0 0 14px}#r-code{font-size:44px;line-height:1.1;font-weight:700;letter-spacing:.16em;color:#e9ff70;margin:2px 0 10px;user-select:all}
#room input:focus-visible{outline-offset:0}#room #load{padding:11px 0}.r-row{display:flex;gap:8px;margin:0 0 14px;flex-wrap:wrap}#room input{font:inherit;color:#eef1ec;background:#1b2326;border:1px solid #46514f;border-radius:4px;padding:9px 12px;width:100%;min-width:0}#room input::placeholder{color:#8d9893}#r-link{flex:1 1 200px;width:auto!important;color:#c3cbc6!important;font-size:14px!important}#r-copy{min-width:122px;padding:11px 16px}
#r-s{display:flex;gap:10px;align-items:baseline;color:#eef1ec!important;font-weight:600;max-width:none!important;min-height:22px}#r-s::before{content:"";flex:none;width:9px;height:9px;border-radius:50%;background:#e9ff70;animation:r-wait 1.1s ease-in-out infinite alternate}#r-s.ok::before{background:#7be08a;animation:none}#r-s.bad::before{background:#ff9b54;animation:none}@keyframes r-wait{from{opacity:.25}to{opacity:1}}
#r-f{border-top:1px solid #ffffff1c;padding-top:14px}#r-f label{grid-template-columns:150px 1fr auto;margin:0}#r-enter{text-transform:uppercase;letter-spacing:.14em;font-weight:600}#r-enter::placeholder{letter-spacing:0;font-weight:400;text-transform:none}#r-f button{padding:9px 16px}
#ping{position:fixed;left:22px;top:18px;padding:4px 11px;border-radius:4px;background:#0b0f11a6;font-size:13px;font-variant-numeric:tabular-nums;color:#c3cbc6;pointer-events:none;display:flex;gap:8px;align-items:center}#ping::before{content:"";width:7px;height:7px;border-radius:50%;background:#7be08a}#ping.mid::before{background:#e9ff70}#ping.bad::before{background:#ff9b54}`;
const HTML = `<h2 id="r-h"></h2><p id="r-p"></p><div id="r-share"><div id="r-code"></div><div class="r-row"><input id="r-link" readonly aria-label="Link vào phòng"><button id="r-copy" type="button">Chép link</button></div></div><p id="r-s" role="status"></p><label id="r-n">Tên của bạn<input id="r-name" maxlength="${NAME}" placeholder="không bắt buộc" autocomplete="off" spellcheck="false"></label><div class="r-row" id="r-b" style="margin-top:14px"><button id="r-make" type="button">Tạo phòng</button><button id="r-in" type="button">Vào trận</button><button id="r-try" type="button">Thử lại</button><button id="r-out" type="button" class="b">Quay lại</button></div><form id="r-f"><label>Đã có mã phòng?<input id="r-enter" placeholder="7 ký tự" autocomplete="off" spellcheck="false" aria-label="Mã phòng"><button class="b">Vào phòng</button></label></form>`;
/** A name as it may be shown: no signs that hide, turn or pile up, twelve letters at most. */
const clean = (s) => [...String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, NAME).join('').trim();
const put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }, off = (id, on) => $(id).classList.toggle('r-off', on), store = (S, k, v) => { try { if (v === undefined) return S.getItem(k) || ''; if (v) S.setItem(k, v); else S.removeItem(k); } catch {} return ''; };

/** phase: 'off' the menu as it always was | 'pick' make a room or go into one | 'room' in it, before the match | 'play' | 'stop' it cannot go on by itself: why, and what to do */
const R = { phase: 'off', link: null, code: '', claim: 0, name: clean(store(localStorage, 'san05ten')), foe: null, clicked: false, loaded: false, game: null, goAt: 0, hereAt: 0, why: '', tail: null /* [heading, sentence]: why one is back in the room */, since: 0, early: [], cfg: {} };
const PHONE = !matchMedia('(any-pointer:fine)').matches;

const linkOf = (code) => (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : HOME) + '?phong=' + code;
/** The address in the bar is the invitation too, and brings one back into the room after a reload; who made it comes back as the one who made it. */
function address(code, claim) { store(sessionStorage, 'san05phong', code && claim ? code : null); try { const u = new URL(location.href); if (code) u.searchParams.set('phong', code); else u.searchParams.delete('phong'); history.replaceState(null, '', u); } catch {} }
/** The friend, in a sentence. */
const he = (first) => R.foe?.name || (R.link?.isHost ?? R.claim ? (first ? 'Bạn bè' : 'bạn bè') : first ? 'Chủ phòng' : 'chủ phòng');
const here = () => !document.hidden && document.hasFocus(), ready = () => { if (here() && R.foe && R.link?.state === 'open') R.hereAt = performance.now(); return R.loaded && R.clicked && !!R.hereAt && performance.now() - R.hereAt < STAY; };

// ---- in and out of the room
function enter(code, claim, tail = null) {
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
    if (i === 'left' || i === 'gone') { enter(R.code, R.claim, i === 'left' ? [who + ' đã rời phòng', 'Phòng vẫn mở. ' + who + ' mở lại link là vào lại được ngay.'] : ['Mất kết nối với ' + low, 'Phòng vẫn mở, hai máy thấy nhau là tự nối lại.']); return; } /* the room stays open: whoever comes back is met again */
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
const menu = $('menu'), box = $('room'), SEC = box.parentElement, plain = [...SEC.children].filter((e) => e !== box), row = (id) => $(id)?.closest('label');
document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); box.innerHTML = HTML; const tag = Object.assign(document.createElement('div'), { id: 'ping', hidden: true }); menu.before(tag);
/** In a match with a friend it is not Minh who stands on the other side. */
const words = []; { const w = document.createTreeWalker(menu, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) if (n.data.includes('sân Minh')) words.push([n, n.data, n.data.replaceAll('bên sân Minh', 'ở sân bên kia')]); }
function show() {
  const p = R.phase, on = p !== 'off', l = R.link, s = l?.state, i = l?.info, F = R.foe, me = R.claim, t = performance.now(); box.hidden = !on; for (const [n, a, b] of words) n.data = on ? b : a;
  // what of the ordinary menu stays: how to play for who comes in for the first time, the settings that are one's own, the length of the match for who makes the room
  const host = me && p === 'room', keep = new Set([SEC.querySelector('h1'), $('load')]); if (p === 'play') keep.add($('go')); if (p === 'room' || p === 'play') { for (const e of plain) if (/^(DETAILS|DL)$/.test(e.tagName)) keep.add(e); keep.add(row('o-assist')); keep.add(row('o-mute')); if (host) { keep.add(row('o-target')); keep.add(row('o-sets')); } else if (p === 'room') for (const e of SEC.querySelectorAll(':scope>p[data-v]')) keep.add(e); }
  for (const e of plain) e.classList.toggle('r-off', on && !keep.has(e)); { const to = on ? $('r-b') : SEC; if ($('go').parentElement !== to) if (on) to.prepend($('load'), $('go')); else SEC.insertBefore($('load'), $('new')).after($('go'), ' '); } /* how far the loading is, and the button back into the match, stand among the panel's own buttons */ for (const id of ['o-slow', 'o-calm']) row(id)?.classList.toggle('r-off', on); $('friend').classList.toggle('r-off', on || !!window.WEB); if (!on) { tag.hidden = true; return; }
  const inRoom = p === 'room', open = inRoom && s === 'open', lone = inRoom && !open && i !== 'again', need = inRoom && !R.goAt && R.loaded && (open && F || !me) && (!R.clicked || open && !ready());
  put('r-h', p === 'pick' ? 'Đấu với bạn bè' : p === 'play' ? 'Đang đấu với ' + (F?.name || 'bạn bè') : p === 'stop' ? { full: 'Phòng đã đủ người', version: 'Hai máy mở hai bản khác nhau', net: 'Không kết nối được', moved: 'Phòng đang mở ở nơi khác' }[R.why] || 'Không vào được phòng' : R.tail ? R.tail[0] : me ? 'Phòng của bạn' : R.clicked ? 'Phòng ' + R.code : F?.name ? F.name + ' mời bạn vào trận' : 'Bạn được mời vào trận');
  put('r-p', PHONE && p !== 'pick' ? 'Trò này cần chuột và bàn phím. Bạn mở link này trên máy tính nhé.' : p === 'pick' ? R.why || 'Hai người, mỗi người một máy tính. Một người tạo phòng rồi gửi link, người kia mở link là vào.' : p === 'play' ? 'Trận đấu không dừng khi bạn mở menu.' : p === 'stop' ? { full: 'Phòng ' + R.code + ' đang có hai người chơi. Bạn có thể tạo phòng khác rồi gửi link cho bạn bè.', version: 'Trò chơi vừa có bản mới. Cả hai tải lại trang rồi vào lại phòng ' + R.code + '.', net: 'Máy không ra được Internet, hoặc mạng ở đây chặn đường nối giữa hai máy. Bạn kiểm tra mạng rồi thử lại.', moved: 'Bạn vừa vào phòng ' + R.code + ' ở một cửa sổ khác. Đóng cửa sổ đó nếu muốn chơi ở đây.' }[R.why] || ''
    : R.tail ? R.tail[1] : me && lone ? 'Gửi link này cho bạn bè. Mở link là vào thẳng phòng này.' : open && F ? `Ván ${me || l.isHost ? R.game?.opt.target || 11 : F.target} điểm, ${(l.isHost ? R.game?.opt.sets || 1 : F.sets) === 2 ? '3 ván thắng 2' : 'một ván'}.` : me ? '' : R.clicked ? '' : 'Cầu lông 3D, hai người, mỗi người một máy tính. Chơi bằng chuột và bàn phím.');
  off('r-p', !$('r-p').textContent); off('r-share', !(inRoom && me && (lone || !F) || PHONE && inRoom)); put('r-code', R.code); const L = R.code && linkOf(R.code); if ($('r-link').value !== L) $('r-link').value = L;
  let say = '', c = ''; const long = t - R.since > 9000;
  if (inRoom) {
    if (R.goAt && s === 'open') { say = 'Bắt đầu sau ' + Math.max(1, Math.ceil((R.goAt - t) / 1000)) + '…'; c = 'ok'; }
    else if (open && F) { c = F.ready || F.clicked ? 'ok' : ''; say = !F.loaded ? he(true) + ' đã vào phòng, đang tải trò chơi…' : !F.clicked ? he(true) + ' đã vào phòng. Đang đợi ' + he() + ' bấm Vào trận…' : !F.ready ? 'Đang đợi ' + he() + ' quay lại trang…' : !R.loaded ? he(true) + ' đang đợi bạn. Trò chơi sắp tải xong…' : he(true) + ' đã sẵn sàng, đang đợi bạn.'; }
    else if (i === 'version') { say = 'Có người vừa vào bằng một bản khác của trò chơi. Hai bên tải lại trang nhé.'; c = 'bad'; }
    else if (i === 'again') { say = 'Mất kết nối với ' + he() + ', đang nối lại…'; c = 'bad'; } else if (open || i === 'found') say = 'Đang nối hai máy…';
    else if (me) say = l?.seen ? 'Đang chờ ' + (R.old || 'bạn bè') + ' vào…' : !long ? 'Đang mở phòng…' : 'Mạng đang chậm, vẫn đang mở phòng…'; else say = long && !l?.seen ? 'Mạng đang chậm, vẫn đang thử…' : !long ? 'Đang tìm phòng…' : 'Chưa thấy ai trong phòng. Nếu mã đúng thì bạn cứ để trang này mở, người kia vào là nối ngay.';
  }
  put('r-s', say); $('r-s').className = c; off('r-s', !say || PHONE); off('r-n', p === 'play' || p === 'stop' || PHONE); off('r-make', !(p === 'pick' || p === 'stop' && R.why === 'full')); $('r-make').textContent = p === 'stop' ? 'Tạo phòng khác' : 'Tạo phòng';
  off('r-in', !need || PHONE); off('r-try', p !== 'stop'); put('r-try', R.why === 'version' ? 'Tải lại trang' : R.why === 'moved' ? 'Chơi ở đây' : 'Thử lại'); $('r-try').classList.toggle('b', R.why === 'full'); off('r-f', p !== 'pick'); if (!sure) put('r-out', p === 'pick' || p === 'stop' ? 'Quay lại' : me && lone ? 'Đóng phòng' : 'Rời phòng'); signal();
}
/** The small tag in the match. */
function signal() {
  const l = R.link; tag.hidden = R.phase !== 'play'; if (tag.hidden || !l) return; const quiet = performance.now() - (l.heard || 0) > 2500 && l.state === 'open', ms = Math.round(l.rtt), far = l.how === 'relay';
  tag.className = l.state !== 'open' || quiet || ms > 320 && !far || ms > 700 ? 'bad' : ms > 110 ? 'mid' : ''; const t = l.state !== 'open' ? 'đang nối lại… ' + Math.max(0, Math.ceil(15 - (performance.now() - R.since) / 1000)) + ' giây' : quiet ? 'mạng đang chập chờn' : (far ? 'vòng qua máy chủ' + (ms ? ' · ' : '') : '') + (ms ? ms + ' ms' : far ? '' : 'đã nối'); if (tag.textContent !== t) tag.textContent = t;
}
let sure = 0;
setInterval(() => { if (R.phase === 'off') return; if (R.goAt && performance.now() >= R.goAt && R.link?.state === 'open') play(); /* the word once given holds: a line that breaks just now is waited for */ if (R.phase === 'play') { signal(); if (R.link?.state === 'joining') R.game.msg('Mất kết nối, đang nối lại…', .6); } else { look(); show(); if (menu.hidden && R.phase === 'room' && R.foe) R.game?.msg($('r-s').textContent, .6); /* he has gone onto the court (Esc) while he waits: told there */ } }, 200);

// ---- hands
$('friend').onclick = () => { R.phase = 'pick'; R.why = ''; show(); $('r-name').value ? $('r-make').focus() : $('r-name').focus(); };
$('r-make').onclick = () => { R.clicked = true; wake(); R.why = ''; enter(newCode(), 1); $('r-copy').focus(); };
$('r-f').onsubmit = (e) => { e.preventDefault(); const c = readCode($('r-enter').value); if (c.length < CODE) { $('r-enter').focus(); return; } R.clicked = true; wake(); R.why = ''; $('r-enter').value = ''; enter(c, 0); };
$('r-enter').oninput = (e) => { const c = readCode(e.target.value); if (e.target.value !== c) e.target.value = c; };
$('r-in').onclick = () => { R.clicked = true; wake(); tell(); look(); show(); };
$('r-try').onclick = () => { if (R.why === 'version') { location.reload(); return; } R.clicked = true; wake(); enter(R.code, R.claim); };
$('r-out').onclick = () => { if (R.phase === 'play' && !sure) { put('r-out', 'Bấm lần nữa để rời trận'); sure = setTimeout(() => { sure = 0; show(); }, 2600); return; } clearTimeout(sure); sure = 0; leave(); };
$('r-link').onfocus = (e) => e.target.select();
$('r-copy').onclick = async () => { const f = $('r-link'); let ok = false; try { await navigator.clipboard.writeText(f.value); ok = true; } catch { f.focus(); f.select(); try { ok = document.execCommand('copy'); } catch {} } put('r-copy', ok ? 'Đã chép' : 'Bấm Ctrl + C'); setTimeout(() => put('r-copy', 'Chép link'), 1800); };
$('r-name').value = R.name; $('r-name').oninput = (e) => { R.name = clean(e.target.value); store(localStorage, 'san05ten', R.name); clearTimeout(R.typing); R.typing = setTimeout(tell, 400); };
/* letters typed here are not keys of the game */ for (const k of ['keydown', 'keyup']) box.addEventListener(k, (e) => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });
for (const k of ['focus', 'blur']) addEventListener(k, () => { if (R.phase === 'off') return; if (k === 'focus') calm(); tell(); look(); show(); }); document.addEventListener('visibilitychange', () => { if (R.phase !== 'off') { tell(); show(); } });
for (const id of ['o-target', 'o-sets']) $(id)?.addEventListener('change', () => { tell(); show(); });
addEventListener('pageshow', (e) => { if (e.persisted && R.phase !== 'off') location.reload(); }); /* brought back from the browser's memory: its line is dead */

/** What the page gives once the game stands: { duel, opt, msg, enter(): out of the menu and onto the court, home(): back to the menu, everything as before }. */
export const room = { R, show, enter, leave, hook(game) { R.game = game; R.loaded = true; tell(); look(); show(); } };
globalThis.phong = room; /* for a look inside: phong.R.link.story */

// opened by a link: into the room at once, while the game is still loading; the click comes later
{ const c = Q.has('phong') && !window.WEB ? readCode(Q.get('phong')) : ''; if (c.length === CODE) { const mine = store(sessionStorage, 'san05phong') === c, go = () => { if (PHONE) { Object.assign(R, { code: c, phase: 'room' }); show(); } else enter(c, mine ? 1 : 0); }; if (document.prerendering) document.addEventListener('prerenderingchange', go, { once: true }); else go(); } else if (Q.has('phong') && !window.WEB) { R.phase = 'pick'; R.why = 'Link này thiếu hoặc sai mã phòng. Bạn xin lại link, hoặc gõ mã phòng vào ô bên dưới.'; show(); } else show(); }
