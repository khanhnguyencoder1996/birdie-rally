"""Kimodo takes -> the matcher's database on Khang's bones (assets/motion.bin + motion.json).
Every frame: the hips in the root's frame, local rotations of the body joints, both feet, contacts, and the root's place.
usage: python motion_db.py <takes dir> [...]"""
import json,struct,sys,glob,os
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as Rn, Slerp
from scipy.ndimage import gaussian_filter1d
import lowarm # net shots, lifts, lunges: timing and arms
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
def convert(P,D,slow=.45,near=.06):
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
        t=G[:,ix(s_+'ToeBase')]; v=np.linalg.norm(np.gradient(t,1/30,axis=0)[:,[0,2]],axis=1); con.append((v<slow)&(t[:,1]<near))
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
def wrist(D,K,off):
    """The racket hand as the key poses have it (Kimodo keeps to places, not to turns): smooth between the keys, half of its roll taken up by the forearm."""
    from scipy.interpolate import PchipInterpolator
    c,fa,h=ix('Chest'),ix('RightForeArm'),ix('RightHand'); q=np.array(K['hand']); t=np.array(K['idx'],float)-off
    for i in range(1,len(q)):
        if q[i]@q[i-1]<0: q[i]*=-1
    n=len(D); x=np.clip(np.arange(n),t[0],t[-1]); Q=PchipInterpolator(t,q)(x); H=np.einsum('tab,tbc->tac',D[:,c],Rn.from_quat(Q/np.linalg.norm(Q,axis=1,keepdims=True)).as_matrix())
    ax0=restT[h]/np.linalg.norm(restT[h]); ax=np.einsum('tab,bc,c->ta',D[:,fa],rig[fa],ax0); rel=np.einsum('tab,tcb->tac',H,D[:,fa]); v=Rn.from_matrix(rel).as_quat(); tw=2*np.arctan2((v[:,:3]*ax).sum(1),v[:,3]); tw=np.unwrap((tw+np.pi)%(2*np.pi)-np.pi); tw-=2*np.pi*np.round(np.median(tw)/(2*np.pi))
    D=D.copy(); D[:,fa]=np.einsum('tab,tbc->tac',Rn.from_rotvec(ax*(np.clip(tw,-2.4,2.4)*.6)[:,None]).as_matrix(),D[:,fa])
    for j in range(h,h+29):
        if j==h or (j<77 and N[j].startswith('RightHand')): D[:,j]=H
    return D
ST=lambda a,b,x:(lambda u:u*u*(3-2*u))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def after(P,D,e):
    """Overheads: the scissor lands. The left foot comes down behind on its ball and gives, the right one comes through and lands in front, and from there the left one can swing on.
    b, f: where they stand from the hips as they land [right, ahead] in m, frames from the hit (the takes let the left foot hang beside the body)."""
    L=dict(oh=dict(l=(3.2,-.13,-.34),r=(5,.17,.36)),rh=dict(l=(3.2,-.15,-.33),r=(5,.17,.36)),js=dict(l=(7.2,-.14,-.40),r=(9,.17,.38))).get(e['cat'])
    if not L: return P,D
    n=len(D); t=np.arange(n,dtype=float); hit=e['hit']; P=P.copy(); hip=P[:,0]; D=D.copy(); o0=hit+L['l'][0]; hip[:,1]-=(.035 if e['cat']=='js' else .065)*ST(o0-2.5,o0+.5,t)*(1-ST(o0+5,o0+11,t)); up=.12*ST(hit+.5,hit+4,t)*(1-ST(hit+10,hit+17,t)) if e['cat']=='rh' else 0*t; hip[:,1]+=up; hip[:,1]-=.09*ST(hit-11,hit-3,t)*(1-ST(hit+3,hit+9,t))*(e['cat']=='js'); up=np.stack([0*t,up,0*t],1); un=lambda v:v/np.maximum(1e-9,np.linalg.norm(v,axis=1,keepdims=True)); at=lambda f,c:np.interp(f,t,hip[:,c])
    for s_,(on,x,z) in (('Left',L['l']),('Right',L['r'])):
        A,B,C,T=(ix(s_+k) for k in('Leg','Shin','Foot','ToeBase')); go=lambda j,c:np.einsum('tab,b->ta',D[:,j]@rig[j],restT[c]); a=hip+go(0,A); u=go(A,B); v=go(B,C); w=go(C,T); toe=a+u+v+w
        land=hit+on; off=hit+(on+4.6 if s_=='Left' else on+9); goal=np.stack([np.full(n,at(land,0)-x),np.full(n,.018),np.full(n,at(land,2)+z)],1); k=ST(hit+on-4.6,land,t)*(1-ST(off,off+5,t)); down=np.clip(land-t,0,9)*.052; goal[:,1]+=np.minimum(down,np.maximum(0,toe[:,1]-.018)) if s_=='Left' else np.minimum(down*.7,.1) # it comes down at about 1.5 m a second
        if s_=='Left': # on the ball of the foot, the heel high
            l=np.linalg.norm(w,axis=1,keepdims=True); f=np.stack([w[:,0],0*t,np.maximum(w[:,2],.02)],1); f=un(f)*.55; f[:,1]=-.84; w1=un(un(w)*(1-k[:,None])+f*k[:,None])*l; q=np.concatenate([np.cross(un(w),un(w1)),1+(un(w)*un(w1)).sum(1,keepdims=True)],1); q=Rn.from_quat(q).as_matrix()
            for j in(C,T,*[i for i,x in enumerate(N) if x=='LeftToeEnd']): D[:,j]=np.einsum('tab,tbc->tac',q,D[:,j])
            w=w1
        new=toe-up+(goal-toe+up)*k[:,None]; g=new-w-a; d=np.linalg.norm(g,axis=1); la,lb=np.linalg.norm(restT[B]),np.linalg.norm(restT[C]); m=np.minimum(d,(la+lb)*.985); r=un(g); p=u-r*(u*r).sum(1,keepdims=True); p=un(p); c=(la*la-lb*lb+m*m)/(2*m); h=np.sqrt(np.maximum(0,la*la-c*c)); U=r*c[:,None]+p*h[:,None]; V=r*m[:,None]-U
        for j,q0,q1 in((A,u,U),(B,v,V)): q0=un(q0); q1=un(q1); q=np.concatenate([np.cross(q0,q1),1+(q0*q1).sum(1,keepdims=True)],1); D[:,j]=np.einsum('tab,tbc->tac',Rn.from_quat(q).as_matrix(),D[:,j])
    return P,D
def rise(D,e):
    """Out of a lunge the trunk comes up with the hips and as late as they do, not at once: the takes, with their hold cut out, straighten it in a tenth of a second."""
    if e['cat'] not in('fn','fl','fu','fx','bn','bl','bu','bx'): return D
    n=len(D); t=np.arange(n,dtype=float); hit=e['hit']; v=np.zeros((n,3))
    for a,b in((0,1),(1,2),(2,3)): v+=np.einsum('tab,b->ta',D[:,a]@rig[a],restT[b])
    own=np.arctan2(v[:,2],v[:,1]); u=ST(hit+2,hit+17,t); top=own[hit:hit+5].max(); add=np.maximum(0,top*(1-u)+np.radians(9)*u-own)*ST(hit,hit+4,t)*(1-ST(hit+22,hit+30,t)); add=gaussian_filter1d(add,1.2); D=D.copy()
    for j in range(1,67):
        k=.4 if j==1 else .75 if j==2 else .55 if 4<=j<=10 else 1.; D[:,j]=np.einsum('tab,tbc->tac',Rn.from_rotvec(np.stack([add*k,0*t,0*t],1)).as_matrix(),D[:,j])
    return D
def finish(P,D,e):
    """What players do and the takes hold back: hips that turn before the arm, a trunk that goes with a hard hit, an arm that comes quietly home after a soft one."""
    if e.get('whip'): return after(P,D,e) # key poses of the second pass: the body already leads there
    n=len(D); t=np.arange(n,dtype=float); hit=e['hit']; cat=e['cat']; arm=[*range(39,67)]; low=[0,*range(67,77)]
    if cat in ('oh','rh','bo','js','fd','ft','fx','fr'):
        w=t+{'oh':2.6,'rh':2.4,'bo':1.8,'js':1.4,'fd':1.6,'ft':1.6,'fx':1.2,'fr':1.2}[cat]*ST(hit-15,hit-4,t)*(1-ST(hit+1,hit+10,t)); w=np.clip(w,0,n-1); D0=D.copy(); P=P.copy()
        for j in low:
            for c in range(3): P[:,j,c]=np.interp(w,t,P[:,j,c])
        for j in low: D[:,j]=Slerp(t,Rn.from_matrix(D0[:,j]))(w).as_matrix()
        D[:,1]=Slerp(t,Rn.from_matrix(D0[:,1]))((w+t)/2).as_matrix()
    if cat in ('oh','rh','bo'): # up off the back leg into the hit: long legs, not bent ones
        up=.085*ST(hit-8,hit-1,t)*(1-ST(hit+1,hit+7,t)); P=P.copy()
        for th,sh,an in ((67,68,69),(72,73,74)):
            A,K,B=P[:,th],P[:,sh],P[:,an]; A1=A+np.stack([0*t,up,0*t],1); B1=B+np.stack([0*t,up*.25,0*t],1); a=np.linalg.norm(K-A,axis=1); b=np.linalg.norm(B-K,axis=1); v=B1-A1; d=np.linalg.norm(v,axis=1); m=(a+b)*.997; B1=np.where((d>m)[:,None],A1+v*(m/d)[:,None],B1); d=np.minimum(d,m); u=(B1-A1)/d[:,None]; pole=K-A1; pole-=u*(pole*u).sum(1,keepdims=True); pole/=np.maximum(1e-6,np.linalg.norm(pole,axis=1,keepdims=True)); k=(a*a-b*b+d*d)/(2*d); h=np.sqrt(np.maximum(0,a*a-k*k)); K1=A1+u*k[:,None]+pole*h[:,None]
            for j,x,y in ((th,K-A,K1-A1),(sh,B-K,B1-K1)):
                x=x/np.linalg.norm(x,axis=1,keepdims=True); y=y/np.linalg.norm(y,axis=1,keepdims=True); c=np.cross(x,y); q=np.concatenate([c,1+(x*y).sum(1,keepdims=True)],1); D[:,j]=np.einsum('tab,tbc->tac',Rn.from_quat(q).as_matrix(),D[:,j])
        P[:,0,1]+=up
    if cat in ('oh','rh','js','bo'): # the elbow leads, hand and racket stay back and come through together
        w=t-{'oh':2.8,'rh':2.6,'js':2.6,'bo':1.6}[cat]*ST(hit-11,hit-4,t)*(1-ST(hit-4,hit,t)); C=np.einsum('tba,tjbc->tjac',D[:,3],D)
        for j in arm: D[:,j]=np.einsum('tab,tbc->tac',D[:,3],Slerp(t,Rn.from_matrix(C[:,j]))(np.clip(w,0,n-1)).as_matrix())
    if cat in ('bd','bf','bt','bx'): # the racket shoulder turns in first
        tw=np.radians({'bd':26,'bf':12,'bt':20,'bx':14}[cat])*ST(0,hit-6,t)*(1-ST(hit-4,hit+3,t))
        for j in range(1,67): D[:,j]=np.einsum('tab,tbc->tac',Rn.from_rotvec(np.stack([0*t,tw*(.35 if j==1 else .7 if j==2 else .3 if 4<=j<=10 else 1),0*t],1)).as_matrix(),D[:,j])
    if cat in ('oh','rh','js'):
        fold=np.radians({'oh':15,'rh':13,'js':17}[cat])*ST(hit-1,hit+5,t)*(1-ST(hit+6,hit+15,t)); tip=np.radians({'oh':4,'rh':13,'js':5}[cat])*ST(hit-10,hit-1,t)*(1-ST(hit+2,hit+13,t))
        for j in range(1,67):
            k=.33 if j==1 else .67 if j==2 else .7 if j in(4,5) else .35 if 6<=j<=10 else 1.; D[:,j]=np.einsum('tab,tbc->tac',Rn.from_rotvec(np.stack([fold*k,0*t,-tip*k],1)).as_matrix(),D[:,j])
    if cat in ('fn','bn','bs','fw','bf','fk'):
        a=min(n-1,hit+2); L={'bs':14,'fk':12}.get(cat,min(18,n-2-a)); u=ST(a,min(n-1,a+L),t); C=np.einsum('tba,tjbc->tjac',D[:,3],D)
        for j in arm:
            q=Slerp([0,1],Rn.from_matrix(np.stack([C[a,j],C[-1,j]])))(u).as_matrix(); D[a:,j]=np.einsum('tab,tbc->tac',D[a:,3],q[a:])
    return P,D
def quick(P,D,e):
    """The way home after the hit at e['quick'] times the take's pace."""
    n=len(D); t=np.arange(n,dtype=float); h=e['hit']+2; k=e['quick']; w=np.where(t<=h,t,h+(t-h)*k-(k-1)*2*(1-np.exp(-np.maximum(0,t-h)/2))); w=np.minimum(w,n-1); a=np.floor(w).astype(int); b=np.minimum(a+1,n-1); u=w-a; qa=Rn.from_matrix(D[a].reshape(-1,3,3))
    P=P[a]+(P[b]-P[a])*u[:,None,None]; D=(qa*Rn.from_rotvec((qa.inv()*Rn.from_matrix(D[b].reshape(-1,3,3))).as_rotvec()*np.repeat(u,77)[:,None])).as_matrix().reshape(n,77,3,3); return P,D,dict(e,end=int(np.searchsorted(w,e['end']-.01)))
def stroke(e):
    d=json.load(open(e['file'])); f=d['fps']; P,Q=np.array(d['pos']),np.array(d['rot']); a,b=e.get('cut',[0,len(P)-1]); t=np.arange(a/f,b/f+1e-6,1/30); x=np.arange(len(P))/f; t=np.clip(t,0,x[-1])
    P=np.stack([np.stack([np.interp(t,x,P[:,j,c]) for c in range(3)],-1) for j in range(77)],1); W=np.stack([Slerp(x,Rn.from_quat(Q[:,j]))(t).as_matrix() for j in range(77)],1)
    if 'net' in e: # turn it so that the net lies along +z
        B=Rn.from_euler('y',-e['net']).as_matrix(); P=P@B.T; W=np.einsum('ab,tjbc->tjac',B,W)
    D=np.einsum('tjab,jcb->tjac',W,Rb)
    if e.get('keys'): D=wrist(D,json.load(open(e['keys'])),a/f*30)
    if e.get('quick'): P,D,e=quick(P,D,e)
    if not e.get('raw') and not e.get('own'): P,D=finish(P,D.copy(),e) # own: key poses that already have all of it
    if not e.get('raw') and not e.get('own') and not os.environ.get('NOLOW'): P,D,e=lowarm.low(P,D,e,N,rig,restT,lowarm.club(root/'assets/khang.glb')); D=rise(D,e)
    r=convert(P,D,.85,.075); h=r['root'][:,2]; r['root'][:,2]=h-2*np.pi*np.round(h[min(e['hit'],len(h)-1)]/(2*np.pi)); r['name']=e['name']; r['tag']='stroke'; r['info']={k:e[k] for k in ('cat','load','hit','free','end','from','whip') if k in e}; return r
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
    # walking between the rallies, and the small pieces of acting (work/acts.json: [{file, walk:true, cut} | {file, kind, cut}])
    af=Path(os.environ.get('ACTS',root/'work/acts.json'))
    for e in (json.load(open(af,encoding='utf8')) if af.exists() else []):
        if e.get('walk'): add(e['file'],'walk',e.get('cut')); continue
        P,D=load(e['file'],e.get('cut')); r=convert(P,D); r['name']=Path(e['file']).stem; r['tag']='act'; r['info']=dict(kind=e['kind']); sets.append(r); print('act',r['name'],e['kind'],len(P))
    # the strokes: whole-body performances with their marks (work/strokes.json, or STROKES=<file>); frames count at 30 a second from the first one kept
    mf=Path(os.environ.get('STROKES',root/'work/strokes.json'))
    for e in (json.load(open(mf,encoding='utf8')) if mf.exists() else []):
        r=stroke(e); sets.append(r); print('stroke',e['name'],e['cat'],len(r['q']),'load',e['load'],'hit',e['hit'],'free',e['free'])
    head=[];blob=bytearray();at=0
    for r in sets:
        T=len(r['q']); head.append(dict(name=r['name'],tag=r['tag'],start=at,n=T,**r.get('info',{}))); at+=T
    cat=lambda k:np.concatenate([r[k] for r in sets])
    arrays=dict(root=cat('root').astype('<f4'),hips=(cat('hips')*10000).round().astype('<i2'),feet=(cat('feet')*10000).round().clip(-32767,32767).astype('<i2'),con=cat('con').astype('u1'),q=(cat('q')*32767).round().astype('<i2'))
    meta=dict(fps=30,joints=[N[j] for j in BODY],takes=head,frames=at,arrays={})
    for k,a in arrays.items():
        b=a.tobytes(); meta['arrays'][k]=dict(offset=len(blob),type=str(a.dtype.str),shape=a.shape); blob+=b+bytes(-len(b)%4)
    out=Path(os.environ.get('OUT',root/'assets')); (out/'motion.bin').write_bytes(blob); json.dump(meta,open(out/'motion.json','w'))
    print(at,'frames',len(blob),'bytes')
