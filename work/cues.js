(async()=>{ // every sound a novice's game sets off, with its time in the game: counts a minute, and the loudest crowding
const q=qa,{S,user,game,bot,T}=q;let sd=SEED;Math.random=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};q.setPilot(null);S.paused=false;game.reset(1);q.place();const L=[];window.__cue=(k,o)=>L.push([+(CLK).toFixed(3),k,o]);let CLK=0,done=null,cur=null;const v=new T.Vector3();
for(let t=0;t<SEC;t+=1/60){CLK=t;if(game.state==='serve'&&game.server===0&&game.bird.mode==='hand'&&game.t-game.since>1.6){if(!S.held&&user.state==='ready')q.press(1);else if(S.held&&user.hold>.5)q.letGo()}
const m=q.meeting();S.keys.clear();if(game.flying&&game.last===1&&game.bird.tr!==done){const b=game.now();if(OLD){const X=m?m.p:game.bird.tr.p,dx=X.x-.4-user.pos.x,dz=X.z+.4-user.pos.z;if(dx>.25)S.keys.add('KeyD');if(dx<-.25)S.keys.add('KeyA');if(dz>.25)S.keys.add('KeyS');if(dz<-.25)S.keys.add('KeyW')}
v.set(b.x,b.y,b.z).project(q.cam);if(v.z<1)q.mouse(Math.max(-14,Math.min(14,(v.x-S.cx)*42)),Math.max(-14,Math.min(14,-(v.y-S.cy)*34)));if(!S.held&&m&&m.t<.7&&user.state==='ready')q.press(user.suits(v.set(m.p.x,m.p.y,m.p.z).clone()));if(S.held&&m&&m.t<.2){q.letGo();done=game.bird.tr}}
q.step(1/60);q.camera(1/60)}
const c={};for(const [,k] of L)c[k]=(c[k]||0)+1;for(const k in c)c[k]=+(c[k]*60/SEC).toFixed(0);let mx=0;for(let i=0,j=0;i<L.length;i++){while(L[i][0]-L[j][0]>1)j++;mx=Math.max(mx,i-j+1)}
const near={};for(let i=0;i<L.length;i++)for(let j=i-1;j>=0&&L[i][0]-L[j][0]<.09;j--)if(L[i][1]===L[j][1]&&L[i][2].dist===L[j][2].dist)near[L[i][1]]=(near[L[i][1]]||0)+1;
return OUT?JSON.stringify(L):'moi phut '+JSON.stringify(c)+' | nhieu nhat trong 1 giay '+mx+' | trung nhau <90ms '+JSON.stringify(near)})()
