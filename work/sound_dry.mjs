import { make } from '../src/audio.js'; import { met, row } from './snd_met.js';
// node work/sound_dry.mjs <kind> [from Hz] : one sound of the bank alone, by force
const K = process.argv[2] || 'string'; for (const p of [.05, .2, .4, .6, .8, 1]) for (const c of K === 'string' ? [1, .5] : [1]) for (let i = 0; i < 2; i++) console.log(row(K + ' ' + p + ' ' + c, met(make[K](48000, p, c), 48000, .06, +(process.argv[3] || 300))));
