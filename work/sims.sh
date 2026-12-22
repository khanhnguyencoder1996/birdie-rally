#!/bin/bash
# bash work/sims.sh [show] [sec] : two bots on every level, in parallel
cd "$(dirname "$0")"; bash dev.sh || exit 1; k=9381
for l in normal hard; do sleep .8; sed "s/LV/'$l'/;s/SHOW/${1:-3}/;s/SEC/${2:-70}/" sim.js > /tmp/sim_$l.js; (echo "== $l"; node shot.mjs "http://127.0.0.1:8821/court_05/work/main.html?qa&level=$l" - "$(cat /tmp/sim_$l.js)" 640 360 $k) > /tmp/o_$l & k=$((k+1)); done; wait; cat /tmp/o_normal /tmp/o_hard
