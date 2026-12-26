// menu.mjs : the page as a player opens it (nothing of the test switches), with real clicks and real keys: start, play, pause, back, practice, a new match.
import { open, address, sleep } from './page.mjs';
export async function menu(page) {
  const url = address(page), wrong = [], told = [], P = await open(url + (url.includes('?') ? '&' : '?') + 'empty&level=easy', { still: false, real: true, see: 'draw', w: 960, h: 540 }), seen = (id) => `(()=>{const e=document.getElementById('${id}');return !!e&&!e.hidden&&e.getClientRects().length>0&&(e.id==='menu'||getComputedStyle(e).visibility!=='hidden')})()`;
  /* since 26/12/2026 a match that stands still has its own button to go on, and practice is chosen on the first screen */
  const onward = async () => P.press(await P.ev(seen('back')) ? '#back' : '#go'), toFirst = async () => { if (await P.ev(seen('home'))) { await P.press('#home'); await P.until(seen('drillgo'), 6000); await sleep(300); } };
  const must = async (what, x, ms = 4000) => { if (await P.until(x, ms)) return true; wrong.push(what); return false; };
  try {
    if (!await P.until(`window.qa&&${seen('go')}`, 90000)) return { wrong: ['the page never shows its start button' + (P.errors[0] ? ': ' + P.errors[0] : '')] }; await P.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (!await P.ev(seen('menu'))) wrong.push('no menu when the page opens');
    // start: the menu goes, and stays away by itself
    await P.press('#go'); await must('the start button does not start', `!${seen('menu')}&&!qa.S.paused`); const t0 = await P.ev('qa.game.t'); for (let i = 0; i < 12; i++) { await sleep(200); if (await P.ev(seen('menu'))) { wrong.push('the menu opens by itself ' + ((i + 1) * .2).toFixed(1) + ' s after the start'); break; } } const t1 = await P.ev('qa.game.t'); if (!(t1 > t0)) wrong.push('the clock of the game stands still after the start'); told.push(`${(t1 - t0).toFixed(1)} s of play in 2.4 s`);
    // a key held moves him (between two rallies or before a service he walks as well), a click is taken
    await P.ev(`(()=>{const g=qa.game;g.reset(1);qa.place();qa.bot.serveAt=g.t+99;return 1})()`); await sleep(500); const a = await P.ev('[qa.user.pos.x,qa.user.pos.z]'); await P.key('KeyA', 0, 'down'); await P.until(`Math.hypot(qa.user.pos.x-(${a[0]}),qa.user.pos.z-(${a[1]}))>.2`, 25000); /* a computer at work on other pages draws few pictures a second: wait for the step, not for the clock */ await P.key('KeyA', 0, 'up'); const b = await P.ev('[qa.user.pos.x,qa.user.pos.z]'); if (!(Math.hypot(b[0] - a[0], b[1] - a[1]) > .15)) wrong.push(`the key A does not move him (${Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(2)} m)`);
    if (!await P.until('!qa.S.keys.size', 1500)) wrong.push('a key let go is still held');
    // pause and back
    const pause = async () => { if (await P.ev('!!document.pointerLockElement')) await P.ev('document.exitPointerLock()'); else await P.key('Escape'); }; await pause(); if (await must('Escape does not open the menu', `${seen('menu')}&&qa.S.paused`)) { const p0 = await P.ev('qa.game.t'); await sleep(500); if (await P.ev('qa.game.t') > p0 + .05) wrong.push('the game runs on behind the menu'); await sleep(1300); await onward(); await must('he cannot go back into the game', `!${seen('menu')}&&!qa.S.paused`); }
    // the window loses the focus: the menu; and back
    await P.ev(`dispatchEvent(new Event('blur'))`); if (await must('no pause when the window loses the focus', seen('menu'))) { await sleep(1300); await toFirst(); await P.press('#drillgo'); if (await must('practice does not start', `!${seen('menu')}&&!!qa.game.drill`)) { await pause(); await must('no menu out of practice', seen('menu')); await sleep(1300); } else await onward(); await P.press('#new'); await must('no new match out of the menu', `!${seen('menu')}&&!qa.game.drill&&!qa.game.score[0]&&!qa.game.score[1]`); }
    // the end of a match: the card, and once more
    if (await P.ev(`(()=>{const g=qa.game;g.target=1;g.need=1;g.score=[${'g.target+8'},0];g.last=0;g.state='serve';if(!g.give)return 0;g.give(0,'in',{x:0,y:0,z:-3});return 1})()`) && await must('no card at the end of a match', seen('end'), 30000)) { await sleep(900); await P.press('#again'); await must('no second match after the card', `!${seen('end')}&&!${seen('menu')}&&!qa.game.over&&!qa.game.score[0]`, 10000); }
    if (P.errors.length) wrong.push('errors: ' + P.errors.slice(0, 2).join(' | '));
  } catch (e) { wrong.push(String(e.message || e).slice(0, 200)); } finally { await P.end(); }
  return { wrong, told: told.join('; ') };
}
