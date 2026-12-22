import json,sys; import numpy as np
a=sys.argv[1:]; sys.argv=sys.argv[:1]; import motion_db as M; from pathlib import Path
D=Path('E:/roblox-shorts/episodes/_look/kimodo/cau_long_10')
for n in a:
    d=json.load(open(D/(n+'.json'))); P=np.array(d['pos']); print(n)
    for s in('Left','Right'):
        t=P[:,M.ix(s+'ToeBase')]; v=np.linalg.norm(np.gradient(t,1/30,axis=0)[:,[0,2]],axis=1); y=t[:,1]
        print(s[0],'y',' '.join('%2d'%round(q*100) for q in y)); print(' ','v',' '.join('%2d'%round(q*10) for q in v))
