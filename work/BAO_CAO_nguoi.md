# The person up close: report

Changed: `src/live.js` (new), small calls in `src/actor.js`, `src/player.js`, `src/main.js`. `src/hall.js` untouched.
No data to rebuild; bundle again with `dev.sh`.

## What is in it
- Gaze: eyes first, head after, limits of a neck; shuttle, then the reading of the other player, floor / net / opponent between rallies.
- Blinks (lids turn about the eyeball in the shader), breathing that follows effort, jaw a little open when hard at work.
- Racket hand: looser waiting, closed in the hit, thumb up the back of the handle for a backhand. Free hand hangs loose.
- Shirt, shorts, hair swing on springs, outward only. Shaft bends in a hard hit. Toes lie flat when the heel lifts.
- `Life.clear` keeps hand, forearm and racket out of body, face and other arm. Off within .025 s of the meeting, full from .08 s.
- Skin deep under shirt and shorts is no longer drawn: it came through the sleeve in the forehand service.

## Measured (main version -> this copy)
- Something through something, `through.sh "1 2 3 4"`, 14,404 frames: user 10.6 % -> 1.7 %, other 7.7 % -> 1.1 %.
  Builds between gave user 1.3-2.3 %, other 1.0-1.3 % (rallies differ from run to run). Hard level, an earlier build, 7,202 frames: 1.9 / 0.9 %.
- Head tilt p99 49 -> 21 deg, head turned from the chest p99 99 -> 78 deg, head speed p99 734 -> 380 deg/s (one seed, 60 s).
- Eyes off a coming shuttle: p50 6, p90 31 deg. The large ones sampled were straight overhead or behind his back.
- Lowest toe end against its height standing: 3.7 cm under -> 1.9 cm under.
- Jerks (`flaws2.js`, seeds 3, 5, 7): 648 -> 678, within the scatter (145-255 a run).

## Pass bar (`nv.sh`, seeds 1-10)
- Final build, two runs: 166 balls touch 85.7 / in 72.1 (in BELOW 73), then 162 balls 89.0 / 78.5. Together 87.3 / 75.3.
- One build earlier: 175 balls 87.5 / 75.
- Side by side on seeds 1-20: main 342 balls 85.1 / 71.5, this copy 339 balls 88.3 / 76.9. Runs with one seed do not repeat; read this as "no loss", not as a gain.
- Services: 20 of 20 met on the strings. No page errors.

## Not reached
- Not zero: racket at the holding hand in the backhand service (up to 3.3 cm in capsules; looks right in the pictures, left alone on purpose), racket at the left forearm in low backhand wind-ups, 1-3 frame overlaps in lunges and fast swings (forearm in the trunk up to 17 cm).
- Shoulder girdle and trunk balance: only the left shoulder lifts a little more; nothing new for the trunk.
- Through the eyes, looking down between rallies, the collar shows an empty shirt. The main version does the same.
- Not looked at: shaft bend in a smash from near, the end card itself, a packed build with quantized meshes. Judged from stills, not from playback. Frame rate not measured (others share the GPU).

## Tools
`through.sh`, `at.sh` (stills by time), `near.sh`, `still.js` (posed face and hand), `serve.js`, `eyes.js`, `gaze.js`, `gz2.js`, `toes.js`, `times.js`.
