# Report: backhand at the net and low, forehand low, late corners, round the head

## What was wrong and what changed
- **Cause of the folded arm at contact.** During a swing the body placed itself for the point the arm could already reach, not for the shuttle, and it misjudged how far a sideways shaft reaches. `player.js` now aims the body at the shuttle and a new `length()` moves the feet until the wrist is .535 m from the shoulder at the meeting. `swing.js` keeps the arm long just before and after low and side hits.
- **Low lunges (bn bl bu fn fu).** `lowarm.py`: hips .09-.13 m higher (bn bl bu), back foot .16 m further out (fn fu bl). The back leg is long, on the inner edge.
- **Round the head.** New Kimodo take (`trai_rh_0`, `_1`, two samples used): trunk bent left, arm over the head, contact above the left shoulder, landing on the left foot. Keys in `specs_trai.js`, `keys_trai/rh.json`.
- **Overheads.** `TALL` 1.05 -> 1.09. Same six seeds, alone: oh 13 -> 45 % of hits near the longest arm, rh 68 -> 96 %.
- **Speed of low lifts.** 145-182 km/h from .3 m is not plausible. `bot.js` tries a flatter or shorter lift above 126 km/h.

## Measured (before -> after)
Hits with the arm at 95 % or more of its longest within 100 ms (before: seeds 1-3, after: seeds 1-6, bots):
bl 14 -> 89, bn 100 -> 97, bu 86 -> 90, fn 31 -> 57, fu 33 -> 100, br 71 -> 82, rh 9 -> 96, oh 22 -> 45, bd 33 -> 39, bx 100 -> 67 (3 and 6 hits: says little), fd 0 -> 14, fx 15 -> 9 (its arm still got longer, .385 -> .496 m), all 29 -> 61.
The target of 9 in 10 is met by bn bu fu rh fr, nearly by bl fl (89, 9 hits each), NOT by br fn oh js bd bx fd fx ft.
Hand to shoulder at contact, mean / p10: bl .417/.293 -> .501/.482, bn .523/.446 -> .531/.501, bu .485/.462 -> .522/.499, br .455/.369 -> .507/.483, fn .417/.245 -> .499/.467, fu .460/.393 -> .532/.515, rh .496/.476 -> .542/.535. js is a little shorter in the mean: .446/.313 -> .436/.314 (11 hits).
- Beginner, seeds 1-10: touch 89 %, in 76 % (bar 85 / 73). Seeds 1-25: original 92 / 78, now 90 / 76. Within chance (about 540 balls each), but not better.
- Bots fitting 100 %. Services all met. No page errors.
- Jerks away from the hit: 8.7 a seed (original 7.7, three seeds). Jerks NEAR the hit went up, 224 -> 348, with 97 wind-ups against 78.
- Low hits over 140 km/h: 1 of 84.
- Rallies are longer (about 10 hits against 7-8): the opponent misses fewer shuttles by reach. So he is a little harder to beat.

## Not done or not good
- A rushed bl at .9 m (little time) still meets with a folded arm.
- fk, bt and bo were NOT seen in a picture: too rare in play. ft looked fine in the one strip I got.
- Side drives (fd fx bd bx) are only helped by `length()`; their takes were left to the other engineer.
- The stance after the new round the head is wide; the recovery is the other engineer's.
- The after pictures were compared by eye with the before strips; no outside reviewer has seen them.

## Merge
Merge base for lowarm.py and strokes.json: goc/ (line ends as there). Take `src/player.js`, `src/swing.js`, `src/bot.js` (CRLF), `work/lowarm.py`, the two rh entries in `work/strokes.json`, `work/keys_trai/`. Then REBUILD `assets/motion.*` with `motion_db.py`. Do not copy the motion files.
