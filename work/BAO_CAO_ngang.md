# Services and side drives (second pass)

Game files: `src/match.js`, `src/main.js`, `src/player.js`, `src/matcher.js` (one line or two each). Data: `work/motion_db.py`, `work/strokes.json`, `work/keys_ngang/`, takes `cau_long_13/ngang_*` (12 Kimodo samples of 14).

## Wrong before, done now
1. **High service (fs):** new take: half side-on, left foot ahead, racket back at shoulder height, shuttle held out on a longer arm; weight and hips turn to the net, right heel lifts, racket ends over the left shoulder, free arm opens. The racket is solved onto the shuttle only round the meeting, so the long arc is the take's own.
2. **Short service (bs):** right foot ahead, knees soft, short draw-back, push over .3 s (it was .2), its own follow-through; the elbow of the shuttle arm out and down.
3. **Side drives (fd, bd):** the body was placed by the direction of the HAND, though the shaft lies out to the side: the arm was folded. `cast()` now reckons with the shaft and asks for a longer arm when there is time. New low takes: fd steps out right, bd crosses the right foot; the way home runs at 1.3 x (`quick` in motion_db.py).
4. **Late backhand (br):** the free hand used to be pushed up in front of the face by the racket; it now trails low behind.

## Measured (bots, 60 s a seed, seeds 1-10, both levels; hand to shoulder at contact in m, number of hits in brackets)
| | before | after |
|---|---|---|
| whole-body stroke fits | 566 of 567 | 564 of 566 |
| fd | .334 (33) | .467 (32) |
| bd | .363 (29) | .399 (7); .435 (9) in the build before |
| fx | .380 (15) | .404 (13) |
| bx | .466 (10) | .511 (11) |
| br | .458 (25) | .456 (24) |
| hips at contact fd / bd | .88 / .90 | .76 / .76 |
| jerks away from the hit, a seed | 12 (seeds 1-6) | 7.5 (seeds 1-6) |
| service faults, srvbox | 1 of 80 | 1 of 80 (the same one) |

Pretend beginner (`nv.sh`, final build): touch 87 / 93 and 87 / 93 %, in 77 / 86 and 77 / 85 % (seeds 1-5, 6-10; K0 / K1). Not run on the old page here. `srvt` at three pointer places: 240 services, none off the strings. `srvm`: 18 of 18 met. No page errors.

## Open
- bd: mean .40 on 7 hits, short of .42. When the kind is chosen late, or the shuttle comes at the body's side, the arm is still folded (one test feed plays br with .12 m, .14 before). fx is .40 too: no new takes for it.
- The bots play bd less often than before (7-9 against 29 in ten seeds): it is chosen only when the feet have time.
- One jerk of the free forearm seen after br (six seeds).
- Before the button is down the player waits in the high-service stance; the right button changes the stance, as before.

## Merge
- `matcher.js cast()` is one long line: `flank` is new in it (direction, `far`, `low`, cost).
- Merge `motion_db.py` (CRLF) and `strokes.json` (only fs, bs, fd, bd, br entries), copy `keys_ngang/`, then REBUILD `assets/motion.*`; never copy the binaries.
- Tools, not needed in the game: `specs_ngang.js`, `plan_ngang.py`, `strokes_ngang.py`, `side.*`, `srvs.*`. The state before: `truoc.html?qa&db=db_truoc`.
