#!/bin/bash
# bash work/hand.sh <out> "<list of [r|w|s, cx, cy, pitch, dt]>"
cd "$(dirname "$0")"; sed "s/=LIST/=$2/" hand.js > /tmp/hand.js; node shot.mjs "http://127.0.0.1:8820/court_05/work/main.html?qa" shots/$1.jpg "$(cat /tmp/hand.js)" 2880 1600 9371
