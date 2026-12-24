# outs.sh "<seeds>" <sec> <port> <skill> ["<js before>"]
cd "$(dirname "$0")"; k=0; for s in $1; do k=$((k+1)); (timeout 100 node shot.mjs "http://127.0.0.1:8821/court_05/work/main.html?qa" shots/o_$3_$s.jpg "$5;let s_=$s*7919;Math.random=()=>{s_=(s_*16807)%2147483647;return s_/2147483647};const SKILL=$4,SEC=$2;$(cat outs.js)$(cat runner.js | sed 's/^(()=>{/RUN_=(()=>{/;s/})()$/})/') ;const o_=RUN_();OUTS_()+'\n'+o_" 300 200 $(($3+k)) > shots/o_$3_$s.txt) & sleep .5; done; wait
cat $(for s in $1; do echo shots/o_$3_$s.txt; done) > shots/o_$3.txt; E:/roblox-shorts/.venv-vieneu/Scripts/python.exe -X utf8 -c "
import sys
L=[l.split() for l in open('shots/o_$3.txt',encoding='utf8') if l.startswith('S ')]; n=len(L)
f=lambda r:(float(r[4]),float(r[5]))
lon=[r for r in L if f(r)[1]<-6.7]; side=[r for r in L if abs(f(r)[0])>2.6 and f(r)[1]>=-6.7 and f(r)[1]<0]; net=[r for r in L if f(r)[1]>0 or r[6]!='floor']
print(n,'hits | long',len(lon),'side',len(side),'net',len(net)); print('name y z -> x z end force km/h angle')
for r in lon+side: print(' '.join(r[1:]))
"
