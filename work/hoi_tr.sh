# hoi_tr.sh <page> <out> <port> WHO LVL SEEDN YMIN YMAX HITS SKIP N : numbers after a hit at 1/30 s
cd "$(dirname "$0")"; node shot.mjs "http://127.0.0.1:8821/court_05/work/$1.html?qa" - "const WHO=$4,LVL='$5',SEEDN=$6,YMIN=$7,YMAX=$8,HITS=$9,SKIP=${10},N=${11};$(cat hoi_tr.js)" 640 360 $3 > sc/$2.txt
