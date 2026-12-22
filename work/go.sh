#!/bin/bash
# bash work/go.sh <name> "<sheet spec>" [w h]
cd "$(dirname "$0")"; bash bundle.sh lab && node shot.mjs http://127.0.0.1:8821/court_05/work/lab.html shots/$1.png "$2" ${3:-2000} ${4:-1380}
