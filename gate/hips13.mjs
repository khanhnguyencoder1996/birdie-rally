// node hips13.mjs : highest and lowest hips of every take, with how fast they move up and down
import { readFileSync } from 'node:fs';
const D = JSON.parse(readFileSync('../assets/motion.json', 'utf8')), b = readFileSync('../assets/motion.bin'), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
if (process.argv[2] === 'k') { console.log(Object.keys(D).join(' ')); console.log(Object.entries(D.arrays).map(([k, a]) => k + ':' + a.type + a.shape + '*' + a.scale).join(' | ')); console.log(JSON.stringify(D.takes[0]).slice(0, 400)); process.exit(); }
const H = D.arrays.hips || D.arrays.root, T = H.type === '<i2' ? Int16Array : Float32Array, N = H.shape[0], w = H.shape[1], x = new T(ab, H.offset, N * w), sc = H.scale || 1; const out = [];
for (const t of D.takes) { let lo = 9, hi = -9, v = 0; const s = t.start, n = t.n ?? t.len ?? t.frames; for (let i = s; i < s + n; i++) { const y = x[i * w + 1] * sc; lo = Math.min(lo, y); hi = Math.max(hi, y); if (i > s) v = Math.max(v, Math.abs(y - x[(i - 1) * w + 1] * sc) * 60); } out.push([t.name, lo, hi, v]); }
out.sort((a, b) => b[2] - a[2]); for (const o of out.slice(0, 40)) console.log(o[0].padEnd(28), o.slice(1).map((q) => q.toFixed(2)).join(' '));
