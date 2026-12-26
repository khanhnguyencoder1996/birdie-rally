// npm run build : the game as a static page in dist/ (what Vercel serves). npm run dev : the same, served on http://localhost:5173
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const OUT = 'dist', hall = readFileSync('src/hall.js', 'utf8');
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT + '/data', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', outfile: OUT + '/game.js', logLevel: 'warning' });

// A constant that was taken out while something still asks for it (a page then breaks only when that line is reached): renamed by the packer is what is declared, so what keeps its name in capitals is not
{ const t = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/ .*$/gm, '').replace(/(['"])(?:\\.|(?!\1)[^\n])*\1/g, '0'), caps = (s) => new Set([...t(s).matchAll(/(?<![\w$.'"`#-])([A-Z][A-Z_0-9]{2,})\b(?!\s*:)/g)].map((m) => m[1])), r = await build({ entryPoints: ['src/main.js'], bundle: true, minifyIdentifiers: true, format: 'esm', write: false, external: ['three', 'three/*'], logLevel: 'silent' });
  const mine = caps(readdirSync('src').filter((n) => n.endsWith('.js')).map((n) => readFileSync('src/' + n, 'utf8')).join('\n')), left = [...caps(r.outputFiles[0].text)].filter((n) => mine.has(n) && !(n in globalThis) && !/^(NUM_|USE_|BRDF_|RECIPROCAL|SCRIPT|STYLE|INPUT|SELECT)/.test(n)); if (left.length) { console.error('names nobody declares:', left.join(', ')); process.exit(1); } }

// models, motion, and only the pictures the hall uses
const files = ['fonts/archivo-latin.woff2', 'fonts/archivo-viet.woff2', 'motion.json', 'motion.bin', 'grasp.json', 'shuttle.glb', 'hall.glb', 'khang.glb', 'minh.glb', 'crowd.bin', ...readdirSync('assets/tex').filter((n) => hall.includes(n) || n.startsWith('lm_')).map((n) => 'tex/' + n)];
/** Asked for only when doubles are chosen (main.js, four()): not part of the first wait. */
const later = ['nam.glb', 'huy.glb'].filter((n) => existsSync('assets/' + n)), sizes = {}, marks = {};
/** Ten signs made from what is in it. Every file is asked for with its own: a new version of the game brings what has changed, the rest stays in the browser's cache. */
const mark = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10), hash = createHash('sha256'); let total = 0;
for (const n of [...files, ...later]) { const to = `${OUT}/data/${n.replace('/', '_')}`; const small = 'assets/web/' + n; cpSync(existsSync(small) ? small : 'assets/' + n, to); /* assets/web: the players packed small for the network */ { const b = readFileSync(to); hash.update(b); marks[n] = mark(b); sizes[n] = b.length; } if (!later.includes(n)) total += sizes[n]; }
hash.update(readFileSync(OUT + '/game.js')); const v = hash.digest('hex').slice(0, 10); // the mark of the whole, on game.js: two who play together must have the same (src/net.js)

const loader = `<script>{const T=${total},L=${JSON.stringify(Object.fromEntries(later.map((n) => [n, sizes[n]])))},V=${JSON.stringify(Object.fromEntries(Object.entries(marks).filter(([n]) => !n.startsWith('fonts/'))))};let got=0,bad=0;
const get=async(n,see)=>{const r=await fetch('data/'+n.replace('/','_')+'?v='+V[n]);if(!r.ok)throw Error(n+' '+r.status);const R=r.body.getReader(),a=[];let l=0;for(;;){const{done,value}=await R.read();if(done)break;a.push(value);l+=value.length;if(L[n]){see&&see(l/L[n]);continue}got+=value.length;if(!bad)loading(got/T)}const o=new Uint8Array(l);let k=0;for(const x of a){o.set(x,k);k+=x.length}return o.buffer};
window.FILES=(n,see)=>get(n,see).catch((e)=>{if(!L[n])bad=1;console.warn(e);throw Error('mạng bị ngắt. Tải lại trang nhé.')})}</script>`;
let page = readFileSync('src/shell.html', 'utf8');
page = page.replace('<title>Đang mở…</title>', '<title>Birdie Rally</title><meta name="theme-color" content="#1f6b4e"><link rel="preload" as="font" type="font/woff2" crossorigin href="data/fonts_archivo-latin.woff2?v=' + marks['fonts/archivo-latin.woff2'] + '"><meta name="description" content="Birdie Rally: cầu lông 3D nhìn từ sau lưng vận động viên, chơi ngay trong trình duyệt trên máy tính và điện thoại.">');
page = page.replace(/__FONT__([\w-]+\.woff2)/g, (_, n) => `data/fonts_${n}?v=${marks['fonts/' + n]}`);
page = page.replace('__MAIN__', () => loader + `<script type="module" src="game.js?v=${v}"></script>`);
writeFileSync(OUT + '/index.html', page);
console.log(`dist/ ${files.length} data files, ${(total / 1e6).toFixed(1)} MB${later.length ? `, for doubles ${(later.reduce((a, n) => a + sizes[n], 0) / 1e6).toFixed(1)} MB more` : ''}, version ${v}`);

if (process.argv.includes('--serve')) {
  const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
  const port = +(process.env.PORT || 5173);
  createServer((q, r) => { try { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.includes('..')) throw 0; const f = join(OUT, /[\\/]$/.test(p) ? p + 'index.html' : p), b = readFileSync(f); r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end('404'); } }).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
}
