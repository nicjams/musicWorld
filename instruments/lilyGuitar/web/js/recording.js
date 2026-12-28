// The score remains the transport clock. The media element follows it so practice
// speeds can use the browser's pitch-preserving time stretch.
export class Recording {
  constructor(player, synth, ui, report) {
    this.player = player;
    this.synth = synth;
    this.ui = ui;
    this.report = report;
    this.hint = ui.options.querySelector('p');
    this.standardHint = this.hint.textContent;
    this.sourceButton = Array.from(ui.modes).find(b => b.dataset.mode === 'recording');
    this.mode = 'midi';
    ui.modes.forEach(b => b.onclick = () => this.select(b.dataset.mode));
    ui.offset.onchange = () => {
      this.offset = Number(ui.offset.value) || 0;
      this.sync(true);
    };
    ui.level.oninput = () => this.mix();
    ui.attach.onclick = () => ui.file.click();
    ui.file.onchange = () => {
      const file = ui.file.files[0];
      if (file) this.load(URL.createObjectURL(file), file.name, true);
      ui.file.value = '';
    };
    this.load();
  }

  load(url, name, local = false) {
    for (const { a, source, gain } of this.stems || []) {
      source?.disconnect();
      gain?.disconnect();
      a.onerror = null;
      a.pause();
      if (a.src) URL.revokeObjectURL(a.src);
      a.removeAttribute('src');
      a.load();
    }
    this.pending = this.stems = null;
    this.sourceButton.textContent = 'Recording';
    this.hint.textContent = this.standardHint;
    if (this.audio) {
      this.audio.onerror = null;
      this.audio.pause();
      if (this.local) URL.revokeObjectURL(this.audio.src);
      this.audio.removeAttribute('src');
      this.audio.load();
    }
    this.request?.abort();
    this.audio = null;
    this.local = local;
    this.offset = this.ui.offset.value = 0;
    this.ui.label.textContent = name || '';
    this.ui.label.title = name || '';
    this.ui.options.hidden = !url;
    this.ui.modes.forEach(b => b.disabled = !url && b.dataset.mode !== 'midi');
    this.select('midi');
    if (!url) return;
    const a = this.audio = new Audio();
    a.preload = 'auto';
    a.preservesPitch = true;
    a.onerror = () => {
      if (this.audio !== a) return;
      this.load();
      this.report('Recording unavailable. Using MIDI.');
    };
    a.onloadedmetadata = () => { if (this.audio === a) this.sync(true); };
    // The project's simple local server does not support HTTP range requests.
    // A blob URL makes every point in the recording seekable in the browser.
    if (local) a.src = url;
    else {
      this.request = new AbortController();
      fetch(url, {signal:this.request.signal}).then(response => {
        if (!response.ok) throw Error('Missing recording');
        return response.blob();
      }).then(blob => {
        if (this.audio !== a) return;
        this.local = true;
        a.src = URL.createObjectURL(blob);
      }).catch(() => { if (this.audio === a) a.onerror(); });
    }
    if (local) this.select('recording');
    else this.mix();
  }

  loadStems(files) {
    this.load();
    const request = this.request = new AbortController();
    const parts = this.stems = files.map(({track, url}) => ({track, url, a:new Audio()}));
    this.ui.options.hidden = false;
    this.ui.modes.forEach(b => b.disabled = false);
    this.sourceButton.textContent = 'Stems';
    this.hint.textContent = 'Use S to solo a part or turn its switch off to play along. Both adds MIDI to the stems.';
    this.ui.label.textContent = 'Loading stems…';
    this.select('recording');
    this.pending = Promise.all(parts.map(async ({a, url}) => {
      const r = await fetch(url, {signal:request.signal});
      if (!r.ok) throw Error('Stem unavailable');
      const blob = await r.blob();
      if (request.signal.aborted) return;
      await new Promise((resolve, reject) => {
        a.preload = 'auto';
        a.preservesPitch = true;
        a.oncanplay = resolve;
        a.onerror = reject;
        request.signal.addEventListener('abort', resolve, {once:true});
        a.src = URL.createObjectURL(blob);
      });
    })).then(() => {
      if (this.stems !== parts) return;
      this.pending = null;
      this.ui.label.textContent = parts.length + ' synchronized stems';
      this.sync(true);
    }).catch(() => {
      if (this.stems !== parts) return;
      this.load();
      this.report('Could not load all stems. Using MIDI.');
    });
  }

  select(mode) {
    this.mode = mode;
    this.ui.modes.forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    this.mix();
    this.sync(true);
  }

  mix() {
    const level = Number(this.ui.level.value);
    this.ui.output.textContent = level + '%';
    this.synth.setMidiGain(this.mode === 'recording' ? 0 : this.mode === 'both' ? .65 : 1);
    // Keep silent parts running so solo and mute never require seeking.
    for (const {gain, track} of this.stems || []) {
      if (!gain) continue;
      const value = this.player.mute ? 0 : level / 100 * .64 * this.synth.level(track);
      gain.gain.setTargetAtTime(value, this.synth.ctx.currentTime, .005);
    }
    if (this.audio) this.audio.volume = this.player.mute ? 0 : this.synth.volume * level / 100;
  }

  sync(force = false) {
    if (this.stems) {
      if (this.pending) return;
      if (this.player.playing && this.mode !== 'midi' && !this.stems[0].gain) {
        const ctx = this.synth.ensure();
        for (const part of this.stems) {
          part.source = ctx.createMediaElementSource(part.a);
          part.gain = ctx.createGain();
          part.gain.gain.value = 0;
          part.source.connect(part.gain).connect(this.synth.master);
        }
        this.mix();
      }
      for (const {a} of this.stems) this.follow(a, force);
    } else if (this.audio) this.follow(this.audio, force);
  }

  follow(a, force) {
    const p = this.player;
    if (!a || !a.src) return;
    const target = p.pos + this.offset;
    if (this.mode === 'midi' || !p.playing || target < 0 || target >= a.duration || p.pos >= p.duration) {
      if (!a.paused) a.pause();
      return;
    }
    if (a.playbackRate !== p.speed) a.playbackRate = p.speed;
    if (a.readyState && (force || !a.seeking)) {
      const drift = target - a.currentTime;
      if (force || a.paused || Math.abs(drift) > (this.stems ? .045 : .12)) a.currentTime = target;
    }
    if (a.paused) {
      a.play().catch(err => {
        if (err.name === 'AbortError' || (this.audio !== a && !this.stems?.some(part => part.a === a))) return;
        this.select('midi');
        this.report('Could not start the recording. Using MIDI.');
      });
    }
  }
}
