import json
T='A person playing badminton '
P={'bo':dict(t=[0,.28,.5,.63,.76,1.02,1.4],text=T+'turns the back to the net stepping back to the left, swings the right arm overhead in a backhand and turns round again to a ready stance.'),
'fk':dict(t=[0,.22,.34,.44,.95],text=T+'steps forward with the right foot and snaps the right hand down in front of the head to kill the shuttle at the net, then steps back.'),
'fw':dict(t=[0,.2,.34,.48,.92],text=T+'crouches a little and blocks low at the right side with a short push of the right arm, then rises to a ready stance.'),
'bf':dict(t=[0,.2,.34,.48,.92],text=T+'crouches a little and blocks low in front of the body with the back of the right hand, then rises to a ready stance.')}
for k in P.values(): k.update(samples=2,seed=21)
json.dump(P,open('plan_own4.json','w'),indent=1); A=json.load(open('plan_own.json')); A.update(P); json.dump(A,open('plan_own.json','w'),indent=1)
l=[x for x in open('poses_4.txt',encoding='utf8') if x.startswith('{')][0]; json.dump(json.loads(l),open('poses_own4.json','w')); O=json.load(open('poses_own.json')); O.update(json.loads(l)); json.dump(O,open('poses_own.json','w'))
