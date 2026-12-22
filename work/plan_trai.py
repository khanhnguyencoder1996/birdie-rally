"""specs_tren's poses (shots/ptt_*.txt) -> keys_trai/ and Kimodo jobs tren_<kind>.  python plan_tren.py <kinds,> <seed> <queue name>"""
import json,sys,glob
a=sys.argv; sys.argv=sys.argv[:1]
from pathlib import Path
import pose_jobs as PJ
T='A person playing badminton '
P=dict(oh=([0,.3,.55,.667,.8,.93,1.1,1.42],T+'steps back turning side-on with the racket raised, throws the right arm high overhead to hit while the right leg swings forward past the left, and lands on the right foot in front.'),
rh=([0,.3,.55,.667,.8,.93,1.1,1.42],T+'moves back to the left, bends sideways to the left at the waist, swings the right arm over the head to hit above the left shoulder, and lands on the left foot behind to the left with a bent knee.'),
js=([0,.3,.55,.667,.767,.9,1.12,1.67],T+'bends the knees, jumps up side-on and swings the right arm overhead in a powerful smash, the legs crossing in the air, then lands on the right foot in front.'),
fr=([0,.3,.5,.633,.8,.95,1.25,1.6],T+'steps back and to the right with a long step, turned side-on, swings the right arm flat from the right and round across the chest to the left shoulder, then steps back to a ready stance.'))
Q={}
for f in sorted(glob.glob('shots/ptt_*.txt'),key=lambda f:Path(f).stat().st_mtime):
    for l in open(f,encoding='utf8'):
        if l.startswith('{'): Q.update(json.loads(l))
out=[]; Path('keys_trai').mkdir(exist_ok=True)
for n in a[1].split(','):
    t,text=P[n]; idx=[int(round(x*30)) for x in t]; assert len(idx)==len(Q[n]),n; Gs=[PJ.rots77(p['W']) for p in Q[n]]
    PJ.keyfile('../keys_trai/'+n,idx,Gs); out.append(dict(name='trai_'+n+(a[4] if len(a)>4 else ''),texts=[text],durations=[(idx[-1]+1)/30],seed=int(a[2]),samples=2,constraints=[dict(type='fullbody',frame_indices=idx,local_joints_rot=[PJ.local(G).round(5).tolist() for G in Gs],root_positions=[[round(x,4) for x in p['hips']] for p in Q[n]])])); print(n,idx)
f=Path('E:/roblox-shorts/.cache/kimodo_q14')/(a[3]+'.tmp'); f.write_text(json.dumps(out)); f.replace(f.with_suffix('.json'))
