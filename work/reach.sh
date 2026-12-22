# reach.sh <page?args> <out dir> "<seeds>" [port] : reach.js for normal and hard bots, then reach.py
cd "$(dirname "$0")"; mkdir -p $2; rm -f $2/*.json; k=${4:-9361}; j=0; for s in $3; do for l in normal hard; do (node shot.mjs "http://127.0.0.1:8821/court_05/work/$1" - "const SEC=${SEC:-60},SEEDN=$s,LVL='$l';$(cat reach.js)" 640 360 $k > $2/$l$s.json)& k=$((k+1)); j=$((j+1)); [ $((j%3)) = 0 ] && wait; done; done; wait
"E:/roblox-shorts/.venv-vieneu/Scripts/python.exe" -X utf8 reach.py $2 $5
