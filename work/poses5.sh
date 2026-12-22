# poses5.sh "<names,>" <out.jpg> <port> : draw some of specs_5 and keep their turns in shots/p5_<port>.txt
cd "$(dirname "$0")"; n=$(echo $1 | tr ',' '\n' | wc -l); SP=$(node -e "const f=require('fs').readFileSync('specs_5.js','utf8');const A=new Function(f+';return ALL')();console.log(JSON.stringify('$1'.split(',').map(n=>A.find(s=>s.name===n))))")
node shot.mjs 'http://127.0.0.1:8821/court_05/work/base.html?qa' $2 "const FILES=['motion_keys'],SPECS=$SP;$(cat pose.js)" 3200 $((n*250)) $3 > shots/p5_$3.txt; grep -v '^{' shots/p5_$3.txt | cut -c1-3000
