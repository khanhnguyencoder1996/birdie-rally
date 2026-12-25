// online.mjs : two pages of the game, joined by a line that takes its (virtual) time and loses some of what is sent (line/bench.js): after every rally both have to have the same score. No network, no broker: the same seed gives the same match.
import { open, address, COPY, SERVER } from './page.mjs';
export async function online(page, j) {
  const at = new URL(address(page)).pathname, P = await open(`${SERVER}${COPY}/gate/line/bench.html?page=${encodeURIComponent(at)}`, { seed: j.seed });
  try {
    const t = await P.until(`/^(READY|ERR)/.test(document.title)&&document.title`, 100000); if (!/^READY/.test(t || '')) return { wrong: ['two pages do not open: ' + (P.errors[0] || t || 'never ready')] };
    if (!await P.ev('!!B.q[0].duel')) return { none: true, wrong: [] };
    const r = JSON.parse(await P.ev(`JSON.stringify(B.case.wild({ seed: ${j.seed}, sec: ${j.sec} }))`)), wrong = [], flip = (s) => s.split(':').reverse().join(':'), a = r.a.split(/[ ,|]+/)[0]; void a;
    if (r.bad) wrong.push(`${r.bad} of ${r.rallies} rallies with two scores`); if (r.rallies < 3) wrong.push(`only ${r.rallies} rallies in ${j.sec} s`); const [x, y] = [r.a, r.b].map((s) => s.split(' ')[0].split(',')); if (x[0] !== y[1] || x[1] !== y[0]) wrong.push(`at the end ${r.a} here, ${r.b} there`); if (P.errors.length) wrong.push('errors: ' + P.errors[0]); void flip;
    return { wrong, told: `${r.rallies} rallies, ${x.join(':')} on both sides, at most ${r.slowest} s apart` };
  } catch (e) { return { wrong: [String(e.message || e).slice(0, 240)] }; } finally { await P.end(); }
}
