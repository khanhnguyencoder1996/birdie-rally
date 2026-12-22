# The game around the rally (branch court_05)

Changed: `src/main.js`, `src/shell.html`, `src/match.js` (one line in `service()`), `HUONG_DAN.md`. `src/assist.js`, `src/bot.js` are untouched. "Before" is `goc/`, built as `work/goc.html`.

## Faults found by real clicks and keys, and fixed
| Fault (before) | Now |
|---|---|
| The server could walk with WASD anywhere, over the net line too (x -5.84, z -0.17), and serve from there | server and receiver stay in their service court, from outside it he walks back first |
| Button held as the point ended: he stood where he was up to 6.5 s and served from there (1.54 m off) | the wind-up ends with the point; a button still down begins again at the next service |
| A press during the swing was lost although the button stayed down | begins as soon as the stroke is over |
| Esc back into a running rally: the shuttle flew on at once | 1.2 s "Chuẩn bị…" with the shuttle standing |
| Esc or lost focus with a button or key down | both let go |
| N threw a match away at one touch (it lies beside M) | asks once, second N within 2.5 s |
| A Space or click still meant for the rally closed the end card | the card takes no click in its first .7 s |
| M in a focused list muted the sound | no longer |
| Without pointer lock the pointer stopped where the cursor met the window's edge | goes on toward the edge while one pushes |
| Text of messages lay over the hall's score board, also behind the menu | own dark plate under the score, never in the menu |
| Without pointer lock a click over the score or the court map did nothing | counts |
| Pointer far to a side or a mere tap: 19 of 80 services were faults (`srvbox.js`) | 1 of 80; the pointer chooses the place inside the box |
| A new match begun during a lunge: the lunge carried the player metres off | the step ends |
| Tall windows lost the net posts | the view opens until the court's width is seen |

## Camera behind the player (pretend beginner, 1280 x 720, `cam.sh`)
| While the shuttle is coming | before | now |
|---|---|---|
| shuttle in the picture | 81 % | 99.6 % |
| shuttle and player to the hips | 75 % | 95.4 % |
| hits hidden by the own body | 3.9 % | 1.9 % |
| fastest turn | 42 deg/s | 55 deg/s, no jumps |
It looks .36 s ahead on the shuttle's way, steps back up to 1.5 m for a high one and is close again at the hit (staying back cost about 3 points of touch rate). "High" view: 86 -> 100 %.

## Words and pace
Hints name only the button; reasons of a point name who did what ("Minh giao ra ngoài ô"); "Ván 2"; a reminder after 8 s without a service; shorter controls list. A click between rallies sends both back to their places at once (4.3 -> 1.9 s). Without it: next service set up 3.9 s after the point (median), struck by the opponent at 5.9 s.

## Levels (pretend beginner's share of points, 6 seeds x 2 x 200 s, `lv.sh`; noise about 3.5)
| | easy | normal | hard | rally |
|---|---|---|---|---|
| present bot.js | 62 % | 58 % | 34 % | 4.9 / 4.4 / 3.7 |
| with `work/bot_reach.py` (NOT applied) | 53 % | 42 % | 26 % | 5.3 / 4.9 / 4.0 |
Speed, reaction, aim, margin and power hardly move these numbers. The cause: the opponent plans overheads .12 to .35 m above what his arm reaches, so he misses them or meets them with the top of the frame (hard smashes: 18 of 92 on the frame; 1 of 62 with the patch). That is "where the shuttle is met", outside this part, so it is left as a ready patch. With 53 % a match to 11 is still won from 4:8 about one time in nine.

## Checks
`node rt.mjs main.html [names] [port]` (real mouse and keys, 92 checks; `LOCK=1` = the page holds the pointer), `person.mjs` (whole match in real time), `cam.sh`, `lv.sh`, `nvl.sh`, `srvt.js` (120 services at 60/100/144 Hz, irregular frames: all on the strings), `vari.sh` (a page with one number changed), `missdbg.sh`, `bo.sh`.
Pass bar, `nv.sh` seeds 1-10, last version: 179 balls, touch 88 %, in 78 % (same seeds before: 182 balls, 84 / 74). Three whole matches with real mouse events at 1280 x 720: 100 frames/s, p99 10.1 ms, no page errors (others were working on the PC too).

## Open
- Levels: see the patch above; until something mends the opponent's overheads, easy and normal differ little and about a third of the player's services on easy are aces.
- Nobody has played it by hand. In the "high" view about one hit in five is behind the own body (as before).
- In headless Chrome the pointer lock works only with `LOCK=1`; the browser's own Esc is imitated by `exitPointerLock()`.
