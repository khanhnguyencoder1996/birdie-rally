import { unpack } from './unpack.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MotionDB } from './matcher.js';
import { Actor } from './actor.js';
import { Player, FULL } from './player.js';
import { Racket } from './contact.js';
import { Match, service, feed, FEEDS, SERVE } from './match.js';
import { Bot, LEVELS, EASY2, LONG } from './bot.js';
import { facing } from './swing.js';
import { clamp, mix, smooth, at, inCourt, SIDE, HALF, widen } from './flight.js';
import * as Court from './court.js';
import * as Hall from './hall.js';
import { PRESET, RUN, Feet, radar } from './assist.js';
import { launch, reach, inBox } from './aimed.js';
import * as A from './audio.js';
import { room } from './room.js';
import { Manner } from './between.js';
import { Gaze } from './live.js';
import { Juice } from './juice.js';
import { Crowd } from './crowd.js';
import * as DV from './dive.js';
import { Duel } from './pvp.js';
import { Pairs } from './pairs.js';
import { page, board, line, hint, fade, put } from './ui.js';
import { Home } from './home.js';
import { Touch, coarse, knock, whole as fill } from './touch.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search);
const NONE = new Set(), GAZE = .08; // share of the view's turn that the body takes while a shuttle is coming
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), ease = (x, g, k, dt) => x + (g - x) * (1 - Math.exp(-k * dt));
const canvas = $('view'), scene = new T.Scene(), cam = new T.PerspectiveCamera(74, 1, .045, 90); cam.rotation.order = 'YXZ';
/** Where a sound is for the player's ears: how far, and how much to one side of the way they look. */
const heard = (X, d = 0) => { const dx = X.x - cam.position.x, dz = X.z - cam.position.z, dy = (X.y ?? 0) - cam.position.y, D = Math.hypot(dx, dy, dz) || 1, y = cam.rotation.y; return { dist: d || Math.max(.6, D), pan: (dx * Math.cos(y) - dz * Math.sin(y)) / D * .75 }; };
const files = window.FILES || ((n, see) => fetch((Q.has('db') && n.startsWith('motion') ? Q.get('db') + '/' : '../assets/') + n).then((r) => { if (!r.ok) throw Error(n); return r.arrayBuffer(); }));
const json = async (n) => JSON.parse(new TextDecoder().decode(await files(n))), glb = async (n, see) => new GLTFLoader().parseAsync(await files(n, see), '');
/** Packed small, every piece of a man (skin, shirt, shorts...) has come with a skeleton of its own: the same bones, only the numbers of its points are scaled in another way. One is enough: the scale goes into the piece. Done when he is dressed: the cloth is measured by each piece's own numbers (src/live.js). */
function oneSkeleton(root) {
  if (Q.has('skins')) return; /* to compare */
  let S = null; const D = new T.Matrix4(), E = new T.Matrix4(); root.traverse((o) => {
    if (!o.isSkinnedMesh) return; const s = o.skeleton; if (!S) { S = s; return; } if (s === S || s.bones.length !== S.bones.length || s.bones.some((b, i) => b !== S.bones[i])) return; D.copy(S.boneInverses[0]).invert().multiply(s.boneInverses[0]);
    for (let i = 0; i < s.bones.length; i++) { E.multiplyMatrices(S.boneInverses[i], D); if (E.elements.some((v, k) => Math.abs(v - s.boneInverses[i].elements[k]) > 2e-4)) return; } o.skeleton = S; o.bindMatrix.premultiply(D); s.dispose();
  });
}
const say = (t) => { $('load').textContent = t; };

const [meta, bin, grasp, gA, gB, gS] = await Promise.all([json('motion.json'), files('motion.bin'), json('grasp.json'), glb((Q.get('me') || 'khang') + '.glb'), glb((Q.get('ban') || 'minh') + '.glb'), glb('shuttle.glb')]);
const hall = await Hall.build(scene, { files, glb, cam, canvas, quality: Q.get('q') || (coarse ? 'lite' : null) });
const { renderer } = hall; Court.net(scene);
const db = new MotionDB(meta, await unpack(meta, bin)), me = new Actor(scene, gA.scene, meta.joints, grasp), foe = new Actor(scene, gB.scene, meta.joints, grasp);
hall.dress(me, foe);
const racket = new Racket(me.club), mine = { k: 1, r: racket, rest: [] };
/** The player's own racket with a head k times as large, every way alike about the strings' middle, and the shaft as much shorter. With help the strings that count reach a few centimetres further than the ones one sees: a shuttle that just passes the frame is still met. */
const forgives = () => 1 + .4 * smooth(.45, 1, opt.help);
function headSize(k = opt.head) {
  if (!mine.rest.length) me.club.traverse((o) => { if (o.isMesh) { const g = o.geometry.clone(), a = g.attributes.position, p = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { p[i * 3] = a.getX(i); p[i * 3 + 1] = a.getY(i); p[i * 3 + 2] = a.getZ(i); } /* packed files hold whole numbers, several fields in one array: plain metres from here on */ g.setAttribute('position', new T.BufferAttribute(p.slice(), 3)); o.geometry = g; mine.rest.push({ o, p }); } });
  me.club.updateWorldMatrix(true, true); const inv = me.club.matrixWorld.clone().invert(), v = V(), shape = (k) => { for (const { o, p } of mine.rest) { const mat = inv.clone().multiply(o.matrixWorld), back = mat.clone().invert(), a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(mat); const w = mix(1, k, smooth(.3, .338, v.y)), foot = .335, y = v.y; v.x *= w; v.z *= w; v.y = y >= foot ? .47 + (y - .47) * k : y > .11 ? .11 + (y - .11) * (.47 - (.47 - foot) * k - .11) / (foot - .11) : y; v.applyMatrix4(back); a.setXYZ(i, v.x, v.y, v.z); } a.needsUpdate = true; o.geometry.computeBoundingSphere(); } };
  const f = mine.aid = forgives(); shape(k * f); mine.r = new Racket(me.club, k * f); shape(k); mine.k = k; me.life.head = k; if (typeof game !== 'undefined' && game) game.rackets[0] = mine.r;
}
const user = new Player(me, db, .8, 2.6, Math.PI), other = new Player(foe, db, -.9, -3.4, 0);
/** Everybody on court: 0 the player, 1 the one across the net; in doubles 2 his partner, 3 the other's. Even numbers stand on the near side. */
const men = [user, other], two = () => men.length > 2;
// own head out of the eye view; the shadow and the mirror keep the whole body
const heads = []; let skin = null, all, below, whole; me.model.traverse((m) => { if (!m.isSkinnedMesh) return; if (/Skin$/.test(m.name)) skin = m; if (/Eyes|Brow|Lashes|Crop|Teeth|Swept/.test(m.name)) heads.push(m); });
{ const g = skin.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, hide = skin.skeleton.bones.map((b) => /Head|Eye|Neck|Jaw/.test(b.name)), ex = new Uint8Array(J.count); for (let i = 0; i < J.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (hide[J.getComponent(i, k)]) w += W.getComponent(i, k); ex[i] = w > .28 ? 1 : 0; } all = g.index; const a = all.array, keep = [], cut = []; for (let i = 0; i < a.length; i += 3) (!ex[a[i]] && !ex[a[i + 1]] && !ex[a[i + 2]] ? keep : cut).push(a[i], a[i + 1], a[i + 2]); below = new T.BufferAttribute(new a.constructor(keep), 1);
  const g2 = new T.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) g2.setAttribute(k, v); g2.setIndex(new T.BufferAttribute(new a.constructor(cut), 1)); g.setIndex(below); whole = new T.SkinnedMesh(g2, skin.material); whole.bind(skin.skeleton, skin.bindMatrix); whole.frustumCulled = false; whole.castShadow = whole.receiveShadow = true; whole.name = 'HeadSkin'; skin.parent.add(whole); whole.position.copy(skin.position); whole.quaternion.copy(skin.quaternion); whole.scale.copy(skin.scale); heads.push(whole); }
heads.forEach((h) => { h.userData.seen = h.material; h.userData.ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); });
let firstEye = false; const face = (on) => heads.forEach((h) => { h.material = on ? h.userData.seen : h.userData.ghost; }); hall.mirrorHook?.((on) => face(on || !firstEye));
// shuttle
const shuttle = gS.scene; scene.add(shuttle); shuttle.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); hall.shuttle(shuttle);
const opt = { view: 'back', dist: 4.2, fov: 76, sens: 1, follow: 1, assist: 'much', ...PRESET.much, map: false, mapE: true, shake: .7, guide: true, feed: 'high', slow: false, res: 'auto', level: 'easy', target: 11, sets: 1, sound: .8, steps: .5, mute: false, lens: -.02, keys: 1, rests: {}, ver: 4 }; try { const old = JSON.parse(localStorage.getItem('san05') || '{}'), now = JSON.parse(localStorage.getItem('san05b') || 'null'); if (now) { Object.assign(opt, now); delete opt.feet; delete opt.stretch; if (now.fov === 82) opt.fov = 76; if (!(now.ver >= 2)) { opt.head = 1; opt.taught = 0; } if (!(now.ver >= 3)) { opt.ver = 3; opt.map = false; } if (!(now.ver >= 4)) { opt.ver = 4; if (coarse) opt.mute = false; /* a phone had turned it off by itself */ } } else for (const k of ['sens', 'sound', 'res', 'level', 'target']) if (k in old) opt[k] = old[k]; } catch {}
if (PRESET[Q.get('assist')]) Object.assign(opt, PRESET[Q.get('assist')], { assist: Q.get('assist') });
if (Q.get('level')) opt.level = Q.get('level');
const save = () => { try { localStorage.setItem('san05b', JSON.stringify(opt)); } catch {} };
const S = { yaw: Math.PI, pitch: -.1, cx: 0, cy: 0, keys: new Set(), view: 0, paused: true, kick: 0, roll: 0, bob: V(), eye: null, playing: false, cam: null, auto: Q.has('auto'), slowmo: 1, orbit: 0, hand: 0, share: .42, aim: { x: 0, z: -4.9 }, ask: null, shot: null };
const chart = () => behind() ? 'map' : 'mapE'; /* from behind one sees the court itself; through the eyes a small one in the corner helps */
const VIEWS = { back: 4, high: 5, eyes: 0 }, behind = () => S.view >= 4, playing = () => S.view === 0 || S.view >= 4; S.view = VIEWS[Q.get('view') || opt.view] ?? 4;
const events = {
  serve(i) { hud(); fun?.serve(); if (game.drill) { bot.serveAt = game.t + .8; return; } if (mind(game.giver) && game.giver) mind(game.giver).serveAt = game.t + (S.hurry ? .8 : .95) + Math.random() * (S.hurry ? .4 : .6); S.hurry = false; const B = game.score[0] + game.score[1] > 0 && game.brink; if (B) msg(B[1] ? 'Điểm quyết định' : 'Điểm kết thúc ván', 2.2, B[0]); else if (game.past.length && !(game.score[0] + game.score[1])) msg('Ván ' + (game.past.length + 1), 1.8); },
  hit(i, h, tr) { if (!i && mine.aid > 1.001) h = { ...h, at: V(h.at.x / mine.aid, .47 + (h.at.y - .47) / mine.aid, h.at.z) }; /* shown on the strings one sees */ const sp = h.out.length(), kind = h.kind; manner[i].hopped = false; manner[i].flick = game.count === 1 && men[i].serveAs === 'bs' && h.out.y > 6.5; men[i].actor.life.struck(clamp(sp / 60, .1, 1)); A.play(kind, { power: clamp(sp / 58, .02, 1), ...heard(h.pos, i ? 0 : .8), clean: kind === 'string' ? clamp(1 - Math.hypot(h.at.x, h.at.y - .47) * 5, .35, 1) : 1 }); last = { i, h, tr, t: game.t }; tally.hit[i]++; if (!i && touch.on && opt.shake > 0) knock(kind === 'string' ? 8 + 18 * clamp(sp / 55, 0, 1) : 6); if (kind === 'string') { if (Math.hypot(h.at.x, h.at.y - .47) < .04) tally.mid[i]++; tally.fast[i] = Math.max(tally.fast[i], sp * 3.6); } if (i === 0 && !pilot && (opt.taught || 0) < 4 && kind === 'string') { opt.taught = (opt.taught || 0) + 1; save(); } if (i === 0) { S.kick = clamp(h.approach / 26, .1, 1) * opt.shake; meter(h, tr); } if (two()) pairs.hit(i, tr); else if (!(game.drill && i === 0)) (i === 0 ? bot : pilot)?.read(tr, game.t); hall.hit?.(h); fun?.hit(i, h, tr); },
  drill(r, p) { S.ask = S.ask?.down ? { ...S.ask, used: true } : null; const D = game.drill; D.n++; if (r !== 'miss') D.hit++; if (r === 'in') D.in++; bot.rest(); hud(); msg({ in: 'Trong sân', out: 'Ra ngoài', net: 'Mắc lưới', miss: 'Hụt' }[r], .9); A.play(r === 'in' ? 'point' : 'lost'); if (r === 'in' || r === 'out') spotAt(p, r === 'in'); },
  net(p) { A.play('net', heard(p)); }, floor(p) { A.play('floor', heard(p)); hall.mark?.(p); },
  ready() { return game.t - game.deadAt > 1.1 && (men.every((p, i) => stand[i]) || game.t - game.deadAt > 6.5); },
  point(w, why, n) { S.ask = S.shot = null; S.hurry = false; if (S.held) { S.held = false; S.wish = S.btn; if (user.state === 'wind') user.cancel(); } tally.n++; tally.all += n; tally.long = Math.max(tally.long, n); if (why === 'in') tally.won[w]++; else tally.gave[1 - w]++; men.forEach((p, i) => { stand[i] = false; manner[i].point(w === (i & 1), n, game.over); mind(i)?.rest(); }); hud(); A.play(w === 0 ? 'point' : 'lost'); const t = { in: w === 0 ? 'Ghi điểm!' : 'Trong sân', out: n === 1 ? 'Ngoài ô giao' : 'Ra ngoài', net: 'Mắc lưới', 'miss-serve': 'Giao hụt' }[why]; const own = fun?.point(w, why, n); const [say, secs] = own || [game.break ? (w === 0 ? 'Thắng ván ' : 'Thua ván ') + game.past.length : t, game.break ? 3 : 2]; msg(say, secs, w); if (game.over) S.endAt = game.t + 2.6; },
};
let last = null, fun = null; const people = Q.has('empty') ? null : await Crowd.build(scene, files, hall);
const bot = new Bot(other, user, -1, opt.level); other.long = true; let pilot = S.auto ? new Bot(user, other, 1, Q.get('auto') || 'hard') : null;  user.long = S.auto;
/** Doubles: the two more men, and the mind that moves player i (none for a person). */
const extra = [], minds = [], mind = (i) => i === 0 ? pilot : i === 1 ? bot : minds[i];
/** A match against a friend over the line (src/pvp.js): start(link, { name, foe, target, sets }), stop(why), on. */
const duel = new Duel(() => ({ S, opt, user, other, me, foe, game, bot, manner, stand, gaze, fun, msg, hud, place, finish, pause, drill, step, pilot: () => pilot }));
const game = new Match({ players: men, racket, events, target: opt.target }); game.need = opt.sets;
/** What the match was like, for the card at its end. */
let tally; const fresh = () => { tally = { long: 0, all: 0, n: 0, hit: [0, 0, 0, 0], mid: [0, 0, 0, 0], fast: [0, 0, 0, 0], won: [0, 0], gave: [0, 0] }; fun?.fresh(); }; fresh();
game.reset(Q.has('foe') ? 1 : 0);
const manner = [new Manner(user, db), new Manner(other, db)], stand = [false, false];
const feet = new Feet(user, other); headSize(opt.head);
const gaze = [new Gaze(user, other, 0), new Gaze(other, user, 1)];
/** Doubles: two more men and the minds of the two pairs (src/pairs.js). They come in the first time they are wanted. */
const pairs = new Pairs({ game, men, minds: { get 0() { return pilot; }, get 1() { return bot; }, get 2() { return minds[2]; }, get 3() { return minds[3]; }, forEach(f) { for (let i = 0; i < men.length; i++) f(mind(i), i); } }, S, feet, idles: () => !runs(), wants: () => wants() });
let fetched = null;
/** Brings them in; resolves when they could step on court. */
function four(see) {
  return fetched ||= (async () => {
    const got = [0, 0], G = await Promise.all((Q.get('four') || 'nam,huy').split(',').map((n, i) => glb(n + '.glb', (k) => { got[i] = k; see?.((got[0] + got[1]) / 2); })));
    G.forEach((g, k) => { const i = k + 2, a = new Actor(scene, g.scene, meta.joints, grasp); oneSkeleton(g.scene); if (coarse) a.life.cloth.few = a.life.cloth.half = true; const p = new Player(a, db, k ? 1.2 : -1.2, k ? -4.6 : 4.7, k ? 0 : Math.PI); p.long = true; a.group.visible = false; extra[k] = p; manner[i] = new Manner(p, db); gaze[i] = new Gaze(p, k ? user : other, i, k); minds[i] = new Bot(p, k ? user : other, k ? -1 : 1, opt.level); for (let j = 0; j < 20; j++) p.update(1 / 60); });
    hall.dress(me, foe, ...extra.map((p) => p.actor)); extra.forEach((p) => p.actor.group.visible = true); await hall.warm?.(extra.map((p) => p.actor.group)); extra.forEach((p) => p.actor.group.visible = two()); return true;
  })().catch((e) => { fetched = null; throw e; });
}
/** Two on each side, or one. Between matches only: a new match begins after it. */
function lineup(on) {
  on = !!on && extra.length > 1; if (on === two()) return; men.length = 2; if (on) men.push(...extra); stand.length = men.length; stand.fill(false); extra.forEach((p) => { p.actor.group.visible = on; p.serveHand = p.serveAs = null; }); widen(on); bot.rivals = on ? [user, extra[0]] : null; bot.other = user; if (on) { minds[2].rivals = [other, extra[1]]; minds[3].rivals = [user, extra[0]]; } if (pilot) pilot.rivals = on ? [other, extra[1]] : null; for (const b of [bot, pilot, minds[2], minds[3]]) if (b) b.post = null; levels(); pairs.fresh(); document.body.classList.toggle('two', on); names();
}
/** The partner plays a step better than the two across the net: he is to be a help. */
function levels() { const l = two() && opt.level === 'easy' ? EASY2 : LEVELS[opt.level]; bot.lv = l; if (minds[3]) minds[3].lv = l; if (minds[2]) minds[2].lv = LEVELS[opt.level === 'easy' ? 'normal' : 'hard']; }
const names = () => { if (duel.on) return; const N = two() ? ['Bạn & Nam', 'Minh & Huy'] : ['Bạn', 'Minh']; [0, 1].forEach((i) => put('n' + i, N[i])); game.board = two() ? ['KHANG  NAM', 'MINH  HUY'] : null; };

// ---- the viewer's hands
/** The face the player has asked for: the ring does not jump at a plain click, what is easier with the outside face he turns over for by himself. */
const wants = () => (behind() ? S.ask?.face < 0 : S.held) ? S.face : 0;
/** Whether the coming shuttle is the player's to take: in doubles it may be his partner's. */
const yours = () => !two() || pairs.mine;
/** He serves or takes the service, and stands in his box for it; the partners of the two may stand anywhere. */
const boxed = () => game.giver === 0 || game.taker === 0;
/** A service is given and taken inside the service court: outside it the player first walks back. */
/** Whether the player's own hand makes him run: keys, or the stick. */
const runs = () => S.keys.size > 0 || !!S.stick;
/** Whether he has come to the place he serves from: a press that was waiting begins the service there, not on the way to it. */
const settled = () => game.drill || game.state !== 'serve' || game.giver !== 0 || game.bird.mode !== 'hand' || runs() || game.t - game.since > (user.walk.action?.kind === 'trip' ? 4.5 : 1.8) || manner[0].own9 && game.t - game.since > .8 || user.pos.distanceTo(game.spot(0)) < .4;
const astray = () => { if (game.drill || game.state !== 'serve' || game.bird.mode !== 'hand' || !boxed()) return false; const x = user.pos.x * game.court(), z = user.pos.z; return x < -.12 || x > SIDE + .3 || z < 1.6 || z > HALF + .3; }; /* leaning on the line of his court with the keys held he may drift a hand over it */
/** face: 1 the inside of the racket (left button), -1 the outside (right button), 0 by the place. The other button while one is held changes the face and keeps the power. */
function press(face = 0) { if (behind()) return begin(face); if (S.auto || S.paused || S.ended || game.state === 'point' && !game.drill || astray() || user.state === 'swing' && user.t < user.meet + .06) return false; /* a second click does not pull the racket out of a stroke that is on its way */ const on = S.held && user.state === 'wind'; if (!on && !user.press()) return false; S.held = true; S.face = face; user.input.turned = 0; user.input.kept = on && !!face; /* the face he changes to himself stays */ if (face) user.turn(face); return true; }
function letGo() {
  if (behind()) return loose(); if (!S.held) return; S.held = false; S.clicked = game.t; if (user.state !== 'wind') return; const f = clamp(user.hold / FULL, 0, 1);
  if (game.state === 'serve' && game.giver === 0 && game.bird.mode === 'hand') { doServe(user, 0, S.face < 0 ? f : Math.max(f, .3) /* a mere tap still gets over the net */, S.cx * 1.5); return; }
  // light help: the body times and places the last hand's breadth, no more
  let meet = 0; const I = user.input, st = user.strokeAt(f), b = game.bird; I.meetAt = I.lead = I.vin = S.lead = null; I.aim = 0;
  if (b.mode === 'fly' && game.last !== 0) {
    let best = null; const h = opt.help, own = h > 0 && user.strings(), odd = (X) => own ? Math.max(0, X.distanceTo(own) - .06) * 2.4 * Math.min(1, h * 1.5) : 0; /* let go a little early or late, a high one is still met where the racket of the stroke under way comes to */
    for (let t = Math.max(.1, st.time - .06 - .06 * h); t <= st.time + .05 + .2 * h; t += .004) {
      const e = game.t - b.t0 + t; if (e > b.tr.time) break; const p = at(b.tr, e), X = V(p.x, p.y, p.z), Y = X.clone().sub(user.ahead(t)), m = user.arm(Y, f), al = Y.clone().sub(ray.o).dot(ray.d); if (al < .1) continue;
      const off = Y.clone().addScaledVector(ray.d, -al).distanceTo(ray.o), far = Math.max(0, m.d - m.R - .03) + Math.max(0, .34 - m.d), v = off + far * 4 + Math.abs(t - st.time) * .5 + odd(X) * .6; if (!best || v < best.v) best = { v, t, X, off, far, vin: V(p.vx, p.vy, p.vz), e: ray.o.clone().addScaledVector(ray.d, al).sub(Y) };
    }
    // let go with the pointer on the shuttle itself: the arm leads it down its way, and what the pointer was off by stays as the place on the strings
    const n = game.now(), rel = V(n.x, n.y, n.z).sub(ray.o), al0 = rel.dot(ray.d), e0 = ray.o.clone().addScaledVector(ray.d, al0).sub(V(n.x, n.y, n.z)), ang = al0 > .1 ? e0.length() / al0 : 9; let on = null;
    if (h > 0 && ang < .15 + .4 * h + .5 * smooth(.75, 1, h)) for (let t = st.time - .02; t <= st.time + .05 + .3 * h + .2 * smooth(.75, 1, h); t += .004) {
      const e = game.t - b.t0 + t; if (e > b.tr.time) break; const p = at(b.tr, e), X = V(p.x, p.y, p.z), eye1 = ray.o.clone().addScaledVector(user.walk.vel, t * .6), to = X.clone().sub(eye1), turn = to.angleTo(ray.d); if (turn > .3 + 1.2 * h + smooth(.75, 1, h)) continue;
      const m = user.arm(X.clone().sub(user.ahead(t)), f), far = Math.max(0, m.d - m.R - .03) + Math.max(0, .34 - m.d) + Math.max(0, -.1 - m.z) * .5, v = far * 4 + Math.abs(t - st.time) * .5 + odd(X); if (!on || v < on.v) on = { v, t, X, far, vin: V(p.vx, p.vy, p.vz), off: Math.min(.4, ang * to.length()) };
    }
    /* on his way down to a low one: let go a little early or late, the racket still meets it where the body goes */
    { const pl = user.walk.action?.plan, e = game.t - b.t0, t = pl ? pl.e - e : 0; if (pl && pl.tr === b.tr && h > 0 && ang < .15 + .4 * h + .5 * smooth(.75, 1, h) && t >= Math.max(.1, st.time - .06 - .06 * h) && t <= st.time + .05 + .3 * h + .2 * smooth(.75, 1, h)) { const p = at(b.tr, pl.e), X = V(p.x, p.y, p.z); on = { v: 0, t, X, far: 0, vin: V(p.vx, p.vy, p.vz), off: Math.min(.4, ang * X.distanceTo(ray.o)) }; best = null; } }
    if (on && on.far < .08 && (!best || best.far > .1 || best.off > on.off + .03)) {
      meet = on.t; S.lead = { X: on.X, vin: on.vin, e: e0.setLength(on.off), h }; settle(); S.nudgeEnd = game.t + meet + .12; S.why = { ...on, lead: 1 };
    } else if (best && best.off < .7 + .5 * smooth(.75, 1, h) && best.far < .3) {
      meet = best.t; S.lead = { X: best.X, vin: best.vin, e: best.e, h }; settle(); S.nudgeEnd = game.t + meet + .12; S.why = best; }
  }
  user.release(null, meet, f);
}
/** The place on the shuttle's way is settled as the button is let go. Until the strings are there a hand that comes nearer to it, or to the
 *  shuttle itself, still brings the racket nearer; one that moves on does not pull it out of the stroke. */
function settle(again = false) {
  const L = S.lead, I = user.input; if (!L) return; I.vin = L.vin; if (!again) I.aim = L.e.x;
  if (again) {
    const off = (X) => { const r = X.clone().sub(ray.o), al = r.dot(ray.d); return al > .1 ? { e: ray.o.clone().addScaledVector(ray.d, al).sub(X), al } : null; }, a = off(L.X); if (a && a.e.length() < L.e.length()) L.e = a.e;
    if (L.h > 0 && game.flying && game.last !== 0) { const n = game.now(), b = off(V(n.x, n.y, n.z)); if (b && b.e.length() / b.al < .15 + .4 * L.h) { const l = b.e.length() / b.al * L.X.distanceTo(ray.o); if (l < L.e.length()) L.e = b.e.setLength(l); } }
  }
  I.lead = L.X.clone().add(L.e.clone().setLength(Math.max(0, L.e.length() - .15 * L.h - .6 * smooth(.75, 1, L.h))));
}
// ---- seen from behind: the mark on the other court, and the stroke that is asked for
/** The mark goes where the hand moves it, a centimetre of the court to a pixel: right is right, up is deeper. It stays where it is left: nothing in the game moves it. */
function steer(dx, dy) { const A = S.aim, R = reach(opt.help); A.x = clamp(A.x + dx * .01 * opt.sens, -R.x, R.x); A.z = clamp(A.z + dy * .01 * opt.sens, -R.far, -R.near); }
const serving = () => game.state === 'serve' && game.giver === 0 && game.bird.mode === 'hand' && !game.drill;
/** Where it counts: as he serves, inside the service court. */
/** How far the server still has to go to stand in his service box with both feet: x, z. */
const astep = () => { const c = game.court(), X = c * user.pos.x, z = user.pos.z; return [c * (X < .4 ? .4 - X : X > SIDE - .43 ? SIDE - .43 - X : 0), z < 2.6 ? 2.6 - z : z > HALF - .48 ? HALF - .48 - z : 0]; };
const target = () => serving() ? inBox(S.aim, -game.court()) : S.aim;
/** The force of the stroke that is asked for, 0..1. */
const pulled = () => S.ask && !S.ask.used ? clamp(S.ask.t / FULL, 0, 1) : 0;
/** The racket goes back for it. */
function draws() { const I = user.input; if (!user.press()) return false; I.turned = 0; I.kept = false; user.turn(S.ask.face || 1); return true; }
/** No press is lost: the last one counts for the next shuttle, whenever it is made. Held down it grows stronger; let go early, it waits with the force it has. With little help his own moment counts. The other button while one is held changes the face and keeps the force. */
function begin(face) {
  if (S.auto || S.paused || S.ended || game.state === 'point' && !game.drill || astray()) return false; const A = S.ask;
  if (A?.down) { A.face = S.face = face; if (user.state === 'wind') { user.turn(face || 1); user.input.turned = 0; user.input.kept = !!face; } return true; }
  S.ask = { face, t: 0, at: game.t, down: true, used: false, leap: !!S.leap }; S.held = true; S.face = face; if (user.state === 'wind') { user.turn(face || 1); user.input.turned = 0; } else if (serving() || opt.help <= .75) draws(); return true;
}
function loose() {
  const A = S.ask; S.held = false; if (!A) return; A.down = false; if (A.used) { S.ask = null; return; }
  if (serving()) { const f = clamp(user.hold / FULL, 0, 1), X = target(), flat = A.face < 0; S.ask = null; if (user.state === 'wind') { const v = [user, 0, f, 0, { x: Math.abs(X.x), z: Math.min(-X.z, flat ? 5.9 : 9), el: flat ? mix(.42, .72, f) : mix(.5, 1.02, f) }]; if (Math.hypot(...astep()) > .12 || game.t < (S.set9?.at ?? 0)) S.sv = v; else doServe(...v); } return; }
  if (opt.help <= .75) strike();
}
/** The launch for a shuttle met at X, coming at vin, as mark, force and arm have it. */
const shotAt = (X, vin, f) => launch(X, vin, S.aim, f, { face: user.side, up: user.up, help: opt.help });
/** How long the arm takes for it. */
function tempo(L, f) { const w = user.want; user.want = L; const t = user.strokeAt(f).time; user.want = w; return t; }
/** What the arm has to give: the strings go along with the body that carries them. */
const gives = (L) => clamp(L.v - clamp(user.walk.vel.dot(L.n), -3.5, 4), .8, 60);
/** The stroke asked for is played: where the strings and the shuttle meet is looked for by the body alone, near the moment it has got ready for. */
function strike() {
  const I = user.input, A = S.ask, b = game.bird, f = pulled(), h = opt.help, auto = h > .75, e = game.t - b.t0; S.ask = A?.down ? { ...A, used: true } : null; if (user.state !== 'wind') return;
  I.meetAt = I.lead = I.vin = S.lead = null; I.aim = 0; let best = null; const t0 = auto && I.due ? Math.max(.1, I.due.t) : S.shot ? tempo(S.shot, f) : .2;
  if (game.flying && game.last === 1 && !b.fell) {
    const pl = user.walk.action?.plan, own = user.strings(), lo = Math.max(.1, t0 - .06 - .06 * h), hi = t0 + .05 + .25 * h, look = (t) => { const p = at(b.tr, e + t), X = V(p.x, p.y, p.z), a = user.arm(X.clone().sub(user.ahead(t)), f); return { t, X, vin: V(p.vx, p.vy, p.vz), far: Math.max(0, a.d - a.R - .03) + Math.max(0, .34 - a.d) + Math.max(0, -.1 - a.z) * .5 }; };
    if (pl && pl.tr === b.tr && pl.e - e >= lo && pl.e - e <= hi) best = look(pl.e - e); // the body is on its way to meet it there
    else for (let t = lo; t <= hi && e + t < b.tr.time; t += .004) { const q = look(t), v = q.far * 4 + Math.abs(t - t0) * .5 + (own ? Math.max(0, q.X.distanceTo(own) - .06) * 2.4 : 0); if (!best || v < best.v) best = { ...q, v }; }
  }
  if (!best || best.far > .7) { user.release(null, 0, Math.max(.15, f)); return; }
  const L = S.shot = { ...shotAt(best.X, best.vin, f), f, mark: { ...S.aim }, X: best.X, vin: best.vin, far: best.far }, v = gives(L);
  I.target = best.X.clone(); I.lead = best.X.clone(); S.nudgeEnd = game.t + best.t + .12; S.why = best; user.release({ n: L.n, v, mine: true }, best.t, clamp(v / 26, .1, 1));
}
/** In how many seconds the shuttle that comes may be met off the floor, if he can be under it by then; 9: not at all. */
function leaps() { const b = game.bird; if (!game.flying || game.last !== 1 || b.fell || b.mode !== 'fly') return 9; const now = game.t - b.t0; for (let t = now + .3; t < b.tr.time; t += .02) { const q = at(b.tr, t); if (q.vy < 0 && q.y < 2.86) return q.y > 2.6 && q.z > .6 && Math.hypot(q.x - user.pos.x, q.z - user.pos.z) < .7 + RUN * .8 * (t - now) ? t - now : 9; } return 9; }
/** One step of the hands: the racket waits before him, goes to where the shuttle will be met, and strikes when it is there. f, r: ahead and to the right. */
function hands(dt, f, r) {
  const I = user.input, b = game.bird, coming = game.flying && game.last === 1 && !b.fell, D = I.due, auto = opt.help > .75; let A = S.ask; I.ray = null; I.roll = 0;
  if (serving()) { if (A?.down) A.t += dt; return; }
  if (A) {
    if (A.used && coming && user.state !== 'swing') { A.used = false; A.t = 0; A.at = game.t; } if (A.down && !A.used) A.t += dt;
    if (!A.down && auto && coming && A.at < game.hitAt - .7) A = S.ask = null; // a click from long before the other one's hit was not meant for this shuttle
  }
  if (user.state === 'swing') { if (S.shot?.X && user.want?.mine && user.t < user.meet) user.want.v = gives(S.shot); return; } const on = !!A && !A.used && (coming || !auto);
  if (on && user.state !== 'wind' && (!auto || D && D.t < (A.leap ? 1.05 : .8))) draws(); /* asked for long before: he runs with free arms first, the racket goes back when it is time */ if (!on && user.state === 'wind') user.cancel(); const wind = user.state === 'wind';
  if (A?.leap && wind && D?.up) I.jump = true;
  I.target = D && (wind || D.t < .9) ? D.P : V(user.pos.x, 1.24, user.pos.z).addScaledVector(f, .6).addScaledVector(r, .16);
  if (!wind || !coming || !D) { I.force = S.shot = null; return; }
  // the stroke as it will be, looked at again ten times a second: the body gets ready for that one
  if (!(S.shot?.tr === b.tr && game.t - S.shot.at < .1)) { const q = at(b.tr, game.t - b.t0 + D.t), g = A.down ? clamp((A.t + Math.max(0, D.t - .16)) / FULL, 0, 1) : pulled(); S.shot = { ...shotAt(V(q.x, q.y, q.z), V(q.vx, q.vy, q.vz), g), tr: b.tr, at: game.t }; }
  I.force = clamp(S.shot.v / 26, .1, 1); if (auto && D.t < tempo(S.shot, pulled()) + .012) strike();
}
function doServe(p, i, force, bias, pick = null) { const side = i & 1 ? -1 : 1, h = game.met(i); p.input.ray = null; const from = { x: h.x, y: h.y, z: h.z }, d = game.drill && i ? feed(opt.feed, from) : service(from, side, game.court(i), force, bias, pick, SERVE[p.serveAs]?.fall, p.serveAs === 'bs'); if (p.serveAs === 'fs' && !(game.drill && i)) d.v *= .96; /* the long underarm swing brings the strings a little faster than asked */ p.input.target = h; p.release(d, p.serveAs === 'fs' ? .365 + clamp(Math.sqrt(.16 * (p.near8?.length() || 0)), .035, .17) /* the hand brings the shuttle out before it falls */ : .3, clamp(d.v / 14, .1, .8)); game.launchServe(i, d, p.meet); mind(i)?.rest?.(); }
function mouse(dx, dy) {
  if (!playing()) { S.orbit -= dx * .004; return; } const k = .00165 * opt.sens, half = Math.tan((behind() ? 58 : opt.fov) * Math.PI / 360), a = cam.aspect;
  if (behind()) { steer(dx, dy); return; } // from behind the mouse moves the mark on the other court: neither the racket nor the way the keys go; through the eyes the pointer runs over the picture and takes the view along
  S.cx += dx * k * 1.05 / (half * a); S.cy -= dy * k * 1.05 / half; const share = S.share = .42 * (1 - .8 * F.lock); S.hand = Math.min(4, (S.hand || 0) + Math.hypot(dx, dy) * k * 4); S.yaw -= dx * k * share; S.pitch -= dy * k * share;
  const mx = .72, my = .74; if (Math.abs(S.cx) > mx) { S.yaw -= (S.cx - Math.sign(S.cx) * mx) * half * a; S.cx = Math.sign(S.cx) * mx; } if (Math.abs(S.cy) > my) { S.pitch += (S.cy - Math.sign(S.cy) * my) * half; S.cy = Math.sign(S.cy) * my; } S.pitch = clamp(S.pitch, -1.15, 1.2);
}
addEventListener('mousemove', (e) => { if (!S.playing || S.paused || touch.on) return; S.edge = document.pointerLockElement === canvas ? null : [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; S.edgeAt = performance.now(); mouse(e.movementX, e.movementY); });
/** Where the browser will not hold the pointer, a pointer at the window's edge goes on turning the view. */
function edge(dt) { if (!S.edge || S.auto) return; if (behind()) { if (performance.now() - S.edgeAt > 700) return; const g = (v) => Math.sign(v) * smooth(.94, 1, Math.abs(v)); steer(g(S.edge[0]) * 300 * dt, g(S.edge[1]) * 300 * dt); return; } if (S.view !== 0) return; const g = (v) => Math.sign(v) * smooth(.86, 1, Math.abs(v)); S.yaw -= g(S.edge[0]) * 2.6 * dt; S.pitch = clamp(S.pitch - g(S.edge[1]) * 1.8 * dt, -1.15, 1.2); }
/** A button or a finger goes down (button 0: the inside face, 2: the outside), and up again. */
function down(b) { S.wish = null; if (press(b ? -1 : 1)) S.btn = b; else { S.wish = b; if (game.state === 'point' && game.t - game.deadAt > .5 || user.walk.action?.kind === 'trip') S.hurry = true; /* a click between the rallies: both walk back at once */ } /* too early: it begins as soon as it may, if the button is still down */ }
function lift(b) { if (b === S.wish) S.wish = null; if (b === S.btn) letGo(); }
canvas.addEventListener('mousedown', (e) => { if (e.button !== 0 && e.button !== 2 || S.paused || S.ended) return; if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {}); down(e.button); }); addEventListener('mouseup', (e) => lift(e.button));
const touch = new Touch({ view: canvas, free: () => S.playing && !S.paused && !S.ended, run: (s) => { S.stick = s; }, down: (leap) => { S.leap = leap; down(0); }, up: () => lift(0), aim: (dx, dy) => steer(dx, dy), stop: () => pause(true), change: (on) => { if (on && !behind()) look('back'); }, rests: opt.rests ||= {}, keep: () => { clearTimeout(S.keepT); S.keepT = setTimeout(save, 1500); } });
let full9 = 0; document.addEventListener('fullscreenchange', () => { full9 = performance.now(); if (!document.fullscreenElement && touch.on && S.playing && !S.paused) pause(true); }); /* the way back of a phone */ document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (touch.on) A.wake(); return; } if (S.playing) pause(true); if (touch.on) A.sleep(); });
for (const k of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, () => { if (!document.hidden) A.wake(); }, { capture: true, passive: true }); /* which of them a browser takes for a person's wish differs */
/** A phone has a key, or a gesture from the edge, to go back: out of the settings, out of the match into the pause, and only from the first screen out of the game. For that one step is always kept in hand. */
const step9 = () => { if (!history.state?.in) { try { history.pushState({ in: 1 }, '', location.href); } catch {} } }; page.on = (n) => { if (touch.on && n !== 'home' && n !== 'load') step9(); };
addEventListener('popstate', () => { if (!touch.on) return; const n = page.at; if (n === 'home' && !S.ended) { history.back(); return; } if (S.ended) lobby(); else if (n === 'tune') page.back(); else if (n === 'play') pause(true); else if (n === 'stop') pause(false); else if (n === 'room') $('r-out').click(); if (page.at !== 'home') { step9(); room.keep?.(); } });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (behind()) return; /* the wheel turns the strings only for the hand one sees as one's own */ S.roll = clamp(S.roll - Math.sign(e.deltaY) * .06, -.6, .6); hud(); }, { passive: false }); addEventListener('contextmenu', (e) => { if (!S.paused) e.preventDefault(); });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) S.locked = true; else if (S.locked) { S.locked = false; if (S.playing && !S.paused) pause(true); } });
addEventListener('keydown', (e) => { if (e.repeat) return; S.keys.add(e.code); if (e.code === 'KeyM' && e.target.tagName !== 'SELECT') mute(); if (S.ended) return; if (e.code === 'Escape' && !document.pointerLockElement) { if (!S.paused) pause(true); else if (page.at === 'tune') page.back(); else if (page.at === 'stop') pause(false); return; } if (S.paused) { if (e.code === 'Enter' && document.activeElement === document.body && (page.at === 'home' || page.at === 'stop')) pause(false); return; } if (e.code === 'KeyV') look({ back: 'high', high: 'eyes', eyes: 'back' }[opt.view] || 'back'); if (e.code === 'KeyN' && !duel.on) { const now = performance.now(); if (game.drill || !tally.n || now - (S.askN || -1e9) < 2500) { S.askN = 0; drill(!!game.drill); } else { S.askN = now; msg('Bấm N lần nữa để đấu lại từ đầu', 2.4); } } if (e.code === 'KeyR') { S.roll = 0; S.yaw = Math.PI; S.pitch = -.08; S.cx = S.cy = 0; S.aim = { x: 0, z: -4.9 }; hud(); } if (e.code === 'Space') { e.preventDefault(); user.input.jump = true; S.spaced = game.t; } });
addEventListener('keyup', (e) => S.keys.delete(e.code)); addEventListener('blur', () => { S.keys.clear(); if (!S.playing) return; if (!touch.on) { pause(true); return; } setTimeout(() => { if (!document.hasFocus() && performance.now() - full9 > 1500) pause(true); }, 500); /* a phone takes the focus for a moment when the whole screen is given */ });
/** The view one plays from: behind the player, higher behind the court, or through the eyes. */
function look(v) { opt.view = VIEWS[v] === undefined ? 'back' : v; S.view = VIEWS[opt.view]; S.orbit = 0; S.cam = null; S.yaw = Math.PI; S.pitch = -.08; $('o-view').value = opt.view; $('o-map').checked = opt[chart()]; document.body.classList.toggle('eyes', !behind()); S.ask = S.shot = null; S.held = false; if (user.state === 'wind') user.cancel(); save(); }
const loud = () => opt.mute ? 0 : opt.sound;
/** Sound off or on, from the menu or with M. */
function mute(on = !opt.mute) { opt.mute = on; $('o-mute').checked = on; $('mute').setAttribute('aria-pressed', on); A.volume(loud()); save(); if (!S.paused) msg(on ? 'Tắt tiếng' : 'Bật tiếng', 1); }
/** The card at the end of the match: the two players go on behind it. */
function finish(on) {
  S.tour = 0; S.cam = null;
  $('end').hidden = !on; document.body.classList.toggle('live', !on); S.ended = on; if (!on) return; S.cardAt = performance.now(); document.exitPointerLock?.(); const T = tally, w = game.sets[0] > game.sets[1];
  $('who').textContent = two() ? w ? 'Đội bạn thắng' : 'Minh & Huy thắng' : w ? 'Bạn thắng' : 'Minh thắng'; $('sets').className = game.past.length > 1 ? 'many' : ''; $('sets').innerHTML = game.past.map((s) => `<div><b>${s[0]}</b><b>${s[1]}</b></div>`).join('');
  $('stats').innerHTML = [[T.won[0], 'điểm ăn trực tiếp'], [Math.round(T.fast[0]), 'km/h, cú nhanh nhất'], [T.long, 'chạm, loạt dài nhất']].map((r) => `<div><b>${r[0]}</b>${r[1]}</div>`).join(''); const step = { easy: 'normal', normal: 'hard' }[opt.level], up = w && step && !duel.on; if (w && !duel.on) { (opt.won ||= {})[opt.level] = (opt.won[opt.level] || 0) + 1; save(); }
  $('next').hidden = !up; $('again').classList.toggle('b', !!up); if (up) $('next').textContent = 'Lên mức ' + LV[step]; $(up ? 'next' : 'again').focus({ focusVisible: false });
}
const LV = { easy: 'Dễ', normal: 'Vừa', hard: 'Khó' };
$('end').addEventListener('click', (e) => { if (performance.now() - S.cardAt < 700) e.stopPropagation(); }, true); /* a click or a Space still meant for the rally */
$('next').onclick = () => { opt.level = { easy: 'normal', normal: 'hard' }[opt.level] || 'hard'; $('o-level').value = opt.level; levels(); save(); finish(false); drill(false); comes(); pause(false); };
$('again').onclick = () => { finish(false); drill(false); comes(); pause(false); }; $('e-menu').onclick = () => lobby();
function pause(on) { if (on && S.ended) return; const was = S.paused; if (on) { S.keys.clear(); touch.drop(); S.wish = S.ask = null; if (S.held) { S.held = false; if (user.state === 'wind') user.cancel(); } } else if (S.playing && S.paused && game.flying) S.wait = 1.2; /* back into a rally: a moment to find the shuttle again */ S.paused = on; document.body.classList.toggle('live', !on); if (on) { document.exitPointerLock?.(); if (!was || page.at === 'play') { $('feeds').hidden = !game.drill; page.go(S.playing ? 'stop' : 'home'); } } else { S.playing = true; page.go('play'); A.start(); A.volume(loud()); if (touch.on) fill(); else canvas.requestPointerLock?.()?.catch?.(() => {}); } }
$('back').onclick = () => pause(false);
/** On court, from the first screen. In doubles with all four: if the other two are still on their way, they are waited for in sight. */
$('go').onclick = async () => { if (opt.two && !two()) { const n = S.goes = (S.goes || 0) + 1; if (!await bring() || n !== S.goes || page.at !== 'home') return; } if (!S.playing) comes(true); pause(false); if (two() && (opt.seen2 || 0) < 2) { opt.seen2 = (opt.seen2 || 0) + 1; save(); setTimeout(() => { if (two() && !S.paused) msg('Vòng trắng là bạn', 2.6); }, 1300); } };
/** The two more men, asked for on the first screen: one line says that they are coming. False when they cannot. */
async function bring() {
  const say = (t) => { $('load').textContent = t; document.body.classList.toggle('coming', !!t); }; if (extra.length > 1) { if (!two()) { drill(false); home.wait(); } return true; } const tell = (k) => { if (opt.two && !two()) say('Nam và Huy đang ra sân' + (k ? ', ' + Math.min(99, Math.round(k * 100)) + ' %' : '')); }; S.tells = tell; tell(0);
  try { await four((k) => S.tells(k)); } catch (e) { opt.two = false; $('o-men').value = 1; save(); say('Chưa gọi được Nam và Huy. Kiểm tra mạng rồi chọn lại 2v2'); setTimeout(() => { if (!opt.two) say(''); }, 5000); return false; }
  say(''); if (opt.two && !two() && !S.playing && !duel.on) { drill(false); home.wait(); } return opt.two;
}
/** Back to the first screen: whatever was being played is over. */
function lobby() { finish(false); drill(false); S.playing = false; if (S.paused) page.go('home'); else pause(true); document.body.classList.remove('live'); home.enter(); } $('home').onclick = () => { if (!room.quits()) lobby(); };
// practice: the other player only feeds, nothing is scored, the learner's shots leave their marks on the floor
const marks = []; function spotAt(p, good) { let m = marks.length < 14 ? null : marks.shift(); if (!m) { m = new T.Mesh(new T.RingGeometry(.07, .11, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.renderOrder = 3; scene.add(m); } m.material.color.set(good ? 0xffffff : 0xff7a45); m.position.set(p.x, .012, p.z); m.visible = true; marks.push(m); marks.forEach((q, i) => { q.material.opacity = .25 + .65 * (i + 1) / marks.length; }); }
function drill(on) { game.drill = on ? { n: 0, hit: 0, in: 0, wait: FEEDS[opt.feed]?.wait } : null; marks.forEach((m) => { m.visible = false; }); if (user.state === 'wind') user.cancel(); S.held = false; S.ask = S.shot = null; S.endAt = 0; if (S.ended) finish(false); fresh(); lineup(!on && opt.two && !duel.on); men.forEach((p, i) => mind(i)?.rest()); pairs.fresh(); game.reset(on ? 1 : 0); place(); hud(); }
$('drillgo').onclick = () => { drill(true); pause(false); }; $('o-feed').value = opt.feed; $('o-feed').onchange = (e) => { opt.feed = e.target.value; save(); if (game.drill) game.drill.wait = FEEDS[opt.feed]?.wait; };
/** A match begins: they come walking on to the court, each to his place; here: from where they stand (beside the court, before the first one). */
function comes(here) { if (game.drill || duel.on || !manner[0].ways.ok) return; men.forEach((p, i) => { stand[i] = false; if (here) return manner[i].arrives(p.pos.x, p.pos.z, p.walk.yaw); const t = game.spot(i), s = Math.sign(t.z), h = Math.sign(t.x) || 1, k = i > 1 ? 1 : 0, x = t.x - h * (.5 + .5 * k) + (i & 1 ? .35 : -.25), z = s * Math.min(6.9, Math.abs(t.z) + 2.5 + .7 * k); manner[i].arrives(x, z, Math.atan2(t.x - x, t.z - z)); }); }
function place() { men.forEach((p, i) => { p.walk.pos.copy(game.spot(i)); p.walk.wasAt = null; }); for (const p of men) if (p.walk.action) { p.walk.action = null; p.walk.rate = 1; p.walk.clock = 0; } /* a step begun elsewhere does not carry him off again */ for (const p of men) Object.assign(p.walk.sim, { x: p.pos.x, z: p.pos.z, vx: 0, vz: 0, ax: 0, az: 0 }); }

// ---- one step of everything
const eye = V(), ray = { o: V(), d: V() }; let stepT = [0, 0];
/** A breath after the rally (longer for who clenches his fist or hangs his head), then he jogs back to his place. */
const goesOn = (p) => game.t - game.deadAt > (p.walk.action?.kind === 'act' ? 2.5 : 1.5) + (p.down5 || 0);
/** Player i while no rally is on: on his way to his place, or standing there. In practice the next feed comes at once: there he jogs. */
function idles(i, dt) { const p = men[i], m = manner[i], to = game.over ? p.pos : game.spot(i), set = game.state === 'serve', gives = game.giver === i; if (duel.on && i) return p.pos.distanceTo(to) < .4; /* the friend walks at his own machine */ if (game.drill || !m.ways.ok) return m.idle(dt, to, !!game.drill || (S.hurry || goesOn(p)) && !game.over, set, gives); m.mates = men.length > 2 ? men.filter((q, k) => k !== i && (k & 1) === (i & 1)) : []; let far = 0; if (!game.over) men.forEach((q, k) => { if ((k & 1) !== (i & 1)) far = Math.max(far, q.pos.distanceTo(game.spot(k))); }); return m.strolls(dt, to, S.hurry && !game.over, set, gives, far); }
function control(dt) {
  const I = user.input, held = game.state === 'serve' && game.bird.mode === 'hand', wait = game.state !== 'serve' ? null : null;
  if (S.nudgeEnd && game.t > S.nudgeEnd) { I.meetAt = I.lead = I.vin = S.lead = null; I.aim = 0; S.nudgeEnd = 0; } else if (S.lead && user.state === 'swing' && user.t < user.meet) settle(true);
  if (!pilot) {
    if (S.wish != null && !S.held && settled() && press(S.wish ? -1 : 1)) { S.btn = S.wish; S.wish = null; }
    const gone = astray(), k = gone ? NONE : S.keys, stick = !gone && S.stick, x = stick ? stick.x : (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0), z = stick ? stick.z : (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    if (behind()) S.yaw = Math.PI; // seen from behind, W is always toward the net, A and D are left and right on the picture; through the eyes the keys go where one looks
    const dv = wrap(S.yaw - Math.PI), live = game.flying && opt.follow > 0, { f, r } = facing(S.yaw);
    // eyes follow a coming shuttle, the body goes on facing the net: it turns only for a look far round
    const come = game.flying && game.last !== 0 && !game.bird.fell; S.square = ease(S.square ?? 0, come || user.state === 'swing' || user.state === 'wind' ? 1 : 0, 10, dt);
    I.eyes = !behind(); I.swift = 1; I.help = opt.help; I.yaw = Math.PI + dv * mix(mix(.32, GAZE, S.square), 1, live ? 0 : smooth(mix(.7, 1.15, S.square), mix(1.4, 1.9, S.square), Math.abs(dv))); I.speed = RUN; I.mx = f.x * z + r.x * x; I.mz = f.z * z + r.z * x; I.roll = behind() ? 0 : S.roll; I.free = false; I.to = null;
    const moving = x || z, off = game.state === 'point' || held; I.easy = false; I.soft = false; if (off && !moving && (user.state === 'ready' || user.state === 'recover' && game.state === 'point')) stand[0] = idles(0, dt); else if (off && moving) { stand[0] = user.pos.distanceTo(game.spot(0)) < .6; manner[0].led(dt, game.state === 'point' || game.giver === 0); }  if (off && moving && /^(act|trip)$/.test(user.walk.action?.kind)) user.walk.action.quit = true;
    // where the shuttle is met best: shown as a ring on the floor, the running is the player's alone
    S.plan = game.flying && !game.bird.fell && !held && game.last === 1 && yours() ? feet.think(game.bird.tr, game.bird.t0, game.t, wants()) : null;
    if (held && game.giver === 0 && (user.state === 'swing' || user.state === 'wind')) I.mx = I.mz = 0;
    { const k = held && game.giver === 0 && user.state === 'wind' ? (S.face || 1) : 0; if (!(held && game.giver === 0)) S.first9 = null; if (!k) S.set9 = null; else if (S.set9?.k !== k) S.set9 = { k, at: Math.min(game.t + .5, (S.first9 ??= game.t) + 1.5) }; }
    if (held && game.giver === 0 && !game.drill && user.state !== 'swing') { const [ox, oz] = astep(), l = Math.hypot(ox, oz); if (l > .03) { I.mx = ox / l; I.mz = oz / l; I.speed = Math.min(3.2, .7 + 3 * l); } else if (S.sv && game.t >= (S.set9?.at ?? 0)) { const v = S.sv; S.sv = null; if (user.state === 'wind') doServe(...v); } } else S.sv = null;
    if (held && moving && !game.drill && boxed() && !Math.hypot(...astep())) { const c = game.court(), X = c * user.pos.x; if (I.mx * c < 0 && X < .42 || I.mx * c > 0 && X > SIDE - .45) I.mx = 0; if (I.mz < 0 && user.pos.z < 2.62 || I.mz > 0 && user.pos.z > HALF - .5) I.mz = 0; const room = Math.min(I.mx * c < 0 ? X - .42 : I.mx * c > 0 ? SIDE - .45 - X : 9, I.mz < 0 ? user.pos.z - 2.62 : I.mz > 0 ? HALF - .5 - user.pos.z : 9); I.speed = Math.min(I.speed, .8 + 2.6 * Math.max(0, room)); }
    { const z = user.pos.z; if (I.mz >= 0 || z > 1.25) S.atNet = false; if (I.mz < 0 && (S.atNet ||= z < .7 + .34 * Math.max(0, -user.walk.vel.z))) I.mz = 0; } /* a run needs room to be stopped in before the net */ if (I.mz > 0 && user.pos.z > 9) I.mz = 0; { const s = Math.sign(user.pos.x); if (I.mx * s <= 0) S.atWall = false; else if (S.atWall ||= user.pos.x * s > 5.2 - .3 * Math.max(0, user.walk.vel.x * s)) I.mx = 0; } { const A = user.walk.action; if (A?.kind === 'jump' && Math.abs(user.pos.x) > 4.8 && A.vx * user.pos.x > 0) A.vx *= Math.exp(-7 * dt); }
    if (moving && user.state === 'wind' && game.flying && game.last === 1 && !user.walk.action && !game.bird.fell) stretch(V(I.mx, 0, I.mz).normalize(), .75); /* the long step belongs to the hit */
    const serving = held && game.giver === 0; if (!game.drop && user.state !== 'swing') user.serveAs = serving && (stand[0] || user.state === 'wind' || user.walk.action?.serve) ? (S.face || 1) < 0 ? 'bs' : 'fs' : null; if (serving) { I.ray = null; I.target = game.met(0); user.fixedSide = S.face || 1; } else if (user.state !== 'swing' || I.ray) { user.fixedSide = user.state === 'ready' ? 0 : I.turned || S.face || 0; const near = !behind() || user.state !== 'ready' || game.flying && game.last !== 0 && F.m && F.m.t - (game.t - F.at) < .7; I.ray = near ? ray : null; if (!near) I.target = V(user.pos.x, 1.24, user.pos.z).addScaledVector(f, .6).addScaledVector(r, .16); }
    I.due = game.flying && game.last === 1 && !game.bird.fell && yours() ? expect() : null;
    I.way = I.due ? { tr: game.bird.tr, e: game.t - game.bird.t0, at: (t) => { const p = game.t - game.bird.t0 + t < game.bird.tr.time ? at(game.bird.tr, game.t - game.bird.t0 + t) : null; return p && p.z > .3 ? V(p.x, p.y, p.z) : null; } } : null;
    if (behind()) hands(dt, f, r); else if (S.held && opt.help > .75 && user.state === 'wind' && I.due && I.due.t < user.strokeAt(clamp(user.hold / FULL, 0, 1)).time + .012) letGo();
    dives();
    // strings open to meet a shuttle that is nearly here
    const b = game.bird; user.alert = false; if (b.mode === 'fly' && game.last !== 0) { const p = at(b.tr, Math.min(b.tr.time, game.t - b.t0 + .16)); user.alert = V(p.x, p.y, p.z).distanceTo(user.P) < 1.1; }
  } else { pilot.home = !game.flying ? game.spot(0) : null; I.swift = 0; I.easy = false; pilot.update(game.t, dt, game.flying); if (!game.flying && (user.state === 'ready' || user.state === 'recover' && game.state === 'point')) stand[0] = idles(0, dt); if (held && game.giver === 0) autoServe(user, 0, pilot); }
  if (two()) pairs.step();
  const struck = game.flying && !game.bird?.served; /* a shuttle let fall for a high service has not been played yet */ bot.home = !struck ? game.spot(1) : null; other.input.easy = false; bot.update(game.t, dt, !game.drill && struck && game.last !== 1); if (!game.flying && (other.state === 'ready' || other.state === 'recover' && game.state === 'point')) stand[1] = idles(1, dt);
  for (let i = 2; i < men.length; i++) { const p = men[i], b = minds[i]; b.home = !struck ? game.spot(i) : null; p.input.easy = false; b.update(game.t, dt, struck && game.last !== (i & 1)); if (!game.flying && (p.state === 'ready' || p.state === 'recover' && game.state === 'point')) stand[i] = idles(i, dt); } if (two()) pairs.apart();
  { const w = !game.drill && game.state === 'serve' && !struck; men.forEach((p, i) => { p.walk.receive = w && game.taker === i; p.stood9 = p.walk.receive && !p.walk.easy && p.walk.action?.kind !== 'trip' ? (p.stood9 || 0) + dt : 0; }); } if (two() && game.flying) { const t = 1 - (game.last ?? game.server), left = pairs.until(t); if (game.last !== null) men.forEach((p, i) => { if ((i & 1) !== t && left < 9) manner[i].split(left, i === 0 && runs() && !pilot); }); } else if (game.flying && !game.drill) { const b = bot.plan, u = user.state === 'swing' ? user.meet - user.t : game.last === 1 && I.due ? I.due.t : game.last === 1 && F.m ? F.m.t - (game.t - F.at) : 9; if (game.last === 0 && b) manner[0].split(bot.t0 + b.t - game.t, runs() && !pilot); if (game.last === 1) manner[1].split(u, false); } if (game.state === 'serve' && !struck && !game.drill) { const s = men[game.giver], left = s.state === 'swing' ? s.meet - s.t : 9; if (left > -.05) men.forEach((p, i) => { if ((i & 1) !== game.server) manner[i].split(left, i === 0 && runs() && !pilot); }); } if (game.state === 'serve' && game.giver > 0 && game.bird.mode === 'hand' && !duel.on) autoServe(men[game.giver], game.giver, mind(game.giver));
  if (game.flying && game.bird.fell) for (const p of men) if (p !== user || pilot || !(p.input.mx || p.input.mz)) { p.input.easy = true; p.input.mx = p.input.mz = 0; p.input.to = null; } /* in the net: both see it, the rally is over before the shuttle is down */ if (!pilot) goes9();
  for (let i = 1; i < men.length; i++) gaze[i].step(game, dt); I.quick = !(pilot || behind()); if (!I.quick) gaze[0].step(game, dt); else { I.gaze = 1; I.look = user.pos.clone().addScaledVector(V(Math.sin(S.yaw) * Math.cos(S.pitch), Math.sin(S.pitch), Math.cos(S.yaw) * Math.cos(S.pitch)), 5).add(V(0, 1.5, 0)); }
}
/** A shuttle that has got past the player, or that he lets fall: where he stands the body goes round after it with the eyes, and the racket sinks as it comes down. His feet go only where the keys send them. */
function goes9() {
  const I = user.input, b = game.bird, on = game.flying && game.last === 1 && !b.fell && b.tr.end === 'floor' && b.tr.p.z > .3, G = S.let9; I.turn9 = null;
  if (I.mx || I.mz || user.state === 'wind' || user.state === 'swing' || !on && !(G && game.state === 'point' && game.t < game.deadAt + .7)) { S.let9 = null; return; }
  if (on) { const p = game.now(), left = b.tr.time - (game.t - b.t0), past = (!I.due || I.due.t < .06) && p.z > user.pos.z + .12 || left < .28, hd = wrap((user.actor.life.g?.y ?? Math.PI) - Math.PI); if (!G && !past) return; const a = wrap(Math.atan2(b.tr.p.x - user.pos.x, b.tr.p.z - user.pos.z) - Math.PI), g = S.let9 ||= { sg: Math.abs(a) > 2.5 ? (Math.abs(hd) > .35 ? Math.sign(hd) : Math.abs(a) > 2.8 ? -1 : Math.sign(a)) : Math.sign(a) || -1, turn: 0 }, q = a * g.sg; g.turn = g.sg * clamp((q < -.6 ? q + 2 * Math.PI : q) - .55, 0, 1.3); if (left < .3) I.easy = true; }
  I.turn9 = S.let9.turn;
}
/** The long step into a hit: only while the racket is drawn back, only the way the player is already running, only for a shuttle that running misses. */
function stretch(along, fit) {
  const b = game.bird, e = game.t - b.t0; let best = null;
  for (let t = .18; t < .62; t += .02) { const p = at(b.tr, e + t); if (e + t > b.tr.time - .03 || p.y < .16) break; if (p.y > 1.9 || p.z < .1) continue; const X = V(p.x, p.y, p.z), Y = X.clone().sub(user.ahead(t, .9)), m = user.arm(Y); if (m.d <= m.R + .06 && p.y > 1.1) return; if (p.y > 1.3) continue; const v = -Math.abs(t - .4) - Math.abs(p.y - .8) * .15; if (!best || v > best.v) best = { v, X, t }; }
  if (best && best.t < .47) user.stretch(best.X, best.t, along, fit);
}
/** A low shuttle in his court that neither his legs nor a long step get to: with the button held, or just let go of, he flies at it by himself, and so he does on Space. The keys choose nothing here; as long as there is time to run he runs. */
function dives() {
  const most = duel.on ? 1.6 : 9; /* the one switch for a match over the line: a shuttle is told slower by no more than this (the friend's page tells it just as slow: Duel.on_ease) */
  const b = game.bird, I = user.input; if (!game.flying || game.last !== 1 || b.fell || !yours() || !/^(ready|recover|wind|swing)$/.test(user.state) || user.serveAs) return; const asked = S.ask && !S.ask.used && behind(), held = S.held && user.state === 'wind' || asked, soon = game.t - (S.clicked ?? -9) < .4, space = game.t - (S.spaced ?? -9) < .4; if (!held && !soon && !space) return;
  const tr = b.tr, e = game.t - b.t0, left = tr.time - e, box = game.count === 1 && !game.drill ? game.court() : null; if (left > .95 || tr.end !== 'floor' || tr.p.z < .3 || !inCourt(tr.p, 1, box) || user.state === 'swing' && user.t < user.meet - .05 && S.lead) return;
  const A = user.walk.action, L = DV.lacks(user, tr, e, I.mx || I.mz ? I.speed : 0), late = left < .32; if (A?.kind === 'stroke' && user.state !== 'wind' && user.t < .2) return; let q = null;
  if (!late) { if (L < -1.5 || user.sought && user.clock - (user.soughtAt ?? -9) < .12 && user.fits(user.sought)) return; q = DV.seek(user, tr, e, { net: Math.PI, side: S.face || 0 }); if (q && (q.early || q.c > 1.5 && left > .5 || (S.looks = (S.looks || 0) + 1) % 2 && left > .4 || DV.misses(user, tr, e) < .12)) return; }
  let slow = null; if (!q) { /* neither legs nor a dive in time: the last bit of the flight is told slower, just as much as he needs to be there. As long as he still runs towards it he waits: every step makes it less */
    const dx = tr.p.x - user.pos.x, dz = tr.p.z - user.pos.z, l = Math.hypot(dx, dz), on = (user.walk.vel.x * dx + user.walk.vel.z * dz) / (l || 1); if (left > (on > 1.5 ? .4 : .52) || left < .1 || l > 4.2) return; const fits = user.sought && user.clock - (user.soughtAt ?? -9) < .12 && user.fits(user.sought);
    if (l > 1.25 && (L > -.12 || !I.due && l > 1.4)) for (const k of opt.help > .3 ? [1.1, 1.25, 1.4, 1.6, 1.8, 2.05, 2.3] : [1.1, 1.25]) { if (k > most) break; if (left * k < .33) continue; const T = DV.eased(tr, e, k), w = DV.seek(user, T, e, { net: Math.PI, side: S.face || 0, far: 0, least: 1.1, tmax: .8 }); if (w) { q = w; slow = T; break; } }
    if (!q) { if (opt.help > .3 && !tr.slow && !fits && left < .5 && l < 3.7 && user.state !== 'swing') { /* one question a picture, from hardly slower to twice as slow, then again */ const E = S.ez?.b === b ? S.ez : S.ez = { b, i: 0 }, ks = [1, 1.15, 1.35, 1.6, 1.9]; while (E.i < 5 && left * ks[E.i] < .28) E.i++; const k = Math.min(most, ks[E.i % 5]); E.i = (E.i + 1) % 5; if (left * k >= .28) { const T = k > 1 ? DV.eased(tr, e, k) : tr; if (DV.reached(user, T, e, { last: 3 }) !== null) { if (k > 1) Object.assign(tr, T); E.i = 0; } } } return; } }
  if (user.dive(q, DV.lift(q.X, 1, behind() ? S.aim : null, Math.random, .7))) { if (slow) Object.assign(tr, slow); if (behind()) S.ask = S.ask?.down ? { ...S.ask, used: true } : null; else if (S.held) { S.held = false; S.wish = S.btn; } /* a button still down winds up again once he stands */ S.lead = I.lead = I.vin = I.meetAt = null; S.spaced = S.clicked = -9; tally.dives = (tally.dives || 0) + 1; }
}
function autoServe(p, i, b) { if (game.drop || p.state === 'swing') return; b.next ??= b.service(); const there = p.pos.distanceTo(game.spot(i)) < .33; p.serveAs = there || p.state !== 'ready' ? (b.next.z < 3 || b.next.name === 'flick') && !game.drill ? 'bs' : 'fs' : null; p.input.target = game.met(i); p.fixedSide = p.serveAs === 'bs' ? -1 : 1; b.serveAt ??= game.t + 1.4; if (!game.drill && !duel.on && game.t - game.since < (game.score[0] + game.score[1] ? 1.8 : 5) && men.some((q, k) => (k & 1) !== (i & 1) && q.walk.action?.kind === 'trip')) b.serveAt = Math.max(b.serveAt, game.t + .7); /* nobody serves to one who is still walking in */ if (game.t < b.serveAt - .5) return; if (p.state === 'ready' && there && (game.drill || p.walk.action?.serve && p.walk.action.t > .85 /* he has taken up his stance */ && (duel.on || (men[game.taker]?.stood9 ?? 9) > .7 /* and so has the other */) || game.t > b.serveAt + 2.5)) { p.press(); b.serveAt = game.t + .5; } else if (p.state === 'wind' && game.t >= b.serveAt && !game.drop) { const c = b.next; doServe(p, i, c.z < 3 ? .1 : .85, 0, game.drill ? null : c); b.serveAt = b.next = undefined; } }
/** The air of a swing, loudest as the strings meet the shuttle; the shirt with it, and now and then the breath on a hard stroke overhead. */
function air(p, i) {
  const left = p.state === 'swing' ? p.meet - p.t : 9; if (left > 1) { p.blew = false; return; } if (p.blew || left > A.LEAD + .02) return; p.blew = true; if (i && p.p < .5) return;
  const X = heard(p.pos, i ? 0 : .8), o = { power: p.serveAs ? p.p * .6 : p.p, at: Math.max(.001, left / (duel.on ? 1 : (opt.slow ? .6 : 1) * (S.pace ?? 1))), ...X }; A.play('swing', o); if (i) return;
  if (p.p > .35) A.play('cloth', o); if (p.p > .75 && game.flying && game.now().y > 1.9 && game.t - (p.puff ?? -9) > 4) { p.puff = game.t; A.play('breath', { ...X, power: p.p }); }
}
function step(dt) { if (!(dt > 0)) return; /* no time has gone by: nothing to do, and speeds would be divided by it */
  control(dt); for (const p of men) { p.input.lull = game.state === 'point'; p.update(dt); } game.update(dt);
  men.forEach(air); men.forEach((p, i) => { const D = p.dv; if (!D || !D.landed || D.heard) return; D.heard = true; A.play('dive', { power: clamp((D.v1 - 2) / 3.5, .2, 1), ...heard(p.pos, i ? 0 : 1.2) }); if (!i) S.kick = 1.6 * opt.shake; }); /* chest and forearm come down, and he slides on */
  if (game.last === null && game.flying && game.bird.served) { /* the drop itself: nobody to warn */ }
  men.forEach((p, i) => { const w = p.walk, sp = Math.hypot(w.vel.x, w.vel.z); for (let s = 0; s < 2; s++) { const on = w.con[s] > 0; p.was ??= [1, 1]; p.air ??= [0, 0]; p.trod ??= -1; p.slid ??= -9; if (!on) p.air[s] += dt; /* the shuttle is what one listens to: only a real run is heard, every other foot of it, never on top of a hit; the opponent only when he hurries */ if (on && !p.was[s] && opt.steps > 0 && !(last && game.t - last.t < .16) && (sp > (i ? 2.6 : 1.7) && p.air[s] > .07 && game.t - p.trod > (i ? .95 : .75) || w.action && game.t - p.trod > .8)) { p.trod = game.t; const gain = opt.steps; const at = heard(p.pos, i ? 0 : 1.5); at.pan += s ? .04 : -.04; const big = w.action ? .45 : 0; A.play(w.action?.kind === 'jump' ? 'land' : 'step', { power: clamp(.12 + big + sp / 7, 0, 1), gain, ...at }); const turn = Math.hypot(w.sim.ax, w.sim.az); if (game.t - p.slid > 4 && w.action?.kind === 'lunge') { p.slid = game.t; A.play('squeak', { power: clamp(turn / 30, .2, .7), gain, ...at }); } } p.was[s] = on ? 1 : 0; if (on) p.air[s] = 0; } });
}
// ---- picture
const shA = V(0, 1, 0), qa = new T.Quaternion(), qb = new T.Quaternion();
/** How far off its true way the shuttle is drawn (m): p where it really is. Before a stroke it goes over to the strings that will be seen there (Player.lead), after it back again. Only a picture: nothing but drawBird asks for it. */
/** Who hits it next, as far as one can tell. */
const striker = () => { if (game.last === null) return men[game.giver]; const t = 1 - game.last; if (!two()) return men[t]; const k = men.findIndex((p, i) => (i & 1) === t && p.state === 'swing' && p.t < p.meet); return men[k >= 0 ? k : pairs.taker(t) ?? t]; };
const astrayed = { v: V(), a: V(), b: V(), want: null, phase: 'free', tr: null, t: -9, len: .3 }, strayed = V();
function aside(p) {
  const e = astrayed, b = game.bird, now = game.t, free = () => { if (e.phase !== 'free') { e.phase = 'free'; e.a.copy(e.v); e.t = now; } return e.v.copy(e.a).multiplyScalar(1 - smooth(0, .25, now - e.t)); };
  if (b.mode !== 'fly' || !b.tr) { e.tr = null; e.want = null; if (b.mode === 'hand') { e.a.set(0, 0, 0); e.phase = 'free'; } return free(); }
  if (e.tr !== b.tr) { /* hit: it leaves the strings one sees and is back on its true way a quarter of a second later */ e.tr = b.tr; if (e.phase === 'led' && e.want) e.v.copy(e.want); e.phase = 'hit'; e.want = null; free(); }
  const P = striker(), L = P.ld, A = P.walk.action, swings = P.state === 'swing', left = swings ? P.meet - P.t : A?.due ?? 9, X = left > 0 && left < .5 ? ((q) => V(q.x, q.y, q.z))(at(b.tr, now - b.t0 + left)) : null;
  if (X && swings && L && L.on9 === P.shape) { if (e.phase !== 'led') { e.phase = 'led'; e.b.copy(e.v); e.len = clamp(left, .03, .36); } const D = X.sub(L.mid), k = mix(.35, 1, smooth(.15, .3, D.length())) /* a clean hit is seen near the middle of the strings, a miss is seen as a miss */; e.want = L.off.clone().addScaledVector(D, k - 1); const w = smooth(0, 1, 1 - left / e.len); return e.v.copy(e.b).multiplyScalar(1 - w).addScaledVector(e.want, w); }
  if (X && !swings && left < .36 && A.kind === 'stroke' && P.state !== 'recover') { const o = P.strays(X); if (o) { /* still held back: what will be missing is reckoned from the performance alone */ if (e.phase === 'free') { e.phase = 'pre'; e.b.copy(e.v); e.len = Math.max(.12, left); } const w = smooth(0, 1, 1 - left / e.len); return e.v.copy(e.b).multiplyScalar(1 - w).addScaledVector(o, w); } }
  return free();
}
function drawBird() {
  const b = game.bird; const sv = men[game.giver]; if (b.mode === 'hand' && (sv.fetching || sv.fetch === undefined /* the very first frame */)) { shuttle.visible = !!S.lies; halo.visible = false; return; } /* the last one lies where it fell until the next has come out of the pocket */ const p = b.p && (b.mode === 'fly' ? game.now() : b.p); shuttle.visible = !!p; if (!p) return; S.lies = b.mode === 'dead'; shuttle.position.set(p.x, p.y, p.z).add(strayed.copy(aside(p))); let d = V(-p.vx, -p.vy, -p.vz); if (d.lengthSq() < .01) d.set(0, 1, 0); d.normalize(); if (b.mode === 'dead') d.set(.93, .32, .2).normalize(); shuttle.quaternion.setFromUnitVectors(shA, d);
  if (b.mode === 'fly' && b.from) { const v0 = Math.hypot(p.vx, p.vy, p.vz), T0 = clamp(.29 / v0, .006, .035), e = game.t - b.t0; if (e < T0 * 6) { const a = b.from.clone().normalize(); if (e < T0) shuttle.quaternion.setFromUnitVectors(shA, a).slerp(qa.setFromUnitVectors(shA, d), smooth(0, 1, e / T0)); else { const ax = a.cross(d).normalize(); shuttle.quaternion.premultiply(qb.setFromAxisAngle(ax, .5 * Math.exp(-(e - T0) / (T0 * 2)) * Math.sin((e - T0) / T0 * 2.4))); } } shuttle.rotateY(e * 40); }
  const far = cam.position.distanceTo(shuttle.position); shuttle.scale.setScalar(behind() ? clamp(far * .17, 1, 1.45) * mix(1, 1.3, opt.draw) : clamp(far * .2, 1, 1.75) * mix(1, clamp(far * .22, 1, 2.1), opt.draw)); /* far off it is drawn larger than it is, so that the eye keeps it; within reach it has its true size */
  halo.visible = opt.draw > 0 && b.mode === 'fly' && playing() && !pilot; if (halo.visible) { halo.position.copy(shuttle.position); halo.scale.setScalar(far * (behind() ? .062 : .085) * Math.tan(cam.fov * Math.PI / 360)); halo.material.opacity = opt.draw * .9 * smooth(1.3, 3, far); halo.material.color.set(game.last === 1 && yours() ? 0xffe18a : 0xffffff); }
}
/** A thin ring round the shuttle while it is far off, the same size on the screen wherever it is. */
const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 62); r.addColorStop(0, '#fff0'); r.addColorStop(.62, '#ffffff10'); r.addColorStop(.8, '#ffffffd0'); r.addColorStop(.88, '#ffffffd0'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); s.renderOrder = 6; s.visible = false; scene.add(s); return s; })();
/** A light trail behind the shuttle, and a ring where a coming one will land: yellow inside, orange when it may be left alone. */
const TR = 16, trail = { p: [], g: new T.BufferGeometry() }; trail.g.setAttribute('position', new T.BufferAttribute(new Float32Array(TR * 6), 3)); trail.g.setAttribute('color', new T.BufferAttribute(new Float32Array(TR * 8), 4)); { const ix = []; for (let i = 0; i < TR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); trail.g.setIndex(ix); }
trail.m = new T.Mesh(trail.g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); trail.m.frustumCulled = false; trail.m.renderOrder = 4; scene.add(trail.m);
const ringMat = new T.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), landRing = new T.Mesh(new T.RingGeometry(.05, .1, 28).rotateX(-Math.PI / 2), ringMat); landRing.renderOrder = 3; landRing.visible = false; scene.add(landRing);
const flatMat = (o) => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, ...o }), standAt = new T.Group(), standRim = new T.Mesh(new T.RingGeometry(.36, .43, 56).rotateX(-Math.PI / 2), flatMat({ color: 0xffd23c, opacity: .95 })), standIn = new T.Mesh(new T.CircleGeometry(.36, 48).rotateX(-Math.PI / 2), flatMat({ color: 0xffd23c, opacity: .16 })); standRim.renderOrder = standIn.renderOrder = 3; standAt.add(standRim, standIn); standAt.visible = false; scene.add(standAt);
/** Doubles: which of the two in red one is. A white ring goes with his feet. */
const youAt = new T.Mesh(new T.RingGeometry(.44, .49, 56).rotateX(-Math.PI / 2), flatMat({ color: 0xffffff, opacity: .85 })); youAt.renderOrder = 3; youAt.visible = false; scene.add(youAt);
/** "Mine": the partner says so over his head, always when he takes one that was the player's, otherwise only while doubles are new. */
function calls() {
  const c = two() && !pilot && !S.paused && !S.ended && pairs.called, e = $('call'), on = c && game.flying && game.last === 1 && !game.bird.fell && c.tr === game.bird.tr && pairs.taker(0) === 2 && game.t - c.at < 1.1 && (c.takes || c.seen || (opt.heard2 || 0) < 8); youAt.visible = two() && !pilot && !S.ended && !S.paused && S.playing; if (youAt.visible) youAt.position.set(user.pos.x, .011, user.pos.z); e.hidden = !on; if (!on) return;
  if (!c.seen) { c.seen = true; opt.heard2 = (opt.heard2 || 0) + 1; save(); } const X = extra[0].actor.X[extra[0].actor.i.Head]; pt.set(X.x, X.y + .36, X.z).project(cam); const W = innerWidth, half = e.offsetWidth / 2 + 8; e.style.transform = `translate(${clamp((.5 + pt.x / 2) * W, half, W - half).toFixed(1)}px,${((.5 - pt.y / 2) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
}
/** The mark on the other court: a ring with a cross on the floor, and because that floor is seen nearly edge-on a slim light over it with a small arrow pointing down. The longer the button is held the warmer it glows. */
const HUE = { cool: 0xff2f45, warm: 0xffb01f };
const mark = (() => {
  const g = new T.Group(), flat = flatMat({ color: HUE.cool, opacity: .95, side: T.DoubleSide, toneMapped: false }), fill = flatMat({ color: HUE.cool, opacity: .3, toneMapped: false }), ring = new T.Mesh(new T.RingGeometry(.3, .4, 48).rotateX(-Math.PI / 2), flat), bars = [0, 1, 2, 3].map((i) => { const b = new T.Mesh(new T.PlaneGeometry(.075, .3).rotateX(-Math.PI / 2).translate(0, 0, .45), flat); b.rotation.y = i * Math.PI / 2; return b; }), dot = new T.Mesh(new T.CircleGeometry(.3, 32).rotateX(-Math.PI / 2), fill);
  const c = document.createElement('canvas'); c.width = 32; c.height = 128; const x = c.getContext('2d'), p = x.createImageData(32, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 32; i++) { const u = Math.abs(i - 15.5) / 15.5, v = 1 - j / 127, k = (j * 32 + i) * 4; p.data[k] = p.data[k + 1] = p.data[k + 2] = 255; p.data[k + 3] = 255 * (.85 * Math.exp(-u * u * 26) + .3 * Math.exp(-u * u * 5)) * (1 - v) * smooth(0, .12, 1 - u); } x.putImageData(p, 0, 0);
  const beam = new T.Mesh(new T.PlaneGeometry(.42, 1.7).translate(0, .85, 0), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color: HUE.cool, transparent: true, depthWrite: false, toneMapped: false })), arrow = new T.Mesh(new T.ConeGeometry(.16, .36, 4, 1).rotateX(Math.PI), new T.MeshBasicMaterial({ color: HUE.cool, transparent: true, opacity: .98, toneMapped: false })), rim = new T.Mesh(new T.ConeGeometry(.2, .45, 4, 1).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0x0c2a33, transparent: true, opacity: .55, side: T.BackSide, toneMapped: false }));
  g.add(ring, ...bars, dot, beam, arrow, rim); ring.renderOrder = dot.renderOrder = 3; bars.forEach((b) => { b.renderOrder = 3; }); beam.renderOrder = 4; rim.renderOrder = 5; arrow.renderOrder = 6; g.visible = false; scene.add(g); return { g, flat, fill, beam, arrow, rim, cool: new T.Color(HUE.cool), warm: new T.Color(HUE.warm), c: new T.Color() };
})();
function sight() {
  const on = behind() && !pilot && !S.paused && !S.ended; mark.g.visible = on; if (!on) return null; const A = target(), w = serving() ? user.charge : pulled(), h = 1.9 + .05 * Math.sin(performance.now() / 420) - .14 * w; mark.g.position.set(A.x, .014, A.z); mark.c.copy(mark.cool).lerp(mark.warm, w); for (const m of [mark.flat, mark.fill, mark.beam.material, mark.arrow.material]) m.color.copy(mark.c);
  { const k = clamp(cam.position.distanceTo(mark.g.position) * Math.tan(cam.fov * Math.PI / 360) / 5.2, 1, 2.4); mark.arrow.scale.setScalar(k); mark.rim.scale.setScalar(k); mark.beam.scale.x = k; } /* the same size on the picture from near and far */
  mark.beam.rotation.y = Math.atan2(cam.position.x - A.x, cam.position.z - A.z); mark.arrow.position.y = mark.rim.position.y = h; mark.arrow.rotation.y = mark.rim.rotation.y = performance.now() / 900; return A;
}
function landing() { const b = game.bird; if (!game.flying || b.fell || game.last === null) return null; const p = b.tr.p, s = game.last === 0 ? -1 : 1; if (b.tr.end !== 'floor' || s * p.z < 0) return null; const box = game.count === 1 && !game.drill ? s * game.court() : null; return { x: p.x, z: p.z, out: !inCourt(p, s, box) }; }
function signs() {
  const fly = game.flying && !pilot, P = trail.p; if (!fly) P.length = 0; else { P.unshift(shuttle.position.clone()); if (P.length > TR) P.pop(); } trail.m.visible = P.length > 2;
  if (trail.m.visible) { const a = trail.g.attributes.position, c = trail.g.attributes.color, side = V(), to = V(), mineNow = game.last === 1; for (let i = 0; i < TR; i++) { const q = P[Math.min(i, P.length - 1)], n = P[Math.min(i + 1, P.length - 1)], m = P[Math.max(0, Math.min(i, P.length - 1) - 1)]; side.copy(m).sub(n).cross(to.copy(cam.position).sub(q)).normalize().multiplyScalar(.012 + .0026 * q.distanceTo(cam.position)).multiplyScalar(1 - i / TR); a.setXYZ(i * 2, q.x + side.x, q.y + side.y, q.z + side.z); a.setXYZ(i * 2 + 1, q.x - side.x, q.y - side.y, q.z - side.z); const o = i < 1 ? 0 : .5 * (1 - i / TR); for (const v of [i * 2, i * 2 + 1]) c.setXYZW(v, 1, mineNow ? .93 : 1, mineNow ? .45 : 1, o); } a.needsUpdate = c.needsUpdate = true; }
  const L = opt[chart()] || opt.guide ? landing() : null, inc = L && game.last === 1; landRing.visible = !!inc && !pilot; if (inc) { landRing.position.set(L.x, .013, L.z); ringMat.color.set(L.out ? 0xff7a45 : 0xffffff); landRing.scale.setScalar(L.out ? 2.2 + .3 * Math.sin(game.t * 9) : 1); if (L.out && S.told !== game.bird.tr && game.t - game.hitAt > .12) { S.told = game.bird.tr; msg('Ra ngoài, để rơi', 1.1); } }
  { // where to stand: it fills up as he comes near, and is green once he stands in it
    const p = opt.guide && inc && !L.out && !pilot && S.plan, on = p && game.bird.t0 + p.t - game.t > .08; standAt.visible = !!on; if (on) { const d = p.at.distanceTo(user.pos), near = smooth(1.6, .3, d), at = d < .42; standAt.position.set(p.at.x, .012, p.at.z); standAt.scale.setScalar(at ? 1 : 1 + .07 * Math.sin(game.t * 8)); standIn.material.opacity = mix(.1, .42, near); standRim.material.color.set(at ? 0x7dff8a : 0xffd23c); standIn.material.color.set(at ? 0x7dff8a : 0xffd23c); } }
  return L;
}
/** The view goes with the shuttle: with it while it is far, on to the place where it can be met as it comes near, and after the
 *  player's own hit with it to the other side. The pointer stays the player's: nothing here moves it over the picture. */
const pt = V(); const F = { vy: 0, vp: 0, lock: 0, m: null, at: 0 };
/** Where a coming shuttle will be met, looked at again twenty times a second. */
function watch() { if (!(game.flying && game.last !== 0 && yours())) { F.m = null; F.tr = null; } else if (game.t - F.at > .05 || F.tr !== game.bird.tr) { F.m = soon(); F.at = game.t; F.tr = game.bird.tr; } }
/** Within reach from here, or, while he is still on his way, where the ring on the floor says. */
function soon() { { const A = user.walk.action, D = user.input.due; if (D && D.t > .03 && !pilot && game.last === 1 && user.state === 'wind' && A?.kind === 'stroke' && !A.serve) return { p: { x: D.P.x, y: D.P.y, z: D.P.z }, t: D.t }; } const m = meeting(), p = S.plan, left = p && game.last === 1 ? game.bird.t0 + p.t - game.t : 0; if (m && m.g === undefined || !p || pilot || left < .1) return m; return { p: { x: p.P.x, y: p.P.y, z: p.P.z }, t: left, far: true }; }
function follow(dt) {
  const w = opt.follow; let y = null, p = null, gain = 0; if (w <= 0) { F.vy = F.vp = F.lock = 0; return; }
  const dir = (X) => { const x = X.x - eye.x, z = X.z - eye.z, h = Math.hypot(x, z); return { y: Math.atan2(x, z), p: Math.atan2(X.y - eye.y, h), h }; }, coming = game.flying && game.last !== 0;
  if (game.flying) {
    const b = game.now(), D = dir(b);
    if (!coming) { const o = other.pos, O = dir({ x: o.x, y: 1.4, z: o.z }), k = .22 * smooth(.2, .8, game.t - game.hitAt); y = D.y + wrap(O.y - D.y) * k; p = clamp(mix(D.p, O.p, k), -.5, .8); gain = 6; }
    else {
      const m = F.m, left = m ? m.t - (game.t - F.at) : 9, near = m ? .75 * smooth(.45, .16, left) : 0; y = D.y; p = D.p; let hold = smooth(.3, .95, D.h); // straight above there is no left or right
      if (m) { const M = dir(m.p); y = wrap(y + wrap(M.y - y) * Math.max(near, 1 - hold)); p = mix(p, M.p, near); hold = Math.max(hold, smooth(.15, .5, M.h) * near); }
      p = clamp(p - .03, -1.0, 1.15); gain = 10 * Math.max(.15, hold);
    }
  } else {
    const b = game.bird.p, dead = game.state !== 'serve' && b, on = dead ? 1 : smooth(.05, .4, game.t - game.since);
    if (b && (dead || game.server === 1)) { const D = dir(b); y = D.y; p = clamp(D.p, -.5, .3) * (dead ? 1 : .8); gain = dead ? 4 : 3.4 * on; } else { y = Math.PI; p = -.06; gain = 3 * on; }
  }
  y = Math.PI + clamp(wrap(y - Math.PI), -2.5, 2.5);
  const ey = wrap(y - S.yaw), ep = p - S.pitch, dead = (e, d) => Math.sign(e) * Math.max(0, Math.abs(e) - d), k = 1 - Math.exp(-dt * 18), busy = clamp(1 - S.hand * .16, .5, 1); // a quick hand has the right of way
  F.lock += ((coming ? w : .6 * w) - F.lock) * (1 - Math.exp(-dt * 8));
  F.vy += (clamp(dead(ey, coming ? .03 : .06) * gain * w * busy, -7, 7) - F.vy) * k; F.vp += (clamp(dead(ep, coming ? .03 : .06) * gain * w * busy, -5, 5) - F.vp) * k; S.yaw += F.vy * dt; S.pitch = clamp(S.pitch + F.vp * dt, -1.15, 1.2); S.hand *= Math.exp(-dt * 9);
}
/** The pointer is drawn to where the shuttle will be met, the more so the nearer it is, and lets go the moment the hand moves. */
/** Where the pointer waits on the picture from behind: in front of the player, on the racket's side. */
function rest() { const X = pt.set(user.pos.x + .32, 1.45, user.pos.z - .6).project(cam); return { x: X.x, y: X.y }; }
function draw(dt) {
  if (!(opt.draw > 0) || !game.flying || user.state === 'swing' || !playing()) return;
  { // while the shuttle is far the racket waits low on its side, out of the way of the eyes
    const far = game.last === 0 ? smooth(.25, .5, game.t - game.hitAt) : game.last === 1 && F.m && user.state === 'ready' ? smooth(.75, 1, F.m.t - (game.t - F.at)) : 0, k = 1 - Math.exp(-dt * 5 * far * opt.draw * clamp(1 - S.hand * .9, 0, 1)); const R = behind() ? rest() : { x: .3, y: -.3 }; S.cx += (R.x - S.cx) * k; S.cy += (R.y - S.cy) * k; if (game.last !== 1) return;
  } const m = F.m, left = m ? m.t - (game.t - F.at) : 9; if (!m) return;
  const X = pt.set(m.p.x, m.p.y, m.p.z).project(cam); if (X.z > 1) return; const pull = opt.draw * smooth(1.1, .25, left) * clamp(1 - S.hand * .9, 0, 1) * (Math.hypot(X.x - S.cx, X.y - S.cy) < 1.5 ? 1 : 0), k = 1 - Math.exp(-dt * 11 * pull);
  const bx = behind() ? .95 : .72, by = behind() ? .93 : .74; S.cx += (clamp(X.x, -bx, bx) - S.cx) * k; S.cy += (clamp(X.y, -by, by) - S.cy) * k;
}
function camera(dt) {
  watch(); me.eyes(eye); const first = S.view === 0; firstEye = first; face(!first);
  if (first) {
    if (pilot) { const b = game.now?.(); if (game.bird.p && b) { const y = Math.atan2(b.x - eye.x, b.z - eye.z), dv = clamp(wrap(y - Math.PI), -.7, .7); S.yaw = ease(S.yaw, Math.PI + dv * .8, 5, dt); S.pitch = ease(S.pitch, clamp(Math.atan2(b.y - eye.y, Math.hypot(b.x - eye.x, b.z - eye.z)) * .7 - .08, -.5, .36), 5, dt); } }
    else { follow(dt); draw(dt); }
    if (!pilot && game.state === 'serve' && game.giver === 0 && game.bird.mode === 'hand' && game.t - game.since < 1.6) S.pitch = ease(S.pitch, -.42, 3.2, dt); // down to the shuttle in the hand
    S.kick *= Math.exp(-dt * 13); const off = V(Math.sin(S.yaw), 0, Math.cos(S.yaw)).multiplyScalar(opt.lens).add(V(0, .05, 0)), rel = eye.clone().sub(user.pos); S.eye = S.eye ? S.eye.lerp(rel, 1 - Math.exp(-dt * 24)) : rel;
    cam.position.copy(user.pos).add(S.eye).add(off); const t = game.t; cam.rotation.set(S.pitch + S.kick * .018 * Math.sin(t * 95) + .0022 * Math.sin(t * 1.7) * opt.shake, S.yaw + Math.PI + S.kick * .01 * Math.sin(t * 71 + 1), S.kick * .014 * Math.sin(t * 83 + 2) + clamp(-user.walk.vel.x * .004, -.012, .012) * opt.shake);
    cam.fov = opt.fov;
  } else if (S.ended) { // round to his face, a little to the left of the picture so that the card has its place
    S.tour = Math.min(1, (S.tour || 0) + dt / 3.2); const u = smooth(0, 1, S.tour), p = user.pos, a = u * Math.min(2.65, Math.acos(clamp((.75 - p.z) / 2.7, -1, 1))) /* never through the net: close to it he is seen from the side */, d = mix(opt.dist, 2.7, u), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, r = V(Math.cos(a), 0, -Math.sin(a)); cam.position.set(x, mix(2.5, 1.55, u), z); { const w = cam.aspect < .8 ? 0 : .62 * u; cam.lookAt(p.x + r.x * w, mix(1.3, w || !u ? 1.08 : .42, u), p.z + r.z * w); cam.fov = cam.aspect < .8 ? 64 : mix(52, 44, u); } /* upright he stands in the upper half, over his score */
  } else if (behind()) { S.hand *= Math.exp(-dt * 9); backCam(dt); }
  else { const p = user.pos, a = [0, .35, -1.57, 2.5][S.view] + S.orbit, d = [0, 3.4, 4.4, 4][S.view]; cam.position.set(p.x + Math.sin(a) * d, [0, 1.95, 1.35, 1.7][S.view], p.z + Math.cos(a) * d); cam.lookAt(p.x, 1.05, p.z); cam.fov = 48; }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  ray.o.copy(first ? cam.position : eye); if (behind()) { const h = Math.tan(cam.fov * Math.PI / 360); ray.o.copy(cam.position); ray.d.set(S.cx * h * cam.aspect, S.cy * h, -1).normalize().applyQuaternion(cam.quaternion); return; }
  const h = Math.tan(opt.fov * Math.PI / 360); ray.d.set(S.cx * h * cam.aspect, S.cy * h, -1).normalize().applyEuler(new T.Euler(S.pitch + (first && !pilot ? F.vp * dt : 0), S.yaw + Math.PI + (first && !pilot ? F.vy * dt : 0), 0, 'YXZ')); /* the racket is posed for the next picture: the pointer's line is where the view will be by then */
}
/** Behind the player, facing the net, always: it goes with him a little late, as somebody carrying a camera would, never turns with the mouse, and opens and
 *  tilts just enough to keep a high shuttle, the player and the floor in the picture. */
function backCam(dt) {
  const p = user.pos, tall = cam.aspect < .8, pair = two() /* over his partner's head, and with the wider court in the picture */, hi = S.view === 5 || tall || pair, D = tall ? 6.5 + .5 * (opt.dist - 4.2) + (S.view === 5 ? .7 : 0) + (pair ? .5 : 0) : pair ? 5.9 + .5 * (opt.dist - 4.2) + (S.view === 5 ? .7 : 0) : hi ? 5.4 : opt.dist, Y = tall ? 4.9 + (S.view === 5 ? .7 : 0) + (pair ? .3 : 0) : pair ? 4.25 + (S.view === 5 ? .7 : 0) : hi ? 4.1 : 1.5 + .255 * D, C = S.cam ||= { x: p.x, z: p.z, vx: 0, vz: 0, up: 0, half: 26 * Math.PI / 180, kx: 0, ky: 0, vh: 0, vu: 0, far: 0, vf: 0, turn: 0, vt: 0 };
  const spring = (k, v, g, w) => { const a = w * w * (g - C[k]) - 2 * w * C[v]; C[v] += a * dt; C[k] += C[v] * dt; }; const n = Math.max(1, Math.ceil(dt * 120)), back7 = C.back7 = ease(C.back7 || 0, Math.max(0, user.walk.vel.z), 14, dt) * .92 * 2 / 5.5; C.back7 = back7 / (.92 * 2 / 5.5); { const d0 = dt; for (let i = 0; i < n; i++) { dt = d0 / n; spring('x', 'vx', p.x, 7); spring('z', 'vz', p.z + back7, 5.5); } dt = d0; }
  { const on = user.state === 'dive'; C.ly = ease(C.ly || 0, on ? 1 : 0, on ? 16 : 3.5, dt); } let near = C.z, back9 = 0; if (C.ly > .01 && user.actor.X) { // he lies on the floor or is about to: all of him, where he will be when he has come down
    const X = user.actor.X, I = user.actor.i, d = user.dv; for (const j of [I.Head, I.LeftHand, I.RightHand, I.LeftToeBase, I.RightToeBase]) near = Math.max(near, X[j].z); if (d && !d.landed) near = Math.max(near, d.H.z + d.dir.z * 1.9); back9 = C.ly * clamp(near + .25 + Y / Math.tan(31 * Math.PI / 180) - C.z - D, 0, 3.8); }
  const x = C.x * (tall && pair ? .72 /* narrow: his partner is to be seen as well */ : .93), z = Math.min(C.z + D + C.far, 12.9), goalZ = Math.max(Math.max(C.z, p.z) + .35, C.ly > .5 ? near + .2 : -9, S.plan && !pilot && game.last === 1 && game.flying && !game.bird.fell ? S.plan.at.z + .42 : -9) /* his shoes, and the ring he is to stand in */, feet = Math.atan2(Y - .02, Math.max(1, z - goalZ)), base = (tall ? 19 : hi ? 21 : 9.5) * Math.PI / 180;
  // the lowest and the highest thing to be seen, as angles from the level; when both do not fit the feet go first
  const b = game.bird.p && (game.flying ? game.now() : null); let top = 0; if (b) for (let k = 0; k < (game.bird.fell ? 1 : 4); k++) { const q = k ? at(game.bird.tr, Math.min(game.bird.tr.time, game.t - game.bird.t0 + k * .12)) : b, d = Math.hypot(q.x - x, q.z - z); top = Math.max(top, Math.atan2(q.y - Y, Math.max(1.2, d)) + .06); } // it looks a third of a second ahead: a quick lift is not lost over the top
  // how far it must step back for the shuttle and his shoes to be in one picture
  let need = 0; if (b && !hi && !game.bird.fell) for (; need < 4.4; need += .2) { const zz = Math.min(C.z + D + need, 12.9); let tp = 0; for (let k = 0; k < 6; k++) { const q = at(game.bird.tr, Math.min(game.bird.tr.time, game.t - game.bird.t0 + k * .2)); tp = Math.max(tp, Math.atan2(q.y - Y, Math.max(1.2, Math.hypot(q.x - x, q.z - zz)))); } const low = Math.atan2(Y - .02, Math.max(.8, zz - goalZ)); if (tp + low < 1.02 && low < base + .44 || zz >= 12.9) break; }
  const least = tall ? 33 * Math.PI / 180 : Math.max(25.5 * Math.PI / 180, Math.atan(.6 / cam.aspect)) /* a narrow window sees the court's width too */, want = clamp((top + feet) / 2, least, Math.max(32.5 * Math.PI / 180, least)), waist = Math.atan2(Y - mix(.45, .12, C.ly), z - mix(C.z, near, C.ly)); need = Math.max(need, back9);
  const up = Math.max(-base, Math.min(top - C.half, C.half - waist)); { const d0 = dt; /* it steps back for a high one, and is close again when it is hit */ dt = d0 / n; for (let i = 0; i < n; i++) { spring('half', 'vh', want, want > C.half ? 9 : 3.2); spring('up', 'vu', up, up > C.up ? 10 : 4.5); spring('far', 'vf', hi ? 0 : need, need > C.far ? 6.5 + 5 * C.ly : 2.6); } dt = d0; }
  { const d0 = dt, g = pilot ? 0 : -.036 * clamp(target().x, -2.9, 2.9); for (let i = 0; i < n; i++) { dt = d0 / n; spring('turn', 'vt', g, 4.2); } dt = d0; } /* it looks a few degrees to where he aims, and steps aside a little so that he stays in the picture */
  S.kick *= Math.exp(-dt * 13); const t = game.t; cam.position.set(x + Math.sin(C.turn) * D * .5, Y, z);
  cam.rotation.set(C.up + S.kick * .006 * Math.sin(t * 95), clamp((C.x - x) * .02 - C.vx * .004, -.03, .03) + S.kick * .003 * Math.sin(t * 71 + 1) + C.turn, 0); cam.fov = C.half * 360 / Math.PI;
}
/** The meeting the body gets ready for. Once a stroke has begun it stays the one it was begun for, as long as it can be reached: the body makes up its mind once. Before that: at the ring, or on the way to it in time, where the shuttle first comes within reach of somebody standing there with a long arm; anywhere else the first place he gets to with one step. */
let due = null;
function expect() {
  const p = S.plan, b = game.bird, now = game.t - b.t0, end = Math.min(b.tr.time, now + 1.5), up = Math.max(0, 1.42 - user.S.y), high = (q, t, e) => { const Y = user.there(t - now, e), S = user.S; return V(q.x + S.x - Y.x, q.y + S.y - Y.y, q.z + S.z - Y.z); }, gap = (t, dx, dz, e) => { const q = at(b.tr, t), m = user.arm(e && q.y > 1.7 ? high(q, t, e) : V(q.x - dx, q.y - up * smooth(1.1, 1.7, q.y), q.z - dz)); return m.z > -.35 ? m.d - (e && q.y > 1.7 ? Math.max(m.R, LONG) : m.R) : 9; };
  const say = (t) => { const q = at(b.tr, t); due = { tr: b.tr, T: t, P: V(q.x, q.y, q.z), up: p?.up }; return { t: t - now, P: due.P.clone(), up: due.up }; };
  const pl = user.walk.action?.plan; if (pl && pl.tr === b.tr && user.state !== 'swing' && pl.e > now) return say(pl.e); /* he is in his lunge for it already */
  const K0 = user.walk.action?.K; if ((user.input.jump || S.ask?.leap && !S.ask.used) && user.state === 'wind' && K0?.cat !== 'js') { /* Space: met in the air, if there is still time to leave the floor */ let best = null; for (let t = now + .3; t < Math.min(b.tr.time, now + .85); t += .01) { const q = at(b.tr, t); if (q.y < 2.6) break; if (q.y > 2.86) continue; const Y = user.there(t - now, { x: q.x - .17, z: q.z + .15 }), g = Math.hypot(q.x - Y.x, q.z - Y.z); if (g < .5 && (!best || Math.abs(q.y - 2.72) + g * .3 < best.v)) best = { t, v: Math.abs(q.y - 2.72) + g * .3 }; } if (best) { const s = say(best.t); s.up = due.up = true; return s; } }
  { const A = user.walk.action; if (due && due.tr === b.tr && !due.up && A?.kind === 'stroke' && A.K.whip && A.K.str && !A.serve && due.own !== A && user.state !== 'swing' && due.T - now > .17) { due.own = A; const y = A.K.str[1] + .02; let T = 0, g = .22;
    for (let t = Math.max(now + .17, due.T - .2); t < due.T + .08; t += .01) { const q = at(b.tr, t), d = Math.abs(q.y - y); if (q.vy < 0 && d < g) { g = d; T = t; } }
    if (T) { const q = at(b.tr, T), P = V(q.x, q.y, q.z), m = user.arm(P.clone().sub(user.ahead(T - now, .3))); if (m.d - m.R < .3) { due.T = T; due.P = P; } } } }
  if (due && due.tr === b.tr && due.T > now - .02 && user.walk.action?.kind === 'stroke') { const m = user.arm(due.P.clone().sub(user.ahead(due.T - now, .3))); if (m.d - m.R < .4) return { t: due.T - now, P: due.P.clone(), up: due.up }; }
  if (p?.P && p.t - now > .05) { const dx = p.at.x - user.pos.x, dz = p.at.z - user.pos.z, d = Math.hypot(dx, dz), v = user.walk.vel, l = Math.hypot(v.x, v.z);
    if (d < .75 || l > .8 && v.x * dx + v.z * dz > .6 * l * d && d < .55 + RUN * (p.t - now)) { const e = p.spot || p.at, ex = e.x - user.pos.x, ez = e.z - user.pos.z; /* the last step carries him on from the ring */ for (let t = now + Math.max(0, (Math.hypot(ex, ez) - .5) / RUN); t < Math.min(end, p.t + .35); t += .02) if (at(b.tr, t).y > .12 && gap(t, ex, ez, user.walk.action?.kind === 'stroke' ? null : e) <= .02) return say(t); return say(Math.min(p.t, end)); } }
  const v = user.ahead(.3, .3); for (let t = now + .1; t < end; t += .02) { const q = at(b.tr, t); if (q.y < .12) break; const k = Math.min(1, (t - now) / .3); if (q.y < 2.45 && gap(t, v.x * k, v.z * k) <= Math.min(.95, .1 + 1.2 * (t - now))) return say(t); }
  if (behind() && S.ask && !S.ask.used && b.tr.end === 'floor' && b.tr.p.z > .3 && b.tr.time - now < .85) { /* asked for, and too far for a step and an arm: what do the performances say */ if (S.far9?.tr === b.tr && S.far9.T > now + .02) return say(S.far9.T); if ((!user.walk.action || user.walk.action.hop) ) { const t = DV.reached(user, b.tr, now, { part: S.no9 = ((S.no9 || 0) + 1) % 3 }); if (t !== null) { S.far9 = { tr: b.tr, T: now + t }; return say(now + t); } } }
  return F.m ? { t: F.m.t - (game.t - F.at), P: V(F.m.p.x, F.m.p.y, F.m.p.z) } : null;
}
/** Where and when the shuttle comes within the arm's reach. */
function meeting() {
  const b = game.bird; if (!game.flying || game.last === 0 || b.fell) return null; const e = Math.max(0, game.t - b.t0), pl = user.walk.action?.plan; let near = null;
  if (pl && pl.tr === b.tr && user.state !== 'swing' && pl.e > e) { const p = at(b.tr, pl.e), t = pl.e - e, m = user.arm(V(p.x, p.y, p.z).sub(user.ahead(t, .3))); if (t > .3 || m.d < Math.max(m.R + .2, 1.3)) return { p, t }; } /* the body is on its way to meet it there */
  for (let t = e; t < Math.min(b.tr.time, e + 1.3); t += .02) { const p = at(b.tr, t); if (p.y < .12) break; const X = V(p.x, p.y, p.z).sub(user.ahead(t - e, .3)), m = user.arm(X); if (m.d <= m.R + .02 && m.z > -.35) return { p, t: t - e }; if (p.y < 2.5 && m.d < 1.15 && m.z > -.1 && (!near || m.d - m.R < near.g)) near = { p, t: t - e, g: m.d - m.R }; }
  return near;
}
let can9 = 0; /** The button for the leap lights up while a leap would meet the shuttle. */
function canLeap() { const n = performance.now(); if (!touch.on || n - can9 < 90) return; can9 = n; $('leap').classList.toggle('can', !S.paused && leaps() < 1.6 && !landing()?.out); $('beat').classList.toggle('ask', serving() && !S.held && (opt.taught || 0) < 6); }
function overlay() {
  canLeap(); calls();
  sight(); const map = $('map'), L = S.paused ? null : signs(); map.hidden = !opt[chart()] || S.paused || S.ended || !!pilot; if (!map.hidden) radar(map, { user: user.pos, other: other.pos, more: two() ? [extra[0].pos, extra[1].pos] : null, bird: game.bird.p && (game.flying ? game.now() : game.bird.p), land: L, yaw: S.yaw, stand: standAt.visible ? standAt.position : null, aim: behind() ? target() : null });
  const show = playing() && !pilot && !S.paused && !S.ended, ring = $('ring'); ring.hidden = !show || behind(); if (!show) { $('guide').hidden = true; $('net').hidden = true; $('way').setAttribute('hidden', ''); return; } const W = innerWidth, H = innerHeight; ring.style.transform = `translate(${(.5 + S.cx / 2) * W}px,${(.5 - S.cy / 2) * H}px)`; const c = user.charge; $('arc').style.strokeDashoffset = 151 * (1 - c); ring.classList.toggle('full', c >= 1); ring.classList.toggle('hold', user.state === 'wind');
  // which way the net is, whenever it is out of the picture
  const nt = pt.set(clamp(user.pos.x, -1.5, 1.5), 1.45, 0).applyMatrix4(cam.matrixWorldInverse), T2 = Math.tan(cam.fov * Math.PI / 360), nx = nt.x / Math.max(.01, -nt.z) / T2 / cam.aspect, ny = nt.y / Math.max(.01, -nt.z) / T2, seen = nt.z < 0 && Math.abs(nx) < .9 && Math.abs(ny) < .86, ne = $('net'); ne.hidden = seen || behind();
  if (!seen) { const a = Math.atan2(nt.y * (nt.z > 0 ? .3 : 1), nt.x || .01), l = Math.max(Math.abs(Math.cos(a)) / .88, Math.abs(Math.sin(a)) / .78), x = Math.cos(a) / l, y = Math.sin(a) / l; ne.style.transform = `translate(${(.5 + x / 2) * W}px,${(.5 - y / 2) * H}px) translate(-50%,-50%)`; ne.firstElementChild.style.transform = `rotate(${(-Math.atan2(y * H, x * W)).toFixed(3)}rad)`; }
  // the way to the place to stand, as long as that is outside the picture
  const way = $('way'); let out = false; if (standAt.visible) { pt.copy(standAt.position).applyMatrix4(cam.matrixWorldInverse); const d = Math.max(.3, -pt.z), x = pt.x / d / T2 / cam.aspect, y = pt.z < -.3 ? pt.y / d / T2 : -2; if (y < -.95 || Math.abs(x) > .97) { out = true; const side = Math.abs(x) > .97 && y > -.95; way.style.transform = `translate(${(.5 + clamp(x, -.93, .93) / 2) * W}px,${(.5 - clamp(y, -.86, .86) / 2) * H}px) translate(-50%,-50%) rotate(${side ? (x > 0 ? -90 : 90) : 0}deg)`; } } way.toggleAttribute('hidden', !out);
  // where the shuttle will pass within reach
  const g = $('guide'); let ok = false; const own = behind() && (serving() ? user.state === 'wind' : S.ask && !S.ask.used), best = own && serving() ? { p: game.met(0), t: 9 } : (opt.guide || own) && soon(); if (best) { pt.set(best.p.x, best.p.y, best.p.z).project(cam); if (pt.z < 1 && Math.abs(pt.x) < 1 && Math.abs(pt.y) < 1) { ok = true; g.style.transform = `translate(${(.5 + pt.x / 2) * W}px,${(.5 - pt.y / 2) * H}px)`; const k = clamp((best.t - .16) / .6, 0, 1); g.style.setProperty('--r', 1 + k * 2.2); g.classList.toggle('now', best.t < .24); S.suit = user.suits(V(best.p.x, best.p.y, best.p.z).sub(user.ahead(best.t, .3)), S.suit || 0); g.classList.toggle('l', S.suit > 0); g.classList.toggle('r', S.suit < 0); } } g.hidden = !ok; { const w = serving() ? user.charge : pulled(); $('pull').style.strokeDashoffset = 201 * (1 - w); if (touch.on) { const f = S.held || S.ask ? w : 0; if (Math.abs(f - (S.beat9 ?? -1)) > .008 || !f !== !S.beat9) { S.beat9 = f; $('beat').style.setProperty('--f', f.toFixed(3)); $('beat').classList.toggle('full', f >= 1); } } g.classList.toggle('own', !!own); g.classList.toggle('full', w >= 1); g.classList.toggle('kept', !!own && !S.held); g.classList.toggle('bare', !opt.guide || serving()); }
}
fun = new Juice({ S, opt, save, game, men, minds: mind, two, user, other, bot, tally: () => tally, msg, cam, trail, crowd: people, pilot: () => pilot });
function msg(t, s, w) { line(duel.named(t), s, w); }
function hud() { board(game); put('roll', S.roll && !behind() ? 'Mặt vợt ' + (S.roll > 0 ? 'mở ' : 'úp ') + Math.abs(Math.round(S.roll * 57.3)) + '°' : ''); }
/** In practice: how fast, and where on the strings. In a match the shuttle itself shows it. */
function meter(h, tr) { if (!game.drill) return; $('bed').hidden = h.kind !== 'string' && h.kind !== 'frame'; $('dot').style.left = clamp(50 + h.at.x * 440, 0, 100) + '%'; $('dot').style.top = clamp(50 - (h.at.y - .47) * 340, 0, 100) + '%'; $('kmh').textContent = Math.round(h.out.length() * 3.6) + ' km/h'; $('meter').classList.add('on'); S.meterT = performance.now() + 2600; }
// settings
document.body.classList.toggle('eyes', !behind()); $('o-view').value = opt.view; $('o-view').onchange = (e) => look(e.target.value);
const SL = { dist: 'o-dist', fov: 'o-fov', sens: 'o-sens', follow: 'o-track', help: 'o-help', shake: 'o-shake', sound: 'o-sound', steps: 'o-steps', head: 'o-head', draw: 'o-draw', keys: 'o-keys' }, CH = { guide: 'o-guide', slow: 'o-slow', calm: 'o-calm' }; $('o-map').checked = opt[chart()]; $('o-map').onchange = (e) => { opt[chart()] = e.target.checked; save(); }; { $('mute').setAttribute('aria-pressed', opt.mute); $('mute').onclick = () => mute(); }; $('o-mute').checked = opt.mute; $('o-mute').onchange = (e) => mute(e.target.checked);
function thumbs() { document.documentElement.style.setProperty('--k', opt.keys); } thumbs();
for (const [k, el] of Object.entries(SL)) { const e = $(el); e.value = opt[k]; e.oninput = () => { opt[k] = +e.value; if (k in PRESET.much) $('o-assist').value = opt.assist = 'own'; save(); if (k === 'sound') A.volume(loud()); if (k === 'keys') thumbs(); }; if (k === 'head' || k === 'help') e.onchange = () => headSize(opt.head); }
$('o-assist').value = opt.assist; $('o-assist').onchange = (e) => { opt.assist = e.target.value; Object.assign(opt, PRESET[opt.assist] || {}); for (const [k, el] of Object.entries(SL)) $(el).value = opt[k]; for (const [k, el] of Object.entries(CH)) $(el).checked = opt[k]; headSize(opt.head); save(); };
for (const [k, el] of Object.entries(CH)) { const e = $(el); e.checked = opt[k]; e.onchange = () => { opt[k] = e.checked; if (k in PRESET.much) $('o-assist').value = opt.assist = 'own'; save(); }; }
$('o-men').value = opt.two ? 2 : 1; $('o-men').lastElementChild.addEventListener('pointerenter', () => { if (!touch.on) four((k) => S.tells?.(k)).catch(() => {}); }, { once: true }); /* a hand on its way to it: they may as well begin to come */ $('o-men').onchange = (e) => { opt.two = e.target.value === '2'; save(); if (opt.two) bring(); else { document.body.classList.remove('coming'); if (two()) { drill(false); home.wait(); } } }; $('o-level').value = opt.level; $('o-level').onchange = (e) => { opt.level = e.target.value; levels(); save(); }; $('o-target').value = opt.target; $('o-target').onchange = (e) => { opt.target = +e.target.value; game.target = opt.target; save(); }; $('o-sets').value = opt.sets; $('o-sets').onchange = (e) => { opt.sets = +e.target.value; game.need = opt.sets; save(); hud(); }; $('new').onclick = () => { drill(false); pause(false); };
let auto = 1; const RES = { high: 1, mid: .72, low: .5 };
function size() { const w = innerWidth, h = innerHeight; hall.size(w, h, (coarse ? Math.min(devicePixelRatio, 2, Math.sqrt(1150000 / (w * h))) : Math.min(devicePixelRatio, 1.5, Math.sqrt(2600000 / (w * h)))) * (RES[opt.res] || auto)); cam.aspect = w / h; cam.updateProjectionMatrix(); } addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(() => { size(); lay(); }, 350)); /* some phones tell their new size late */ size(); $('o-res').value = opt.res; $('o-res').onchange = (e) => { opt.res = e.target.value; auto = 1; save(); size(); };
/** A slower computer gets a smaller picture, until play is smooth. */
const gauge = { n: 0, t: 0, c: 0 }; function adapt(ms) { if (S.paused || opt.res !== 'auto' || ms > 1200) { gauge.n = gauge.t = 0; return; } if (!gauge.n) gauge.c = perf.cpu; gauge.t += Math.min(ms, 200) /* one hitch is not a slow computer, but a device that is slow all the time has many */; if (++gauge.n < 70 && (gauge.t < 2600 || gauge.n < 12)) return; const m = gauge.t / gauge.n, mind = coarse && (perf.cpu - gauge.c) / gauge.n > .5 * m /* it is the processor that is late, not the picture: fewer points would only blur it */; gauge.n = gauge.t = 0; if (m > 21 && mind) { hall.plain(); if (auto > .8 && m > 30) { auto = .8; size(); } } else if (m > 21 && auto > .45) { auto = Math.max(.45, auto * clamp(Math.sqrt(17 / m), .7, .92)); size(); } else if (m > 24 && coarse) hall.plain(); }
place(); hud(); for (let i = 0; i < 30; i++) { control(1 / 60); user.update(1 / 60); other.update(1 / 60); } camera(1 / 60);
/** Nothing of it in the tests (?qa): they begin where they always did. */
const home = new Home({ cam, scene, shuttle, men, S, face, rests: (i) => { const m = manner[i]; if (m && !men[i].walk.action) { m.play(m.rnd() < .25 ? 'wipe' : 'rest', { stay: true }); if (m.now === 'rest' && m.rnd() < .45) men[i].fret9 = { t: -1.5 * m.rnd(), T: 3 + 2 * m.rnd() }; } } }); if (Q.has('qa') || S.auto) home.off = true; else { home.wait(); if (opt.two) setTimeout(bring, 300); }
[me, foe].forEach((a) => oneSkeleton(a.model)); if (coarse) { me.life.cloth.few = foe.life.cloth.few = foe.life.cloth.half = true; } let t0 = 0; const perf = { n: 0, cpu: 0, worst: 0 };
function tick(ms) { adapt(ms - t0); const dt = Math.min(.04, (ms - t0) / 1000 || .016); t0 = ms; frame(dt); requestAnimationFrame(tick); }
/** The keys that lead to a place on the floor. */
function way(X) { if (touch.on) return ['tl']; const x = X.x - user.pos.x, z = X.z - user.pos.z, k = []; if (Math.abs(z) > .3) k.push(z < 0 ? 'W' : 'S'); if (Math.abs(x) > .3) k.push(x < 0 ? 'A' : 'D'); return k.length ? k : ['W', 'A', 'S', 'D']; }
/** The first few shuttles of somebody new: what to do, said at the moment it is to be done. */
function teach() {
  const wait = game.state === 'serve' && !game.flying && game.giver === 0 && user.state === 'ready' && game.t - game.since > 8; if ((opt.taught || 0) >= 4 && !wait || pilot || S.paused || S.ended || !game.flying && game.state !== 'serve') return; const M = touch.on ? 'tr' : (S.suit || 0) < 0 ? 'mr' : 'ml', M0 = touch.on ? 'tr' : 'ml';
  if (game.state === 'serve' && !game.flying && game.giver === 0 && stand[0]) { if (user.state === 'ready' && game.t - game.since > 1.6) hint([M0], 'Giữ rồi thả để giao'); else if (S.held && user.hold > .35) hint([M0], 'Thả'); return; }
  if (behind()) { // from behind he strikes by himself at the right moment: what there is to learn is to run, to click, to hold, to aim
    if (!game.flying || game.last !== 1 || game.bird.fell || !yours() || landing()?.out) return; const T0 = opt.taught || 0, left = F.m ? F.m.t - (game.t - F.at) : 9;
    if (S.plan && left > .3 && S.plan.at.distanceTo(user.pos) > .75) hint(way(S.plan.at), 'Chạy tới vòng vàng'); else if (!S.ask) hint([M], T0 === 1 ? 'Giữ lâu hơn để đánh mạnh' : M === 'mr' ? 'Trái tay' : 'Đánh'); else if (T0 >= 2) hint([touch.on ? 'tr' : 'mv'], touch.on ? 'Kéo để ngắm' : 'Ngắm chỗ cầu rơi'); return;
  }
  if (!game.flying || game.last !== 1 || game.bird.fell || !F.m) return; const L = landing(); if (L?.out) return; const left = F.m.t - (game.t - F.at);
  if (S.plan && left > .35 && S.plan.at.distanceTo(user.pos) > .75) { hint(way(S.plan.at), 'Chạy tới vòng vàng'); return; }
  if (!S.held && user.state === 'ready' && left < 1.1 && left > .25) hint([M], 'Giữ'); else if (S.held && left < .3) hint([M], 'Thả');
}
/** A shuttle that leaves less than a second gets a little more of it. */
function pace(dt) { let w = 1; if (opt.calm && !pilot && game.flying && game.last === 1 && !game.bird.fell && yours()) { const T = S.plan ? S.plan.t : game.bird.tr.time; if (S.runFor !== game.bird.tr) { S.runFor = game.bird.tr; S.run = 0; } if (S.plan) S.run ||= Math.max(1.05, .5 + (S.plan.spot || S.plan.at).distanceTo(user.pos) / (RUN * .8)); w = clamp(T / (S.run || 1.05), .62, 1); } return S.pace = ease(S.pace ?? 1, w, w < (S.pace ?? 1) ? 14 : 7, dt); }
function frame(dt) { const c0 = performance.now(), runs = !S.paused || S.idle || duel.on; if (S.endAt && game.t > S.endAt) { S.endAt = 0; finish(true); } if (duel.on) { duel.run(dt, step); edge(dt); camera(dt); } else if (S.wait > 0 && !S.paused) { S.wait -= dt; if (!(performance.now() - (S.askN || -1e9) < 2500)) msg('Chuẩn bị', .2); camera(dt); } else if (!S.paused || S.idle) { const k = (opt.slow ? .6 : 1) * pace(dt) * fun.pace(dt); step(dt * k); edge(dt); camera(dt * k); } home.frame(dt, runs); drawBird(); overlay(); teach(); fade(); if (S.meterT && performance.now() > S.meterT) { $('meter').classList.remove('on'); S.meterT = 0; } fun.frame(dt); hall.render(dt, { men, S, game }); perf.n++; const c = performance.now() - c0; perf.cpu += c; perf.worst = Math.max(perf.worst, c); }
{ /* everything that first shows in the middle of a rally is drawn once now, so that no frame waits for its shader later */ spotAt({ x: 0, z: 0 }, true); const W = [halo, landRing, standAt, standRim, standIn, youAt, trail.m, marks[0]], was = W.map((m) => [m.visible, m.frustumCulled]); W.forEach((m) => { m.visible = true; m.frustumCulled = false; }); hall.render(.016, { men, S, game }); W.forEach((m, i) => { [m.visible, m.frustumCulled] = was[i]; }); marks[0].visible = false; }
page.ready();
window.qa = { duel, touch, mark, steer, target, launch, strike, reach, DV, audio: A, fun, people, overlay, drill, headSize, S, opt, user, other, game, bot, step, camera, frame, mouse, meeting, press, letGo, pause, get pilot() { return pilot; }, setPilot(l) { pilot = l ? new Bot(user, other, 1, l) : null; user.long = !!l; if (pilot && two()) pilot.rivals = [other, extra[1]]; }, men, minds, pairs, four, lineup, mind, manner, stand, cam, renderer, hall, perf, place, scene, me, foe, T, db, drawBird, astrayed, get last() { return last; }, at };
room.hook({ duel, opt, msg, enter: () => { pause(false); setTimeout(() => { if (duel.on && !S.paused && !touch.on && !document.pointerLockElement) msg('Bấm chuột vào sân để giữ chuột trong trò chơi', 3); }, 900); }, home: () => lobby() });
if (S.auto) { S.idle = true; page.go('play'); document.body.classList.add('live'); }
if (!Q.has('qa')) requestAnimationFrame(tick);
document.title = Q.has('qa') ? 'READY' : 'Birdie Rally';
