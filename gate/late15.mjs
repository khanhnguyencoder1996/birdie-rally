// node late15.mjs <page> <job> : every hit: how long after the click, when the racket was to be there, how far the strings then were
import { JOBS, script } from './jobs.mjs'; import { game } from './page.mjs';
const [page, id] = process.argv.slice(2), j = JOBS.find((x) => x.id === id), P = await game(page, { seed: j.seed, level: j.level });
await P.ev(`(()=>{window.TR=[];let n=0;const s=qa.step;let G=null;qa.step=(d)=>{const g=qa.game;if(!G){G=g.on.hit;}const r=s(d);n++;return r};window.HOOK=()=>{const g=qa.game,H=g.on.hit;g.on.hit=(i,h,t)=>{const p=[qa.user,qa.other][i];TR.push([n,i,p.state,'t '+p.t.toFixed(3),'meet '+(+p.meet).toFixed(3),'far '+(p.ld?.far??-1).toFixed(2),'gap '+(p.ld?.gap??-1).toFixed(2),'off '+(p.actor.report.off9??-1).toFixed(3),'gt '+(g.t).toFixed(3),h.kind,p.walk.action?.take?.name||p.dv?.K?.t?.name].join(' '));H(i,h,t)}}})()`);
try { await P.ev('HOOK(),0'); await P.ev(script(j)); } catch (e) { console.log(String(e).slice(0, 200)); }
console.log(JSON.parse(await P.ev('JSON.stringify(TR)')).join('\n')); await P.end(); process.exit(0);
