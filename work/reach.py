"""reach.py <dir> [-v]: arm at the hit against the longest within 100 ms, per kind."""
import json,sys,glob,collections as C
A=C.defaultdict(list)
for f in sorted(glob.glob(sys.argv[1]+'/*.json')):
    for l in open(f,encoding='utf8'):
        if l.startswith('{"run"'):
            r=json.loads(l)
            for h in r['L']: h['run']=r['run']; A[h['c']].append(h)
        elif l.strip(): print(f,l[:300])
m=lambda L:sum(L)/max(1,len(L)); q=lambda L,u:sorted(L)[int((len(L)-1)*u)]
print('kind   n | arm at hit mean p10 | >=95% of longest | ratio p10 | mean -100 -67 -33 0 33 67 100 | shuttle-shoulder | y  ky | v p50 max'); tot=[]
for k,v in sorted(A.items()):
    R=[h['d'][6]/max(h['d']) for h in v]; tot+=R
    print(f"{k:5s}{len(v):4d} | {m([h['d'][6] for h in v]):.3f} {q([h['d'][6] for h in v],.1):.3f} | {100*m([x>=.95 for x in R]):3.0f}% | {q(R,.1):.2f} | "+' '.join('%.2f'%m([h['d'][i] for h in v]) for i in range(0,13,2))+f" | {m([h['bl'] for h in v]):.2f} | {m([h['y'] for h in v]):.2f} {m([h['ky'] for h in v]):.2f} | {q([h['v'] for h in v],.5)} {max(h['v'] for h in v)}")
print('all',len(tot),'%.0f%%'%(100*m([x>=.95 for x in tot])))
if len(sys.argv)>2:
    for k in sys.argv[2].split(','):
        for h in sorted(A[k],key=lambda h:h['d'][6]/max(h['d'])): print(h['run'],h['n'],'y',h['y'],'v',h['v'],'d',h['d'][::2],'b',h['b'],h['bl'],'K',h['k'],'N',h['N'],'sh',h['sh'],'ksh',h['ksh'],'kh',h['kh'],'fr',h['fr'],'short',h['short'],'far',h['far'],'e',h['e'],'t',h['time'],'z',h['z'],h['shot'],'dbg',h['dbg'])
