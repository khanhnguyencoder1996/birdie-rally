// filmstrip of play into one canvas: window.strip({ from, every, n, cols, views, w, h })
window.strip = async ({ until = null, from = 0, every = .1, n = 12, cols = 4, view = 0, w = 640, h = 360, level = 'hard', seed = 1, server = 0 }) => {
  const Q = window.qa; let s = seed; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  Q.setPilot(level); Q.game.reset(server); Q.place(); Q.S.view = view; Q.S.idle = true; document.getElementById('menu').hidden = true; document.body.classList.add('live');
  Q.renderer.setPixelRatio(1); Q.renderer.setSize(w, h, false); Q.hall.size?.(w, h, 1); Q.cam.aspect = w / h; Q.cam.updateProjectionMatrix();
  const c = document.createElement('canvas'); c.width = cols * w; c.height = Math.ceil(n / cols) * h; const x = c.getContext('2d'); let t = 0, hits = 0; const H = Q.game.on.hit; let k0 = null; Q.game.on.hit = (...a) => { H(...a); hits++; if (until !== null && hits === until) k0 = t; };
  const dt = 1 / 60; for (let i = 0; i < 6000; i++) { if (k0 !== null || (until === null && t >= from - .3)) break; Q.step(dt); Q.camera(dt); t += dt; } if (until !== null) from = t + from;
  for (let k = 0; k < n; k++) { const T = from + k * every; while (t < T) { Q.frame(dt); t += dt; } Q.frame(0.0001); x.drawImage(Q.renderer.domElement, (k % cols) * w, Math.floor(k / cols) * h, w, h); x.fillStyle = '#fff'; x.font = '15px Arial'; x.fillText(t.toFixed(2) + ' s', (k % cols) * w + 8, Math.floor(k / cols) * h + 20); }
  document.body.innerHTML = ''; document.body.style.overflow = 'visible'; document.documentElement.style.height = document.body.style.height = 'auto'; c.style.display = 'block'; document.body.append(c); return Q.game.score + ' hits ' + hits;
};
