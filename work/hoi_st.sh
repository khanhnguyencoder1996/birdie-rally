# hoi_st.sh <page?query> <name> : strips from just before the hit to .75 s after it, 1/15 s -> shots/<name>1..4.jpg (1, 3 overheads, 2, 4 low ones)
cd "$(dirname "$0")"; W="http://127.0.0.1:8821/court_05/work/$1"; b=${3:-90}
r(){ node shot.mjs "$W" shots/$2$1.jpg "const WHO=$3,HITS=5,EVERY=.0667,PRE=.0667,N=13,LVL='$4',SEEDN=$5,YMIN=$6,YMAX=$7,AZ=$8,DIST=$9,W_=198,H_=250,SKIP=${10};$(cat rev.js)" 2574 1250 ${11}; }
r 1 $2 0 normal $((b+1)) 1.6 9 1.2 3.9 0 9371 & r 2 $2 0 normal $((b+2)) 0 1.45 1.2 3.9 1 9372 & r 3 $2 1 hard $((b+3)) 1.6 9 2.2 3.9 0 9373 & wait; [ -n "$4" ] || r 4 $2 1 normal $((b+4)) 0 1.45 2.2 3.9 1 9374
