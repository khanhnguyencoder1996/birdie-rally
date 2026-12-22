"""specs_5's poses (shots/p5_*.txt) -> poses_own5.json, plan_own5.json, the hand's turns in keys5/, and Kimodo jobs in kimodo_q/.  python plan_own5.py [names,]"""
import json,sys,glob
a=sys.argv; sys.argv=sys.argv[:1]
from pathlib import Path
import pose_jobs as PJ
T='A person playing badminton '; old=json.load(open('plan_own.json')); P={}
for n in 'fd bd fn fl bn bl fk fw bf oh js rh bo'.split(): P[n]=dict(t=old[n]['t'],text=old[n]['text'])
P.update(ft=dict(t=[0,.25,.42,.55,.72,1.25],text=T+'steps out to the right with the right foot, lifts the right elbow and hits forward beside the head with a long right arm, then steps back to a ready stance.'),
bt=dict(t=[0,.25,.42,.55,.72,1.25],text=T+'turns to the left, draws the right arm across the chest with the elbow high and swings it up and outward in a high backhand, then returns to a ready stance.'),
fr=dict(t=[0,.3,.5,.64,.82,1.2,1.6],text=T+'steps back and to the right with a long step, turned side-on, swings the right arm flat beside the body in a late forehand, then steps back to a ready stance.'),
br=dict(t=[0,.3,.52,.66,.84,1.25,1.65],text=T+'turns the back and takes a long step back to the left with the right foot across, swings the right arm out in a late backhand, then turns round again to a ready stance.'),
fx=dict(t=[0,.26,.46,.64,.83,1.2,1.75],text=T+'makes a wide step to the right with the right foot, reaches out with a long right arm and swings flat at chest height, then pushes back to a ready stance.'),
bx=dict(t=[0,.28,.48,.65,.84,1.24,1.75],text=T+'crosses the right foot over in a wide step to the left, swings the right arm out in a flat backhand at chest height, then steps back to a ready stance.'),
fu=dict(t=[0,.34,.52,.7,.92,1.3,1.9],text=T+'makes a long low lunge forward with the right foot, reaches down with the right arm to lift the shuttle from near the floor and swings up, then pushes back to a ready stance.'),
bu=dict(t=[0,.34,.52,.7,.92,1.32,1.9],text=T+'crosses the right foot over in a long low lunge forward to the left, reaches down with a backhand to lift the shuttle from near the floor and swings up, then steps back.'))
Q=json.load(open('poses_own5.json')) if Path('poses_own5.json').exists() else {}
for f in glob.glob('shots/p5_*.txt'):
    for l in open(f,encoding='utf8'):
        if l.startswith('{'): Q.update(json.loads(l))
json.dump(Q,open('poses_own5.json','w')); json.dump(P,open('plan_own5.json','w'),indent=1)
names=a[1].split(',') if len(a)>1 else list(P); out=[]; Path('keys5').mkdir(exist_ok=True)
for n in names:
    k=P[n]; assert len(k['t'])==len(Q[n]),n; idx=[int(round(t*30)) for t in k['t']]; Gs=[PJ.rots77(p['W']) for p in Q[n]]
    PJ.keyfile('../keys5/'+n,idx,Gs); out.append(dict(name=n,texts=[k['text']],durations=[(idx[-1]+1)/30],seed=int(a[2]) if len(a)>2 else 31,samples=2,constraints=[dict(type='fullbody',frame_indices=idx,local_joints_rot=[PJ.local(G).round(5).tolist() for G in Gs],root_positions=[[round(x,4) for x in p['hips']] for p in Q[n]])]))
f=Path('kimodo_q')/('_'.join(names)[:40]+'.tmp'); f.write_text(json.dumps(out)); f.replace(f.with_suffix('.json')); print(names)
