#!/bin/bash
# near.sh out port SEED WHO PART START EVERY N COLS "AZ" [FOV DIST W H LVL PAGE]
cd "$(dirname "$0")"; mkdir -p shots
node shot.mjs "${16:-http://127.0.0.1:8821/court_05/work/main.html?qa}" shots/$1.jpg "const SEEDN=$3,WHO=$4,PART='$5',START=$6,EVERY=$7,N=$8,COLS=$9,AZ=[${10}],FOV=${11:-24},DIST=${12:-1},W_=${13:-300},H_=${14:-300},LVL='${15:-normal}';$(cat near.js)" $(( ${13:-300} * $9 )) 900 $2
