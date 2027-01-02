// The Annual Reset: 3D cover experience.
// One WebGL scene (photo corridor + gold light) driven by scroll,
// a CSS 3D ring of chapters, a keepsake card, and a 2D layer for sparkle bursts.
import * as THREE from './vendor/three.module.min.js';

const ISSUE = 'https://abundantlymari.com/annual-reset/';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
document.documentElement.classList.add('js');

/* ---------- Content (taken from the live issue) ---------- */
const CHAPTERS = [
  { img: 'g04', title: 'A letter from Mari', hash: 'letter', alt: 'A hand writing on paper with a pen.',
    blurb: 'Welcome to The Annual Reset, our first Style Issue, and thank you for opening it with us on the last day of the year.' },
  { img: 'g27', title: 'The Reset Panel', hash: 'reset-panel', alt: 'Two women in conversation, one seen from behind.',
    blurb: 'Six gentle changes, one for each part of daily life: skin, nourishment, the mind, movement, rest and everyday care in midlife.' },
  { img: 'g30', title: 'Rest', hash: 'rest', alt: 'A lounge with two lit lamps over a deep sofa.',
    blurb: 'What a lovely prospect, waking on the first morning of the year with time to stretch, look out the window and decide what would be delicious for breakfast.' },
  { img: 'g19', title: 'Skin', hash: 'skin', alt: 'A close portrait of a woman with glowing skin and gold earrings.',
    blurb: 'Let’s give the face in the mirror the same delighted attention we give a friend we’re happy to see.' },
  { img: 'g15', title: 'Move and Nourish', hash: 'move-and-nourish', alt: 'A woman in a gold gown moving quickly past a teal wall.',
    blurb: 'A walk to the bakery with a friend is an excellent way to open the January calendar.' },
  { img: 'g17', title: 'Every Day', hash: 'every-day', alt: 'A woman in a crisp white shirt, mid-movement.',
    blurb: 'There’s a generous kind of elegance in making ordinary days more comfortable for one another.' },
  { img: 'g28', title: 'Mind and Reflection', hash: 'mind-and-reflection', alt: 'A woman seated at a table, seen past a glass.',
    blurb: 'Before the calendar fills, give yourself a morning to imagine what would make December 2027 a delight to look back on.' },
  { img: 'g06', title: 'Four Quiet Weeks', hash: 'four-quiet-weeks', alt: 'A woman in a gold dress walking past a painted wall of cranes.',
    blurb: 'One small anchor a week, from sleep to knowing your own numbers.' },
];
const VOICES = [
  { area: 'Skin', change: 'A gentler wash, and moisture while skin is still damp.', who: 'Dr. Neha Chandan, MD, FAAD', role: 'board-certified dermatologist' },
  { area: 'Nourish', change: 'A handful of beans, once a day.', who: 'Anna Kallianteri', role: 'registered dietitian' },
  { area: 'Mind', change: 'Five minutes of cyclic sighing with your morning coffee.', who: 'Lienna Wilson, PsyD', role: 'licensed psychologist' },
  { area: 'Move', change: 'Two full-body sessions, not six.', who: 'Dr. Natalie Tilton, DPT', role: 'physical therapist' },
  { area: 'Rest', change: 'If sleep won’t come, get up and begin again.', who: 'Dr. Chelsie Rohrscheib, Ph.D.', role: 'sleep scientist' },
  { area: 'Rest', change: 'Start with the bedroom thermostat.', who: 'Leah Ann Bolen', role: 'CBT-I clinician' },
  { area: 'Every Day', change: 'Make your mental health part of the menopause conversation.', who: 'Lisa George, PMHNP-BC, FNP-BC', role: 'nurse practitioner' },
  { area: 'Every Day', change: 'Intimate comfort, cared for like the skin on your face.', who: 'Jennifer Gularson, PA-C, IFMCP', role: 'physician assistant' },
];
const CORRIDOR = ['g14', 'g05', 'g08', 'g28', 'g21', 'g13', 'g10', 'g20', 'g06', 'g09', 'g26', 'g24'];

/* ---------- Sparkle bursts (2D layer above the page) ---------- */
const sparks = (() => {
  const cv = $('sparks'), ctx = cv.getContext('2d');
  const COLORS = ['#d8b56a', '#f1dca4', '#f4ede1', '#d0683f', '#b88a3a'];
  let parts = [], running = false, dpr = 1;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
  size(); addEventListener('resize', size);
  function frame() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter((p) => p.life > 0);
    for (const p of parts) {
      p.vy += 0.16; p.vx *= 0.985; p.vy *= 0.985;
      p.x += p.vx; p.y += p.vy; p.rot += p.spin; p.life -= p.decay;
      ctx.save();
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.translate(p.x * dpr, p.y * dpr); ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      const s = p.size * dpr;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 6.283); ctx.fill(); }
      else ctx.fillRect(-s / 2, -s * 0.18 * Math.abs(Math.cos(p.rot * 2)) - 0.5, s, s * 0.36 * Math.abs(Math.cos(p.rot * 2)) + 1);
      ctx.restore();
    }
    if (parts.length) requestAnimationFrame(frame); else { running = false; ctx.clearRect(0, 0, cv.width, cv.height); }
  }
  function burst(x, y, n = 70, power = 9) {
    if (reduce) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = power * (0.25 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.45, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 0.4,
        size: 3 + Math.random() * 7, round: Math.random() < 0.35, color: COLORS[(Math.random() * COLORS.length) | 0],
        life: 1, decay: 0.008 + Math.random() * 0.012 });
    }
    if (!running) { running = true; requestAnimationFrame(frame); }
  }
  // Midnight: a slow shower across the whole width.
  function shower() { for (let i = 0; i < 9; i++) setTimeout(() => burst(innerWidth * (0.1 + Math.random() * 0.8), innerHeight * (0.15 + Math.random() * 0.4), 60, 10), i * 320); }
  return { burst, shower };
})();

/* ---------- Countdown to the new year (reader's own clock) ---------- */
(() => {
  const label = $('clock-label'), time = $('clock-time');
  const start = new Date();
  // In December we count down to January 1. Any other month we count the days of the year.
  const target = start.getMonth() === 11 ? new Date(start.getFullYear() + 1, 0, 1) : null;
  const year = target ? target.getFullYear() : start.getFullYear();
  $('keep-year').textContent = year;
  const pad = (n) => String(n).padStart(2, '0');
  let celebrated = false;
  function tick() {
    const now = new Date();
    if (target && now < target) {
      let s = Math.floor((target - now) / 1000);
      const d = Math.floor(s / 86400); s -= d * 86400;
      const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
      label.textContent = `${year} arrives in`;
      time.textContent = (d ? `${d} ${d === 1 ? 'day' : 'days'} ` : '') + `${pad(h)}:${pad(m)}:${pad(s % 60)}`;
    } else {
      if (target && !celebrated) { celebrated = true; sparks.shower(); }
      const day = Math.floor((now - new Date(now.getFullYear(), 0, 1)) / 86400000) + 1;
      label.textContent = day <= 7 ? 'Happy New Year, Abundant' : 'Good morning, Abundant';
      time.textContent = `Day ${day} of ${now.getFullYear()}`;
    }
  }
  tick(); setInterval(tick, 1000);
  $('toast').addEventListener('click', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    sparks.burst(r.left + r.width / 2, r.top, 110, 12);
  });
})();

/* ---------- The 3D scene ---------- */
const scene3d = (() => {
  const canvas = $('scene');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { document.body.classList.add('no-gl'); return null; }
  const NIGHT = new THREE.Color('#0a1210');
  renderer.setClearColor(NIGHT, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
  const START_Z = 1.2, GAP = 5.2, FIRST_Z = -4;
  const END_Z = FIRST_Z - CORRIDOR.length * GAP - 3;

  // Photographs: planes that bow and smear with scroll speed, like the pictures themselves.
  const loader = new THREE.TextureLoader();
  const geo = new THREE.PlaneGeometry(1, 1, 24, 24);
  const shared = { uVel: { value: 0 }, uTime: { value: 0 }, uFog: { value: NIGHT }, uFar: { value: 62 } };
  const planes = CORRIDOR.map((name, i) => {
    const tex = loader.load(`img/${name}.webp`);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...shared, uTex: { value: tex }, uSeed: { value: i * 1.7 } },
      vertexShader: `
        uniform float uVel, uTime, uSeed; varying vec2 vUv; varying float vDepth;
        void main(){ vUv = uv; vec3 p = position;
          p.z += sin(uv.y * 3.14159) * uVel * 0.28;
          p.x += (uv.y - 0.5) * uVel * 0.16;
          p.y += sin(uTime * 0.5 + uSeed) * 0.02;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform sampler2D uTex; uniform float uVel, uFar; uniform vec3 uFog; varying vec2 vUv; varying float vDepth;
        void main(){ float s = uVel * 0.035;
          vec3 c = vec3(texture2D(uTex, vUv + vec2(s, 0.0)).r, texture2D(uTex, vUv).g, texture2D(uTex, vUv - vec2(s, 0.0)).b);
          float fog = smoothstep(uFar * 0.42, uFar, vDepth);
          c = mix(c, uFog, fog * 0.94);
          float a = smoothstep(0.5, 3.2, vDepth);
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    const side = i % 2 ? 1 : -1;
    m.userData = { side, off: 2.25 + ((i * 37) % 10) / 10 * 0.9, y: (((i * 53) % 10) / 10 - 0.5) * 1.3 };
    m.position.z = FIRST_Z - i * GAP;
    m.rotation.y = -side * 0.3;
    m.scale.set(3.1, 3.875, 1);
    scene.add(m);
    return m;
  });

  // Gold light: small twinkling flecks plus a few soft out-of-focus discs.
  const COUNT = innerWidth < 700 ? 900 : 1800;
  const pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT), big = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const a = Math.random() * 6.283, r = 1.2 + Math.pow(Math.random(), 0.7) * 9;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r * 0.62 + 0.3; pos[i * 3 + 2] = START_Z + 4 - Math.random() * (START_Z + 4 - END_Z + 26);
    seed[i] = Math.random() * 100; big[i] = Math.random() < 0.06 ? 1 : 0;
  }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pgeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  pgeo.setAttribute('aBig', new THREE.BufferAttribute(big, 1));
  const pmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: shared.uTime, uPx: { value: 1 }, uVel: shared.uVel },
    vertexShader: `
      attribute float aSeed, aBig; uniform float uTime, uPx, uVel; varying float vA; varying float vBig; varying float vSeed;
      void main(){ vec3 p = position;
        p.y += sin(uTime * 0.25 + aSeed) * 0.25; p.x += cos(uTime * 0.2 + aSeed * 1.3) * 0.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z; float tw = 0.55 + 0.45 * sin(uTime * (1.2 + fract(aSeed) * 2.4) + aSeed);
        vBig = aBig; vSeed = aSeed;
        vA = tw * smoothstep(0.2, 2.0, d) * (1.0 - smoothstep(30.0, 52.0, d)) * mix(1.5, 0.34, aBig);
        gl_PointSize = uPx * mix(36.0, 320.0, aBig) / max(d, 0.4) * (1.0 + abs(uVel) * 0.5);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vA; varying float vBig; varying float vSeed;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0;
        float core = mix(pow(max(0.0, 1.0 - r), 2.4), smoothstep(1.0, 0.82, r) * 0.55, vBig);
        vec3 gold = mix(vec3(0.85, 0.66, 0.34), vec3(1.0, 0.93, 0.78), fract(vSeed * 7.3));
        gl_FragColor = vec4(gold * core * vA, 1.0); }`,
  });
  scene.add(new THREE.Points(pgeo, pmat));

  let spread = 1;
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    pmat.uniforms.uPx.value = renderer.getPixelRatio() * h / 900;
    spread = clamp(camera.aspect / 1.55, 0.42, 1.15);
    for (const m of planes) { m.position.x = m.userData.side * m.userData.off * spread; m.position.y = m.userData.y; m.rotation.y = -m.userData.side * 0.3 * clamp(spread * 1.2, 0.5, 1); }
  }
  resize(); addEventListener('resize', resize);

  // Scroll drives the camera; the pointer gives a little parallax.
  const walk = $('walk');
  let target = 0, cur = 0, mx = 0, my = 0, cmx = 0, cmy = 0;
  const lines = [...document.querySelectorAll('.walk .line')];
  function readScroll() {
    const end = walk.offsetTop + walk.offsetHeight - innerHeight;
    target = clamp(scrollY / Math.max(end, 1), 0, 1.12);
    // Lines of the letter cross-fade through the walk.
    const wp = clamp((scrollY - walk.offsetTop + innerHeight * 0.35) / (walk.offsetHeight - innerHeight * 0.6), 0, 0.9999) * lines.length;
    lines.forEach((el, i) => {
      const t = wp - i; // 0..1 while this line is on stage
      const o = t < 0 || t > 1 ? 0 : Math.min(1, t / 0.22, (1 - t) / 0.22);
      el.style.opacity = o.toFixed(3);
      el.style.transform = reduce ? 'none' : `translateY(${((0.5 - t) * 46).toFixed(1)}px) scale(${(0.96 + t * 0.06).toFixed(3)})`;
      el.style.visibility = o ? 'visible' : 'hidden';
    });
  }
  addEventListener('scroll', readScroll, { passive: true }); addEventListener('resize', readScroll); readScroll();
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  const clock = new THREE.Clock();
  let intro = reduce ? 1 : 0;
  function render() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    const prev = cur;
    cur = reduce ? target : cur + (target - cur) * (1 - Math.exp(-dt * 4.5));
    const vel = clamp((cur - prev) / Math.max(dt, 0.001) * 2.2, -1.6, 1.6);
    shared.uVel.value += (vel - shared.uVel.value) * 0.18;
    shared.uTime.value = reduce ? 0 : t;
    intro = Math.min(1, intro + dt * 0.55);
    const ease = 1 - Math.pow(1 - intro, 3);
    cmx += (mx - cmx) * 0.05; cmy += (my - cmy) * 0.05;
    camera.position.z = START_Z + (1 - ease) * 7 + cur * (END_Z - START_Z);
    camera.position.x = cmx * 0.9 + (reduce ? 0 : Math.sin(t * 0.15) * 0.18);
    camera.position.y = -cmy * 0.5 + (reduce ? 0 : Math.cos(t * 0.12) * 0.1);
    camera.rotation.y = -cmx * 0.07; camera.rotation.x = -cmy * 0.04; camera.rotation.z = shared.uVel.value * 0.012;
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  return true;
})();

/* ---------- The ring of chapters (CSS 3D) ---------- */
(() => {
  const stage = $('ring-stage'), ring = $('ring');
  const N = CHAPTERS.length, STEP = 360 / N;
  const cards = CHAPTERS.map((c, i) => {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `<img src="img/${c.img}.webp" alt="${c.alt}" width="880" height="1100" draggable="false"><span>${String(i + 1).padStart(2, '0')}</span>`;
    ring.appendChild(el);
    return el;
  });
  let angle = 0, radius = 300;
  const mod = (n, m) => ((n % m) + m) % m;
  function place() {
    const w = ring.offsetWidth;
    radius = Math.round(w / 2 / Math.tan(Math.PI / N)) + Math.max(18, w * 0.12);
    cards.forEach((el, i) => { el.style.transform = `rotateY(${i * STEP}deg) translateZ(${radius}px)`; });
    turn();
  }
  function turn() {
    ring.style.transform = `translateZ(${-radius}px) rotateY(${-angle}deg)`;
    cards.forEach((el, i) => {
      let d = Math.abs(mod(i * STEP - angle + 180, 360) - 180);
      el.style.setProperty('--lit', (1 - clamp(d / 110, 0, 1) * 0.62).toFixed(2));
    });
  }
  function show(i) {
    const c = CHAPTERS[i];
    $('ring-count').textContent = `${String(i + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`;
    $('ring-title').textContent = c.title;
    $('ring-blurb').textContent = c.blurb;
    const link = $('ring-link');
    link.href = `${ISSUE}#${c.hash}`; link.textContent = `Discover ${c.title}`;
  }
  function go(steps) { angle = Math.round(angle / STEP + steps) * STEP; turn(); show(mod(Math.round(angle / STEP), N)); }
  $('ring-prev').addEventListener('click', () => go(-1));
  $('ring-next').addEventListener('click', () => go(1));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
  });
  // Drag or swipe to turn.
  let down = null;
  stage.addEventListener('pointerdown', (e) => { down = { x: e.clientX, a: angle, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (!down.moved && Math.abs(dx) > 6) { down.moved = true; stage.classList.add('dragging'); }
    if (down.moved) { angle = down.a - dx * 0.28; turn(); }
  });
  const up = () => { if (!down) return; stage.classList.remove('dragging'); const moved = down.moved; down = null; if (moved) go(0); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('resize', place);
  place(); show(0);
})();

/* ---------- One gentle change: the keepsake card ---------- */
(() => {
  const wrap = $('voices'), keep = $('keep'), copy = $('keep-copy');
  const KEY = 'annual-reset-change';
  let chosen = -1;
  const buttons = VOICES.map((v, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'voice'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="label">${v.area}</span><b>${v.change}</b><small>${v.who}, ${v.role}</small>`;
    b.addEventListener('click', () => { choose(i, true); const r = keep.getBoundingClientRect(); sparks.burst(r.left + r.width / 2, Math.max(80, r.top + 40), 90, 10); });
    wrap.appendChild(b);
    return b;
  });
  function choose(i, animate) {
    chosen = i;
    const v = VOICES[i];
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    keep.classList.remove('empty');
    $('keep-change').textContent = v.change;
    $('keep-who').textContent = `${v.area}, with ${v.who}, ${v.role}`;
    copy.disabled = false; copy.textContent = 'Copy my change';
    if (animate && !reduce) { keep.classList.remove('pop'); void keep.offsetWidth; keep.classList.add('pop'); }
    try { localStorage.setItem(KEY, String(i)); } catch (e) { /* storage is optional */ }
  }
  keep.classList.add('empty');
  try { const s = Number(localStorage.getItem(KEY)); if (localStorage.getItem(KEY) !== null && VOICES[s]) choose(s, false); } catch (e) { /* storage is optional */ }

  copy.addEventListener('click', async () => {
    if (chosen < 0) return;
    const v = VOICES[chosen];
    const text = `My gentle change for ${$('keep-year').textContent}: ${v.change} (${v.who}, in The Annual Reset, Abundantly Style Issue 01) ${ISSUE}`;
    try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; }
    catch (e) { copy.textContent = 'Select the card text to copy'; }
  });

  // Cards lean toward the pointer; the keepsake catches a gold sheen.
  if (!reduce && matchMedia('(hover: hover)').matches) {
    const tilt = (el, max, sheen) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', `${((x - 0.5) * max).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${((0.5 - y) * max).toFixed(2)}deg`);
        if (sheen) { el.style.setProperty('--sx', `${(20 + x * 60).toFixed(1)}%`); el.style.setProperty('--sy', `${(20 + y * 60).toFixed(1)}%`); }
      });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
    };
    buttons.forEach((b) => tilt(b, 9, false));
    tilt(keep, 14, true);
  }
})();
