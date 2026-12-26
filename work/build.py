"""One file to open by double click: court_05/DiemCham_05.html (bash work/build.sh)."""
import base64, re, subprocess, sys, pack_motion
from pathlib import Path
R=Path(__file__).resolve().parent.parent; A=R/'assets'; B=R/'work/pack'; B.mkdir(exist_ok=True); T3='E:/roblox-shorts/third_party/three_pkg/package'
GT='E:/roblox-shorts/third_party/npm/node_modules/@gltf-transform/cli/bin/cli.js'
P=[subprocess.Popen(['node',GT,'webp',str(A/f'{n}.glb'),str(B/f'{n}.glb'),'--quality','88'],stdout=subprocess.DEVNULL) for n in('khang','minh','nam','huy') if not (B/f'{n}.glb').exists() or (B/f'{n}.glb').stat().st_mtime<(A/f'{n}.glb').stat().st_mtime]
assert all(p.wait()==0 for p in P)
subprocess.run(['node','E:/tools/npm-global/node_modules/esbuild/bin/esbuild','src/main.js','--bundle','--minify','--format=esm',f'--alias:three/addons={T3}/examples/jsm',f'--alias:three={T3}/build/three.module.js','--outfile=work/pack/main.js','--log-level=warning'],cwd=R,check=True)
pack_motion.pack()
F={n:(B/n if (B/n).exists() and n.startswith(('khang','minh','nam','huy')) else A/'web'/n if n=='motion.bin' else A/n) for n in ['motion.json','motion.bin','grasp.json','khang.glb','minh.glb','nam.glb','huy.glb','shuttle.glb','hall.glb','crowd.bin']+['tex/'+p.name for p in sorted((A/'tex').iterdir())]}
used=(R/'src/hall.js').read_text(encoding='utf-8'); F={n:p for n,p in F.items() if not n.startswith('tex/') or n[4:] in used or n[4:].startswith('lm_')}
D=''.join(f'<script type="text/plain" id="f:{n}">{base64.b64encode(p.read_bytes()).decode()}</script>\n' for n,p in F.items())
js=(B/'main.js').read_text(encoding='utf-8').replace('</script','<\\/script')
get='<script>window.FILES=async(n)=>{const e=document.getElementById("f:"+n);const r=await fetch("data:application/octet-stream;base64,"+e.textContent);e.remove();return r.arrayBuffer()}</script>'
h=(R/'src/shell.html').read_text(encoding='utf-8'); assert '__MAIN__' in h and '__FONT__' in h; h=re.sub(r'__FONT__([\w-]+\.woff2)',lambda m:'data:font/woff2;base64,'+base64.b64encode((A/'fonts'/m[1]).read_bytes()).decode(),h); h=h.replace('__MAIN__',D+get+'<script type="module">'+js+'</script>')
(R/'DiemCham_05.html').write_text(h,encoding='utf-8'); print({n:round(p.stat().st_size/1e6,2) for n,p in F.items() if p.stat().st_size>2e5}, round(len(h)/1e6,1),'MB')
