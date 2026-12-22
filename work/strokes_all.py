"""work/strokes.json from the takes of our own key poses. python strokes_all.py [samples chosen by hand: oh=0,2 ...]"""
import json,sys; from pathlib import Path
P=json.load(open('plan_own.json')); D=Path('E:/roblox-shorts/episodes/_look/kimodo/cau_long_10'); pick=dict(a.split('=') for a in sys.argv[1:])
M=dict(oh=(2,4,6),js=(2,4,6),rh=(2,4,6),fn=(2,3,5),fl=(2,3,4),bn=(2,3,5),bl=(2,3,4),fd=(2,3,4),bd=(2,3,4),fs=(1,2,3),bs=(1,2,2),bo=(2,3,5),fk=(1,2,3),fw=(1,2,3),bf=(1,2,3)); out=[]
for n,k in P.items():
    f=[int(round(t*30)) for t in k['t']]; a,b,c=M[n]
    for s in (map(int,pick[n].split(',')) if n in pick else range(k['samples'])):
        q=D/f'{n}_{s}.json'
        if not q.exists(): print('missing',q.name); continue
        out.append(dict(name=f'{n}_{s}',cat=n,file=str(q).replace('\\','/'),net=0,keys=f'keys/{n}.json',load=f[a],hit=f[b],free=max(f[c],f[b]+8),end=f[-1]-1,**{'from':0}))
json.dump(out,open('strokes.json','w'),indent=1); print(len(out),[e['name'] for e in out])
