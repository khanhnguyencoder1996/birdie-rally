// data.mjs : every take of the motion data, frame by frame, against what a body can do. No browser. The door every new motion has to pass.
// node gate/data.mjs [folder with motion.json, motion.bin, khang.glb] [--take <name or part of it>] [--stats] [--json <file>]
// The folder is assets/ (as motion_db.py writes it) or dist/data/ (as it is published, packed). Exit code 1 when a take fails.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { human, rigOf, fk, rot, qmul, between, sub, len, JOINTS, PAR, I } from './joints.mjs';
const HERE = fileURLToPath(new URL('.', import.meta.url));
export const glbJson = (f) => { const b = readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); };
/** The packed file of the network opened again, as src/unpack.js does it. */
export function openMotion(dir) {
  const meta = JSON.parse(readFileSync(dir + '/motion.json', 'utf8')); let b = readFileSync(dir + '/motion.bin');
  if (b[0] === 0x1f && b[1] === 0x8b) { const s = gunzipSync(b), out = Buffer.alloc(s.length); for (const a of Object.values(meta.arrays)) { const n = a.shape[0], m = a.shape.slice(1).reduce((x, y) => x * y, 1), N = n * m, w = +a.type.at(-1), at = a.offset; if (a.type !== '<i2') { s.copy(out, at, at, at + N * w); continue; } for (let c = 0; c < m; c++) for (let f = 0, k = c * n, x = 0; f < n; f++, k++) { x = x + (s[at + k] | s[at + N + k] << 8) & 0xffff; out.writeUInt16LE(x, at + 2 * (f * m + c)); } } b = out; }
  const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), arr = (k) => { const a = meta.arrays[k], n = a.shape.reduce((x, y) => x * y, 1); return new ({ '<f4': Float32Array, '<i2': Int16Array, '|u1': Uint8Array }[a.type])(buf, a.offset, n); };
  return { meta, root: arr('root'), hips: arr('hips'), con: arr('con'), q: arr('q') };
}
export function scan(dir, lim, { only = null } = {}) {
  const M = openMotion(dir), { meta } = M, nJ = JOINTS.length, glb = existsSync(dir + '/khang.glb') ? dir + '/khang.glb' : HERE + '../assets/khang.glb', rig = rigOf(glbJson(glb)), H = human(rig), floorToe = H.rest.X[I.RightToeBase][1] - H.rest.X[I.RightFoot][1];
  if (JOINTS.some((n, i) => meta.joints[i] !== n)) throw Error('the joints of motion.json are not the ones this gate knows');
  const restHip = 1.0045785903930664, toe0 = restHip + H.rest.X[I.RightToeBase][1], ank0 = restHip + H.rest.X[I.RightFoot][1]; void floorToe;
  const takes = [], stat = {}, pop = lim.play.pop, least = (n) => pop[n.replace(/^(Left|Right)/, '')] ?? pop.any;
  for (const t of meta.takes) {
    if (only && !t.name.includes(only)) continue;
    const fps = t.fps || 30, R = { name: t.name, tag: t.tag, cat: t.cat || t.kind || '', n: t.n, fps, real: !!t.real, out: {} }, P = [];
    const put = (k, f, v) => { (stat[k] ||= { v: [], real: [] }).v.push(v); if (t.real) stat[k].real.push(v); const L = lim.joints[k] || lim.joints[k.slice(2)]; if (!L) return; const [a, b] = L.range, [c, d] = L.never, o = v < a ? a - v : v > b ? v - b : 0; if (o <= 0) return; const x = R.out[k] ||= { n: 0, worst: 0, at: 0, v: 0, never: 0, f: [] }; x.n++; x.f.push(f); if (v < c || v > d) x.never++; if (o > x.worst) { x.worst = o; x.at = f; x.v = v; } };
    for (let i = 0; i < t.n; i++) {
      const f = t.start + i, L = []; for (let j = 0; j < nJ; j++) { const o = (f * nJ + j) * 4, q = [M.q[o], M.q[o + 1], M.q[o + 2], M.q[o + 3]], l = Math.hypot(...q) || 1; L.push(q.map((v) => v / l)); }
      const h = M.root[f * 3 + 2], Y = [0, Math.sin(h / 2), 0, Math.cos(h / 2)], hp = rot(Y, [M.hips[f * 3] / 1e4, M.hips[f * 3 + 1] / 1e4, M.hips[f * 3 + 2] / 1e4]); const loc = L.map((q) => q); L[0] = qmul(Y, L[0]);
      const { X, W } = fk(L, rig.t, [hp[0] + M.root[f * 3], hp[1], hp[2] + M.root[f * 3 + 1]]); P.push({ X, W, loc, con: [M.con[f * 2], M.con[f * 2 + 1]] }); const O = H.of(X, W); for (const k in O) put(k, i, O[k]);
    }
    // speeds: how fast a joint turns, how fast hands and feet go, and single frames that jump out of their neighbours
    const turn = (j, i) => i < 1 || i >= t.n ? 0 : between(P[i - 1].loc[j], P[i].loc[j]);
    for (let j = 1; j < nJ; j++) { const n = JOINTS[j], g = lim.speed[n.replace(/^(Left|Right)/, '')]; if (!g) continue; for (let i = 1; i < t.n; i++) { const d = turn(j, i), w = d * fps; const near = [i - 2, i - 1, i + 1, i + 2].map((k) => turn(j, k)).sort((a, b) => b - a); (stat['speed ' + n] ||= { v: [], real: [] }).v.push(w); if (t.real) stat['speed ' + n].real.push(w); if (w > g) { const x = R.out['speed ' + n] ||= { n: 0, worst: 0, at: 0, v: 0, never: 0, f: [] }; x.n++; x.never++; x.f.push(i); if (w > x.worst) { x.worst = w; x.at = i; x.v = w; } } if (d > least(n) * (fps < 45 ? lim.jump.slow : 1) && d > lim.jump.times * Math.max(near[1], .5)) { const x = R.out['jump ' + n] ||= { n: 0, worst: 0, at: 0, v: 0, never: 0, f: [] }; x.n++; x.never++; x.f.push(i); if (d > x.worst) { x.worst = d; x.at = i; x.v = d; } } } }
    for (const [n, g] of Object.entries(lim.way)) for (let i = 1; i < t.n; i++) { const v = len(sub(P[i].X[I[n]], P[i - 1].X[I[n]])) * fps; (stat['way ' + n] ||= { v: [], real: [] }).v.push(v); if (t.real) stat['way ' + n].real.push(v); if (v > g) { const x = R.out['way ' + n] ||= { n: 0, worst: 0, at: 0, v: 0, never: 0, f: [] }; x.n++; x.never++; x.f.push(i); if (v > x.worst) { x.worst = v; x.at = i; x.v = v; } } }
    // feet: in the floor, and a planted one that travels
    for (const [s, k] of [['Left', 0], ['Right', 1]]) {
      const a = I[s + 'Foot'], b = I[s + 'ToeBase']; let from = null;
      for (let i = 0; i <= t.n; i++) {
        if (i < t.n) { const sink = Math.max(toe0 - P[i].X[b][1], ank0 - P[i].X[a][1]); (stat['foot in the floor'] ||= { v: [], real: [] }).v.push(sink * 100); if (sink > lim.feet.sink) { const x = R.out[s[0] + ' foot in the floor'] ||= { n: 0, worst: 0, at: 0, v: 0, never: 0, f: [] }; x.n++; x.f.push(i); if (sink > lim.feet.sinkNever) x.never++; if (sink > x.worst) { x.worst = sink; x.at = i; x.v = sink * 100; } } }
        const on = i < t.n && P[i].con[k]; if (on && from === null) from = i; if (!on && from !== null) { const A = P[from].X[b], B = P[i - 1].X[b], d = Math.hypot(A[0] - B[0], A[2] - B[2]); if (i - from > 2) { (stat['planted foot travels'] ||= { v: [], real: [] }).v.push(d * 100); const most = lim.feet.slide + lim.feet.slidePerSecond * (i - from) / fps; if (d > most) { const x = R.out[s[0] + ' planted foot travels'] ||= { n: 0, worst: 0, at: 0, v: 0, never: 0, f: [] }; x.n += i - from; x.never++; x.f.push(from, i - 1); if (d > x.worst) { x.worst = d; x.at = from; x.v = d * 100; } } } from = null; }
      }
    }
    R.bad = Object.entries(R.out).filter(([, x]) => x.never || x.n >= lim.takeFrames && 100 * x.n / t.n > lim.takeShare).map(([k, x]) => ({ k, share: +(100 * x.n / t.n).toFixed(1), v: +x.v.toFixed(1), at: x.at, from: x.f[0], to: x.f.at(-1), never: x.never })); takes.push(R);
  }
  return { takes, stat, frames: takes.reduce((a, t) => a + t.n, 0) };
}
/** Rows of the gate's table: one for each measure, the value being how many takes fail it. */
export function rows(res, lim) {
  const g = {}; for (const t of res.takes) for (const b of t.bad) (g[b.k] ||= []).push({ ...b, take: t.name, n: t.n, tag: t.tag, cat: t.cat }); const all = new Set([...Object.keys(res.stat).filter((k) => !/^(speed|way) |^foot in|^planted/.test(k)), ...JOINTS.slice(1).filter((n) => lim.speed[n.replace(/^(Left|Right)/, '')]).flatMap((n) => ['speed ' + n, 'jump ' + n]), ...Object.keys(lim.way).map((n) => 'way ' + n), 'L foot in the floor', 'R foot in the floor', 'L planted foot travels', 'R planted foot travels']);
  return [...all].filter((k) => g[k] || !/^(speed|way|jump) /.test(k) || true).map((k) => { const L = (g[k] || []).sort((a, b) => b.share - a.share), w = [...L].sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0]; return { part: 'data', name: k, value: L.length, unit: 'takes', limit: 0, pass: !L.length, worst: w ? `${w.take} frame ${w.at} of ${w.n}: ${w.v}` : '', list: L.map((x) => `${x.take} ${x.share} % (${x.from}-${x.to}) worst ${x.v} at ${x.at}`) }; });
}
const UNIT = (k) => /^speed/.test(k) ? 'degrees a second' : /^way/.test(k) ? 'm/s' : /foot in the floor|planted foot/.test(k) ? 'cm' : 'degrees', side = (k) => k.replace(/^R /, 'right ').replace(/^L /, 'left ').replace(/^speed (\w+)/, '$1 turns too fast').replace(/^jump (\w+)/, '$1 jumps in one frame').replace(/^way (\w+)/, '$1 travels too fast');
/** Frames as ranges: 3-8, 12, 20-31. */
const ranges = (f) => { const s = [...new Set(f)].sort((a, b) => a - b), o = []; for (const x of s) { const l = o.at(-1); if (l && x - l[1] <= 1) l[1] = x; else o.push([x, x]); } return o.map(([a, b]) => a === b ? '' + a : a + '-' + b); };
/** One take told in plain words: what is wrong, how far, against what, in which frames; then what is only near its limit. */
export function plain(t, lim, note = '') {
  const says = (k) => lim.joints[k]?.says || lim.joints[k.slice(2)]?.says || '', bound = (k, v) => { const L = lim.joints[k] || lim.joints[k.slice(2)]; if (L) return `a body reaches ${L.range[0]} to ${L.range[1]}, never past ${v < 0 ? L.never[0] : L.never[1]}`; const n = k.split(' ')[1]?.replace(/^(Left|Right)/, ''); if (/^speed/.test(k)) return `at most ${lim.speed[n]}`; if (/^way/.test(k)) return `at most ${lim.way[k.slice(4)]}`; if (/^jump/.test(k)) return 'out of line with the frames round it'; if (/in the floor/.test(k)) return `at most ${lim.feet.sink * 100}`; return `at most ${lim.feet.slide * 100} and ${lim.feet.slidePerSecond * 100} for each second it stands`; };
  const bad = new Set(t.bad.map((b) => b.k)), line = (k) => { const x = t.out[k], r = ranges(x.f); return `${side(k)}: ${x.v.toFixed(Math.abs(x.v) < 10 ? 1 : 0)} ${UNIT(k)} at frame ${x.at} (${bound(k, x.v)}). Frames ${r.slice(0, 14).join(', ')}${r.length > 14 ? ' and ' + (r.length - 14) + ' more places' : ''}: ${(100 * x.n / t.n).toFixed(0)} % of the take.${says(k) ? ' ' + says(k) : ''}`; }, by = (a, b) => (t.out[b].never - t.out[a].never) || (t.out[b].n - t.out[a].n), K = Object.keys(t.out).sort(by);
  const W = K.filter((k) => bad.has(k)), N = K.filter((k) => !bad.has(k)); return [`${W.length ? 'NO GO' : 'GO'} ${t.name}: ${t.n} frames, ${(t.n / t.fps).toFixed(2)} s, ${t.fps} a second${note ? ' [' + note + ']' : ''}. Frames count from 0.`, ...(W.length ? ['', 'WRONG:'] : []), ...W.map((k, i) => `${String(i + 1).padStart(2)}. ${line(k)}`), ...(N.length ? ['', `past the everyday range for under ${lim.takeShare} % of the take (allowed):`] : []), ...N.map((k) => '    ' + line(k).replace(/( % of the take\.).*$/, '$1'))].join('\n');
}
if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].replaceAll('/', '\\').toLowerCase()) {
  const a = process.argv.slice(2), opt = (k) => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; }, dir = a[0] && !a[0].startsWith('--') ? a[0].replace(/[\\/]$/, '') : HERE + '../assets', lim = JSON.parse(readFileSync(HERE + 'limits.json', 'utf8')), t0 = Date.now(), res = scan(dir, lim, { only: opt('--take') });
  if (a.includes('--stats')) { const p = (v, q) => v.length ? v[Math.min(v.length - 1, Math.floor(v.length * q))].toFixed(0).padStart(5) : '    -'; for (const [k, s] of Object.entries(res.stat)) { s.v.sort((x, y) => x - y); s.real.sort((x, y) => x - y); const L = lim.joints[k] || lim.joints[k.slice(2)], out = (v) => L ? (100 * v.filter((x) => x < L.range[0] || x > L.range[1]).length / Math.max(1, v.length)).toFixed(2).padStart(6) + ' %' : ''; console.log(k.padEnd(26), 'all  min' + p(s.v, 0) + ' p1' + p(s.v, .01) + ' p50' + p(s.v, .5) + ' p99' + p(s.v, .99) + ' p99.9' + p(s.v, .999) + ' max' + p(s.v, .99999), ' out', out(s.v), ' | recorded people p1' + p(s.real, .01) + ' p50' + p(s.real, .5) + ' p99' + p(s.real, .99) + ' p99.9' + p(s.real, .999) + ' max' + p(s.real, .99999), 'out', out(s.real)); } }
  const T = rows(res, lim).filter((r) => !r.pass), bad = res.takes.filter((t) => t.bad.length);
  if (a.includes('--plain')) { console.log(res.takes.map((t) => plain(t, lim, opt('--note') || '')).join('\n\n')); process.exit(bad.length ? 1 : 0); }
  if (!a.includes('--stats')) { for (const t of bad) console.log('FAIL', t.name.padEnd(16), t.tag, t.cat, t.n + ' frames:', t.bad.map((b) => `${b.k} ${b.v} at ${b.at} (${b.share} %, frames ${b.from}-${b.to})`).join('; ').slice(0, 400)); }
  console.log(`${res.takes.length} takes, ${res.frames} frames, ${((Date.now() - t0) / 1000).toFixed(1)} s: ${bad.length} takes fail${bad.length ? ' (' + T.slice().sort((x, y) => y.value - x.value).slice(0, 12).map((r) => r.name + ' ' + r.value).join(', ') + ')' : ''}`);
  if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ rows: rows(res, lim), takes: bad.map(({ out, ...t }) => t) })); process.exitCode = bad.length ? 1 : 0;
}
