"""Kimodo takes -> the matcher's database on Khang's bones (assets/motion.bin + motion.json).
Every frame: the hips in the root's frame, local rotations of the body joints, both feet, contacts, and the root's place.
usage: python motion_db.py <takes dir> [...]"""
import json,struct,sys,glob,os
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as Rn
from scipy.ndimage import gaussian_filter1d
root=Path(__file__).resolve().parent.parent; lab=root.parent/'motion_lab'
bind=json.load(open(lab/'assets/SOMA77.json')); N=bind['names']; PA=bind['parents']; ix=N.index
Rb=np.array(bind['R']).reshape(-1,3,3)
f=(root/'assets/khang.glb').read_bytes(); n=struct.unpack_from('<I',f,12)[0]; nodes={x['name']:x for x in json.loads(f[20:20+n])['nodes']}
rig=[]; restT=[]
for j,name in enumerate(N):
    q=Rn.from_quat(nodes[name].get('rotation',[0,0,0,1])).as_matrix()
    rig.append(q if PA[j]<0 else rig[PA[j]]@q); restT.append(nodes[name].get('translation',[0,0,0]))
rig=np.array(rig); restT=np.array(restT)
BODY=[*range(0,8),*range(11,15),*range(39,43),*range(67,71),*range(72,76)]
SW=[ix(('Right'+x[4:]) if x.startswith('Left') else ('Left'+x[5:]) if x.startswith('Right') else x) for x in N]
M=np.diag([-1.,1,1])
def load(path,cut=None):
    d=json.load(open(path)); assert d['names']==N
    P=np.array(d['pos']); W=Rn.from_quat(np.array(d['rot']).reshape(-1,4)).as_matrix().reshape(len(P),77,3,3)
    if cut: P=P[cut[0]:cut[1]]; W=W[cut[0]:cut[1]]
    return P,np.einsum('tjab,jcb->tjac',W,Rb)              # world turns away from the bind pose
def mirror(P,D):
    P2=P[:,SW]*[-1,1,1]; D2=np.einsum('ab,tjbc,cd->tjad',M,D[:,SW],M); return P2,D2
def convert(P,D):
    T=len(P); s=3.0
    hip=P[:,0]; rx=gaussian_filter1d(hip[:,0],s,mode='nearest'); rz=gaussian_filter1d(hip[:,2],s,mode='nearest')
    side=(P[:,ix('LeftLeg')]-P[:,ix('RightLeg')])                        # his left
    h=np.unwrap(np.arctan2(-side[:,2],side[:,0])); h=gaussian_filter1d(h,s,mode='nearest')
    world=np.einsum('tjab,jbc->tjac',D,rig)
    c,sn=np.cos(h),np.sin(h); H=np.zeros((T,3,3)); H[:,0,0]=c;H[:,0,2]=sn;H[:,1,1]=1;H[:,2,0]=-sn;H[:,2,2]=c
    loc=np.zeros((T,len(BODY),4)); hipsL=np.einsum('tba,tbc->tac',H,world[:,0])
    for k,j in enumerate(BODY):
        m=hipsL if j==0 else np.einsum('tba,tbc->tac',world[:,PA[j]],world[:,j])
        q=Rn.from_matrix(m).as_quat()
        for t in range(1,T):
            if q[t]@q[t-1]<0:q[t]*=-1
        loc[:,k]=q
    R=np.stack([rx,np.zeros(T),rz],1)
    # forward kinematics on the rig's own bone lengths, so feet are where Khang's feet are
    G=np.zeros((T,77,3))
    for j in range(77): G[:,j]=hip if PA[j]<0 else G[:,PA[j]]+np.einsum('tab,b->ta',world[:,PA[j]],restT[j])
    rel=lambda j:np.einsum('tba,tb->ta',H,G[:,j]-R)
    hips=rel(0); feet=np.stack([rel(ix('LeftFoot')),rel(ix('LeftToeBase')),rel(ix('RightFoot')),rel(ix('RightToeBase'))],1)
    con=[]
    for s_ in ('Left','Right'):
        t=G[:,ix(s_+'ToeBase')]; v=np.linalg.norm(np.gradient(t,1/30,axis=0)[:,[0,2]],axis=1); con.append((v<.45)&(t[:,1]<.06))
    return dict(root=np.stack([rx,rz,h],1),hips=hips,q=loc,feet=feet.reshape(T,12),con=np.array(con).T.astype(float),low=G[:,[ix('LeftToeEnd'),ix('RightToeEnd')],1].min())
sets=[]
USED={'lunge_r35_0','lunge_r35_1','lunge_r75_0','lunge_r75_2','lunge_r110_0','lunge_r110_2','jump_3','cross_50_0','cross_50_2','cross_50_4','cross_75_1','cross_75_2','cross_75_4','lunge_l110_1','lunge_l110_2'} # the same names stand in src/matcher.js
def quality(P,r):
    v=np.linalg.norm(np.diff(r['root'][:,:2],axis=0),axis=1)*30
    return dict(max=float(v.max()),head=float(P[:,ix('Head'),1].min()),turn=float(np.degrees(np.abs(r['root'][:,2]).max())))
def add(path,tag,cut=None,mir=True):
    P,D=load(path,cut)
    for m in ([0,1] if mir else [0]):
        A=mirror(P,D) if m else (P,D); r=convert(*A); r['name']=Path(path).stem+('_m' if m else ''); r['tag']=tag
        if not m: print(r['name'],len(P),quality(P,r),'planted L/R %.2f %.2f'%tuple(r['con'].mean(0)),'lowest toe %.3f'%r['low'])
        sets.append(r)
if __name__=='__main__':
    raw=Path('E:/roblox-shorts/episodes/_look/kimodo'); D5=raw/'cau_long_05'; D1=raw/'cau_long_01'
    skip=set(sys.argv[1].split(',')) if len(sys.argv)>1 else {'ready_n_3','ready_p_2'} # stand too high: left out since the first build
    for p in ('ready_p_2','ready_n_3','ready_p_3'):
        if p not in skip: add(D1/(p+'.json'),'move')
    for p in sorted(D5.glob('*.json'))+sorted((raw/'cau_long_06').glob('*.json')):
        k=p.stem
        if k in skip: continue
        if k.split('_')[0] in('free','small','side','fore','turn','bounce'): add(p,'move')
        elif k in USED: add(p,k.rsplit('_',1)[0],mir=False)
    head=[];blob=bytearray();at=0
    for r in sets:
        T=len(r['q']); head.append(dict(name=r['name'],tag=r['tag'],start=at,n=T)); at+=T
    cat=lambda k:np.concatenate([r[k] for r in sets])
    arrays=dict(root=cat('root').astype('<f4'),hips=(cat('hips')*10000).round().astype('<i2'),feet=(cat('feet')*10000).round().clip(-32767,32767).astype('<i2'),con=cat('con').astype('u1'),q=(cat('q')*32767).round().astype('<i2'))
    meta=dict(fps=30,joints=[N[j] for j in BODY],takes=head,frames=at,arrays={})
    for k,a in arrays.items():
        b=a.tobytes(); meta['arrays'][k]=dict(offset=len(blob),type=str(a.dtype.str),shape=a.shape); blob+=b+bytes(-len(b)%4)
    (root/'assets/motion.bin').write_bytes(blob); json.dump(meta,open(root/'assets/motion.json','w'))
    print(at,'frames',len(blob),'bytes')
