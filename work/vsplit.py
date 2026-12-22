import json,glob,re
import numpy as np
R=[]
for f in glob.glob('vs_*.txt'):
    t=open(f,encoding='utf8').read();m=re.search(r'\[\[.*\]\]',t)
    if m:R+=json.loads(m[0])
    else:print(t[:300])
A=np.array([[r[0],r[1],r[2],r[3],r[4],r[6]] for r in R],float);print(len(R))
for i,n in enumerate(['dP','dNeck','thieu tam cm','v muon','dt'],1):print(n,'tuong quan %.2f'%np.corrcoef(A[:,0],A[:,i])[0,1],'p10/50/90',np.percentile(A[:,i],[10,50,90]).round(1))
X=np.c_[A[:,1:4],np.ones(len(A))];c,*_=np.linalg.lstsq(X,A[:,0],rcond=None);print('he so',c.round(2),'sai so goc',A[:,0].std().round(2),'con lai',(A[:,0]-X@c).std().round(2))
for r in sorted(R,key=lambda r:-abs(r[0]))[:14]:print(r)
