/** The motion data as it travels (work/pack_motion.py): gzip over the changes from frame to frame, channel after channel, first all the low bytes, then the high ones. Anything else goes through as it is. */
export async function unpack(meta, buf) {
  const b = new Uint8Array(buf); if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  const s = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), out = new Uint8Array(s.length); let at = 0;
  for (const a of Object.values(meta.arrays).sort((p, q) => p.offset - q.offset)) {
    const n = a.shape[0], m = a.shape.slice(1).reduce((x, y) => x * y, 1), N = n * m, w = +a.type.at(-1); at = a.offset;
    if (a.type !== '<i2') { out.set(s.subarray(at, at + N * w), at); continue; }
    const v = new Int16Array(out.buffer, at, N), hi = at + N; for (let c = 0; c < m; c++) for (let f = 0, k = c * n, x = 0, i = c; f < n; f++, k++, i += m) { x = x + (s[at + k] | s[hi + k] << 8) & 0xffff; v[i] = x; }
  }
  return out.buffer;
}
