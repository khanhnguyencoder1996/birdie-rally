# The second after every hit (branch court_05)

## Was wrong -> done
1. Overheads landed feet together and stood. `motion_db.py after()`: left foot down behind on its ball (~+100 ms), right through and in front, hips give. `matcher.js`: the take hands over at hit+6 (js +10), the wished pace takes over from the hit on. `bot.js`: once hit, the goal is the waiting place (it pulled him back to the spot of the hit for 0.18 s).
2. Racket parked at the hip / went back up to the hit. `player.js home()`: from 35-135 ms after the hit (later when harder) a critically damped spring takes hand and racket, with the speed they have, to the ready carry. Elbow comes home from where it is (`actor.js`).
3. Smash fold builds to 200-267 ms (`overhead()`), chin up.
4. Deep lunges: trunk rises over hit+2..hit+17 frames (`rise()`), arm comes back over the same time, free palm down / in, free elbow hangs.
5. Long forehand service (fs) keeps its own finish for 0.22 s, then home.

## Measured (before = original source and motion unless said)
- nv.sh seeds 1-10, final code: 240 balls, touch 91 %, in 79 % (bar 85 / 73). One of the four groups alone had in 70 (K0, seeds 1-5).
- falls.sh bots, seeds 5-8, final code: fitting 100 % (210 hits). Hand to shoulder: oh .488 (before .484), rh .501 (.494), js .455 (.475; 9 against 7 hits). Low strokes and drives differ both ways by a few cm, 3-19 hits a kind: not proof.
- feet.sh jerks away from the hit: 78 in seeds 1-8 = 9.8 a seed (46 + 32); before 27 in seeds 1-4 = 6.8. Inside the bar of 12, but MORE than before.
- Trunk pitch after overheads, 0/100/200/300/400 ms: 12/18/20/18/14 (before 12/18/19/17/14): the average hardly moved.
- Deep hit to legs together p50 .63 s (before .60): no gain in this number.
- srvm.js: all 10 services met on the strings. No page exception in any run.

## Not solved
- Take-off / scissor before contact still squeezed into ~80 ms (not touched).
- Soft overheads: at +67-83 ms the racket is still a little above the head.
- Hard drives and backhand round strokes: racket loops once near the body at 100-300 ms (fd_1 135 km/h); single jerks in fd ft fr bx br.
- fn / fu: front foot pushes off heel first at 267-333 ms (from the take).
- fs finish passes over the head at 300 ms, then comes home fast.
- Looked at as strips only, never as playback.

## Merge
- Take the edits in src/{player,actor,matcher,bot}.js and work/motion_db.py (after(), rise(), one call in stroke()). THEN rebuild motion.bin / motion.json with motion_db.py: never copy the binary from here.
- bot.js and motion_db.py are CRLF.
- Not for the game: work/hoi_*, work/truoc*, src_goc/.
