// What makes the two of them people up close: where they look (eyes first, the head after), lids, breath, the hand on the handle and the
// free one, cloth and hair that come late, a shaft that gives, and arms and racket that stay out of the body.
import * as T from 'three';
import { clamp, mix, smooth } from './flight.js';
import { Flesh, flesh } from './flesh.js';
import { Cloth, CAGE } from './cloth.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), UP = V(0, 1, 0), LEFT = V(1, 0, 0);
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), ease = (x, g, k, dt) => x + (g - x) * (1 - Math.exp(-k * dt));
const EYE = .0815; // how far before the head's joint an eye lies in the head everything here was measured on; heads are of different size
/** Its own dice: the game's stay as they were. */
const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---- vertices: lids turn about the eyeball, cloth and hair hang behind, the shaft bends
const HEAD = `attribute vec4 aLive; uniform mat4 uHead, uHeadI; uniform float uLid, uBreath; uniform vec3 uEye; uniform vec3 uSway[ 3 ], uAt[ 3 ], uAxis[ 3 ];`;
const LIDS = `#include <begin_vertex>
  if ( aLive.x != 0.0 ) { vec3 h = ( uHead * vec4( transformed, 1.0 ) ).xyz, c = vec3( h.x > 0.0 ? uEye.x : - uEye.x, uEye.yz ); float a = aLive.x * uLid, s = sin( a ), k = cos( a ); h -= c; h.yz = vec2( h.y * k - h.z * s, h.z * k + h.y * s ); transformed = ( uHeadI * vec4( h + c, 1.0 ) ).xyz; }`;
const SOFT = `{ int k = int( aLive.z + .5 ); vec3 r = skinned.xyz - uAt[ k ]; r -= uAxis[ k ] * dot( r, uAxis[ k ] ); r /= max( length( r ), 1e-4 ); vec3 s = uSway[ k ]; float in_ = dot( r, s ); s -= r * min( 0.0, in_ ); float l = length( uSway[ k ] );
    skinned.xyz += s * aLive.y + r * ( uBreath * aLive.w + aLive.y * l * ( .2 + .12 * sin( dot( r, vec3( 6.0, 0.0, 4.5 ) ) + dot( skinned.xyz - uAt[ k ], uAxis[ k ] ) * 24.0 ) ) ); }
    transformed = ( bindMatrixInverse * skinned ).xyz;`;
/** Shirt and shorts: where the threads have them (src/cloth.js); above the seams that hold them, on the bones as before. */
const WORN = `{ vec3 r = skinned.xyz - uAt[ 0 ]; r -= uAxis[ 0 ] * dot( r, uAxis[ 0 ] ); skinned.xyz += r / max( length( r ), 1e-4 ) * uBreath * aLive.w;
    if ( aCage.w > 0.0 ) { cage_(); skinned.xyz = mix( skinned.xyz, put_( aOff + back_( aFrm, gOff ) ) + cN * uBreath * aLive.w, aCage.w ); } }
    transformed = ( bindMatrixInverse * skinned ).xyz;`;
const WORN_N = `#include <skinnormal_vertex>
  if ( aCage.w > 0.0 ) { cage_(); vec3 n = back_( aFrm, gNor ); n = mat3( bindMatrixInverse ) * ( cA * n.x + cN * n.y + cB * n.z ); objectNormal = normalize( mix( normalize( objectNormal ), normalize( n ), aCage.w ) ); }`;
const BEND = `#include <begin_vertex>
  { vec3 c = ( uClub * vec4( transformed, 1.0 ) ).xyz; float w = max( 0.0, ( c.y - .1 ) / .37 ); w = w < 1.0 ? w * w * ( 3.0 - w ) * .5 : 1.0 + 1.5 * ( w - 1.0 ); c.xz += uBend * w; transformed = ( uClubI * vec4( c, 1.0 ) ).xyz; }`;
const LATE = 'transformed = ( bindMatrixInverse * skinned ).xyz;';

// ---- sections of the bodies, measured on their meshes in the bind pose: height over the hips, half width, back, front
const SECT = [[-.16, .16, -.1, .135], [0, .17, -.1, .142], [.1, .158, -.115, .138], [.2, .163, -.118, .142], [.35, .168, -.116, .138], [.42, .158, -.103, .12], [.46, .133, -.083, .09], [.5, .092, -.062, .068]];
const TRUNK = [['Hips', -.17, .08], ['Spine2', .04, .24], ['Chest', .18, .5]];
/** The thumb laid up along the back of the handle, for the outside face (work/thumb.js finds it). */
const THUMB_UP = { RightHandThumb1: [.0957, .0363, .3787, .9198], RightHandThumb2: [-.1437, -.1196, -.1144, .9757], RightHandThumb3: [-.1739, -.0637, .0229, .9824] };
/** How far each finger of a free hand is curled toward the closed one, first joint to last. */
const REST = { Index: [.3, .62, .5, .45] /* a pointing finger is not at rest */, Middle: [.3, .4, .38, .35], Ring: [.35, .46, .44, .45], Pinky: [.45, .5, .62, .55], Thumb: [.35, .22, .2] };
/** Where the thumb of a hanging hand points, in the hand's own frame (along the middle finger's bone, to the little finger, out of the back of the hand): beside the forefinger, a little before it. Left to the bones alone it stood off like a claw. */
const THUMB_AT = [8.2, .3, -1.9];

export class Life {
  constructor(a, seed = 7) {
    this.a = a; this.rnd = dice(seed * 7919 + 13); const node = (n) => a.model.getObjectByName(n); this.t = 0;
    this.eyes = ['LeftEye', 'RightEye'].map((n) => { const b = node(n); return { b, q: b.quaternion.clone(), p: b.position.clone() }; }); const j = node('Jaw'); this.jaw = j && { b: j, q: j.quaternion.clone() };
    this.blink = { at: 1 + 2 * this.rnd(), t: 9 }; this.lid = 0; this.g = null; this.jit = { x: 0, y: 0, at: 0 }; this.effort = .12; this.ph = this.rnd() * 6; this.air = 0;
    this.U = { uLid: { value: 0 }, uBreath: { value: 0 }, uBend: { value: new T.Vector2() } };
    // the right hand's fingers: closed as fitted to the handle, and open (the other hand's rest, mirrored)
    this.grip = a.fingers.map((f) => { const b = node(f.b.name.replace('Left', 'Right')), m = f.b.name.match(/Hand([A-Za-z]+)(\d)/); return { b, on: b.quaternion.clone(), off: Q().set(f.a.x, -f.a.y, -f.a.z, f.a.w), f: m[1], k: +m[2], up: THUMB_UP[b.name] && Q().fromArray(THUMB_UP[b.name]) }; }); this.tight = .5; this.back = 0;
    for (const f of a.fingers) { const m = f.b.name.match(/Hand([A-Za-z]+)(\d)/); f.f = m[1]; f.r = REST[m[1]][+m[2] - 1] ?? .3; } this.curl = 0; this.thumb(node);
    this.flesh = new Flesh(a, this); this.dress(); this.shapes(); this.fixR = this.fix(); this.fixL = this.fix();
  }
  /** The free thumb's rest: its root turned so that the tip lies beside the forefinger. */
  thumb(node) {
    const T3 = this.a.fingers.filter((f) => f.f === 'Thumb').sort((x, y) => x.b.name < y.b.name ? -1 : 1), p = (n) => node('LeftHand' + n)?.position.clone(), end = p('ThumbEnd') || p('Thumb4'), M = p('Middle1'), I = p('Index1'), P = p('Pinky1'); if (T3.length < 3 || !end || !M || !I || !P) return;
    const x = M.normalize(), z = I.clone().cross(P).normalize(), y = z.clone().cross(x).normalize(), want = V().addScaledVector(x, THUMB_AT[0]).addScaledVector(y, THUMB_AT[1]).addScaledVector(z, THUMB_AT[2]).normalize(), q = T3.map((f) => f.a.clone().slerp(f.q, f.r)), tip = end.clone(); for (const k of [2, 1]) tip.applyQuaternion(q[k]).add(T3[k].b.position); tip.applyQuaternion(q[0]).normalize();
    T3[0].n = q[0].premultiply(Q().setFromUnitVectors(tip, want)); T3[1].n = q[1]; T3[2].n = q[2];
  }
  // ---- cloth, hair, lids, shaft: what each vertex takes part in, and the shaders
  dress() {
    this.teal = 0; this.a.model.traverse((o) => { if (/Minh|Huy/.test(o.name)) this.teal = 1; });
    const v = V(), U = this.U; let sk; this.a.model.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; });
    // the bind pose in metres from the hips: packed files give every mesh its own scale and place
    const space = (sk) => { const inv = (n) => sk.boneInverses[sk.bones.findIndex((b) => b.name === n)], out = inv('Head').clone().invert(), s = 1 / V().setFromMatrixColumn(out, 0).length(), at0 = (n) => V().setFromMatrixPosition(inv(n).clone().invert()).multiplyScalar(s), hips = at0('Hips'); return { inv, out, s, hips, at: (n) => at0(n).sub(hips) }; };
    { const B = space(sk); this.bind = (n) => { const q = Q(); B.inv(n).clone().invert().decompose(V(), q, V()); return { x: B.at(n), q }; }; } this.lag = [];
    const soft = (o, kind) => {
      const g = o.geometry, P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, A = new Float32Array(P.count * 4), names = o.skeleton.bones.map((b) => b.name), B = space(o.skeleton), H = B.inv('Head'), s = B.s, hips = B.hips, armA = B.at('LeftArm'), arm = B.at('LeftForeArm').sub(armA), al = arm.length(), eye = this.eye ||= V().setFromMatrixPosition(B.inv('LeftEye').clone().invert()).applyMatrix4(H), hs = eye.z / EYE;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i); let lead = 0; for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, lead)) lead = k; const n = names[J.getComponent(i, lead)];
        if (kind === 'skin' || kind === 'lash') { if (n === 'Head') { v.applyMatrix4(H); A[i * 4] = lid((Math.sign(v.x) * v.x - eye.x) / hs, (v.y - eye.y) / hs, (v.z - eye.z) / hs); } else if (/Chest|Spine2/.test(n)) { v.multiplyScalar(s).sub(hips); A[i * 4 + 3] = chest(v.y); } }
        else if (kind === 'hair') { v.applyMatrix4(H); v.divideScalar(hs); const e = Math.hypot(v.x / .088, (v.y - .055) / .125, (v.z - .002) / .105); A[i * 4 + 1] = smooth(1.02, 1.42, e); }
        else if (kind === 'shirt') { v.multiplyScalar(s).sub(hips); const m = n.match(/^(Left|Right)(Arm|ForeArm)/); if (m) { const x = m[1] === 'Left' ? 1 : 2; v.x = Math.abs(v.x); A[i * 4 + 2] = x; A[i * 4 + 1] = smooth(.12, .72, v.sub(armA).dot(arm) / al / al) ** 1.5; } else { A[i * 4 + 1] = smooth(.16, -.17, v.y) ** 1.5; /* the hem flies, the belly stays on the body: from the ribs down it had stood out like a paunch */ A[i * 4 + 3] = chest(v.y); } }
        else if (kind === 'shorts') { v.multiplyScalar(s).sub(hips); A[i * 4 + 2] = v.x > 0 ? 0 : 1; A[i * 4 + 1] = smooth(-.08, -.42, v.y) ** 1.4 * smooth(0, .05, Math.abs(v.x)); }
      }
      if (kind === 'skin' && g.index) { /* skin deep under the shirt and the shorts is never seen, but comes through them where a joint folds: those faces go */
        const legA = B.at('LeftLeg'), leg = B.at('LeftShin').sub(legA), ll = leg.length(), under = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) { let lead = 0; for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, lead)) lead = k; const n = names[J.getComponent(i, lead)]; v.fromBufferAttribute(P, i).multiplyScalar(s).sub(hips); if (/^(Hips|Spine1|Spine2|Chest)$/.test(n)) under[i] = v.y < .37 ? 1 : 0; else if (/(Shoulder)$/.test(n)) under[i] = v.y < .4 || Math.abs(v.x) > .11 ? 1 : 0; else if (/^(Left|Right)Arm$/.test(n)) { v.x = Math.abs(v.x); const in_ = v.x < .2; under[i] = v.sub(armA).dot(arm) / al / al < (in_ ? .5 : .3) ? 1 : 0; } else if (/Leg$/.test(n)) { v.x = Math.abs(v.x); under[i] = v.sub(legA).dot(leg) / ll / ll < .46 ? 1 : 0; } }
        const a = g.index.array, keep = []; for (let i = 0; i < a.length; i += 3) if (!(under[a[i]] && under[a[i + 1]] && under[a[i + 2]])) keep.push(a[i], a[i + 1], a[i + 2]); g.setIndex(new T.BufferAttribute(new a.constructor(keep), 1)); }
      g.setAttribute('aLive', new T.BufferAttribute(A, 4)); const lag = { hair: [this.spring(7.5, .3, .009)], shirt: [this.spring(2.7, .32, .03)] }[kind]; const three = (f) => ({ value: [0, 1, 2].map(f) }), own = { uBindS: { value: new T.Vector4(hips.x, hips.y, hips.z, s) }, uEye: { value: eye }, uHead: { value: H.clone() }, uHeadI: { value: B.out }, uSway: three(() => V()), uAt: three(() => V()), uAxis: three(() => V()) }; if (lag) this.lag.push({ kind, lag, own });
      const worn = kind === 'shirt' || kind === 'shorts'; if (worn) (this.wear ||= {})[kind] = o;
      const patch = (m, seen = true) => { m.onBeforeCompile = (S) => { Object.assign(S.uniforms, U, own, seen ? this.flesh.U : null); S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <begin_vertex>', LIDS).replace('#include <skinning_vertex>', T.ShaderChunk.skinning_vertex.replace(LATE, SOFT)); if (worn) { Object.assign(S.uniforms, this.cloth.U); S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\nvec3 gOff = vec3( 0.0 ), gNor;' + CAGE).replace(SOFT, WORN).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  gNor = objectNormal;').replace('#include <skinnormal_vertex>', WORN_N); } if (worn) S.fragmentShader = S.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  if ( ! gl_FrontFacing ) diffuseColor.rgb *= vPart > .5 ? .26 : mix( .26, .85, smoothstep( .0, .06, dot( normalize( cameraPosition - vWp ), vWp - .5 * ( uBarA[ 8 ].xyz + uBarA[ 9 ].xyz ) ) ) ); /* the inside of a sleeve or a leg is in its own shade; a fold on the near side that shows its back is not */'); if (kind === 'skin') S.fragmentShader = S.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n  iblIrradiance = mix( vec3( dot( iblIrradiance, vec3( .2126, .7152, .0722 ) ) ) * vec3( 1.06, .985, .93 ), iblIrradiance, .35 ); /* light spreads under skin: the green of the floor is only a breath on it */'); if (seen) flesh(S, kind === 'lash' ? 'plain' : kind, this.teal); }; m.customProgramCacheKey = () => 'live' + kind + seen + this.teal + (globalThis.flesh0 || ''); return m; };
      patch(o.material); if (kind === 'shirt' || kind === 'shorts') o.customDepthMaterial = patch(new T.MeshDepthMaterial(), false);
    };
    this.a.model.traverse((o) => { if (!o.isSkinnedMesh) return; const k = /Skin$/.test(o.name) ? 'skin' : /Lashes/.test(o.name) ? 'lash' : /Swept/.test(o.name) ? 'hair' : /jersey/i.test(o.name) ? 'shirt' : /shorts/i.test(o.name) ? 'shorts' : null; if (k) { soft(o, k); return; } const B = space(o.skeleton), kd = /Eyes/.test(o.name) ? 'eyes' : 'plain', own = { uBindS: { value: new T.Vector4(B.hips.x, B.hips.y, B.hips.z, B.s) } }; if (o.material.userData.flesh) o.material = o.material.clone(); /* eyes and teeth come with one */ o.material.userData.flesh = 1; o.material.onBeforeCompile = (S) => { Object.assign(S.uniforms, this.flesh.U, own); flesh(S, kd); }; o.material.customProgramCacheKey = () => 'flesh' + kd + (globalThis.flesh0 || ''); });
    this.cloth = new Cloth(this, this.wear, space);
    const C = this.a.club; C.updateWorldMatrix(true, true); const ci = C.matrixWorld.clone().invert(); C.traverse((o) => { if (!o.isMesh) return; const m = ci.clone().multiply(o.matrixWorld), own = { uClub: { value: m }, uClubI: { value: m.clone().invert() }, uBend: U.uBend }; o.material.onBeforeCompile = (S) => { Object.assign(S.uniforms, own); S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uClub, uClubI; uniform vec2 uBend;').replace('#include <begin_vertex>', BEND); }; o.material.customProgramCacheKey = () => 'shaft'; });
  }
  spring(hz, z, most) { return { w: hz * 2 * Math.PI, z, most, c: null, v: V(), at: V() }; }
  /** Something soft fixed at A: how far it hangs behind. */
  trail(s, A, dt) {
    if (!s.c || s.c.distanceToSquared(A) > .25 || dt <= 0) { s.c = A.clone(); s.v.set(0, 0, 0); s.at.copy(A); return V(); }
    const n = 3, h = dt / n, va = A.clone().sub(s.at).divideScalar(dt), p = s.at.clone(); for (let i = 0; i < n; i++) { p.addScaledVector(va, h); s.v.addScaledVector(p.clone().sub(s.c), s.w * s.w * h).addScaledVector(s.v.clone().sub(va), -Math.min(1, 2 * s.z * s.w * h)); s.c.addScaledVector(s.v, h); } s.at.copy(A);
    const d = s.c.clone().sub(A).addScaledVector(va, -.0035), l = d.length(); return l > 1e-6 ? d.multiplyScalar(s.most * Math.tanh(l / s.most) / l) : d;
  }
  // ---- looking
  /** Turn the head to what is looked at: the eyes are there first, the head comes after and leaves small differences to them. w: how much it is his to say
   *  (a performance that hangs or throws back its head keeps it). quick: his head is the camera, no lag. */
  look(to, w, dt, quick = false) {
    const a = this.a, I = a.i, H = I.Head, f = V(0, 0, 1).applyQuaternion(a.W[H]), c = V(0, 0, 1).applyQuaternion(a.W[I.Chest]), cy = Math.atan2(c.x, c.z), cp = Math.asin(clamp(c.y, -1, 1)), y0 = Math.atan2(f.x, f.z), p0 = Math.asin(clamp(f.y, -1, 1)), G = this.g ||= { y: y0, p: p0, vy: 0, vp: 0, ey: y0, ep: p0, w: 0 };
    G.w = ease(G.w, to ? w : 0, 6, dt); const E = V(0, this.eye.y, this.eye.z).applyQuaternion(a.W[H]).add(a.X[H]); let ty = y0, tp = p0;
    if (to && this.roams && !quick) { const r9 = Math.abs(wrap(Math.atan2(to.x - E.x, to.z - E.z) - cy)); this.gave9 = r9 > (this.gave9 ? .95 : 1.2); if (this.gave9) { to = null; G.w = ease(G.w, 0, 3, dt); ty = cy; tp = Math.min(0, p0); } } /* walking about he does not keep his eyes in their corners on what lies behind him: he looks where he goes */
    if (to) { const d = to.clone().sub(E), h = Math.hypot(d.x, d.z); ty = Math.atan2(d.x, d.z); tp = Math.atan2(d.y, h); const flat = smooth(.1, .6, h); ty = G.ey + wrap(ty - G.ey) * flat; /* straight overhead there is no left or right */ }
    // eyes: a leap of up to 500 degrees a second, then on it
    { const dy = wrap(ty - G.ey), dp = tp - G.ep, l = Math.hypot(dy, dp), s = Math.min(l, Math.max(l * (1 - Math.exp(-dt * 42)), 0), 10 * dt * (quick ? 9 : 1)); if (l > 1e-6) { G.ey = wrap(G.ey + dy * s / l); G.ep += dp * s / l; } if (l > .45 && this.blink.t > .6 && this.rnd() < .12) this.blink.t = 0; }
    // head: what the eyes leave, within what a neck can do from this chest
    const ahead = (v) => clamp(v, -4, 4) * (quick ? 0 : .07), my = wrap(ty - (G.ty ?? ty)) / Math.max(dt, 1e-3), mp = (tp - (G.tp ?? tp)) / Math.max(dt, 1e-3); G.ty = ty; G.tp = tp; G.my = ease(G.my || 0, Math.abs(my) < 12 ? my : 0, 14, dt); G.mp = ease(G.mp || 0, Math.abs(mp) < 12 ? mp : 0, 14, dt); /* one turns with something that moves, not after it */ let r = wrap(ty + ahead(G.my) - cy); const now = wrap(G.y - cy); if (Math.abs(r) > 2.2 && r * now < 0) r = -r; const small = (e, k) => Math.sign(e) * Math.max(0, Math.abs(e) - k), gy = clamp(now + small(r - now, .1), -1.22, 1.22), gp = clamp((tp > .1 ? tp - .04 - (quick ? 0 : .42 * smooth(.35, 1.25, tp)) /* the higher it is, the more the eyes do of it: nobody throws his head back for a shuttle */ : mix(G.p + small(tp - G.p, .09), tp + .13, this.up6 || 0) /* somebody waiting in a low stance holds his chin up, the eyes do the rest */) + ahead(G.mp), Math.max(-.85, cp - .8), Math.min(quick ? 1.15 : .84, cp + 1.3)), k = quick ? 40 : 13 + 8 * (this.brisk || 0);
    const sp = (x, v, g) => { const e = g - x; let q = G[v] + (k * k * e - 2 * k * G[v]) * Math.min(dt, .02); q = clamp(q, -7.5 - 3 * (this.brisk || 0), 7.5 + 3 * (this.brisk || 0)); G[v] = q; return x + q * dt; }; G.y = wrap(cy + clamp(sp(now, 'vy', gy), -1.3, 1.3)); G.p = sp(G.p, 'vp', gp);
    const dy = wrap(G.y - y0) * G.w, dp = (G.p - p0) * G.w, side = V(-Math.cos(y0 + dy), 0, Math.sin(y0 + dy)); for (const [j, s] of [[I.Neck1, .22], [I.Neck2, .28], [H, .5]]) { a.turn(j, UP, dy * s); a.turn(j, side, dp * s); }
    // people keep the head level while the body leans
    { const u = V(0, 1, 0).applyQuaternion(a.W[H]), F = V(0, 0, 1).applyQuaternion(a.W[H]), e = UP.clone().addScaledVector(F, -F.y); if (e.lengthSq() > .05) { e.normalize(); const x = Math.atan2(u.clone().cross(e).dot(F), u.dot(e)), t = clamp(x, -.6, .6) * .6 * G.w; for (const [j, s] of [[I.Neck1, .3], [I.Neck2, .3], [H, .4]]) a.turn(j, F, t * s); } }
    { const C = a.W[I.Chest].clone().multiply(this.c9 ||= this.bind('Chest').q.clone().invert()), r = C.clone().invert().multiply(a.W[H]).multiply(this.h9 ||= this.bind('Head').q.clone().invert()), tw = wrap(2 * Math.atan2(r.y, r.w)), x = Math.abs(tw) - 1.3, s9 = .1, o = x < -s9 ? 0 : x > s9 ? x : (x + s9) ** 2 / (4 * s9); if (o > .004) { const ax = V(0, 1, 0).applyQuaternion(C); for (const [j, s] of [[I.Neck1, .22], [I.Neck2, .28], [H, .5]]) a.turn(j, ax, -Math.sign(tw) * o * s); }
      const f = V(0, 1, 0).applyQuaternion(C.clone().invert().multiply(a.W[H]).multiply(this.h9)), h = Math.hypot(f.x, f.z), n = Math.atan2(h, f.y), most = 1 / Math.hypot(f.x / Math.max(h, 1e-4) / .74, f.z / Math.max(h, 1e-4) / 1.2), y = n - most, o2 = y < -s9 ? 0 : y > s9 ? y : (y + s9) ** 2 / (4 * s9); if (o2 > .004) { const ax = V(-f.z / h, 0, f.x / h).applyQuaternion(C); for (const [j, s] of [[I.Neck1, .25], [I.Neck2, .3], [H, .45]]) a.turn(j, ax, o2 * s); } }
  }
  /** The eyes in the head as it stands now, lids and jaw. */
  face(dt) {
    const a = this.a, G = this.g, B = this.blink, q = a.W[a.i.Head].clone().invert(); if (!G) return; if ((this.jit.at -= dt) < 0) { this.jit = { x: (this.rnd() - .5) * .03, y: (this.rnd() - .5) * .02, at: .25 + .7 * this.rnd() }; }
    const y = G.ey, p = G.ep, d = V(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).applyQuaternion(q), look = Math.max(.35, Math.min(1, G.w * 1.6)), yaw0 = clamp(wrap(Math.atan2(d.x, d.z)) * look + this.jit.x, -.72, .72), up0 = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)) * look + this.jit.y, -.55, .42), far9 = Math.max(1, Math.hypot(yaw0 / .62, up0 / (up0 > 0 ? .3 : .52))) /* aside and up at once an eye goes less far: the iris had gone under the lid, and he stared with the white */, yaw = yaw0 / far9, up = up0 / far9, R = Q().setFromEuler(new T.Euler(-up, yaw, 0, 'YXZ')); for (const e of this.eyes) e.b.quaternion.copy(R).multiply(e.q); this.gaze = { yaw, up };
    B.t += dt; if ((B.at -= dt) < 0) { B.t = 0; B.at = mix(2.2, 5.5, this.rnd()) * (this.busy ? 1.6 : 1); } const shut = B.t < .07 ? smooth(0, .07, B.t) : B.t < .1 ? 1 : 1 - smooth(.1, .26, B.t); this.lid = ease(this.lid, clamp(-up * .8, -.24, .42), 30, dt); this.calm = ease(this.calm ?? 1, this.busy ? 0 : 1, 1.5, dt); this.U.uLid.value = mix(this.lid + .06 * this.effort + mix(.05, .17, this.calm) /* the lids of somebody who breathes easily hang a little; nobody stares wide-eyed at nothing */, 1.04, shut);
    if (this.jaw) this.jaw.b.quaternion.copy(Q().setFromAxisAngle(LEFT, .012 + .1 * smooth(.25, .8, this.effort) * (.7 + .5 * this.air))).multiply(this.jaw.q);
  }
  // ---- breath, and the small movements that keep a standing body up
  /** Work done lately (0..1), breath, balance. speed: of the feet; hard: a stroke under way with this force. still: how quietly he stands. */
  breathe(speed, hard, still, dt) {
    this.t += dt; const work = clamp(speed / 4.2, 0, 1) * .75 + hard * .6; this.effort += (clamp(work, 0, 1) - this.effort) * (1 - Math.exp(-dt / (work > this.effort ? 9 : 26))); const E = this.effort; this.ph += dt * 2 * Math.PI * mix(.24, .66, smooth(0, .75, E));
    const s = (this.ph / (2 * Math.PI)) % 1, b = s < .42 ? .5 - .5 * Math.cos(Math.PI * s / .42) : .5 + .5 * Math.cos(Math.PI * (s - .42) / .58), deep = mix(.45, 1.35, E) * (1 - .6 * hard); this.air = ease(this.air, b * deep, 20, dt); this.U.uBreath.value = (this.air - .3) * .0075;
    const a = this.a, I = a.i, t = this.t, k = still, n = (f, p) => Math.sin(t * f + p) * .6 + Math.sin(t * f * 1.73 + p * 2.1) * .4, x = this.air - .35; a.turn(I.Spine1, a.fwd, k * .012 * n(.9, 1)); a.turn(I.Spine1, a.right, k * .01 * n(.7, 4) - x * .008); a.turn(I.Spine2, UP, k * .012 * n(.55, 2)); a.turn(I.Chest, a.right, x * .026); a.turn(I.Neck1, a.right, -x * .018); a.turn(I.LeftShoulder, a.fwd, x * .045); a.turn(I.RightShoulder, a.fwd, -x * .045);
  }
  // ---- hands
  /** tight: 0 carried, 1 in the hit; back: the thumb up behind the handle. */
  hands(tight, back, dt) {
    this.tight = ease(this.tight, tight, tight > this.tight ? 26 : 5, dt); this.back = ease(this.back, back, 9, dt); const t = this.t, L = 1 - this.tight, u = smooth(0, 1, this.back), play = Math.max(0, Math.sin(t * .8) * Math.sin(t * 2.3 + 1)); // now and then the fingers settle again
    for (const f of this.grip) { const o = { Index: .1, Middle: .07, Ring: .1, Pinky: .16, Thumb: .05 }[f.f] * L * (1 + .8 * play * (f.f === 'Index' || f.f === 'Pinky' ? 1 : .3)); f.b.quaternion.copy(f.on).slerp(f.off, f.k === 1 ? o * .4 : o); if (this.tight > .6 && f.f !== 'Thumb' && f.k > 1) f.b.quaternion.slerp(f.off, -.05 * (this.tight - .6)); if (f.up && u > 0) f.b.quaternion.slerp(f.up, u); }
  }
  /** The free hand shut to a fist: every finger is rolled down about the line of the knuckles, joint by joint, to the palm; the thumb lies over them as it lies round the handle. */
  fist() {
    const F = this.a.fingers, of = (n, k) => F.find((f) => f.f === n && +f.b.name.slice(-1) === k), at = (n) => of(n, 1).b.position, h = at('Pinky').clone().sub(at('Index')), o = at('Middle').clone().normalize(), kid = (f) => f.b.children.find((c) => /Hand/.test(c.name))?.position; h.addScaledVector(o, -h.dot(o)).normalize(); const p = h.clone().cross(o); /* across the knuckles, out along the hand, out of the palm */
    const frame = (d, x) => { const e = x.clone().addScaledVector(d, -x.dot(d)).normalize(); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(d, e, d.clone().cross(e))); };
    for (const n of ['Index', 'Middle', 'Ring', 'Pinky']) { const R = [Q()], dir = []; for (let k = 1; k < 5; k++) { const f = of(n, k); if (!f) break; R[k] = R[k - 1].clone().multiply(f.a); dir[k] = kid(f) ? kid(f).clone().applyQuaternion(R[k]).normalize() : dir[k - 1].clone(); } const x = dir[2].clone().cross(dir[3]).normalize(); if (x.dot(h) < 0) x.negate(); of(n, 1).shut = of(n, 1).a.clone(); let up = R[1]; /* the first bone lies in the palm and stays */
      for (let k = 2; k < 5 && of(n, k); k++) { const g = [1.38, 3.05, 4.05][k - 2], D = o.clone().multiplyScalar(Math.cos(g)).addScaledVector(p, Math.sin(g)), w = frame(D, h).multiply(frame(dir[k], x).invert()).multiply(R[k]); of(n, k).shut = up.clone().invert().multiply(w); up = w; } }
    { const [a, b, c] = [1, 2, 3].map((k) => of('Thumb', k)), w = a.q.clone().multiply(b.q), t = w.clone().multiply(c.q); a.shut = a.q.clone(); b.shut = b.q.clone(); c.shut = c.q.clone(); const e = c.b.children.find((k) => /Hand|End/.test(k.name)); if (e) c.shut = w.clone().invert().multiply(Q().setFromUnitVectors(e.position.clone().applyQuaternion(t).normalize(), h.clone().addScaledVector(o, -.12).addScaledVector(p, -.1).normalize())).multiply(t); }
    for (const f of F) f.shut ||= f.q.clone();
  }
  /** The free hand: hanging fingers, more closed when he runs, more open as it reaches. pinch 0..1: closed on the feathers. */
  free(pinch, dt) {
    const a = this.a, v = this.hv ||= { p: a.X[a.i.LeftHand].clone(), s: 0 }, p = a.X[a.i.LeftHand], sp = dt > 0 ? Math.min(6, p.distanceTo(v.p) / dt) : 0; v.p.copy(p); v.s = ease(v.s, sp, 6, dt); const lift = smooth(-.1, .35, p.y - a.X[a.i.LeftArm].y); this.curl = ease(this.curl, clamp(.12 * v.s / 3 - .5 * lift + (this.roams ? 0 : .3) /* in play it is loosely closed, not held out flat */, -.45, .6), 7, dt);
    const t = this.t, c9 = this.clench || 0; for (const f of a.fingers) { const r = clamp(f.r * (1 + this.curl * (f.f === 'Thumb' ? .4 : 1)) * (f.f === 'Index' ? 1 - .5 * lift : 1) + .02 * Math.sin(t * 1.1 + f.r * 20), 0, 1); if (f.n) { f.b.quaternion.copy(f.n).slerp(f.q, clamp(.12 * this.curl + .015 * Math.sin(t * .9), 0, .2)); if (lift > 0) f.b.quaternion.slerp(f.a, .35 * lift); if (pinch > 0) f.b.quaternion.slerp(f.a.clone().slerp(f.q, f.k), pinch); } else f.b.quaternion.copy(f.a).slerp(f.q, mix(r, f.k, pinch)); if (c9 > .01) { if (!f.shut) this.fist(); f.b.quaternion.slerp(f.shut, c9); } }
  }
  // ---- after the pose: cloth, hair and shaft
  after(dt) {
    this.flesh.step(dt); const a = this.a, I = a.i, X = a.X, axis = (p, q) => X[I[q]].clone().sub(X[I[p]]).normalize();
    for (const L of this.lag) L.lag.forEach((s, k) => {
      const o = L.own; let A, P, D;
      if (L.kind === 'hair') { A = V(0, .12, 0).applyQuaternion(a.W[I.Head]).add(X[I.Head]); P = V(0, .055, 0).applyQuaternion(a.W[I.Head]).add(X[I.Head]); D = V(); }
      else { /* the shirt: only which way is out of his chest, for the breath */ A = P = X[I.Hips]; D = axis('Hips', 'Neck1'); o.uAt.value[0].copy(P); o.uAxis.value[0].copy(D); return; }
      const d = this.trail(s, A, dt); o.uSway.value[k].copy(d); o.uAt.value[k].copy(P); o.uAxis.value[k].copy(D);
    });
    this.cloth.step(dt);
    // the shaft: the head's weight against its own hurry, and the shudder of a hit
    const W = a.W[I.RightHand].clone().multiply(a.clubQ), h = V(0, .47, 0).applyQuaternion(W).add(a.clubP.clone().applyQuaternion(a.W[I.RightHand])).add(X[I.RightHand]), S = this.shaft ||= { p: h.clone(), v: V(), x: 0, z: 0, hit: 9, k: 0 }; if (dt > 0) { const v = h.clone().sub(S.p).divideScalar(dt), acc = v.clone().sub(S.v).divideScalar(dt); S.p.copy(h); if (v.length() < 90) S.v.copy(v); else S.v.set(0, 0, 0), acc.set(0, 0, 0); acc.applyQuaternion(W.invert()); const soft = 1 / (2 * Math.PI * 21) ** 2, lim = (x) => .042 * Math.tanh(x / .042); S.x = ease(S.x, lim(-acc.x * soft) * .5, 45, dt); S.z = ease(S.z, lim(-acc.z * soft), 45, dt); S.hit += dt; }
    { const q = a.W[I.RightHand].clone().multiply(a.clubQ), g = a.clubP.clone().applyQuaternion(a.W[I.RightHand]).add(X[I.RightHand]); this.stick = [-.05, .33, .38, .56].map((y) => V(0, y, 0).applyQuaternion(q).add(g)); this.stickN = V(0, 0, 1).applyQuaternion(q); }
    this.U.uBend.value.set(S.x, S.z + S.k * Math.exp(-S.hit / .06) * Math.cos(S.hit * 2 * Math.PI * 14));
  }
  /** The strings have just sent a shuttle off: force 0..1. */
  struck(force) { if (this.shaft) { this.shaft.hit = 0; this.shaft.k = .018 * force; } }

  // ---- out of the body
  shapes() { this.sect = TRUNK.map(([n, lo, hi]) => ({ j: this.a.i[n], lo, hi, ...this.bind(n) })); this.sect.forEach((s) => { s.qi = s.q.clone().invert(); }); }
  fix() { return { d: V(), r: V(), e: V(), on: false }; }
  /** Depth of a ball at P with radius r in the trunk (or the head), and the way out. */
  trunk(P, r, out) {
    const a = this.a; let best = 0; for (const s of this.sect) { const l = P.clone().sub(a.X[s.j]).applyQuaternion(tq.copy(a.W[s.j]).invert()).applyQuaternion(s.q).add(s.x); if (l.y < s.lo || l.y > s.hi) continue; let i = 0; while (i < SECT.length - 2 && SECT[i + 1][0] < l.y) i++; const A = SECT[i], B = SECT[i + 1], u = clamp((l.y - A[0]) / (B[0] - A[0]), 0, 1), hx = mix(A[1], B[1], u), z0 = mix(A[2], B[2], u), z1 = mix(A[3], B[3], u), hz = (z1 - z0) / 2, x = l.x, z = l.z - (z0 + z1) / 2, e = Math.hypot(x / hx, z / hz), m = Math.hypot(x, z), d = r - (e < 1e-3 ? -hz : m * (1 - 1 / e)); if (d > best) { best = d; out.set(x / hx / hx, 0, z / hz / hz); if (out.lengthSq() < 1e-6) out.set(0, 0, 1); out.normalize().applyQuaternion(s.qi).applyQuaternion(a.W[s.j]); } }
    return best;
  }
  skull(P, r, out) { const a = this.a, H = a.i.Head, l = P.clone().sub(a.X[H]).applyQuaternion(tq.copy(a.W[H]).invert()), x = l.x / .09, y = (l.y - .06) / .13, z = (l.z - .002) / .112, e = Math.hypot(x, y, z), d = r - (e < 1e-3 ? -.1 : Math.hypot(l.x, l.y - .06, l.z - .002) * (1 - 1 / e)); if (d <= 0) return 0; out.set(x / .09, y / .13, z / .112).normalize().applyQuaternion(a.W[H]); return d; }
  cap(P, r, A, B, r0, r1, out) { const d = tv.copy(B).sub(A), t = clamp(tu.copy(P).sub(A).dot(d) / d.lengthSq(), 0, 1), n = out.copy(P).sub(A).addScaledVector(d, -t), l = n.length(), deep = r + mix(r0, r1, t) - l; if (deep <= 0) return 0; if (l > 1e-5) n.multiplyScalar(1 / l); else n.copy(this.a.fwd); return deep; }
  /** Two rods, a-b and A-B: how deep they are in each other, the way out for the first (out) and where along it (at). */
  cross(a, b, A, B, r, r0, r1, out, at) {
    const u = tv.copy(b).sub(a), v = tu.copy(B).sub(A), w = tw.copy(a).sub(A), uu = u.dot(u), uv = u.dot(v), vv = v.dot(v), uw = u.dot(w), vw = v.dot(w), D = uu * vv - uv * uv; let s = D > 1e-9 ? clamp((uv * vw - vv * uw) / D, 0, 1) : .5; const t = clamp((uv * s + vw) / vv, 0, 1); s = clamp((uv * t - uw) / uu, 0, 1);
    at.copy(a).addScaledVector(u, s); out.copy(at).sub(A).addScaledVector(v, -t); const l = out.length(), d = r + mix(r0, r1, t) - l; if (d <= 0) return 0; if (l > 1e-5) out.multiplyScalar(1 / l); else out.copy(this.a.fwd); return d;
  }
  /** The free forearm in passing from one take to the next: where it would cut through the trunk it is led round it, out by as much as it is in. */
  graze() {
    const a = this.a, I = a.i, l = I.LeftForeArm, h = I.LeftHand, E = a.X[l].clone(), H = a.X[h].clone(), q0 = a.W[h].clone(), n = V(), P = V(), d = V(), e = V(); let on = false;
    for (let it = 0; it < 5; it++) { let worst = 0; for (const f of [.15, .4, .65, .9, 1.15]) { const g = Math.min(1, f); P.copy(E).add(e).lerp(H, f).addScaledVector(d, f); const x = this.trunk(P, mix(.043, .032, g) + .004, n); if (x > .001) { worst = Math.max(worst, x); d.addScaledVector(n, x * g * .9); e.addScaledVector(n, x * (1 - g) * .9); } } if (worst < .001) break; on = true; }
    if (!on) return; if (d.length() > .2) d.setLength(.2); a.limb(I.LeftArm, l, h, H.add(d), E.add(e).addScaledVector(d, .5)); a.setW(h, q0); a.fk(h);
  }
  /** Move a forearm, its hand and (right) the racket out of whatever they are in, a little at a time so that nothing jumps. w: 0 round the meeting, where the racket's way is not to be touched. */
  clear(side, w, dt, skip = '') {
    const a = this.a, I = a.i, X = a.X, R = side === 'r', S = R ? 'Right' : 'Left', O = R ? 'Left' : 'Right', F = R ? this.fixR : this.fixL, u = I[S + 'Arm'], l = I[S + 'ForeArm'], h = I[S + 'Hand']; if (dt > 0) { const k = Math.exp(-dt * 6); F.d.multiplyScalar(k); F.r.multiplyScalar(k); F.e.multiplyScalar(k); }
    const E0 = X[l].clone(), H0 = X[h].clone(), q0 = a.W[h].clone(), yaw = Q().setFromAxisAngle(UP, Math.atan2(a.fwd.x, a.fwd.z)), back = yaw.clone().invert(), d = F.d.clone().applyQuaternion(yaw), r = F.r.clone().applyQuaternion(yaw), e = F.e.clone().applyQuaternion(yaw), d0 = d.clone(), r0 = r.clone(), e0 = e.clone(), n = V(), P = V(), ax = V(), k = this.head || 1; let found = false;
    const caps = [[X[I.Neck1], X[I.Head], .055, .055], [X[I[O + 'Arm']], X[I[O + 'ForeArm']], .052, .046], [X[I.LeftLeg], X[I.LeftShin], .092, .066], [X[I.RightLeg], X[I.RightShin], .092, .066]]; if (!R && this.stick && !/club/.test(skip)) caps.push([this.stick[0], this.stick[1], .014, .01], [this.stick[2], this.stick[3], .035, .035]); /* the free arm makes way for the racket */ if (R) caps.push([X[I.LeftForeArm], X[I.LeftHand], .042, .03]); if (R && !/hand/.test(skip)) caps.push([X[I.LeftHand], V(0, .1, 0).applyQuaternion(a.W[I.LeftHand]).add(X[I.LeftHand]), .035, .035]); const shins = [[X[I.LeftShin], X[I.LeftFoot], .055, .045], [X[I.RightShin], X[I.RightFoot], .055, .045]];
    const deep = (rad, club) => { let b = this.trunk(P, rad, n); if (b > 0) t0.copy(n); const s = this.skull(P, rad, n); if (s > b) { b = s; t0.copy(n); } for (const c of club === true ? caps.concat(shins) : club === null ? caps : []) { const x = this.cap(P, rad, c[0], c[1], c[2], c[3], n); if (x > b) { b = x; t0.copy(n); } } return b; };
    for (let it = 0; it < 6; it++) {
      const H = H0.clone().add(d), E = E0.clone().addScaledVector(d, .5).add(e), rl = r.length(), rq = rl > 1e-6 ? Q().setFromAxisAngle(ax.copy(r).divideScalar(rl), rl) : Q(), hq = rq.clone().multiply(q0); let worst = 0;
      for (const f of [.15, .4, .65, .9]) { P.copy(E).lerp(H, f); const x = deep(mix(.043, .03, f) + .004, null); if (x > .001) { worst = Math.max(worst, x); d.addScaledVector(t0, x * f * .9); e.addScaledVector(t0, x * (1 - f) * .9); } }
      for (const f of [.045, .095]) { P.set(0, f, 0).applyQuaternion(hq).add(H); const x = deep(.036, null); if (x > .001) { worst = Math.max(worst, x); d.addScaledVector(t0, x * .8); } }
      if (R) { const cq = hq.clone().multiply(a.clubQ), g = a.clubP.clone().applyQuaternion(hq).add(H); const far = [0, 0], nb = [n1, n2], pb = [p1, p2]; for (const [x, y, rad] of k > 1.02 ? CLUB2 : CLUB) { P.set(x, y, 0).applyQuaternion(cq).add(g); const z = deep(rad, y > .33), i = y > .15 ? 1 : 0; if (z > far[i]) { far[i] = z; nb[i].copy(t0); pb[i].copy(P); } }
        { /* handle and shaft against a limb, line to line: the way out is square to both */ const s0 = V(0, -.06, 0).applyQuaternion(cq).add(g), s1 = V(0, .33, 0).applyQuaternion(cq).add(g); for (const c of caps.concat(shins, [[X[u], E, .05, .045]])) { const z = this.cross(s0, s1, c[0], c[1], .011, c[2], c[3], n, P); if (z <= 0) continue; const i = P.distanceTo(s0) > .21 ? 1 : 0; if (c[0] === X[u] && !i) continue; if (z > far[i]) { far[i] = z; nb[i].copy(n); pb[i].copy(P); } } }
        for (const i of [0, 1]) if (far[i] > .001) { /* near the hand the hand gives way, further up the racket turns in it */ worst = Math.max(worst, far[i]); d.addScaledVector(nb[i], far[i] * (i ? .3 : .8)); if (i) { ax.copy(pb[i]).sub(H).cross(nb[i]); const s = ax.lengthSq(); if (s > 1e-3) r.addScaledVector(ax, Math.min(.3, far[i] * .7 / Math.sqrt(s)) / Math.sqrt(s)); } } }
      if (worst < .001) break; found = true;
    }
    if (d.length() > .3) d.setLength(.3); if (r.length() > .9) r.setLength(.9); if (e.length() > .2) e.setLength(.2);
    const slow = (x, x0, v) => { const c = x.clone().sub(x0), m = v * dt; if (c.length() > m) c.setLength(m); return x.copy(x0).add(c); }; if (dt > 0) { slow(d, d0, 4.5); slow(r, r0, 16); slow(e, e0, 4); } F.d.copy(d).applyQuaternion(back); F.r.copy(r).applyQuaternion(back); F.e.copy(e).applyQuaternion(back);
    const big = Math.max(d.length(), r.length() * .3, e.length()); F.on = found; if (w <= 0 || big < .0008) return false; const rl = r.length() * w, rq = rl > 1e-6 ? Q().setFromAxisAngle(ax.copy(r).normalize(), rl) : Q(), pole = E0.clone().addScaledVector(d, .5 * w).addScaledVector(e, w); a.limb(u, l, h, H0.addScaledVector(d, w), pole); a.setW(h, rq.multiply(q0)); a.fk(h); return true;
  }
}
const tq = Q(), tv = V(), tu = V(), tw = V(), t0 = V(), n1 = V(), n2 = V(), p1 = V(), p2 = V();
/** Points of a racket that must stay outside: handle, shaft, rim, strings; and the same for the larger head. */
const club = (k) => { const L = [[0, -.06, .016], [0, .1, .013], [0, .17, .008], [0, .24, .008], [0, .3, .008]]; for (let i = 0; i < 12; i++) { const f = i / 12 * 2 * Math.PI; L.push([Math.cos(f) * .098 * k, .47 + Math.sin(f) * .133 * k, .012]); } for (let i = 0; i < 6; i++) { const f = i / 6 * 2 * Math.PI + .5; L.push([Math.cos(f) * .05 * k, .47 + Math.sin(f) * .07 * k, .01]); } L.push([0, .47, .01]); return L; }, CLUB = club(1), CLUB2 = club(1.35);
/** How far a vertex at (x out, y up, z ahead) of an eye goes round with the closing lid: the upper one comes down on the lower. */
function lid(x, y, z) {
  if (z < 4e-3 || Math.abs(x) > .0165 || y > .02 || y < -.02) return 0; const X = x * 1e3, Y = y * 1e3, up = X < 0 ? .1 - .021 * X * X : .1 - .007 * X * X, low = X < 0 ? -6.1 - .002 * X * X : -6.1 + .012 * X * X + .00022 * X ** 4, gap = Math.max(0, up - low + .35) * smooth(16.4, 12.8, Math.abs(X)), mid = (up + low) / 2, A = gap / (17 - .035 * X * X);
  return Y > mid ? A * (1 - smooth(up + .6, up + 9.5, Y)) : -.12 * A * (1 - smooth(low - .5, low - 5, Y));
}
const chest = (y) => smooth(.08, .24, y) * (1 - smooth(.36, .47, y));

/** Where one of them looks: the shuttle while it flies, the other as it comes to him, and between the rallies wherever people look. */
export class Gaze {
  constructor(p, other, i, side = i) { this.p = p; this.o = other; this.i = i; this.side = side; this.rnd = dice(i * 1009 + 77); this.left = 0; this.to = null; }
  pick(list) { let s = 0; for (const [w] of list) s += w; s *= this.rnd(); for (const [w, f, a, b] of list) if ((s -= w) <= 0) { this.to = f; this.left = mix(a, b, this.rnd()); return; } }
  step(g, dt) {
    const p = this.p, o = this.o, I = p.input, X = p.actor.X, i = p.actor.i, b = g.bird?.p ? g.now() : null, B = b && V(b.x, b.y, b.z), act = p.walk.action?.kind === 'act' ? p.walk.action.take.kind : null, life = p.actor.life; if (!X) return; let w = 1; const face = () => o.actor.X[o.actor.i.Head].clone().addScaledVector(UP, .03); this.left -= dt; life.busy = g.flying; life.brisk = ease(life.brisk || 0, g.flying && g.last === this.side && g.t - g.hitAt < .4 ? 1 : 0, g.flying ? 30 : 6, dt);
    if (g.flying && B) {
      this.left = 0; this.to = null; if (g.last === this.side) { const e = (g.t - g.hitAt) / Math.max(.3, g.bird.tr.time), k = smooth(.25, .6, e) * .55; const s = g.t - g.hitAt, p0 = g.bird.tr.path?.[0]; I.look = B.lerp(face().addScaledVector(UP, -.2), k); if (p0 && s < .2) I.look.lerp(V(p0.x, p0.y, p0.z), 1 - smooth(0, .07, s)); /* the eyes stay on the place of the hit until the shuttle is well away */ } else I.look = B; // his own shot he follows, then he reads the other
    } else {
      const v = p.walk.vel, sp = Math.hypot(v.x, v.z), dir = sp > .25 ? v.clone().setY(0).normalize() : V(Math.sin(p.walk.yaw), 0, Math.cos(p.walk.yaw)), floor = () => p.pos.clone().addScaledVector(sp > .25 ? v.clone().setY(0).normalize() : V(Math.sin(p.walk.yaw), 0, Math.cos(p.walk.yaw)), 3.4).setY(.1), net = () => V(clamp(p.pos.x, -2, 2) * .5, 1.45, 0), mine = () => V(0, .47, 0).applyQuaternion(p.club.q).add(p.club.g);
      if (g.state === 'serve') { const serving = g.giver === this.i, hot = serving ? p.state === 'swing' : p.state !== 'ready' || o.state !== 'ready'; if (this.was !== 'serve') this.left = 0; if (hot && !this.hot) this.left = 0; this.hot = hot; if (this.left <= 0) { const shut = () => { const n = g.bird.p; return n ? V(n.x, n.y, n.z) : face(); }; if (serving) this.pick(hot ? [[1, shut, .3, .6]] : p.state === 'wind' ? [[1, face, .3, .6]] : [[3, face, .8, 1.8], [1.1, shut, .35, .7], [.8, net, .3, .7]]); else this.pick(hot ? [[1, shut, .4, .8]] : [[3, shut, .7, 1.7], [1, face, .4, 1], [.4, mine, .3, .6]]); } }
      else { const since = g.t - (g.deadAt || 0); if (since < .5 && this.was !== 'point' && B) { const at = B.clone(); this.to = () => at; this.left = .7 + .7 * this.rnd(); } if (this.left <= 0) { const walk = () => p.pos.clone().addScaledVector(dir, 4).setY(.9), board = V(0, 4.4, -13.8); this.pick(sp > .4 ? [[.9, floor, .6, 1.2], [2.2, walk, .6, 1.5], [1.4, face, .5, 1.1], [.5, mine, .5, 1]] : [[.8, floor, .6, 1.2], [2.4, face, .6, 1.4], [1.1, mine, .7, 1.5], [.8, net, .4, .9], ...(this.i === 0 ? [[.8, () => board, .6, 1.2]] : [])]); } }
      I.look = this.to ? this.to() : null; if (act) w = { cheer: .35, win: .4, sad: .3, lose: .25, wipe: .15, rest: .85, hop: 1 }[act] ?? .6; if (act === 'sad' || act === 'lose') I.look = floor(); if (act === 'cheer' || act === 'win') I.look = face();
    }
    this.was = g.state; I.gaze = w;
  }
}
