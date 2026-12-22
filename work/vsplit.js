(()=>{const {game,user,other,step,bot}=qa;qa.setPilot('hard');game.reset(0);qa.place();const H=game.on.hit,rows=[];const last=new Map();
const snap=(p)=>({n:p.neck?.clone(),P:p.P.clone(),t:p.clock,b:[p.pos.x,p.pos.z]});
game.on.hit=(i,h,tr)=>{H(i,h,tr);const p=i?other:user,w=p.want;if(!w)return;const a=last.get(p),dt=Math.max(1e-3,p.clock-a.t),s=p.shape,ang=p.angle??0;
const dP=p.P.clone().sub(a.P).multiplyScalar(1/dt).dot(w.n),dN=p.neck?p.neck.clone().sub(a.n).multiplyScalar(1/dt).dot(w.n):0;
rows.push([+(h.vel.dot(w.n)-w.v).toFixed(2),+dP.toFixed(2),+dN.toFixed(2),+(p.actor.report.reach*100).toFixed(0),+w.v.toFixed(1),+(s.v??0).toFixed(1),+((p.t-p.meet)*1000).toFixed(0),(i?bot:qa.pilot).lastShot,p.side,+s.w.toFixed(0),+s.arc.toFixed(2)])};
for(let t=0;t<110;t+=1/60){for(const p of [user,other])last.set(p,snap(p));step(1/60)}return JSON.stringify(rows)})()
