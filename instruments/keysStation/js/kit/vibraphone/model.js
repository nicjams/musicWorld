// The vibraphone in the room, with what moves on it: the damper bar and its pedal, the motor, the belt and the fans.
import * as THREE from 'three';
import { box, MAT, std, tube, V } from '../../room3d.js';
import { boards, build as frame, many, mesh } from '../mallets/model.js';
import { ahead, isSharp } from '../mallets/bars.js';
import * as data from './data.js';

const SILVER = () => std({ color: 0xb4b9c1, roughness: 0.3, metalness: 0.8 });
export const build = ({ dev }) => frame(dev, data, { metal: SILVER(), dark: MAT.steel, wood: boards('#1c1a1c', '#0a090a', '#3c3638'), arch: [0.17, 0.52], wheel: 0.045, tie: false, spare: [0, 1, 2] }, ({ G, rows, mouths, half, edge, FLOOR, foot }) => {
  // the damper: a bar with felt under the inner ends of both rows, on a rod from the pedal
  const t = rows[0][0].t, damper = new THREE.Group(), felt = std({ color: 0x3d1015, roughness: 1 }); damper.add(box(2 * half, 0.010, 0.050, felt, 0, -t - 0.006, 0), box(2 * half, 0.012, 0.034, MAT.alloy, 0, -t - 0.017, 0), tube(V(0, -t - 0.02, 0), V(0, FLOOR + 0.11, 0), 0.006, MAT.silver)); G.add(damper);
  const pedal = new THREE.Group(); pedal.position.set(0, FLOOR + 0.10, -0.02); const plate = box(0.30, 0.009, 0.115, MAT.silver, 0, 0, 0.30); pedal.add(plate, box(0.034, 0.014, 0.26, MAT.steel, 0, -0.002, 0.12)); for (let i = 0; i < 5; i++) pedal.add(box(0.27, 0.003, 0.006, MAT.rubber, 0, 0.006, 0.262 + 0.019 * i)); G.add(pedal, box(0.05, 0.04, 0.05, MAT.steel, 0, foot + 0.005, -0.02));
  // one shaft through each row of tubes; discs on them; pulleys at the high end, a belt down to the motor
  const discs = many(new THREE.CylinderGeometry(1, 1, 0.0012, 26), MAT.silver, mouths.length, G), turned = new THREE.Matrix4(), X = half + 0.026, shafts = rows.map((row) => { const a = row[0], b = row[row.length - 1], s = (b.c - a.c) / (b.x - a.x), y = a.y - a.t - 0.034, at = (x) => V(x, y, a.c + s * (x - a.x)), m = tube(at(-half - 0.01), at(X + 0.006), 0.0026, MAT.silver); G.add(m); return { y, at, lean: Math.atan(-s) }; });
  const wheel = (r) => { const m = new THREE.Group(); m.add(mesh(new THREE.CylinderGeometry(r, r, 0.007, 30).rotateZ(Math.PI / 2), MAT.black), box(0.0074, 2 * r * 0.8, 0.005, MAT.alloy)); G.add(m); return m; };
  const ends = shafts.map((s) => s.at(X)), motor = V(X, ends[0].y - 0.10, (ends[0].z + ends[1].z) / 2), wheels = [...ends.map((p) => { const w = wheel(0.020); w.position.copy(p); return w; }), (() => { const w = wheel(0.013); w.position.copy(motor); return w; })()];
  const belt = (p, q, r) => { const d = q.clone().sub(p).normalize(), n = V(0, -d.z, d.y).multiplyScalar(r); return tube(p.clone().add(n), q.clone().add(n), 0.0014, MAT.rubber); }; G.add(belt(ends[1], ends[0], 0.02), belt(ends[0], motor, 0.017), belt(motor, ends[1], 0.017)); G.add(box(0.085, 0.075, 0.12, MAT.body, X - 0.055, motor.y - 0.012, motor.z), box(0.02, 0.09, 0.02, MAT.steel, X - 0.055, motor.y + 0.05, motor.z));
  const knob = mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 24).rotateX(Math.PI / 2), MAT.silver); knob.position.set(X - 0.055, motor.y - 0.012, motor.z + 0.066); G.add(knob); let turn = Math.PI / 2, lift = 0;
  return (dev, dt) => {
    const s = dev.status || {}, live = s.turn !== undefined, p = dev.p; if (live) { turn += (s.spin || 0) * dt; const off = Math.atan2(Math.sin(s.turn - turn), Math.cos(s.turn - turn)); turn += off * Math.min(1, 6 * dt); } else turn = p.motor ? turn + Math.PI * p.speed * dt : p.disc * Math.PI / 180;      // the engine tells where the shaft is; between its reports it goes on turning
    mouths.forEach((m, i) => { const h = shafts[+isSharp(m.k)]; discs.put(i, turned.makeRotationY(h.lean).setPosition(m.x, h.y, h.at(m.x).z).multiply(new THREE.Matrix4().makeRotationX(turn + ahead(m.k, m.x / half, p.line / 100))).multiply(new THREE.Matrix4().makeScale(m.r * 0.93, 1, m.r * 0.93))); }); wheels.forEach((w, i) => { w.rotation.x = turn * (i === 2 ? 1.54 : 1); }); knob.rotation.z = -2.4 * (p.speed / 5 - 1);
    lift += ((s.lift ?? (dev.wheels?.sustain || 0)) - lift) * Math.min(1, 18 * dt); damper.position.y = -0.007 * lift; pedal.rotation.x = -0.02 + 0.16 * lift;
  };
});
