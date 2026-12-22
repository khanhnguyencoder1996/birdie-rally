# python outs.py <page+aim, e.g. main1> : where the shots that miss the court go, by face and height
import glob,re,sys
for f in ['1','-1']:
    R=[]
    for p in glob.glob('shots/base_'+sys.argv[1]+'_'+f+'_*.txt'):
        for m in re.finditer(r' y([\d.]+) side(-?1) f([\d.]+) string ctr(\d+) (\d+)km/h el(-?\d+) from (-?[\d.]+),([\d.]+) → floor (-?[\d.]+),(-?[\d.]+)',open(p,encoding='utf8').read()): R.append([float(x) for x in m.groups()])
    o=[r for r in R if abs(r[8])>2.6 or r[9]<-6.7]; print('mat',f,'cham san',len(R),'ra',len(o),'| ngang',sum(abs(r[8])>2.6 for r in o),'(trai',sum(r[8]<-2.6 for r in o),'phai',sum(r[8]>2.6 for r in o),') dai',sum(r[9]<-6.7 for r in o))
    for r in sorted(o,key=lambda r:r[0])[:16]: print('   cao',r[0],'luc',r[2],'kmh',int(r[4]),'ngua',int(r[5]),'tu',r[6],r[7],'-> ',r[8],r[9])
