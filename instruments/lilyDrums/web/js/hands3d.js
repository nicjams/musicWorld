// A hand holding a drumstick: the rigged WebXR hand model shared with the piano and guitar players
// (../lilypond/web/vendor/hands), closed once into a matched grip and then carried by the stick.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SKIN = 0xd59e83;
const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const PARTS = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
// the grip, in radians: how far each finger bends at the knuckle and the middle joint
const CURL = [null, [0.62, 1.12], [0.80, 1.28], [0.90, 1.32], [0.96, 1.28]];
const THUMB = [0.12, 0.10, 0.18, 0.30];     // swing, base, knuckle, end joint
const ACROSS = 0.42;                         // the stick lies this far (radians) toward the thumb from the line of the arm
const ROLL = 0.30;                           // the palm turns this far up from flat, thumb side high
const SIZE = 1.06;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const turn = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);

export class Grip {
  constructor(gltf, side) {
    this.side = side;
    this.holder = new THREE.Group();
    this.holder.matrixAutoUpdate = false;
    this.holder.add(gltf.scene);
    gltf.scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.material = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.6, metalness: 0 });
      o.frustumCulled = false; o.castShadow = true;
    });
    gltf.scene.updateMatrixWorld(true);
    const bone = (n) => gltf.scene.getObjectByName(n), arm = bone('wrist').parent;
    const chains = FINGERS.map((n, f) => PARTS.filter((_, k) => f || k !== 2).map((p) => bone(`${n}-${p}`)));
    const at = chains.map((c) => c.map((b) => b.position.clone())), q0 = chains.map((c) => c.map((b) => b.quaternion.clone()));
    // the model's own directions: along the fingers, out of the back of the hand, toward the thumb
    const fwd = at[2][4].clone().sub(at[2][1]).normalize(), toThumb = at[1][1].clone().sub(at[4][1]);
    toThumb.addScaledVector(fwd, -toThumb.dot(fwd)).normalize();
    const back = fwd.clone().cross(toThumb).multiplyScalar(side === 'R' ? -1 : 1).normalize();
    if (back.dot(at[0][3].clone().sub(at[1][1])) > 0) back.negate();          // the thumb is on the palm's side
    // close the fingers
    chains.forEach((c, f) => {
      const palm = f ? back.clone().negate() : back.clone().negate().addScaledVector(toThumb, -0.8).normalize(), tip = at[f][c.length - 1];
      const acc = new THREE.Quaternion(), P = [at[f][0].clone()];
      c.forEach((b, k) => {
        if (k) P[k] = P[k - 1].clone().add(at[f][k].clone().sub(at[f][k - 1]).applyQuaternion(acc));
        let a = f ? [0, CURL[f][0], CURL[f][1], CURL[f][1] * 0.6, 0][k] : [THUMB[1], THUMB[2], THUMB[3], 0][k];
        const axis = X.clone().applyQuaternion(q0[f][k]), d = tip.clone().sub(at[f][k]);
        if (d.clone().applyQuaternion(turn(axis, 0.2)).sub(d).dot(palm) < 0) a = -a;
        const local = turn(X, a);
        if (!f && !k) local.premultiply(turn(Y, THUMB[0]));
        acc.multiply(q0[f][k].clone().multiply(local).multiply(q0[f][k].clone().invert()));
        b.position.copy(P[k]); b.quaternion.copy(acc).multiply(q0[f][k]);
      });
      c.end = P;
    });
    // where the stick passes: between the thumb's pad and the side of the index finger's middle joint
    const hold = chains[0].end[3].clone().lerp(chains[1].end[2].clone().addScaledVector(back, -0.012), 0.5);
    const along = fwd.clone().multiplyScalar(Math.cos(ACROSS)).addScaledVector(toThumb, Math.sin(ACROSS)).normalize();
    const up = back.clone().addScaledVector(along, -back.dot(along)).normalize();
    const toGrip = new THREE.Matrix4().makeBasis(along, up, along.clone().cross(up)).setPosition(hold).invert();
    this.fromModel = toGrip.clone().multiply(arm.matrixWorld.clone().invert());
    this.wrist = bone('wrist').position.clone().applyMatrix4(toGrip);
    this.M = new THREE.Matrix4(); this.wristAt = new THREE.Vector3();
  }

  /** grip: where the stick is held; yaw and e: the heading and elevation the hand points along. */
  wear(grip, yaw, e) {
    const dir = new THREE.Vector3(Math.cos(e) * Math.sin(yaw), Math.sin(e), -Math.cos(e) * Math.cos(yaw));
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(dir, -dir.y).normalize().applyQuaternion(turn(dir, this.side === 'R' ? ROLL : -ROLL));
    this.M.makeBasis(dir, up, dir.clone().cross(up)).scale(new THREE.Vector3(SIZE, SIZE, SIZE)).setPosition(...grip);
    this.holder.matrix.copy(this.M).multiply(this.fromModel);
    this.holder.matrixWorldNeedsUpdate = true;
    this.wristAt.copy(this.wrist).applyMatrix4(this.M);
  }
}

/** A forearm from the elbow, where it fades away, to the wrist. */
export class Forearm {
  constructor(r0, r1, color) {
    const geo = new THREE.CylinderGeometry(r1, r0, 1, 28, 12, true).translate(0, 0.5, 0), y = geo.attributes.position, c = new Float32Array(y.count * 4);
    for (let i = 0; i < y.count; i++) c.set([1, 1, 1, THREE.MathUtils.smoothstep(y.getY(i), 0.06, 0.62)], i * 4);
    geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.6, vertexColors: true, transparent: true }));
    this.cap = new THREE.Mesh(new THREE.SphereGeometry(r1 * 1.01, 18, 12), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    this.group = new THREE.Group(); this.group.add(this.mesh, this.cap);
  }
  span(a, b) {
    const d = b.clone().sub(a), l = d.length();
    this.mesh.position.copy(a); this.mesh.scale.set(1, l, 1);
    this.mesh.quaternion.setFromUnitVectors(Y, d.multiplyScalar(1 / l));
    this.cap.position.copy(b);
  }
}

export class Sticks {
  constructor(scene) {
    const wood = new THREE.MeshStandardMaterial({ color: 0xe0bd86, roughness: 0.5 });
    const profile = [[0, -0.121], [0.0068, -0.119], [0.0074, -0.112], [0.0074, 0.18], [0.0062, 0.225], [0.0034, 0.268], [0.0036, 0.272], [0.0050, 0.279], [0.0040, 0.284], [0, 0.285]];
    const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 18);
    this.side = {};
    this.arms = new THREE.Group(); scene.add(this.arms);
    for (const h of ['R', 'L']) {
      const stick = new THREE.Mesh(geo, wood.clone());
      stick.castShadow = true; scene.add(stick);
      const fore = new Forearm(0.042, 0.0265, SKIN);
      this.arms.add(fore.group);
      this.side[h] = { stick, fore, tip: new THREE.Vector3() };
    }
    this.ready = false;
    const url = (f) => new URL(`../../../lilypond/web/vendor/hands/${f}.glb`, import.meta.url).href, loader = new GLTFLoader();
    this.loading = Promise.all([loader.loadAsync(url('right')), loader.loadAsync(url('left'))]).then(([r, l]) => {
      this.side.R.grip = new Grip(r, 'R'); this.side.L.grip = new Grip(l, 'L');
      this.arms.add(this.side.R.grip.holder, this.side.L.grip.holder);
      this.ready = true;
    }).catch((e) => console.warn('3D hands unavailable', e));
  }

  pose(h, q) {
    const s = this.side[h];
    s.tip.set(...q.tip);
    s.stick.position.set(...q.g);
    s.stick.quaternion.setFromUnitVectors(Y, s.tip.clone().sub(s.stick.position).normalize());
    if (!s.grip) { s.fore.group.visible = false; return; }
    s.fore.group.visible = true;
    s.grip.wear(q.g, q.yaw, q.e - 0.45 * q.lift);          // the fingers give some of the lift, the wrist the rest
    // the arm: shoulder, elbow and wrist, leaning in when the drum is far away
    const side = h === 'R' ? 1 : -1, W = s.grip.wristAt, S = new THREE.Vector3(side * 0.2, 1.14, 0.06), A = 0.31, B = 0.27;
    const far = W.distanceTo(S), max = (A + B) * 0.985;
    if (far > max) S.lerp(W, 1 - max / far);
    const d = W.clone().sub(S), l = d.length(), x = (A * A - B * B + l * l) / (2 * l), r = Math.sqrt(Math.max(0, A * A - x * x));
    d.multiplyScalar(1 / l);
    const out = new THREE.Vector3(side * 0.75, -0.8, 0.25);
    out.addScaledVector(d, -out.dot(d)).normalize();
    const E = S.clone().addScaledVector(d, x).addScaledVector(out, r);
    s.fore.span(E, W);
  }
}
