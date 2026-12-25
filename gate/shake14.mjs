// node shake14.mjs <page> <job> <from> <to> <who> : the racket arm between two rules: where the hand is asked, chased, pushed to, step by step (chest's frame, cm from the shoulder)
import { JOBS, script } from './jobs.mjs'; import { game } from './page.mjs';
const [page, id, a, b, who = 0] = process.argv.slice(2), j = JOBS.find((x) => x.id === id), P = await game(page, { seed: j.seed, level: j.level });
await P.ev(`(()=>{window.TR=[];let n=0,cur=[];const A=[qa.user,qa.other][${who}].actor,on=()=>n+1>=${a}&&n+1<=${b},f=(v)=>v?[v.x,v.y,v.z].map(x=>(x*100).toFixed(1)).join(','):'-',hand=()=>f(A.seenArm().p)+' e '+f(A.seenArm().e);
for(const m of ['temper','keepSide','forearm','arrive','before','untangle','keep','fend'])if(typeof A[m]==='function'){const o=A[m];A[m]=function(...x){const q=on()?hand():0,r=o.apply(this,x);if(on())cur.push(m+' '+q+' -> '+hand()+(typeof r==='boolean'?' '+r:''));return r}}
const s=qa.step;qa.step=(d)=>{cur=[];const r=s(d);n++;if(n>=${a}&&n<=${b})TR.push(n+' v '+f(A.reinA?.p?.v)+' at '+f(A.reinA?.p?.at)+' final '+hand()+'\\n    '+cur.join('\\n    '));if(n>${b})throw Error('enough');return r}})()`);
try { await P.ev(script(j)); } catch (e) { }
console.log(JSON.parse(await P.ev('JSON.stringify(TR)')).join('\n')); await P.end(); process.exit(0);
