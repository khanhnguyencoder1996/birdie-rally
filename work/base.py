import sys,re,collections
from pathlib import Path
v,faces,seeds=sys.argv[1],sys.argv[2].split(),sys.argv[3].split()
for f in faces:
    c=collections.Counter(); g=collections.defaultdict(collections.Counter)
    for s in seeds:
        t=Path(f'shots/base_{v}_{f}_{s}.txt').read_text(encoding='utf8',errors='replace')
        if 'EXC' in t or 'TIMEOUT' in t: print('!!',f,s,t[:300])
        for l in t.splitlines()[1:]:
            m=re.search(r'y([\d.]+) side(-?1) f([\d.]+) (\w+) ctr(\d+) (\d+)km/h el(-?\d+) from (\S+),(\S+) → (\w+) (\S+),(\S+)',l)
            if m:
                y=float(m[1]); x,z=float(m[11]),float(m[12]); ok=m[10]=='floor' and z<0 and abs(x)<3.05 and z>-6.7
                r='in' if ok else 'net' if m[10]=='net' or z>0 else 'out'
                if m[4]!='string': r=m[4]
            elif l.startswith('MISS'): y=float(re.search(r' y([\d.]+)',l)[1]); r='MISS'
            else: continue
            h='<.9' if y<.9 else '.9-1.4' if y<1.4 else '1.4-1.9' if y<1.9 else '>1.9'
            c[r]+=1; g[h][r]+=1
    n=sum(c.values()); print(f'{v} face {f}: {n} tries',{k:f'{a} ({100*a//n}%)' for k,a in c.most_common()}); [print('    y',h,dict(g[h])) for h in ['<.9','.9-1.4','1.4-1.9','>1.9'] if h in g]
