# strips of the hits: rows.sh <seed base> -> shots/r1..r4.jpg
cd "$(dirname "$0")"; W="http://127.0.0.1:8821/court_05/work/main.html?qa"; b=${1:-20}
r(){ node shot.mjs "$W" shots/$1.jpg "const WHO=$2,HITS=5,EVERY=.0833,PRE=.5,N=12,LVL='$3',SEEDN=$4,YMIN=$5,YMAX=$6,AZ=$7,DIST=$8,W_=215,H_=270,SKIP=$9;$(cat rev.js)" 2580 1350 ${10}; }
r r1 0 normal $((b+1)) 1.6 9 .35 4 0 ${P0:-14101} & r r2 0 normal $((b+2)) 0 1.6 .35 4 1 $((${P0:-14101}+1)) & r r3 1 hard $((b+3)) 1.6 9 2.6 3.8 0 $((${P0:-14101}+2)) & r r4 1 normal $((b+4)) 0 1.6 2.6 3.8 1 $((${P0:-14101}+3)) & wait
