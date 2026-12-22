"""Hand-made key poses (pose.js output) -> Kimodo jobs + the racket hand's turns at the keys (keys/<name>.json).
python pose_jobs.py <queue name> <poses.json> <plan.json> ; plan: {name: {t: [seconds of every key], text, seed, samples}}"""
import json,sys
import numpy as np
from pathlib import Path
from scipy.spatial.transform import Rotation as Rn
a=sys.argv; sys.argv=sys.argv[:1]
import motion_db as M
Q=Path('E:/roblox-shorts/.cache/kimodo_q')
def rots77(W):
    """world turns of the game's 29 joints (xyzw) -> SOMA world matrices of all 77"""
    D=[None]*77; w=Rn.from_quat(W).as_matrix()
    for k,j in enumerate(M.BODY): D[j]=w[k]@M.rig[j].T
    for j in range(77):
        if D[j] is None: D[j]=D[M.PA[j]]
    return np.array([D[j]@M.Rb[j] for j in range(77)])
def local(G): return Rn.from_matrix(np.array([G[j] if M.PA[j]<0 else G[M.PA[j]].T@G[j] for j in range(77)])).as_rotvec()
def keyfile(name,idx,Gs):
    c,h=M.ix('Chest'),M.ix('RightHand'); q=[]
    for G in Gs: q.append(Rn.from_matrix((G[c]@M.Rb[c].T).T@(G[h]@M.Rb[h].T)).as_quat().tolist())
    json.dump(dict(idx=idx,hand=q),open(f'keys/{name}.json','w'))
def job(name,idx,Gs,hips,text,dur,seed=1,samples=3,**k):
    keyfile(name,idx,Gs); return dict(name=name,texts=[text],durations=[dur],seed=seed,samples=samples,constraints=[dict(type='fullbody',frame_indices=idx,local_joints_rot=[local(G).round(5).tolist() for G in Gs],root_positions=[[round(x,4) for x in h] for h in hips])],**k)
def send(name,jobs): (Q/(name+'.tmp')).write_text(json.dumps(jobs)); (Q/(name+'.tmp')).replace(Q/(name+'.json')); print([(j['name'],j['durations'],j['constraints'][0]['frame_indices']) for j in jobs])
if __name__=='__main__':
    P=json.load(open(a[2])); plan=json.load(open(a[3],encoding='utf8')); out=[]
    for n,k in plan.items():
        idx=[int(round(t*30)) for t in k['t']]; out.append(job(n,idx,[rots77(p['W']) for p in P[n]],[p['hips'] for p in P[n]],k['text'],(idx[-1]+1)/30,k.get('seed',1),k.get('samples',3)))
    send(a[1],out)
