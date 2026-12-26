// What the hall is heard to do, made here like every other sound: single claps of many pairs of hands, a murmur of voices, an "ồ!", and what a full smash adds to the strings.
import * as A from './audio.js';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
/* a small random stream of its own: the game's numbers stay as they are */
let seed = 31; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646, nz = () => rnd() * 2 - 1, pickOf = (a) => a[Math.floor(rnd() * a.length)], BASE = .12; /* the bank's one loudness (audio.js FULL) */
function ring(x, sr, f, bw, g, src) { const r = Math.exp(-Math.PI * bw / sr), c = 2 * r * Math.cos(TAU * f / sr), k = 1 - r; let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const y = src(i) * k + c * a - r * r * b; b = a; a = y; x[i] += y * g; } }
/** Vowels, first three resonances in Hz. The Vietnamese ô of "ồ!" is the first. */
const VOWEL = [[430, 780, 2500], [720, 1220, 2550], [560, 1750, 2600], [330, 2150, 2850], [350, 760, 2400], [520, 1380, 2500], [600, 980, 2450]];
/** One voice into x: pitch(t) in Hz, loud(t), a vowel [F1, F2, F3], air = the share of breath. */
function voice(x, sr, pitch, loud, F, air = .12) {
  const n = x.length, s = new Float32Array(n); let ph = rnd(), l = 0, j = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = loud(t); j += (nz() - j) * .002; if (a <= 0) { s[i] = 0; continue; } ph += pitch(t) * (1 + j * .5) / sr; ph -= Math.floor(ph); const v = ph < .6 ? ph / .6 * ph / .6 * (3 - 2 * ph / .6) : 1 - (ph - .6) / .12 > 0 ? 1 - (ph - .6) / .12 : 0; /* the glottis opens slowly and shuts at once */ const d = v - l; l = v; s[i] = (d * 5 + nz() * air * .1) * a; }
  ring(x, sr, F[0], 90, 1, (i) => s[i]); ring(x, sr, F[1], 120, .62, (i) => s[i]); ring(x, sr, F[2], 210, .22, (i) => s[i]);
}
A.make.clap = (sr) => { // two palms: the air between them pushed out, 0.7 to 2.4 kHz by how cupped they are, over in some hundredths of a second
  const x = new Float32Array(sr * .09 | 0), f = mix(720, 2300, rnd() ** 1.3), d = mix(.012, .026, rnd()), two = rnd() < .4 ? mix(.0015, .004, rnd()) : 0, e = (t) => t < 0 ? 0 : Math.min(1, t / .0004) * Math.exp(-6.9 * t / d), env = (i) => { const t = i / sr; return e(t) + (two ? .6 * e(t - two) : 0); }, s = Float32Array.from(x, (_, i) => nz() * env(i));
  ring(x, sr, f, f * .42, 1.3, (i) => s[i]); ring(x, sr, f * mix(1.9, 2.5, rnd()), f * .8, .55, (i) => s[i]); let h = 0; for (let i = 0; i < x.length; i++) { h += (s[i] - h) * .55; x[i] += (s[i] - h) * .10; } return x; };
const SR = 24000;
/** Everything of the voices brought to the bank's one loudness: the loudest 25 ms as the ear weighs it (A curve), as in audio.js. */
function even(x) { const h1 = Math.exp(-TAU * 107.7 / SR), h2 = Math.exp(-TAU * 737.9 / SR), n = SR * .025 | 0, y = new Float32Array(x.length); let a = 0, b = 0, px = 0, pa = 0, s = 0, top = 0; for (let i = 0; i < x.length; i++) { a = h1 * (a + x[i] - px); px = x[i]; b = h2 * (b + a - pa); pa = a; y[i] = b * 1.26; s += y[i] * y[i] - (i < n ? 0 : y[i - n] * y[i - n]); if (s > top) top = s; } const q = BASE / Math.sqrt(top / n); for (let i = 0; i < x.length; i++) x[i] *= q; return x; }
/** N people at nearly the same moment, one after the other so that no picture waits. each(low) -> { f0(u), at, d, F, g, air, up, fall } */
function* choir(L, N, each) { const x = new Float32Array(SR * (L + .35) | 0); for (let k = 0; k < N; k++) { const low = k % 5 < 3, q = each(low), n = Math.min(x.length, (q.at + q.d + .06) * SR | 0), y = new Float32Array(n); voice(y, SR, (t) => q.f0(clamp((t - q.at) / q.d, 0, 1)), (t) => { const u = (t - q.at) / q.d; return u < 0 || u > 1 ? 0 : Math.min(1, (t - q.at) / q.up) * (1 - u) ** q.fall; }, q.F.map((f) => f * (low ? 1 : 1.14) * (1 + nz() * .05)), q.air); for (let i = 0; i < n; i++) x[i] += y[i] * q.g; yield; } return even(x); }
/** A dozen and more people taken by surprise: "ồ", falling. */
const ohs = (p) => { const L = mix(.62, 1, p); return choir(L, 15, (low) => { const f = low ? mix(112, 172, rnd()) : mix(205, 290, rnd()); return { f0: (u) => f * (1.13 + .12 * Math.sin(Math.min(1, u * 5) * Math.PI / 2) - .42 * u ** 1.15), at: .015 + .13 * rnd() ** 1.4, d: L * mix(.62, 1, rnd()), F: VOWEL[0], g: mix(.5, 1, rnd()), air: .3, up: .05, fall: .8 }; }); };
/** The same people glad: open voices, rising and held. */
const yeahs = () => choir(1.25, 14, (low) => { const f = low ? mix(150, 215, rnd()) : mix(270, 380, rnd()); return { f0: (u) => f * (1 + .22 * Math.sin(Math.min(1, u * 2.6) * Math.PI / 2) - .25 * u * u), at: .01 + .3 * rnd(), d: 1.25 * mix(.5, .95, rnd()), F: VOWEL[pickOf([1, 1, 5, 2])], g: mix(.4, 1, rnd()), air: .35, up: .06, fall: .6 }; });
A.make.smash = (sr, p) => { // under the strings' crack: the frame and the arm behind it, felt more than heard, and the slap of it off the near wall
  const x = new Float32Array(sr * .40 | 0); let ph = 0, q = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = 66 + 150 * Math.exp(-t * 34), e = Math.min(1, t / .0018) * Math.exp(-6.9 * t / .24); ph += TAU * f / sr; q += TAU * (212 - 30 * Math.min(1, t * 20)) / sr; x[i] += Math.sin(ph) * e * .95 + Math.sin(q) * Math.min(1, t / .001) * Math.exp(-6.9 * t / .105) * .62; }
  for (const [f, g, d] of [[318, .5, .075], [472, .36, .055], [735, .26, .04]]) { const w = TAU * f * (1 + nz() * .03) / sr; for (let i = 0; i < sr * d * 1.3; i++) x[i] += g * Math.sin(w * i) * Math.exp(-6.9 * i / sr / d) * Math.min(1, i / sr / .0006); }
  for (const [at, g, d] of [[0, .85, .012], [.0125, .30, .016], [.027, .16, .02]]) { let l = 0, l2 = 0; const o = at * sr | 0; for (let i = 0; i < sr * d * 1.5; i++) { const n = nz(); l += (n - l) * .62; l2 += (n - l2) * .16; if (o + i < x.length) x[o + i] += (l - l2) * g * mix(.7, 1, p) * Math.exp(-6.9 * i / sr / d) * Math.min(1, i / 6); } } const y = new Float32Array(x.length + (sr * .0045 | 0)); y.set(x, sr * .0045 | 0); return y; }; /* a hair after the crack, so that the two peaks do not add up */
A.STEPS.smash = 2; Object.assign(A.TAKES, { clap: 14, smash: 2 });
const db = (v) => 10 ** (v / 20);
let g = null, vol = .5, want = 0, given = -1, hands = [], ready = false;
/** Where the claps come from: how much to one side, how loud, how much of the highs is left. The stand is on the right, some stand along the far wall, a few sit on the left. */
const SEATS = [[.72, 1, 7600], [.60, .95, 6800], [.80, .8, 6000], [.46, .8, 5200], [.34, .62, 4600], [.10, .5, 4000], [-.16, .5, 4000], [-.55, .62, 5000]];
/** The murmur: fourteen people talking low to each other, each word its own pitch and vowel, seen from far across the hall. Made a voice at a time, so that no picture waits. */
function* talk() {
  const sr = SR, S = 9, n = sr * S, J = sr * .6 | 0, out = [new Float32Array(n), new Float32Array(n)]; for (let k = 0; k < 14; k++) {
    const low = k % 5 < 3, f0 = low ? mix(105, 150, rnd()) : mix(185, 240, rnd()), pan = rnd(), g = mix(.4, 1, rnd()), W = []; for (let t = rnd() * .8; t < S;) { const d = mix(.10, .22, rnd()), tone = pickOf([[1, 1], [1, .82], [.95, 1.25], [1.05, .75], [.9, 1.05]]); W.push([t, d, tone, pickOf(VOWEL), mix(.5, 1, rnd())]); t += d + (rnd() < .16 ? mix(.4, 1.6, rnd()) : mix(.02, .06, rnd())); }
    const y = new Float32Array(n); let count = 0; for (const [t0, d, tone, F, a] of W) { if (++count % 4 === 0) yield; const m = Math.min(n - (t0 * sr | 0), (d + .04) * sr | 0); if (m < 9) continue; const w = new Float32Array(m); voice(w, sr, (t) => f0 * mix(tone[0], tone[1], clamp(t / d, 0, 1)), (t) => t > d ? 0 : a * Math.sin(Math.PI * clamp(t / d, 0, 1)) ** .7, F.map((f) => f * (low ? 1 : 1.13)), .25); const o = t0 * sr | 0; for (let i = 0; i < m; i++) y[o + i] += w[i]; }
    let l = 0, l2 = 0, h = 0; for (let i = 0; i < n; i++) { l += (y[i] - l) * .30; l2 += (l - l2) * .30; h += (l2 - h) * .02; const v = (l2 - h) * g; out[0][i] += v * Math.cos(pan * 1.57); out[1][i] += v * Math.sin(pan * 1.57); } yield; }
  const e = []; for (const x of out) { let s = 0; for (const v of x) s += v * v; e.push(Math.sqrt(s / n)); } const q = BASE * .72 / Math.max(...e); for (const x of out) { yield; for (let i = 0; i < n; i++) x[i] *= q; for (let i = 0; i < J; i++) { const u = i / J; x[i] = x[i] * Math.sqrt(u) + x[n - J + i] * Math.sqrt(1 - u); } } return [out, (n - J) / sr];
}
/** The crowd's own strip on the mixer, made once the sound is on. o: another graph to measure in, with its talk done at once. */
function strips(G) { const C = G.C, c = { C, G, bus: C.createGain(), send: C.createGain(), low: C.createGain() }; c.bus.gain.value = level(); c.send.gain.value = .55; c.low.gain.value = 0; c.bus.connect(G.master); c.bus.connect(c.send).connect(G.room); c.low.connect(c.bus); c.seats = SEATS.map(([p, a, f]) => { const s = C.createGain(), q = C.createBiquadFilter(), n = C.createStereoPanner(); s.gain.value = a; q.type = 'lowpass'; q.frequency.value = f; q.Q.value = .4; n.pan.value = p; s.connect(q).connect(n).connect(c.bus); return s; }); return c; }
const level = () => (vol * 2) ** 1.6;
const sound = (chs) => { const b = new AudioBuffer({ length: chs[0].length, numberOfChannels: chs.length, sampleRate: SR }); chs.forEach((x, i) => b.copyToChannel(x, i)); return b; };
/** What the voices are made into, once: { oh: [soft, strong], yeah, talk }. */
const STOCK = { oh: [[], []], yeah: [], talk: null }; export function* stock() { for (const v of [0, 1]) for (const p of [1, 0]) STOCK.oh[p][v] = sound([yield* ohs(p)]); for (const v of [0, 1]) STOCK.yeah[v] = sound([yield* yeahs()]); STOCK.talk = yield* talk(); }
let making = null; /** From the menu on, two milliseconds at a time. */
export function prepare() { if (making) return; making = stock(); const go = () => { const t = performance.now(); while (performance.now() - t < 2) if (making.next().done) return; setTimeout(go, 18); }; setTimeout(go, 400); }
function murmurOf(c, [out, end]) { const b = sound(out); for (const [r, a, at] of [[1, 1, 0], [.93, .8, 3.7]]) { const s = c.C.createBufferSource(), q = c.C.createGain(); s.buffer = b; s.loop = true; s.loopEnd = end; s.playbackRate.value = r; q.gain.value = a; s.connect(q).connect(c.low); s.start(0, at); } }
function begin() { const G = A.live?.(); if (!G || G.C.state !== 'running') return false; g = strips(G); ready = false; let i = 0; const go = () => { const was = G.was; G.was = null; A.sample(G, i < 14 ? 'clap' : 'smash', i < 14 ? .5 : (i >> 1) % 2, 1, i < 14 ? i : i % 2); G.was = was; if (++i < 18) setTimeout(go, 30); }; setTimeout(go, 1500); /* the shuttle's own sounds first */ return true; }
/** The crowd's strip, for measuring. */
export const bus = () => g?.bus;
export const volume = (v) => { vol = v; if (g) g.bus.gain.setTargetAtTime(level(), g.C.currentTime, .05); };
/** How loud they talk, 0..1. It comes up slowly and dies down at once. */
export const murmur = (v) => { want = v; };
/** How loud the murmur is for v, in dB under a full smash. */
const low = (v) => v <= .001 ? 0 : db(mix(-33, -21.5, v));
function clapOnce(c, h, t) { const s = c.C.createBufferSource(), a = c.C.createGain(); s.buffer = h.b; s.playbackRate.value = h.r * mix(.97, 1.03, rnd()); a.gain.value = h.g * mix(.75, 1.1, rnd()); s.connect(a).connect(c.seats[h.s]); s.start(t); s.onended = () => { s.disconnect(); a.disconnect(); }; }
function gather(c, v, secs, t0) { const n = Math.round(mix(3, 30, v)); return Array.from({ length: n }, (_, i) => ({ s: pickOf([0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7]), b: A.sample(c.G, 'clap', .5, 1, i % 14), r: mix(.86, 1.16, rnd()), g: db(mix(-20, -12.5, v)) * mix(.5, 1, rnd()), at: t0 + rnd() * mix(.55, .28, v), step: 1 / mix(2.5, 4.3, rnd()), end: t0 + secs * mix(.5, 1.05, rnd()) })); }
/** Everybody's next claps up to time t. */
function clapTo(c, L, t) { return L.filter((h) => { while (h.at < t && h.at < h.end) { clapOnce(c, { ...h, g: h.g * Math.min(1, .35 + (h.end - h.at) * .9) }, h.at); h.at += h.step * (1 + nz() * .09); } return h.at < h.end; }); }
/** v: how many and how loud, secs: how long, wait: how soon. */
export function applaud(v, secs, wait = 0) { if (!g || vol <= 0) return; hands = hands.concat(gather(g, clamp(v, 0, 1), secs, g.C.currentTime + wait)); }
/** The service: whoever still claps lets it be. */
export function hush() { if (g) for (const h of hands) h.end = Math.min(h.end, g.C.currentTime + .15 + .5 * rnd()); }
function many(k, v, wait, dB, c = g, when = 0) { if (!c) return; const s = c.C.createBufferSource(), a = c.C.createGain(), p = c.C.createStereoPanner(); const L = k === 'oh' ? STOCK.oh[v > .6 ? 1 : 0] : STOCK.yeah; if (!L.length) return; s.buffer = L[Math.floor(rnd() * L.length)]; s.playbackRate.value = mix(.96, 1.05, rnd()); a.gain.value = db(dB + 5 * (v - 1)); p.pan.value = .35; s.connect(a).connect(p).connect(c.bus); s.start((when || c.C.currentTime) + wait); s.onended = () => { s.disconnect(); a.disconnect(); p.disconnect(); }; }
export const oh = (v = .7, wait = 0) => many('oh', v, wait, -10.5);
export const cheer = (v = 1, wait = 0) => many('yeah', v, wait, -9.5);
/** What a full smash adds: f how full (0..1), X where ({ dist, pan }), w how much of it (the opponent's is felt less). */
export function smash(f, X, w = 1) { A.play('smash', { power: f, gain: db(mix(-15, .5, f ** .8)) * w, ...X }); }
/** Once a picture: the next claps, and the murmur on its way. */
export function step(paused = false) { if (g && A.live() !== g.G) { g = null; hands = []; } /* the mixer has been made anew */ if (!g && !begin()) return; const t = g.C.currentTime; if (hands.length) hands = clapTo(g, hands, t + .12); if (!ready && STOCK.talk) { murmurOf(g, STOCK.talk); ready = true; given = -1; } const v = paused ? 0 : want; if (ready && Math.abs(v - given) > .004) { g.low.gain.setTargetAtTime(low(v), t, v > given ? 1.1 : .16); given = v; } }
/** For the workshop: the hall's sounds in an offline context. plan: [seconds, 'murmur' | 'applaud' | 'oh' | 'cheer' | 'smash' | a kind of audio.js, options] */
export async function rehearse(plan, secs, o = {}) {
  const C = new OfflineAudioContext(2, 48000 * secs, 48000), G = A.graph(C), c = strips(G); if (o.vol != null) c.bus.gain.value = (o.vol * 2) ** 1.6; if (!STOCK.talk) { const w = making || (making = stock()); while (!w.next().done); } murmurOf(c, STOCK.talk); c.low.gain.value = 0; if (!o.bed) G.bed.disconnect(); if (o.dry) { G.room.disconnect(); }
  for (const [t, k, q = {}] of plan) if (k === 'murmur') c.low.gain.setTargetAtTime(low(q.v), t, q.quick ? .16 : 1.1); else if (k === 'applaud') clapTo(c, gather(c, q.v, q.secs, t), secs); else if (k === 'oh') many('oh', q.v ?? .7, 0, -10.5, c, t); else if (k === 'cheer') many('yeah', q.v ?? 1, 0, -9.5, c, t); else if (k === 'smash') A.play('smash', { power: q.f, gain: db(mix(-10, .5, q.f)) * (q.w ?? 1), dist: .8, ...q }, G, t); else A.play(k, q, G, t); return C.startRendering();
}
