# aft.sh <page> <out> <port> EV WHO SEEDN YMIN YMAX AZ HITS SKIP [N] [EVERY]
cd "$(dirname "$0")"; N=${12:-24}; node shot.mjs "http://127.0.0.1:8821/court_05/work/$1?qa" shots/$2.jpg "const EV='$4',WHO=$5,SEEDN=$6,YMIN=$7,YMAX=$8,AZ=$9,HITS=${10},SKIP=${11},N=$N,COLS=12,EVERY=${13:-.0334},DIST=3.6,W_=165,H_=235,LVL='normal';$(cat aft.js)" 1980 900 $3
