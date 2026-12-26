// Sounds made here from what makes them: the string bed's own modes struck by a cork, carbon, a sprung floor, rubber soles, air round a shaft.
const LOUD = 1.9; let G = null, vol = .8;
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
/** The whoosh is loudest this long after its start: the strings meet the shuttle there. */
export const LEAD = .13;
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
/** Breath noise through resonances [Hz, width, level], as loud as env(t). */
function throat(x, sr, env, F) { for (const [f, w, g] of F) { const r = Math.exp(-Math.PI * w / sr), c = 2 * r * Math.cos(TAU * f / sr); let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const y = nz() * env(i / sr) * (1 - r) + c * a - r * r * b; b = a; a = y; x[i] += y * g; } } }
/** The loudest 25 ms as the ear weighs it (A curve): every sound of the bank is brought to the same, LEVEL alone says how loud it is. */
function loudest(x, sr) { const h1 = Math.exp(-TAU * 107.7 / sr), h2 = Math.exp(-TAU * 737.9 / sr), l = 1 - Math.exp(-TAU * 12194 / sr), n = sr * .025 | 0; let a = 0, b = 0, c = 0, d = 0, px = 0, pa = 0, s = 0, top = 0; const q = new Float32Array(n); for (let i = 0; i < x.length; i++) { a = h1 * (a + x[i] - px); px = x[i]; b = h2 * (b + a - pa); pa = a; c += (b * 1.26 - c) * l; d += (c - d) * l; const v = d * d; s += v - q[i % n]; q[i % n] = v; if (s > top) top = s; } return Math.sqrt(top / n); }
/** kind -> samples. p: 0..1 force, c: 0..1 how near the middle of the strings. */
const MAKE = {
  string(sr, p, c) { // measured against 18 hits of CC0 recordings (work/BAO_CAO.md): first a crack of 2 to 6 ms over the whole spectrum, then many short modes, no single tone
    const x = new Float32Array(sr * .3 | 0), f = 1120 * V() * (1 + .05 * p), hit = mix(.0007, .00022, p), off = 1 - c, h = 1 + nz() * .06, a = mix(.5, .62, p);
    // the bed held in a hand-held frame (580 to 800 Hz), then the membrane's modes, each split in two because the head is an oval
    modes(x, sr, [[640 * h, .4 * a, .095], [790 * h * V(), .3 * a, .08], [f, .38 * a * c, .1], [f * 1.07, .28 * a, .085]], hit);
    for (const [r, g, d] of [[1.52, .3 + .3 * off, .075], [1.71, .26 + .3 * off, .07], [2.05, .34, .062], [2.37, .32, .055], [2.62, .3, .05], [2.95, .3, .044], [3.4, .3, .037], [3.9, .28, .031], [4.6, .28, .025], [5.5, .26, .02]]) { const q = r * (1 + nz() * .035); modes(x, sr, [[f * q, g * a * (.65 + .7 * rnd()), d], [f * q * 1.045, .7 * g * a * rnd(), d]], hit); }
    modes(x, sr, [[mix(360, 300, p) * V(), .26 * a, .03]], hit * 2); // the cork gives and springs back
    hiss(x, sr, 500, 3500, mix(.5, .8, p) * a, .0003, .014); hiss(x, sr, 3000, 16000, mix(.35, 1.5, p) * a, .0002, mix(.009, .013, p)); // the crack
    hiss(x, sr, 2500, 11000, .1 * a, .003, .045, sr * .002 | 0); // the feathers close and spring open
    return x;
  },
  frame(sr, p) { const x = new Float32Array(sr * .3 | 0), a = mix(.2, .8, p); modes(x, sr, [[690 * V(), .2 * a, .05], [1730 * V(), .38 * a, .045], [2310 * V(), .4 * a, .04], [2950 * V(), .4 * a, .04], [4420 * V(), .3 * a, .03], [6100 * V(), .2 * a, .02]], .0003); hiss(x, sr, 900, 5000, .5 * a, .0003, .016); hiss(x, sr, 3000, 14000, .5 * a, .0002, .01); return x; },
  swing(sr, p) { // the shaft and the frame sing at a fifth of speed over thickness: the pitch follows the racket up to the meeting and away
    const x = new Float32Array(sr * .34 | 0), top = LEAD, g = .34; let l = 0, l2 = 0, h = 0, k = 0, ph = 0;
    for (let i = 0; i < x.length; i++) { const t = i / sr, s = t < top ? Math.pow(Math.max(0, t / top), 2.2) : Math.exp(-(t - top) * 15), v = mix(.35, 1, p) * s, hi = 500 + 3300 * v, lo = 160 + 900 * v, n = nz(); l += (n - l) * (1 - Math.exp(-TAU * hi / sr)); l2 += (l - l2) * (1 - Math.exp(-TAU * hi / sr)); h += (l2 - h) * (1 - Math.exp(-TAU * lo / sr)); k += (nz() - k) * .004; ph += TAU * (120 + 760 * v) * (1 + k * .6) / sr; x[i] = ((l2 - h) * 1.7 + .1 * Math.sin(ph) * v) * s * s * g; }
    return x;
  },
  floor(sr) { // five grams on a soft mat: a dull tap, two small ones as it tips over, and the feathers' edge brushing round
    const x = new Float32Array(sr * .4 | 0); let a = 1; for (const w of [0, .095 + .02 * rnd(), .15 + .03 * rnd()]) { const at = w * sr | 0; modes(x, sr, [[235 * V(), .34 * a, .05], [410 * V(), .36 * a, .04], [735 * V(), .42 * a, .03], [1260 * V(), .22 * a, .02], [2050 * V(), .1 * a, .014]], .0009, at); hiss(x, sr, 350, 2600, .4 * a, .001, .02, at); hiss(x, sr, 2500, 9000, .035 * a, .003, .035, at); a *= .36; }
    hiss(x, sr, 2500, 8000, .012, .04, .14, sr * .03 | 0); return x; },
  net(sr) { const x = new Float32Array(sr * .45 | 0); modes(x, sr, [[130, .16, .1], [230 * V(), .22, .07], [460, .2, .05]], .0018); hiss(x, sr, 500, 2600, .22, .003, .16); for (let i = 0; i < 9; i++) hiss(x, sr, 1500, 5000, .05 * rnd(), .001, .012, (.02 + rnd() * .2) * sr | 0); return x; },
  step(sr, p) { const x = new Float32Array(sr * .3 | 0), a = mix(.3, 1, p), heel = p > .55; modes(x, sr, [[86 * V(), .2 * a, .09], [160 * V(), .28 * a, .06], [330 * V(), .6 * a, .045], [640 * V(), .6 * a, .03]], mix(.0022, .0012, p)); hiss(x, sr, 500, 3200, .3 * a, .002, .045); if (heel) { const at = sr * .045 | 0; modes(x, sr, [[110, .25 * a, .08], [240, .3 * a, .05], [500, .2 * a, .03]], .0018, at); hiss(x, sr, 500, 3000, .16 * a, .003, .05, at); } return x; },
  squeak(sr, p) { // tread ribs that let go and catch again: nearly one tone at 2.1 to 3 kHz, 45 to 130 ms, its octave 10 to 25 dB under it (CC0 recordings, work/BAO_CAO.md)
    const d = mix(.045, .11, rnd()) * mix(.8, 1.2, p), x = new Float32Array((d + .06) * sr | 0), f0 = mix(2100, 2950, rnd()), up = mix(-.07, .1, rnd()), g2 = mix(.06, .28, rnd()); let ph = 0, j = 0, r = 0;
    for (let i = 0; i < x.length; i++) { const t = i / sr, u = t / d, e = u > 1 ? Math.exp(-(u - 1) * d * 110) : Math.min(1, t / .006) * (1 - .3 * u); j += (nz() - j) * .01; r += (nz() - r) * .025; ph += TAU * f0 * (1 + up * u + .05 * Math.exp(-t * 90) + j * .12) / sr; x[i] = (Math.sin(ph) + g2 * Math.sin(2 * ph + 1) + .05 * Math.sin(3 * ph) + r * .8) * e * Math.max(.25, 1 + r * 2.4) * .3; }
    return x;
  },
  land(sr) { const x = new Float32Array(sr * .4 | 0); modes(x, sr, [[70 * V(), .4, .12], [125 * V(), .5, .09], [260 * V(), .7 * V(), .06], [560 * V(), .6 * V(), .035]], .0025); hiss(x, sr, 400, 2600, .24, .003, .06); const at = sr * mix(.022, .045, rnd()) | 0; modes(x, sr, [[80, .2, .1], [260 * V(), .4, .05], [540 * V(), .25, .03]], .0022, at); return x; },
  dive(sr, p) { // a body comes down on the mat: chest and forearm, the thigh after it, then shirt and shorts slide on and the shoes' tips after them
    const x = new Float32Array(sr * .95 | 0), a = mix(.6, 1, p); modes(x, sr, [[52 * V(), .7 * a, .13], [88 * V(), .6 * a, .1], [150 * V(), .5 * a, .07], [290 * V(), .3 * a, .04]], .004); hiss(x, sr, 300, 1900, .34 * a, .004, .05); const at = sr * mix(.05, .08, rnd()) | 0; modes(x, sr, [[60 * V(), .4 * a, .11], [120 * V(), .4 * a, .07], [240 * V(), .22 * a, .05]], .004, at); hiss(x, sr, 300, 2200, .2 * a, .004, .05, at);
    let l = 0, h = 0, r = 0; const T0 = mix(.3, .55, p), i0 = sr * .04 | 0; for (let i = i0; i < x.length; i++) { const t = (i - i0) / sr, v = nz(); l += (v - l) * .22; h += (l - h) * .035; r += (nz() - r) * .0022; x[i] += (l - h) * .3 * a * Math.min(1, t / .05) * Math.max(0, 1 - t / T0) ** 1.3 * Math.max(.25, 1 + r * 9); } return x; },
  point(sr) { // the palm patted on the strings, as players applaud with a racket in the hand
    const x = new Float32Array(sr * .75 | 0); let t = .004; for (let k = 0; k < 3; k++) { const a = [.8, 1, .7][k] * (1 + nz() * .12), at = t * sr | 0; modes(x, sr, [[610 * V(), .5 * a, .035], [1090 * V(), .42 * a, .03], [1690 * V(), .2 * a, .02], [2250 * V(), .12 * a, .015]], .0011, at); hiss(x, sr, 400, 2600, .4 * a, .0012, .022, at); t += .185 + nz() * .012; } return x; },
  breath(sr, p) { // air pushed out with the effort: noise through an open throat and mouth
    const x = new Float32Array(sr * .36 | 0), d = mix(.1, .17, p); throat(x, sr, (t) => Math.min(1, t / .022) ** 1.5 * (t < d ? 1 : Math.exp(-(t - d) * 26)), [[640, 180, 1], [1180, 240, .7], [2650, 420, .4], [3900, 700, .16]]); return x; },
  lost(sr) { const x = new Float32Array(sr * .75 | 0); throat(x, sr, (t) => Math.min(1, t / .13) ** 2 * Math.exp(-Math.max(0, t - .16) * 7), [[560, 420, 1], [1150, 480, .6], [2500, 800, .3]]); return x; },
  cloth(sr) { const x = new Float32Array(sr * .24 | 0); for (let i = 0; i < 7; i++) hiss(x, sr, mix(500, 900, rnd()), mix(2600, 5200, rnd()), .3 * (1 - i * .1) * (.4 + .6 * rnd()), .012, .035, (.004 + i * .017 + rnd() * .012) * sr | 0); return x; },
};
export const make = MAKE; MAKE.shaft = MAKE.grip = MAKE.frame;
/** How loud each kind is, in dB under a full smash heard by the one who plays it (p: force). The shuttle: 20 dB from a drop at 27 m/s to a smash at
 *  80 m/s (Klein-Soetebier et al. 2021), softer touches kept in hearing. */
const dB = (v) => 20 * Math.log10(v), beat = (p) => dB(p ** 2.1 + .24 * Math.sqrt(p) * (1 - p) + 1e-4), LEVEL = { string: beat, frame: (p) => beat(p) - 3, shaft: (p) => beat(p) - 3, grip: (p) => beat(p) - 5, swing: (p) => -16 + 40 * Math.log10(mix(.2, 1, p)), cloth: (p) => -36 + 8 * p, breath: (p) => -33 + 5 * p, floor: () => -18, net: () => -18, step: (p) => -22.5 + 6 * p, squeak: () => -21, land: () => -13, dive: (p) => -13 + 4 * p, point: () => -21, lost: () => -28 }, FULL = .12, WAIT = { point: .45, lost: .3 };
/** What the hall gives back: 24 x 28 m, 8.4 m high on average (5,600 m3): DIN 18041 asks 1.8 s there; steel deck and block walls keep the lows, the air takes the highs */
let IR = null; function answer(C) {
  if (IR?.sampleRate === C.sampleRate) return IR;
  const sr = C.sampleRate, L = sr * 1.9 | 0, ir = C.createBuffer(2, L, sr), from = sr * .008 | 0; for (let c = 0; c < 2; c++) {
    const x = ir.getChannelData(c); for (const [f, T, a] of [[125, 2.1, .5], [350, 1.95, .62], [900, 1.8, .8], [2200, 1.6, 1], [5200, 1.15, 1.1], [10500, .65, .9]]) { const r = Math.exp(-Math.PI * f * .75 / sr), k = 2 * r * Math.cos(TAU * f / sr), fade = Math.exp(-6.9 / T / sr), n = Math.min(L, from + T * sr * 1.05 | 0), z = (1 - r) * a; let u = 0, w = 0, e = 1; for (let i = from; i < n; i++) { const y = nz() * z + k * u - r * r * w; w = u; u = y; x[i] += (y - w * .98) * e * Math.min(1, (i - from) / (sr * .022)); e *= fade; } }
    let q = 0; for (const v of x) q += v * v; q = 1 / Math.sqrt(q); for (let i = 0; i < L; i++) x[i] *= q * Math.min(1, (L - i) / (sr * .05));
    // floor, roof, wall behind the ears, side walls, far wall: metres of extra way for a player at his base and a camera behind him
    for (const [t, a] of [[.0042, .3], [.029, .2], [.037, .22], [.059 + (c ? .003 : -.003), .2], [.066 - (c ? .003 : -.003), .17], [.101, .13]]) { const at = t * sr | 0; for (let i = 0; i < 24; i++) x[at + i] += nz() * a * Math.exp(-i / 5); } }
  return IR = ir;
}
/** Everything one listener needs in an audio context (the live one, or an offline one to measure in). */
export function graph(C) {
  const g = { C, bank: new Map(), master: C.createGain() }; g.master.gain.value = vol * LOUD;
  // straight up to .7, then bent so that nothing passes .97: no delay and no pumping, as a compressor would bring
  const lim = C.createWaveShaper(), half = C.createGain(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const v = (i / 2048 - 1) * 4, a = Math.abs(v); cv[i] = Math.sign(v) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); } lim.curve = cv; half.gain.value = .25; g.master.connect(half).connect(lim).connect(C.destination);
  g.room = C.createConvolver(); g.room.normalize = false; g.room.buffer = answer(C); g.room.connect(g.master);
  const sr = C.sampleRate; // the ventilation, far up: some 44 dB under a smash
  const n = sr * 6, b = C.createBuffer(2, n, sr), J = sr * .3 | 0; for (let c = 0; c < 2; c++) { const y = b.getChannelData(c); let l = 0, l2 = 0, h = 0, w = 0, q = 0; for (let i = 0; i < n; i++) { const v = nz(); l += (v - l) * .045; l2 += (l - l2) * .06; h += (l2 - h) * .004; w += (v - w) * .25; y[i] = l2 - h + w * .012; } for (let i = 0; i < J; i++) { const u = i / J; y[i] = y[i] * Math.sqrt(u) + y[n - J + i] * Math.sqrt(1 - u); } q = loudest(y.subarray(J, sr), sr); for (let i = 0; i < n; i++) y[i] /= q; }
  const air = C.createBufferSource(); air.buffer = b; air.loop = true; air.loopEnd = (n - J) / sr; const ag = C.createGain(); ag.gain.value = 0; ag.gain.setTargetAtTime(FULL * 10 ** (-47 / 20), 0, .4); air.connect(ag).connect(g.master); air.start(); g.bed = ag; return g;
}
export const STEPS = { string: 6, frame: 3, shaft: 3, grip: 3, swing: 5, step: 4, squeak: 2, breath: 2, dive: 2 }, TAKES = { string: 4, step: 5, squeak: 6, floor: 4, net: 3, frame: 3, swing: 3, cloth: 4, breath: 3, land: 3, dive: 2, point: 3, lost: 2 };
export function sample(g, k, p, c, v = Math.floor(Math.random() * (TAKES[k] || 1))) {
  const n = STEPS[k] || 1, i = n > 1 ? Math.round(p * (n - 1)) : 0, m = k === 'string' ? (c > .8 ? 1 : c > .55 ? .65 : .35) : 1; if (v === g.was?.[k] && (TAKES[k] || 1) > 1) v = (v + 1) % TAKES[k]; (g.was ??= {})[k] = v; /* never the same one twice running */ const id = k + i + '_' + m + '_' + v; let b = g.bank.get(id);
  if (!b) { const x = MAKE[k](g.C.sampleRate, n > 1 ? i / (n - 1) : p, m), q = FULL / loudest(x, g.C.sampleRate), e = Math.min(g.C.sampleRate * .01 | 0, x.length); for (let j = 0; j < x.length; j++) x[j] *= q; for (let j = 0; j < e; j++) x[x.length - 1 - j] *= j / e; b = g.C.createBuffer(1, x.length, g.C.sampleRate); b.copyToChannel(x, 0); g.bank.set(id, b); }
  return b;
}
/** A phone lets sound begin, or go on after a call, only under a finger; and none is wanted from a page that lies in the pocket. */
let wanted = false, mark = [0, 0], dead = 0, checkT = 0;
/** Called at every touch, click and key. Sound can be taken from outside (a call, another app, the headphones), and an iPhone sometimes calls it running while it stands still (WebKit 263627) or never gives it back (273511): it is asked for again, then put off and on, then made anew. */
export function wake() {
  if (!G) return; wanted = true; const C = G.C, now = performance.now(); if (dead >= 2 || C.state === 'closed') { anew(); return; }
  if (C.state !== 'running') { rouse(); if (!checkT) checkT = setTimeout(() => { checkT = 0; dead = wanted && G.C.state !== 'running' ? dead + 1 : 0; }, 900); mark = [0, 0]; return; } dead = 0;
  if (!mark[1] || now - mark[1] > 400) { if (mark[1] && now - mark[1] < 60000 && C.currentTime === mark[0]) C.suspend().then(rouse, () => {}); mark = [C.currentTime, now]; }
}
function rouse() { if (wanted && G.C.state !== 'running') G.C.resume().catch(() => {}); }
function anew() { const old = G; dead = 0; mark = [0, 0]; G = fresh(); if (G.C.sampleRate === old.C.sampleRate) G.bank = old.bank; old.C.onstatechange = null; old.C.close().catch(() => {}); rouse(); }
function fresh() { const g = graph(new AudioContext({ latencyHint: 'interactive' })); g.C.onstatechange = () => { if (g === G) rouse(); }; /* put to sleep and woken within a blink, or let go by a call: whatever came last is what holds */ return g; }
export function sleep() { wanted = false; G?.C.suspend().catch(() => {}); }
export function start() {
  wanted = true; if (G) { wake(); return; } G = fresh();
  // the rest of the bank a little at a time, so that no hit waits for it
  const todo = []; for (const k of ['string', 'swing', 'step', 'floor', 'frame', 'net', 'cloth', 'squeak', 'land', 'dive', 'breath', 'point', 'lost']) for (let i = 0; i < (STEPS[k] || 1); i++) for (const c of k === 'string' ? [1, .65, .35] : [1]) for (let v = 0; v < TAKES[k]; v++) todo.push([k, STEPS[k] ? i / (STEPS[k] - 1) : .5, c, v]);
  const go = () => { const t = performance.now(); while (todo.length && performance.now() - t < 2) { const a = todo.shift(); G.was = null; sample(G, ...a); } if (todo.length) setTimeout(go, 20); }; go();
}
/** The mixer that is running, for who adds to it (src/cheer.js). */
export const live = () => G;
export const volume = (v) => { vol = v; if (G) G.master.gain.setTargetAtTime(v * LOUD, G.C.currentTime, .015); };
/** kind of sound, { power 0..1, clean 0..1, dist metres from the ear, pan -1..1, gain, at: seconds from now to its loudest moment (the whoosh) } */
export function play(k, o = {}, g = G, when = 0) {
  globalThis.__cue?.(k, o); if (!g || (g === G && g.C.state !== 'running')) return; const { power = .5, pan = 0, dist = 1, clean = 1, gain = 1, at = 0 } = o, C = g.C, late = at ? at - LEAD : 0, t = (when || C.currentTime) + dist / 343 + Math.max(0, late) + (WAIT[k] || 0), s = C.createBufferSource(), a = C.createGain(), f = C.createBiquadFilter(), p = C.createStereoPanner(), w = C.createGain(), pw = clamp(power, 0, 1);
  // loudness falls slower than in the open, highs go first; the hall gives back the same share of a sound wherever it was made
  const near = 1 / (1 + Math.max(0, dist - 1) * .14); s.buffer = sample(g, k, pw, clean); s.playbackRate.value = .97 + Math.random() * .06; a.gain.value = 10 ** ((LEVEL[k]?.(pw) ?? -12) / 20) * near * gain; f.type = 'lowpass'; f.frequency.value = clamp(20000 / (1 + Math.max(0, dist - 1) * .13), 3000, 20000); f.Q.value = .4; p.pan.value = clamp(pan, -1, 1); w.gain.value = .4 / near;
  s.connect(f).connect(a); a.connect(p).connect(g.master); a.connect(w).connect(g.room); s.start(t, Math.max(0, -late)); s.onended = () => { s.disconnect(); f.disconnect(); a.disconnect(); p.disconnect(); w.disconnect(); };
}
/** Loudness and colour of one sound as it leaves the game, for the workshop. */
export async function measure(k, o, secs = 1.2) {
  const C = new OfflineAudioContext(2, 48000 * secs, 48000), g = graph(C); g.C = C; if (!o.bed) g.bed.disconnect(); if (o.dry) g.room.disconnect(); play(k, o, g, .05); const b = await C.startRendering(); return b;
}
