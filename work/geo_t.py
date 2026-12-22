import json,glob,sys,collections as C
A=C.defaultdict(list)
for f in glob.glob(sys.argv[1]+'/*.json'):
    for l in open(f,encoding='utf8'):
        if l.startswith('{"run"'):
            for h in json.loads(l)['list']:
                if h.get('geo') and h['c'] in('oh','rh','js','fr'): A[h['c']].append((h['geo'],h['y'],h['arm']))
m=lambda L:'%.2f'%(sum(L)/len(L))
for k,v in A.items():
    print(k,len(v),'y',m([y for _,y,_ in v]),'arm',m([a for *_,a in v]),*[n+' '+' '.join(m([g[n][i] for g,*_ in v]) for i in range(len(v[0][0][n]))) for n in('real','shot','shoulder','S','K','P')],'sy',m([g['sy'] for g,*_ in v]))
