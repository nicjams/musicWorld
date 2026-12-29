// A figure with an instrument: loads the prop, and lets it move the body to the notes.
import * as THREE from 'three';
import { INSTRUMENTS } from '../instruments.js';
import { Body, V } from './body.js';

/** One musician on the stage. figure.group has its feet at the origin and faces +z (the audience). */
export async function createPlayer({ playable = false, look, instrument, tone = {}, seed = 1 }) {
  const info = INSTRUMENTS[instrument], body = new Body(look), group = new THREE.Group(); group.add(body.group);
  // Mark the figure before instruments attach meshes to its hands or torso.
  body.group.traverse(o=>{if(o.isMesh)o.userData.performer=true;});
  const mod = await import(`./props/${info.prop}.js`), prop = await mod.make({ playable, body, group, instrument: info.like || instrument, info, tone, seed });
  return {
    group, body, prop, instrument,
    /** See README.md for what is in perf. */
    update(dt, perf) { dt = Math.max(0, dt); body.ease = 1 - Math.exp(-dt * 6); prop.play(dt, perf); body.done(); },
    crown: (v = V()) => body.group.localToWorld(v.copy(body.crown)), dispose() { prop.dispose?.(); group.traverse((o) => { if (o.isMesh && !o.userData.shared) { o.geometry.dispose(); for (const m of [o.material].flat()) if (!m.userData.shared) m.dispose(); } }); },
  };
}
