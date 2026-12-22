"""Everything between the rallies, from words alone: walking back, waiting, joy, regret, breath. -> queue c"""
import json; from pathlib import Path; import numpy as np
from scipy.ndimage import gaussian_filter1d as G
def walk(points,v,face_end=None,hold=.5):
    """ground path through points at speed v, facing the way walked, the last heading held; +z ahead, +x his left"""
    P=np.array(points,float); s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; T=s[-1]/v; n=int(T*30); u=np.clip(np.r_[np.zeros(int(hold*30)),np.linspace(0,s[-1],n),np.full(int(.8*30),s[-1])],0,s[-1]); u=G(u,6,mode='nearest'); x=G(np.interp(u,s,P[:,0]),5,mode='nearest'); z=G(np.interp(u,s,P[:,1]),5,mode='nearest')
    dx,dz=np.gradient(x),np.gradient(z); sp=np.hypot(dx,dz)*30; h=np.zeros(len(x)); a=0
    for i in range(len(x)):
        if sp[i]>.25: b=np.arctan2(dx[i],dz[i]); a+=(b-a+np.pi)%(2*np.pi)-np.pi
        h[i]=a
    if face_end is not None: k=int(1.1*30); b=face_end; h[-k:]=h[-k]+((b-h[-k]+np.pi)%(2*np.pi)-np.pi)*np.linspace(0,1,k)
    h=G(h,6,mode='nearest'); h-=h[0]; return [[round(float(q),4) for q in r] for r in zip(x-x[0],z-z[0],h)]
out=[]
W='A person walks at a relaxed pace with loose arms, slows down and stops.'
for i,(p,v,f) in enumerate([([[0,0],[0,2.6]],1.15,None),([[0,0],[.3,1.2],[1.6,1.9]],1.1,0),([[0,0],[-.3,1.2],[-1.6,1.9]],1.1,0),([[0,0],[.5,-.5],[.4,-2.2]],1.1,0),([[0,0],[-.5,-.5],[-.4,-2.2]],1.1,0),([[0,0],[1.6,.1]],1.0,0),([[0,0],[-1.6,.1]],1.0,0)]):
    w=walk(p,v,f); out.append(dict(name=f'walk_{i}',texts=[W],durations=[len(w)/30],path=w,path_step=6,seed=40+i,samples=2))
def act(n,t,d,s=2,seed=60): out.append(dict(name=n,texts=[t],durations=[d],seed=seed,samples=s))
act('rest','A person stands relaxed, shifting the weight from one foot to the other and looking ahead.',5)
act('cheer','A person clenches the right fist and pumps it once in front of the chest in celebration, then lowers it.',2.6,3)
act('sad','A person drops the head in disappointment, slaps the thigh with the left hand and looks down.',2.8,3)
act('wipe','A person standing relaxed wipes the sweat off the forehead with the left forearm, then lowers the arm.',3.2)
act('puff','A person stands with the left hand on the hip catching the breath, then stands up straight.',3.4)
act('win','A person throws both arms up in victory, shouts with joy and turns the head from side to side.',3.4,3)
act('lose','A person bends forward and rests both hands on the knees, exhausted, then slowly stands up.',4.2)
act('hop','A person in a low athletic ready stance with bent knees makes one small quick hop on the spot and lands with the feet wide apart, still facing forward.',1.6,4)
act('shake','A person takes a step forward, holds out the right hand to shake hands, nods and lowers the hand.',3.4)
q=Path('E:/roblox-shorts/.cache/kimodo_q'); (q/'c.tmp').write_text(json.dumps(out)); (q/'c.tmp').replace(q/'c.json'); print(len(out),[(o['name'],round(o['durations'][0],1)) for o in out])
