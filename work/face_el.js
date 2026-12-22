(()=>{const q=qa,{game,user,S,T}=q,V=(x,y,z)=>new T.Vector3(x,y,z),out=[];q.setPilot(null);q.opt.follow=0;q.opt.stretch=false;S.paused=false;
let hit=null;const H=game.on.hit;game.on.hit=(i,h,tr)=>{H(i,h,tr);if(i===0&&!hit)hit={h,tr}};
for(const F of [1,-1])for(const z of [2.5,5.2])for(const [x,y,a] of [[.3,2.0,.25],[-.35,2.0,.25],[.3,2.1,-.02],[.5,1.2,.45],[-.4,1.2,.45],[.4,.7,.5],[-.4,.7,.5]])for(const f of [.25,.6,1]){
 game.reset(1);q.bot.serveAt=1e9;q.place();user.walk.pos.set(0,0,z);Object.assign(user.walk.sim,{x:0,z,vx:0,vz:0,ax:0,az:0});user.cancel();hit=null;const X=V(x,y,z-a);
 const aim=()=>{S.yaw=Math.PI;S.pitch=-.1;S.cx=S.cy=0;q.camera(1e-4);const e=q.cam.position,d=X.clone().sub(e);let a=Math.atan2(d.x,d.z)-Math.PI;a-=6.283185*Math.round(a/6.283185);S.yaw=Math.PI+Math.max(-.6,Math.min(.6,a));S.pitch=Math.max(-1.15,Math.min(1.1,Math.atan2(d.y,Math.hypot(d.x,d.z))));q.camera(1e-4);const s=X.clone().project(q.cam);if(s.z<1){S.cx=Math.max(-.72,Math.min(.72,s.x));S.cy=Math.max(-.74,Math.min(.74,s.y))}q.camera(1e-4)};
 game.state='rally';for(let i=0;i<30;i++){aim();q.step(1/60)}q.press(F);for(let t=0;t<f*.8;t+=1/60){aim();q.step(1/60)}
 // a shuttle that will be at X as the strings are
 const vy=y>1.6?-5.5:-3.2,vz=y>1.6?1.8:3,T0=user.strokeAt(f).time+.02;let P={x:X.x,y:X.y-vy*T0,z:X.z-vz*T0};game.state='rally';game.last=1;game.count=1;game.hitAt=game.t-1;game.fly(P,V(0,vy,vz),1);let g=0;while(!hit&&g++<60){aim();if(S.held&&g*(1/120)>=.02)q.letGo();q.step(1/120)}
 out.push(`${F>0?'trong':'ngoai'} z${z} x${x} y${y} truoc${a} luc${f}: `+(hit?`${hit.h.kind} ctr${Math.round(Math.hypot(hit.h.at.x,hit.h.at.y-.47)*1000)} ${Math.round(hit.h.out.length()*3.6)}km/h goc ${Math.round(Math.asin(hit.h.out.y/hit.h.out.length())*57.3)} (y ${hit.h.pos.y.toFixed(2)}) lech ${Math.round((user.t-user.meet)*1000)}ms -> ${hit.tr.end} ${hit.tr.p.x.toFixed(1)},${hit.tr.p.z.toFixed(1)}`:'HUT'));S.held=false;if(user.state==='wind')user.cancel()}
return out.join('\n')})()
