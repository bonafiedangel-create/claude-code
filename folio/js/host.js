/* Host adapter. Folio runs as a plain web page or inside a Claude artifact.
   Everything host-specific (voice, file saving, account-name suggestion)
   goes through here so the app itself never assumes one environment. */
(function () {
  const claude = window.claude && typeof window.claude.use === 'function' ? window.claude : null;
  const caps = {};
  const pending = {};

  function cap(name) {
    if (!claude) return Promise.resolve(null);
    if (!pending[name]) {
      pending[name] = Promise.resolve()
        .then(() => claude.use(name))
        .then((c) => (caps[name] = c || null), () => (caps[name] = null));
    }
    return pending[name];
  }
  // Ask early: resolving can take a while and must not block a click.
  if (claude) ['tts', 'downloads', 'user', 'sample'].forEach(cap);

  const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(undefined), ms))]);

  /* ── Voice ─────────────────────────────────────────────────────────── */
  const webSpeech = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
  let voices = [];
  if (webSpeech) {
    const load = () => { voices = window.speechSynthesis.getVoices() || []; };
    load();
    try { window.speechSynthesis.addEventListener('voiceschanged', load); } catch (e) {}
  }
  function pickVoice() {
    const en = voices.filter((v) => /^en/i.test(v.lang));
    const cfg = (window.FOLIO_CONFIG && window.FOLIO_CONFIG.voice) || {};
    const prefer = cfg.browserVoices || [];
    for (const p of prefer) { const v = en.find((x) => x.name.includes(p)); if (v) return v; }
    return en.find((v) => /^en[-_]GB/i.test(v.lang)) || en.find((v) => v.default) || en[0] || null;
  }

  /* Recorded narration. A clip plays only when the words on screen match the
     words it was recorded from; edited copy falls back to a live voice. */
  const norm = (s) => String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  function clipFor(text) {
    const clips = ((window.FOLIO_CONFIG && window.FOLIO_CONFIG.voice) || {}).clips || {};
    const n = norm(text);
    for (const k in clips) if (norm(k) === n) return clips[k];
    return null;
  }
  let player = null;

  /* One utterance at a time, ever. Every speak() first stops whatever is
     playing and bumps a token, so a late callback from an older utterance
     can never restart or overlap a newer one. */
  const Narrator = {
    token: 0,
    state: 'idle', // idle | speaking | paused
    engine: null,
    listeners: new Set(),
    onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
    _set(s) { if (this.state !== s) { this.state = s; this.listeners.forEach((f) => f(s)); } },

    /** Resolves 'done' | 'stopped' | 'unavailable'. Call from a click. */
    async speak(text) {
      this.stop();
      const my = ++this.token;
      const cfg = (window.FOLIO_CONFIG && window.FOLIO_CONFIG.voice) || {};
      // Recorded clip first, started inside the click so playback is allowed.
      const src = typeof window.Audio === 'function' ? clipFor(text) : null;
      if (src) {
        const r = await this._clip(src, cfg.clipRate || 1, my);
        if (r) return r;
        if (my !== this.token) return 'stopped';
      }
      const t = caps.tts !== undefined ? caps.tts : await withTimeout(cap('tts'), claude ? 1500 : 0);
      if (my !== this.token) return 'stopped';
      if (t) {
        this.engine = 'host';
        this._set('speaking');
        try {
          await t.speak(text, { voice: cfg.hostVoice || undefined, rate: cfg.rate || 1, language: 'en' });
          if (my === this.token) this._set('idle');
          return my === this.token ? 'done' : 'stopped';
        } catch (e) {
          if (my !== this.token) return 'stopped';
          this._set('idle');
          const code = e && e.code;
          if (code === 'viewer_stopped' || code === 'replaced' || code === 'stopped') return 'stopped';
          // fall through to the browser voice
        }
      }
      if (webSpeech) {
        this.engine = 'web';
        return new Promise((resolve) => {
          let settled = false;
          const finish = (r) => { if (settled) return; settled = true; if (my === this.token) this._set('idle'); resolve(r); };
          try {
            const u = new SpeechSynthesisUtterance(text);
            const v = pickVoice();
            if (v) u.voice = v;
            u.lang = (v && v.lang) || 'en-US';
            u.rate = cfg.rate || 1; u.pitch = 1;
            u.onstart = () => { if (my === this.token) this._set('speaking'); };
            u.onend = () => finish(my === this.token ? 'done' : 'stopped');
            u.onerror = (ev) => finish(ev && (ev.error === 'interrupted' || ev.error === 'canceled') ? 'stopped' : 'unavailable');
            this._set('speaking');
            window.speechSynthesis.speak(u);
            // Some browsers expose the API but never produce sound or events.
            setTimeout(() => {
              if (!settled && my === this.token && !window.speechSynthesis.speaking && !window.speechSynthesis.pending) finish('unavailable');
            }, 2500);
          } catch (e) { finish('unavailable'); }
        });
      }
      this._set('idle');
      return 'unavailable';
    },

    /** Resolves 'done' | 'stopped', or null when the clip cannot play. */
    _clip(src, rate, my) {
      return new Promise((resolve) => {
        let settled = false;
        const a = player || (player = new Audio());
        const finish = (r) => {
          if (settled) return; settled = true;
          a.onended = a.onerror = null; this._endClip = null;
          if (my === this.token) this._set('idle');
          resolve(r);
        };
        this._endClip = () => finish('stopped');
        try {
          a.preload = 'auto'; a.src = src;
          a.preservesPitch = true; a.defaultPlaybackRate = rate; a.playbackRate = rate;
          a.onended = () => finish(my === this.token ? 'done' : 'stopped');
          a.onerror = () => finish(null);
          this.engine = 'clip';
          this._set('speaking');
          const p = a.play();
          if (p && p.catch) p.catch(() => finish(my === this.token ? null : 'stopped'));
        } catch (e) { finish(null); }
      });
    },

    stop() {
      this.token++;
      try { if (player) player.pause(); } catch (e) {}
      if (this._endClip) this._endClip();
      try { if (caps.tts) caps.tts.stop(); } catch (e) {}
      try { if (webSpeech) window.speechSynthesis.cancel(); } catch (e) {}
      this._set('idle');
    },
    pause() {
      if (this.state !== 'speaking') return;
      try { this.engine === 'clip' ? player.pause() : this.engine === 'host' ? caps.tts.pause() : window.speechSynthesis.pause(); } catch (e) {}
      this._set('paused');
    },
    resume() {
      if (this.state !== 'paused') return;
      try { this.engine === 'clip' ? player.play() : this.engine === 'host' ? caps.tts.resume() : window.speechSynthesis.resume(); } catch (e) {}
      this._set('speaking');
    }
  };
  window.addEventListener('pagehide', () => Narrator.stop());

  /* ── Files out ─────────────────────────────────────────────────────── */
  /** Returns 'saved' | 'shared' | 'declined' | 'unavailable'. Call from a click. */
  async function saveFile(filename, blob) {
    if (claude) {
      const d = caps.downloads !== undefined ? caps.downloads : await withTimeout(cap('downloads'), 4000);
      if (!d) return 'unavailable';
      try { await d.save({ filename, data: blob }); return 'saved'; }
      catch (e) {
        const code = e && e.code;
        if (code === 'declined') return 'declined';
        if (code === 'rate_limited') return 'busy';
        return 'unavailable';
      }
    }
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (coarse && navigator.canShare) {
      try {
        const file = new File([blob], filename, { type: blob.type });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return 'shared'; }
      } catch (e) { if (e && e.name === 'AbortError') return 'declined'; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return 'saved';
  }

  /** Saves several files in order. Resolves with the last result and how many were saved. */
  async function saveFiles(list, onEach) {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (!claude && coarse && navigator.canShare) { // one share sheet for all of them
      const files = list.map((f) => new File([f.blob], f.name, { type: f.blob.type }));
      try { if (navigator.canShare({ files })) { await navigator.share({ files }); return { result: 'shared', done: list.length }; } }
      catch (e) { if (e && e.name === 'AbortError') return { result: 'declined', done: 0 }; }
    }
    for (let i = 0; i < list.length; i++) {
      if (onEach) onEach(i);
      const r = await saveFile(list[i].name, list[i].blob);
      if (r !== 'saved' && r !== 'shared') return { result: r, done: i };
      if (!claude) await new Promise((res) => setTimeout(res, 250)); // browsers drop downloads started together
    }
    return { result: 'saved', done: list.length };
  }

  /* ── Account-name suggestion ───────────────────────────────────────── */
  /** A display name only when the host explicitly supplies one; else ''. */
  async function suggestedName() {
    if (!claude) return '';
    try {
      const u = await withTimeout(cap('user'), 8000);
      if (!u || typeof u.me !== 'function') return '';
      const me = await u.me();
      const name = me && typeof me.name === 'string' ? me.name.trim() : '';
      return name.split(/\s+/)[0] || '';
    } catch (e) { return ''; }
  }

  /** Claude itself, or null when this view cannot ask it. Asking spends the viewer's own usage. */
  const ask = () => cap('sample');

  window.FolioHost = { inClaude: !!claude, Narrator, saveFile, saveFiles, ask, suggestedName, hasVoiceEngine: () => !!caps.tts || webSpeech || typeof window.Audio === 'function' };
})();
