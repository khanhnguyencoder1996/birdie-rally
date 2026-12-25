import { game } from './page.mjs';
import { JOBS, script } from './jobs.mjs'; const j = JOBS.find((x) => x.id === 'late-1'), P = await game(process.argv[2], { seed: j.seed, level: j.level });
await P.ev(`(()=>{let n=0;const s=qa.step;qa.step=(d)=>{if(++n>700)throw Error('enough');return s(d)}})()`); try { await P.ev(script(j)); } catch (e) {}
console.log(await P.ev(`(()=>{const p=qa.user,A=p.actor;let out='';const D=p.db;let q=D.dives;if(!q){p.dives?.();q=D.dives}if(!q)return 'none yet';for(const K of q){const M=K.M,f=(i)=>[0,1,2].map(k=>K.own[i*3+k].toFixed(2)).join(','),sh=(i)=>[0,1,2].map(k=>K.sh[i*3+k].toFixed(2)).join(',');out+=K.t.name+' hit '+M.hit+' own-14 '+f(Math.max(0,M.hit-14))+' own-7 '+f(M.hit-7)+' own-3 '+f(M.hit-3)+' own '+f(M.hit)+' own+3 '+f(M.hit+3)+' sh '+sh(M.hit)+' hips-yaw '+(K.R(M.hit,2)*57.3).toFixed(0)+' beta '+(K.beta*57.3).toFixed(0)+'\\n'}return out})()`));
await P.end(); process.exit(0);
