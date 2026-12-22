"""Sums of falls.sh. python falls.py <dir> [-v]: shares per group, arm at contact per kind, and the hits that were no fitting performance."""
import json,sys,glob,collections as C
D=sys.argv[1]; G=C.defaultdict(list)
for f in sorted(glob.glob(D+'/*.json')):
    for l in open(f,encoding='utf8'):
        if l.startswith('{"run"'):
            r=json.loads(l); 
            for h in r['list']: h['run']=r['run']; G['user (nov)' if r['run'].startswith('nov') and h['i']==0 else 'opp of nov' if r['run'].startswith('nov') else 'bots '+r['run'].rstrip('0123456789')].append(h)
            if 'nv' in r: print(r['run'],r['nv'][:60])
        elif l.strip(): print(f,l[:300])
PT=C.defaultdict(list)
for f in sorted(glob.glob(D+'/*.json')):
    for l in open(f,encoding='utf8'):
        if l.startswith('{"run"'):
            r=json.loads(l)
            for p in r.get('pt',[]): PT['nov' if r['run'].startswith('nov') else 'bots '+r['run'].rstrip('0123456789')].append(p)
for g,L in sorted(PT.items()): print(g,'points',len(L),'hits a rally %.1f'%(sum(p['n'] for p in L)/max(1,len(L))),dict(C.Counter(p['why']+('' if p['why']!='in' else ' left' if p['left'] else ' swung' if p.get('swung')==p['n'] else ' no swing') for p in L)))
for g,L in sorted(G.items()):
    c=C.Counter(h['w'] for h in L); n=len(L); print(f"{g:12s} n {n:4d} fit {100*c['fit']/n:.1f}% "+' '.join(f'{k} {v}' for k,v in c.items() if k!='fit'))
A=C.defaultdict(list)
for L in G.values():
    for h in L:
        if h['w']=='fit': A[h['c']].append(h)
print('kind  n  arm mean  p10 | hip mean | y mean | early/late frames'); 
for k,v in sorted(A.items()):
    a=sorted(h['arm'] for h in v); print(f"{k} {len(v):4d}  {sum(a)/len(a):.3f}  {a[len(a)//10]:.3f} | {sum(h['hip'] for h in v)/len(v):.2f} | {sum(h['y'] for h in v)/len(v):.2f} | {sum(h['fr'] for h in v)/len(v):+.1f}")
if '-v' in sys.argv:
    for g,L in sorted(G.items()):
        for h in L:
            if h['w']!='fit': print(g[:9],h['run'],h['w'],h['name'],'y',h['y'],'side',h['side'],'lat',h['lat'],'fwd',h['fwd'],'z',h['z'],'arm',h['arm'],h.get('lg'),'best',h['best'] and (h['best']['k'],h['best']['c'],round(h['best']['t'],2),h['best']['cats']),'n',h['n'],'|',h['why'],'|',h['drop'],'| due',h['due'] and round(h['due'],2),h['kind'],'pt',h['pt'])
