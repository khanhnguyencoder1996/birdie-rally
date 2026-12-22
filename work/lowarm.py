"""Net shots, lifts and lunges: the lunge's own timing, and the arms, set by hand after the takes (motion_db.stroke calls low()).
Kimodo stretches the racket arm a third of a second too early and goes on sinking after the hit. The body stays the take's; its hold in the low is
shortened, and both arms are solved to the places below. a: hand from its shoulder [right, up, ahead] in m, the net straight ahead; k: shaft; n: strings' face;
f: +1 the inside face, -1 the outside one; p: where the elbow points. Frames count from the hit, 30 a second."""
import json,struct
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as Rn
from scipy.interpolate import PchipInterpolator
R0=dict(a=[.07,-.27,.25],k=[-.1,.62,.78],n=[.2,-.5,.8],f=1,p=[.5,-.8,-.2]); K=lambda a,k,n,f,p:dict(a=a,k=k,n=n,f=f,p=p)
# shift: how much later in the take the hit is, hold: frames taken out of the low after it, over how many
BODY=dict(fn=(2,6,10),fl=(1,9,12),bn=(2,5,9),bl=(2,4,8),fu=(2,5,9),bu=(1.5,5,9),fx=(3,8,11),bx=(3,5,9),fd=(0,6,9),bd=(0,3,7))
B=[.85,.12,.55]; H=[.6,-.75,-.2]
# from which frame after the hit the player may run on
FREEAT=dict(fn=13,bn=13,fl=12,bl=11,fu=12,bu=11,fx=12,bx=11)
ARM=dict(
 bn={-12:K([-.10,-.12,.26],[-.55,.75,.2],[-.2,.2,.9],-1,B),-6:K([-.20,-.13,.27],[-.85,.4,.1],[-.2,.35,.9],-1,B),-3:K([-.20,-.11,.36],[-.72,.05,.62],[.1,.6,.75],-1,B),0:K([-.14,-.03,.47],[-.34,0,.94],[.1,.92,.3],-1,[.85,-.1,.4]),
     4:K([-.07,.06,.47],[-.15,.35,.92],[.1,.8,.5],-1,[.85,-.2,.3]),11:K([.02,-.04,.38],[-.12,.62,.78],[.1,0,.95],-1,[.8,-.4,.2]),22:R0},
 bl={-12:K([-.16,-.10,.26],[-.6,.75,-.1],[-.5,.1,.8],-1,B),-6:K([-.28,-.20,.17],[-.75,.1,-.6],[-.5,-.1,.85],-1,B),-3:K([-.32,-.27,.20],[-.75,-.55,0],[-.1,.1,.95],-1,[.8,.1,.5]),0:K([-.33,-.22,.29],[-.66,-.5,.55],[.25,.5,.83],-1,[.8,0,.5]),
     4:K([-.12,.03,.47],[-.1,.4,.9],[.25,.4,.85],-1,[.85,-.1,.3]),8:K([.08,.01,.43],[.15,.85,.45],[.3,-.2,.9],-1,[.85,-.2,.2]),14:K([.11,-.13,.34],[-.03,.72,.65],[.15,-.2,.9],-1,[.8,-.5,.1]),24:R0},
 bu={-12:K([-.12,-.12,.28],[-.6,.7,.2],[-.2,.2,.9],-1,B),-6:K([-.26,-.24,.20],[-.85,-.05,0],[-.3,.2,.9],-1,B),-3:K([-.24,-.35,.22],[-.7,-.65,.2],[-.1,.4,.9],-1,[.8,.1,.5]),0:K([-.15,-.34,.33],[-.3,-.55,.8],[0,.75,.6],-1,[.8,.1,.4]),
     5:K([0,-.08,.48],[0,.4,.9],[.1,.4,.85],-1,[.85,-.1,.3]),10:K([.09,.02,.42],[.1,.85,.5],[.2,-.2,.9],-1,[.85,-.3,.2]),16:K([.1,-.1,.34],[-.05,.75,.65],[.1,-.1,.95],-1,[.8,-.5,.1]),26:R0},
 fn={-14:K([.20,-.12,.28],[.3,.8,.5],[.2,0,.95],1,H),-6:K([.24,-.11,.35],[.45,.4,.8],[0,.5,.85],1,H),-3:K([.23,-.09,.42],[.4,.1,.9],[-.1,.8,.5],1,H),0:K([.20,-.03,.46],[.32,.04,.94],[-.1,.92,.3],1,H),
     4:K([.16,.05,.46],[.15,.35,.92],[-.1,.8,.5],1,H),11:K([.12,-.07,.37],[.02,.65,.75],[.1,.1,.9],1,H),22:R0},
 fl={-14:K([.28,-.08,.14],[.35,.9,.1],[.6,-.1,.75],1,[.5,-.8,-.3]),-6:K([.36,-.14,-.02],[.65,.2,-.7],[.5,-.1,.8],1,[.4,-.8,-.5]),-3:K([.38,-.26,0],[.75,-.6,-.2],[.1,.1,.95],1,[.4,-.7,-.5]),0:K([.39,-.22,.17],[.68,-.5,.52],[-.25,.5,.83],1,[.3,-.8,-.4]),
     4:K([.24,.03,.42],[.2,.4,.9],[-.25,.4,.85],1,[.7,-.6,0]),8:K([.04,.12,.43],[-.3,.8,.5],[-.4,-.1,.85],1,[.8,-.4,.2]),14:K([.03,-.05,.36],[-.15,.8,.5],[.1,-.4,.85],1,[.7,-.6,.1]),24:R0},
 fu={-14:K([.24,-.12,.24],[.3,.8,.5],[.2,0,.95],1,H),-8:K([.28,-.18,.27],[.55,.45,.6],[.1,.3,.9],1,[.5,-.7,-.4]),-3:K([.26,-.36,.20],[.5,-.7,.4],[0,.5,.85],1,[.6,-.4,-.6]),0:K([.18,-.35,.31],[.25,-.55,.8],[0,.75,.6],1,[.6,-.3,-.5]),
     5:K([.10,-.08,.48],[0,.4,.9],[-.1,.4,.85],1,[.6,-.6,-.2]),10:K([.03,.04,.43],[-.2,.85,.5],[-.2,-.2,.9],1,[.7,-.5,0]),16:K([.06,-.1,.35],[0,.75,.65],[.1,-.1,.95],1,H),26:R0},
 # met at the side: only what follows the hit, a short finish at shoulder height
 fd={0:None,5:K([.06,.02,.46],[-.3,.5,.8],[-.4,-.1,.9],1,[.8,-.4,.2]),10:K([.04,-.09,.37],[-.25,.75,.6],[-.1,-.3,.9],1,[.7,-.6,.1]),18:R0},
 bd={0:None,5:K([.14,.02,.45],[.3,.5,.8],[.35,-.1,.95],-1,[.85,-.4,.1]),10:K([.15,-.08,.37],[.08,.75,.65],[.2,-.2,.95],-1,[.8,-.5,0]),18:R0})
ARM['fx']=ARM['fd']; ARM['bx']=ARM['bd']
DRAG=('fn','fu','bl')
# how much higher the hips are at the hit than in the take
TALLER=dict(bn=.13,bu=.09,bl=.09)
# the free arm, from the left shoulder: back behind the body as the other one reaches, forward again with the push home
_f={-12:[-.24,-.24,-.04],-6:[-.27,-.22,-.31],0:[-.25,-.24,-.40],7:[-.27,-.25,-.37],15:[-.26,-.27,.04],24:[-.22,-.18,.25]}; _b={-12:[-.12,-.24,-.12],-6:[0,-.16,-.35],0:[.05,-.12,-.46],7:[.03,-.15,-.42],15:[-.17,-.27,0],24:[-.22,-.18,.25]}
FREE=dict(fn=_f,fu=_f,bn=_b,bu=_b,fl={-12:[-.34,-.22,.02],-6:[-.41,-.18,-.15],0:[-.43,-.17,-.20],7:[-.42,-.19,-.17],15:[-.32,-.25,.12],24:[-.22,-.18,.25]},
 bl={-12:[-.12,-.25,-.12],-6:[.1,-.17,-.33],0:[.2,-.12,-.41],7:[.17,-.15,-.39],15:[-.12,-.27,-.06],24:[-.22,-.18,.25]})
FREE['fx']=FREE['fl']; FREE['bx']=FREE['bl']
ST=lambda a,b,x:(lambda u:u*u*(3-2*u))(np.clip((np.asarray(x,float)-a)/(b-a),0,1)); un=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True)
def frame(x,y): # columns: x, what is left of y made square, and x cross that is the last one, as the game's basis()
    x=un(x); z=un(np.cross(x,y)); return np.stack([x,np.cross(z,x),z],-1)
def spline(keys,n,t0): # smooth through the places, at rest only at the ends
    f=np.array(sorted(keys)); return PchipInterpolator(f+t0,np.array([keys[k] for k in f],float),axis=0)(np.clip(np.arange(n),f[0]+t0,f[-1]+t0))
def low(P,D,e,N,rig,restT,node):
    ix=N.index; fingers={s:[j for j,x in enumerate(N) if x.startswith(s+'Hand')] for s in('Left','Right')}; cat=e['cat']; hit=e['hit']; n=len(D); t=np.arange(n,dtype=float)
    if cat not in BODY: return P,D,e
    s,h,l=BODY[cat]; w=np.clip(t+s*ST(hit-9,hit,t)+h*ST(hit,hit+l,t),0,n-1); a=np.floor(w).astype(int); b=np.minimum(a+1,n-1); u=w-a
    P=P[a]+(P[b]-P[a])*u[:,None,None]; qa=Rn.from_matrix(D[a].reshape(-1,3,3)); D=(qa*Rn.from_rotvec((qa.inv()*Rn.from_matrix(D[b].reshape(-1,3,3))).as_rotvec()*np.repeat(u,77)[:,None])).as_matrix().reshape(n,77,3,3)
    e=dict(e,end=int(e['end']-s-h),free=hit+FREEAT[cat] if cat in FREEAT else e['free'])
    X=lambda v:np.asarray(v,float)*[-1,1,1] # his right is -x
    def solve(D,side,hand,pole,turn=None):
        A,F,Hd=ix(side+'Arm'),ix(side+'ForeArm'),ix(side+'Hand'); la,lb=np.linalg.norm(restT[F]),np.linalg.norm(restT[Hd]); d=np.linalg.norm(hand,axis=1); m=np.minimum(d,(la+lb)*.995); dr=hand/d[:,None]; c=(la*la-lb*lb+m*m)/(2*m); r=np.sqrt(np.maximum(1e-6,la*la-c*c)); p=pole-dr*(pole*dr).sum(1,keepdims=True); p=un(p)
        U=dr*c[:,None]+p*r[:,None]; f=dr*m[:,None]-U; hx=np.cross(un(U),un(f)); rl=rig[A].T@rig[F]; rh=rig[F].T@rig[Hd] # the hinge as the rest pose has it
        u0,l0=restT[F]/la,restT[Hd]/lb; h0=np.cross(u0,rl@l0); h0/=np.linalg.norm(h0); Wu=frame(U,hx)@frame(u0,h0).T; Wf=frame(f,hx)@frame(l0,rl.T@h0).T
        if turn is None: # the free hand keeps its own bend at the wrist
            Wh=np.einsum('tab,tbc->tac',Wf,np.einsum('tba,tbc->tac',D[:,F]@rig[F],D[:,Hd]@rig[Hd]))
        else:
            Wh=turn; v=Rn.from_matrix(np.einsum('tab,tcb->tac',Wh,Wf@rh)).as_quat(); tw=np.unwrap(2*np.arctan2((v[:,:3]*un(f)).sum(1),v[:,3])); tw-=2*np.pi*np.round(np.median(tw)/(2*np.pi)); Wf=Rn.from_rotvec(un(f)*(tw*.62)[:,None]).as_matrix()@Wf; e.setdefault('twist',[]).extend([float(tw.min()),float(tw.max())])
        D=D.copy(); D[:,A]=Wu@rig[A].T; D[:,F]=Wf@rig[F].T; Dh=Wh@rig[Hd].T; D[:,fingers[side]]=Dh[:,None]; return D
    if cat in DRAG: # the back leg long behind, the shoe dragging on the floor, not lifted
        A,B,C,T=(ix('Left'+x) for x in('Leg','Shin','Foot','ToeBase')); g=ST(hit-6,hit-2,t)*(1-ST(hit+4,hit+10,t)); go=np.stack([0*t,-np.maximum(0,P[:,T,1]-.03)*g,-.2*g],1) if cat!='bl' else np.stack([-.16*g,-np.maximum(0,P[:,T,1]-.03)*g,0*t],1); a,k0,b=P[:,A],P[:,B],P[:,C]; la=np.linalg.norm(k0-a,axis=1); lb=np.linalg.norm(b-k0,axis=1); v=b+go-a; d=np.linalg.norm(v,axis=1); m=np.minimum(d,(la+lb)*.985); v=v/d[:,None]; p=k0-a; p=un(p-v*(p*v).sum(1,keepdims=True)); c=(la*la-lb*lb+m*m)/(2*m); r=np.sqrt(np.maximum(0,la*la-c*c)); k1=a+v*c[:,None]+p*r[:,None]; b1=a+v*m[:,None]
        for j,x,y in((A,k0-a,k1-a),(B,b-k0,b1-k1)): x=un(x); y=un(y); q=np.concatenate([np.cross(x,y),1+(x*y).sum(1,keepdims=True)],1); D[:,j]=np.einsum('tab,tbc->tac',Rn.from_quat(q).as_matrix(),D[:,j])
        P[:,B]=k1; P[:,C]=b1
    if cat in TALLER: # out on the backhand side the takes kneel: hips higher, both legs solved to where the feet are, so the back one is long and its knee off the floor
        up=TALLER[cat]*ST(hit-10,hit-4,t)*(1-ST(hit+3,hit+11,t)); L=[tuple(ix(s+x) for x in('Leg','Shin','Foot')) for s in('Left','Right')]
        for A,B,C in L: a,k0,b=P[:,A],P[:,B],P[:,C]; r=(np.linalg.norm(k0-a,axis=1)+np.linalg.norm(b-k0,axis=1))*.985; v=a-b; y=np.sqrt(np.maximum(0,r*r-v[:,0]**2-v[:,2]**2))-v[:,1]; up=np.minimum(up,np.maximum(0,y))
        for A,B,C in L:
            a,k0,b=P[:,A],P[:,B],P[:,C]; la=np.linalg.norm(k0-a,axis=1); lb=np.linalg.norm(b-k0,axis=1); a1=a+np.stack([0*t,up,0*t],1); v=b-a1; m=np.linalg.norm(v,axis=1); v=v/m[:,None]; p=k0-a; p=un(p-v*(p*v).sum(1,keepdims=True)); c=(la*la-lb*lb+m*m)/(2*m); k1=a1+v*c[:,None]+p*np.sqrt(np.maximum(0,la*la-c*c))[:,None]
            for j,x,y in((A,k0-a,k1-a1),(B,b-k0,b-k1)): x=un(x); y=un(y); q=np.concatenate([np.cross(x,y),1+(x*y).sum(1,keepdims=True)],1); D[:,j]=np.einsum('tab,tbc->tac',Rn.from_quat(q).as_matrix(),D[:,j])
            P[:,B]=k1
        F=[j for A,B,C in L for j in range(A+1,A+5)]; O=[j for j in range(77) if j not in F]; P[:,O,1]+=up[:,None]
    clubQ=Rn.from_quat(node['rotation']).as_matrix(); keys=dict(ARM[cat]); A,F,Hd=ix('RightArm'),ix('RightForeArm'),ix('RightHand'); own=0 not in keys or keys[0] is None
    def held(i): # what the take's own arm does at frame i
        U=D[i,A]@rig[A]@restT[F]; f=D[i,F]@rig[F]@restT[Hd]; d=U+f; p=U-d*(U@d)/(d@d); return d*[-1,1,1],p/np.linalg.norm(p)*[-1,1,1],D[i,Hd]@rig[Hd]
    def turn(k): k1=un(X(k['k'])); z=X(k['n']); z=un(z-k1*(z@k1))*k['f']; return np.stack([np.cross(k1,z),k1,z],-1)@clubQ.T
    f=sorted(keys); at={}; tr=[]
    if own: a0,p0,q0=held(hit); keys[0]=dict(a=a0,p=p0,q=q0)
    else: keys[-hit]=R0; f=sorted(keys)
    f=sorted(keys); at={i:keys[i]['a'] for i in f}; po={i:un(np.array(keys[i]['p'],float)) for i in f}; q=np.array([Rn.from_matrix(keys[i]['q'] if 'q' in keys[i] else turn(keys[i])).as_quat() for i in f])
    for i in range(1,len(q)):
        if q[i]@q[i-1]<0: q[i]*=-1
    Q=PchipInterpolator(np.array(f)+hit,q)(np.clip(t,f[0]+hit,f[-1]+hit)); Q=Rn.from_quat(Q).as_matrix(); D1=solve(D,'Right',spline(at,n,hit)*[-1,1,1],spline(po,n,hit)*[-1,1,1],Q)
    if own: D1[:hit]=D[:hit]
    D=D1
    if cat in FREE:
        A,F,Hd=ix('LeftArm'),ix('LeftForeArm'),ix('LeftHand'); a0,p0,_=held(0); k=dict(FREE[cat]); k[-hit]=a0; g={i:[-.35,-.85,-.2] for i in k}; g[-hit]=p0; D=solve(D,'Left',spline(k,n,hit)*[-1,1,1],spline(g,n,hit)*[-1,1,1])
    return P,D,e
def club(glb):
    f=Path(glb).read_bytes(); n=struct.unpack_from('<I',f,12)[0]; return next(x for x in json.loads(f[20:20+n])['nodes'] if x.get('name','').endswith('_Racket'))
