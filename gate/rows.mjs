// rows.mjs : from what the pages counted to the lines of the table. A line: { part, name, value, limit, pass, more (the value is to be at least the limit), unit, noise, slack, worst, says }
const WHO = ['you', 'opponent'], sum = (a) => a.reduce((x, y) => x + y, 0), mean = (a) => sum(a) / Math.max(1, a.length), sd = (a) => { const m = mean(a); return a.length > 1 ? Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1)) : 0; }, pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : null; };
const said = (f, id) => f ? `${id} step ${f.step} (${f.t} s)${f.who ? ', ' + f.who : ''}${f.v !== undefined ? ': ' + f.v : ''}${f.at ? ' ' + f.at : ''}${f.st ? ' [' + f.st + ' ' + (f.act || '') + ']' : ''}${f.why ? ' ' + f.why : ''}` : '';
/** The worst moment of a kind over all pages; test(f): which ones count. */
const worst = (res, k, test = () => true) => { let b = null, id = ''; for (const r of res) for (const f of r.faults?.[k] || []) if (test(f) && (!b || f.by > b.by)) { b = f; id = r.id; } return b && { f: b, id, text: said(b, id) }; };
/** value over all pages, and how much it varies from page to page: the noise of the whole. */
const row = (part, name, res, f, L, o = {}) => { const value = f(res), per = res.map((r) => f([r])).filter((v) => v !== null && Number.isFinite(v)), noise = per.length > 1 ? sd(per) / Math.sqrt(per.length) : 0, more = !!o.more, pass = value === null ? !o.must : more ? value >= L : value <= L; return { part, name, value, limit: L, more, unit: o.unit, noise: +noise.toFixed(4), slack: o.slack ?? Math.abs(L) * .1, pass: pass && !o.fail, worst: String(o.worst || '').replace(/\s+/g, ' '), says: o.says, where: o.where }; };
export function body(all, lim) {
  const res = all.filter((r) => r.joints), out = [], secs = (R) => sum(R.map((r) => r.sec)) || 1; if (!res.length) return out;
  // one line for each joint: the worst of both sides and both players; the report keeps where
  for (const base in lim.joints) {
    const L = lim.joints[base], keys = new Set(res.flatMap((r) => WHO.flatMap((w) => Object.keys(r.joints[w] || {}).filter((k) => k === base || k.slice(2) === base)))); if (!keys.size) continue; let top = null;
    for (const w of WHO) for (const k of keys) { const f = (R) => { const n = sum(R.map((r) => r.joints[w]?.[k]?.n || 0)); return n ? 100 * sum(R.map((r) => r.joints[w]?.[k]?.out || 0)) / n : null; }, v = f(res), never = sum(res.map((r) => r.joints[w]?.[k]?.never || 0)); if (v === null) continue; const N = sum(res.map((r) => r.joints[w]?.[k]?.n || 0)), seen = 100 * never / Math.max(1, N) > lim.neverShare, s = v / L.share + (seen ? 1e3 + never : 0); if (!top || s > top.s) top = { s, w, k, f, never, seen }; }
    const m = worst(res, 'joint ' + top.k, (f) => f.who === top.w), side = top.k === base ? '' : top.k[0] === 'R' ? 'right, ' : 'left, ', ends = L.never.filter((x) => Math.abs(x) > 0 && Math.abs(x) !== 90).join('/');
    out.push(row('body', base, res, top.f, L.share, { unit: '%', says: L.says, fail: top.seen, worst: `${side}${top.w}; ${top.never ? `${top.never} pictures past ${ends}, ` : ''}${m ? m.text : ''}`, where: m && { id: m.id, ...m.f } }));
  }
  const share = (a, b) => (R) => { const g = (k) => sum(R.map((r) => sum(WHO.map((w) => r.sums[k + ' ' + w] || 0)))), n = g(b); return n ? 100 * g(a) / n : null; }, rate = (k) => (R) => 100 * sum(R.map((r) => r.counts[k] || 0)) / secs(R), count = (k) => (R) => sum(R.map((r) => r.counts[k] || 0)), M = lim.moves;
  const put = (k, name, f, o = {}) => { const m = worst(res, k); out.push(row('body', name, res, f, M[name].limit, { says: M[name].says, slack: M[name].slack, worst: m?.text, where: m && { id: m.id, ...m.f }, ...o })); };
  put('joint jumps in one picture', 'joints that jump (in 100 s)', rate('joint jumps in one picture')); put('joint turns too fast', 'joints too fast (in 100 s)', rate('joint turns too fast'));
  put('body jerks', 'jerks of the body (in 100 s)', (R) => 100 * sum(R.map((r) => sum(WHO.map((w) => r.sums['jerk moments ' + w] || 0)))) / secs(R)); put('hand or foot too fast', 'hand or foot too fast (in 100 s)', rate('hand or foot too fast'));
  put('foot in the floor', 'foot in the floor', share('sunk', 'feet'), { unit: '%' }); put('standing foot slides', 'standing foot slides', share('skates', 'stands'), { unit: '%' });
  put('goes through the body', 'arm or racket through the body', (R) => 100 * sum(R.map((r) => sum(WHO.map((w) => r.sums['through ' + w] || 0)))) / Math.max(1, 2 * sum(R.map((r) => r.steps))), { unit: '%' });
  put('cut by the edge of the picture', 'player cut by the edge', share('cut', 'pictures'), { unit: '%' });
  put('hangs in the air', 'hangs in the air', count('hangs in the air'));
  put('player where nobody can be', 'player where nobody can be', count('player where nobody can be')); put('not a number', 'numbers that are none', count('not a number'));
  return out;
}
export function rules(all, lim, want) {
  const out = [], M = lim.rule, R = all.filter((r) => r.joints), by = Object.fromEntries(all.map((r) => [r.id, r])), play = R.filter((r) => /^(practised|beginner|nervous|itself|match)/.test(r.id)), late = R.filter((r) => /^late/.test(r.id)), hands = R.filter((r) => /^(practised|beginner)/.test(r.id)), full = !want?.size;
  const put = (name, res, f, o = {}) => { const L = M[name]; if (!L) throw Error('no limit for ' + name); if (!res.length && !full) return; const m = o.fault ? worst(res, o.fault, o.test) : null; out.push(row('rules', name, res, f, L.limit, { more: L.more, unit: L.unit, says: L.says, slack: L.slack, worst: o.text || m?.text || '', where: m && { id: m.id, ...m.f }, must: true })); };
  const count = (k) => (r) => sum(r.map((x) => x.counts[k] || 0)), ex = (k) => (r) => sum(r.map((x) => x.extra?.[k] || 0)), share = (a, b) => (r) => { const n = b(r); return n ? 100 * a(r) / n : null; }, top = (k) => (r) => r.length ? Math.max(...r.map((x) => x.extra[k])) : null, least = (k) => (r) => r.length ? Math.min(...r.map((x) => x.extra[k])) : null;
  const died = all.filter((r) => r.died), errs = all.filter((r) => r.errors?.length); out.push(row('rules', 'pages that break', all, (r) => sum(r.map((x) => (x.died ? 1 : 0) + (x.errors?.length || 0))), 0, { slack: 0, says: M['pages that break'].says, worst: died.map((r) => r.id + ': ' + r.died).concat(errs.map((r) => r.id + ': ' + r.errors[0])).join(' | ') }));
  // the dive
  const dives = (r) => ex('dive')(r) + ex('missed')(r);
  put('dives that meet the shuttle', late, share(ex('dive'), dives), { fault: 'dive misses the shuttle' }); put('dives that send it over the net', late, share(ex('over'), ex('dive')), { fault: 'dive into the net' }); put('dives where a step would do', late, ex('needless'), { fault: 'dive where a step would do' });
  put('late ones he still gets to', late, share(ex('reached'), ex('reachable')), { text: late.flatMap((r) => (r.extra?.list || []).slice(0, 2).map((x) => r.id + ' ' + x)).join('; ') }); put('does not get up again', R, count('does not get up'), { fault: 'does not get up' });
  // the shuttle and the strings
  const gaps = (r) => r.flatMap((x) => (x.hits || []).filter((h) => h.gap !== null && h.kind === 'string').map((h) => h.gap * 100));
  put('shuttle jumps', R, count('shuttle jumps'), { fault: 'shuttle jumps' }); put('hit beside the strings, 95 of 100 (cm)', R, (r) => pct(gaps(r), .95), { fault: 'hit beside the strings' }); put('hit beside the strings, worst (cm)', R, (r) => { const g = gaps(r); return g.length ? Math.max(...g) : null; }, { fault: 'hit beside the strings' });
  // aim and force
  const marks = (r) => r.flatMap((x) => (x.hits || []).filter((h) => h.i === 0 && h.mark && h.kind === 'string' && !h.dive && h.end === 'floor' && h.z < 0).map((h) => ({ d: Math.hypot(h.x - h.mark.x, h.z - h.mark.z), h, id: x.id }))), far = marks(hands).sort((a, b) => b.d - a.d)[0], hits = (r) => r.flatMap((x) => (x.hits || []).filter((h) => h.i === 0 && !h.dive));
  put('beside the mark, half of them (m)', hands, (r) => pct(marks(r).map((x) => x.d), .5)); put('beside the mark, 9 of 10 (m)', hands, (r) => pct(marks(r).map((x) => x.d), .9), { text: far ? `${far.id} step ${far.h.step} (${far.h.t} s): ${far.d.toFixed(2)} m, ${far.h.act}` : '' });
  put('own strokes over the net', hands, share((r) => hits(r).filter((h) => h.end === 'floor' && h.z < 0).length, (r) => hits(r).length));
  const H = [by.hold].filter((x) => x?.extra); put('held long against tapped (times)', H, least('ratio'), { text: H[0]?.extra.rows.join(' | ') }); put('held longer but slower', H, ex('falls'), { fault: 'holding longer gives less' });
  // services and points
  const sv = (i) => (r) => r.flatMap((x) => (x.serves || []).filter((s) => s.i === i)), good = (i) => share((r) => sv(i)(r).filter((s) => s.good).length, (r) => sv(i)(r).length), P = play.flatMap((r) => r.points || []);
  put('services against the laws', R, count('service against the laws'), { fault: 'service against the laws' }); put('own services that are good', [by.serve].filter((x) => x?.serves), good(0), { text: (by.serve?.extra?.list || []).join('; ') }); put('opponent\'s services that are good', play, good(1)); put('service does not come', R, count('service does not come'), { fault: 'service does not come' });
  put('points to the wrong side', R, count('point to the wrong side'), { fault: 'point to the wrong side' }); put('score counts wrong', R, count('score counts wrong'), { fault: 'score counts wrong' }); put('points that were judged', play, (r) => sum(r.map((x) => (x.points || []).length)), { text: Object.entries(P.reduce((o, p) => { o[p.why] = (o[p.why] || 0) + 1; return o; }, {})).map((e) => e.join(' ')).join(', ') });
  // keys
  const K = [by.keys].filter((x) => x?.extra), ways = (other) => K[0] ? Object.entries(K[0].extra.dir).filter(([k]) => /other/.test(k) === other).map(([k, d]) => k.split(' ')[0] + ' ' + d.first).join(', ') : '';
  put('pictures until a key moves him', K, top('worst'), { fault: 'key is slow to move him', text: ways(false) }); put('pictures until a key turns him round', K, top('turn'), { text: ways(true) }); put('another way than the key (degrees)', K, top('off'), { fault: 'key moves him another way' }); put('speed he gets to (m/s)', K, least('slowest'));
  // states he has to get out of
  const long = (k) => (r) => r.length ? Math.max(...r.map((x) => x.states?.[k]?.long || 0)) : null, where = (ks, r) => { let b = null; for (const x of r) for (const k of ks) { const s = x.states?.[k]; if (s && (!b || s.long > b.s.long)) b = { s, id: x.id, k }; } return b ? `${b.id} step ${b.s.step} (${b.s.t} s), ${b.k}` : ''; };
  for (const [name, k] of [['longest swing (s)', 'swing'], ['longest dive (s)', 'dive'], ['longest recovery (s)', 'recover']]) { const ks = WHO.map((w) => w + ' ' + k); put(name, R, (r) => r.length ? Math.max(...ks.map((x) => long(x)(r))) : null, { text: where(ks, R) }); }
  put('longest wait between rallies (s)', play, long('between two rallies'), { text: where(['between two rallies'], play) }); put('longest wait for a service (s)', play, long('before a service'), { text: where(['before a service'], play) });
  const mt = [by.match].filter((x) => x?.extra), wrong = ['match does not end', 'match ends wrong', 'new match does not start clean', 'practice does not feed', 'practice does not end']; put('match, new match, practice go wrong', mt, (r) => r.length ? sum(wrong.map((k) => count(k)(r))) : null, { text: mt[0] ? `sets ${mt[0].extra.past.join(', ')} in ${mt[0].extra.sec} s; ${wrong.filter((k) => mt[0].counts[k]).join(', ')}` : '' });
  // the menu with real clicks, and a match over the line
  const own = (name, r) => out.push(row('rules', name, r ? [r] : [], (x) => x.length ? x[0].wrong?.length ?? 1 : null, 0, { must: true, slack: 0, says: M[name].says, worst: r ? r.died || r.wrong?.join('; ') || r.told || '' : 'not run' }));
  if (by.menu || full) own('menu goes wrong', by.menu); if (!by.online?.none /* a version without a match over the line */ && (by.online || full)) own('match over the line goes wrong', by.online);
  return out;
}
