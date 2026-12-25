// gate.mjs : GO or NO GO. bash gate/gate.sh [page] [--only data|body|rules] [--jobs a,b] [--pages 4] [--write-base] [--no-base] [--all]
// page: dist/index.html of this copy (built first, the very files the players get) or another one: a path under the served folder, or old/<commit>.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { execFileSync, spawnSync } from 'node:child_process';
import { scan, rows as dataRows, glbJson } from './data.mjs'; import { HERE, ROOT, COPY, dataOf, endAll, address, named } from './page.mjs'; import { JOBS, run } from './jobs.mjs'; import { body, rules } from './rows.mjs';
const A = process.argv.slice(2), opt = (k) => { const i = A.indexOf(k); return i < 0 ? null : A[i + 1]; }, has = (k) => A.includes(k), t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(0);
const VAL = new Set(['--only', '--jobs', '--pages']), given = A.find((a, i) => !a.startsWith('--') && !VAL.has(A[i - 1])), only = opt('--only'), pages = +(opt('--pages') || 4), lim = JSON.parse(readFileSync(HERE + 'limits.json', 'utf8'));
// one new take, before it is merged: the plain list, nothing else
if (has('--file')) { const py = process.env.GATE_PYTHON || 'E:/roblox-shorts/.venv-vieneu/Scripts/python.exe', r = spawnSync(py, ['-X', 'utf8', HERE + 'data.py', ...A.filter((a, i) => a !== '--only' && A[i - 1] !== '--only')], { stdio: 'inherit' }); process.exit(r.status ?? 2); }
// which page
let page = `${COPY}/dist/index.html`;
if (!given) execFileSync('node', ['build.mjs'], { cwd: HERE + '..', stdio: 'ignore' });
else page = named(given);
const stamp = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '_'), OUT = `${HERE}out/${stamp}/`; mkdirSync(OUT, { recursive: true }); console.log(`gate: ${address(page)}`);
// the data, then the pages, at most four at a time
const R = [], res = [], want = new Set((opt('--jobs') || '').split(',').filter(Boolean)), jobs = only === 'data' ? [] : JOBS.filter((j) => (!want.size || want.has(j.id)) && !(only === 'body' && (j.real || j.two || ['hold', 'serve', 'match'].includes(j.id)))).sort((a, b) => b.cost - a.cost);
if (!want.size && (!only || only === 'data')) { const d = scan(dataOf(page), lim); R.push(...dataRows(d, lim)); for (const n of ['khang', 'minh']) { /* packed or not, the racket sits in the hand at the same place */ const f = dataOf(page) + '/' + n + '.glb'; if (!existsSync(f)) continue; const [x, y] = [HERE + '../assets/' + n + '.glb', f].map((g) => glbJson(g).nodes.find((k) => /_Racket$/.test(k.name || ''))), c = 100 * Math.hypot(...[0, 1, 2].map((i) => (x.translation?.[i] || 0) - (y.translation?.[i] || 0))) + 100 * Math.abs((y.scale?.[0] ?? 1) - 1); R.push({ part: 'data', name: 'racket beside its place in the hand, ' + n, value: +c.toFixed(2), unit: 'cm', limit: .1, pass: c <= .1, worst: '' }); } writeFileSync(OUT + 'data.json', JSON.stringify(d.takes.filter((t) => t.bad.length).map(({ out, ...t }) => t))); process.stderr.write(`  data ${sec()} s\n`); }
{
  const L = [...jobs]; await Promise.all(Array.from({ length: Math.min(pages, L.length) }, async () => {
    for (let j; (j = L.shift());) {
      let r; for (let k = 0; k < 2; k++) { try { r = await run(j, page); break; } catch (e) { r = { id: j.id, seed: j.seed, died: String(e.message || e).slice(0, 300) }; if (!/no browser|the page is gone|does not open/.test(r.died)) break; } }
      res.push(r); process.stderr.write(`  ${j.id} ${r.died ? 'DIED: ' + r.died : (r.took || 0).toFixed(0) + ' s'} (at ${sec()} s)\n`);
    }
  })); await endAll();
}
if (jobs.length) { writeFileSync(OUT + 'pages.json', JSON.stringify(res)); if (!only || only === 'body') R.push(...body(res, lim)); if (!only || only === 'rules') R.push(...rules(res, lim, want)); }
// nothing may get worse than the version that is published, by more than chance
const BASE = HERE + 'base.json';
if (has('--write-base')) { writeFileSync(BASE, JSON.stringify({ page: address(page), at: stamp, rows: Object.fromEntries(R.map((r) => [r.part + ' ' + r.name, { value: r.value, noise: r.noise || 0 }])) }, null, 1)); console.log('base written'); }
else if (existsSync(BASE) && !has('--no-base')) { const b = JSON.parse(readFileSync(BASE, 'utf8')).rows; for (const r of R) { const o = b[r.part + ' ' + r.name]; if (!o || o.value === null || r.value === null) continue; r.base = o.value; const d = (r.value - o.value) * (r.more ? -1 : 1), chance = Math.max(3 * Math.hypot(o.noise || 0, r.noise || 0), r.slack ?? 0, 1e-9); if (d > chance) r.worse = true; } }
// the table
const show = (v) => v === null || v === undefined ? '-' : typeof v === 'number' ? String(+v.toFixed(Math.abs(v) < 10 ? 2 : Math.abs(v) < 100 ? 1 : 0)) : String(v), quiet = (r) => r.part === 'data' && r.pass && !r.worse && !has('--all'), lines = []; let part = '';
for (const r of R) {
  if (quiet(r)) continue; if (r.part !== part) { part = r.part; lines.push('', part.toUpperCase().padEnd(38) + 'value'.padStart(9) + 'limit'.padStart(11) + 'published'.padStart(11) + '          worst moment'); }
  lines.push(r.name.slice(0, 37).padEnd(38) + (show(r.value) + (r.unit === '%' ? ' %' : '')).padStart(9) + ((r.more ? '>= ' : '<= ') + show(r.limit)).padStart(11) + show(r.base).padStart(11) + '  ' + (!r.pass ? r.worse ? 'FAIL, WORSE' : 'FAIL' : r.worse ? 'WORSE' : 'PASS').padEnd(11) + '   ' + (r.worst || '').slice(0, 150));
}
// GO: every measure is inside its limit. GO WITH DEBTS: nothing is worse than the published version, and what still fails failed there too (each release raises the reference: a debt can only shrink). NO GO: something outside its limit got worse, or something fails that was sound. (Worse but still within what people do is shown, and lets it pass.)
const debts = R.filter((r) => !r.pass && !r.worse), hidden = R.filter(quiet).length, clean = R.length > 0 && R.every((r) => r.pass), go = clean || R.length > 0 && !has('--no-base') && !R.some((r) => r.worse && !r.pass) && debts.every((r) => r.base !== undefined); if (hidden) lines.push('', `(data: ${hidden} more measures that no take fails)`);
if (go && !clean) lines.push('', 'Known debts, none of them worse than what is published:', ...debts.map((r) => `  ${r.name}: ${show(r.value)} (limit ${show(r.limit)}, published ${show(r.base)})`));
lines.push('', `${clean ? 'GO' : go ? 'GO WITH DEBTS' : 'NO GO'}: ${R.length} measures, ${R.filter((r) => !r.pass).length} fail, ${R.filter((r) => r.worse).length} worse than the published version. ${sec()} s, report ${OUT.replaceAll('\\', '/')}report.json`);
console.log(lines.join('\n')); writeFileSync(OUT + 'table.txt', lines.join('\n')); writeFileSync(OUT + 'report.json', JSON.stringify({ page: address(page), at: stamp, go, seconds: +sec(), rows: R }, null, 1)); process.exit(go ? 0 : 1);
