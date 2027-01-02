// The setting sun, drawn in ink of light: long filaments woven around the rim, fine straight rays,
// and a few glints travelling the ring. It breathes slowly and parts around the pointer.
type Fil = { a: number; span: number; r: number; amp: number; k: number; ph: number; v: number; w: number; o: number };
type Ray = { a: number; len: number; ph: number; w: number };
type Glint = { a: number; r: number; v: number; ph: number; s: number };

export function initInkSun(canvas: HTMLCanvasElement, section: HTMLElement, ball: HTMLElement) {
  const ctx = canvas.getContext('2d');
  const coarse = !matchMedia('(hover:hover) and (pointer:fine)').matches;
  const rnd = Math.random, TAU = Math.PI * 2;
  let dpr = 1, pointer: [number, number] | null = null;
  const CHUNKS = 7, STEPS = coarse ? 5 : 8; // each filament is drawn in seven pieces so its ends can fade out

  const fils: Fil[] = Array.from({ length: coarse ? 34 : 52 }, (_, i) => {
    const inner = i % 5 === 0; // a few strands cross the face of the sun, most ride just outside it
    return {
      a: rnd() * TAU, span: 1.1 + rnd() * rnd() * 4.4,
      r: inner ? 0.9 + rnd() * 0.08 : 1.012 + Math.pow(rnd(), 2.4) * 0.26,
      amp: 0.008 + rnd() * 0.034, k: 2 + rnd() * 4, ph: rnd() * TAU,
      v: (0.018 + rnd() * 0.06) * (i % 3 === 0 ? -1 : 1), w: 0.45 + rnd() * 0.75, o: 0.35 + rnd() * 0.65,
    };
  });
  const rays: Ray[] = Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * TAU + (rnd() - 0.5) * 0.16, len: 0.16 + rnd() * 0.5, ph: rnd() * TAU, w: 0.4 + rnd() * 0.5 }));
  const glints: Glint[] = Array.from({ length: coarse ? 14 : 24 }, () => ({ a: rnd() * TAU, r: 1.02 + rnd() * 0.2, v: (0.05 + rnd() * 0.12) * (rnd() < 0.5 ? -1 : 1), ph: rnd() * TAU, s: 0.7 + rnd() * 1.1 }));

  function size() {
    dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
  }
  size();
  addEventListener('resize', size);
  section.addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); pointer = [(e.clientX - b.left) * dpr, (e.clientY - b.top) * dpr]; });
  section.addEventListener('pointerleave', () => (pointer = null));

  // ink colour follows the hour: terracotta on morning linen, amber at sunset, candle gold at night
  const STOPS = [[156, 94, 63], [190, 104, 52], [242, 196, 141]];
  const rgb = (n: number) => { const x = Math.min(1, Math.max(0, n)) * 2, i = Math.min(1, Math.floor(x)), f = x - i; return STOPS[i].map((v, j) => Math.round(v + (STOPS[i + 1][j] - v) * f)).join(','); };

  return {
    draw(t: number, n: number) {
      if (!ctx) return;
      const bb = ball.getBoundingClientRect(), cb = canvas.getBoundingClientRect();
      const cx = (bb.left + bb.width / 2 - cb.left) * dpr, cy = (bb.top + bb.height / 2 - cb.top) * dpr;
      const breath = Math.sin((t * TAU) / 9); // one breath every nine seconds
      const R = (bb.width / 2) * dpr * (1 + 0.02 * breath);
      const c = rgb(n), reach = 120 * dpr;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = n > 0.6 ? 'lighter' : 'source-over';
      ctx.lineCap = 'round';

      // rays: hairlines that leave the rim and thin to nothing
      for (const r of rays) {
        const len = r.len * (0.75 + 0.25 * Math.sin(t * 0.4 + r.ph)) + 0.05 * breath;
        const x0 = cx + Math.cos(r.a) * R * 1.1, y0 = cy + Math.sin(r.a) * R * 1.1, x1 = cx + Math.cos(r.a) * R * (1.1 + len), y1 = cy + Math.sin(r.a) * R * (1.1 + len);
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, `rgba(${c},0.34)`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.strokeStyle = g; ctx.lineWidth = r.w * dpr; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }

      // filaments: long strokes that follow the rim and swell as they go
      for (const f of fils) {
        const a0 = f.a + f.v * t;
        for (let ch = 0; ch < CHUNKS; ch++) {
          ctx.beginPath();
          for (let s = 0; s <= STEPS; s++) {
            const u = (ch + s / STEPS) / CHUNKS, ang = a0 + u * f.span;
            const rr = R * (f.r + f.amp * Math.sin(ang * f.k + f.ph + t * 0.45) + f.amp * 0.5 * Math.sin(ang * f.k * 2.3 - t * 0.3 + f.ph * 2));
            let x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr;
            if (pointer) { const dx = x - pointer[0], dy = y - pointer[1], d = Math.hypot(dx, dy); if (d < reach && d > 1) { const push = Math.pow(1 - d / reach, 2) * 34 * dpr; x += (dx / d) * push; y += (dy / d) * push; } }
            s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          const mid = (ch + 0.5) / CHUNKS, taper = Math.sin(Math.PI * mid);
          ctx.strokeStyle = `rgba(${c},${(0.5 * f.o * taper).toFixed(3)})`;
          ctx.lineWidth = f.w * dpr * (0.55 + 0.75 * taper);
          ctx.stroke();
        }
      }

      // glints: points of light riding the ring
      for (const g of glints) {
        const ang = g.a + g.v * t, rr = R * (g.r + 0.02 * Math.sin(t * 0.7 + g.ph)), tw = 0.5 + 0.5 * Math.sin(t * 1.7 + g.ph);
        ctx.fillStyle = `rgba(${c},${(0.2 + 0.6 * tw).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, g.s * dpr * (0.6 + 0.5 * tw), 0, TAU); ctx.fill();
      }
    },
  };
}
