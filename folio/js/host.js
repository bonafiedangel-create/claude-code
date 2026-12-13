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
  if (claude) ['tts', 'downloads', 'user'].forEach(cap);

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
    const prefer = ['Samantha', 'Serena', 'Karen', 'Moira', 'Google UK English Female', 'Microsoft Aria', 'Microsoft Jenny', 'Google US English'];
    for (const p of prefer) { const v = en.find((x) => x.name.includes(p)); if (v) return v; }
    return en.find((v) => v.default) || en[0] || null;
  }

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
            u.rate = 0.98; u.pitch = 1;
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

    stop() {
      this.token++;
      try { if (caps.tts) caps.tts.stop(); } catch (e) {}
      try { if (webSpeech) window.speechSynthesis.cancel(); } catch (e) {}
      this._set('idle');
    },
    pause() {
      if (this.state !== 'speaking') return;
      try { this.engine === 'host' ? caps.tts.pause() : window.speechSynthesis.pause(); } catch (e) {}
      this._set('paused');
    },
    resume() {
      if (this.state !== 'paused') return;
      try { this.engine === 'host' ? caps.tts.resume() : window.speechSynthesis.resume(); } catch (e) {}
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

  window.FolioHost = { inClaude: !!claude, Narrator, saveFile, suggestedName, hasVoiceEngine: () => !!caps.tts || webSpeech };
})();
