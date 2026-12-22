import json,glob,sys
for p in ('base','main'):
    n=0;O=[];A=[]
    for f in glob.glob('shots/out_'+p+'*'):
        t=open(f).read()
        try: d=json.loads(t)
        except Exception: print(f,t[:200]); continue
        n+=d['n'];O+=d['o'];A+=d['lat']
    side=[o for o in O if o['why']=='out' and abs(o['at'][0])>2.55]; long=[o for o in O if o['why']=='out' and abs(o['at'][0])<=2.55]
    print(p,'hits',n,'wide',len(side),'long',len(long),'net',sum(o['why']=='net' for o in O),'mean |lat| %.2f'%(sum(abs(a[1]) for a in A)/len(A)),'mean |ang| %.1f'%(sum(abs(a[2]) for a in A)/len(A)))
    for o in O: print('  ',o)
