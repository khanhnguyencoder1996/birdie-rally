# falls.sh <page> <out dir> [bots|nov|all] ["seeds"] : what every hit was. Four pages at a time; then falls.py <out dir>
cd "$(dirname "$0")"; P=${1:-main.html?qa}; O=${2:-shots/falls}; W=${3:-all}; SD=${4:-"1 2 3 4"}; mkdir -p $O; rm -f $O/*.json; U="http://127.0.0.1:8821/court_05/work/$P"; k=9361; j=0
go(){ (node shot.mjs "$U" - "$1" 640 360 $k > $O/$2.json) & k=$((k+1)); [ $k -gt 9386 ] && k=9361; j=$((j+1)); [ $((j%4)) = 0 ] && wait; }
if [ $W != nov ]; then for s in $SD; do for l in normal hard; do go "$(cat fall.js)$(sed "s/SEC/${SEC:-60}/;s/SEEDN/$s/g;s/LVL/'$l'/g" fallbots.js)" $l$s; done; done; fi
if [ $W != bots ]; then for s in $SD; do for K in 0 1; do R="(()=>{let s=$((s*7919+13));Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}})();"; go "$(cat fall.js)$R$(sed "s/SEC/${SEC:-60}/;s/KEYS/$K/;s/VIEW/1/;1s/^(()=>{ .*$/window.NV=(()=>{/" novice.js);JSON.stringify({run:'nov$s$K',nv:NV,sum:FALL(),list:FALL.list,pt:FALL_PT})" nov$s$K; done; done; fi; wait
"E:/roblox-shorts/.venv-vieneu/Scripts/python.exe" -X utf8 falls.py $O
