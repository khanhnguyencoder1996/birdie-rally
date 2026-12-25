"""data.py : the door every new motion passes, no browser.
python gate/data.py                                   every take of assets/ (as motion_db.py wrote them)
python gate/data.py <folder> [--take name]            another folder with motion.json + motion.bin (OUT=<folder> python work/motion_db.py)
python gate/data.py --file <take.npz | take.json> [--fps 60] [--cut 12,140]
    ONE new take, before it is merged: a plain list of what is wrong and at which frames (also: bash gate/gate.sh --only data --file <take>).
    .npz  hip (n,3) metres, q (n,24,4) world turns away from the rest pose, x y z w, joints as in motion.json (and con (n,2) if known): what work/real/takes and work/real/moves hold
    .json names, pos (n,77,3), rot (n,77,4), fps: a SOMA body, as Kimodo gives it (tools/kimodo_run.py)
    From a video: GEM-X -> work/vid/vid2take.py -> real/takes/<take>.npz, 60 frames a second: that file
    .npz with SOMA names (pos/rot or posed_joints/global_quats, fps) is read the same way
Exit code 1 when something is wrong."""
import sys,json,subprocess,shutil,tempfile
from pathlib import Path
here=Path(__file__).resolve().parent
def convert(path,fps=None,cut=None):
    """The take as the game would get it: the same sums as motion_db.py, so that what is checked here is what is merged there."""
    sys.path.insert(0,str(here.parent/'work'))
    import numpy as np
    from scipy.spatial.transform import Rotation as Rn
    import motion_db as M
    p=Path(path); BODY=M.BODY; con=None; note=[]
    if p.suffix=='.npz':
        d=np.load(p); keys=set(d.files)
        if {'hip','q'}<=keys:
            q=d['q'].astype(float); n=len(q)
            if q.shape[1:]!=(24,4): raise SystemExit(f'{p.name}: q is {q.shape}, wanted (frames, 24, 4)')
            if fps is None: fps=float(d['fps']) if 'fps' in keys else 60 if 'con' in keys else 30; note.append(f'{fps:g} frames a second'+('' if 'fps' in keys else ' (guessed: say --fps)'))
            B=Rn.from_quat(q.reshape(-1,4)).as_matrix().reshape(n,24,3,3); D=np.zeros((n,77,3,3))
            for j in range(77): D[:,j]=B[:,BODY.index(j)] if j in BODY else D[:,M.PA[j]]
            hip=d['hip'].astype(float); con=d['con'].astype(float) if 'con' in keys else None
        else:
            if 'Q_cam' in keys: raise SystemExit(f'{p.name}: this is what GEM-X saw, still from the camera. Turn it into a take first (work/vid/vid2take.py), then check real/takes/<take>.npz')
            pos=next((d[k] for k in ('pos','posed_joints','joints') if k in keys),None); rot=next((d[k] for k in ('rot','global_quats') if k in keys),None)
            if rot is None and 'global_rot_mats' in keys: rot=Rn.from_matrix(d['global_rot_mats'].reshape(-1,3,3)).as_quat().reshape(*d['global_rot_mats'].shape[:-2],4)
            if pos is None or rot is None: raise SystemExit(f'{p.name}: I know neither hip + q nor a SOMA body in it; it holds {sorted(keys)}')
            pos=pos.reshape(-1,*pos.shape[-2:]).astype(float); rot=rot.reshape(-1,*rot.shape[-2:]).astype(float)
            if pos.shape[1]!=77: raise SystemExit(f'{p.name}: {pos.shape[1]} joints, wanted the 77 of SOMA')
            fps=fps or (float(d['fps']) if 'fps' in keys else 30); n=len(pos); hip=pos[:,0]; D=np.einsum('tjab,jcb->tjac',Rn.from_quat(rot.reshape(-1,4)).as_matrix().reshape(n,77,3,3),M.Rb)
    elif p.suffix=='.json':
        d=json.load(open(p,encoding='utf8'))
        if d.get('names')!=M.N: raise SystemExit(f'{p.name}: its joints are not the 77 of SOMA')
        fps=fps or d.get('fps',30); hip=np.array(d['pos'],float)[:,0]; r=np.array(d['rot'],float); n=len(r); D=np.einsum('tjab,jcb->tjac',Rn.from_quat(r.reshape(-1,4)).as_matrix().reshape(n,77,3,3),M.Rb)
    else: raise SystemExit(f'{p.name}: .npz or .json')
    if not np.isfinite(D).all() or not np.isfinite(hip).all(): bad=[int(i) for i in range(n) if not (np.isfinite(D[i]).all() and np.isfinite(hip[i]).all())]; raise SystemExit(f'NO GO {p.name}: numbers that are none in frames {bad[:20]}')
    a,b=cut or (0,n); hip,D=hip[a:b],D[a:b]; con=con[a:b] if con is not None else None; n=len(hip)
    if n<4: raise SystemExit(f'{p.name}: only {n} frames')
    w=np.einsum('tjab,jbc->tjac',D,M.rig); P=np.zeros((n,77,3))
    for j in range(77): P[:,j]=hip if M.PA[j]<0 else P[:,M.PA[j]]+np.einsum('tab,b->ta',w[:,M.PA[j]],M.restT[j])
    r=M.convert(P,D,.6 if con is None else .85,.075,fps)
    if con is not None: r['con']=con
    out=Path(tempfile.mkdtemp(prefix='gate_take_',dir=here/'out')); arr=dict(root=r['root'].astype('<f4'),hips=(r['hips']*10000).round().clip(-32767,32767).astype('<i2'),feet=(r['feet']*10000).round().clip(-32767,32767).astype('<i2'),con=r['con'].astype('u1'),q=(r['q']*32767).round().astype('<i2'),trunk=(r['trunk']*10000).round().astype('<i2'))
    blob=bytearray(); meta=dict(fps=30,joints=[M.N[j] for j in BODY],takes=[dict(name=p.stem,tag='new',start=0,n=n,fps=fps,from_frame=a)],frames=n,arrays={})
    for k,x in arr.items(): b_=x.tobytes(); meta['arrays'][k]=dict(offset=len(blob),type=str(x.dtype.str),shape=x.shape); blob+=b_+bytes(-len(b_)%4)
    (out/'motion.bin').write_bytes(blob); json.dump(meta,open(out/'motion.json','w')); return out,note
def main(a):
    if '--file' not in a: return subprocess.call(['node',str(here/'data.mjs'),*a])
    opt=lambda k:a[a.index(k)+1] if k in a else None
    out,note=convert(opt('--file'),float(opt('--fps')) if opt('--fps') else None,[int(x) for x in opt('--cut').split(',')] if opt('--cut') else None)
    try: return subprocess.call(['node',str(here/'data.mjs'),str(out),'--plain',*(['--note','; '.join(note)] if note else [])])
    finally: shutil.rmtree(out,ignore_errors=True)
if __name__=='__main__': (here/'out').mkdir(exist_ok=True); sys.exit(main(sys.argv[1:]))
