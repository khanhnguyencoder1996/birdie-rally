// look.mjs : pictures of what the gate complains about. Needs the graphics card: call it through the lock.
// --cpu: drawn without the graphics card (no lock needed, about a minute)
// node gate/look.mjs <page> <out.jpg> --take bu_s2:86,90,93,97 [--at RightFoot] [--d 1.4]        frames of a take, a row each from behind his right and from the front
// node gate/look.mjs <page> <out.jpg> --job late-1:3752 [--who 1] [--at RightHand]               a moment of a job of the gate, 5 steps before to 5 after
import { writeFileSync, readFileSync } from 'node:fs'; import { game, HERE, endAll } from './page.mjs'; import { JOBS, script } from './jobs.mjs';
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf(k); return i < 0 ? d : A[i + 1]; }, [page, out] = A, at = opt('--at', 'Chest'), d = +opt('--d', at === 'Chest' ? 3.4 : 1.5), who = +opt('--who', 0), size = +opt('--size', 400);
const cams = `[{at:'${at}',who:${who},az:.9,d:${d},whole:${at === 'Chest'}},{at:'${at}',who:${who},az:2.7,d:${d},whole:${at === 'Chest'}}]`, draw = readFileSync(HERE + 'draw.js', 'utf8');
const save = (f, url) => writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
const T0 = Date.now(), log = (t) => process.stderr.write(`  ${t} ${((Date.now() - T0) / 1000).toFixed(1)} s\n`);
try {
  if (opt('--take')) {
    const L = opt('--take').split('+').map((s) => s.split(':')), P = await game(page, { gpu: !A.includes('--cpu'), see: true, w: size, h: size }); await P.ev(draw + `;DRAW.ready(${size},${size});1`);
    save(out, await P.ev(`(()=>{const R=[];for(const [n,f] of ${JSON.stringify(L)}){const F=f.split(',').map(Number),c=F.map((k)=>DRAW.take(n,k,${cams}));R.push(c.map((x)=>x[0]),c.map((x)=>x[1]))}return DRAW.sheet(R)})()`)); await P.end();
  } else {
    const [id, step] = opt('--job').split(':'), j = JOBS.find((x) => x.id === id), S = opt('--steps', '-10,-5,0,5,10').split(',').map((x) => +step + +x), P = await game(page, { seed: j.seed, level: j.level, gpu: !A.includes('--cpu'), see: true, w: size, h: size }); log('open'); await P.ev(draw + `;window.SHOTS=[];{const st=qa.step,want=new Set(${JSON.stringify(S)}),last=${Math.max(...S)};qa.step=(dt)=>{st(dt);if(window.DONE_)return;if(want.has(PROBE.n)){if(!DRAW.on){DRAW.ready(${size},${size});DRAW.on=1}SHOTS.push(DRAW.now(${cams},'step '+PROBE.n+' '+[qa.user,qa.other][${who}].state))}if(PROBE.n>last){window.DONE_=1;throw Error('enough')}}}1`);
    await P.ev(script(j)).catch((e) => { if (!/enough/.test(e.message)) throw e; }); log('played'); save(out, await P.ev('DRAW.sheet([SHOTS.map((x)=>x[0]),SHOTS.map((x)=>x[1])])')); await P.end();
  }
  console.log(out);
} catch (e) { console.log('NO PICTURE', e.message); process.exitCode = 1; } finally { await endAll(); }
