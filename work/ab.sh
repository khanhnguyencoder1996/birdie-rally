#!/bin/bash
# bash work/ab.sh <human|bots> [sec] [seeds] : the kept earlier version (page main_old.html) beside the present one, same random numbers, all in parallel
cd "$(dirname "$0")"; m=$1; sec=${2:-60}; k=${PORT:-9401}; T=$(mktemp -d)
for s in ${3:-1 2}; do for v in ${VER:-old main}; do
  R="(()=>{let s=$((s*7919+13));Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}})();"
  if [ $m = human ]; then J=$(sed "s/HELP/.5/;s/SHOW/${SHOW:-0}/;s/SEC/$sec/;s/TERR/.045/g;s/ERR/.07/g;s/let sd=7/let sd=$((7+s))/" human.js); L=easy; else J=$(sed "s/LV/'${LEVEL:-hard}'/;s/SHOW/${SHOW:-0}/;s/SEC/$sec/" sim.js); L=${LEVEL:-hard}; fi
  p=main; [ $v = old ] && p=main_old; ST=true; [ $v = nostep ] && ST=false; J=${J//STR/$ST}; J=${J//JMP/${JUMP:-0}}; J=${J//FACE/${FACE:-0}}; TR=.8; [ $v = nocam ] && TR=0; J=${J//TRK/$TR}; J=${J//HANDS/${HANDS:-1}}; sleep .8
  (a=$(date +%s); node shot.mjs "http://127.0.0.1:8821/court_05/work/$p.html?qa&level=$L" - "$R$J" 640 360 $k > $T/${s}_$v; echo "   $(( $(date +%s)-a )) s" >> $T/${s}_$v) & k=$((k+1)); done; done; wait
for f in $T/*; do echo "== seed_version $(basename $f)"; cat $f; done
