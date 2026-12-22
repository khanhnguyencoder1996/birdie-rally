import glob,re,collections,sys
for a in sys.argv[1:]:
    for f in ['1','-1']:
        X=[]
        for p in glob.glob('shots/base_'+a+'_'+f+'_*'): X+=[float(m[1]) for m in re.finditer(r'→ floor (-?[\d.]+),-',open(p,encoding='utf8').read())]
        X.sort(); print(a,'mat',f,'roi ngang p10/50/90',[X[int(q*(len(X)-1))] for q in (.1,.5,.9)],dict(collections.Counter('trai' if x<-1.2 else 'phai' if x>1.2 else 'giua' for x in X)))
