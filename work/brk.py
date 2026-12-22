import re,sys
from collections import defaultdict
D=defaultdict(lambda:[0,0,0]);v=None
for l in open(sys.argv[1],encoding='utf-8',errors='replace'):
    m=re.match(r'== seed_version \d+_(\w+)',l)
    if m: v=m[1]; continue
    m=re.search(r'(lunge|jump|late)?\s*y([\d.]+) side(\S+) f([\d.]+) string.*?el(-?\d+) from (\S+),(\S+) → (\w+) (\S+),(\S+)',l)
    if m:
        y=float(m[2]);z=float(m[7]);net=m[8]=='net' or float(m[10])>0
        k=(v,'step' if m[1] else '-', 'y>1.6' if y>1.6 else 'y1.1-1.6' if y>1.1 else 'low','near' if z<2.6 else 'mid' if z<4.5 else 'deep'); D[k][0]+=1; D[k][1]+=net; D[k][2]+=int(m[5])
for k,(n,b,e) in sorted(D.items()): print(*k,'hits',n,'net',b,'mean el',round(e/n))
