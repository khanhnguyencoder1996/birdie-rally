import re,sys,json
from collections import defaultdict
D=defaultdict(lambda:defaultdict(int)); v=None
for l in open(sys.argv[1],encoding='utf-8',errors='replace'):
    m=re.match(r'== seed_version \d+_(\w+)',l)
    if m: v=m[1]
    elif l.startswith('{"try"'):
        for k,x in json.JSONDecoder().raw_decode(l)[0].items(): D[v][k]+=x
for v,d in D.items(): print(v,dict(d),'strings %.0f %%, in %.0f %%'%(100*d['string']/d['try'],100*d['inn']/d['try']))
