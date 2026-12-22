"""work/strokes.json with the second pass of the overheads (cau_long_12/tren_*, plan_tren.py, keys_tren/).  python strokes_tren.py oh=0,1 rh=0,1 ..."""
import json,sys; from pathlib import Path
D='E:/roblox-shorts/episodes/_look/kimodo/cau_long_12/'; M=dict(oh=(16,24,20,32,41),rh=(16,24,20,32,41),js=(16,23,20,34,48),fr=(15,19,0,28,46))
L=json.load(open('strokes.json',encoding='utf8'))
for a in sys.argv[1:]:
    n,s=a.split('='); l,h,w,f,e=M[n]; i=next(k for k,x in enumerate(L) if x['cat']==n); L=[x for x in L if x['cat']!=n]
    for k,v in enumerate(s.split(',')): x=dict(name=f'{n}_{k}',cat=n,file=f'{D}tren_{n}{"2" if n in("oh","rh") else ""}_{v}.json',net=0,keys=f'keys_tren/{n}.json',load=l,hit=h,free=f,end=e); x['from']=0; x.update({'whip':w} if w else {}); L.insert(i+k,x)
open('strokes.json','w',encoding='utf8',newline='\r\n').write(json.dumps(L,indent=1))
