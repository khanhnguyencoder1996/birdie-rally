"""from patch import sub : exact, single replacement; refuses a // comment that would swallow the rest of its line."""
import re
def sub(p,a,b):
    s=open(p,encoding='utf8').read(); assert s.count(a)==1,(p,s.count(a),a[:70]); i=s.index(a); rest=s[i+len(a):].split('\n',1)[0]
    last=b.rsplit('\n',1)[-1]
    if p.endswith('.js') and re.search(r'(^|\s)//\s',last) and rest.strip(): raise SystemExit(f'COMMENT SWALLOWS CODE in {p}: {last[-80:]!r} + {rest[:60]!r}')
    if p.endswith('.py') and re.search(r'\s#\s',last) and rest.strip(): raise SystemExit(f'COMMENT SWALLOWS CODE in {p}: {last[-80:]!r} + {rest[:60]!r}')
    open(p,'w',encoding='utf8',newline='\n').write(s.replace(a,b))
