"""Hall textures (assets/tex/*.jpg) and lightmaps from the baked arrays. python textures.py [tex|lm]"""
import sys, numpy as np
from pathlib import Path
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, zoom, median_filter
root=Path(__file__).resolve().parent.parent; T=root/'assets/tex'; P=Path('E:/roblox-shorts/assets/polyhaven/tex'); rng=np.random.default_rng(3)
def save(a,n,q=86): Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1')).save(T/n,quality=q,subsampling=0)
def noise(n,s): a=gaussian_filter(rng.standard_normal((n,n)),s,mode='wrap'); return (a-a.min())/(a.max()-a.min())
def normal(h,k):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; v=np.stack([-dx,dy,np.ones_like(h)],-1); v/=np.linalg.norm(v,axis=-1,keepdims=True); return v*.5+.5
def tex():
    for t,o,s,q in(('laminate_floor_02','wood',2048,88),('oak_veneer_01','oak',1024,86)):
        im=Image.open(P/t/f'{t}_diff_2k.jpg').convert('RGB').resize((s,s),Image.LANCZOS); a=np.asarray(im)/255.
        if o=='wood': a=np.clip((a-a.mean((0,1)))*1.15+np.array([.72,.56,.39]),0,1)
        else: a=np.clip((a-a.mean((0,1)))*.85+np.array([.70,.52,.34]),0,1)
        save(a,o+'.jpg',q); Image.open(P/t/f'{t}_nor_gl_2k.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS).save(T/(o+'_n.jpg'),quality=88)
        r=np.asarray(Image.open(P/t/f'{t}_rough_2k.jpg').convert('L').resize((1024,1024),Image.LANCZOS))/255.; r=np.clip((r-r.mean())*.8+(.33 if o=='wood' else .5),0,1); save(np.stack([r*0,r,r*0],-1),o+'_r.jpg',84)
    Image.open(P/'box_profile_metal_sheet/box_profile_metal_sheet_nor_gl_2k.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS).save(T/'deck_n.jpg',quality=88)
    n=1024                                                            # the court mat, 1 m: fine embossed grain, faint wear
    g=noise(n,1.6)*.7+noise(n,.9)*.3; save(normal(g,5.5),'mat_n.jpg',90); w=noise(n,60)*.5+noise(n,14)*.3+noise(n,2)*.2; c=np.array([.115,.345,.265])[None,None]*(.95+.10*w[...,None]); save(c,'mat.jpg',90)
    save(np.stack([w*0,.56+.12*(w-.5)+.1*(g-.5),w*0],-1),'mat_r.jpg',84)
    n=1024; bw,bh=n//4,n//8; h=np.ones((n,n))                          # painted blockwork, 1.6 m square: 40 x 20 cm blocks
    yy,xx=np.mgrid[0:n,0:n]; row=yy//bh; x=(xx+(row%2)*bw//2)%bw; y=yy%bh; d=np.minimum(np.minimum(x,bw-x),np.minimum(y,bh-y)); h=np.clip(d/5.,0,1)*.8; pit=(noise(n,1.4)>.72)*.06; h=h-pit+noise(n,3)*.05
    save(normal(gaussian_filter(h,.8,mode='wrap'),2.6),'block_n.jpg',90); tone=rng.random((8,5))[row%8,((xx+(row%2)*bw//2)//bw)%4]; a=.80+.03*(tone-.5)+.05*(noise(n,40)-.5)-.10*(1-np.clip(d/4.,0,1)); save(np.stack([a*1.0,a*.985,a*.945],-1),'block.jpg',88)
def lm():
    import json; info={}
    for g in('floor','shell','props'):
        a=np.load(root/f'work/lm_{g}.npy').astype('f4'); s=min(8.,float(np.percentile(a.max(-1),99.7)))
        f=np.stack([median_filter(a[...,k],3) for k in range(3)],-1) if g=='floor' else a
        lum=f.mean(-1); # a gentle edge-keeping blur against the last of the sampling noise
        out=np.zeros_like(f); W=np.zeros(lum.shape+(1,),'f4'); R=3 if g=='floor' else 1
        for dy in range(-R,R+1):
            for dx in range(-R,R+1):
                q=np.roll(f,(dy,dx),(0,1)); l=np.roll(lum,(dy,dx),(0,1)); w=np.exp(-(dx*dx+dy*dy)/(R*R*.9)-((l-lum)/(.05+.12*lum))**2)[...,None]; out+=q*w; W+=w
        a=np.clip(out/W/s,0,1)**(1/2.2); a=a[::-1]; Image.fromarray((a*255+rng.random(a.shape)).clip(0,255).astype('u1')).save(T/f'lm_{g}.webp',quality=90,method=5); info[g]=s; print(g,s,(T/f'lm_{g}.webp').stat().st_size)
    json.dump(info,open(T/'lm.json','w'))
{'tex':tex,'lm':lm}[sys.argv[1]]()
