import json,glob,sys,collections as C
o=[]
for f in glob.glob(sys.argv[1]+'/*.json'):
    for l in open(f,encoding='utf8'):
        if l.startswith('{"run"'):
            for p in json.loads(l).get('pt',[]):
                if p['why'] in('in','net') and not p.get('left') and p['A'] and p['A']['n']==p['n'] and p['why']=='in': o.append((p['A']['name'].split('_')[0],p['A']['y'],p['A']['P'],p['A'].get('d','')))
print(len(o)); print(C.Counter(x[0] for x in o))
for x in sorted(o,key=str): print(x)
