# bash abin.sh page... : share in / missed with the pointer at the meeting place, seeds 1-4 (SEEDS="5 6|7 8" for others)
cd "$(dirname "$0")"; k=9601; IFS='|' read -ra SS <<< "${SEEDS:-1 2|3 4}"
for v in "$@"; do for s in "${SS[@]}"; do (AIM=${AIM:-0} PORT=$k bash base.sh $v 130 "$s" "1 -1" > "/tmp/ab_${v}_${s// /}")& k=$((k+10)); sleep .7; done; done; wait
for v in "$@"; do for s in "${SS[@]}"; do cat "/tmp/ab_${v}_${s// /}"; done | grep face | python -c "
import sys,re
n=i=m=t=0
for l in sys.stdin:
    n+=int(re.search(r'(\d+) tries',l)[1])
    g=lambda k:int((re.search(\"'\"+k+r\"': '(\d+)\",l) or [0,0])[1])
    i+=g('in');m+=g('MISS');t+=g('net')
print('$v',n,'cu | vao',round(100*i/n),'% | truot',round(100*m/n),'% | luoi',round(100*t/n),'%')"; done
