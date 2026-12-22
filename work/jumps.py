import re,sys
n=i=net=0;els=[]
for l in open(sys.argv[1],encoding='utf-8',errors='replace'):
    m=re.search(r'^jump .*f([\d.]+) string.* (\d+)km/h el(-?\d+) from (\S+),(\S+) → (\w+) (\S+),(\S+)',l)
    if not m: continue
    f,k,e,_,z,end,x,zz=m.groups(); n+=1;x=float(x);zz=float(zz);ok=end=='floor' and -6.7<zz<0 and abs(x)<3.05;i+=ok;net+=end=='net' or zz>0;els.append((int(e),float(f),int(k),float(z),end,x,zz))
print('jump string hits',n,'in',i,'net',net); print(sorted(els)[::3])
