# see_t.sh "<takes,>" <out.jpg> <port> [az] : takes of the present data in the hall, frames near load to after the hit
cd "$(dirname "$0")"; n=$(echo $1 | tr ',' '\n' | wc -l); Q="const FILE='../assets/motion',W_=170,H_=250,CASES=(await(await fetch('../assets/motion.json')).json()).takes.filter(t=>'$1'.split(',').includes(t.name)).map(t=>({take:t.name,at:[Math.max(1,t.hit-10),t.hit+18],n:15,net:0,cam:[${4:-.5},.08,4]}));"
node shot.mjs 'http://127.0.0.1:8821/court_05/work/main.html?qa' $2 "(async()=>{$Q return $(sed 1d takesee.js)})()" 2550 $((n*250)) $3
