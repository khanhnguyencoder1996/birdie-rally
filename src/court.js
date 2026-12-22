// The playing surface's lines, the net and its posts, contact shadows. The hall around it is a baked model.
import * as T from 'three';
export function canvas(w, h, paint, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
export function net(scene) {
  const g = new T.Group(); scene.add(g);
  const weave = canvas(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.strokeStyle = 'rgba(28,20,16,1)'; c.lineWidth = 5; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 256); c.moveTo(0, i * 32); c.lineTo(256, i * 32); c.stroke(); } });
  weave.wrapS = weave.wrapT = T.RepeatWrapping; weave.repeat.set(6.06 / .152, .725 / .152); weave.generateMipmaps = true;
  const sag = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + .026 * (p.getX(i) / 3.03) ** 2); geo.computeVertexNormals(); return geo; };
  const mesh = new T.Mesh(sag(new T.PlaneGeometry(6.06, .725, 60, 6)), new T.MeshStandardMaterial({ map: weave, transparent: true, side: T.DoubleSide, roughness: .9, depthWrite: false })); mesh.position.y = 1.124; g.add(mesh);
  const white = new T.MeshStandardMaterial({ color: 0xf4f3ee, roughness: .8 }), tape = new T.Mesh(sag(new T.BoxGeometry(6.06, .038, .008, 60, 1, 1)), white); tape.position.y = 1.505; tape.castShadow = true; g.add(tape);
  const cord = new T.Mesh(sag(new T.BoxGeometry(6.06, .008, .006, 60, 1, 1)), new T.MeshStandardMaterial({ color: 0x2a211c, roughness: .9 })); cord.position.y = .764; g.add(cord);
  for (const s of [-1, 1]) { const e = new T.Mesh(new T.BoxGeometry(.03, .77, .006), white); e.position.set(s * 3.015, 1.16, 0); g.add(e); }
  return g;
}
export function surface(size = 22) { // plain stand-in until the baked hall is in
  return canvas(2048, 2048, (c, w) => { const k = w / size; c.scale(k, k); c.translate(size / 2, size / 2); const r = (x, z, a, b, col) => { c.fillStyle = col; c.fillRect(x, z, a, b); }; r(-11, -11, 22, 22, '#8d6b4a'); r(-4.6, -8.4, 9.2, 16.8, '#1d6b52'); lines(r); });
}
export function lines(r, L = '#f3f4ec') { for (const s of [-1, 1]) { for (const x of [2.59, 3.05]) r(x * s - .02 * (s > 0 ? 2 : 0), -6.7, .04, 13.4, L); for (const z of [1.98, 5.94, 6.7]) r(-3.05, z * s - (s > 0 ? .04 : 0), 6.1, .04, L); r(-.02, s > 0 ? 1.98 : -6.7, .04, 4.72, L); } }
