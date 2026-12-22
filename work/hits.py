# python hits.py <tmp dir> page... : per hit of the bots, wish against what the strings did (var.sh with SHOW=99 first)
import sys,glob,re,statistics as st
for p in sys.argv[2:]:
    R=[]
    for f in glob.glob(sys.argv[1]+'/var_'+p+'_[0-9]*'):
        for m in re.finditer(r'([KM]):(\S+) (\d+)(\S*) ctr(\d+) y([\d.]+) gap(\d+) dt(-?\d+) n(-?\d+) v([\d.]+)/(-?[\d.]+) →(\w+)',open(f,encoding='utf8').read()): R.append(m.groups())
    q=lambda x,k:sorted(x)[int(k*(len(x)-1))] if x else 0
    print('==',p,len(R))
    for name in ['ALL']+sorted({r[1] for r in R}):
        r=[x for x in R if name in('ALL',x[1])]
        if len(r)<8: continue
        n=[int(x[8]) for x in r];v=[float(x[10])/float(x[9]) for x in r];c=[int(x[4]) for x in r];g=[int(x[6]) for x in r];d=[int(x[7]) for x in r]
        e={}
        for x in r:e[x[11]]=e.get(x[11],0)+1
        print(f"{name:9} {len(r):4} | mat lech p50 {q(n,.5)} p90 {q(n,.9)} | v that/muon p10 {q(v,.1):.2f} p50 {q(v,.5):.2f} p90 {q(v,.9):.2f} | lech tam mm p50 {q(c,.5)} p90 {q(c,.9)} | gap p50 {q(g,.5)} p90 {q(g,.9)} | dt p10 {q(d,.1)} p90 {q(d,.9)} | {e}")
