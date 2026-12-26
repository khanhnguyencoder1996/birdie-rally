// What a man is made of, as light finds it: a body that stands in its own way (under the chin, in the armpits, between the legs), skin that light goes into and
// comes out of redder, hair with a gleam along the strand, wet eyes under their lids, cloth that folds where he bends, and sweat that comes with the work.
// Everything here is worked out for the points of him that are seen; nothing is added to what is downloaded.
import * as T from 'three';
import { clamp, smooth } from './flight.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ease = (x, g, k, dt) => x + (g - x) * (1 - Math.exp(-k * dt)), N = 11, sat = (x) => clamp(x, 0, 1);
/** The limbs as round bars: from joint, to joint, how thick there and there. The trunk is two of them side by side, the head one more. */
const BARS = [['LeftArm', 'LeftForeArm', .05, .042], ['RightArm', 'RightForeArm', .05, .042], ['LeftForeArm', 'LeftHand', .042, .034], ['RightForeArm', 'RightHand', .042, .034], ['LeftLeg', 'LeftShin', .086, .06], ['RightLeg', 'RightShin', .086, .06], ['LeftShin', 'LeftFoot', .058, .042], ['RightShin', 'RightFoot', .058, .042]];
const NOISE = `
  float fh( vec3 p ) { p = fract( p * .3183099 + .1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  float fn( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( fh( i ), fh( i + vec3( 1, 0, 0 ) ), f.x ), mix( fh( i + vec3( 0, 1, 0 ) ), fh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( fh( i + vec3( 0, 0, 1 ) ), fh( i + vec3( 1, 0, 1 ) ), f.x ), mix( fh( i + vec3( 0, 1, 1 ) ), fh( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`;
const PARS = `#include <common>
  varying vec3 vWp, vBi; varying float vPart; uniform vec4 uBarA[ ${N} ], uBarB[ ${N} ]; uniform float uWet, uFlush; uniform vec3 uCrown; ${NOISE}
  /* how much of the hall a point with this normal still sees past his own limbs */
  float open_( vec3 p, vec3 n ) { float k = 1.0; for ( int i = 0; i < ${N}; i ++ ) { vec3 a = uBarA[ i ].xyz, ba = uBarB[ i ].xyz - a, d; float h = clamp( dot( p - a, ba ) / dot( ba, ba ), 0.0, 1.0 ), r = mix( uBarA[ i ].w, uBarB[ i ].w, h ); d = a + ba * h - p; float l2 = max( dot( d, d ), 1e-6 ); k *= 1.0 - min( .9, 1.3 * saturate( dot( n, d ) / sqrt( l2 ) * 1.1 - .06 ) * min( 1.0, r * r / l2 ) ); }
    return k * ( 1.0 - .34 * saturate( - n.y ) * smoothstep( .75, .0, p.y ) ); }
  vec3 bounce_( float o, vec3 c ) { vec3 a = 2.0404 * c - .3324, b = -4.7951 * c + .6417, e = 2.7552 * c + .6903; return max( vec3( o ), ( ( o * a + b ) * o + e ) * o ); }`;
/** Folds of the cloth, in metres out of its surface, for a point of it in the bind pose (metres from the hips). They are made on the points of the mesh, a centimetre apart: the shirt really goes in and out there, at its edge too. */
const FOLDS = `
  uniform vec4 uBend4, uLimb4; varying float vFold; vec3 gOut; float gH; ${NOISE}
  float rg( float x ) { float c = .5 + .5 * cos( x ); return c * c; }
  float ex( float x ) { return exp( - x * x ); }
  float fold_( vec3 b, float part ) {
    float w1 = fn( b * vec3( 8.0, 3.4, 8.0 ) + 3.0 ) - .5, w2 = fn( b * vec3( 14.0, 6.0, 14.0 ) + 11.0 ) - .5, ax = abs( b.x ), h = 0.0;
    #ifdef USE_SHORTS
      vec2 q = vec2( ax - .1, b.z - .012 ); float flex = b.x > 0.0 ? uLimb4.z : uLimb4.w, low = smoothstep( -.06, -.36, b.y ), th = abs( atan( q.x, q.y ) ) * .1, mid = smoothstep( .004, .05, ax );
      h += .0085 * low * mid * rg( th * 64.0 + w1 * 7.0 + b.y * 5.0 ) * ( 1.0 - .5 * flex ); h += .0030 * mid * rg( b.y * 52.0 + ax * 34.0 + w2 * 7.0 ) * smoothstep( -.32, -.08, b.y ) * smoothstep( -.01, -.06, b.y );
      h += .0100 * flex * mid * smoothstep( -.02, .07, b.z ) * ex( ( b.y + .1 ) / .075 ) * rg( b.y * 100.0 - q.x * 66.0 + w1 * 6.0 );
    #else
    float up = b.x > 0.0 ? uLimb4.x : uLimb4.y;
    if ( part > .5 ) { vec2 q = vec2( ax - .17, b.y - .4 ); float along = ( q.x - q.y ) * .7071, end = smoothstep( .01, .06, along ); h = end * ( .0052 * ( 1.0 - .6 * up ) * ( .55 + .9 * fn( b * 17.0 + 30.0 ) ) * rg( along * 78.0 + b.z * 44.0 + w1 * 11.0 ) + .0042 * rg( along * 38.0 - b.z * 58.0 + w2 * 9.0 ) ); } else {
    float th = abs( atan( b.x, b.z ) ) * .15, front = smoothstep( -.03, .06, b.z ), back = 1.0 - front, low = smoothstep( .36, -.08, b.y ), bend = uBend4.x, lean = uBend4.y, turn = uBend4.z, flat_ = smoothstep( .172, .12, ax );
    vec2 q = vec2( ax - .165, b.y - .35 ); float d = length( vec3( q, b.z * .7 ) ), seam = smoothstep( .015, .085, d );
    h += .0115 * low * rg( th * 56.0 + w1 * 6.0 + b.y * 4.0 ) * ( 1.0 - .7 * bend * back ); h += .0036 * low * rg( th * 96.0 + w2 * 8.0 - b.y * 9.0 );
    h += .0115 * bend * front * ex( ( b.y - .09 ) / .1 ) * rg( b.y * 88.0 + w1 * 7.0 + ax * 16.0 );
    h += .0125 * abs( lean ) * smoothstep( -.03, .12, b.x * sign( lean ) ) * ex( ( b.y - .11 ) / .12 ) * rg( b.y * 84.0 + w2 * 6.0 - b.z * 26.0 );
    { float dx = b.x * ( b.z > 0.0 ? .9 : -.9 ), a = flat_ * smoothstep( -.17, .04, b.y ) * smoothstep( .46, .27, b.y ); h += a * ( ( .0016 + .0125 * max( turn, 0.0 ) ) * rg( ( b.y + dx ) * 54.0 + w1 * 7.0 ) + ( .0016 + .0125 * max( - turn, 0.0 ) ) * rg( ( dx - b.y ) * 54.0 + w1 * 7.0 ) ); }
    h += ( .0050 + .0125 * up ) * smoothstep( .3, .1, d ) * rg( atan( q.y, q.x ) * 6.0 + w2 * 3.0 + ( b.z > 0.0 ? 0.0 : 2.1 ) );
    { /* a shoulder blade goes out and up with its arm, and its lower corner stands off under the shirt; between the two runs the furrow of the back */
      vec2 e = vec2( ax - mix( .078, .112, up ), b.y - mix( .325, .352, up ) ); float t = mix( .12, .62, up ); e = mat2( cos( t ), sin( t ), - sin( t ), cos( t ) ) * e; float bb = smoothstep( .0, -.05, b.z ); h += bb * ( ( .010 + .006 * up ) * exp( - pow( e.x / .042, 2.0 ) - pow( e.y / .07, 2.0 ) ) - .007 * ex( b.x / .024 ) * smoothstep( .0, .12, b.y ) * smoothstep( .47, .4, b.y ) ); }
    h *= mix( .15, 1.0, seam ) * smoothstep( .485, .43, b.y ); }
    #endif
    return h;
  }`;
/* where a shirt gets wet: down the breastbone, down the back, under the arms */
const DAMP = `
  float damp_( vec3 b, float part ) { float a = part > .5 ? exp( - dot( vec3( abs( b.x ) - .2, b.y - .33, b.z ), vec3( abs( b.x ) - .2, b.y - .33, b.z ) ) / .0032 ) : b.z > 0.0 ? exp( - pow( b.x / .062, 2.0 ) - pow( ( b.y - .3 ) / .13, 2.0 ) ) : exp( - pow( b.x / .06, 2.0 ) - pow( ( b.y - .22 ) / .19, 2.0 ) ); vec2 q = vec2( abs( b.x ) - .16, b.y - .32 ); a = max( a, exp( - dot( q, q ) / .0034 - b.z * b.z / .006 ) ); return smoothstep( .5, .66, a * uWet * 1.35 + ( fn( b * 38.0 ) - .5 ) * .16 + ( fn( b * 120.0 ) - .5 ) * .05 ); }`;
/** The strip, drawn where it is seen: panels, piping and stripes as wide on the hip and under the arm as on the chest, sharp from any distance. Only the name and the shuttle on the breast come from the picture. */
const STRIP = `
  float fill_( float d ) { float f = fwidth( d ) * .7 + 1e-5; return smoothstep( - f, f, d ); }
  float line_( float d, float w ) { float f = fwidth( d ) * .8 + 1e-5; return smoothstep( w + f, w - f, abs( d ) ) * min( 1.0, .55 + w / f ); }
  /* how much of a metre of the pattern a metre of the shirt still shows here: where it is stretched the piping does not grow wider */
  float drawn_( float d ) { vec3 X = dFdx( vWp ), Y = dFdy( vWp ), M = cross( X, Y ); float m = dot( M, M ); return m < 1e-22 ? 1.0 : clamp( length( cross( Y, M ) * dFdx( d ) + cross( M, X ) * dFdy( d ) ) / m, .16, 1.2 ); }
  float sew_( float d, float along ) { float n = fwidth( along ); return line_( d, .0007 ) * mix( .55, step( .28, fract( along * 330.0 ) ), smoothstep( .0016, .0006, n ) ) * smoothstep( .004, .001, n ); }
  vec3 strip_( vec3 b, float part, vec3 pic, vec2 uv ) {
    vec3 A = USE_TEAL > 0 ? vec3( .0088, .152, .149 ) : vec3( .345, .0195, .0225 ), N = vec3( .0165, .0196, .034 ), W = vec3( .74, .73, .66 ), c = A; float ax = abs( b.x );
    #ifdef USE_DRAWN_SHORTS
      c = USE_TEAL > 0 ? vec3( .0142, .0158, .0265 ) : vec3( .0162, .0194, .032 ); vec2 m = vec2( mix( .06, .115, smoothstep( -.05, -.3, b.y ) ), .024 ); float s = atan( b.z - m.y, ax - m.x ) * .1;
      float on = smoothstep( -.424, -.421, b.y ); c = mix( c, A * 1.1, line_( abs( s ) - .0135, .0048 ) ); c = mix( c, W, line_( abs( s ) - .026, .0017 ) ); c = mix( c, c * .62 + .004, sew_( b.y + .404, s ) + sew_( b.y + .4005, s ) + sew_( s - .034, b.y ) + sew_( s + .034, b.y ) ); return c;
    #else
      float th = atan( ax / .18, ( b.z - .02 ) / .14 ), round_ = ( th < 1.5708 ? th : 3.14159 - th ) * .17, t = ( ax - .171 ) * .66 - ( b.y - .417 ) * .75, n = ( ax - .171 ) * .75 + ( b.y - .417 ) * .66; bool arm = part > .5 && t > .085;
      #if USE_TEAL > 0
        float f = ( ax - .07 ) * .8537 + ( b.y - .475 ) * .521 + ( min( part, 1.0 ) * 2.0 - 1.0 ) * max( 0.0, t - .136 ) * .6; /* past the armpit: a sleeve is a sleeve, his side is his side */ float y = b.y + round_ * .5; vec3 D = vec3( .0112, .04, .05 );
        if ( ! arm ) c = mix( c, D, max( line_( y - .085, .0125 ), max( line_( y - .046, .0085 ), line_( y - .018, .0045 ) ) ) );
        c = mix( c, N, fill_( f ) ); c = mix( c, W, line_( f, .0027 * drawn_( f ) ) ); if ( arm ) { c = mix( c, A, fill_( t - .1795 ) ); c = mix( c, c * .6 + .004, sew_( t - .172, th * .17 ) ); }
      #else
        if ( ! arm ) { float y = b.y + b.x * .46 * ( b.z > 0.0 ? 1.0 : 1.0 ); c = mix( c, A * .56, max( line_( y - .118, .0045 ), max( line_( y - .086, .0095 ), line_( y - .042, .0125 ) ) ) );
          float s = ( th - 1.5708 ) * .165, w = mix( .03, .066, smoothstep( .27, -.12, b.y ) ) * sqrt( smoothstep( -.086, -.135, n ) ); if ( n < -.086 ) { c = mix( c, N, fill_( w - abs( s ) ) ); c = mix( c, W, line_( abs( s ) - w, .0027 * drawn_( abs( s ) - w ) ) * smoothstep( .0, .004, w ) ); } }
        else { c = mix( c, N, fill_( t - .1775 ) ); c = mix( c, W, line_( t - .1755, .0016 ) ); c = mix( c, c * .6 + .004, sew_( t - .17, th * .17 ) ); }
      #endif
      if ( ! arm ) c = mix( c, c * .66 + .003, max( sew_( b.y + .1815, round_ ), sew_( b.y + .1775, round_ ) ) );
      float mark = b.z < 0.0 ? step( abs( uv.x - .485 ), .135 ) * step( abs( uv.y - .645 ), .055 ) : step( abs( uv.x - .57 ), .04 ) * step( abs( uv.y - .11 ), .035 ); c = mix( c, W, mark * smoothstep( .2, .52, min( pic.r, min( pic.g, pic.b ) ) ) );
      return c;
    #endif
  }`;
const LIGHT = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
/** What is worn under something else counts as a finger's breadth deeper than it is: what lies over it is what one sees, also where the two touch. In metres, for a point vBi of the bind pose. */
const UNDER = { shorts: '.045 * smoothstep( -.25, -.19, vBi.y )', skin: 'max( .012 * step( .3, vBi.y ) * smoothstep( .5, .46, vBi.y ), max( .015 * smoothstep( -.44, -.41, vBi.y ) * step( vBi.y, -.05 ) * step( ax, .3 ), .02 * step( .15, ax ) * step( .1, vBi.y ) * smoothstep( .215, .19, ( ax - .171 ) * .66 - ( vBi.y - .417 ) * .75 ) ) )' };
/** Puts it into a shader. kind: skin | eyes | hair | shirt | shorts | plain (socks, shoes, trim). */
export function flesh(S, kind, teal = 0) {
  if (globalThis.flesh0) return S; /* to compare */
  const cloth = kind === 'shirt' || kind === 'shorts';
  let v = S.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp, vBi; varying float vPart; uniform vec4 uBindS;${cloth ? (kind === 'shorts' ? '\n#define USE_SHORTS\n' : '\n') + FOLDS : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n  vWp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vBi = position * uBindS.w - uBindS.xyz; vPart = ${kind === 'shirt' ? 'aLive.z' : '0.0'};${UNDER[kind] ? `\n  { float ax = abs( vBi.x ), k = ${UNDER[kind]}; if ( k > 0.0 ) { vec4 c = projectionMatrix * vec4( mvPosition.xyz + normalize( mvPosition.xyz ) * k, 1.0 ); gl_Position.z = c.z / c.w * gl_Position.w; } }` : ''}`);
  if (cloth) v = v.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
    { vec3 b = position * uBindS.w - uBindS.xyz, n = normalize( objectNormal ), t = normalize( abs( n.y ) < .9 ? cross( vec3( 0, 1, 0 ), n ) : cross( vec3( 1, 0, 0 ), n ) ), u = cross( n, t ); const float e = .007; float part = ${kind === 'shirt' ? 'aLive.z' : '0.0'}; gH = fold_( b, part ); gOut = n; objectNormal = normalize( n - ( t * ( fold_( b + t * e, part ) - gH ) + u * ( fold_( b + u * e, part ) - gH ) ) / e ); vFold = gH; }`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  gOff = gOut * ( gH - ' + (kind === 'shorts' ? '.0004' : '.003') + ' ); transformed += gOff / uBindS.w;');
  S.vertexShader = v;
  let f = S.fragmentShader.replace('#include <common>', PARS + (cloth ? '\nvarying float vFold;' : '') + (cloth ? `\n#define USE_TEAL ${teal ? 1 : 0}\n${kind === 'shorts' ? '#define USE_DRAWN_SHORTS\n' : ''}` + STRIP : '') + (kind === 'shirt' ? DAMP : '') + (kind === 'skin' ? '\nvec3 gSoft;' : ''));
  if (cloth) f = f.replace('#include <map_fragment>', `#include <map_fragment>\n  { /* the print lies straight on the back, whatever way the picture was wrapped */ vec2 at = vBi.z < 0.0 ? vec2( .4865 + 1.11 * vBi.x, .8527 - .6858 * vBi.y ) : vec2( .57 + 1.32 * ( vBi.x - .0466 ), .11 - .825 * ( vBi.y - .348 ) ); diffuseColor.rgb = strip_( vBi, vPart, ${kind === 'shirt' ? 'texture2D( map, at ).rgb' : 'vec3( 0.0 )'}, at ); }`);
  if (cloth) f = f.replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * smoothstep( .3, .85, length( fwidth( vNormalMapUv ) * vec2( 1.0, 1.6 ) ) / max( length( fwidth( vBi ) ), 1e-7 ) ); /* the weave was laid on from before and behind: at his sides it is only a smear */'));
  if (kind === 'shirt') f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n  { float w = damp_( vBi, vPart ); diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( .6 ) + .12 * diffuseColor.rgb, w ); roughnessFactor -= .2 * w; }`);
  if (kind === 'skin') f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { float m = fn( vBi * 11.0 ), s = uWet * smoothstep( .25, .75, fn( vBi * 23.0 + 5.0 ) * .6 + m * .4 + .12 ); roughnessFactor = clamp( roughnessFactor * .97 - .24 * s, .3, 1.0 ); diffuseColor.rgb *= 1.0 + ( m - .5 ) * vec3( .03, .075, .08 ); diffuseColor.rgb *= vec3( 1.0, 1.0 - .11 * uFlush * ( .5 + m ), 1.0 - .09 * uFlush * ( .5 + m ) ); }`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  gSoft = normalize( mix( normal, nonPerturbedNormal, .8 ) );')
    .replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace(LIGHT, `{ /* red goes deepest into skin: it rounds the edge of the light and smooths what is small */
        vec3 nl = vec3( dot( gSoft, directLight.direction ), dot( normalize( gSoft + geometryNormal ), directLight.direction ), dotNL ), w = vec3( .34, .14, .07 ); nl.z = dot( geometryNormal, directLight.direction ); vec3 d = saturate( ( nl + w ) / ( ( 1.0 + w ) * ( 1.0 + w ) ) ); reflectedLight.directDiffuse += directLight.color * d * diffuseBRDF * ( 1.0 - F );
        PhysicalMaterial oil = material; oil.roughness = max( .2, material.roughness * .58 ); reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, oil ) * ( .05 + .3 * uWet ); }`));
  if (kind === 'eyes') f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = .11; { float g = dot( diffuseColor.rgb, vec3( .333 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( g ) * vec3( 1.25, .96, .72 ), smoothstep( .30, .12, g ) * .7 ); /* brown, not grey */ }');
  if (kind === 'hair') f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 hOut = normalize( ( viewMatrix * vec4( vWp - uCrown, 0.0 ) ).xyz ); normal = normalize( mix( normal, hOut, .78 ) );`);
  const after = {
    hair: `{ vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition ); vec2 s0 = dFdx( vMapUv ), s1 = dFdy( vMapUv ); vec3 st = q1 * s0.x - q0 * s1.x; st -= hOut * dot( st, hOut ) * .7; float sl = length( st ); st = sl > 1e-9 ? st / sl : vec3( 0.0, 1.0, 0.0 );
        float near = smoothstep( 1.1, .25, fwidth( vMapUv.x * 260.0 ) ), strand = mix( .5, fh( vec3( floor( vMapUv.x * 260.0 ), 3.0, 7.0 ) ), near ), sh = ( strand - .5 ) * .34; { vec3 fall = ( viewMatrix * vec4( normalize( uBarA[ 10 ].xyz - uBarB[ 10 ].xyz ), 0.0 ) ).xyz; fall = normalize( fall - hOut * dot( fall, hOut ) + 1e-4 ); if ( dot( fall, st ) < 0.0 ) fall = - fall; st = normalize( mix( fall, st, near ) ); } vec3 g = vec3( 0.0 ); vec3 T1 = normalize( st + hOut * ( sh + .1 ) ), T2 = normalize( st + hOut * ( sh - .16 ) );
        #if NUM_DIR_LIGHTS > 0
        for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) { vec3 H = normalize( directionalLights[ i ].direction + geometryViewDir ); float a = dot( T1, H ), b = dot( T2, H ), up = smoothstep( -.15, .5, dot( hOut, directionalLights[ i ].direction ) ); g += directionalLights[ i ].color * up * ( pow( max( 0.0, 1.0 - a * a ), 110.0 ) * vec3( .0115, .0112, .0112 ) + pow( max( 0.0, 1.0 - b * b ), 30.0 ) * vec3( .0046, .0033, .0025 ) ); }
        #endif
        reflectedLight.directSpecular = reflectedLight.directSpecular * .1 + g * ( .3 + 1.4 * strand * strand ) * mix( .75, 1.0, near ) * smoothstep( .2, .85, fn( vBi * vec3( 70.0, 34.0, 70.0 ) ) ); reflectedLight.indirectSpecular *= .3; reflectedLight.directDiffuse *= .72; }`,
    eyes: `{ vec3 up_ = ( viewMatrix * vec4( normalize( uBarB[ 10 ].xyz - uBarA[ 10 ].xyz ), 0.0 ) ).xyz; float lid = smoothstep( -.1, .62, dot( nonPerturbedNormal, up_ ) ); reflectedLight.directDiffuse *= ( 1.0 - .75 * lid ) * .8; reflectedLight.indirectDiffuse *= ( 1.0 - .6 * lid ) * .74; reflectedLight.indirectSpecular *= .1 * ( 1.0 - lid ); reflectedLight.directSpecular *= .55 * ( 1.0 - .8 * lid ); }`,
  }[kind] || '';
  f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    { float o = open_( vWp, inverseTransformDirection( normal, viewMatrix ) ); ${cloth ? 'o *= .66 + .34 * smoothstep( -.002, .012, vFold );' : ''} reflectedLight.indirectDiffuse *= bounce_( o, material.diffuseColor${kind === 'skin' ? ' * vec3( 1.25, 1.0, .92 )' : ''} ); reflectedLight.indirectSpecular *= o * o; ${kind === 'skin' ? 'reflectedLight.indirectDiffuse *= vec3( 1.05, 1.0, .985 );' : ''} }
    ${after}`);
  S.fragmentShader = f; return S;
}
export class Flesh {
  constructor(a, life) { this.a = a; this.life = life; const v4 = () => new T.Vector4(); this.wet = .04; this.p = { b: 0, l: 0, t: 0, al: 0, ar: 0, fl: 0, fr: 0 };
    this.U = { uBarA: { value: Array.from({ length: N }, v4) }, uBarB: { value: Array.from({ length: N }, v4) }, uBend4: { value: v4() }, uLimb4: { value: v4() }, uWet: { value: 0 }, uFlush: { value: 0 }, uCrown: { value: V() } }; }
  /** Once a step, when the body stands as it will be drawn. */
  step(dt) {
    const a = this.a, I = a.i, X = a.X, U = this.U, A = U.uBarA.value, B = U.uBarB.value, set = (k, p, q, r, s) => { A[k].set(p.x, p.y, p.z, r); B[k].set(q.x, q.y, q.z, s); }; BARS.forEach(([p, q, r, s], k) => set(k, X[I[p]], X[I[q]], r, s));
    const hip = X[I.Hips], neck = X[I.Neck1], up = neck.clone().sub(hip).normalize(), sh = X[I.LeftArm].clone().sub(X[I.RightArm]).normalize(), pel = X[I.LeftLeg].clone().sub(X[I.RightLeg]).normalize(); for (const [k, s] of [[8, 1], [9, -1]]) set(k, hip.clone().addScaledVector(pel, .058 * s), neck.clone().addScaledVector(sh, .062 * s).addScaledVector(up, -.07), .118, .1);
    { const H = X[I.Head], u = V(0, 1, 0).applyQuaternion(a.W[I.Head]); set(10, H.clone().addScaledVector(u, .035), H.clone().addScaledVector(u, .115), .076, .086); U.uCrown.value.copy(H).addScaledVector(u, .05).addScaledVector(V(0, 0, 1).applyQuaternion(a.W[I.Head]), -.004); }
    // how he is bent, leaned, turned; how far the arms are from the sides and the thighs from the line of the trunk
    const fw = pel.clone().cross(V(0, 1, 0)).normalize(), cu = X[I.Neck1].clone().sub(X[I.Chest]).normalize(), lu = X[I.Chest].clone().sub(hip).normalize(), sf = sh.clone().cross(up).normalize(), pf = pel.clone().cross(lu).normalize(), P = this.p, to = (k, g) => { P[k] = ease(P[k], g, 11, dt); };
    const arm = (s) => { const d = X[I[s + 'ForeArm']].clone().sub(X[I[s + 'Arm']]).normalize(); return smooth(-.95, .35, d.dot(up)); }, leg = (s) => { const d = X[I[s + 'Shin']].clone().sub(X[I[s + 'Leg']]).normalize(); return smooth(.12, .85, d.dot(pf)); };
    to('b', smooth(.12, .75, cu.dot(pf) + .55 * Math.max(0, lu.dot(fw)))); to('l', clamp(-sh.dot(lu) * 3.2, -1, 1)); { const y = Math.asin(clamp(pf.clone().cross(sf).dot(up), -1, 1)); to('t', clamp(y * 1.7, -1, 1)); } to('al', arm('Left')); to('ar', arm('Right')); to('fl', leg('Left')); to('fr', leg('Right'));
    U.uBend4.value.set(P.b, P.l, P.t, 0); U.uLimb4.value.set(P.al, P.ar, P.fl, P.fr);
    const E = this.life.effort || 0; this.wet = sat(this.wet + dt * (E > .3 ? (E - .25) / 170 : -1 / 700)); const w = Flesh.wet ?? this.wet; U.uWet.value = w; U.uFlush.value = sat(.25 * E + .75 * w);
  }
}
