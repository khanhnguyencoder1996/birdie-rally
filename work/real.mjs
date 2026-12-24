// real.mjs : open(url, { w, h, port }) -> a page driven by real mouse and key events, in real time
import { spawn } from 'node:child_process'; import { writeFileSync } from 'node:fs';
export const sleep = (t) => new Promise((r) => setTimeout(r, t));
export const HERE = 'http://127.0.0.1:8821/court_05/work/main.html';
const VK = { Escape: 27, Space: 32, Tab: 9, Enter: 13, ShiftLeft: 16, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };
export async function open(url = HERE, { w = +(process.env.W || 1280), h = +(process.env.H || 720), port = 9396, wipe = true } = {}) {
  const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--no-first-run', '--user-data-dir=F:/roblox-shorts-luu-tru/_tam_goc/chrome_bad_' + port, ...(process.env.CPU ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11']), '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--remote-debugging-port=' + port, `--window-size=${w},${h}`, 'about:blank'], { stdio: 'ignore' });
  let tg; for (let i = 0; i < 80 && !tg; i++) { await sleep(150); try { tg = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {} }
  const ws = new WebSocket(tg.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r)); let id = 0; const wait = new Map(), errs = [];
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id) return wait.get(m.id)?.(m); if (m.method === 'Runtime.exceptionThrown') { const t = (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 500); errs.push(t); console.log('EXC', t); } if (m.method === 'Runtime.consoleAPICalled' && /error|warn/.test(m.params.type)) errs.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); setTimeout(() => r({ late: method }), /^Input/.test(method) ? 1500 : 6000); /* Chrome now and then never answers a mouse event or a screenshot */  ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) { errs.push(r.result.exceptionDetails.exception?.description); return 'EXC ' + r.result.exceptionDetails.exception?.description; } return r.result?.result?.value; };
  await send('Runtime.enable'); await send('Page.enable'); if (process.env.LOCK) { await send('Page.bringToFront'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); } /* with focus the page really holds the pointer */ const P = { ev, send, errs, sleep, x: w / 2, y: h / 2, btn: 0 };
  P.size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await P.size(w, h);
  P.load = async (u = url) => { await send('Page.navigate', { url: u }); await sleep(300); for (let i = 0; i < 300; i++) { if (await ev('!!globalThis.qa&&(!document.getElementById("go").hidden||qa.S.auto)') === true) return; await sleep(150); } console.log('NOT LOADED', await ev('document.title')); };
  await P.load(); if (wipe) { await ev('localStorage.clear()'); await P.load(); }
  const M = (type, o = {}) => send('Input.dispatchMouseEvent', { type, x: P.x, y: P.y, buttons: P.btn, ...o }), B = { left: 1, right: 2 };
  P.down = (b = 'left') => { P.btn |= B[b]; return M('mousePressed', { button: b, clickCount: 1 }); }; P.up = (b = 'left') => { P.btn &= ~B[b]; return M('mouseReleased', { button: b, clickCount: 1 }); };
  P.move = async (dx, dy, n = 6) => { for (let i = 0; i < n; i++) { P.x += dx / n; P.y += dy / n; await M('mouseMoved'); await sleep(10); } };
  P.click = async (x, y) => { P.x = x; P.y = y; await M('mouseMoved'); await P.down(); await sleep(40); await P.up(); };
  P.wheel = (dy) => M('mouseWheel', { deltaX: 0, deltaY: dy });
  /** A real click on an element, scrolled into sight as a person would. */
  P.on = async (sel) => { const b = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return{x,y,ok:!!t&&(t===e||e.contains(t)||t.contains(e)),w:r.width}})()`); if (!b?.w) return false; await P.click(b.x, b.y); return b.ok; };
  P.pick = (sel, v) => ev(`(()=>{const e=document.querySelector('${sel}');e.value='${v}';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return e.value})()`);
  P.kd = (c) => send('Input.dispatchKeyEvent', { type: 'keyDown', code: c, key: c === 'Space' ? ' ' : /^Key/.test(c) ? c.slice(3).toLowerCase() : c, windowsVirtualKeyCode: VK[c] || c.charCodeAt(3) }); P.ku = (c) => send('Input.dispatchKeyEvent', { type: 'keyUp', code: c, key: c === 'Space' ? ' ' : /^Key/.test(c) ? c.slice(3).toLowerCase() : c, windowsVirtualKeyCode: VK[c] || c.charCodeAt(3) });
  P.key = async (c, ms = 60) => { if (c === 'Escape' && await ev('!!document.pointerLockElement')) { await ev('document.exitPointerLock()'); await sleep(ms); return; } /* there the browser itself takes the first Esc */ await P.kd(c); await sleep(ms); await P.ku(c); };
  P.shot = async (f) => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 }); if (!r.result) return console.log('no picture', f); writeFileSync(f, Buffer.from(r.result.data, 'base64')); };
  P.until = async (x, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(`!!(${x})`) === true) return true; await sleep(40); } return false; };
  P.close = async () => { ch.kill(); await sleep(200); };
  return P;
}
