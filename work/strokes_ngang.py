"""work/strokes.json with the second pass of services and side drives (cau_long_13/ngang_*, plan_ngang.py, keys_ngang/).  python strokes_ngang.py fs=0,1 ..."""
import json,sys
D='E:/roblox-shorts/episodes/_look/kimodo/cau_long_13/'; M=dict(fs=(8,20,29,44),bs=(6,15,23,32),fd=(12,16,24,37),bd=(12,16,24,39),br=(16,20,28,49))
L=json.load(open('strokes.json',encoding='utf8'))
for a in sys.argv[1:]:
    n,s=a.split('='); g=n[2:]; n=n[:2]; l,h,f,e=M[n]; i=next(k for k,x in enumerate(L) if x['cat']==n); L=[x for x in L if x['cat']!=n]
    for k,v in enumerate(s.split(',')): x=dict(name=f'{n}_{k}',cat=n,file=f'{D}ngang_{n}{g}_{v}.json',net=0,keys=f'keys_ngang/{n}.json',load=l,hit=h,free=f,end=e,own=1); x['from']=0; x.update({'quick':1.3} if n in('fd','bd') else {}); L.insert(i+k,x)
open('strokes.json','w',encoding='utf8',newline='\r\n').write(json.dumps(L,indent=1))
