"""Footwork takes for free movement: the root paths come from the same controller the game runs."""
import json, math, random, sys
FPS=30
def controller(plan, seconds, turn=None):
    """plan: [(t, vx, vz)], turn: [(t, heading)]; critically damped velocity, like the game's."""
    x=z=vx=vz=ax=az=h=hv=0.0; rows=[]; sub=8; dt=1/FPS/sub
    y=2/0.17; yh=2/0.16
    for f in range(int(seconds*FPS)):
        rows.append([round(x,4),round(z,4),round(h,4)])
        t=f/FPS
        gx,gz=[(a,b) for s,a,b in plan if s<=t][-1]
        gh=[b for s,b in (turn or [(0,0)]) if s<=t][-1]
        for _ in range(sub):
            ax+=((gx-vx)*y*y-2*y*ax)*dt; az+=((gz-vz)*y*y-2*y*az)*dt
            vx+=ax*dt; vz+=az*dt; x+=vx*dt; z+=vz*dt
            a=(gh-h)*yh*yh-2*yh*hv; hv+=a*dt; h+=hv*dt
    return rows
jobs=[]
base="A badminton player in a low athletic ready stance with bent knees "
def add(name,text,path,samples=1,seed=0,**k):
    jobs.append(dict(name=name,texts=[text],durations=[len(path)/FPS],seed=seed,samples=samples,path=path,**k))
R=random.Random(5)
D8=[(math.sin(k*math.pi/4),math.cos(k*math.pi/4)) for k in range(8)]
def wander(seed,lo,hi,speed,dirs,rest):
    r=random.Random(seed); t=.6; plan=[(0,0,0)]; px=pz=0
    while t<8.6:
        best=None
        for _ in range(12):
            d=r.choice(dirs); s=r.uniform(*speed); T=r.uniform(lo,hi)
            nx,nz=px+d[0]*s*T,pz+d[1]*s*T
            if best is None or math.hypot(nx,nz)<best[0]: best=(math.hypot(nx,nz),d,s,T,nx,nz)
            if math.hypot(nx,nz)<2.2: break
        _,d,s,T,px,pz=best
        plan.append((t,d[0]*s,d[1]*s)); t+=T
        if r.random()<rest:
            plan.append((t,0,0)); t+=r.uniform(.35,.9)
    plan.append((min(t,8.9),0,0))
    return sorted(plan)
quick=base+"moves quickly around the court with fast light shuffling steps, always facing forward, and stops in the ready stance."
for i in range(7): add(f"free_{i}",quick,controller(wander(100+i,.35,.9,(2.2,3.3),D8,.55),9),seed=300+i)
slow=base+"adjusts position with small quick steps, always facing forward."
for i in range(3): add(f"small_{i}",slow,controller(wander(200+i,.3,.8,(.7,1.7),D8,.5),9),seed=320+i)
side=base+"shuffles quickly sideways from side to side, always facing forward."
for i in range(3): add(f"side_{i}",side,controller(wander(230+i,.4,1.1,(1.8,3.3),[D8[2],D8[6]],.4),9),seed=330+i)
fb=base+"runs forward and backpedals quickly, always facing forward."
for i in range(3): add(f"fore_{i}",fb,controller(wander(260+i,.45,1.0,(2,3.3),[D8[0],D8[4],D8[1],D8[7],D8[3],D8[5]],.4),9),seed=340+i)
for i in range(5):
    r=random.Random(400+i); t=.7; plan=[(0,0,0)]; turn=[(0,0)]; s=1 if i%2 else -1
    while t<7.4:
        T=r.uniform(.6,.95); v=r.uniform(1.6,3); dx=r.uniform(-.8,.8); T2=r.uniform(.45,.7)
        plan+=[(t,dx*v*.7,-v),(t+T,0,0),(t+T+T2,-dx*v*.6,v*.95),(t+2*T+T2,0,0)]
        a=r.uniform(.9,1.35)*(-1 if i<3 else 1); turn+=[(t+.05,a),(t+T+T2-.15,0)]
        t+=2*T+T2+r.uniform(.4,.7)
    add(f"turn_{i}",base+("turns sideways to the right" if i<3 else "turns to the left")+" and backpedals quickly, plants the back foot, then turns to face forward and runs back to the middle.",controller(plan,9,turn),seed=350+i)
for i in range(2): add(f"bounce_{i}",base+"bounces lightly on the balls of both feet on the spot, ready to move.",controller([(0,0,0)],8),seed=360+i)
# lunges: out, plant, push back
for deg in (0,35,75,-35,-75,-110,110):
    a=math.radians(deg); L=1.15; rows=[]
    for f in range(int(2.6*FPS)):
        t=f/FPS
        e=lambda u:(lambda c:c*c*c*(c*(6*c-15)+10))(min(1,max(0,u)))
        k=e((t-.25)/.55)-e((t-1.15)/.85)
        rows.append([round(math.sin(a)*L*k,4),round(math.cos(a)*L*k,4),0])
    where={0:"straight ahead",35:"diagonally forward to the left",75:"to the left side",-35:"diagonally forward to the right",-75:"to the right side",-110:"to the right side",110:"to the left side"}[deg]
    add(f"lunge_{'l' if deg>0 else 'r' if deg<0 else 'c'}{abs(deg)}",f"A badminton player makes one deep fast lunge {where} with the right leg, reaching out low with the right hand, then pushes back and returns to the ready stance.",rows,samples=3,seed=500+deg,heading=True)
J=[]
def plain(name,text,sec,samples,seed): jobs.append(dict(name=name,texts=[text],durations=[sec],seed=seed,samples=samples))
plain("jump","An athlete standing in a ready stance jumps straight up and hits an overhead smash with the right hand like a volleyball spike, then lands on both feet in a ready stance.",2.6,4,701)
plain("over","A person turns sideways, raises the left arm, throws the right arm overhead forward like a tennis serve, and steps forward with the right foot into a ready stance.",2.6,4,702)
plain("hitover","A badminton player in a ready stance turns to the side, swings the right arm overhead to hit a high smash, and returns to the ready stance.",2.6,4,703)
json.dump(jobs,open(sys.argv[1],'w'))
print(len(jobs),sum(j['samples'] for j in jobs))
