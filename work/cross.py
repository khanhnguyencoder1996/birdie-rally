"""Which crossing takes lead with the right foot: python work/cross.py"""
import sys; sys.argv=['x']
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent)); import numpy as np
from motion_db import load,convert,ix
for p in sorted(Path('E:/roblox-shorts/episodes/_look/kimodo/cau_long_06').glob('*.json')):
    P,D=load(p); r=convert(P,D); L,R,h=P[:,ix('LeftToeBase')],P[:,ix('RightToeBase')],P[:,0]; d=np.hypot(h[:,0]-h[0,0],h[:,2]-h[0,2]); f=int(d.argmax()); u=(h[f]-h[0])[[0,2]]/d[f]; a=lambda T:float((T[f][[0,2]]-h[f][[0,2]])@u); i=slice(f-3,f+4)
    print(p.stem,'travel %.2f @%.2f'%(d[f],f/30),'right foot ahead %.2f left %.2f'%(a(R),a(L)),'hips %.2f head %.2f'%(h[i,1].min(),P[i,ix('Head'),1].min()),'turn %.0f'%np.degrees(r['root'][f,2]-r['root'][0,2]),'lowest %.3f'%r['low'],'planted %.1f %.1f'%tuple(r['con'][i].mean(0)))
