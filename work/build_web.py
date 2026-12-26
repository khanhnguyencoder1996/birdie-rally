"""The same game as a small web page with its files beside it (court_05/web/), for sharing: python work/build_web.py"""
import json, shutil, struct, subprocess, pack_motion
from pathlib import Path
R=Path(__file__).resolve().parent.parent; A=R/'assets'; W=R/'web'; T3='E:/roblox-shorts/third_party/three_pkg/package'
GT='E:/roblox-shorts/third_party/npm/node_modules/@gltf-transform/cli/bin/cli.js'
(W/'data').mkdir(parents=True,exist_ok=True)
def apart(s,d):
    """The racket's mesh goes onto a node of its own under the racket: the packing moves the node a mesh sits on, and the game reckons the hand from where the racket node is (the packed players had held it 26 cm beside the place)."""
    b=s.read_bytes(); l=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+l]); k=next(i for i,n in enumerate(j['nodes']) if n.get('name','').endswith('_Racket') and 'mesh' in n); j['nodes'].append({'name':'Racket body','mesh':j['nodes'][k].pop('mesh')}); j['nodes'][k]['children']=[len(j['nodes'])-1]+j['nodes'][k].get('children',[])
    t=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); t+=b' '*(-len(t)%4); r=b[20+l:]; d.write_bytes(b[:8]+struct.pack('<I',20+len(t)+len(r))+struct.pack('<I',len(t))+b'JSON'+t+r)
for n in ('khang','minh'):
    s,d=R/f'work/pack/{n}.glb',W/f'data/{n}.glb'
    if not d.exists() or d.stat().st_mtime<max(s.stat().st_mtime,Path(__file__).stat().st_mtime): apart(s,s.with_suffix('.apart.glb')); subprocess.run(['node',GT,'quantize',str(s.with_suffix('.apart.glb')),str(d)],check=True,stdout=subprocess.DEVNULL); s.with_suffix('.apart.glb').unlink()
subprocess.run(['node','E:/tools/npm-global/node_modules/esbuild/bin/esbuild','src/main.js','--bundle','--format=esm',f'--alias:three/addons={T3}/examples/jsm',f'--alias:three={T3}/build/three.module.js',f'--outfile={W}/game.js','--log-level=warning'],cwd=R,check=True)
used=(R/'src/hall.js').read_text(encoding='utf-8'); L=['fonts/archivo-latin.woff2','fonts/archivo-viet.woff2','motion.json','motion.bin','grasp.json','shuttle.glb','hall.glb','crowd.bin']+['tex/'+p.name for p in sorted((A/'tex').iterdir()) if p.name in used or p.name.startswith('lm_')]
pack_motion.pack()
for n in L: shutil.copyfile(A/'web'/n if n=='motion.bin' else A/n,W/'data'/n.replace('/','_'))
size={n:(W/'data'/n.replace('/','_')).stat().st_size for n in L+['khang.glb','minh.glb']}; total=sum(size.values())
get=f"""<script>window.WEB=1;{{const T={total};let got=0;const pc=matchMedia('(any-pointer:fine)').matches;if(!pc){{const l=document.getElementById('load');l.className='bad';l.textContent='Birdie Rally cần chuột và bàn phím. Mở lại trên máy tính nhé.'}}
let bad=0;const why='không tải được dữ liệu trò chơi. Bạn thử tải lại trang. Nếu vẫn vậy, hãy nhờ người gửi liên kết mời bạn với quyền Người bình luận (Commenter).';
const get=async(n)=>{{const r=await fetch('data/'+n.replace('/','_'));if(!r.ok)throw Error('Không tải được '+n);const R=r.body.getReader(),a=[];let l=0;for(;;){{const{{done,value}}=await R.read();if(done)break;a.push(value);l+=value.length;got+=value.length;if(!bad&&pc)loading(got/T)}}const o=new Uint8Array(l);let k=0;for(const x of a){{o.set(x,k);k+=x.length}}return o.buffer}};
window.FILES=(n)=>get(n).catch((e)=>{{bad=1;console.warn(e);throw Error(why)}})}}</script>"""
h=(R/'src/shell.html').read_text(encoding='utf-8')
h=h.replace('<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Đang mở…</title>','<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Birdie Rally</title><meta name="claude:search" content="Trò chơi cầu lông 3D nhìn từ sau lưng vận động viên, chạy trong trình duyệt. Người chơi chạy bằng W A S D, rê chuột để đưa vợt, giữ để lấy đà, thả để vung, và nhảy đập bằng Space trong một nhà thi đấu 3D. Đối thủ do máy điều khiển, có ba mức. A third-person 3D badminton game.">')
h=h.replace('__FONT__','data/fonts_'); assert 'claude:search' in h and '__MAIN__' in h
(W/'index.html').write_text(h.replace('__MAIN__',get+'<script type="module" src="game.js"></script>'),encoding='utf-8')
print(len(size),'data files',round(total/1e6,1),'MB'); print({n:round(s/1e6,2) for n,s in size.items() if s>4e5})
