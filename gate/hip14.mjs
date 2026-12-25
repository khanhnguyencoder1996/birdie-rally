// node hip14.mjs <page> <job> <from> <to> [who] : what the height of the hips is made of, step by step
import { JOBS, script } from './jobs.mjs'; import { game } from './page.mjs';
const [page, id, a, b, who = 0] = process.argv.slice(2), j = JOBS.find((x) => x.id === id), P = await game(page, { seed: j.seed, level: j.level });
await P.ev(`(()=>{window.TR=[];let n=0;const s=qa.step;qa.step=(d)=>{const r=s(d);n++;if(n>=${a}&&n<=${b}){const p=${who}?qa.other:qa.user,w=p.walk,A=w.action,h=p.actor.heavy||{};TR.push([n,p.state,(A?A.kind:'')+' f'+w.f.toFixed(1),'take '+w.hips.y.toFixed(3),'shift '+(p.shift?.y??0).toFixed(3),'heavy y '+(h.y??0).toFixed(3)+' T '+(h.T??0).toFixed(3)+' v '+(h.v??0).toFixed(2)+' fl '+h.fl,'seen '+p.actor.X[0].y.toFixed(3),'air '+(p.body.air||0).toFixed(2)+' airV '+(p.airV||0).toFixed(2),'soars '+(p.soars?.()?1:0)].join(' | '))}if(n>${b})throw Error('enough');return r}})()`);
try { await P.ev(script(j)); } catch (e) { }
console.log(JSON.parse(await P.ev('JSON.stringify(TR)')).join('\n')); await P.end(); process.exit(0);
