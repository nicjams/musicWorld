// Real 3D hands: the rigged WebXR "generic hand" models (vendor/hands/*.glb, from
// @webxr-input-profiles/assets), posed every frame by inverse kinematics so each fingertip lands
// on its key, lit by the keys, and rendered top-down so they line up with the 2D keyboard.
//
// hands.js still decides *where* things go (hand position, which key each fingertip is on or
// heading for, how far it is pressed); this file turns that into a believable 3D hand.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { keyU } from './score.js';
import { OPEN } from './hands.js';

const KEY_W = 0.0235;     // one white key, in meters (the models are in meters)
const BLACK_H = 0.012;    // black keys stand this far above the white ones
const TIP_UP = 0.007;     // the tip joint sits this far above the key surface it touches
const TRAVEL = 0.007;     // how far a key goes down
const HOVER = 0.016;      // a resting fingertip, above the white keys
const MCP_H = 0.046;      // middle knuckle height above the white keys
const HAND = 1.08;        // the models are a smallish hand; a pianist's is a little larger
const GIVE = 5;           // times the hand may shift to help a finger that falls short
const SKIN = 0xd59e83;

const NAMES = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
// joint limits and a relaxed piano posture, radians
//   fingers: [sideways at the knuckle, knuckle bend, middle-joint bend] (end joint follows at 0.7)
//   thumb:   [base swing, base bend, knuckle bend, end-joint bend]
const LIMITS = { finger: [[-0.3, 0.3], [-0.25, 1.35], [0.05, 1.7]], thumb: [[-0.5, 0.9], [-0.4, 0.9], [-0.25, 0.9], [-0.2, 1.1]] };
const REST = { finger: [0, 0.55, 0.9], thumb: [0.25, 0.35, 0.25, 0.35] };
// the same for a hand opened wide (pose.open = 1): fingers fan out and straighten
const OPEN_LIMITS = { finger: [[-0.62, 0.62], [-0.35, 1.35], [0, 1.7]], thumb: [[-0.6, 0.9], [-1.1, 0.9], [-0.4, 0.9], [-0.35, 1.1]] };
const OPEN_REST = { finger: [0, 0.4, 0.4], thumb: [-0.4, -0.93, 0.46, 0.64] };
const mix = (a, b, k) => a + (b - a) * k;

const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
const qAxis = (axis, ang) => new THREE.Quaternion().setFromAxisAngle(axis, ang);
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export class Rig {
  constructor(gltf, hand) {
    this.hand = hand;
    this.holder = new THREE.Group();
    this.holder.matrixAutoUpdate = false;
    this.holder.add(gltf.scene);
    gltf.scene.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.material = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.62, metalness: 0 });
        o.frustumCulled = false;
        this.mesh = o;
      }
    });
    const bone = (n) => gltf.scene.getObjectByName(n);
    gltf.scene.updateMatrixWorld(true);
    const wrist = bone('wrist');
    this.armInv = wrist.parent.matrixWorld.clone().invert();   // scene <- armature

    // chains of bones with their bind pose (armature space)
    this.chains = NAMES.map((n, f) => {
      const parts = f === 0 ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip']
                            : ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
      const bones = parts.map((p) => bone(`${n}-${p}`));
      return { f, bones, p: bones.map((b) => b.position.clone()), q: bones.map((b) => b.quaternion.clone()) };
    });

    // orientation of the model: finger direction and back-of-hand normal, from the joints
    const mid = this.chains[2];
    const fdir = mid.p[4].clone().sub(mid.p[1]).normalize();
    let dorsal = Y.clone().applyQuaternion(mid.q[1]);
    dorsal.sub(fdir.clone().multiplyScalar(dorsal.dot(fdir))).normalize();
    const R0 = (d) => {
      const bm = new THREE.Matrix4().makeBasis(fdir, d, fdir.clone().cross(d));
      const bw = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));
      return bw.multiply(bm.transpose());
    };
    // palm down means a right thumb is on the left as seen from above
    const thumbX = (m) => this.chains[0].p[3].clone().sub(mid.p[1]).applyMatrix4(m).x
                        - this.chains[4].p[4].clone().sub(mid.p[1]).applyMatrix4(m).x;
    let R = R0(dorsal);
    if ((hand === 'R') !== (thumbX(R) < 0)) { dorsal.negate(); R = R0(dorsal); }
    this.R0 = R;
    this.dorsal = dorsal;
    const toPinky = this.chains[4].p[1].clone().sub(this.chains[1].p[1]).normalize();

    // which way each joint bends toward the palm (the files do not promise a sign)
    for (const ch of this.chains) {
      const n = ch.bones.length, tip = ch.p[n - 1];
      const palm = ch.f === 0 ? dorsal.clone().negate().add(toPinky.clone().multiplyScalar(0.8)).normalize() : dorsal.clone().negate();
      ch.sign = ch.q.map((q, k) => {
        if (k === n - 1) return 1;
        const axis = X.clone().applyQuaternion(q);
        const d = tip.clone().sub(ch.p[k]);
        const moved = d.clone().applyQuaternion(qAxis(axis, 0.2)).sub(d);
        return moved.dot(palm) >= 0 ? 1 : -1;
      });
      ch.theta = (ch.f === 0 ? REST.thumb : REST.finger).slice();
    }
    this.W = new THREE.Matrix4();
    this.Winv = new THREE.Matrix4();
  }

  /** Local rotation (in each joint's own bind frame) for parameters th. */
  locals(ch, th) {
    const L = ch.bones.map(() => new THREE.Quaternion());
    const s = ch.sign;
    if (ch.f === 0) {
      L[0] = qAxis(Y, th[0]).multiply(qAxis(X, s[0] * th[1]));
      L[1] = qAxis(X, s[1] * th[2]);
      L[2] = qAxis(X, s[2] * th[3]);
    } else {
      L[0] = qAxis(X, s[0] * 0.04 * (ch.f - 1));            // the palm cups a little toward the pinky
      L[1] = qAxis(Y, th[0]).multiply(qAxis(X, s[1] * th[1]));
      L[2] = qAxis(X, s[2] * th[2]);
      L[3] = qAxis(X, s[3] * 0.7 * th[2]);
    }
    return L;
  }

  /** Forward kinematics in armature space: joint positions and orientations. */
  fk(ch, th, out) {
    const L = this.locals(ch, th);
    const n = ch.bones.length;
    const A = new THREE.Quaternion();
    const P = out ? out.P : [], Q = out ? out.Q : [];
    for (let k = 0; k < n; k++) {
      if (k === 0) P[0] = ch.p[0].clone();
      else P[k] = P[k - 1].clone().add(ch.p[k].clone().sub(ch.p[k - 1]).applyQuaternion(A));
      const G = ch.q[k].clone().multiply(L[k]).multiply(ch.q[k].clone().invert());
      A.multiply(G);
      Q[k] = A.clone().multiply(ch.q[k]);
    }
    return { P, Q };
  }

  /** Damped least squares on the fingertip, from the relaxed posture every frame (stateless). */
  solve(ch, target, open = 0) {
    const kind = ch.f === 0 ? 'thumb' : 'finger';
    const lim = LIMITS[kind].map((r, i) => r.map((x, j) => mix(x, OPEN_LIMITS[kind][i][j], open)));
    const rest = REST[kind].map((x, i) => mix(x, OPEN_REST[kind][i], open));
    const th = rest.slice();
    const n = th.length, h = 1e-3, lam2 = 0.012 * 0.012;
    const tipOf = (t) => this.fk(ch, t).P[ch.bones.length - 1];
    for (let it = 0; it < 16; it++) {
      const tip = tipOf(th);
      const e = target.clone().sub(tip);
      if (e.lengthSq() < 1e-8) break;
      const J = [];
      for (let i = 0; i < n; i++) {
        const t2 = th.slice(); t2[i] += h;
        J.push(tipOf(t2).sub(tip).divideScalar(h));
      }
      // (J J^T + lam^2 I) x = e, then dth = J^T x
      const M = new THREE.Matrix3();
      const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (const c of J) { const v = [c.x, c.y, c.z]; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) m[r * 3 + q] += v[r] * v[q]; }
      m[0] += lam2; m[4] += lam2; m[8] += lam2;
      M.set(...m).invert();
      const x = e.clone().applyMatrix3(M);
      for (let i = 0; i < n; i++) {
        th[i] += J[i].dot(x);
        if (it < 9) th[i] += 0.04 * (rest[i] - th[i]);   // stay relaxed when there is slack, then land exactly
        th[i] = Math.min(lim[i][1], Math.max(lim[i][0], th[i]));
      }
    }
    return th;
  }
}

export class Hands3D {
  constructor() {
    this.ready = false;
    this.failed = false;
    try {
      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
    } catch (e) { this.failed = true; return; }
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.canvas = this.renderer.domElement;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 1, 0, -1, 0.01, 10);
    this.camera.position.set(0, 2, 0);
    this.camera.up.set(0, 0, -1);
    this.camera.lookAt(0, 0, 0);
    this.hemi = new THREE.HemisphereLight(0xfff0e6, 0x2a1810, 1.1);
    this.sun = new THREE.DirectionalLight(0xfff2e8, 1.9);    // from above, slightly toward the player
    this.sun.position.set(-0.3, 1, 0.8);
    this.keyLights = { R: new THREE.PointLight(0xffffff, 0, 0.3, 1.2), L: new THREE.PointLight(0xffffff, 0, 0.3, 1.2) };
    this.scene.add(this.hemi, this.sun, this.keyLights.R, this.keyLights.L);
    this.rigs = {};
    const loader = new GLTFLoader();
    const url = (f) => new URL(`../vendor/hands/${f}.glb`, import.meta.url).href;
    Promise.all([loader.loadAsync(url('right')), loader.loadAsync(url('left'))]).then(([r, l]) => {
      this.rigs.R = new Rig(r, 'R');
      this.rigs.L = new Rig(l, 'L');
      this.scene.add(this.rigs.R.holder, this.rigs.L.holder);
      this.ready = true;
    }).catch((e) => { console.warn('3D hands unavailable, using 2D hands', e); this.failed = true; });
  }

  /** Put a hand in place and every fingertip on its spot; returns the nail positions in pixels. */
  pose(rig, pose, o, s) {
    const { W, kbTop } = o;
    // place the hand: middle knuckle above (cU, baseY), palm down, fingers toward the back
    const mid = rig.chains[2];
    const yaw = -pose.sign * pose.yaw;
    // (a slight tilt: the wrist sits a little lower than the knuckles)
    const Rw = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationX(0.08)).multiply(rig.R0)
      .scale(new THREE.Vector3(HAND, HAND, HAND));
    const knuckle = mid.p[1].clone().applyMatrix4(Rw);
    const want = new THREE.Vector3(o.X(pose.cU) / s, mix(MCP_H, OPEN.height, pose.open), (kbTop + pose.baseY * W) / s);
    const at = want.sub(knuckle);
    const spots = rig.chains.map((ch) => {
      const fg = pose.fingers[ch.f];
      const up = fg.black * BLACK_H + fg.air * 0.01 + fg.idle * HOVER - fg.press * TRAVEL;
      return new THREE.Vector3(o.X(fg.u) / s, TIP_UP + up, (kbTop + fg.y * W) / s);
    });
    // Solve the fingers; if one with a key to play falls short, the whole hand gives a little in
    // its direction and the others adjust.
    const turn = new THREE.Matrix3().setFromMatrix4(Rw);
    let angles;
    for (let pass = 0; ; pass++) {
      rig.W.copy(Rw).setPosition(at);
      rig.Winv.copy(rig.W).invert();
      const shift = new THREE.Vector3();
      let n = 0, worst = 0;
      angles = rig.chains.map((ch) => {
        const target = spots[ch.f].clone().applyMatrix4(rig.Winv);
        const th = rig.solve(ch, target, pose.open);
        const w = pose.fingers[ch.f].want;
        if (w > 0) {
          const short = target.sub(rig.fk(ch, th).P[ch.bones.length - 1]).applyMatrix3(turn);
          const d = short.length();
          shift.addScaledVector(short, w);
          n += w * Math.min(1, d / 0.003);
          worst = Math.max(worst, w * d);
        }
        return th;
      });
      if (pass === GIVE || worst < 0.0005) break;
      shift.y = 0;
      at.addScaledVector(shift, 1 / Math.max(1, n));
    }
    rig.holder.matrix.copy(rig.W).multiply(rig.armInv);
    rig.holder.matrixWorldNeedsUpdate = true;

    const labels = [];
    for (const ch of rig.chains) {
      const fg = pose.fingers[ch.f];
      const { P, Q } = rig.fk(ch, angles[ch.f]);
      ch.bones.forEach((b, k) => { b.position.copy(P[k]); b.quaternion.copy(Q[k]); });
      // label sits on the nail: between the last joint and the tip
      const n = P.length;
      const nail = P[n - 1].clone().lerp(P[n - 2], 0.45).applyMatrix4(rig.W);
      labels.push({ fg, x: nail.x * s, y: nail.z * s });
    }
    return labels;
  }

  /**
   * Pose and render. `o`: { w, h, dpr, W, X(u), kbTop, poses: {R, L} (from hands.js, or null when
   * hidden), colors: {R, L}, active: Map midi -> note }. Returns, per hand, the screen position of
   * each fingertip's nail and its finger state, for labels.
   */
  render(o) {
    const { w, h, dpr, W, kbTop } = o;
    const s = W / KEY_W;                                   // pixels per meter
    const r = this.renderer;
    if (this.size !== `${w}x${h}x${dpr}`) {
      r.setPixelRatio(dpr); r.setSize(w, h, false);
      this.size = `${w}x${h}x${dpr}`;
    }
    const cam = this.camera;
    cam.left = 0; cam.right = w / s; cam.top = 0; cam.bottom = -h / s;
    cam.updateProjectionMatrix();

    // key light: the hand's color, from wherever its keys are sounding
    for (const hand of ['R', 'L']) {
      const L = this.keyLights[hand];
      let n = 0, x = 0;
      for (const note of o.active.values()) if (note.h === hand) { n++; x += o.X(keyU(note.m)); }
      L.color.set(o.colors[hand]);
      L.intensity = n ? Math.min(3, 1.2 + 0.4 * n) * 0.06 : 0;
      if (n) L.position.set(x / n / s, 0.02, kbTop / s + 0.6 * KEY_W);
    }

    const labels = {};
    for (const hand of ['R', 'L']) {
      const rig = this.rigs[hand], pose = o.poses[hand];
      rig.holder.visible = !!pose;
      if (!pose) continue;
      labels[hand] = this.pose(rig, pose, o, s);
    }
    r.render(this.scene, cam);
    return labels;
  }
}
