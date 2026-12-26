// node raw17.mjs <page> <job> <who> <from> <to> : the racket arm before any rule touched it: from the walker, after the reach, as seen
import { JOBS, script } from './jobs.mjs'; import { game } from './page.mjs';
const [page, id, who, a, b] = process.argv.slice(2), j = JOBS.find((x) => x.id === id), P = await game(page, { seed: j.seed, level: j.level });
await P.ev(`(()=>{window.TR=[];let n=0;const s=qa.step,p=[qa.user,qa.other][${who}],A=p.actor,I=A.i,f=(v)=>v.map(x=>(x*100).toFixed(0)).join(',');const arm=()=>{const s=A.seenArm();return 'e '+f(s.e.toArray())+' h '+f(s.p.toArray())};let W=null,N=null;const nu=A.nudge;A.nudge=function(d){W=arm();const r=nu.call(this,d);N=arm()+' d '+f(d.toArray());return r};
const ev=A.even;let EV=null;A.even=function(...x){EV=arm();return ev.apply(this,x)};
qa.step=(d)=>{W=N=EV=null;const r=s(d);n++;if(n>=${a}&&n<=${b}){const o=['RightArm','RightForeArm','RightHand'].map(k=>(p.walk.off[I[k]].length()*57).toFixed(0)).join('/');TR.push([n,p.state,p.walk.action?.take?.name||'-','f '+(p.walk.f-(p.walk.action?.take?.start||0)).toFixed(1),'late '+(p.walk.late||0).toFixed(1),'off '+o,'nat '+(p.nat??-1),'walker '+W,'reach '+N,'before even '+EV,'seen '+arm()].join(' | '))}return r}})()`);
try { await P.ev(script(j)); } catch (e) { console.log(String(e).slice(0, 200)); }
console.log(JSON.parse(await P.ev('JSON.stringify(TR)')).join('\n')); await P.end(); process.exit(0);
