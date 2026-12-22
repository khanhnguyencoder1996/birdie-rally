# bash cam.sh <page> "<seeds>" [query] [w h] : the camera behind the player, over real play of the pretend beginner
cd "$(dirname "$0")"; k=${PORT0:-9361}; T=/tmp/tran_cam_$k; rm -f ${T}_*; n=0; for s in $2; do for K in 0 1; do R="(()=>{let s=$((s*7919+13));Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647};qa.game.target=999})();$(cat camchk.js)"; J=$(sed "s/SEC/120/;s/KEYS/$K/;s/VIEW/1/;s/q.camera(1\/60);{/q.camera(1\/60);CHK();{/;s/return \`den/const c9=CK,s9=(a)=>{a.sort((x,y)=>x-y);return[.5,.95,.99,1].map(p=>+a[Math.floor(p*(a.length-1))].toFixed(0))};c9.ang=s9(c9.ang);c9.acc=s9(c9.acc);delete c9.k;return JSON.stringify(c9);\`den/" novice.js); (node shot.mjs "http://127.0.0.1:8821/court_05/work/$1?qa$3" - "$R$J" ${4:-1280} ${5:-720} $k > ${T}_${K}_$s)& k=$((k+1)); sleep .5; n=$((n+1)); [ $((n%2)) = 0 ] && wait; done; done; wait
cat ${T}_* | E:/roblox-shorts/.venv-vieneu/Scripts/python.exe -X utf8 -c "
import sys,json,collections
S=collections.Counter();O=[];A=[];C=[]
for l in sys.stdin:
    try:d=json.loads(l)
    except Exception: print('??',l[:200]);continue
    for k,v in d.items():
        if isinstance(v,(int,float)):S[k]+=v
    O+=d['out'];A.append(d['ang']);C.append(d['acc'])
p=lambda a,b:f'{100*S[a]/max(1,S[b]):.1f} %'
print('$1 $3 $4','coming frames',S['n'],'| shuttle seen',p('bird','n'),'shuttle+player',p('both','n'),'head',p('head','n'),'feet',p('feet','n'),'| last .35 s hidden by own body',p('lastHid','last'),'| hits',S['hit'],'hidden',p('hitHid','hit'),'out of picture',p('hitOut','hit'),'| jumps',S['jump'],'turn deg/s p50/95/99/max',A[0],A[-1])
print('  out:',O[::max(1,len(O)//12)])"
