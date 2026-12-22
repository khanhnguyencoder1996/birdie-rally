import json,sys
F=0;bad=[0,0];N={};L=[]
for s in sys.argv[1:]:
    t=open(f'shots/th_{s}.txt',encoding='utf8').read().strip().split('\n')
    for l in t[:-1]: print(s,l[:300])
    try: d=json.loads(t[-1])
    except Exception: print(s,t[-1][:500]);continue
    F+=d['frames'];bad=[a+b for a,b in zip(bad,d['bad'])]
    for k,v in d['N'].items():
        n=N.setdefault(k,dict(n=0,max=0,st={}));n['n']+=v['n'];n['max']=max(n['max'],v['max'])
        for a,b in v['st'].items(): n['st'][a]=n['st'].get(a,0)+b
    L+=[[*r,s] for r in d['L']]
print('frames',F,'with something through: user %d (%.1f%%) other %d (%.1f%%)'%(bad[0],100*bad[0]/max(1,F),bad[1],100*bad[1]/max(1,F)))
for k,v in sorted(N.items(),key=lambda x:-x[1]['n'])[:34]:
    print('%-18s %5d  max %4.1f cm  %s'%(k,v['n'],v['max']*100,' '.join(f'{a}:{b}' for a,b in sorted(v['st'].items(),key=lambda x:-x[1])[:9])))
L.sort(key=lambda r:-r[0]);print('\n'.join(map(str,L[:16])))
