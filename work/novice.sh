# bash novice.sh <sec> "<seeds>" page[?args]... : a beginner without keys (K0) and with clumsy ones (K1)
cd "$(dirname "$0")"; sec=$1; SD=$2; shift 2; k=9801; rm -f /tmp/nv_*; j=0
for p in "$@"; do j=$((j+1)); for K in 0 1; do for s in $SD; do R="(()=>{let s=$((s*7919+13));Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}})();"; J=$(sed "s/SEC/$sec/;s/KEYS/$K/;s/VIEW/$( [[ $p == r1* ]] && echo 0 || echo 1)/" novice.js); (node shot.mjs "http://127.0.0.1:8821/court_05/work/$p" - "$R$J" 640 360 $k > /tmp/nv_${j}_${K}_$s)& k=$((k+1)); sleep .6; done; done; done; wait
j=0; for p in "$@"; do j=$((j+1)); for K in 0 1; do for s in $SD; do echo "$p K$K: $(cat /tmp/nv_${j}_${K}_$s | cut -c1-600)"; done; done; done
