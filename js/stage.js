// The figures on the venue's stage: where they stand, what they look at, and what they do between the notes.
import * as THREE from 'three';
import { INSTRUMENTS } from './instruments.js';
import { createPlayer } from './bodies/player.js';
import { plot } from './plot.js';

const V = (...a) => new THREE.Vector3(...a), HUES = ['#ffb347', '#5cc8ff', '#ff6b81', '#7ddf8f', '#c9a2ff', '#ffe066', '#ff9ad5', '#6fe3d2', '#f4a582', '#a5b8ff'];
export class Stage {
  constructor(app) { this.app = app; this.figures = new Map(); this.wait = new Map(); this.group = new THREE.Group(); this.camera = null; const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); eye.frustumCulled = false; eye.onBeforeRender = (r, s, cam) => { if (cam.isPerspectiveCamera) this.camera = cam; }; this.eye = eye; }
  get world() { return this.app.world; }
  // The stage and cast must work even if optional shader modules are stale or unavailable.
  async finishRoom(enabled){
    const request=this.finishRequest={}, room=this.world;
    const active=()=>this.finishRequest===request&&this.world===room;
    for(const f of this.figures.values()){f.finish?.dispose();f.finish=null;}
    this.finish?.dispose();
    this.finish=null;
    if(room.v.id!=='atrium')return;
    if(!enabled){this.app.relight();return;}
    try{
      const {garden}=await import('./glass/garden.js');
      if(!active())return;
      this.finish=garden(room.k,this.app.calm);
      if(!this.finish){this.app.gardenUnavailable();return;}
      this.app.relight();
      for(const f of this.figures.values())this.finishFigure(f);
    }catch(error){
      if(!active())return;
      console.warn('Using original room materials',error);
      this.finish?.dispose();
      this.finish=null;
      this.app.gardenUnavailable();
    }
  }
  finishFigure(f){
    if(!this.finish)return;
    try{f.finish=this.finish.apply(f.fig);}
    catch(error){console.warn('Using original instrument materials',f.instrument,error);}
  }
  /** A new room: the house band leaves, ours walks on. */
  enter() { const W = this.world; if (!W) return; const k = W.k, spots = k.spots || []; for (const s of spots) try { window.venues.place(s.name, new THREE.Group()); } catch { /* a spot without a stand-in */ } W.group.add(this.group, this.eye); k.ticks.push((t, c, o) => this.tick(o.dt)); const near = spots.filter((s) => Math.abs(s.at[0]) < 9), y = near.length ? near.map((s) => s.at[1]).sort((a, b) => a - b)[near.length >> 1] : k.stageH || 0; this.room = { y, scale: near[0]?.scale || 1, w: Math.min(k.stageW || Math.max(5, 2.2 * Math.max(2, ...near.map((s) => Math.abs(s.at[0])))), 15), d: Math.min(k.stageD || 6, 9), z: near.length ? Math.max(...near.map((s) => s.at[2])) : -1.4, id: W.v.id }; const sc = this.room.scale; this.room.z0 = k.stageD ? -0.35 * sc : this.room.z + 0.9 * sc; this.room.z1 = k.stageD ? Math.max(-k.stageD + 0.25, -7.5 * sc) : Math.min(...near.map((s) => s.at[2]), this.room.z - 1.5 * sc) - 1.1 * sc; this.arrange(); this.finishRoom(this.app.garden); }
  color(i) { return HUES[i % HUES.length]; }
  /** Where everybody stands (plot.js), each at the height of the floor there: some stages have steps. */
  places(list) {
    const R = this.room, key = R.id + list.map((p) => p.id + p.instrument).join(); if (this.last?.key === key) return this.last.at; const S = R.scale, floor = (x, z) => this.world.k.ground?.(x, z, R.y + 0.7 * S), on = new Map();
    if(R.id==='meadow'&&list.length===4&&list.map(p=>p.id).join()==='lark,reed,moss,fern'){
      const seats=[[.72,-2.95,-.1],[-2.55,-2.28,.26],[-.88,-1.5,.09],[2.5,-1.85,-.28]];
      const at=new Map(list.map(({id},i)=>{
        const [x,z,face]=seats[i];return [id,{x,y:R.y+.013,z,face}];
      }));
      this.last={key,at};return at;
    }
    if(list[0]?.station){
      const at=new Map();
      const n=list.length;
      list.forEach((p,i)=>{
        const angle=(i-(n-1)/2)*Math.min(.72,Math.PI/Math.max(1,n-1));
        at.set(p.id,{x:3.4*Math.sin(angle),y:R.y,z:.1-3.4*Math.cos(angle),face:-angle});
      });
      this.last={key,at};return at;
    }
    // Reserve the front of the stage for the visitor looking back at the ensemble.
    const visitor=list.some(p=>p.id==='you');
    const reserve=visitor?Math.min(1.2,(R.z0-R.z1)/S*.23):0;
    const at=plot(list.filter(p=>p.id!=='you'), { w: R.w / S, z0: R.z0 / S-reserve, z1: R.z1 / S, on: (x, z) => { const k = Math.round(x * 5) + ':' + Math.round(z * 5); if (!on.has(k)) { const y = floor(x * S, z * S); on.set(k, y !== null && y !== undefined && Math.abs(y - R.y) < 0.75 * S); } return on.get(k); } });
    if(visitor)at.set('you',{x:0,z:R.z0/S+(this.world.v.group==='studio'?.84:0),face:Math.PI});
    for (const q of at.values()) { q.x *= S; q.z *= S; const y = floor(q.x, q.z); q.y = y !== null && y !== undefined && Math.abs(y - R.y) < 0.75 * S ? y : R.y; } this.last = { key, at }; return at;
  }
  /** The conductor stands a little to the side, so that the house sees the band. */
  async arrange(list = this.list || []) {
    this.list = list; if (!this.room) return; const at = this.places(list.filter((p) => p.instrument !== 'conductor')), ids = new Set(list.map((p) => p.id)); for (const [id, f] of this.figures) if (!ids.has(id) || f.instrument !== list.find((p) => p.id === id).instrument) { this.group.remove(f.fig.group); f.finish?.dispose(); f.fig.dispose(); this.figures.delete(id); }
    const S = this.room.scale; for (const [i, p] of list.entries()) { const put = (f) => { const cx = Math.min(2.2, this.room.w * 0.24), cz = Math.min(-0.45, this.room.z + 1.1), q = at.get(p.id) || { x: cx, z: cz, face: Math.atan2(-cx, this.room.z - 0.8 - cz) }; f.home = q; f.fig.group.position.set(q.x, q.y ?? this.room.y, q.z); const body=f.fig.body.group;
      // Some props rotate the whole rig (the grand piano is side-on).
      const offset=body.parent===f.fig.group?0:body.parent.rotation.y;
      f.fig.group.rotation.y=q.face-(p.id==='you'?offset:0); f.fig.group.scale.setScalar(S); f.color = this.color(i); }; const has = this.figures.get(p.id); if (has) { put(has); continue; } const token = {}; this.wait.set(p.id, token); createPlayer({ look: p.look, instrument: p.instrument, tone: p.tone, seed: i + 1 + p.id.length }).then((fig) => { if (this.wait.get(p.id) !== token || !this.list.includes(p)) { fig.dispose(); return; } const f = { fig, id: p.id, instrument: p.instrument, name: p.name, gesture: null, gaze: null, until: 0 }; put(f); this.figures.set(p.id, f); this.group.add(fig.group); this.finishFigure(f); this.app.onfigure?.(p.id); }).catch((e) => { console.error(p.name, p.instrument, e); this.app.onfigure?.(p.id, e); }); }
  }
  /** A sign from one to another (or to all): the body shows it, and the other looks. */
  cue({ from, to, kind, sign }) { const a = this.figures.get(from), t = performance.now() / 1000, K = { point: 'point', nod: 'nod', raise: 'raise', listen: 'listen', hey: 'nod', sign: 'point' }[kind] || 'nod'; if (a) { a.gesture = { kind: K, t, len: K === 'nod' ? 0.8 : 1.5 }; a.sign = sign ? { kind: sign, t, len: 1.6 } : a.sign; a.gaze = to ? { id: to } : { crowd: true }; a.until = t + 2.4; } const b = to && this.figures.get(to); if (b) { b.gaze = { id: from }; b.until = t + 2; if (kind === 'point') b.gesture = { kind: 'nod', t: t + 0.7, len: 0.8 }; } }
  head(id, v = V()) { const f = this.figures.get(id); return f ? f.fig.crown(v) : null; }
  tick(dt) {
    const { show } = this.app; show.tick(); const now = show.now(), t = performance.now() / 1000, bar = show.bar(now), lead = bar?.state.lead, w = V(), playing = show.playing;
    for (const f of this.figures.values()) {
      if (t > f.until) { const r = Math.sin(t * 7.3 + f.id.length * 13.7) * 0.5 + 0.5, others = [...this.figures.keys()].filter((x) => x !== f.id); f.gaze = !playing ? (r < 0.5 ? { crowd: true } : others.length ? { id: others[Math.floor(r * 97) % others.length] } : null) : lead && lead !== f.id && r < 0.45 ? { id: lead } : r < 0.6 && others.length ? { id: others[Math.floor(r * 211) % others.length] } : null; f.until = t + 1.5 + 4 * (Math.sin(t * 3.1 + f.id.length) * 0.5 + 0.5); } let gaze = null; if (f.gaze?.crowd) gaze = V(f.home.x * 0.4, this.room.y + 1.4, 6); else if (f.gaze?.id) gaze = this.head(f.gaze.id, w.clone()); if (gaze) gaze = f.fig.body.group.worldToLocal(gaze); let g = null; if (f.gesture) { const k = (t - f.gesture.t) / f.gesture.len; if (k >= 1) f.gesture = null; else if (k > 0) g = { kind: f.gesture.kind, k }; } let sign = null; if (f.sign) { const k = (t - f.sign.t) / f.sign.len; if (k >= 1) f.sign = null; else sign = { kind: f.sign.kind, k }; }
      f.fig.update(dt, { now, notes: show.notes.get(f.id) || [], beat: show.beat(), bpm: bar?.bpm || 78, energy: playing ? bar?.energy ?? 0.4 : 0.15, playing, lead: lead === f.id, calm: this.app.calm, gaze, gesture: g, sign, meter: bar?.beats || 4 });
      f.finish?.update?.(now,this.app.calm);
    }
  }
  /** Where something in the room is on the screen, or null behind the camera. */
  screen(v) { if (!this.camera) return null; const p = v.clone().project(this.camera); return p.z > 1 || p.z < -1 ? null : [(p.x + 1) / 2, (1 - p.y) / 2, p.z]; }
}
