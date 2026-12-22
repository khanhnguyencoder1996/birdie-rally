# Overheads (oh rh js) and the late forehand (fr): report

## What was wrong
1. The drop of the racket was in the key poses but never seen: `finish()` held the arm back by 2.8 frames, so the drop fell into the last 60 ms, where the racket is solved onto the shuttle; and nothing before the release (135 ms) moved the body on.
2. At the hit the legs were put side by side and stretched (`finish()`: hips 2.6 frames early, legs lengthened by 8.5 cm): a post.
3. Every overhead folded by the same angle, hard or soft.

## What was done
- New key poses by hand (`specs_tren.js`): elbow back and hand beside the head, free arm up and apart; racket down the back; at the hit trunk tilted to the left, right knee forward, left leg back, free arm bent at the ribs; landing on the right foot in front, knee bent, chest up; `fr` carries on across to the left shoulder. Kimodo takes `cau_long_12/tren_{oh2,rh2,js,fr}_{0,1}` (6 kinds x 2 made, `tren_oh`, `tren_rh` were too low and are unused).
- `motion_db.py`: strokes with `whip` (the frame of the drop) skip `finish()`: the keys already have what it added.
- `matcher.js`: such a stroke is loaded at -.27 s and reaches the drop at -.135 s, let go or not; after the hit it runs at .8-1.1 x by force. The body stands so that the strings are above the racket shoulder, a little behind it: further in front a steep clear cannot be reached.
- `player.js` `overhead()`: legs give or stretch (+-10 cm) for the height of the meeting and the lean of the shaft, so the arm is long; tilt and forward fold grow with the force; a soft hit's follow-through is spread over .3 s. `ahead()` and `longer()` know of it.
- `fr br`: the racket is solved only within +-18..60 ms of the hit; before, its own way led it through the ribs.
- `matcher.js` for `fr`: the body stands 1.18 x further from the shuttle than in the take (without it the arm was .50, shorter than before).

## Measured
Final code unless said. Before = the code and motion of goc/, same tools.
| | before | after |
|---|---|---|
| nv.sh 1-10 | about 87 / 75 (given to me, not re-run) | touch 87, in 80 (215 balls) |
| fitting, bots (60 s, seeds 1-10) | 100 % (535 hits) | 100 % (708 hits) |
| hand to shoulder oh / rh / js / fr | .44 / .46 / .39 / .55 | .49 / .50 / .45 / .54 |
| missed at oh, rh, js (bots) | 5, with 246 hit | 2, with 334 hit |
| missed at fr (bots) | 3, with 26 hit | 4, with 26 hit |
| jerks away from the hit, a seed (feet.sh 1-4) | 13 | 7 |
| jerks near the hit, a seed | 66 | 70 |
| trunk pitch .2 s after an overhead | 24 deg | 19 deg |

nv.sh is noisy: the same ten seeds on the four states just before the last `fr` change gave 85/73, 88/74, 90/79, 85/72 (the last two are the SAME code; 72 is under the bar of 73). So 80 is not a proven gain over 75; "about as easy as before" is what the numbers carry.
`fr` .54 against .55 is within the noise of 26 hits. No page errors in the bot runs.

## Open
- `fr` met above about 1.6 m is still missed now and then, as before.
- After a hard `fr` the racket crosses to the left shoulder in .17 s, then stands there upright for .15 s; it does not go on down to the hip. A soft one (32 km/h) holds the racket out in front for .2 s.
- `ft`, `bo`, `br` keep their old takes; `ft` has no drop. `bo` was not seen in any run: unchecked.
- Legs at the hit are the same for soft and hard: only tilt, fold and speed go with the force.
- After landing the feet stay wide for about .3 s before the recovery begins.
- The two samples of a kind are nearly alike: little variety.
- Judged from strips by me only; nobody has watched it in playback, nobody has played it by hand.

## Tools
`fin.sh "<kinds>" <who> <out> <port> [seed] [az]` strips at 1/30 s; `see_t.sh` takes in the hall; `poses_tren.sh`, `plan_tren.py`, `strokes_tren.py oh=0,1 ...`; `geo_t.py <dir>`, `mis.py <dirs>` read falls.sh's output.
