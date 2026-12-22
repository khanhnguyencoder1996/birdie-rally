import json
T='A person playing badminton ';P={}
def a(n,t,x,s=3,seed=11): P[n]=dict(t=t,text=T+x,samples=s,seed=seed)
a('oh',[0,.3,.55,.68,.8,.93,1.1,1.6],'steps back turning side-on with the racket raised, swings the right arm high overhead to hit and steps through with the right foot.')
a('js',[0,.3,.55,.67,.78,.9,1.12,1.67],'bends the knees, jumps up side-on and swings the right arm overhead in a powerful smash, then lands and steps forward.')
a('rh',[0,.3,.55,.68,.8,.93,1.1,1.6],'steps back to the left turning side-on, swings the right arm around the head in an overhead hit and steps through.')
f=lambda *k:[round((x-2)/30,4) for x in k]
a('fn',f(2,13,19,25,32,43,62),'makes a long lunge forward with the right foot, reaches out with the right arm to play a soft net shot, then pushes back to a ready stance.')
a('fl',f(2,11,18,25,31,43,62),'makes a long low lunge to the right with the right foot, swings the right arm low and upward to lift, then pushes back to a ready stance.')
a('bn',f(2,13,19,25,32,44,62),'crosses the right foot over in a long lunge forward to the left, reaches out with a backhand to play a soft net shot, then steps back.')
a('bl',f(2,12,19,25,31,44,62),'crosses the right foot over in a low lunge to the left, swings the right arm low in a backhand lift, then steps back.')
a('fd',[0,.25,.42,.55,.72,1.25],'steps out to the right with the right foot, draws the right arm back and swings it flat forward at chest height, then steps back to a ready stance.')
a('bd',[0,.25,.42,.55,.72,1.25],'turns to the left, draws the right arm across the chest and swings it outward in a flat backhand, then returns to a ready stance.')
a('fs',[0,.4,.55,.75,1.4],'stands with the left foot in front, swings the right arm down and up past the right hip in an underarm serve and follows through over the left shoulder.',2)
a('bs',[0,.4,.53,1.05],'stands still with the right foot in front and pushes the right hand gently forward from the waist, then settles in a ready stance.',2)
json.dump(P,open('plan_own.json','w'),indent=1)
