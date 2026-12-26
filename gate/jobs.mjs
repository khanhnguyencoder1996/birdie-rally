// jobs.mjs : who plays on which page of the gate, and for how long. One job = one fresh page with its own seed: the same job shows the same fault at the same step again.
import { readFileSync } from 'node:fs'; import { game, HERE } from './page.mjs'; import { menu } from './menu.mjs'; import { online } from './online.mjs'; import { phone } from './phone.mjs'; import { walkon } from './walkon.mjs';
const hand = (n) => readFileSync(HERE + 'hands/' + n + '.js', 'utf8');
/** cost: about how long it takes, so that the long ones start first. */
export const JOBS = [
  { id: 'practised-1', hand: 'runner', skill: 1, seed: 1, sec: 60, cost: 9 }, { id: 'practised-2', hand: 'runner', skill: 1, seed: 2, sec: 60, level: 'hard', cost: 9 }, { id: 'practised-3', hand: 'runner', skill: 1, seed: 3, sec: 60, cost: 9 },
  { id: 'beginner-1', hand: 'runner', skill: 0, seed: 4, sec: 60, level: 'easy', cost: 9 },
  { id: 'nervous-1', hand: 'monkey', seed: 5, sec: 45, cost: 8 }, { id: 'nervous-2', hand: 'monkey', seed: 6, sec: 45, cost: 8 },
  { id: 'late-1', test: 'late', seed: 1, n: 50, cost: 10 }, { id: 'late-2', test: 'late', seed: 2, n: 50, cost: 10 },
  { id: 'itself-1', hand: 'itself', seed: 7, sec: 75, level: 'normal', cost: 8 }, { id: 'itself-2', hand: 'itself', seed: 8, sec: 75, level: 'hard', cost: 8 },
  { id: 'keys', test: 'keys', seed: 1, n: 0, cost: 6 }, { id: 'hold', test: 'hold', seed: 1, n: 0, cost: 5 }, { id: 'serve', test: 'serve', seed: 1, n: 24, cost: 7 }, { id: 'match', test: 'match', seed: 9, n: 0, cost: 8 },
  { id: 'menu', real: 1, cost: 20 }, { id: 'phone', real: 1, cost: 20 }, { id: 'walkon', real: 1, cost: 20 }, { id: 'online', two: 1, seed: 1, sec: 60, cost: 20 },
];
/** The words that play it: for the page. */
export function script(j) {
  if (j.test) return `JSON.stringify(PROBE.extra=TESTS.${j.test}(${j.seed},${j.n}))`;
  if (j.hand === 'itself') return `(()=>{qa.setPilot('${j.level || 'normal'}');qa.game.target=999;qa.game.reset(1);qa.place();PROBE.cut(null,0);for(let i=0;i<${j.sec}*60;i++)qa.step(1/60);PROBE.extra={score:qa.game.score};return 1})()`;
  return `(()=>{qa.game.target=999;PROBE.extra=JSON.parse(${hand(j.hand).trim().replace(/;$/, '').replace(/^\/\/.*\n/gm, '').replace(/\bSEC\b/g, j.sec).replace(/\bSKILL\b/g, `(${j.skill ?? 1})`)});return 1})()`;
}
export async function run(j, page, o = {}) {
  const t0 = Date.now(), took = () => (Date.now() - t0) / 1000; if (j.real) return { id: j.id, ...await ({ phone, walkon }[j.id] || menu)(page), took: took() }; if (j.two) return { id: j.id, ...await online(page, j), took: took() };
  const P = await game(page, { seed: j.seed, level: j.level, ...o }), ready = took(), limit = o.limit || 110;
  try {
    let clock; await Promise.race([P.ev(script(j)), new Promise((r, n) => { clock = setTimeout(() => n(Error(`the page did not finish in ${limit} s`)), limit * 1000); })]).finally(() => clearTimeout(clock));
    const r = JSON.parse(await P.ev('PROBE.report()')), shots = o.shots ? JSON.parse(await P.ev('JSON.stringify(window.SHOTS||[])')) : undefined; return { id: j.id, seed: j.seed, ...r, errors: P.errors, ready, took: took(), shots };
  } finally { await P.end(); }
}
