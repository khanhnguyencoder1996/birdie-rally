// The people in the hall: an umpire on the high chair, two line judges, who waits on the players' benches, who sits in the stand and stands along the far wall.
// Four low bodies (work/crowd_people.py) in frozen poses kept in a small picture; the vertex shader goes from one to the other, turns the heads after the shuttle, lets them breathe and clap.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smooth } from './flight.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lin = (h) => new T.Color(h);
/* a stream of its own: the game's numbers stay as they are */
let seed = 20; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646, pick = (a) => a[Math.floor(rnd() * a.length)];
const SKIN = ['#c98f6c', '#b87a56', '#d9a582', '#a56a48', '#c58a63', '#d2996f'], HAIR = ['#15110f', '#1b1512', '#231a15', '#120f0e', '#2b1f18'], GREY = '#77726c';
const TOPS = ['#5d6f86', '#8a4a42', '#d5d0c4', '#3c4a45', '#7d7468', '#2f3b52', '#a58a5e', '#5a4658', '#8fa3a8', '#454545', '#b9b3a6', '#4f6b5c', '#6e3b3b', '#c4b48f', '#39505e'], BOTS = ['#2b3342', '#1e2126', '#3b3a38', '#4a4438', '#323c46', '#26282c', '#555049'];
/** Where they are: body or null, pose, place, way they face (0 = to the player's end), size, and what they wear if it is laid down. */
function places() {
  const P = [], add = (o) => P.push({ body: null, size: 1, ...o }), W = -Math.PI / 2;
  add({ body: 'minh', pose: 'su', x: 4.345, y: 1.585, z: 0, face: W, job: 'umpire', look: .95 });
  add({ body: 'khang', pose: 's0', x: -3.55, y: .445, z: -10.35, face: .12, job: 'judge', look: .7, chair: 1 }); add({ body: 'lan', pose: 's2', x: 3.75, y: .445, z: -10.35, face: -.12, job: 'judge', look: .7, chair: 1 });
  // the players' benches on the left: a trainer and two who play next
  add({ body: 'khang', pose: 's1', x: -7.4, y: .458, z: -6.58, face: -W, look: 1, job: 'team' }); add({ body: 'hoa', pose: 's3', x: -7.4, y: .458, z: -4.02, face: -W - .08, look: 1, job: 'team' }); add({ body: 'minh', pose: 's4', x: -7.4, y: .458, z: -3.5, face: -W + .1, look: .9, job: 'team' });
  // along the far wall in twos and threes; the middle, behind the opponent, stays free
  for (const [x, z, p, b, f] of [[-6.2, -13.3, 't1', 'khang', .2], [-5.62, -13.12, 't0', 'lan', .05], [-3.95, -13.35, 't2', 'minh', .1], [-3.3, -13.2, 't1', 'hoa', -.1], [-2.78, -13.36, 't0', 'khang', -.25], [2.62, -13.32, 't1', 'minh', .2], [3.2, -13.18, 't0', 'hoa', .05], [4.95, -13.34, 't2', 'khang', -.05], [5.55, -13.2, 't1', 'lan', -.25], [-9.9, -13.15, 't1', 'lan', .3]]) add({ body: b, pose: p, x, y: 0, z, face: f, look: .8 });
  // the stand on the right: four rows, in groups, seats left free
  const rows = [[-9.0, -8.35, -7.1, -5.3, -4.68, -1.9, -1.28, .55, 5.2], [-8.7, -7.12, -6.45, -4.3, -2.2, -.35, .28, 1.75, 4.6], [-9.1, -6.9, -6.25, -5.0, -1.55, -.92, 1.1], [-7.6, -5.75, -2.35, .1, .75]];
  rows.forEach((r, i) => r.forEach((z) => add({ pose: pick(['s0', 's0', 's1', 's1', 's2', 's3', 's4']), x: 7.75 + i * .86 + .5, y: .34 + i * .42 + .4425, z: z + (rnd() - .5) * .16, face: W + (rnd() - .5) * .3, look: .75 + .3 * rnd() })));
  let was = ''; for (const p of P) { if (!p.body) { do p.body = pick(['khang', 'minh', 'lan', 'hoa']); while (p.body === was); } was = p.body; p.size *= .955 + .075 * rnd(); } /* no two alike side by side */ return P;
}
const VERT = `
attribute vec3 aRest; attribute vec4 aA, aB; attribute vec4 cSkin, cHair, cTop, cBot; uniform highp sampler2D tPose; uniform int uN; uniform float uT, uClap, uUp, uTense, uCuff, uOurs; uniform vec3 uBird, uSlow;
varying vec2 vUv; varying vec3 vN, vRest, vSkin, vHair, vTop, vBot, vFlag, vAt;
vec4 P( int r ) { return texelFetch( tPose, ivec2( gl_VertexID * 2, r ), 0 ); } vec3 N( int r ) { return texelFetch( tPose, ivec2( gl_VertexID * 2 + 1, r ), 0 ).xyz; } vec3 K( int r ) { return texelFetch( tPose, ivec2( uN * 2, r ), 0 ).xyz; }
void main() {
  int r = int( aA.x + .5 ), o = aB.x > .5 ? 12 : 6; float c = smoothstep( aA.w, aA.w + .12, uClap ), b = .5 + .5 * sin( 6.2831853 * ( uT * aA.z + aA.y ) ), u = smoothstep( aA.w * .7, aA.w * .7 + .25, uUp ); b = b * b * ( 3.0 - 2.0 * b );
  vec4 q = P( r ); vec3 p = mix( mix( q.xyz, mix( P( o ).xyz, P( o + 1 ).xyz, b ), c ), P( o + 2 ).xyz, u ), n = mix( mix( N( r ), mix( N( o ), N( o + 1 ), b ), c ), N( o + 2 ), u ), k = mix( mix( K( r ), K( o ), c ), K( o + 2 ), u );
  float hw = q.w, y = aRest.y, ax = abs( aRest.x );
  // everyday clothes over the sports kit: long trousers, a sleeve to the wrist
  p += normalize( n ) * uOurs * ( cBot.a * .024 * smoothstep( .64, .5, y ) * smoothstep( .07, .16, y ) + step( .5, cTop.a ) * .010 * smoothstep( .22, .3, ax ) * smoothstep( uCuff + .02, uCuff - .03, ax ) );
  p += n * .0045 * sin( uT * 1.5 + aB.z ) * smoothstep( 1.05, 1.2, y ) * smoothstep( 1.5, 1.4, y );
  float up = max( 0.0, p.y - ( aB.x > .5 ? .85 : .08 ) ); p.x += up * ( .014 * sin( uT * .43 + aB.z * 2.0 ) + .008 * sin( uT * .91 + aB.z * 5.0 ) ); p.z += up * ( .10 * uTense * aB.w + .010 * sin( uT * .37 + aB.z * 3.0 ) ); k.z += .10 * uTense * aB.w * max( 0.0, k.y - ( aB.x > .5 ? .85 : .08 ) );
  mat3 M = mat3( instanceMatrix ); vec3 to = transpose( M ) * ( mix( uBird, uSlow, fract( aB.z * 3.7 ) ) - ( instanceMatrix * vec4( k, 1.0 ) ).xyz );
  float yw = clamp( atan( to.x, to.z ), -1.15, 1.15 ) * aB.y * hw, pt = clamp( atan( to.y, length( to.xz ) ), -.35, .5 ) * .55 * hw; vec3 d = p - k; float cp = cos( pt ), sp = sin( pt ), cy = cos( yw ), sy = sin( yw );
  d = vec3( d.x, d.y * cp + d.z * sp, d.z * cp - d.y * sp ); n = vec3( n.x, n.y * cp + n.z * sp, n.z * cp - n.y * sp ); d = vec3( d.x * cy + d.z * sy, d.y, d.z * cy - d.x * sy ); n = vec3( n.x * cy + n.z * sy, n.y, n.z * cy - n.x * sy ); p = mix( p, k + d, step( .001, hw ) );
  vUv = uv; vRest = aRest; vN = normalize( M * n ); vSkin = cSkin.rgb; vHair = cHair.rgb; vTop = cTop.rgb; vBot = cBot.rgb; vFlag = vec3( cTop.a, cBot.a, cHair.a ); vec4 w = instanceMatrix * vec4( p, 1.0 ); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`, FRAG = `
uniform sampler2D tDetail, tMask; uniform float uCuff, uOurs; uniform vec3 uLight; varying vec2 vUv; varying vec3 vN, vRest, vSkin, vHair, vTop, vBot, vFlag, vAt;
void main() {
  vec3 d = texture2D( tDetail, vUv ).rgb * 2.0, m = texture2D( tMask, vUv ).rgb, c = vSkin * d; float y = vRest.y, ax = abs( vRest.x ), ao = clamp( d.g, 0.0, 1.0 ), kind = floor( vFlag.x * 8.0 + .5 ), front = step( 0.0, vRest.z ), free = 1.0 - max( m.r, max( m.g, m.b ) );
  float longs = step( 4.0, kind ), deco = mod( kind, 4.0 ), sleeve = longs * free * step( .2, ax ) * step( ax, uCuff ) * step( .98, y ), legs = free * vFlag.y * step( ax, .3 ) * step( .085, y ) * step( y, .97 );
  float foot = free * step( y, .11 ) * step( ax, .32 ) * ( 1.0 - legs ); ao = mix( ao, .46 + .46 * ao, max( sleeve, legs ) );
  vec3 top = vTop; if ( deco > .5 && deco < 1.5 ) top = mix( top, vec3( .62, .6, .56 ), step( .5, fract( y * 13.0 ) ) * step( ax, .24 ) ); else if ( deco > 1.5 && deco < 2.5 ) top = mix( top, vec3( .66 ), front * step( ax, .062 ) * step( 1.0, y ) ); else if ( deco > 2.5 ) top = mix( top, top * .35, step( .175, ax ) );
  c = mix( c, top * ao * 1.12, clamp( m.r + sleeve, 0.0, 1.0 ) ); c = mix( c, vBot * ao * 1.12, clamp( m.g + legs, 0.0, 1.0 ) ); c = mix( c, vHair * d.g, m.b ); c = mix( c, vec3( vFlag.z ) * clamp( .35 + .8 * ao, 0.0, 1.0 ), foot );
  // lamps overhead and over the court, the warm floor from below; a little greyer and darker than the court, out of the way of the eye
  vec3 n = normalize( vN ); if ( ! gl_FrontFacing ) { n = - n; c *= .45; } /* into a sleeve or a trouser leg */ vec3 L = normalize( vec3( - vAt.x * .75, 7.0, ( - 1.5 - vAt.z ) * .5 ) ); vec3 e = mix( vec3( .17, .135, .10 ), vec3( .40, .40, .41 ), n.y * .5 + .5 ) + vec3( .62, .58, .51 ) * pow( max( 0.0, dot( n, L ) * .8 + .2 ), 1.4 );
  c *= e * uLight; float g = dot( c, vec3( .2126, .7152, .0722 ) ); gl_FragColor = vec4( mix( vec3( g ), c, .77 ), 1.0 );
}`;
export class Crowd {
  /** Never in the way of the game: without its file the hall stays empty. */
  static async build(scene, files, hall) { try { const c = new Crowd(); let b = new Uint8Array(await files('crowd.bin')); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); await c.make(scene, b, hall); return c; } catch (e) { console.warn('no people:', e.message); return null; } }
  async make(scene, b, hall) {
    const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), D = b.buffer.slice(b.byteOffset + 4 + n), U = this.U = { uT: { value: 0 }, uClap: { value: 0 }, uUp: { value: 0 }, uTense: { value: 0 }, uBird: { value: V(0, 1.6, 0) }, uSlow: { value: V(0, 1.6, 0) }, uLight: { value: V(1, 1, 1).multiplyScalar(.88) } };
    const pic = async ([o, l], srgb) => { const t = new T.Texture(await createImageBitmap(new Blob([new Uint8Array(D, o, l)]), { imageOrientation: 'flipY', colorSpaceConversion: 'none' })); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
    U.tDetail = { value: await pic(H.detail, true) }; U.tMask = { value: await pic(H.mask, false) };
    const all = this.all = places(), row = (k) => H.poses.indexOf(k), G = this.group = new T.Group(), k = 1 / H.scale; G.name = 'Crowd'; this.tris = 0;
    for (const B of H.bodies) {
      const L = all.filter((p) => p.body === B.name), N = B.n, R = H.poses.length, w = N * 2 + 1, t = new Float32Array(w * R * 4), P = new Int16Array(D, B.pos, N * R * 3), Q = new Int8Array(D, B.nor, N * R * 3), hd = new Uint8Array(D, B.head, N), ours = /khang|minh/.test(B.name); if (!L.length) continue;
      for (let r = 0; r < R; r++) { for (let i = 0; i < N; i++) { const a = (r * w + i * 2) * 4, s = (r * N + i) * 3; for (let c = 0; c < 3; c++) { t[a + c] = P[s + c] * k; t[a + 4 + c] = Q[s + c] / 127; } t[a + 3] = hd[i] / 255; } t.set(B.pivots[r], (r * w + N * 2) * 4); }
      const pose = new T.DataTexture(t, w, R, T.RGBAFormat, T.FloatType); pose.needsUpdate = true; const g = new T.BufferGeometry(), rest = new Float32Array(new Int16Array(D, B.rest, N * 3)).map((v) => v * k); g.setIndex(new T.BufferAttribute(new Uint16Array(D, B.index, B.tri * 3), 1)); g.setAttribute('position', new T.BufferAttribute(rest, 3)); g.setAttribute('aRest', g.attributes.position); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(D, B.uv, N * 2), 2, true));
      const A = { aA: [], aB: [], cSkin: [], cHair: [], cTop: [], cBot: [] }, col = (h, a) => { const c = lin(h); return [c.r, c.g, c.b, a]; }, mesh = new T.InstancedMesh(g, new T.ShaderMaterial({ uniforms: { ...U, tPose: { value: pose }, uN: { value: N }, uCuff: { value: ours ? .455 : .645 }, uOurs: { value: ours ? 1 : 0 } }, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide }), L.length), q = new T.Quaternion(), m = new T.Matrix4();
      L.forEach((p, i) => { const st = p.pose[0] === 't', team = p.job === 'team', off = p.job === 'umpire' || p.job === 'judge', old = !p.job && rnd() < .14, long = off ? 0 : team ? 1 : rnd() < .4 ? 1 : 0, deco = off || team ? (team ? 3 : 0) : pick([0, 0, 1, 2, 3, 0]);
        mesh.setMatrixAt(i, m.compose(V(p.x, p.y, p.z), q.setFromAxisAngle(V(0, 1, 0), p.face), V(p.size, p.size, p.size))); A.aA.push(row(p.pose), rnd(), 2.5 + 1.5 * rnd(), off ? 9 : team ? .3 + .2 * rnd() : .06 + .62 * rnd()); A.aB.push(st ? 1 : 0, p.look ?? .9, rnd() * 6.28, off ? .15 : .5 + rnd());
        A.cSkin.push(...col(pick(SKIN), 1)); A.cHair.push(...col(old ? GREY : pick(HAIR), pick([.55, .12, .5, .08, .3]))); A.cTop.push(...col(p.job === 'umpire' ? '#33425e' : p.job === 'judge' ? '#8c3a33' : team ? '#2c6b66' : pick(TOPS), (long * 4 + deco) / 8)); A.cBot.push(...col(off ? '#1c1f25' : team ? '#23272e' : pick(BOTS), ours ? (team || rnd() < .13 ? 0 : 1) : 1)); });
      for (const [n, v] of Object.entries(A)) g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(v), 4)); mesh.frustumCulled = false; mesh.name = 'People ' + B.name; G.add(mesh); this.tris += B.tri * L.length;
    }
    this.extras(G, all); scene.add(G); hall?.mirrorHook?.((on) => { G.visible = !on && !this.off; }); this.n = all.length; this.tense = 0; this.at = 0; this.claps = 0; this.till = this.upAt = this.upTill = -1; this.t = 0;
  }
  /** The two judges' chairs, and the soft dark under everybody's feet. */
  extras(G, all) {
    const box = (w, h, d, x, y, z, rx = 0) => new T.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), one = [box(.42, .025, .42, 0, .432, 0), box(.42, .30, .02, 0, .72, -.235, -.12), ...[-1, 1].flatMap((s) => [box(.022, .43, .022, s * .19, .215, .18), box(.022, .90, .022, s * .19, .44, -.215, -.06)])], chairs = all.filter((p) => p.chair).flatMap((p) => one.map((g) => g.clone().translate(0, 0, -.02).rotateY(p.face).translate(p.x, 0, p.z)));
    const c = new T.Mesh(mergeGeometries(chairs), new T.MeshStandardMaterial({ color: 0x23282c, roughness: .55, envMapIntensity: .8 })); c.name = 'Judges’ chairs'; G.add(c); this.tris += c.geometry.index.count / 3;
    const S = 64, a = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { const x = (i % S + .5) / S * 2 - 1, y = (Math.floor(i / S) + .5) / S * 2 - 1, r = Math.hypot(x, y); a[i * 4 + 3] = 150 * smooth(1, .12, r); } const t = new T.DataTexture(a, S, S); t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.needsUpdate = true;
    const L = all.filter((p) => p.job !== 'umpire'), d = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), L.length), q = new T.Quaternion(), m = new T.Matrix4(); L.forEach((p, i) => { const st = p.pose[0] === 't', f = st ? .02 : .2; d.setMatrixAt(i, m.compose(V(p.x + Math.sin(p.face) * f, (st ? 0 : p.y - .4425) + .012, p.z + Math.cos(p.face) * f), q.setFromAxisAngle(V(0, 1, 0), p.face), V(st ? .95 : .72, 1, st ? .8 : 1.05))); }); d.frustumCulled = false; d.renderOrder = 2; d.name = 'Under the feet'; G.add(d); this.tris += 2 * L.length;
  }
  /** v: how many join in (0..1), for how long, how soon. */
  clap(v, secs, wait = 0) { this.claps = v; this.from = this.t + wait; this.till = this.t + wait + secs; }
  /** Arms up at the end of the match, v: how many of them. */
  rise(v, secs, wait = 0) { this.arms = v; this.upAt = this.t + wait; this.upTill = this.t + wait + secs; }
  stir(v) { this.jump = v; }
  step(dt, game, shuttle) {
    const U = this.U; this.t += dt; U.uT.value = this.t; const on = this.t > (this.from ?? 0) && this.t < this.till, e = (u, g, k) => { u.value += (g - u.value) * (1 - Math.exp(-k * dt)); }; e(U.uClap, on ? this.claps * smooth(this.till, this.till - .9, this.t) : 0, on ? 7 : 4); e(U.uUp, this.t > this.upAt && this.t < this.upTill ? this.arms : 0, 4); this.jump = Math.max(0, (this.jump || 0) - dt * .8); e(U.uTense, clamp(this.tense + this.jump, 0, 1), 3);
    const b = game.bird?.p && (game.flying ? game.now() : game.bird.p), s = b || { x: 0, y: 1.4, z: 0 }; for (const [u, k] of [[U.uBird, 7], [U.uSlow, 3.6]]) { const f = 1 - Math.exp(-k * dt); u.value.x += (s.x - u.value.x) * f; u.value.y += (Math.max(.9, s.y) - u.value.y) * f; u.value.z += (s.z - u.value.z) * f; }
  }
}
