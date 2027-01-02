/* The sample studio: a fictional lighting brand and its "After the Light"
   campaign. It lives in memory only and never touches the buyer's studio. */
(function () {
  const F = window.Folio, { h, uid, today, addDays, Assets } = F;
  const R = window.FolioRender;

  const PHOTOS = {
    's:atl': { url: 'assets/sample/after-the-light.jpg', w: 1600, h: 2000, name: 'after-the-light.jpg' },
    's:blue': { url: 'assets/sample/blue-hour.jpg', w: 1600, h: 2000, name: 'blue-hour.jpg' },
    's:three': { url: 'assets/sample/three-pendants.jpg', w: 2100, h: 1400, name: 'three-pendants.jpg' }
  };
  Object.keys(PHOTOS).forEach((id) => Assets.sample.set(id, Object.assign({ id, kind: 'photo', lum: null }, PHOTOS[id])));

  async function makeLogo(color) {
    await R.loadFonts();
    const c = document.createElement('canvas'); c.width = 900; c.height = 220;
    const x = c.getContext('2d');
    x.fillStyle = color; x.strokeStyle = color; x.lineWidth = 9;
    x.beginPath(); x.arc(110, 132, 70, Math.PI, 0); x.stroke();
    x.fillRect(22, 150, 176, 9);
    x.beginPath(); x.arc(110, 132, 26, 0, Math.PI * 2); x.fill();
    x.font = '400 150px "Instrument Serif", Georgia, serif'; x.textBaseline = 'alphabetic';
    x.fillText('Halden', 250, 168);
    const blob = await F.canvasBlob(c, 'image/png');
    return blob;
  }

  async function build() {
    if (!Assets.sample.has('s:logo-dark')) {
      const dark = await makeLogo('#1B1A17'), light = await makeLogo('#F6EFE3');
      Assets.sample.set('s:logo-dark', { id: 's:logo-dark', blob: dark, w: 900, h: 220, kind: 'logo', lum: 0.01, name: 'halden-dark.png' });
      Assets.sample.set('s:logo-light', { id: 's:logo-light', blob: light, w: 900, h: 220, kind: 'logo', lum: 0.87, name: 'halden-light.png' });
    }
    const ws = F.newWorkspace();
    ws.profile.preferredName = '';
    ws.onboarding = { stage: 'done', step: 4, mode: 'explore', voice: false, done: true, project: 'week' };
    Object.assign(ws.brand, {
      studioName: 'Halden Light', byline: 'Halden Light', tagline: 'Lamps for the hour after sunset', website: 'haldenlight.example',
      handles: '@haldenlight', email: 'studio@haldenlight.example', phone: '',
      bio: 'Halden Light makes small-batch lamps in brass, linen and hand-blown glass.',
      introScript: 'Hi, I’m from Halden Light. We make lamps for the hour after sunset, when a room needs less light, not more.',
      businessIntro: 'Halden Light is a two-person lighting studio. Every lamp is assembled to order and ships with a spare shade ring.',
      show: { byline: true, website: true, handles: false, email: false, phone: false },
      logos: { primary: 's:logo-dark', alternate: 's:logo-light', icon: null },
      logo: { pos: 'tl', scale: 1, margin: 64, variant: 'alternate', plate: false },
      colors: [
        { id: uid(), name: 'Lamp Amber', hex: '#D98B3A', pantone: 'PANTONE 7412 C', role: 'primary' },
        { id: uid(), name: 'Plaster', hex: '#EFE7DA', pantone: '', role: 'background' },
        { id: uid(), name: 'Soot', hex: '#1B1A17', pantone: 'PANTONE Black 7 C', role: 'text' },
        { id: uid(), name: 'Dusk Blue', hex: '#2F4466', pantone: '', role: '' }
      ],
      pairing: 'editorial',
      voice: { tone: 'Quiet, exact, a little dry.', phrases: 'the hour after sunset; less light, not more', example: 'Switch it on at four. Notice the room slow down.' }
    });
    const t = today(), look = () => F.snapLook(ws.brand);
    const paper = () => { const l = look(); l.logo.variant = 'primary'; l.logo.pos = 'br'; return l; };
    const P = (o) => Object.assign({ id: uid(), sample: true, kicker: '', caption: '', quote: '', attribution: '', photo: null, crop: { x: 0.5, y: 0.5, zoom: 1 }, textPos: 'bottom', size: 'm', style: 'paper', layout: 'classic', sub: '', slides: [], items: [],
      showDate: false, pinned: false, exportedAt: null, publishedAt: null, look: look(), createdAt: Date.now(), updatedAt: Date.now() }, o);
    const a = uid(), b = uid(), c = uid();
    ws.pieces = [
      P({ setId: a, format: 'cover', title: 'After the Light', kicker: 'New collection', photo: 's:atl', crop: { x: 0.52, y: 0.42, zoom: 1 }, date: addDays(t, 1), caption: '' }),
      P({ setId: a, format: 'story', title: 'The four o’clock lamp', kicker: 'After the Light', photo: 's:blue', crop: { x: 0.62, y: 0.52, zoom: 1.25 }, date: addDays(t, 2),
        caption: 'Blue hour through the window, amber on the sideboard. The Linen No. 2 is back in stock this Friday.' }),
      P({ setId: a, format: 'quote', title: 'After the Light', quote: 'Light is the first material we work with. Everything else is a shade.', attribution: 'Ines Halden, founder', date: addDays(t, 4), look: paper(),
        caption: 'A line from the workshop wall. It has been there longer than the workbench.' }),
      P({ setId: b, format: 'cover', title: 'Three pendants, one mood', kicker: 'Studio notes', photo: 's:three', crop: { x: 0.5, y: 0.5, zoom: 1 }, date: t, exportedAt: Date.now() - 36e5,
        caption: 'Hang them at three heights. The lowest one does the talking.' }),
      P({ setId: c, format: 'story', title: 'Brass, slowly', kicker: 'Workshop', photo: 's:atl', crop: { x: 0.56, y: 0.36, zoom: 1.9 }, textPos: 'overlay', date: addDays(t, -1), exportedAt: Date.now() - 9e7, publishedAt: Date.now() - 8e7,
        caption: 'Unlacquered brass darkens where you touch it. That is the point.' })
    ];
    ws.ideas = [
      { id: uid(), title: 'How the linen shades are stitched', note: 'Film the pleating jig. Ten seconds, no music.', photo: null, createdAt: Date.now() - 4e6 },
      { id: uid(), title: 'Customer rooms at dusk', note: 'Ask three customers for a photo at 4 p.m.', photo: 's:blue', createdAt: Date.now() - 2e6 }
    ];
    return ws;
  }

  /* A neutral piece used to preview a buyer's kit before they have work of their own. */
  function previewPiece(look, o) {
    return Object.assign({ id: 'preview', setId: 'preview', format: 'cover', sample: true, title: 'After the Light', kicker: 'Sample', caption: '', quote: 'Light is the first material we work with.', attribution: '',
      photo: 's:atl', crop: { x: 0.52, y: 0.42, zoom: 1 }, textPos: 'bottom', size: 'm', style: 'paper', layout: 'classic', sub: '', slides: [], items: [], showDate: false, date: null, look }, o || {});
  }

  F.Sample = { build, previewPiece };
})();
