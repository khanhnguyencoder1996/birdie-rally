# bash var.sh <sec> "<seeds>" page... : bot matches on several pages, same random numbers
cd "$(dirname "$0")"; sec=$1; S=$2; shift 2; k=9401; rm -f /tmp/var_*
for s in $S; do for p in "$@"; do R="(()=>{let s=$((s*7919+13));Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}})();"; J=$(sed "s/LV/'hard'/;s/SHOW/${SHOW:-0}/;s/SEC/$sec/" sim.js)
 (node shot.mjs "http://127.0.0.1:8821/court_05/work/$p.html?qa&level=hard" - "$R$J" 640 360 $k > /tmp/var_${p}_$s) & k=$((k+1)); sleep .7; done; done; wait
for p in "$@"; do python - $p <<'P'
import sys,glob,json,re
p=sys.argv[1];h=r=0;w={}
for f in glob.glob('C:/Users/Admin/AppData/Local/Temp/var_'+p+'_[0-9]*'):
    m=re.search(r'\{"rallies.*\}',open(f,encoding='utf8').read())
    if not m: print('loi',f); continue
    d=json.loads(m[0]);h+=round(d['mean']*d['rallies']);r+=d['rallies']
    for k,v in d['why'].items():w[k]=w.get(k,0)+v
print(p,'pha',r,'cu/pha %.2f'%(h/max(1,r)),w)
P
done
