#!/bin/bash
# through.sh "<seeds>" [page] [sec] [level] : frames in which something goes through the body, both players, added up
cd "$(dirname "$0")"; mkdir -p shots; P=${2:-main.html?qa}; po=${PORT0:-9365}; i=0
for s in $1; do node shot.mjs "http://127.0.0.1:8821/court_05/work/$P" - "const SEC=${3:-60},SEEDN=$s,LVL='${4:-normal}',HUMAN=0,TOP=14;$(cat through.js)" 640 400 $((po+i)) > shots/th_$s.txt & i=$((i+1)); done; wait
E:/roblox-shorts/.venv-vieneu/Scripts/python.exe -X utf8 through.py $1
