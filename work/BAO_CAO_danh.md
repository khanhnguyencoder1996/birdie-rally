# Strokes that still fell back: report

## What was wrong (logged for every hit that was no fitting performance: work/fall.js, falls.sh, falls.py)
1. `stretch()` began an older lunge up to .62 s ahead, before a performance could be chosen.
2. A bot pressed one frame before the shuttle's place was known: the kind was chosen for where the racket waited.
3. The meeting moved after the choice (player late or early): the body went on to the old place.
4. No kinds for 1.45-1.9 m at the side, chest height far out, shuttles already behind, and .25 m at the net.
5. Folded arm: the body was set too near, the reach was counted from a reckoned shoulder up to .24 m from the real one, and the old key poses had the hand .04-.12 m from the shoulder.
6. Overheads chosen for a shuttle under 2.07 m were met up to .7 m behind the shoulder.

## What was done
- `cast()`: the body is set by the arm's length for that very place (`span`), every kind has its height band (`kinds`), `fits` asks less the less time is left, `mend` lets the feet follow a meeting that moves.
- Reach is counted from where the shoulder really is in the performance (`give`, `longer`).
- Eight new kinds (ft bt fr br fx bx fu bu) and all others but the services made again with Kimodo from new key poses (specs_5.js, keys5/, takes in E:/roblox-shorts/episodes/_look/kimodo/cau_long_11).

## Measured (60 s runs; original = base.html?qa&db=db_base)
| | original | now |
|---|---|---|
| fitting performance, bots hard / normal | 82.2 % (146) / 88.9 % (126) | 100 % (306) / 100 % (325) |
| fitting, beginner / his opponent | 80.4 % (107) / 78.2 % (101) | 98.5 % (202) / 100 % (212) |
| hand to shoulder at the hit: fd bd oh fl fn | .385 .305 .407 .540 .393 | .386 .363 .451 .515 .403 |
| bl, rh | .274 .317 | .406 .450 |
| hits a rally, bots hard / normal | 4.2 / 5.0 | 6.1 / 7.9 |
| nv.sh seeds 1-10 | given: touch 87 in 75 | touch 88 in 77 (208 balls) |

"Fitting" = a performance inside the height bands of fit.js (the eight new kinds have bands of my own in fall.js). The two versions were not run on equal numbers of hits, and runs of one seed differ.

## Not solved
- More jerks of arm joints: flaws2.js counts 540 in two minutes against 371 (about 10 a hit against 8). Worst: fr, .1 s before the hit, where the racket's own way takes over from the take (widening that change did not help and was taken out again).
- Racket still after a hard hit: frz.js finds it neither in the original nor now, so nothing can be claimed.
- Short arms remain in few hits: js .33 (9), bx .33 (7), fx .36 (20); one hit in ten of fd is under .29.
- fr and low bl/bu are missed by .1-.2 m now and then; steep soft clears need the shuttle right above the shoulder, not ahead of it, or the strings do not reach.
- `bo` was made again but no player used it in these runs.

## Tried and dropped
Meeting overheads .1-.4 m ahead of the shoulder (looks right, but a third of the opponent's overheads missed); body nearer by .08 m (folded arms).
