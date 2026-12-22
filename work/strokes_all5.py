"""work/strokes.json with the second round of takes (cau_long_11, plan_own5.json, keys5/); the services stay. python strokes_all5.py [name=samples ...]"""
import json,sys; from pathlib import Path
P=json.load(open('plan_own5.json')); D=Path('E:/roblox-shorts/episodes/_look/kimodo/cau_long_11'); pick=dict(a.split('=') for a in sys.argv[1:]); old=json.load(open('strokes_old.json'))
M=dict(oh=(2,4,6),js=(2,4,6),rh=(2,4,6),fn=(2,3,5),fl=(2,3,4),bn=(2,3,5),bl=(2,3,4),fd=(2,3,4),bd=(2,3,4),bo=(2,3,5),fk=(1,2,3),fw=(1,2,3),bf=(1,2,3),ft=(2,3,4),bt=(2,3,4),fr=(2,3,4),br=(2,3,4),fx=(2,3,4),bx=(2,3,4),fu=(2,3,4),bu=(2,3,4)); out=[e for e in old if e['cat'] in('fs','bs')]
for n,k in P.items():
    f=[int(round(t*30)) for t in k['t']]; a,b,c=M[n]; got=0
    for s in (map(int,pick[n].split(',')) if n in pick else range(2)):
        q=D/f'{n}_{s}.json'
        if not q.exists(): continue
        got+=1; out.append(dict(name=f'{n}_{s}',cat=n,file=str(q).replace('\\','/'),net=0,keys=f'keys5/{n}.json',load=f[a],hit=f[b],free=max(f[c],f[b]+8),end=f[-1]-1,**{'from':0}))
    if not got: out+=[e for e in old if e['cat']==n]; print('old ones kept for',n)
json.dump(out,open('strokes.json','w'),indent=1); print(len(out),[e['name'] for e in out])
