// monkey.js: a nervous hand at keys and mouse for jerkrun.js / bodyjump.js and the like (used in place of runner.js): changes direction all the time, turns the racket over while holding, swings at nothing, jumps; half of the time it does go for the shuttle. SEC seconds
(()=>{const q=qa,{S,user,game}=q,R=()=>Math.random(),pick=(a)=>a[Math.floor(R()*a.length)];q.setPilot(null);S.paused=false;let nk=0,nm=0,nb=0,tx=0,ty=0,rel=0,c={hit:0,swing:0,turns:0,jumps:0,keys:0},H=game.on.hit;game.on.hit=(i,h,tr)=>{H(i,h,tr);if(!i)c.hit++};
for(let t=0;t<SEC;t+=1/60){
 if(t>nk){const k=pick([[],[],['KeyD'],['KeyA'],['KeyW'],['KeyS'],['KeyD','KeyW'],['KeyD','KeyS'],['KeyA','KeyW'],['KeyA','KeyS']]);S.keys.clear();const pl=S.plan;if(pl&&R()<.6){const x=pl.at.x-user.pos.x,z=pl.at.z-user.pos.z;if(Math.abs(x)>.25)S.keys.add(x>0?'KeyD':'KeyA');if(Math.abs(z)>.25)S.keys.add(z>0?'KeyS':'KeyW')}else k.forEach(e=>S.keys.add(e));c.keys++;nk=t+(R()<.4?.05+R()*.12:.12+R()*.5)}
 if(t>nm){tx=(R()-.5)*1.8;ty=(R()-.5)*1.8;nm=t+.1+R()*.7}
 q.steer&&S.view>=4?q.mouse((R()-.5)*90,(R()-.5)*90):q.mouse(Math.max(-60,Math.min(60,(tx-S.cx)*120)),Math.max(-60,Math.min(60,-(ty-S.cy)*100)));
 if(S.held){if(R()<.012){q.press(-(S.face||1));c.turns++}if(t>rel){q.letGo();c.swing++;nb=t+.02+R()*.5}}else if(t>nb){if(q.press(pick([1,-1])))rel=t+(R()<.4?.02+R()*.12:.15+R()*1);else nb=t+.05}
 if(R()<.004){dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));c.jumps++;setTimeout(()=>0,0);SP_=t+.1}
 if(window.SP_&&t>SP_){dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}));SP_=0}
 q.step(1/60);q.camera(1/60)}
return JSON.stringify({...c,score:game.score})})()
