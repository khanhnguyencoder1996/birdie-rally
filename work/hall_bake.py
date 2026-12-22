"""Sports hall for Court 05, in game metres (y up, net on z = 0): geometry, lightmaps baked in Cycles.
blender -b -P work/hall_bake.py -- <samples> [size] [groups]   -> assets/hall.glb + work/lm_<group>.npy"""
import bpy, bmesh, sys, math, random, time
import numpy as np
from mathutils import Vector, Matrix
from pathlib import Path
A=sys.argv[sys.argv.index('--')+1:]; SPP=int(A[0]); SIZE=int(A[1]) if len(A)>1 else 2048; ONLY=A[2].split(',') if len(A)>2 else ['floor','shell','props']
root=Path(__file__).resolve().parent.parent; bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(4)
# average colours of what the game paints on: only the bounce light needs them
MAT=dict(wood=(.36,.245,.14),mat=(.035,.16,.10),line=(.8,.8,.76),oak=(.42,.26,.13),block=(.62,.62,.58),dark=(.035,.04,.045),steel=(.10,.12,.135),deck=(.42,.43,.43),glass=(.7,.8,.85),lamp=(.8,.8,.8),white=(.75,.75,.73),rubber=(.02,.02,.022),post=(.65,.66,.67),bench=(.47,.31,.16),door=(.085,.15,.19),chrome=(.5,.5,.5),red=(.42,.035,.03),bagA=(.03,.05,.09),bagB=(.30,.05,.04),towel=(.6,.62,.64),ban0=(.03,.13,.19),ban1=(.55,.10,.05),ban2=(.62,.55,.42),bottle=(.25,.45,.6),duct=(.45,.46,.47),screen=(.004,.004,.005),exit=(.02,.3,.12),card=(.5,.42,.3))
G={k:{} for k in ('floor','shell','props','lines')}; cur=['shell']
def quad(m,pts,uv): G[cur[0]].setdefault(m,[]).append((pts,uv))
def uvs(pts):
    a=(Vector(pts[1])-Vector(pts[0])).cross(Vector(pts[2])-Vector(pts[0])); n=[abs(v) for v in a]; k=n.index(max(n))
    return [((p[2],p[1]) if k==0 else (p[0],p[2]) if k==1 else (p[0],p[1])) for p in pts]
def box(m,x,y,z,w,h,d,ry=0,rz=0,rx=0,skip='',swap=False):
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(rx,4,'X'); w/=2;h/=2;d/=2
    F={'t':[(-w,h,d),(w,h,d),(w,h,-d),(-w,h,-d)],'b':[(-w,-h,-d),(w,-h,-d),(w,-h,d),(-w,-h,d)],'f':[(-w,-h,d),(w,-h,d),(w,h,d),(-w,h,d)],'k':[(w,-h,-d),(-w,-h,-d),(-w,h,-d),(w,h,-d)],'r':[(w,-h,d),(w,-h,-d),(w,h,-d),(w,h,d)],'l':[(-w,-h,-d),(-w,-h,d),(-w,h,d),(-w,h,-d)]}
    for k,f in F.items():
        if k in skip: continue
        loc=[tuple(p) for p in f]; u=uvs(loc); u=[(a+x+z,b+y) for a,b in u]
        if swap: u=[(b,a) for a,b in u]
        quad(m,[tuple(M@Vector(p)) for p in f],u)
def tube(m,a,b,r,n=12,cap=False):
    a=Vector(a);b=Vector(b);d=(b-a).normalized(); s=d.cross(Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))).normalized(); t=d.cross(s); L=(b-a).length
    P=lambda c,i:tuple(c+r*(math.cos(i*2*math.pi/n)*s+math.sin(i*2*math.pi/n)*t))
    for i in range(n): quad(m,[P(a,i),P(a,i+1),P(b,i+1),P(b,i)],[(i/n*6.28*r,0),((i+1)/n*6.28*r,0),((i+1)/n*6.28*r,L),(i/n*6.28*r,L)])
    if cap:
        for c,s_ in((a,-1),(b,1)):
            p=[P(c,i) for i in range(n)][::s_]
            for i in range(1,n-2,2): quad(m,[p[0],p[i],p[i+1],p[i+2]],[(0,0)]*4)
def bag(m,x,z,ry,L=.72):
    box(m,x,.15,z,L,.26,.3,ry); box(m,x,.3,z,L*.94,.05,.22,ry); box('white',x+math.sin(ry)*.153,.16,z+math.cos(ry)*.153,L*.5,.05,.004,ry); tube('dark',(x-.12,.31,z),(x,.4,z),.012,6); tube('dark',(x,.4,z),(x+.12,.31,z),.012,6)
HX,HZ=12,14
# ---- floor
cur[0]='floor'
for a,b,c,d_ in((-HX,-4.6,-HZ,HZ),(4.6,HX,-HZ,HZ),(-4.6,4.6,8.4,HZ),(-4.6,4.6,-HZ,-8.4)): quad('wood',[(a,0,d_),(b,0,d_),(b,0,c),(a,0,c)],[(a,d_),(b,d_),(b,c),(a,c)])
quad('mat',[(-4.6,.004,8.4),(4.6,.004,8.4),(4.6,.004,-8.4),(-4.6,.004,-8.4)],[(-4.6,8.4),(4.6,8.4),(4.6,-8.4),(-4.6,-8.4)])
cur[0]='lines'
def line(x0,x1,z0,z1): quad('line',[(x0,.0062,z1),(x1,.0062,z1),(x1,.0062,z0),(x0,.0062,z0)],[(x0,z1),(x1,z1),(x1,z0),(x0,z0)])
for s in(-1,1):
    for x in(2.59,3.05): a,b=sorted((s*x,s*(x-.04))); line(a,b,-6.7,6.7)
    for z in(1.98,5.94,6.7): a,b=sorted((s*z,s*(z-.04) if z>2 else s*(z+.04))); line(-3.05,3.05,a,b)
    a,b=sorted((s*1.98,s*6.7)); line(-.02,.02,a,b)
# ---- shell
cur[0]='shell'; FR=[-14+i*28/6 for i in range(7)]; EAVE,RIDGE=7.4,9.3; roof=lambda x:RIDGE-(RIDGE-EAVE)*abs(x)/HX
for s in(-1,1):
    X=s*HX
    for i in range(24):                                              # veneer panels, a shadow gap between
        z=-HZ+28/24*(i+.5); box('oak',X-s*.03,1.55,z,.05,2.78,28/24-.012,skip='b'+('r' if s>0 else 'l'))
    quad('dark',[(X,0,-HZ*s),(X,0,HZ*s),(X,3,HZ*s),(X,3,-HZ*s)],[(0,0)]*4)
    box('dark',X-s*.03,.08,0,.06,.16,28,skip='b'); box('oak',X-s*.06,2.98,0,.12,.05,28,swap=True)
    quad('block',[(X,3,-HZ*s),(X,3,HZ*s),(X,4.9,HZ*s),(X,4.9,-HZ*s)],[(-HZ*s,3),(HZ*s,3),(HZ*s,4.9),(-HZ*s,4.9)])
    quad('block',[(X,6.95,-HZ*s),(X,6.95,HZ*s),(X,7.5,HZ*s),(X,7.5,-HZ*s)],[(-HZ*s,7),(HZ*s,7),(HZ*s,7.5),(-HZ*s,7.5)])
    box('white',X-s*.05,4.9,0,.24,.06,28)
    for i in range(6):                                               # window bays
        z0,z1=FR[i]+.17,FR[i+1]-.17; n=4
        for k in range(n+1): box('steel',X,5.92,z0+(z1-z0)*k/n,.08,2.05,.055)
        for y in(4.96,6.2,6.92): box('steel',X,y,(z0+z1)/2,.08,.055,z1-z0)
        cur[0]='props'; quad('glass',[(X+s*.02,4.96,z0),(X+s*.02,4.96,z1),(X+s*.02,6.92,z1),(X+s*.02,6.92,z0)][::s],[(z0,0),(z1,0),(z1,2),(z0,2)][::s]); cur[0]='shell'
    Z=s*HZ
    for i in range(20):
        x=-HX+24/20*(i+.5)
        if abs(abs(x)-7.8)<1.3: continue
        box('oak',x,1.55,Z-s*.03,24/20-.012,2.78,.05,skip='b'+('f' if s>0 else 'k'))
    for a,b in((-9.6,9.6),): pass
    p=[(-HX,0,Z),(HX,0,Z),(HX,3,Z),(-HX,3,Z)]; quad('dark',p[::-s],[(0,0)]*4)
    for a,b in((-HX,-9),(-6.6,6.6),(9,HX)): box('dark',(a+b)/2,.08,Z-s*.03,b-a,.16,.06,skip='b')
    box('oak',0,2.98,Z-s*.06,24,.05,.12,swap=True)
    n=12
    for i in range(n):
        x0,x1=-HX+24*i/n,-HX+24*(i+1)/n; p=[(x0,3,Z),(x1,3,Z),(x1,roof(x1)+.1,Z),(x0,roof(x0)+.1,Z)]; quad('block',p[::-s],[(q[0],q[1]) for q in p][::-s])
for i in range(8):                                                   # roof sheets
    for s in(-1,1):
        z0,z1=-HZ+28*i/8,-HZ+28*(i+1)/8; p=[(0,RIDGE+.22,z0),(0,RIDGE+.22,z1),(s*HX,EAVE+.22,z1),(s*HX,EAVE+.22,z0)]; quad('deck',p[::-s],[(q[2],abs(q[0])) for q in p][::-s])
ang=math.atan2(RIDGE-EAVE,HX); RL=math.hypot(HX,RIDGE-EAVE)
for z in FR:
    zz=max(-HZ+.12,min(HZ-.12,z))
    for s in(-1,1):
        x=s*(HX-.16)
        for t in(-1,1): box('steel',x+t*.14,3.75,zz,.02,7.5,.2)
        box('steel',x,3.75,zz,.28,7.5,.014)
        for t,(o,w) in enumerate(((.0,.2),(-.36,.2))): box('steel',s*HX/2,(RIDGE+EAVE)/2+o,zz,RL,.02,w,rz=-s*ang)
        box('steel',s*HX/2,(RIDGE+EAVE)/2-.18,zz,RL,.36,.014,rz=-s*ang)
        box('steel',s*(HX-.75),EAVE-.42,zz,1.3,.3,.014,rz=s*.35)
for s in(-1,1):
    for k in range(8): x=s*(.3+k*1.62); box('steel',x,roof(x)+.11,0,.07,.18,28,rz=-s*ang)
    for b in(0,5):
        for a,c in((0,1),(1,0)): tube('steel',(s*(HX-.22),3.3,FR[b+a]),(s*(HX-.22),7.1,FR[b+c]),.014,6)
    # air duct
    x=s*9.7; n=20
    tube('duct',(x,6.75,-12.6),(x,6.75,12.6),.29,20,True)
    for k in range(18): tube('duct',(x,6.75,-12.4+k*1.46),(x,6.75,-12.36+k*1.46),.305,20)
    for k in range(10): z=-11.4+k*2.5; box('dark',x-s*.21,6.55,z,.02,.13,.7,rz=s*.75); tube('steel',(x,7.04,z),(x,roof(x),z),.008,5)
LAMPS=[(x,z) for x in(-4.15,4.15) for z in[-11.2+2.49*i for i in range(10)]]+[(x,z) for x in(-8.1,8.1) for z in(-10.5,-6.3,-2.1,2.1,6.3,10.5)]
for x,z in LAMPS:
    y=6.95; box('white',x,y,z,.30,.07,1.5); box('lamp',x,y-.045,z,.24,.02,1.42,skip='t')
    for d in(-.55,.55): tube('steel',(x,y+.03,z+d),(x,roof(x),z+d),.004,4)
# ---- furnishings
cur[0]='props'
for i in range(4):                                                   # bleachers on the right
    x=7.75+i*.86; h=.34+i*.42
    for a,b in((-9.6,-3.7),(-2.7,2.7),(3.7,9.6)):
        L=b-a; c=(a+b)/2; box('steel',x+.43,h-.02,c,.86,.04,L); box('dark',x+.01,h-.21,c,.02,.42 if i else .34,L,skip='b')
        box('bench',x+.52,h+.42,c,.3,.045,L,swap=True)
        for k in range(int(L/1.2)+1): z=a+.1+(L-.2)*k/int(L/1.2); box('steel',x+.52,h+.2,z,.05,.4,.05); box('steel',x+.52,h+.385,z,.24,.03,.05)
    for z in(-3.2,3.2): box('steel',x+.43,h-.02,z,.86,.04,1.0); box('dark',x+.01,h-.21,z,.02,.42 if i else .34,1.0); (box('steel',x-.15,h-.23,z,.3,.42,.9) if i else None)
for z in(-9.65,9.65):
    tube('post',(7.8,1.25,z),(11.2,2.95,z),.022,8); tube('post',(7.8,.0,z),(7.8,1.25,z),.022,8); tube('post',(9.5,.8,z),(9.5,2.1,z),.018,8)
for z in(-6.6,-3.9,3.9,6.6):                                          # players' benches on the left
    x=-7.4; box('bench',x-.09,.44,z,.16,.035,2.2,swap=True); box('bench',x+.09,.44,z,.16,.035,2.2,swap=True)
    for d in(-.9,.9): box('steel',x,.21,z+d,.34,.03,.04); box('steel',x-.15,.21,z+d,.035,.42,.04); box('steel',x+.15,.21,z+d,.035,.42,.04)
bag('bagA',-7.95,-6.2,1.45); bag('bagB',-7.9,-3.6,1.7); bag('bagA',-7.95,4.4,1.5); bag('bagB',-7.35,8.4,.3)
box('towel',-7.4,.475,-6.95,.3,.03,.42); box('towel',-7.22,.33,-6.95,.012,.28,.42); box('towel',-7.4,.475,3.4,.28,.04,.34,.2)
for x,z in((-7.4,-6.1),(-7.35,-3.2),(-7.45,4.5),(-7.1,-3.0),(-7.05,4.2)): y=.46 if x<-7.3 else 0; tube('bottle',(x,y,z),(x,y+.2,z),.034,12,True); tube('white',(x,y+.2,z),(x,y+.235,z),.018,10,True)
for k,(x,z) in enumerate(((-7.45,-4.4),(-7.4,7.1),(-6.95,-6.0))): tube('card',(x,.46 if k<2 else 0,z),(x,(.46 if k<2 else 0)+.4,z),.035,14,True)
for b in range(4):                                                   # wall bars
    z=-11.6+b*1.05; x=-HX+.13
    for d in(-.47,.47): box('bench',x,1.4,z+d,.1,2.6,.04)
    for k in range(14): tube('bench',(x+.05,.22+k*.17,z-.47),(x+.05,.22+k*.17,z+.47),.018,8)
for s in(-1,1):                                                      # ends: doors, exit signs, banners, hoop
    Z=s*HZ
    for dx in(-7.8,7.8):
        for y,w,h in((2.24,2.36,.1),): box('steel',dx,y,Z-s*.07,w,h,.16)
        for t in(-1,1):
            box('steel',dx+t*1.13,1.12,Z-s*.07,.1,2.24,.16); c=dx+t*.53; box('door',c,1.09,Z-s*.06,1.05,2.18,.07); box('screen',c,1.55,Z-s*.099,.34,.72,.006); box('chrome',c,1.02,Z-s*.14,.8,.035,.03)
            for u in(-.36,.36): box('chrome',c+u,1.02,Z-s*.115,.03,.05,.05)
        box('oak',dx,2.62,Z-s*.03,2.46,.62,.05); box('exit',dx,2.52,Z-s*.1,.42,.18,.05)
    for k,x in enumerate((-5.1,-3.6,3.6,5.1) if s<0 else (-4.5,4.5)): box(f'ban{k%3}',x,5.05,Z-s*.09,1.05,2.7,.012); tube('steel',(x-.6,6.42,Z-s*.09),(x+.6,6.42,Z-s*.09),.018,8); tube('steel',(x-.55,3.7,Z-s*.09),(x+.55,3.7,Z-s*.09),.014,8)
    if s>0:
        box('white',0,3.75,Z-s*1.0,1.8,1.05,.04); box('red',0,3.62,Z-s*1.024,.62,.03,.006); box('red',0,3.98,Z-s*1.024,.62,.03,.006)
        for t in(-1,1): box('red',t*.31,3.8,Z-s*1.024,.03,.39,.006); tube('steel',(t*.5,3.75,Z-s*.98),(t*.9,4.3,Z),.03,8); tube('steel',(t*.5,3.4,Z-s*.98),(t*.9,3.3,Z),.03,8)
        N=20
        for i in range(N): a,b=i/N*2*math.pi,(i+1)/N*2*math.pi; tube('red',(.23*math.cos(a),3.4,Z-1.32+.23*math.sin(a)),(.23*math.cos(b),3.4,Z-1.32+.23*math.sin(b)),.009,6)
    else:
        box('dark',0,4.55,Z+.12,3.3,1.25,.16); quad('screen',[(-1.58,3.99,Z+.202),(1.58,3.99,Z+.202),(1.58,5.11,Z+.202),(-1.58,5.11,Z+.202)],[(0,0),(1,0),(1,1),(0,1)])
# posts, umpire's chair, a mop and bucket by the door
for s in(-1,1):
    x=s*3.09; tube('post',(x,0,0),(x,1.55,0),.021,16,True); box('dark',x+s*.24,.05,0,.62,.1,.36); box('red',x+s*.24,.105,0,.5,.012,.26); tube('dark',(x+s*.42,.1,0),(x+s*.02,.62,0),.014,8); box('dark',x+s*.03,1.12,0,.05,.12,.05); tube('dark',(x,1.55,0),(x,1.575,0),.03,12,True)
cx,cz=4.25,0
for a in(-1,1):
    for b in(-1,1): tube('post',(cx+a*.34+.05,0,cz+b*.33),(cx+a*.2+.05,1.52,cz+b*.24),.02,10)
    tube('post',(cx+.05-.34*.55-.2*.45,.7,cz+a*.29),(cx+.05+.34*.55+.2*.45,.7,cz+a*.29),.014,8); tube('post',(cx+.25,1.5,cz+a*.24),(cx+.32,2.15,cz+a*.22),.018,10); tube('post',(cx-.12,1.78,cz+a*.26),(cx+.28,1.78,cz+a*.25),.016,8)
for k in range(4): y=.33+k*.32; w=.32-.02*k; box('dark',cx-.31+k*.03+.02,y,cz,.1,.025,w*1.7)
box('bagA',cx+.06,1.55,cz,.44,.07,.48); box('bagA',cx+.3,1.95,cz,.05,.4,.46,rz=-.1); box('white',cx-.2,1.86,cz,.3,.02,.52)
for (x,z) in((10.9,12.9),): tube('ban1',(x,0,z),(x,.3,z),.16,18); tube('bench',(x+.1,.1,z),(x+.55,1.45,z+.5),.014,8)
# ---- meshes
def make(name,data):
    me=bpy.data.meshes.new(name); V=[];F=[];mi=[];U=[]; mats=sorted(data)
    for k,m in enumerate(mats):
        for pts,uv in data[m]: F.append(tuple(range(len(V),len(V)+4))); V+= [(p[0],-p[2],p[1]) for p in pts]; mi.append(k); U+=uv
    me.from_pydata(V,[],F); me.validate(); me.materials.clear()
    for m in mats: me.materials.append(M[m])
    me.polygons.foreach_set('material_index',mi); l=me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',np.array(U,dtype='f').ravel()); me.uv_layers.new(name='Light'); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
M={}
for k,c in MAT.items():
    m=bpy.data.materials.new(k); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=.6; b.inputs['Specular IOR Level'].default_value=.2
    if k=='lamp': b.inputs['Emission Color'].default_value=(1,.95,.87,1); b.inputs['Emission Strength'].default_value=6
    if k=='exit': b.inputs['Emission Color'].default_value=(.1,1,.45,1); b.inputs['Emission Strength'].default_value=1.5
    M[k]=m
O={g:make(g,d) for g,d in G.items()}
print('QUADS',{g:sum(len(v) for v in d.values()) for g,d in G.items()},flush=True)
for g,o in O.items():
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; me=o.data; me.uv_layers.active_index=1; me.uv_layers['Light'].active_render=False
    if g in('floor','lines'):
        l=me.uv_layers['Light'].data
        for lp in me.loops: p=me.vertices[lp.vertex_index].co; l[lp.index].uv=((p.x+HX)/(2*HX),(p.y+HZ)/(2*HZ))
    else:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.lightmap_pack(PREF_CONTEXT='ALL_FACES',PREF_PACK_IN_ONE=True,PREF_NEW_UVLAYER=False,PREF_BOX_DIV=24,PREF_MARGIN_DIV=.08); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.export_scene.gltf(filepath=str(root/'assets/hall.glb'),export_format='GLB',export_yup=True,export_materials='EXPORT',export_animations=False,export_normals=True,export_apply=False)
# ---- light
O['lines'].hide_render=True
sc=bpy.context.scene; sc.render.engine='CYCLES'
try:
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='CUDA'; p.get_devices(); [setattr(d,'use',d.type=='CUDA') for d in p.devices]; sc.cycles.device='GPU'
except Exception as e: print('CPU',e)
gl=M['glass'].node_tree; gl.nodes.clear(); out=gl.nodes.new('ShaderNodeOutputMaterial'); tr=gl.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(.82,.88,.9,1); gl.links.new(tr.outputs[0],out.inputs[0])
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.78,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=2.2
sun=bpy.data.lights.new('sun','SUN'); sun.energy=9; sun.angle=.012; sun.color=(1,.80,.56); so=bpy.data.objects.new('sun',sun); bpy.context.collection.objects.link(so); d=Vector((1,.33,-.52)).normalized(); so.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
for x,z in LAMPS:
    l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=.24; l.size_y=1.42; l.energy=62 if abs(x)<5 else 40; l.color=(1,.95,.87); o=bpy.data.objects.new('l',l); o.location=(x,-z,6.88); bpy.context.collection.objects.link(o)
c=sc.cycles; c.samples=SPP; c.max_bounces=7; c.diffuse_bounces=6; c.use_adaptive_sampling=False; c.sample_clamp_indirect=6; c.caustics_reflective=c.caustics_refractive=False; sc.render.bake.margin=6; sc.render.bake.use_clear=True
b=sc.render.bake; b.use_pass_direct=b.use_pass_indirect=True; b.use_pass_color=False
for g in ONLY:
    t=time.time(); S=SIZE; im=bpy.data.images.new('lm_'+g,S,S,float_buffer=True,alpha=False); im.colorspace_settings.name='Non-Color'; o=O[g]
    for m in o.data.materials:
        n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=im; n.name='BAKE'; m.node_tree.nodes.active=n
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='DIFFUSE',uv_layer='Light')
    a=np.empty(S*S*4,dtype='f'); im.pixels.foreach_get(a); a=a.reshape(S,S,4)[:,:,:3]; np.save(root/f'work/lm_{g}.npy',a.astype('f2')); print('BAKED',g,round(time.time()-t),'s mean',a.mean(),'p99',np.percentile(a,99),flush=True)
    for m in o.data.materials:
        n=m.node_tree.nodes.get('BAKE'); n and m.node_tree.nodes.remove(n)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'work/hall.blend'))
