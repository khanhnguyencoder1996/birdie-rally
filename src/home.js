// The first screen is the court itself: seen from above, its boxes are the choices (the words lie on the floor, shell.html `lay`), the two players wait at the
// sideline, and a shuttle hops into the box the pointer is over. When somebody goes on court the view comes down behind him while he walks on.
import * as T from 'three';
import { clamp, mix, smooth } from './flight.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), $ = (i) => document.getElementById(i);
const H = window.HOME, DOWN = 1.25 /* s from up there to behind him */, BIG = 5.2 /* the shuttle there is no bigger than a hand: drawn so many times its size */;
/** Where the shuttle lies in each box, metres on the floor. */
const LIES = [[-.72, 4.95], [1.98, 4.95], [-.62, 6.3], [2.05, 6.3]];
export class Home {
  /** o: { cam, scene, shuttle, men, S, light } */
  constructor(o) {
    Object.assign(this, o); this.menu = $('menu'); this.k = 1; this.p = V(); this.q = new T.Quaternion(); this.f = 50; this.base = false; this.top = new T.Quaternion(); this.eye = new T.PerspectiveCamera();
    const b = this.bird = o.shuttle.clone(); b.visible = false; b.scale.setScalar(BIG); o.scene.add(b); this.cells = [...document.querySelectorAll('.cell')]; this.on = 0; this.from = V(...this.lie(0)); this.t = 1;
    this.cells.forEach((c, i) => { for (const e of ['pointerenter', 'focusin']) c.addEventListener(e, () => this.pick(i)); }); this.pick(0, true);
  }
  lie(i) { return [LIES[i][0], .17, LIES[i][1]]; }
  pick(i, first) { this.cells.forEach((c, j) => c.classList.toggle('at', j === i)); if (i === this.on && !first) return; this.from.copy(this.bird.position.y ? this.bird.position : V(...this.lie(i))); this.on = i; this.t = first ? 1 : 0; }
  /** Whether one of the screens before a match is open. */
  get there() { return !this.S.playing && !this.menu.hidden; }
  /** The two of them, waiting beside the court. */
  wait() { for (const [i, p] of this.men.entries()) { const tall = innerWidth / innerHeight < .8 /* a phone held upright does not see far to the sides */, [x, z] = [[3.95, 2.5], [-3.95, -1.9], tall ? [3.62, 1.1] : [4.35, 4.5], tall ? [-3.75, -3.7] : [-4.2, -3.6]][i]; p.walk.pos.set(x, 0, z); p.walk.wasAt = null; p.walk.action = null; p.walk.rate = 1; p.walk.clock = 0; p.serveAs = null; Object.assign(p.walk.sim, { x, z, vx: 0, vz: 0, ax: 0, az: 0 }); } for (let i = 0; i < 50; i++) this.idle(1 / 60); /* they stand there already when one first sees them */ }
  idle(dt) { for (const [i, p] of this.men.entries()) { this.rests?.(i); Object.assign(p.input, { mx: 0, mz: 0, to: null, easy: true /* nobody stands beside the court in his playing stance */, look: null, due: null }); p.walk.receive = false; p.serveHand = p.serveAs = null; p.update(dt); } }
  /** Back to it, from the end of a match or out of the middle of one. */
  enter() { if (this.off) return; this.k = 0; this.wait(); }
  frame(dt, moved) {
    if (this.off) return; const c = this.cam, there = this.there; if (moved || !this.base) { this.p.copy(c.position); this.q.copy(c.quaternion); this.f = Math.tan(c.fov * Math.PI / 360); this.base = true; } this.bird.visible = there && this.k > .98;
    this.k = clamp(this.k + (there ? dt / .9 : -dt / DOWN), 0, 1); const gl = there && this.k < 1; if (gl !== this.gl) this.menu.classList.toggle('glide', this.gl = gl);
    if (there) { this.idle(dt); this.hop(dt); } if (this.k <= 0) return; if (this.k > .12) this.face(true); /* through the eyes his own head is not drawn: from up here it is */
    const e = smooth(0, 1, this.k); this.eye.position.set(...H.p); this.eye.lookAt(...H.t); this.top.copy(this.eye.quaternion); c.position.lerpVectors(this.p, V(...H.p), e); c.quaternion.slerpQuaternions(this.q, this.top, e); c.fov = 2 * Math.atan(mix(this.f, H.tan, e)) * 180 / Math.PI; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  }
  /** From box to box in a small arc, cork first, and over on its side. */
  hop(dt) {
    this.t = Math.min(1, this.t + dt / .42); const b = this.bird, t = this.t, to = V(...this.lie(this.on)), u = Math.min(1, t / .78), y = 1.5 * 4 * u * (1 - u); b.position.lerpVectors(this.from, to, u); b.position.y = to.y + y; const d = V(this.from.x - to.x, 0, this.from.z - to.z), fall = smooth(.78, 1, t);
    if (d.lengthSq() < .01) d.set(.7, 0, -.7); d.normalize(); const up = V(d.x * .5, 1 - 2 * (1 - u) * .9, d.z * .5).normalize(), side = V(.86, .30, -.42).normalize(); b.quaternion.setFromUnitVectors(V(0, 1, 0), up.lerp(side, fall).normalize());
  }
}
