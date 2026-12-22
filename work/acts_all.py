import json; from pathlib import Path
D=Path('E:/roblox-shorts/episodes/_look/kimodo/cau_long_10'); f=lambda n:str(D/(n+'.json')).replace('\\','/'); o=[dict(file=f(f'walk_{i}_{k}'),walk=True) for i in range(7) for k in range(2)]
for n,kinds,cut in [('cheer_1','cheer',[4,72]),('cheer_2','cheer',[4,72]),('sad_1','sad',None),('sad_2','sad',None),('wipe_0','wipe',None),('wipe_1','wipe',None),('win_0','win',None),('win_1','win',None),('win_2','win',None),('sad_0','lose',None),('hop_3','hop',[17,41]),('rest_0','rest',None),('rest_1','rest',None)]:
    e=dict(file=f(n),kind=kinds); 
    if cut: e['cut']=cut
    o.append(e)
json.dump(o,open('acts.json','w'),indent=1); print(len(o))
