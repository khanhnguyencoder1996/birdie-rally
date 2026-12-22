# bash lv.sh <page> <level> "<seeds>" [sec] [setup js] : points, rallies and why the points ended, for the pretend beginner against a level, with and without keys added up; three pages at a time
cd "$(dirname "$0")"; p=$1; L=$2; SD=$3; sec=${4:-150}; k=${PORT0:-9361}; n=0; T=/tmp/tran_lv_${p%.html}_${L}_${PORT0:-0}; rm -f ${T}_*
for s in $SD; do for K in 0 1; do R="(()=>{let s=$((s*7919+13));Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647};qa.game.target=999;window.WHY={};const P=qa.game.on.point,H=qa.game.on.hit;let sh='';qa.game.on.hit=(i,...a)=>{H(i,...a);if(i===1)sh=qa.bot.lastShot};qa.game.on.point=(w,y,k)=>{P(w,y,k);const n=(w?'Minh wins: ':'you win: ')+y+(k<=1?' giao':'');WHY[n]=(WHY[n]||0)+1};$5})();"; J=$(sed "s/SEC/$sec/;s/KEYS/$K/;s/VIEW/1/;s#| ty so \${game.score}#| ty so \${game.score} loat \${rl.join(',')} why \${JSON.stringify(WHY)}#" novice.js)
(node shot.mjs "http://127.0.0.1:8821/court_05/work/$p?qa&level=$L" - "$R$J" 480 270 $k > ${T}_${K}_$s)& k=$((k+1)); n=$((n+1)); sleep .5; [ $((n%${PAR:-3})) = 0 ] && wait; done; done; wait
cat ${T}_* | E:/roblox-shorts/.venv-vieneu/Scripts/python.exe -X utf8 -c "
import sys,re,json,collections
W=M=0;R=[];S=[];C=collections.Counter()
for l in sys.stdin:
    m=re.search(r'ty so (\d+),(\d+) loat ([\d,]*) why (\{.*?\})',l)
    if not m: print('??',l[:200]);continue
    a,b=int(m[1]),int(m[2]);W+=a;M+=b;S.append(f'{a}:{b}');R+=[int(x) for x in m[3].split(',') if x];C.update(json.loads(m[4]))
print('$p $L','player wins',W,'of',W+M,f'= {100*W/max(1,W+M):.0f} %','| rally mean',round(sum(R)/max(1,len(R)),1),'median',sorted(R)[len(R)//2] if R else 0,'|',', '.join(f'{k} {v}' for k,v in C.most_common()))"
