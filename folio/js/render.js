/* Canvas renderer. The editor preview, every thumbnail and every exported
   file are drawn by this one function, so fonts, line breaks, crop, logo
   scale and margins in an export always match what the editor showed. */
(function () {
  const FORMATS = {
    cover: { w: 1080, h: 1350, label: 'Carousel cover', noun: 'carousel', size: '1080 × 1350' },
    story: { w: 1080, h: 1920, label: 'Vertical story', noun: 'story', size: '1080 × 1920' },
    quote: { w: 1080, h: 1080, label: 'Quote card', noun: 'quote card', size: '1080 × 1080' }
  };
  const STORY_SAFE = { top: 250, bottom: 340 };

  const SANS = '"Instrument Sans", "Helvetica Neue", Arial, sans-serif';
  const PAIRINGS = {
    editorial: { name: 'Editorial', note: 'Instrument Serif with Instrument Sans',
      head: { family: '"Instrument Serif", Georgia, serif', weight: 400, lh: 1.0, track: -0.012, scale: 1 },
      body: { family: SANS, weight: 500 } },
    studio: { name: 'Studio', note: 'Instrument Sans throughout',
      head: { family: SANS, weight: 650, lh: 1.04, track: -0.03, scale: 0.84 },
      body: { family: SANS, weight: 450 } },
    poster: { name: 'Poster', note: 'Bricolage Grotesque with Instrument Sans',
      head: { family: '"Bricolage Grotesque", "Arial Narrow", Arial, sans-serif', weight: 760, lh: 0.98, track: -0.03, scale: 0.86 },
      body: { family: SANS, weight: 500 } },
    literary: { name: 'Literary', note: 'Newsreader throughout',
      head: { family: '"Newsreader", Georgia, serif', weight: 500, lh: 1.04, track: -0.02, scale: 0.9 },
      body: { family: '"Newsreader", Georgia, serif', weight: 450 } }
  };
  const FONT_PROBES = ['400 40px "Instrument Serif"', 'italic 400 40px "Instrument Serif"', '500 40px "Instrument Sans"', '650 40px "Instrument Sans"',
    '760 40px "Bricolage Grotesque"', '500 40px "Newsreader"'];
  let fontsReady = null;
  function loadFonts() {
    if (!fontsReady) {
      fontsReady = document.fonts && document.fonts.load
        ? Promise.all(FONT_PROBES.map((f) => document.fonts.load(f).catch(() => null))).then(() => true)
        : Promise.resolve(true);
    }
    return fontsReady;
  }

  /* ── Colour helpers ──────────────────────────────────────────────── */
  function parseHex(hex) {
    if (typeof hex !== 'string') return null;
    let m = hex.trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(m)) m = m.split('').map((c) => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(m)) return null;
    return { r: parseInt(m.slice(0, 2), 16), g: parseInt(m.slice(2, 4), 16), b: parseInt(m.slice(4, 6), 16) };
  }
  const toHex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  function luminance(hex) {
    const c = parseHex(hex) || { r: 0, g: 0, b: 0 };
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  const INK = '#191816', WHITE = '#FFFFFF';
  const onColor = (hex) => (contrast(hex, INK) >= contrast(hex, WHITE) ? INK : WHITE);
  function rgba(hex, a) { const c = parseHex(hex) || { r: 0, g: 0, b: 0 }; return `rgba(${c.r},${c.g},${c.b},${a})`; }
  function mix(a, b, t) {
    const x = parseHex(a) || { r: 0, g: 0, b: 0 }, y = parseHex(b) || { r: 0, g: 0, b: 0 };
    return toHex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
  }

  /* ── Text helpers ────────────────────────────────────────────────── */
  function setFont(ctx, spec, size, italic) {
    ctx.font = `${italic ? 'italic ' : ''}${spec.weight} ${size}px ${spec.family}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${((spec.track || 0) * size).toFixed(2)}px`;
  }
  function breakWord(ctx, word, maxW) {
    const out = []; let cur = '';
    for (const ch of word) {
      if (cur && ctx.measureText(cur + ch).width > maxW) { out.push(cur); cur = ch; } else cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }
  function wrap(ctx, text, maxW) {
    const lines = [];
    String(text).split(/\n/).forEach((para) => {
      const words = para.split(/\s+/).filter(Boolean);
      let line = '';
      words.forEach((w) => {
        const parts = ctx.measureText(w).width > maxW ? breakWord(ctx, w, maxW) : [w];
        parts.forEach((p) => {
          const test = line ? line + ' ' + p : p;
          if (line && ctx.measureText(test).width > maxW) { lines.push(line); line = p; } else line = test;
        });
      });
      lines.push(line);
    });
    return lines;
  }
  /* Largest size at which the text fits the box; never clips. */
  function fit(ctx, text, spec, box, maxSize, minSize, maxLines) {
    let size = maxSize, lines = [];
    for (; size >= minSize; size -= 2) {
      setFont(ctx, spec, size);
      lines = wrap(ctx, text, box.w);
      if (lines.length <= maxLines && lines.length * size * spec.lh <= box.h) break;
    }
    size = Math.max(size, minSize);
    setFont(ctx, spec, size);
    lines = wrap(ctx, text, box.w);
    const fitLines = Math.max(1, Math.floor(box.h / (size * spec.lh)));
    if (lines.length > fitLines) {
      lines = lines.slice(0, fitLines);
      let last = lines[fitLines - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > box.w) last = last.slice(0, -1);
      lines[fitLines - 1] = last.replace(/[\s,.;:]+$/, '') + '…';
    }
    return { size, lines, height: lines.length * size * spec.lh };
  }
  function drawLines(ctx, lines, x, y, size, lh) {
    ctx.textBaseline = 'alphabetic';
    lines.forEach((l, i) => ctx.fillText(l, x, y + size * 0.84 + i * size * lh));
  }
  function spaced(ctx, text, x, y, size, weight, color, track) {
    ctx.font = `${weight} ${size}px ${SANS}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${track}px`;
    ctx.fillStyle = color; ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
    const w = ctx.measureText(text).width;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    return w;
  }
  function ellipsize(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t.trimEnd() + '…';
  }
  /** Up to two lines: long names wrap before they are ever shortened. */
  function twoLines(ctx, text, maxW) {
    const l = wrap(ctx, text, maxW);
    return l.length <= 2 ? l : [l[0], ellipsize(ctx, l.slice(1).join(' '), maxW)];
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ── Photo with focal-point crop ─────────────────────────────────── */
  function photoRect(img, w, h, crop) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const zoom = Math.max(1, Math.min(3, (crop && crop.zoom) || 1));
    const s = Math.max(w / iw, h / ih) * zoom;
    const sw = w / s, sh = h / s;
    const fx = crop && crop.x != null ? crop.x : 0.5, fy = crop && crop.y != null ? crop.y : 0.5;
    const sx = Math.max(0, Math.min(iw - sw, fx * iw - sw / 2));
    const sy = Math.max(0, Math.min(ih - sh, fy * ih - sh / 2));
    return { sx, sy, sw, sh, iw, ih };
  }
  function drawPhoto(ctx, img, x, y, w, h, crop) {
    const r = photoRect(img, w, h, crop);
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, x, y, w, h);
    return r;
  }

  /* ── Public details line ─────────────────────────────────────────── */
  function detailLine(look, dateLabel) {
    const s = look.show || {};
    const parts = [];
    if (s.byline !== false && look.byline) parts.push(look.byline);
    if (s.website && look.website) parts.push(look.website);
    if (s.handles && look.handles) parts.push(look.handles);
    if (s.email && look.email) parts.push(look.email);
    if (s.phone && look.phone) parts.push(look.phone);
    if (dateLabel) parts.push(dateLabel);
    return parts.join('  ·  ');
  }

  /* ── Logo ────────────────────────────────────────────────────────── */
  function logoBox(look, logoImg, W, H, safe) {
    if (!logoImg) return null;
    const L = look.logo || {};
    const iw = logoImg.naturalWidth || logoImg.width, ih = logoImg.naturalHeight || logoImg.height;
    if (!iw || !ih) return null;
    const scale = Math.max(0.5, Math.min(2, L.scale || 1));
    const maxW = W * 0.3 * scale, maxH = W * 0.105 * scale;
    const k = Math.min(maxW / iw, maxH / ih);
    const w = iw * k, h = ih * k; // proportions always preserved
    const m = Math.max(24, Math.min(160, L.margin == null ? 64 : L.margin));
    const pos = L.pos || 'tl';
    const x = pos[1] === 'l' ? m : W - m - w;
    const y = pos[0] === 't' ? m + (safe ? safe.top : 0) : H - m - h - (safe ? safe.bottom : 0);
    return { x, y, w, h, pos, m };
  }
  function regionLum(ctx, x, y, w, h, scale) {
    try {
      const d = ctx.getImageData(Math.max(0, Math.floor(x * scale)), Math.max(0, Math.floor(y * scale)), Math.max(1, Math.floor(w * scale)), Math.max(1, Math.floor(h * scale))).data;
      let sum = 0, n = 0;
      const step = Math.max(4, Math.floor(d.length / 4 / 600) * 4);
      for (let i = 0; i < d.length; i += step) { sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++; }
      return n ? sum / n : 0.5;
    } catch (e) { return 0.5; }
  }
  function drawLogo(ctx, look, logoImg, logoLum, box, scale) {
    if (!box || !logoImg) return { low: false };
    const L = look.logo || {};
    const bg = regionLum(ctx, box.x, box.y, box.w, box.h, scale);
    const lum = logoLum == null ? 0.5 : logoLum;
    const low = Math.abs(bg - lum) < 0.28 && !L.plate;
    if (L.plate) {
      const pad = Math.max(14, box.h * 0.22);
      ctx.fillStyle = lum > 0.55 ? 'rgba(25,24,22,0.86)' : 'rgba(255,255,255,0.94)';
      roundRect(ctx, box.x - pad, box.y - pad, box.w + pad * 2, box.h + pad * 2, 6);
      ctx.fill();
    }
    ctx.drawImage(logoImg, box.x, box.y, box.w, box.h);
    return { low, bgLum: bg, logoLum: lum };
  }

  const sizeMul = (p) => ({ s: 0.82, m: 1, l: 1.14 }[p.size || 'm'] || 1);

  /* ── Carousel cover · 1080 × 1350 ────────────────────────────────── */
  function drawCover(ctx, p, R) {
    const W = 1080, H = 1350, pad = 76, look = p.look, pr = PAIRINGS[look.pairing] || PAIRINGS.editorial;
    const c = look.colors, accent = c.accent, hasPhoto = !!R.photo;
    let fg = WHITE;
    if (hasPhoto) {
      R.info.photo = drawPhoto(ctx, R.photo, 0, 0, W, H, p.crop);
    } else {
      ctx.fillStyle = c.text; ctx.fillRect(0, 0, W, H);
      fg = onColor(c.text);
    }
    const pos = p.textPos || 'bottom';
    if (hasPhoto) {
      let g;
      if (pos === 'bottom') { g = ctx.createLinearGradient(0, H * 0.34, 0, H); g.addColorStop(0, 'rgba(12,10,8,0)'); g.addColorStop(0.55, 'rgba(12,10,8,0.58)'); g.addColorStop(1, 'rgba(12,10,8,0.86)'); }
      else if (pos === 'top') { g = ctx.createLinearGradient(0, H * 0.66, 0, 0); g.addColorStop(0, 'rgba(12,10,8,0)'); g.addColorStop(0.55, 'rgba(12,10,8,0.58)'); g.addColorStop(1, 'rgba(12,10,8,0.86)'); }
      else { g = 'rgba(12,10,8,0.46)'; }
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // The logo's corner is protected: text never enters it.
    const lb = logoBox(look, R.logo, W, H, null);
    const logoRes = drawLogo(ctx, look, R.logo, R.logoLum, lb, R.scale);
    const reserveTop = lb && lb.pos[0] === 't' ? lb.y + lb.h + 44 : pad;
    const reserveBottom = lb && lb.pos[0] === 'b' ? H - lb.y + 40 : pad;

    const detail = detailLine(look, R.dateLabel);
    const kicker = (p.kicker || '').trim().toUpperCase();
    const title = (p.title || '').trim() || 'Your title';
    const kickH = kicker ? 54 + 34 : 0;
    const box = { w: W - pad * 2, h: 0 };
    ctx.font = `${pr.body.weight} 28px ${pr.body.family}`;
    const dl = detail ? twoLines(ctx, detail, box.w) : [];
    const detailH = detail ? 34 + 44 + (dl.length - 1) * 38 : 0;
    const avail = H - reserveTop - reserveBottom - kickH - detailH;
    box.h = Math.min(avail, 640);
    const f = fit(ctx, title, pr.head, box, Math.round(156 * pr.head.scale * sizeMul(p)), 60, 5);
    const blockH = kickH + f.height + detailH;
    let y = pos === 'bottom' ? H - reserveBottom - blockH : pos === 'top' ? reserveTop : Math.max(reserveTop, (H - blockH) / 2);

    if (kicker) {
      ctx.font = `650 25px ${SANS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '3.2px';
      const tw = Math.min(ctx.measureText(kicker).width, box.w - 52);
      ctx.fillStyle = accent; roundRect(ctx, pad, y, tw + 52, 54, 27); ctx.fill();
      ctx.fillStyle = onColor(accent); ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, kicker, box.w - 52), pad + 26, y + 36);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      y += kickH;
    }
    ctx.fillStyle = (p.title || '').trim() ? fg : rgba(fg, 0.55);
    setFont(ctx, pr.head, f.size);
    drawLines(ctx, f.lines, pad, y, f.size, pr.head.lh);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    y += f.height;
    if (detail) {
      y += 30;
      ctx.fillStyle = accent; ctx.fillRect(pad, y, 96, 6);
      ctx.fillStyle = rgba(fg, 0.3); ctx.fillRect(pad + 96, y + 2, box.w - 96, 2);
      ctx.font = `${pr.body.weight} 28px ${pr.body.family}`; ctx.fillStyle = rgba(fg, 0.94);
      dl.forEach((t, i) => ctx.fillText(t, pad, y + 46 + i * 38));
    }
    return logoRes;
  }

  /* ── Vertical story · 1080 × 1920 ────────────────────────────────── */
  function drawStory(ctx, p, R) {
    const W = 1080, H = 1920, pad = 84, look = p.look, pr = PAIRINGS[look.pairing] || PAIRINGS.editorial;
    const c = look.colors, accent = c.accent, hasPhoto = !!R.photo;
    const layout = p.textPos || 'bottom';
    const detail = detailLine(look, R.dateLabel);
    const kicker = (p.kicker || '').trim().toUpperCase();
    const title = (p.title || '').trim() || 'Your title';
    let logoRes = { low: false };
    const lb = logoBox(look, R.logo, W, H, STORY_SAFE);

    const textBlock = (x, top, bottom, fg, kickColor, vcenter) => {
      ctx.font = `${pr.body.weight} 28px ${pr.body.family}`;
      const dl = detail ? twoLines(ctx, detail, W - pad * 2) : [];
      const kickH = kicker ? 62 : 0, detailH = detail ? 78 + (dl.length - 1) * 38 : 0;
      const box = { w: W - pad * 2, h: bottom - top - kickH - detailH };
      const f = fit(ctx, title, pr.head, box, Math.round(128 * pr.head.scale * sizeMul(p)), 54, 5);
      const blockH = kickH + f.height + detailH;
      let y = vcenter ? top + Math.max(0, (bottom - top - blockH) / 2) : top;
      if (kicker) {
        ctx.fillStyle = accent; ctx.fillRect(x, y + 10, 44, 8);
        ctx.font = `650 26px ${SANS}`;
        const kt = ellipsize(ctx, kicker, box.w - 70);
        spaced(ctx, kt, x + 62, y + 28, 26, 650, kickColor, 3.4);
        y += kickH;
      }
      ctx.fillStyle = (p.title || '').trim() ? fg : rgba(fg, 0.5);
      setFont(ctx, pr.head, f.size);
      drawLines(ctx, f.lines, x, y, f.size, pr.head.lh);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      y += f.height;
      if (detail) {
        ctx.fillStyle = rgba(fg, 0.28); ctx.fillRect(x, y + 28, box.w, 2);
        ctx.font = `${pr.body.weight} 28px ${pr.body.family}`; ctx.fillStyle = rgba(fg, 0.9);
        dl.forEach((t, i) => ctx.fillText(t, x, y + 72 + i * 38));
      }
    };
    const placeholder = (x, y, w, h) => { ctx.fillStyle = mix(c.background, c.text, 0.12); ctx.fillRect(x, y, w, h); };

    if (layout === 'overlay') {
      if (hasPhoto) { R.info.photo = drawPhoto(ctx, R.photo, 0, 0, W, H, p.crop); ctx.fillStyle = 'rgba(12,10,8,0.44)'; ctx.fillRect(0, 0, W, H); }
      else { ctx.fillStyle = c.text; ctx.fillRect(0, 0, W, H); }
      logoRes = drawLogo(ctx, look, R.logo, R.logoLum, lb, R.scale);
      const fg = hasPhoto ? WHITE : onColor(c.text);
      textBlock(pad, STORY_SAFE.top + 220, H - STORY_SAFE.bottom - 120, fg, fg, true);
    } else {
      const split = layout === 'top' ? 860 : 1060;
      const py = layout === 'top' ? split : 0, ph = layout === 'top' ? H - split : split;
      const panelY = layout === 'top' ? 0 : split, panelH = layout === 'top' ? split : H - split;
      ctx.fillStyle = c.background; ctx.fillRect(0, panelY, W, panelH);
      if (hasPhoto) R.info.photo = drawPhoto(ctx, R.photo, 0, py, W, ph, p.crop); else placeholder(0, py, W, ph);
      ctx.fillStyle = accent; ctx.fillRect(0, layout === 'top' ? split - 10 : split, W, 10);
      logoRes = drawLogo(ctx, look, R.logo, R.logoLum, lb, R.scale);
      const fg = c.text;
      const kc = contrast(accent, c.background) >= 3 ? accent : fg;
      // Text stays inside the story safe area and clear of the logo corner.
      let top = layout === 'top' ? STORY_SAFE.top + 30 : split + 64;
      let bottom = layout === 'top' ? split - 60 : H - STORY_SAFE.bottom - 20;
      if (lb) {
        if (lb.pos[0] === 't' && layout === 'top') top = Math.max(top, lb.y + lb.h + 40);
        if (lb.pos[0] === 'b' && layout !== 'top') bottom = Math.min(bottom, lb.y - 36);
      }
      textBlock(pad, top, bottom, fg, kc, false);
    }
    if (R.guides) {
      ctx.save();
      const band = (y, h, label, ly) => {
        ctx.fillStyle = 'rgba(33,69,216,0.16)'; ctx.fillRect(0, y, W, h);
        ctx.strokeStyle = 'rgba(33,69,216,0.95)'; ctx.lineWidth = 3; ctx.setLineDash([18, 12]);
        ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(W, ly); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `600 26px ${SANS}`; const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(33,69,216,0.95)'; roundRect(ctx, W / 2 - tw / 2 - 20, y + h / 2 - 26, tw + 40, 52, 8); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'; ctx.fillText(label, W / 2 - tw / 2, y + h / 2 + 9);
      };
      band(0, STORY_SAFE.top, 'Keep clear · guide only, not exported', STORY_SAFE.top);
      band(H - STORY_SAFE.bottom, STORY_SAFE.bottom, 'Keep clear · guide only, not exported', H - STORY_SAFE.bottom);
      ctx.restore();
    }
    return logoRes;
  }

  /* ── Quote or insight card · 1080 × 1080 ─────────────────────────── */
  function drawQuote(ctx, p, R) {
    const W = 1080, H = 1080, pad = 92, look = p.look, pr = PAIRINGS[look.pairing] || PAIRINGS.editorial;
    const c = look.colors, style = p.style || 'paper';
    const bg = style === 'ink' ? c.text : style === 'accent' ? c.accent : c.background;
    let fg = style === 'ink' ? c.background : style === 'accent' ? onColor(c.accent) : c.text;
    if (contrast(fg, bg) < 4.5) fg = onColor(bg);
    let mark = style === 'accent' ? rgba(fg, 0.34) : c.accent;
    if (style !== 'accent' && contrast(c.accent, bg) < 1.6) mark = rgba(fg, 0.4);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = style === 'accent' ? rgba(fg, 0.5) : c.accent; ctx.fillRect(0, 0, W, 14);

    const lb = logoBox(look, R.logo, W, H, null);
    const logoRes = drawLogo(ctx, look, R.logo, R.logoLum, lb, R.scale);

    const serif = PAIRINGS.editorial.head.family;
    ctx.font = `400 360px ${serif}`; ctx.fillStyle = mark; ctx.textBaseline = 'alphabetic';
    const markTop = lb && lb.pos === 'tl' ? lb.y + lb.h + 34 : 70;
    ctx.fillText('“', pad - 22, markTop + 290);

    const quote = (p.quote || '').trim();
    const attrib = (p.attribution || '').trim() || look.byline || '';
    const sub = [look.show && look.show.website && look.website, look.show && look.show.handles && look.handles,
      look.show && look.show.email && look.email, look.show && look.show.phone && look.phone, R.dateLabel].filter(Boolean).join('  ·  ');
    const top = markTop + 190;
    const footW = lb && lb.pos === 'br' ? lb.x - pad - 30 : W - pad * 2;
    ctx.font = `650 31px ${SANS}`;
    const al = attrib ? twoLines(ctx, attrib, footW) : [];
    const footH = (attrib ? 52 + (al.length - 1) * 40 : 0) + (sub ? 40 : 0) + 56;
    const bottomLimit = (lb && lb.pos[0] === 'b' ? lb.y - 30 : H - pad) - footH;
    const box = { w: W - pad * 2, h: Math.max(160, bottomLimit - top) };
    const text = quote || 'Your words go here.';
    const f = fit(ctx, text, pr.head, box, Math.round(108 * pr.head.scale * sizeMul(p)), 40, 9);
    ctx.fillStyle = quote ? fg : rgba(fg, 0.38);
    setFont(ctx, pr.head, f.size);
    drawLines(ctx, f.lines, pad, top, f.size, pr.head.lh);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    let y = top + f.height + 40;
    ctx.fillStyle = style === 'accent' ? fg : c.accent; ctx.fillRect(pad, y, 110, 6);
    y += 54;
    const maxTextW = lb && lb.pos === 'br' ? lb.x - pad - 30 : box.w;
    if (attrib) { ctx.font = `650 31px ${SANS}`; ctx.fillStyle = fg; al.forEach((t) => { ctx.fillText(t, pad, y); y += 40; }); y += 2; }
    if (sub) { ctx.font = `${pr.body.weight} 26px ${pr.body.family}`; ctx.fillStyle = rgba(fg, 0.78); ctx.fillText(ellipsize(ctx, sub, maxTextW), pad, y); }
    return logoRes;
  }

  /**
   * Draw a piece. opts: { photo, logo, logoLum, scale, guides, dateLabel }
   * Returns info used by the editor (photo metrics, logo legibility).
   */
  function draw(canvas, piece, opts) {
    const F = FORMATS[piece.format] || FORMATS.cover;
    const scale = (opts && opts.scale) || 1;
    const w = Math.round(F.w * scale), h = Math.round(F.h * scale);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, F.w, F.h);
    ctx.imageSmoothingQuality = 'high';
    const R = Object.assign({ scale, info: {} }, opts || {});
    const fn = piece.format === 'story' ? drawStory : piece.format === 'quote' ? drawQuote : drawCover;
    const logoRes = fn(ctx, piece, R) || {};
    return Object.assign(R.info, { logoLow: !!logoRes.low, bgLum: logoRes.bgLum, format: F });
  }

  /* ── Brand reference sheet ───────────────────────────────────────── */
  function drawBrandSheet(canvas, brand, imgs, meta) {
    const W = 1600, pad = 110;
    const pr = PAIRINGS[brand.pairing] || PAIRINGS.editorial;
    const colors = brand.colors || [];
    const rowsOfColors = Math.ceil(colors.length / 4) || 1;
    const logos = [['Primary logo', imgs.primary], ['Alternate logo', imgs.alternate], ['Icon', imgs.icon]].filter((l) => l[1]);
    const details = meta.details || [];
    const voice = [['Tone', brand.voice && brand.voice.tone], ['Preferred phrases', brand.voice && brand.voice.phrases], ['Example copy', brand.voice && brand.voice.example]].filter((v) => v[1]);
    const measure = document.createElement('canvas').getContext('2d');
    const voiceLines = voice.map(([k, v]) => { measure.font = `450 30px ${SANS}`; return [k, wrap(measure, v, W - pad * 2 - 320).slice(0, 6)]; });
    const H = 420 + (logos.length ? 470 : 150) + 120 + rowsOfColors * 420 + 600 + (voiceLines.length ? 110 + voiceLines.reduce((n, v) => n + v[1].length * 44 + 36, 0) : 0) + (details.length ? 130 + details.length * 52 : 0) + 170;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FBF9F5'; ctx.fillRect(0, 0, W, H);
    const ink = '#191816', muted = '#66625A', rule = '#D9D5CD';
    const label = (t, y) => { spaced(ctx, t.toUpperCase(), pad, y, 22, 650, muted, 3); ctx.fillStyle = rule; ctx.fillRect(pad, y + 22, W - pad * 2, 2); };

    spaced(ctx, 'BRAND REFERENCE SHEET', pad, 140, 22, 650, muted, 3);
    ctx.fillStyle = ink;
    const sheetName = brand.studioName || brand.byline || 'Untitled studio';
    let nameSize = 124;
    do { ctx.font = `400 ${nameSize}px "Instrument Serif", Georgia, serif`; nameSize -= 4; } while (ctx.measureText(sheetName).width > W - pad * 2 && nameSize > 52);
    ctx.fillText(ellipsize(ctx, sheetName, W - pad * 2), pad, 280);
    ctx.font = `450 34px ${SANS}`; ctx.fillStyle = muted;
    ctx.fillText(ellipsize(ctx, brand.tagline || '', W - pad * 2), pad, 340);
    let y = 420;

    label('Logos', y); y += 70;
    if (logos.length) {
      const tiles = [['On light', '#FFFFFF', false], ['On dark', '#191816', false], ['On a photograph', null, true]];
      const tw = (W - pad * 2 - 2 * 30) / 3, th = 300;
      tiles.forEach(([name, bg, photo], i) => {
        const x = pad + i * (tw + 30);
        if (photo && imgs.photo) drawPhoto(ctx, imgs.photo, x, y, tw, th, { x: 0.5, y: 0.4, zoom: 1 });
        else { ctx.fillStyle = bg || '#4A3326'; ctx.fillRect(x, y, tw, th); }
        ctx.strokeStyle = rule; ctx.lineWidth = 2; ctx.strokeRect(x, y, tw, th);
        const useAlt = i > 0 && imgs.alternate ? imgs.alternate : imgs.primary || logos[0][1];
        const iw = useAlt.naturalWidth || useAlt.width, ih = useAlt.naturalHeight || useAlt.height;
        const k = Math.min((tw - 120) / iw, (th - 120) / ih);
        ctx.drawImage(useAlt, x + (tw - iw * k) / 2, y + (th - ih * k) / 2, iw * k, ih * k);
        ctx.font = `500 24px ${SANS}`; ctx.fillStyle = muted;
        ctx.fillText(name + (i > 0 && imgs.alternate ? ' · alternate' : ''), x, y + th + 38);
      });
      y += 400;
    } else {
      ctx.font = `450 30px ${SANS}`; ctx.fillStyle = muted; ctx.fillText('No logo added yet.', pad, y + 20); y += 80;
    }

    y += 50; label('Colors', y); y += 70;
    const cw = (W - pad * 2 - 3 * 30) / 4;
    colors.forEach((c, i) => {
      const x = pad + (i % 4) * (cw + 30), cy = y + Math.floor(i / 4) * 420;
      const hex = parseHex(c.hex) ? c.hex.toUpperCase() : null;
      if (hex) { ctx.fillStyle = hex; ctx.fillRect(x, cy, cw, 170); }
      else {
        ctx.fillStyle = '#F1EEE7'; ctx.fillRect(x, cy, cw, 170);
        ctx.save(); ctx.beginPath(); ctx.rect(x, cy, cw, 170); ctx.clip(); ctx.strokeStyle = rule; ctx.lineWidth = 2;
        for (let k = -170; k < cw; k += 22) { ctx.beginPath(); ctx.moveTo(x + k, cy + 170); ctx.lineTo(x + k + 170, cy); ctx.stroke(); }
        ctx.restore();
      }
      ctx.strokeStyle = rule; ctx.lineWidth = 2; ctx.strokeRect(x, cy, cw, 170);
      ctx.fillStyle = ink; ctx.font = `650 30px ${SANS}`; ctx.fillText(ellipsize(ctx, c.name || 'Unnamed', cw), x, cy + 218);
      ctx.font = `500 22px ${SANS}`; ctx.fillStyle = muted; ctx.fillText((c.role ? c.role[0].toUpperCase() + c.role.slice(1) : 'No role'), x, cy + 250);
      ctx.font = `500 25px ${SANS}`; ctx.fillStyle = ink;
      const rgb = hex ? parseHex(hex) : null;
      ctx.fillText(ellipsize(ctx, c.pantone ? c.pantone : 'Pantone: not set', cw), x, cy + 296);
      ctx.fillStyle = hex ? ink : muted;
      ctx.fillText(hex ? `Screen  ${hex}` : 'Screen color: not set', x, cy + 332);
      if (rgb) ctx.fillText(`RGB  ${rgb.r}, ${rgb.g}, ${rgb.b}`, x, cy + 368);
    });
    y += rowsOfColors * 420 + 40;

    label('Typography', y); y += 80;
    ctx.fillStyle = muted; ctx.font = `500 24px ${SANS}`; ctx.fillText(`${pr.name} pairing · ${pr.note}`, pad, y);
    y += 40; ctx.fillStyle = ink; setFont(ctx, pr.head, Math.round(120 * pr.head.scale));
    ctx.fillText(ellipsize(ctx, meta.specimen || 'After the light', W - pad * 2), pad, y + 110);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    y += 170; ctx.font = `${pr.body.weight} 32px ${pr.body.family}`; ctx.fillStyle = ink;
    wrap(ctx, 'Headlines are set in the display face; captions, bylines and details use the body face. ABCDEFGHIJKLM abcdefghijklm 0123456789', W - pad * 2 - 200).slice(0, 3)
      .forEach((l, i) => ctx.fillText(l, pad, y + 40 + i * 46));
    y += 270;

    if (voiceLines.length) {
      label('Voice', y); y += 76;
      voiceLines.forEach(([k, lines]) => {
        ctx.font = `650 26px ${SANS}`; ctx.fillStyle = muted; ctx.fillText(k, pad, y + 6);
        ctx.font = `450 30px ${SANS}`; ctx.fillStyle = ink;
        lines.forEach((l, i) => ctx.fillText(l, pad + 320, y + 6 + i * 44));
        y += lines.length * 44 + 36;
      });
      y += 34;
    }
    if (details.length) {
      label('Public details', y); y += 82;
      details.forEach(([k, v]) => {
        ctx.font = `650 26px ${SANS}`; ctx.fillStyle = muted; ctx.fillText(k, pad, y);
        ctx.font = `450 30px ${SANS}`; ctx.fillStyle = ink; ctx.fillText(ellipsize(ctx, v, W - pad * 2 - 320), pad + 320, y);
        y += 52;
      });
      y += 48;
    }
    ctx.fillStyle = rule; ctx.fillRect(pad, H - 120, W - pad * 2, 2);
    ctx.font = `500 22px ${SANS}`; ctx.fillStyle = muted;
    ctx.fillText(meta.footer || '', pad, H - 70);
    return { w: W, h: H };
  }

  window.FolioRender = { FORMATS, PAIRINGS, STORY_SAFE, loadFonts, draw, drawBrandSheet, photoRect, parseHex, toHex, luminance, contrast, onColor, mix };
})();
