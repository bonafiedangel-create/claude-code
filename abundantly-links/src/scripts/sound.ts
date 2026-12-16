// Sound is opt-in: nothing is fetched or played until the visitor taps "Hear the welcome".
// The welcome is spoken over a quiet bed of music. Afterwards the music stays on, low, until the round
// sound button is tapped, and one evening greeting is spoken as night falls.
// Music levels go through a Web Audio gain node because iPhones ignore HTMLAudioElement.volume.
const BED = 0.25; // music level under a spoken line
const AMBIENT = 0.55; // music level on its own

const bytes = (uri: string) => {
  const bin = atob(uri.slice(uri.indexOf(',') + 1));
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
};

export function initSound() {
  const btn = document.querySelector<HTMLButtonElement>('#voice');
  if (!btn) return null;
  const toggle = document.querySelector<HTMLButtonElement>('#soundToggle');
  const caption = document.querySelector<HTMLElement>('#soundCaption');
  const line = document.querySelector<HTMLElement>('#voiceLine')!;
  const label = btn.querySelector<HTMLElement>('.voice-label')!;
  const words = [...line.querySelectorAll<HTMLElement>('span[data-t]')];
  const idle = label.textContent!;
  const { src, music: musicSrc, evening: eveningSrc } = btn.dataset;

  let ctx: AudioContext | null = null;
  let voice: HTMLAudioElement | null = null;
  let music: HTMLAudioElement | null = null;
  let gain: GainNode | null = null;
  let eveningBuf: AudioBuffer | null = null;
  let eveningNode: AudioBufferSourceNode | null = null;
  let eveningDone = false;
  let musicOn = false;
  let raf = 0;
  let stopTimer = 0;

  const ramp = (to: number, secs: number) => {
    if (!music) return;
    if (gain && ctx) {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(to, now + secs);
    } else music.volume = to;
  };

  const follow = () => {
    const t = voice!.currentTime;
    for (const w of words) w.classList.toggle('on', t >= +w.dataset.t!);
    raf = requestAnimationFrame(follow);
  };
  const setVoice = (playing: boolean, text: string) => {
    btn.classList.toggle('is-playing', playing);
    btn.setAttribute('aria-pressed', String(playing));
    label.textContent = text;
    cancelAnimationFrame(raf);
    if (playing) follow();
  };
  const setMusic = (on: boolean) => {
    musicOn = on;
    document.documentElement.dataset.sound = on ? 'on' : 'off';
    if (!toggle) return;
    toggle.hidden = false;
    toggle.classList.toggle('is-on', on);
    toggle.setAttribute('aria-pressed', String(on));
    toggle.setAttribute('aria-label', on ? 'Turn the music off' : 'Turn the music on');
  };
  const startMusic = (level: number) => {
    if (!music) return;
    clearTimeout(stopTimer);
    ctx?.resume();
    music.play().catch(() => {});
    ramp(level, 1.4);
    setMusic(true);
  };
  const stopMusic = () => {
    if (!music) return;
    ramp(0, 0.6);
    stopTimer = window.setTimeout(() => music!.pause(), 700);
    eveningNode?.stop();
    setMusic(false);
  };

  const setup = () => {
    if (voice) return;
    voice = new Audio(src);
    voice.addEventListener('ended', () => {
      setVoice(false, 'Hear it again');
      words.forEach((w) => w.classList.add('on'));
      if (musicOn) ramp(AMBIENT, 2.5);
    });
    voice.addEventListener('error', () => setVoice(false, 'Sound unavailable'));
    const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    try {
      if (AC) ctx = new AC();
    } catch {
      ctx = null;
    }
    if (musicSrc) {
      music = new Audio(musicSrc);
      music.loop = true;
      try {
        if (!ctx) throw 0;
        gain = ctx.createGain();
        gain.gain.value = 0;
        ctx.createMediaElementSource(music).connect(gain).connect(ctx.destination);
      } catch {
        gain = null;
        music.volume = 0;
      }
    }
    // the evening greeting is decoded now, while the tap still counts, so it can be spoken later without one
    if (ctx && music && eveningSrc) {
      Promise.resolve(eveningSrc.startsWith('data:') ? bytes(eveningSrc) : fetch(eveningSrc).then((r) => r.arrayBuffer()))
        .then((ab) => ctx!.decodeAudioData(ab))
        .then((buf) => (eveningBuf = buf))
        .catch(() => {});
    }
  };

  btn.addEventListener('click', () => {
    setup();
    if (voice!.paused) {
      line.hidden = false; // the words are shown as they are spoken, so the welcome works with the sound off too
      startMusic(BED);
      voice!.play().then(
        () => setVoice(true, 'Pause'),
        () => setVoice(false, idle),
      );
    } else {
      voice!.pause();
      setVoice(false, 'Resume');
      stopMusic();
    }
  });

  toggle?.addEventListener('click', () => {
    if (musicOn) {
      stopMusic();
      if (voice && !voice.paused) {
        voice.pause();
        setVoice(false, 'Resume');
      }
    } else startMusic(AMBIENT);
  });

  document.addEventListener('visibilitychange', () => {
    if (!music || !musicOn) return;
    if (document.hidden) {
      music.pause();
      if (voice && !voice.paused) {
        voice.pause();
        setVoice(false, 'Resume');
      }
      ctx?.suspend();
    } else {
      ctx?.resume();
      music.play().catch(() => {});
    }
  });

  return {
    // called once the scroll has reached night: spoken only if the visitor already has the sound on
    evening() {
      if (eveningDone || !musicOn || !ctx || !eveningBuf || (voice && !voice.paused)) return;
      eveningDone = true;
      ramp(BED, 0.8);
      const node = (eveningNode = ctx.createBufferSource());
      node.buffer = eveningBuf;
      node.connect(ctx.destination);
      node.start(ctx.currentTime + 0.6);
      caption?.classList.add('show');
      node.onended = () => {
        eveningNode = null;
        if (musicOn) ramp(AMBIENT, 2.5);
        window.setTimeout(() => caption?.classList.remove('show'), 2600);
      };
    },
  };
}
