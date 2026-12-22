"""Characters without the old rally tracks. Minh gets Khang's right-hand racket socket."""
import json,struct,sys
from pathlib import Path
root=Path(__file__).resolve().parent.parent; lab=root.parent/'motion_lab'
def strip(src,dst,racket_from=None):
    data=(lab/src).read_bytes(); n=struct.unpack_from('<I',data,12)[0]; doc=json.loads(data[20:20+n])
    doc.pop('animations',None)
    if racket_from:
        o=(lab/racket_from).read_bytes(); m=struct.unpack_from('<I',o,12)[0]; od=json.loads(o[20:20+m])
        ref=next(x for x in od['nodes'] if x['name'].endswith('_Racket'))
        i=next(i for i,x in enumerate(doc['nodes']) if x['name'].endswith('_Racket'))
        for x in doc['nodes']:
            if 'children' in x and i in x['children']: x['children'].remove(i)
        for s in doc['scenes']:
            if i in s['nodes']: s['nodes'].remove(i)
        next(x for x in doc['nodes'] if x['name']=='RightHand')['children'].append(i)
        doc['nodes'][i].update(translation=ref['translation'],rotation=ref['rotation'])
    keep=sorted({p['indices'] for m in doc['meshes'] for p in m['primitives']}|{a for m in doc['meshes'] for p in m['primitives'] for a in p['attributes'].values()}|{s['inverseBindMatrices'] for s in doc['skins']})
    at={k:i for i,k in enumerate(keep)}
    for m in doc['meshes']:
        for p in m['primitives']: p['indices']=at[p['indices']]; p['attributes']={k:at[v] for k,v in p['attributes'].items()}
    for s in doc['skins']: s['inverseBindMatrices']=at[s['inverseBindMatrices']]
    doc['accessors']=[doc['accessors'][k] for k in keep]
    kept=sorted({a['bufferView'] for a in doc['accessors']}|{i['bufferView'] for i in doc.get('images',[])}); vat={k:i for i,k in enumerate(kept)}
    for a in doc['accessors']+doc.get('images',[]): a['bufferView']=vat[a['bufferView']]
    views=[doc['bufferViews'][k] for k in kept]; buf=bytearray()
    for v in views:
        s=28+n+v.get('byteOffset',0); v['byteOffset']=len(buf); buf+=data[s:s+v['byteLength']]; buf+=bytes(-len(buf)%4)
    doc['bufferViews']=views; doc['buffers'][0]['byteLength']=len(buf)
    h=json.dumps(doc,separators=(',',':')).encode(); h+=b' '*(-len(h)%4)
    dst.write_bytes(struct.pack('<5I',0x46546c67,2,len(h)+len(buf)+28,len(h),0x4e4f534a)+h+struct.pack('<II',len(buf),0x004e4942)+buf)
    print(dst.name,dst.stat().st_size)
strip('rally_01/Khang_Rally.glb',root/'assets/khang.glb')
strip('rally_01/Minh_Rally.glb',root/'assets/minh.glb','rally_01/Khang_Rally.glb')
(root/'assets/grasp.json').write_bytes((root.parent/'court_04/grasp.json').read_bytes())
