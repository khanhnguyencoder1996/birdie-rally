# ko.sh <page> <out dir> "<seeds>" [K] : the beginner with feet that run by themselves (K 0) or keys (K 1), and what every lost shuttle was
cd "$(dirname "$0")"; mkdir -p $2; rm -f $2/*; k=9361; for s in $3; do R="(()=>{let s=$((s*7919+13));Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}})();"; (node shot.mjs "http://127.0.0.1:8821/court_05/work/$1" - "$(cat fall.js)$R$(sed "s/SEC/60/;s/KEYS/${4:-0}/;s/VIEW/1/;1s/^(()=>{ .*$/window.NV=(()=>{/" novice.js);JSON.stringify({run:'nov$s',nv:NV,list:FALL.list,pt:FALL_PT})" 640 360 $k > $2/$s.json) & k=$((k+1)); [ $(( (k-9361)%4 )) = 0 ] && wait; done; wait
python - $2 <<'EOP'
import json,glob,sys
n=h=0;M=[]
for f in glob.glob(sys.argv[1]+'/*.json'):
    d=json.loads(open(f,encoding='utf8').read().splitlines()[-1]); h+=sum(x['i']==0 for x in d['list'])
    for p in d['pt']:
        if p['w']==1 and p['why']=='in' and p['n']%1==0: M.append((d['run'],p))
print('hits',h,'lost in court',len(M))
for r,p in M:
    A=p['A'] or {}; print(r,p['n'],A.get('n'),A.get('name'),'y',A.get('y'),'P',A.get('P'),(A.get('d') or '')[:200])
EOP
