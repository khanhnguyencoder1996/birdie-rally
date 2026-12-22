import json,sys,numpy as np
a=sys.argv; sys.argv=sys.argv[:1]
import motion_db as M, pose_jobs as PJ
from scipy.spatial.transform import Rotation as Rn
P=json.load(open('poses_own.json')); plan=json.load(open('plan_own.json')); E={e['name']:e for e in json.load(open('strokes.json'))}
s,e,h=M.ix('RightArm'),M.ix('RightForeArm'),M.ix('RightHand')
def fk(G,hip): # world turns away from bind -> places on Khang
    X=np.zeros((77,3)); X[0]=hip
    for j in range(1,77): X[j]=X[M.PA[j]]+G[M.PA[j]]@M.rig[M.PA[j]]@M.restT[j]
    return X
for n in 'fd bd fl bl fn bn fw bf fk oh'.split():
    d=json.load(open(E[n+'_0']['file'])); pos=np.array(d['pos']); W=Rn.from_quat(np.array(d['rot']).reshape(-1,4)).as_matrix().reshape(len(pos),77,3,3); D=np.einsum('tjab,jcb->tjac',W,M.Rb)
    print(n,'keys(dist hand-shoulder: ours | kimodo pos | kimodo rot on Khang)')
    for k,t in zip(P[n],plan[n]['t']):
        f=min(len(pos)-1,int(round(t*30))); G=PJ.rots77(k['W']); G2=np.array([G[j]@M.Rb[j].T for j in range(77)]); X=fk(G2,k['hips']); Y=pos[f]; Z=fk(D[f],pos[f,0]); r=lambda X:np.round([-(X[h]-X[s])[0],(X[h]-X[s])[1],(X[h]-X[s])[2]],2)
        ang=[np.degrees(Rn.from_matrix(D[f,j]@G2[j].T).magnitude()) for j in (0,3,s,e,h)]
        print('  t%.2f'%t,'%.2f'%np.linalg.norm(X[h]-X[s]),r(X),'| %.2f'%np.linalg.norm(Y[h]-Y[s]),r(Y),'| %.2f'%np.linalg.norm(Z[h]-Z[s]),r(Z),'| off deg hips/chest/upper/fore/hand',np.round(ang).astype(int),'root off',np.round(pos[f,0]-k['hips'],2))
