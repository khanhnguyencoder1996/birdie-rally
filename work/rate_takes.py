"""How near every sample keeps to its key poses, how much its planted feet slide, how smooth it is. python rate_takes.py <dir> name name ..."""
import json,sys; import numpy as np
a=sys.argv; sys.argv=sys.argv[:1]; import motion_db as M
from pathlib import Path; from scipy.spatial.transform import Rotation as Rn
own=json.load(open('poses_own.json')); plan=json.load(open('plan_own.json'))
import pose_jobs as PJ
def fkpos(G,h):
    X=np.zeros((77,3)); 
    for j in range(77): X[j]=h if M.PA[j]<0 else X[M.PA[j]]+G[M.PA[j]]@off[j]
    return X
J=['LeftHand','RightHand','RightForeArm','LeftToeBase','RightToeBase','Head']
for n in a[2:]:
    for k in range(4):
        f=Path(a[1])/f'{n}_{k}.json'
        if not f.exists(): continue
        d=json.load(open(f)); P=np.array(d['pos']); fps=d['fps']; T=len(P)
        out=[]
        for s in ('Left','Right'):
            t=P[:,M.ix(s+'ToeBase')]; v=np.linalg.norm(np.gradient(t,1/fps,axis=0)[:,[0,2]],axis=1); y=t[:,1]; on=(y<y.min()+.025); out.append((v[on].mean() if on.any() else 0))
        h=P[:,M.ix('RightHand')]; hv=np.linalg.norm(np.gradient(h,1/fps,axis=0),axis=1); acc=np.linalg.norm(np.diff(P[:,M.ix('Hips')],2,axis=0),axis=1).max()*fps*fps
        hit=[int(round(t*30)) for t in plan[n]['t']][{'fs':2,'bs':2}.get(n,4 if n in('oh','js','rh') else 3)]
        print(f'{n}_{k}: {T} fr, slide L {out[0]:.2f} R {out[1]:.2f} m/s, hand peak {hv.max():.1f} at {hv.argmax()} (hit {hit}), hand at hit {np.round(h[hit]-P[hit,0]*[1,0,1],2)}, hip acc {acc:.0f}, toe low {min(P[:,M.ix(s+"ToeEnd"),1].min() for s in ("Left","Right")):.3f}')
