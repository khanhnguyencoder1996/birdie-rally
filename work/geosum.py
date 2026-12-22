"""Where the shuttle was from the true shoulder at each hit of the given kinds. python geosum.py <dir> bd,bx"""
import json,sys,glob
for f in sorted(glob.glob(sys.argv[1]+'/*.json')):
    for l in open(f,encoding='utf8'):
        if l.startswith('{"run"'):
            for h in json.loads(l)['list']:
                if h['c'] in sys.argv[2].split(',') and h['geo']:
                    g=h['geo'];s=h['st']; print(h['name'],'arm',h['arm'],'y',h['y'],'real',g['real'],'moved',g['shot'],'sh off',g['shoulder'],'S',g['S'],'K',g['K'],'| c%.2f e%.2f t%.2f short%.2f far%.2f rate%.2f %s'%(s['c'],s['e'],s['time'],s['short'],s['far'],s['rate'],s['state']))
