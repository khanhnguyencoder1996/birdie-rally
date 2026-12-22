# Sound of Court 05: report (23 December 2026)

Nobody has listened to it. Everything below is measured. Run: `bash dev.sh`, then `node sound_check.mjs "1 2 3"` (about 1.5 to 3 min, ports 9366 and up; `KEEP=1` prints again from the last numbers). Last result: `shots/sound_check.txt`.

## What was wrong, by measurement
| | before | now | real |
|---|---|---|---|
| hit, loudest third octave holds | 62 % (worst 72 %): a ping | 25 % (worst 34 %) | 20-33 % |
| hit, 300-900 / 900-2.5k / 2.5-6k / over 6k Hz | 11/68/13/9 % | 35/39/15/13 % | 8-40 / 22-41 / 12-32 / 4-26 % |
| strike to sound, own hit | 8.4 ms (6 of them the compressor's look-ahead) | 2.4 ms | at once |
| smash (52 m/s) over a stroke of 27 m/s | 11.8 dB | 9 dB | 12 dB (20 dB from 27 to 80 m/s) |
| squeak | saw at 0.85-1.5 kHz | nearly one tone, 2.1-2.9 kHz | 1.7-3.2 kHz |
| whoosh | started when the button was let go | loudest at the meeting (-5 ms) | |
| own steps, own whoosh | always in the middle / followed the pointer | on the side of the picture where he is | |

The loss of 3 dB between soft and hard is on purpose: soft net shots must stay in hearing.

## Facts used
- Loudness: smash 81 +- 3 dB at 80 m/s, drop 61 +- 2 dB at 27 m/s, 9 m away. Frontiers in Human Neuroscience 2021, 10.3389/fnhum.2021.779343.
- String bed, tapped: 1000-1300 Hz at 20-30 lb (badmintoncentral.com, 3 Nov 2015; seen as a search summary only, the page itself was gone).
- Contact 1 to 1.4 ms: `reference/contact_physics_facts.md` 3.01-3.07.
- Spectra of real hits: no paper found. Measured instead: 18 hits in seven CC0 recordings of freesound.org (324244, 418533, 379325, 499399, 497962, 629922, and 455778, the same hall as 629922), first 60 ms after the strike, the noise before it taken off. Quarter to three-quarter values: centre 1.9-4.0 kHz, down 10 dB in 6-16 ms, crest 14-21 dB. The recordings were made with unknown distance and gain, some are processed, and 499399 / 497962 / 379325 carry only the word "Badminton". Nothing of them is in the game.
- Whoosh: CC0 651857, 838769: 30-75 ms (some 130) within 10 dB, centre 0.65-3.2 kHz.
- Squeak: CC0 71224, 88502, 68247: 1.6-3.3 kHz, middle 2.4-2.8, 45-130 ms, octave 10-25 dB under the tone. The mechanism (ribs that detach at a steady rate, about 5 kHz in the laboratory): Djellouli et al., Nature 650, 2026; Physics Today June 2026.
- Hall 24 x 28 x 8.4 m = 5,600 m3: BB93 (2015) table 7 allows 2.0 s over 530 m2; DIN 18041 (as quoted in Forum Acusticum 2023, paper 571) 0.75 lg V - 1 = 1.8 s. Highs: the same recordings, 1.2 s at 8 kHz.
- Ventilation: BB93 40 dB for a new sports hall.
- Steps: sound strongest under 500 Hz (Ekimov and Sabatier 2006, seen through a citing text).
- Shuttle on the mat, net, cloth, breath, palm on strings: no figures found; reasoned from mass, speed and contact time.

## What changed
- `src/audio.js`: string hit, frame, floor, squeak rewritten; every sound of the bank brought to one loudness (A curve, loudest 25 ms) and `LEVEL` in dB says how loud a kind is by force; new kinds `cloth`, `breath`, and the chimes for a point replaced by three pats of the palm on the strings (won, .45 s after) and a soft breath out (lost); a bent curve in place of the compressor; the hall's answer by octave with early walls; ventilation in stereo; 2 to 6 takes, never the same twice running; the bank is filled completely in the first seconds.
- `src/main.js`: `air()` (new, before `step`) plays whoosh, shirt and breath at the meeting for both players; the whoosh calls in `letGo` and `doServe` are gone; own steps take their side from `heard()`; steps at least .5 s apart (was .42), the opponent's .75 (was .6).
- `globalThis.__cue(kind, options)` sees every sound the game asks for (used by the check).

## Checks
Six rallies of 50 s (seeds 1 2 3 8 9 10): 84 of 84 pass, see `shots/sound_check.txt`. Real time with two bots: context running, peak -5 to -9 dBFS, no overload, longest frame 20-23 ms.
Pretend beginner, seeds 1-10, run twice: touch 84 %, in 75 % (381 balls; the second ten 86 / 77, the first 82 / 73). Main version the same hour: 82 / 68 (152 balls). The game is not repeatable from run to run, not even with one seed, so these differ by chance; the sound does not touch play. Services 12 of 12.

## Open
- Ears. Doubtful first: the breath (may sound like a hiss), the pats after a point (the figure does not pat), the lost-point breath, overall loudness (hits are shorter, so 5 dB less loud than before by the 50 ms measure).
- The bounds of the check are mine where no figure exists (steps, floor, cloth, breath, direct over room).
- Own hits as played stood 9 to 18 dB over own steps from one set of rallies to another, by how hard they were played; a 27 m/s stroke stands 14 dB.
- The latency of the sound card and the browser comes on top and is not measured.
