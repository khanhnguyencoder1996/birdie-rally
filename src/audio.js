// Sounds made here from what makes them: the string bed's own modes struck by a cork, carbon, a sprung floor, rubber soles, air round a shaft.
const LOUD = 1.35; let G = null, vol = .8;
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
/* a small random stream of its own: the game's numbers stay as they are */
let seed = 7; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646, nz = () => rnd() * 2 - 1;
/** One struck thing: modes [frequency, level, seconds to fall 60 dB], struck by a push of `hit` seconds (a longer push leaves the high modes still). */
function modes(x, sr, list, hit, at = 0) {
  for (const [f, a, d] of list) { const soft = 1 / (1 + (f * hit * 1.6) ** 2), k = 6.9 / d, w = TAU * f / sr, n = Math.min(x.length - at, Math.ceil(d * 1.25 * sr)), rise = Math.max(1, hit * sr); let c = 0, ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; ph = w * i * (1 + .012 * Math.exp(-t * 90)); c = a * soft * Math.exp(-k * t) * Math.min(1, i / rise); x[at + i] += c * Math.sin(ph); } }
}
/** Noise between lo and hi, rising for `up` seconds and falling 60 dB in d. */
function hiss(x, sr, lo, hi, g, up, d, at = 0) {
  const n = Math.min(x.length - at, Math.ceil((up + d * 1.2) * sr)), a = 1 - Math.exp(-TAU * hi / sr), b = 1 - Math.exp(-TAU * lo / sr); let l = 0, l2 = 0, h = 0, h2 = 0;
  const norm = 1 / Math.sqrt(Math.max(.01, Math.min(1, (hi - lo) / (sr / 2)))) * 1.5;
  for (let i = 0; i < n; i++) { const t = i / sr, e = t < up ? t / up : Math.exp(-6.9 * (t - up) / d); l += (nz() - l) * a; l2 += (l - l2) * a; h += (l2 - h) * b; const y = l2 - h; h2 += (y - h2) * b; x[at + i] += (y - h2) * e * g * norm; }
}
const V = () => 1 + nz() * .025;
/** kind -> samples. p: 0..1 force, c: 0..1 how near the middle of the strings. */
const MAKE = {
  string(sr, p, c) {
    const x = new Float32Array(sr * .3 | 0), f = 1120 * V() * (1 + .05 * p), hit = mix(.0011, .00038, p), a = mix(.16, 1, Math.pow(p, .95)), off = 1 - c;
    // the even modes answer a hit in the middle, the tilted ones a hit beside it
    modes(x, sr, [[f, .95 * c * a, .085], [f * 1.52, .6 * off * a + .1 * a, .07], [f * 1.71, .5 * off * a + .08 * a, .06], [f * 2.13, .8 * a, .05], [f * 2.62, .6 * a, .04], [f * 3.18, .7 * a * (.4 + p), .032], [f * 4.3, .6 * a * (.2 + p), .022]], hit);
    modes(x, sr, [[mix(380, 320, p) * V(), .42 * a, .04], [640 * V(), .4 * a, .035]], hit * 1.5); // the cork gives and springs back
    if (off > .3) modes(x, sr, [[1850 * V(), .18 * off * a, .07]], hit);
    hiss(x, sr, 1500, 6500, .55 * a * (.35 + p), .0004, mix(.012, .024, p)); // the crack
    hiss(x, sr, 3500, 9000, .05 * a + .012, .006, .05, sr * .003 | 0); // feathers
    if (p > .5) modes(x, sr, [[150, .3 * (p - .5) * 2, .06]], .0014);
    return x;
  },
  frame(sr, p) { const x = new Float32Array(sr * .3 | 0), a = mix(.2, .8, p); modes(x, sr, [[690 * V(), .2 * a, .05], [1730 * V(), .5 * a, .085], [2950 * V(), .34 * a, .07], [4420 * V(), .2 * a, .045], [6100 * V(), .1 * a, .03]], .0003); hiss(x, sr, 1800, 7000, .4 * a, .0003, .014); return x; },
  swing(sr, p) { // the shaft and the frame sing at a fifth of speed over thickness: the pitch follows the racket up to the meeting and away
    const x = new Float32Array(sr * .34 | 0), top = mix(.12, .16, 1 - p), g = mix(.03, .34, p * p); let l = 0, l2 = 0, h = 0, k = 0, ph = 0;
    for (let i = 0; i < x.length; i++) { const t = i / sr, s = t < top ? Math.pow(Math.max(0, t / top), 2.2) : Math.exp(-(t - top) * 15), v = mix(.35, 1, p) * s, hi = 500 + 3300 * v, lo = 160 + 900 * v, n = nz(); l += (n - l) * (1 - Math.exp(-TAU * hi / sr)); l2 += (l - l2) * (1 - Math.exp(-TAU * hi / sr)); h += (l2 - h) * (1 - Math.exp(-TAU * lo / sr)); k += (nz() - k) * .004; ph += TAU * (120 + 760 * v) * (1 + k * .6) / sr; x[i] = ((l2 - h) * 1.7 + .1 * Math.sin(ph) * v) * s * s * g; }
    return x;
  },
  floor(sr) { const x = new Float32Array(sr * .55 | 0); let at = 0, a = 1; for (const w of [0, .105, .175, .222]) { at = w * sr | 0; modes(x, sr, [[880 * V(), .5 * a, .035], [1540 * V(), .4 * a, .025], [290 * V(), .16 * a, .035]], .0006, at); hiss(x, sr, 900, 4500, .14 * a, .0006, .02, at); a *= .42; } hiss(x, sr, 2500, 8000, .02, .01, .12, sr * .01 | 0); return x; },
  net(sr) { const x = new Float32Array(sr * .45 | 0); modes(x, sr, [[130, .16, .1], [230 * V(), .22, .07], [460, .2, .05]], .0018); hiss(x, sr, 500, 2600, .22, .003, .16); for (let i = 0; i < 9; i++) hiss(x, sr, 1500, 5000, .05 * rnd(), .001, .012, (.02 + rnd() * .2) * sr | 0); return x; },
  step(sr, p) { const x = new Float32Array(sr * .3 | 0), a = mix(.3, 1, p), heel = p > .55; modes(x, sr, [[86 * V(), .2 * a, .09], [160 * V(), .28 * a, .06], [330 * V(), .6 * a, .045], [640 * V(), .6 * a, .03]], mix(.0022, .0012, p)); hiss(x, sr, 500, 3200, .3 * a, .002, .045); if (heel) { const at = sr * .045 | 0; modes(x, sr, [[110, .25 * a, .08], [240, .3 * a, .05], [500, .2 * a, .03]], .0018, at); hiss(x, sr, 500, 3000, .16 * a, .003, .05, at); } return x; },
  squeak(sr, p) { // rubber that sticks and slips: a buzz whose pitch wanders, heard through the sole
    const d = mix(.05, .13, rnd()) * mix(.8, 1.2, p), x = new Float32Array((d + .05) * sr | 0), f0 = mix(850, 1500, rnd()), up = mix(-.12, .3, rnd()), r1 = f0 * mix(1.9, 2.4, rnd()); let ph = 0, j = 0, y1 = 0, y2 = 0; const R = Math.exp(-TAU * 260 / sr), c1 = 2 * R * Math.cos(TAU * r1 / sr);
    for (let i = 0; i < x.length; i++) { const t = i / sr, u = t / d, e = u > 1 ? Math.exp(-(u - 1) * 30) : Math.min(1, u * 9) * (1 - .35 * u); j += (nz() - j) * .02; ph += f0 * (1 + up * u + j * .5) / sr; const s = (ph % 1) * 2 - 1, n = s * .7 + nz() * .12, y = n * (1 - R) + c1 * y1 - R * R * y2; y2 = y1; y1 = y; x[i] = (y * .9 + s * .05) * e * .3; }
    return x;
  },
  land(sr) { const x = new Float32Array(sr * .4 | 0); modes(x, sr, [[70, .4, .12], [125, .5, .09], [260, .7, .06], [560, .6, .035]], .0025); hiss(x, sr, 400, 2600, .24, .003, .06); const at = sr * .03 | 0; modes(x, sr, [[80, .2, .1], [260, .4, .05], [540, .25, .03]], .0022, at); return x; },
  point(sr) { const x = new Float32Array(sr * .7 | 0); modes(x, sr, [[784, .4, .4], [1568, .06, .2]], .0004); modes(x, sr, [[1175, .4, .5], [2350, .05, .2]], .0004, sr * .11 | 0); return x; },
  lost(sr) { const x = new Float32Array(sr * .5 | 0); modes(x, sr, [[392, .5, .4], [784, .1, .2]], .0004); return x; },
};
MAKE.shaft = MAKE.grip = MAKE.frame;
/** Level of each kind in the mix: a smash leads, the feet stay under the shuttle. */
const LEVEL = { string: .95, frame: .75, shaft: .75, grip: .6, swing: .6, floor: .6, net: .8, step: .2, squeak: .32, land: .34, point: .28, lost: .28 };
/** Everything one listener needs in an audio context (the live one, or an offline one to measure in). */
export function graph(C) {
  const g = { C, bank: new Map(), master: C.createGain() }; g.master.gain.value = vol * LOUD;
  const lim = C.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = .001; lim.release.value = .09; g.master.connect(lim).connect(C.destination);
  // the hall: four early walls, then a tail that loses its highs first
  const sr = C.sampleRate, L = sr * 1.5 | 0, ir = C.createBuffer(2, L, sr); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let l = 0; for (let i = sr * .024 | 0; i < L; i++) { const t = i / sr; l += (nz() - l) * mix(.62, .1, Math.min(1, t * 1.4)); x[i] = l * Math.exp(-t * 4.6) * .5 * Math.min(1, (t - .024) * 25); } for (const [t, a] of [[.019, .5], [.027, .42], [.041, .36], [.058, .26]]) { const at = (t + c * .0021 * (a > .4 ? 1 : -1)) * sr | 0; for (let i = 0; i < 40; i++) x[at + i] += nz() * a * Math.exp(-i / 9); } }
  g.room = C.createConvolver(); g.room.buffer = ir; const wet = C.createGain(); wet.gain.value = .5; g.room.connect(wet).connect(g.master);
  // air handling, far up
  const n = sr * 3, b = C.createBuffer(1, n, sr), y = b.getChannelData(0); let l = 0, l2 = 0; for (let i = 0; i < n; i++) { l += (nz() - l) * .02; l2 += (l - l2) * .05; y[i] = l2; } for (let i = 0; i < 4800; i++) { const u = i / 4800; y[i] = y[i] * u + y[n - 4800 + i] * (1 - u); }
  const air = C.createBufferSource(); air.buffer = b; air.loop = true; air.loopEnd = (n - 4800) / sr; const ag = C.createGain(); ag.gain.value = .045; air.connect(ag).connect(g.master); air.start(); return g;
}
const STEPS = { string: 6, frame: 3, shaft: 3, grip: 3, swing: 5, step: 4, squeak: 2 }, TAKES = { string: 3, step: 4, squeak: 5, floor: 3, net: 2, frame: 2, swing: 2 };
function sample(g, k, p, c) {
  const n = STEPS[k] || 1, i = n > 1 ? Math.round(p * (n - 1)) : 0, m = k === 'string' ? (c > .8 ? 1 : c > .55 ? .65 : .35) : 1, v = Math.floor(Math.random() * (TAKES[k] || 1)), id = k + i + '_' + m + '_' + v; let b = g.bank.get(id);
  if (!b) { const x = MAKE[k](g.C.sampleRate, n > 1 ? i / (n - 1) : p, m); const e = Math.min(200, x.length); for (let j = 0; j < e; j++) x[x.length - 1 - j] *= j / e; b = g.C.createBuffer(1, x.length, g.C.sampleRate); b.copyToChannel(x, 0); g.bank.set(id, b); }
  return b;
}
export function start() {
  if (G) { G.C.resume(); return; } G = graph(new AudioContext({ latencyHint: 'interactive' }));
  // the rest of the bank a little at a time, so that the first hits do not wait for it
  const todo = []; for (const k of ['string', 'swing', 'step', 'squeak', 'floor', 'net', 'frame', 'land']) for (let i = 0; i < (STEPS[k] || 1); i++) for (let v = 0; v < 2 * (TAKES[k] || 1); v++) todo.push([k, STEPS[k] ? i / Math.max(1, STEPS[k] - 1) : .5, k === 'string' ? [1, .65, .35][v % 3] : 1]);
  const go = () => { const t = performance.now(); while (todo.length && performance.now() - t < 2) sample(G, ...todo.shift()); if (todo.length) setTimeout(go, 30); }; go();
}
export const volume = (v) => { vol = v; if (G) G.master.gain.value = v * LOUD; };
/** kind of sound, { power 0..1, clean 0..1, dist metres from the ear, pan -1..1 } */
export function play(k, o = {}, g = G, when = 0) {
  if (!g || (g === G && g.C.state !== 'running')) return; const { power = .5, pan = 0, dist = 1, clean = 1 } = o, C = g.C, t = (when || C.currentTime) + dist / 343, s = C.createBufferSource(), a = C.createGain(), f = C.createBiquadFilter(), p = C.createStereoPanner(), w = C.createGain();
  // loudness falls slower than in the open (the hall gives it back), highs go first, the room's share grows
  const near = 1 / (1 + Math.max(0, dist - 1) * .13); s.buffer = sample(g, k, clamp(power, 0, 1), clean); s.playbackRate.value = .975 + Math.random() * .05; a.gain.value = (LEVEL[k] ?? .5) * near; f.type = 'lowpass'; f.frequency.value = clamp(19000 / (1 + Math.max(0, dist - 1) * .16), 2500, 19000); f.Q.value = .4; p.pan.value = clamp(pan, -1, 1); w.gain.value = clamp(.16 + dist * .05, .16, .95);
  s.connect(f).connect(a); a.connect(p).connect(g.master); a.connect(w).connect(g.room); s.start(t);
}
/** Loudness and colour of one sound as it leaves the game, for the workshop. */
export async function measure(k, o, secs = 1.2) {
  const C = new OfflineAudioContext(2, 48000 * secs, 48000), g = graph(C); g.C = C; play(k, o, g, .05); const b = await C.startRendering(); return b;
}
