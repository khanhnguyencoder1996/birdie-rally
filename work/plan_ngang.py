"""specs_ngang's poses (shots/pg_*.txt) -> keys_ngang/ and Kimodo jobs ngang_<kind>.  python plan_ngang.py <kinds,> <seed> <queue name> [suffix]"""
import json,sys,glob
a=sys.argv; sys.argv=sys.argv[:1]
from pathlib import Path
import pose_jobs as PJ
T='A person playing badminton '
P=dict(fs=([0,8,14,20,24,29,36,45],T+'stands side-on with the left foot in front, the racket arm drawn back, swings the right arm down and forward past the right hip in a high underarm serve while the weight goes onto the front foot, and follows through over the left shoulder.'),
bs=([0,6,12,15,19,25,33],T+'stands still with the right foot in front and the knees bent, draws the right hand back a little before the belly and pushes it gently forward, then settles in a ready stance.'),
fd=([0,6,12,16,21,28,38],T+'steps out to the right with a long step of the right foot, stays low and swings the right arm flat from the side forward, then pushes back to a ready stance.'),
bd=([0,6,12,16,21,29,40],T+'turns to the left and steps across with the right foot, stays low and swings the right arm outward in a flat backhand, then pushes back to a ready stance.'),
br=([0,9,16,20,25,38,50],T+'turns the back and takes a long step back to the left with the right foot across, swings the right arm out in a late backhand while the left arm trails low behind, then turns round again to a ready stance.'))
Q={}
for f in sorted(glob.glob('shots/pg_*.txt'),key=lambda f:Path(f).stat().st_mtime):
    for l in open(f,encoding='utf8'):
        if l.startswith('{'): Q.update(json.loads(l))
out=[]; Path('keys_ngang').mkdir(exist_ok=True)
for n in a[1].split(','):
    idx,text=P[n]; assert len(idx)==len(Q[n]),n; Gs=[PJ.rots77(p['W']) for p in Q[n]]
    PJ.keyfile('../keys_ngang/'+n,idx,Gs); out.append(dict(name='ngang_'+n+(a[4] if len(a)>4 else ''),texts=[text],durations=[(idx[-1]+1)/30],seed=int(a[2]),samples=2,constraints=[dict(type='fullbody',frame_indices=idx,local_joints_rot=[PJ.local(G).round(5).tolist() for G in Gs],root_positions=[[round(x,4) for x in p['hips']] for p in Q[n]])])); print(n,idx)
f=Path('E:/roblox-shorts/.cache/kimodo_q14')/(a[3]+'.tmp'); f.write_text(json.dumps(out)); f.replace(f.with_suffix('.json'))
