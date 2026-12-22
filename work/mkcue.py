import re,sys
for p in sys.argv[1:]:
    s=open(p+'.bundle.js',encoding='utf8').read(); x=re.search(r'function (\w+)\((\w+), (\w+) = \{\}, \w+ = \w+, \w+ = 0\) \{',s)
    s=s[:x.end()]+f'window.__cue&&window.__cue({x[2]},{x[3]});'+s[x.end():]; open(p+'_cue.bundle.js','w',encoding='utf8').write(s)
    open(p+'_cue.html','w',encoding='utf8').write(open('main.html',encoding='utf8').read().replace('main.bundle',p+'_cue.bundle'))
