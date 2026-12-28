// How other pages and later code reach the stage: put players on it, and run the lights while they play.
//
//   venues.spots()                      who can stand where: [{ name, role, at: [x, y, z], face, scale }]
//   venues.place('guitar', object3D)    put a model on a spot (feet at its origin, facing +z); the stand-in steps aside
//   venues.clear('guitar')              and back
//   venues.lights.set('magentaX')       a lightDesigner scene, 'show:prism', or 'auto'
//   venues.lights.midi([0x90, 60, 100]) notes light the rig (channel 10 is the drum map)
//   venues.lights.follow('guitar', [0, 4])  aim console heads at a player; follow(null) lets go
//   venues.on('venue' | 'lights', fn)
//
// A page on the same address can do the light part without a reference to this one:
//   new BroadcastChannel('venues').postMessage({ type: 'midi', data: [0x90, 60, 100] })
//   ... { type: 'lights', set: 'hush' } | { type: 'venue', open: 'fillmore' } | { type: 'desk', flash: true }
import * as THREE from 'three';

const subs = new Map();
export const emit = (type, detail) => { for (const f of subs.get(type) || []) f(detail); };

export function startApi(app) {
  const spot = (n) => { const s = app.world.k.spots.find((p) => p.name === n || p.role === n); if (!s) throw new Error(`No spot called ${n} here. There are: ${app.world.k.spots.map((p) => p.name).join(', ')}`); return s; };
  const standIn = (s, show) => { const { e, i } = s.stand_in, M = new THREE.Matrix4(); s.home ||= e.mesh.getMatrixAt(i, s.home = new THREE.Matrix4()) || s.home; e.mesh.setMatrixAt(i, show ? s.home : M.makeScale(0, 0, 0)); e.mesh.instanceMatrix.needsUpdate = true; };
  const place = (n, o) => { const s = spot(n); clear(n); o.position.set(...s.at); o.rotation.y = s.face; o.scale.setScalar(s.scale); standIn(s, false); s.live = o; app.world.group.add(o); return s; }, clear = (n) => { const s = spot(n); if (s.live) { app.world.group.remove(s.live); s.live = null; } standIn(s, true); };
  const midi = (data, source = 'api') => { if (!app.S.notes) app.notes(true); return app.world.rig.notes.message(data, source); };
  // designer coordinates of a point on this stage, for aiming console heads
  const inv = ([x, y, z]) => { const r = app.world.rig, o = r.map(0, 0, 0, new THREE.Vector3()), s = r.s; return [(x - o.x) / s, (y - o.y) / s, (z - o.z) / s]; };
  const follow = (n, heads = [4, 5, 14, 15]) => { const E = app.world.rig.e; for (const i of app.held || []) E.prog.delete(i); app.held = []; if (!n) return; const s = spot(n), at = inv([s.at[0], s.at[1] + 1.2, s.at[2]]); for (const i of heads) { E.prog.set(i, { aim: at, dim: 1, hue: 40, sat: 0.12, zoom: 9 }); app.held.push(i); } };
  const api = window.venues = { open: app.open, list: () => app.VENUES.map(({ id, name }) => ({ id, name })), spots: () => app.world.k.spots.map(({ stand_in, home, live, ...p }) => ({ ...p, live: !!live })), place, clear, clock: () => ({ beat: app.sound.beat(), bpm: app.sound.bpm, energy: app.sound.energy(), playing: app.sound.on }), lights: { set: app.lights, midi, follow, notes: app.notes, blackout: app.black, flash: app.flash, strobe: app.strobe, get engine() { return app.world.rig.e; } }, on: (t, f) => { subs.set(t, [...(subs.get(t) || []), f]); return () => subs.set(t, subs.get(t).filter((x) => x !== f)); } };
  if ('BroadcastChannel' in window) { const ch = new BroadcastChannel('venues'); ch.onmessage = ({ data: m }) => { if (!app.world || !m) return; if (m.type === 'midi' && m.data?.length <= 3) midi(m.data, 'page'); else if (m.type === 'lights' && typeof m.set === 'string') app.lights(m.set); else if (m.type === 'venue' && app.VENUES.some((v) => v.id === m.open)) app.open(m.open); else if (m.type === 'desk') { if ('flash' in m) app.flash(!!m.flash); if ('strobe' in m) app.strobe(!!m.strobe); if ('blackout' in m) app.black(!!m.blackout); } }; }
  let asked = false; return { midi() { if (asked || !navigator.requestMIDIAccess) return; asked = true; navigator.requestMIDIAccess().then((a) => { const bind = () => { for (const p of a.inputs.values()) p.onmidimessage = (e) => { if (app.S.notes) app.world.rig.notes.message(e.data, 'midi'); }; }; bind(); a.onstatechange = bind; }, () => { asked = false; }); }, api };
}
