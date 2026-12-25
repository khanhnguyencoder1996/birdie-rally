// node foot14.mjs <page> <job> <from> <to> <who> <foot> : a foot picture by picture: where it is, whether it stands, its helpers
import { JOBS, script } from './jobs.mjs'; import { game } from './page.mjs';
const [page, id, a, b, who = 0, k = 0] = process.argv.slice(2), j = JOBS.find((x) => x.id === id), P = await game(page, { seed: j.seed, level: j.level });
await P.ev(`(()=>{window.TR=[];let n=0;const p=[qa.user,qa.other][${who}],A=p.actor,w=p.walk,f=(v)=>v?[v.x,v.y,v.z].map(x=>(x*100).toFixed(1)).join(','):'-';
const s=qa.step;qa.step=(d)=>{const r=s(d);n++;if(n>=${a}&&n<=${b}){const L=A.lock[${k}],N=${k}?'Right':'Left',H=A.X[A.i[N+'Leg']],F=A.X[A.i[N+'Foot']],K=A.X[A.i[N+'Shin']||A.i[N+'LowerLeg']],T=A.X[A.i[N+'ToeBase']],q=A.W[A.i[N+'Foot']];TR.push(n+' '+p.state+' '+(w.action?(w.action.take||w.action.K?.take)?.name:w.db.takes[w.db.takeOf[Math.floor(w.f)]]?.name)+' '+(L.on?'ON':L.step?'step':'air')+' ankle '+f(F)+' knee '+f(K)+' toe '+f(T)+' | sh '+((L.sh||0)*100).toFixed(1)+' off '+f(L.off)+' roll '+(L.roll||0).toFixed(2)+' kn '+(L.kn||0).toFixed(2)+' y '+(L.yy*100).toFixed(1)+' beh '+(A.beh9?.[${k}]||0).toFixed(2)+' tw '+(L.tw||0).toFixed(2))}if(n>${b})throw Error('enough');return r}})()`);
try { await P.ev(script(j)); } catch (e) { }
console.log(JSON.parse(await P.ev('JSON.stringify(TR)')).join('\n')); await P.end(); process.exit(0);
