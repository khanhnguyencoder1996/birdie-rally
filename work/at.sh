#!/bin/bash
# at.sh out port SEED WHO PART "t1,t2" "AZ" FOV DIST W H [PER EVERY PAGE]
cd "$(dirname "$0")"; P=${12:-1}; n=$(echo "$6" | tr ',' '\n' | wc -l)
node shot.mjs "${14:-http://127.0.0.1:8821/court_05/work/main.html?qa}" shots/$1.jpg "const SEEDN=$3,LVL='${LVL:-normal}',WHO=$4,PART='$5',TIMES=[$6],AZ=[$7],FOV=$8,DIST=$9,W_=${10},H_=${11},PER=$P,EVERY=${13:-4};$(cat at.js)" $(( ${10}*n*P )) $(( ${11} )) $2
