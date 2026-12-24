// What goes through what: forearms, hands and the racket against trunk, head, neck, arms and legs, both players, every frame at 60 a second.
// const SEC, SEEDN, LVL, HUMAN(0|1) ; bash through.sh "<seeds>" [page]
// Trunk and head are sections measured on the skinned meshes; a point is taken back to the bind pose by its bone and compared there.
(()=>{const q=qa,{game,user,other,T}=q;let s=SEEDN*7919+13;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647};
if(!HUMAN){q.setPilot(LVL);q.bot.lv=q.pilot.lv}game.reset(1);q.place();const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const SEC_=[[.85,.155,-.098,.13],[1,.166,-.098,.138],[1.1,.155,-.112,.134],[1.2,.158,-.115,.138],[1.35,.164,-.113,.134],[1.42,.155,-.1,.115],[1.46,.13,-.08,.085],[1.5,.09,-.06,.065]];
const sect=(y)=>{let i=0;while(i<SEC_.length-2&&SEC_[i+1][0]<y)i++;const a=SEC_[i],b=SEC_[i+1],u=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])));return a.map((v,k)=>v+(b[k]-v)*u)};
const rig=(p)=>{const a=p.actor;let sk;a.model.traverse(o=>{if(o.isSkinnedMesh&&/___Skin|Skin$/.test(o.name)&&!sk)sk=o.skeleton});const B={};sk.bones.forEach((b,i)=>{B[b.name]={b,m:sk.boneInverses[i].clone().invert()}});return{p,a,B,k:p===user?q.opt.head:1}};
const R=[user,other].map(rig),w=V(),m=new T.Matrix4();
const seg=(p,a,b)=>{const d=b.clone().sub(a),t=Math.max(0,Math.min(1,p.clone().sub(a).dot(d)/d.lengthSq()));return{d:p.distanceTo(a.clone().addScaledVector(d,t)),t}};
const N={},top=[];let frames=0;const bad=[0,0],cells={};
function look(o,t){const{p,a,B}=o,X=a.X,i=a.i,W=a.W,inv={};for(const n of['Hips','Spine2','Chest','Head'])inv[n]=B[n].m.clone().multiply(m.copy(B[n].b.matrixWorld).invert());
 const trunk=(P)=>{let best=9;for(const[n,lo,hi]of[['Hips',.84,1.08],['Spine2',1.04,1.24],['Chest',1.18,1.5]]){w.copy(P).applyMatrix4(inv[n]);if(w.y<lo||w.y>hi)continue;const[,hx,z0,z1]=sect(w.y),z=w.z-(z0+z1)/2,x=w.x,e=Math.hypot(x/hx,z/((z1-z0)/2)),l=Math.hypot(x,z),d=e<1e-3?-hx:l*(1-1/e);best=Math.min(best,d)}return best};
 const head=(P)=>{w.copy(P).applyMatrix4(inv.Head);const x=(w.x+.002)/.086,y=(w.y-1.665)/.125,z=(w.z-.03)/.108,e=Math.hypot(x,y,z);return e<1e-3?-.1:Math.hypot(w.x,w.y-1.665,w.z-.03)*(1-1/e)};
 const J=(n)=>X[i[n]],hand=(n)=>V(0,.085,0).applyQuaternion(W[i[n]]).add(J(n)),lh=hand('LeftHand'),rh=hand('RightHand');
 const caps={neck:[J('Neck1'),J('Head'),.052],lUp:[J('LeftArm'),J('LeftForeArm'),.045],lFore:[J('LeftForeArm'),J('LeftHand'),.032],lHand:[J('LeftHand'),lh,.03],thighL:[J('LeftLeg'),J('LeftShin'),.075],thighR:[J('RightLeg'),J('RightShin'),.075],shinL:[J('LeftShin'),J('LeftFoot'),.045],shinR:[J('RightShin'),J('RightFoot'),.045],rUp:[J('RightArm'),J('RightForeArm'),.045],rFore:[J('RightForeArm'),J('RightHand'),.032]};
 const g=a.clubP.clone().applyQuaternion(W[i.RightHand]).add(J('RightHand')),cq=W[i.RightHand].clone().multiply(a.clubQ),K=(x,y)=>V(x,y,0).applyQuaternion(cq).add(g);
 const line=(A,C,r0,r1,n,from=0)=>Array.from({length:n},(_,k)=>{const u=from+(1-from)*k/(n-1);return[A.clone().lerp(C,u),r0+(r1-r0)*u]});
 const club=[...[-.06,0,.06,.11,.16,.21,.26,.3].map(y=>[K(0,y),y<.1?.013:.004])];for(let k=0;k<20;k++){const f=k/20*2*Math.PI;for(const r of[1,.5])club.push([K(Math.cos(f)*.098*o.k*r,.47+Math.sin(f)*.135*o.k*r),.005])}
 const A={rFore:line(J('RightForeArm'),J('RightHand'),.04,.027,7,.12),rHand:line(J('RightHand'),rh,.03,.032,3),lFore:line(J('LeftForeArm'),J('LeftHand'),.04,.027,7,.12),lHand:line(J('LeftHand'),rh===0?lh:lh,.03,.03,3),racket:club};
 let any=0;const put=(x,y,d,tol)=>{if(d>-tol)return;any=1;const k=(p===user?'U ':'O ')+x+'>'+y,n=N[k]||={n:0,max:0,st:{}};n.n++;n.max=Math.max(n.max,-d);const act=p.walk.action,c=(act?act.kind==='stroke'?act.K.cat+(act.serve?'*':''):act.take.tag==='act'?act.take.kind:act.kind:'-'+(q.db.takes[q.db.takeOf[Math.floor(p.walk.f)]]?.name||''))+'/'+p.state;n.st[c]=(n.st[c]||0)+1;top.push([-d,t,k,c])};
 const VS={rFore:['neck','lUp','lFore','lHand','thighL','thighR'],rHand:['neck','lUp','lFore','lHand','thighL','thighR'],lFore:['neck','thighL','thighR'],lHand:['neck','rUp','thighL','thighR'],racket:['neck','lUp','lFore','lHand','thighL','thighR','shinL','shinR','rUp','rFore']};
 for(const[n,pts]of Object.entries(A)){const tol=n==='racket'?.004:.015;let dt=9,dh=9;for(const[P,r]of pts){dt=Math.min(dt,trunk(P)-r);dh=Math.min(dh,head(P)-r)}put(n,'trunk',dt,tol);put(n,'head',dh,tol);
  for(const c of VS[n]){const[C,D,r1]=caps[c];let d=9;pts.forEach(([P,r],k)=>{if(n==='racket'&&/^r/.test(c)&&k<3)return;d=Math.min(d,seg(P,C,D).d-r-r1)});put(n,c,d,tol)}}
 if(any)bad[p===user?0:1]++}
for(let t=0;t<SEC;t+=1/60){if(HUMAN)hand_(t);q.step(1/60);if(HUMAN)q.camera(1/60);frames++;for(const o of R)look(o,t)}
top.sort((a,b)=>b[0]-a[0]);const seen=new Set(),L=top.filter(r=>{const k=r[2]+Math.round(r[1]);if(seen.has(k))return 0;seen.add(k);return 1}).slice(0,TOP);
return JSON.stringify({frames,bad,N,L:L.map(r=>[+(r[0]*100).toFixed(1),+r[1].toFixed(2),r[2],r[3]])});
function hand_(){}})()
