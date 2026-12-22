#!/bin/bash
# bash work/humans.sh [show] [sec] : a shaky player against the easy bot: no help, default help, full help
cd "$(dirname "$0")"; [ -n "$NOB" ] || bash dev.sh || exit 1; k=9391
for h in 0 .5 1; do sleep .8; sed "s/HELP/$h/;s/STR/true/;s/JMP/${JUMP:-0}/;s/TRK/.8/;s/HANDS/1/;s/SHOW/${1:-6}/;s/SEC/${2:-120}/;s/TERR/${TERR:-.045}/g;s/ERR/${ERR:-.07}/g" human.js > /tmp/hu_$h.js; (echo "== help $h"; node shot.mjs "http://127.0.0.1:8821/court_05/work/main.html?qa&level=${LEVEL:-easy}" - "$(cat /tmp/hu_$h.js)" 1280 720 $k) > /tmp/h_$h & k=$((k+1)); done; wait; cat /tmp/h_0 /tmp/h_.5 /tmp/h_1
