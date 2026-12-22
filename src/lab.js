// Contact sheets of the body for checking by eye: one row a case, one column a moment.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MotionDB } from './matcher.js';
import { Actor } from './actor.js';
import { Player } from './player.js';
import * as SW from './swing.js';
const V = (...a) => new T.Vector3(...a);
const cv = document.querySelector('canvas'), R = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }), scene = new T.Scene(); scene.background = new T.Color(0x8b98a0);
scene.add(new T.HemisphereLight(0xffffff, 0x667766, 2.2)); const sun = new T.DirectionalLight(0xffffff, 2); sun.position.set(2, 5, 3); scene.add(sun);
const grid = new T.GridHelper(20, 40, 0x445555, 0x667777); scene.add(grid);
const dot = new T.Mesh(new T.SphereGeometry(.025), new T.MeshBasicMaterial({ color: 0xff2200, depthTest: false })); dot.renderOrder = 9; scene.add(dot);
const cam = new T.PerspectiveCamera(30, 1, .05, 50);
const get = async (u, k = 'arrayBuffer') => (await fetch(u))[k]();
const load = async (n) => new GLTFLoader().parseAsync(await get('../assets/' + n + '.glb'), '');
const [meta, bin, grasp, who] = await Promise.all([get('../assets/motion.json', 'json'), get('../assets/motion.bin'), get('../assets/grasp.json', 'json'), load(new URLSearchParams(location.search).get('who') || 'khang')]);
const db = new MotionDB(meta, bin), actor = new Actor(scene, who.scene, meta.joints, grasp);
window.db = db; window.actor = actor; window.T = T; window.SW = SW;
const label = (txt, x, y) => { const e = document.createElement('div'); e.textContent = txt; e.style.cssText = `position:absolute;left:${x + 4}px;top:${y + 2}px;color:#012;font:11px Arial`; document.body.append(e); };
const VIEW = { front: [0, .1], side: [-Math.PI / 2, .08], quarter: [-.75, .15], left: [Math.PI / 2, .08], back: [Math.PI, .15], top: [Math.PI, 1.2] };
/** cases: [{ name, target: [x (right), y, z (ahead)], p, move, jump }], times relative to the meeting. */
window.sheet = ({ cases, times, views = ['side'], w = 200, h = 230, dist = 5.2 }) => {
  const rows = cases.length * views.length, W = times.length * w, H = rows * h; R.setPixelRatio(1); R.setSize(W, H); R.setScissorTest(true); const log = [];
  cases.forEach((c, ci) => {
    const pl = new Player(actor, db, 0, 0, 0); if (c.side) pl.fixedSide = c.side; const dt = 1 / 120, tgt = V(-c.target[0], c.target[1], c.target[2]);
    if (c.move) { pl.input.mx = -c.move[0]; pl.input.mz = c.move[1]; }
    const step = () => { pl.input.target = tgt.clone().add(V(pl.pos.x, 0, pl.pos.z)); pl.input.look = pl.input.target; pl.update(dt); };
    for (let i = 0; i < 120; i++) step();
    pl.press(); const hold = (c.p ?? 1) * .8; for (let t = 0; t < hold; t += dt) step(); if (c.jump) { pl.input.jump = true; }
    const pre = times[0]; let k = 0; const st = pl.release(), meet = pl.meet; const tws = []; let worst = 0, tw = [0, 0], bend = [9, 0];
    for (let t = 0; k < times.length; t += dt) {
      while (k < times.length && t >= meet + times[k]) {
        views.forEach((v, vi) => { const [az, el] = VIEW[v], f = V(pl.pos.x, 1.12, pl.pos.z); cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(f); cam.lookAt(f); cam.aspect = w / h; cam.updateProjectionMatrix(); dot.position.copy(pl.P);
          const x = k * w, y = H - (ci * views.length + vi + 1) * h; R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.render(scene, cam); }); if (times[k] === 0) { const sh = actor.X[actor.i.RightArm].clone().sub(pl.S); log.push('   shoulder at meeting, right/up/ahead of the nominal: ' + [-sh.x, sh.y, sh.z].map((v) => (v * 100).toFixed(0)) + ' cm; P ' + pl.P.toArray().map((v) => v.toFixed(2)) + ' hand-shoulder ' + actor.X[actor.i.RightHand].distanceTo(actor.X[actor.i.RightArm]).toFixed(2)); } tws.push(Math.round(actor.report.twist * 57.3)); k++;
      }
      step(); if (actor.report.reach > .02 && !(c.said)) { c.said = 1; log.push(`   ${c.name} first miss at ${((t - meet) * 1000) | 0} ms`); } if (t < meet + .3) { worst = Math.max(worst, actor.report.reach); tw = [Math.min(tw[0], actor.report.twist), Math.max(tw[1], actor.report.twist)]; bend = [Math.min(bend[0], actor.report.bend), Math.max(bend[1], actor.report.bend)]; }
    }
    views.forEach((v, vi) => label(c.name + ' ' + v, 0, (ci * views.length + vi) * h)); times.forEach((t, i) => label(Math.round(t * 1000) + ' ms', i * w + w - 60, ci * views.length * h));
    const deg = (a) => Math.round(a * 57.3); log.push(`${c.name}: miss ${(worst * 100).toFixed(1)} cm, forearm twist ${deg(tw[0])}..${deg(tw[1])}, shaft/forearm ${deg(bend[0])}..${deg(bend[1])}, v ${st.v.toFixed(1)}, meet ${(meet * 1000) | 0} ms, arc ${deg(st.arc)} twist ${tws}`);
  });
  return log.join('\n');
};
document.title = 'READY';
/** Scripted free movement: measures feet, height and the pose's smoothness, and draws a strip every `every` seconds. */
window.moves = ({ plan, seconds = 8, every = .1, from = 0, cols = 16, view = 'quarter', w = 120, h = 190 }) => {
  const n = Math.floor((seconds - from) / every), rows = Math.ceil(n / cols); R.setPixelRatio(1); R.setSize(cols * w, rows * h); R.setScissorTest(true);
  const pl = new Player(actor, db, 0, 0, 0), dt = 1 / 60; let k = 0, slide = [0, 0], cnt = 0, gap = 0, lo = 9, hi = 0, jumps = 0, last = null, worst = 0, sunk = 0, takes = {};
  const toe = ['LeftToeBase', 'RightToeBase'].map((q) => actor.i[q]), prev = [new T.Vector3(), new T.Vector3()]; let pj = null, pv = null, spikes = 0;
  for (let t = 0; t < seconds; t += dt) {
    const g = plan.filter((p) => p[0] <= t).pop() || [0, 0, 0]; pl.input.mx = -g[1]; pl.input.mz = g[2]; pl.input.yaw = -(g[3] || 0); pl.input.target = V(pl.pos.x - .3, 1.25, pl.pos.z + .6); pl.input.look = V(pl.pos.x, 1.5, pl.pos.z + 4); const f0 = pl.walk.f; pl.update(dt);
    if (Math.abs(pl.walk.f - f0) > 1.5) jumps++; const tk = db.takes[db.takeOf[Math.floor(pl.walk.f)]].name; takes[tk] = (takes[tk] || 0) + 1;
    toe.forEach((j, s) => { const p = actor.X[j]; if (t > .3 && p.y < .035 && pl.walk.con[s]) { const v = Math.hypot(p.x - prev[s].x, p.z - prev[s].z) / dt; slide[0] += v; slide[1] = Math.max(slide[1], v); cnt++; } prev[s].copy(p); sunk = Math.min(sunk, p.y); });
    gap = Math.max(gap, Math.hypot(pl.pos.x - pl.walk.sim.x, pl.pos.z - pl.walk.sim.z)); const e = actor.eyes(V()).y; if (t > .5) { lo = Math.min(lo, e); hi = Math.max(hi, e); }
    const jn = ['RightShin', 'LeftShin', 'Head', 'LeftForeArm', 'RightHand'].map((q) => actor.X[actor.i[q]].clone().sub(pl.pos)); if (pj) { const v = jn.map((a, i) => a.clone().sub(pj[i])); if (pv) v.forEach((a, i) => { const j = a.clone().sub(pv[i]).length() / dt; if (j > 2.2) spikes++; worst = Math.max(worst, j); }); pv = v; } pj = jn;
    while (k < n && t >= from + k * every) { const [az, el] = VIEW[view], f = V(pl.pos.x, .95, pl.pos.z); cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(5.4).add(f); cam.lookAt(f); cam.aspect = w / h; cam.updateProjectionMatrix(); dot.visible = false; const x = (k % cols) * w, y = (rows - 1 - Math.floor(k / cols)) * h; R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.render(scene, cam); label(t.toFixed(1), (k % cols) * w, Math.floor(k / cols) * h); k++; }
  }
  dot.visible = true; return `planted feet slide mean ${(slide[0] / cnt * 100).toFixed(1)} cm/s max ${(slide[1] * 100).toFixed(0)}; root gap ${(gap * 100).toFixed(1)} cm; eye ${lo.toFixed(2)}..${hi.toFixed(2)}; clip changes ${jumps} in ${seconds} s; speed steps > 2.2 m/s: ${spikes}, worst ${worst.toFixed(1)}; lowest toe ${(sunk * 100).toFixed(1)} cm\n` + Object.entries(takes).sort((a, b) => b[1] - a[1]).slice(0, 8).map((e) => e.join(':')).join(' ');
};
/** Long steps and jumps through the player himself. cases: { name, kind: 'lunge'|'jump', at: [right, y, ahead], t, v: [right, ahead], p } */
window.acts = ({ cases, times, view = 'quarter', w = 190, h = 210, dist = 5 }) => {
  const W = times.length * w, H = cases.length * h; R.setPixelRatio(1); R.setSize(W, H); R.setScissorTest(true); const log = [];
  cases.forEach((c, ci) => {
    const pl = new Player(actor, db, 0, 0, 0), dt = 1 / 120, X = V(), dir = V(-(c.at[0]), 0, c.at[2]).normalize(); let spd = c.v ?? 2.8; const step = () => pl.update(dt);
    pl.input.target = V(-.2, 1.3, .8); pl.input.speed = 3.15; for (let i = 0; i < 60; i++) step();
    if (c.kind === 'lunge') { if (spd > .2) { pl.input.mx = dir.x * spd / 3.15; pl.input.mz = dir.z * spd / 3.15; } }
    pl.press(); const hold = (c.p ?? .7) * .8; for (let t = 0; t < hold; t += dt) step();
    X.set(pl.pos.x - c.at[0], c.at[1], pl.pos.z + c.at[2]); pl.input.target = X; pl.input.look = X; let ok = null; if (c.kind === 'lunge') ok = pl.stretch(X, c.t); else { if (c.j !== undefined) pl.jumpN = c.j - 1; pl.input.jump = true; ok = true; }
    const L = pl.lunged?.p; if (c.after) { /* keys after the hit */ } const o = pl.pos.clone(); let k = 0, st = null, slide = 0, pr = null, eyeLo = 9, eyeHi = 0, vmax = 0, pe = null, pv = null, note = '';
    for (let t = 0; k < times.length; t += dt) {
      while (k < times.length && t >= c.t + times[k]) { const [az, el] = VIEW[c.view || view], f = V(o.x + dir.x * .55, 1.0 + (c.kind === 'jump' ? .3 : -.1), o.z + dir.z * .55); cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(f); cam.lookAt(f); cam.aspect = w / h; cam.updateProjectionMatrix(); dot.position.copy(X); const x = k * w, y = H - (ci + 1) * h; R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.render(scene, cam); k++; }
      if (!st && t >= c.t - pl.strokeAt(c.p ?? .7).time) { pl.release(null, c.t - t, c.p ?? .7); st = pl.shape; } if (t > c.t + .02 && !c.keep) { pl.input.mx = -(c.after?.[0] || 0); pl.input.mz = c.after?.[1] || 0; } if (c.kind === 'jump') { pl.input.target = X.set(pl.pos.x - c.at[0], c.at[1], pl.pos.z + c.at[2]); }
      step(); const e = actor.eyes(V()); eyeLo = Math.min(eyeLo, e.y); eyeHi = Math.max(eyeHi, e.y); if (pe) { const v = e.clone().sub(pe).divideScalar(dt); if (pv) vmax = Math.max(vmax, v.clone().sub(pv).length()); pv = v; } pe = e;
      if (Math.abs(t - c.t) < dt / 2) { const m = pl.club.g.clone().add(V(0, .47, 0).applyQuaternion(pl.club.q)); note = `strings-shuttle ${(m.distanceTo(X) * 100).toFixed(0)} cm, hand short ${(actor.report.reach * 100).toFixed(0)} cm, moved ${pl.pos.distanceTo(o).toFixed(2)} m, hips ${actor.X[0].y.toFixed(2)}, eye ${e.y.toFixed(2)}`; }
      for (const s of [0, 1]) { const p = actor.X[actor.i[['LeftToeBase', 'RightToeBase'][s]]].clone(); if (pr?.[s] && pl.walk.con[s] && p.y < .05 && pr.c[s]) slide = Math.max(slide, Math.hypot(p.x - pr[s].x, p.z - pr[s].z) / dt); (pr ||= { c: [0, 0] })[s] = p; pr.c[s] = pl.walk.con[s]; }
    }
    times.forEach((t, i) => label(i ? Math.round(t * 1000) + '' : c.name, i * w, ci * h)); log.push(`${c.name}: ${ok ? (L ? `${L.L.take.name} from ${L.i} rate ${L.rate.toFixed(2)} k ${L.k.toFixed(2)} turn ${(L.miss * 57.3) | 0} cost ${L.c.toFixed(1)}` : 'jump') : 'NO STEP'}; ${note}; eye ${eyeLo.toFixed(2)}..${eyeHi.toFixed(2)}, eye speed step ${vmax.toFixed(2)} m/s; planted slide max ${slide.toFixed(2)} m/s; end ${pl.pos.distanceTo(o).toFixed(2)} m ${pl.walk.action ? 'still on' : ''}`);
  });
  return log.join('\n');
};
