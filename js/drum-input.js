import { Color, Raycaster, Vector3 } from 'three';

const maps = {
  drums: { a:[36,'Kick'], s:[38,'Snare'], d:[42,'Closed hat'], f:[46,'Open hat'], g:[51,'Ride'], h:[49,'Crash'],
    j:[50,'High tom'], k:[47,'Mid tom'], l:[43,'Floor tom'], w:[37,'Side stick'], e:[44,'Hat pedal'], t:[53,'Ride bell'],
    y:[56,'Cowbell'], u:[54,'Tambourine'], o:[39,'Clap'], p:[55,'Splash'], ';':[45,'Low tom'], "'":[41,'Low floor'] },
  percussion: { a:[63,'High conga'], s:[64,'Low conga'], d:[62,'Mute conga'], f:[60,'High bongo'], g:[61,'Low bongo'], h:[82,'Shaker'],
    j:[76,'High block'], k:[77,'Low block'], l:[56,'Cowbell'], w:[54,'Tambourine'], e:[70,'Maracas'], t:[75,'Claves'] }
};

export function drumInput(stage, instrument, hit) {
  const canvas = document.querySelector('#stage');
  const box = document.querySelector('#drumPads'), typing = document.querySelector('#typingText');
  const buttons = new Map(), layer = document.querySelector('#kitKeys');
  const labels = new Map(), groups = new Map(), lit = new Map();
  const point = new Vector3(), glow = new Color(0x62bcff);
  let current, goal;
  function hint(m,show=true){
    goal=show?m:null;
    for(const keys of [buttons,labels]){
      for(const [note,key] of keys)key.classList.toggle('target',note===goal);
    }
    return buttons.get(m)?.firstChild.textContent;
  }

  function build(prop) {
    current = prop;
    layer.replaceChildren();
    labels.clear();
    groups.clear();
    // The prop assigns several sounds to the same physical piece (open and closed hats, for example).
    for (const target of prop.targets) {
      const piece = prop.plays.get(target.userData.drumNote);
      if (!piece) continue;
      const group = document.createElement('span');
      groups.set(piece, { target, group });
    }
    for (const [m, pad] of buttons) {
      const item = groups.get(prop.plays.get(m));
      if (!item) continue;
      const key = document.createElement('button');
      key.type = 'button';
      key.textContent = pad.firstChild.textContent;
      key.title = pad.title;
      key.setAttribute('aria-label', key.textContent + ' · ' + pad.title);
      key.onpointerdown = pad.onpointerdown;
      key.onclick = pad.onclick;
      item.group.append(key);
      key.classList.toggle('target',m===goal);
      labels.set(m, key);
    }
    for (const { group } of groups.values()) if (group.childElementCount) layer.append(group);
  }

  function draw(visible) {
    const prop = visible && stage.figures.get('you')?.fig.prop;
    const now = performance.now();
    for (const [mat, { base, time }] of lit) {
      const strength = visible ? Math.max(0, 1 - (now - time) / 300) : 0;
      mat.emissive.copy(glow).multiplyScalar(strength * strength).add(base);
      if (!strength) lit.delete(mat);
    }
    if (!prop?.targets?.length) {
      layer.hidden = true;
      if (current) { current = null; groups.clear(); labels.clear(); layer.replaceChildren(); }
      return;
    }
    if (prop !== current) build(prop);
    layer.hidden = false;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const [piece, { target, group }] of groups) {
      if (!group.childElementCount) continue;
      // The kick faces horizontally. Place A on the exposed shell below the rack toms.
      point.set(0, piece.type === 'kick' ? -piece.depth * 0.0254 * 0.85 : 0, 0);
      const q = stage.screen(target.localToWorld(point));
      group.hidden = !q || q[0] < 0 || q[0] > 1 || q[1] < 0 || q[1] > 1;
      if (!group.hidden) group.style.transform = `translate(${q[0] * w}px,${q[1] * h}px) translate(-50%,-50%)`;
    }
  }
  function update() {
    const map = maps[instrument()];
    typing.textContent = map ? 'Use the letter keys to play drums' : 'Use computer keyboard';
    canvas.style.cursor = '';
    canvas.title = '';
    document.querySelector('[data-v=kit]').hidden = !map;
    box.hidden = !map;
    box.replaceChildren();
    buttons.clear();
    for (const [key, [m, name]] of Object.entries(map || {})) {
      const b = document.createElement('button'), k = document.createElement('kbd');
      k.textContent = key.toUpperCase();
      b.append(k, name);
      b.title = name + ' · MIDI ' + m;
      b.onpointerdown = e => { if (e.button === 0) { e.preventDefault(); hit(m, e.shiftKey ? 0.98 : 0.85); } };
      b.onclick = e => { if (!e.detail) hit(m); };
      buttons.set(m, b);
      box.append(b);
    }
  }
  function flash(m) {
    if (current && !layer.hidden) {
      const target = groups.get(current.plays.get(m))?.target;
      const key = labels.get(m) || labels.get(target?.userData.drumNote);
      key?.getAnimations().forEach(a => a.cancel());
      key?.animate([{ background: '#a1f5d6', color: '#231600', boxShadow: '0 0 18px 5px #85ceff' }, {}], 340);
      target?.traverse(o => {
        for (const mat of [o.material].flat()) {
          if (!mat?.emissive || mat.userData.shared) continue;
          const base = lit.get(mat)?.base || mat.emissive.clone();
          lit.set(mat, { base, time: performance.now() });
        }
      });
    }
    buttons.get(m)?.animate([{background:'#a1f5d6',color:'#171717'},{}], 230);
  }
  const ray = new Raycaster();
  function pick(e) {
    const targets = stage.figures.get('you')?.fig.prop.targets;
    if (!targets?.length || !stage.camera) return;
    const r = e.currentTarget.getBoundingClientRect();
    ray.setFromCamera({ x: 2 * (e.clientX - r.left) / r.width - 1, y: 1 - 2 * (e.clientY - r.top) / r.height }, stage.camera);
    const note=ray.intersectObjects(targets,true)[0]?.object.userData.drumNote;
    // Some kit pieces have several articulations. A direct tap plays the lit one.
    if(note!=null&&goal!=null&&current?.plays.get(goal)&&current.plays.get(goal)===current.plays.get(note))return goal;
    return note;
  }
  let struck = false;
  canvas.addEventListener('pointerdown', e => {
    struck = false;
    if (e.button !== 0 || !maps[instrument()]) return;
    const m = pick(e);
    if (m != null) { struck = true; e.stopImmediatePropagation(); hit(m, e.shiftKey ? 0.98 : 0.85); }
  }, true);
  canvas.addEventListener('pointermove', e => {
    if (!maps[instrument()] || e.buttons) return;
    const m = pick(e);
    canvas.style.cursor = m != null ? 'pointer' : '';
    const b = buttons.get(m);
    canvas.title = b ? b.firstChild.textContent + ' · ' + b.title : m != null ? 'MIDI ' + m : '';
  });
  return { update, draw, flash, hint, struck: () => struck, keys: () => maps[instrument()] };
}
