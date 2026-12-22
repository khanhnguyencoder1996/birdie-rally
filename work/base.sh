#!/bin/bash
# bash work/base.sh <main|main_old> <seconds> "<seeds>" "<faces>" [lines] : the pretend player, sums per face; shots go to work/shots/base_<page>_<face>_<seed>.txt
cd "$(dirname "$0")"; k=${PORT:-9501}
for f in ${4:-1 -1}; do for s in ${3:-1 2}; do
 J=$(sed "s/HELP/.5/;s/SHOW/999/;s/SEC/$2/;s/TERR/.045/g;s/ERR/.07/g;s/let sd=7/let sd=$((7+s))/;s/STR/true/;s/JMP/${JUMP:-0}/;s/TRK/.8/;s/HANDS/1/" human.js); J="const AIMB=${AIM:-0},DRILL='$DRILL';"${J//FACE/$f}
 R="(()=>{let s=$((s*7919+13));Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}})();"
 node shot.mjs "http://127.0.0.1:8821/court_05/work/$1.html?qa&level=${LEVEL:-easy}" - "$R$J" 640 360 $k > shots/base_$1$DRILL${AIM:-0}_${f}_$s.txt & k=$((k+1)); sleep .5; done; done; wait
python base.py $1$DRILL${AIM:-0} "${4:-1 -1}" "${3:-1 2}"
