// node who17.mjs <page> <job> <who> <Right|Left> <from> <to> : which rule turns an arm's bones, picture by picture (degrees each rule adds: upper arm / forearm / hand)
import { JOBS, script } from './jobs.mjs'; import { game } from './page.mjs';
const [page, id, who, sd, a, b] = process.argv.slice(2), j = JOBS.find((x) => x.id === id), P = await game(page, { seed: j.seed, level: j.level });
await P.ev(`(()=>{window.TR=[];let n=0,cur=[];const A=[qa.user,qa.other][${who}].actor,I=['Arm','ForeArm','Hand'].map(k=>A.i['${sd}'+k]),on=()=>n+1>=${a}&&n+1<=${b},snap=()=>I.map(k=>A.W[k].clone()),d=(p,q)=>I.map((_,k)=>(2*Math.acos(Math.min(1,Math.abs(p[k].dot(q[k]))))*57.3).toFixed(0)).join('/');let end=null;
for(const m of ['even','swivel','temper','keepSide','temperL','heels','human','forearm','keepLeft','loose','slack9','still9','tipOver','skim','cocks','bears','spin9','hold']){const o=A[m];if(typeof o!=='function')continue;A[m]=function(...x){const p=on()?snap():0,r=o.apply(this,x);if(p){const t=d(p,snap());if(t!=='0/0/0')cur.push(m+' '+t)}return r}}
for(const [N,L] of [['life',['face','after','clear','graze','before']]])for(const m of L){const o=A[N]?.[m];if(typeof o!=='function')continue;A[N][m]=function(...x){const p=on()?snap():0,r=o.apply(this,x);if(p){const t=d(p,snap());if(t!=='0/0/0')cur.push('life.'+m+' '+t)}return r}}
const s=qa.step;qa.step=(dt)=>{cur=[];const r=s(dt);n++;if(n>=${a}-1&&n<=${b}){const e=snap();if(end&&n>=${a})TR.push(n+' seen turn '+d(end,e)+' | '+cur.join(', '));end=e}if(n>${b})throw Error('enough');return r}})()`);
try { await P.ev(script(j)); } catch (e) { }
console.log(JSON.parse(await P.ev('JSON.stringify(TR)')).join('\n')); await P.end(); process.exit(0);
