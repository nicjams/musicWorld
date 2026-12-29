// A camera that listens: it cuts on bar lines, goes to whoever leads, pulls back for the big moments, and wanders when
// nothing in particular happens. It moves the visitor of Venues (window.__venues.cam); touching the picture ends it.
import * as THREE from 'three';
const V = (...a) => new THREE.Vector3(...a);
export class Camera {
  constructor({ stage, venues }) { this.stage = stage; this.H = venues; this.on = false; this.left = 0; this.shot = null; this.t = 0; }
  set follow(v) { this.on = v; this.left = 0; if (!v) this.shot = null; }
  /** One of the fixed places, from the buttons. */
  go(name) { this.on = false; this.shot = null; const s = this.make(name, this.stage.list[0]?.id); if (!s) return; const { cam } = this.H; cam.go = null; cam.fly = true; this.apply(s, 0, 1); }
  make(name, id) {
    const R = this.stage.room, F = this.stage.figures; if (!R) return null; const S = R.scale, f0 = F.get(id), y = ['front', 'wide', 'stage'].includes(name) ? R.y : f0?.home?.y ?? R.y, z = R.z, f = F.get(id), at = (o) => V(o.home.x, y, o.home.z), drums = [...F.values()].find((x) => x.instrument === 'drums') || f, side = Math.sign(Math.random() - 0.5), w = R.w / 2;
    if (name === 'kit') {
      const group = F.get('you')?.fig.group;
      if (!group) return null;
      const height = F.get('you').instrument === 'percussion' ? 1.2 : 0.95;
      const aspect = this.stage.camera?.aspect || 1;
      const distance = Math.max(1.2, 1.4 / aspect);
      return { p: group.localToWorld(V(0, height + 1.82 * distance, -0.08 + 0.95 * distance)),
        look: group.localToWorld(V(0, height, -0.08)), fov: 50, drift: V() };
    }
    // A room can fix a shot itself, where something in it would hide the band.
    const own=this.stage.world.v.shots?.[name];
    if(own)return {p:V(...own.p),look:V(...own.look),fov:own.fov,drift:V(...own.drift)};
    if(this.stage.world.v.group==='wild'){
      if(name==='front')return {p:V(0,1.68,5.55),look:V(0,R.id==='meadow'?1.12:1.3,-2.15),fov:58,drift:V(.18,0,0)};
      if(name==='wide')return {p:V(3.4*side,3.1,11.5),look:V(0,1.7,-3),fov:54,drift:V(-1.2*side,.15,-.6)};
    }
    if (this.stage.world.v.group === 'studio') {
      const distance = Math.min(5.8,w-.22);
      if (name === 'wide') return {p:V(0,2.25,distance),look:V(0,1.2,-2),fov:76,drift:V(.3,0,0)};
      if (name === 'front') return {p:V(0,1.42,Math.min(4.7,distance-.3)),look:V(0,1.08,-2),fov:65,drift:V(.2,0,0)};
      if (name === 'stage') return {p:V(3.3*side,1.6,-.25),look:V(0,1,-2),fov:68,drift:V(0,.1,0)};
    }
    if (name === 'front') return { p: V(0, y + 1.25 * S, 4.6), look: V(0, y + 1.05 * S, z), fov: 58, drift: V(0.5 * side, 0, -0.3) }; if (name === 'wide') return { p: V(1.5 * side, y + 2.2, Math.max(9, w * 1.7)), look: V(0, y + 1.6, z), fov: 55, drift: V(-1.2 * side, 0.2, -0.8) }; if (name === 'stage') return { p: V(w * 0.82 * side, y + 1.7 * S, -0.9), look: V(-w * 0.35 * side, y + 1.1 * S, z - 1), fov: 62, drift: V(-0.4 * side, 0, -0.25) };
    if (name === 'behind' && drums) { const d = at(drums); return { p: V(d.x + 1.5 * side, y + 1.95 * S, d.z - 1.0), look: V(-d.x * 0.3, y + 0.9 * S, 3), fov: 66, drift: V(-0.7 * side, 0, 0.1) }; } if (name === 'drums' && drums) { const d = at(drums); return { p: V(d.x + 1.5 * side, y + 1.5 * S, d.z + 2.5), look: V(d.x, y + 0.85 * S, d.z + 0.2), fov: 44, drift: V(-0.5 * side, 0.1, 0) }; }
    if (!f) return this.make('front'); const p = at(f), keys = /keys|mallets|touch|steel|harp/.test(f.fig.prop ? '' : '') || (f.instrument && ['steinway', 'rhodes', 'hammond', 'clavinet', 'vibraphone', 'marimba', 'nord', 'stage3', 'modx', 'prophet', 'jp8000', 'virus', 'moog', 'harmonium', 'xylophone', 'continuum'].includes(f.instrument)), far = keys ? 3.1 : 2.35; if (name === 'hands') return { p: V(p.x + 0.75 * side, y + (keys ? 1.75 : 1.35) * S, p.z + (keys ? 2.0 : 1.35)), look: V(p.x, y + (keys ? 0.8 : 1.02) * S, p.z + 0.15), fov: 36, drift: V(-0.25 * side, 0, 0) }; if (name === 'low') return { p: V(p.x + 0.9 * side, y + 0.55 * S, p.z + 2.6), look: V(p.x, y + 1.2 * S, p.z), fov: 48, drift: V(-0.5 * side, 0.1, 0) }; return { p: V(p.x + 0.8 * side, y + 1.45 * S, p.z + far), look: V(p.x, y + 1.15 * S, p.z), fov: 42, drift: V(-0.55 * side, 0.03, -0.1) };
  }
  /** A bar begins. */
  bar(s) { if (!this.on) return; this.left -= 1; const cut = s.event && ['handoff', 'peak', 'stop', 'drop', 'end'].includes(s.event.kind); if (this.left > 0 && !cut) return; const lead = s.lead && this.stage.figures.has(s.lead) ? s.lead : null, busy = Object.entries(s.loud).filter(([id]) => this.stage.figures.has(id)).sort((a, b) => b[1] - a[1]), someone = lead && Math.random() < 0.6 ? lead : busy.length ? busy[Math.floor(Math.random() * Math.min(4, busy.length))][0] : lead, names = s.event?.kind === 'peak' ? ['wide', 'front', 'low'] : s.event?.kind === 'handoff' ? ['close', 'low'] : s.phase === 'space' ? ['wide', 'stage', 'behind', 'close'] : s.energy > 0.75 ? ['low', 'drums', 'wide', 'hands', 'front', 'behind'] : ['close', 'hands', 'front', 'stage', 'close', 'drums', 'behind', 'wide'], pool = names.filter((n) => n !== this.last), name = pool[Math.floor(Math.random() * pool.length)]; this.last = name; this.shot = this.make(name, s.event?.kind === 'handoff' && s.event.who !== 'you' ? s.event.who || lead : someone); this.t = 0; const bar = 60 / s.bpm * 4; this.left = Math.max(1, Math.round((s.energy > 0.75 ? 6 : 10) / bar)); this.len = this.left * bar; }
  apply(s, u) { const { cam } = this.H, p = s.p.clone().addScaledVector(s.drift, u), room=this.stage.room;
    if (this.stage.world.v.group==='studio') {
      p.z=Math.max(-room.d+.21,Math.min(room.w/2-.12,p.z));
      p.x=Math.min(room.w/2-.12,Math.max(.12-room.w/2,p.x));
    }
    const d = s.look.clone().sub(p); cam.go = null; cam.fly = true; cam.p.copy(p); cam.yaw = Math.atan2(-d.x, -d.z); cam.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); cam.fov = s.fov; }
  torso(body,visible){
    body.head.visible=body.trunk.visible=visible;
    body.firstPerson=!visible;
  }
  firstPerson(active){
    this.eyes=active;
    if(!active)this.kitFrame=null;
    const body=this.stage.figures.get('you')?.fig.body;
    if(body){
      this.torso(body,!active);
      if(!active)body.group.visible=true;
    }
    if(active)this.follow=false;
  }
  kitEyes(fig){
    const {cam}=this.H, aspect=this.stage.camera?.aspect||1;
    const {group,prop}=fig;
    // Fit the playable surfaces once per layout. Moving cymbals must not shake the camera.
    if(this.kitFrame?.prop!==prop||this.kitFrame.aspect!==aspect||
       !this.kitFrame.matrix.equals(group.matrixWorld)){
      group.updateWorldMatrix(true,true);
      const bounds=new THREE.Box3();
      for(const target of prop.targets)bounds.expandByObject(target);
      const center=bounds.getCenter(V()),half=bounds.getSize(V()).multiplyScalar(.5);
      const pitch=.83,back=V(0,Math.sin(pitch),Math.cos(pitch));
      const fov=75,tan=Math.tan(THREE.MathUtils.degToRad(fov/2));
      // Allow for the nearest edge of the kit as well as its projected width and height.
      const depth=half.dot(back),height=half.y*back.z+half.z*back.y;
      const distance=depth+Math.max(height,half.x/aspect)/(tan*.88);
      this.kitFrame={prop,aspect,matrix:group.matrixWorld.clone(),p:center.addScaledVector(back,distance),pitch,fov};
    }
    cam.go=null;cam.fly=true;cam.p.copy(this.kitFrame.p);
    cam.yaw=0;cam.pitch=-this.kitFrame.pitch;cam.fov=this.kitFrame.fov;
  }
  instrument(){
    const f=this.stage.figures.get('you');
    if(!f)return;
    const body=f.fig.body;
    this.torso(body,false);
    const info=this.stage.list.find(p=>p.id==='you')?.info;
    if(info?.sound.drums&&f.fig.prop?.targets?.length){
      // The wider view exposes disconnected limbs when only the torso is hidden.
      body.group.visible=false;
      return this.kitEyes(f.fig);
    }
    const seated=info?.sit,close=['strings','bowed','brass','winds'].includes(info?.family);
    const eye=body.group.localToWorld(V(0,seated?1.22:1.63,close?-.07:.028));
    const cam=this.H.cam;
    cam.go=null;cam.fly=true;cam.p.copy(eye);
    cam.yaw=0;cam.pitch=seated?-.28:close?-.44:-.36;cam.fov=95;
  }
  update(dt) { if(this.eyes){this.instrument();return;} if (!this.on || !this.shot) return; this.t += dt; const u = Math.min(1.3, this.t / (this.len || 8)); this.apply(this.shot, u); }
}
