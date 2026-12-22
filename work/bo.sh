# bash bo.sh <level> "<seeds>" [page] : what becomes of the bot's own shots, by name, and the ones into the net in detail (name, height, depth, speed got/wanted, elevation error, slack, body action)
cd "$(dirname "$0")"; k=${PORT0:-9365}; rm -f /tmp/tran_bo_*; for s in $2; do for K in 0 1; do R="(()=>{let s=$((s*7919+13));Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647};qa.game.target=999;$(cat botout.js)})();"; J=$(sed "s/SEC/200/;s/KEYS/$K/;s/VIEW/1/;s/return \`den/return JSON.stringify([window.SH,window.NET||[]]);\`den/" novice.js); (node shot.mjs "http://127.0.0.1:8821/court_05/work/${3:-main.html}?qa&level=$1" - "$R$J" 480 270 $k > /tmp/tran_bo_${K}_$s)& k=$((k+1)); sleep .5; [ $(((k)%3)) = 0 ] && wait; done; done; wait
cat /tmp/tran_bo_* | E:/roblox-shorts/.venv-vieneu/Scripts/python.exe -X utf8 -c "
import sys,json,collections
C=collections.defaultdict(collections.Counter);N=[]
for l in sys.stdin:
    try: a,b=json.loads(l)
    except Exception: print('??',l[:150]);continue
    N+=b
    for k,v in a.items(): n,o=k.rsplit(' ',1);C[n][o]+=v
for n,c in sorted(C.items(),key=lambda x:-sum(x[1].values())): t=sum(c.values());print(f'{n:8} {t:4}  ok {100*c[\"ok\"]/t:.0f} %',dict(c))
print('\n'.join(N[:30]))"
