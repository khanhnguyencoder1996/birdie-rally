# Net shots, lifts, lunges, side drives (branch `court_05_nhanh_luoi`)

## Cause of the early stretched arm
The takes themselves: their key poses had the hand .40-.45 m out 6 frames before the hit. Not `invite()`, not the path of `swing.js`.
`swing.js` added a second fault (shaft measured from a shoulder that is low in a lunge: hand above the shoulder, elbow folded at contact).
The late sinking was in the takes too (deepest 4-7 frames after the hit, then about 13 frames held).

## Changed
- `work/lowarm.py` (new): after `finish()`, for fn fl fu bn bl bu: body later against the hit, hold cut out, racket arm from key places (two-bone IK), free arm, long rear leg (fn fu). For fd bd fx bx: only the arm after the hit and the timing.
- `work/motion_db.py`: two lines (import, call). `NOLOW=1` leaves it out.
- `assets/motion.bin`, `assets/motion.json`: rebuilt (same size).
- `src/matcher.js`: three lines, fu fx bu bx count as deep; the way out starts 5 frames after the hit (was 9), quicker from +1 (was +4).
- `src/player.js`: soft net shots and side drives also use the performance's follow-through; it comes in at .03-.16 s for lunges.
- `src/swing.js`: shaft flatter when the shoulder is low.
- No overhead stroke, bot, help or control touched. No Kimodo job used.

## Measured (before = goc motion and source, same tools)
| | before | after |
|---|---|---|
| beginner, seeds 1-10, touch / in | about 87 / 75 (given, not re-run) | 90 / 77 (201 balls) |
| bots 12 seeds, fitting whole-body strokes | 99.7 % (622) | 99.7 % (645) |
| jerks away from the hit, a seed | 16.5 (seeds 1-4) | 9.5 (seeds 5-8); build before the last key change 8.5 (seeds 1-4) |
| deep hit to legs together, median | .80 s (seeds 1-4) | .70 s (seeds 5-8); build before 0.58 s (seeds 1-4) |

Hand to shoulder at contact, m, bots seeds 1-12 (n before / after):
bn .505 -> .510 (59/64), bu .482 -> .495 (14/22), fn .427 -> .436 (41/39), fu .447 -> .457 (35/31), fx .352 -> .392 (24/20), bx .373 -> .516 (10/9), fd .346 -> .346 (36/34),
bl .407 -> .397 (7/17), **bd .380 -> .344 (15/23), fl .525 -> .497 (11/6)**.

## Not solved
- bd and fl reach a little less at contact (few hits; the takes' contact pose of bd was not changed, so perhaps chance; not proven).
- fx still sinks after the hit: hip .67 -> lowest .58 at +250 ms, up at +400 (one hit traced; bx lowest +100, up at +200). Its elbow is still folded at contact in some hits.
- When the player gets there late (under .3 s) there is no preparation to see.
- bl and fl are rare; seen in few pictures. Chest-high strokes (fk) not changed.
- Seen as strips of stills, not as moving pictures.

## Merge
Take `lowarm.py` + the two lines in `motion_db.py`, the three source edits, then REBUILD motion.bin / motion.json: never copy the binary over the other branch's.
Test helpers only (not for the game): `av.*`, `db_av/`, `lt.py`, `ltr.*`, `revd.sh`, `cmpd.sh`, `see6.sh`, `dr0.js`, `feet0.sh`.
