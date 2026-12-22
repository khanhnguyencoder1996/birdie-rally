import json,numpy as np
from pathlib import Path
A=Path('E:/codex_projects/badminton-pose/court_05/assets'); m=json.load(open(A/'motion.json')); b=(A/'motion.bin').read_bytes()
def arr(k):
    a=m['arrays'][k]; return np.frombuffer(b,a['type'],int(np.prod(a['shape'])),a['offset']).reshape(a['shape']).astype(float)
root,hips,feet,con=arr('root'),arr('hips')/1e4,arr('feet')/1e4,arr('con')
print(m['joints']); print(sorted({t['tag'] for t in m['takes']}),m['frames'])
for t in m['takes']:
    if t['tag']=='move': continue
    s=slice(t['start'],t['start']+t['n']); r=root[s]; h=hips[s]; f=feet[s].reshape(-1,4,3); c=con[s]
    H=r[:,2]; w=lambda p:np.stack([r[:,0]+np.cos(H)*p[:,0]+np.sin(H)*p[:,2],p[:,1],r[:,1]-np.sin(H)*p[:,0]+np.cos(H)*p[:,2]],1)
    F=[w(f[:,k]) for k in range(4)]; hw=w(h); lo=int(h[:,1].argmin()); d=np.hypot(r[:,0]-r[0,0],r[:,1]-r[0,1]); far=int(d.argmax())
    st=np.linalg.norm((F[1]-F[3])[:,[0,2]],axis=1)
    print(f"{t['name']:14s} n{t['n']} hips0 {h[0,1]:.2f} min {h[:,1].min():.2f}@{lo/30:.2f} max {h[:,1].max():.2f}@{h[:,1].argmax()/30:.2f} travel {d.max():.2f}@{far/30:.2f} dir {np.degrees(np.arctan2(r[far,0]-r[0,0],r[far,1]-r[0,1])):.0f} stance max {st.max():.2f}@{st.argmax()/30:.2f} end {d[-1]:.2f} yaw {np.degrees(H.min()):.0f}..{np.degrees(H.max()):.0f} toes {min(F[1][:,1].min(),F[3][:,1].min()):.3f}")
    if t['tag'] in('jump','over','hitover'): print('   low toe by 0.1s',' '.join(f"{100*min(F[1][i,1],F[3][i,1]):.0f}" for i in range(0,t['n'],3)),'| hips',' '.join(f"{100*h[i,1]:.0f}" for i in range(0,t['n'],3)))
    else: print('   R toe xz-rel & planted',' '.join(f"{F[3][i,0]-r[0,0]:.1f},{F[3][i,2]-r[0,1]:.1f}{'*' if c[i,1] else ''}" for i in range(0,t['n'],5)))
