const { open, pick, settle, SH } = require('./lib');
const out = [];
const rec = (id, ok, note) => { out.push({ id, ok, note }); console.log((ok ? 'PASS ' : 'FAIL ') + id + ' — ' + note); };
async function studio(page) {
  await page.fill('#pref-name', 'Mari'); await page.click('button[type=submit]'); await page.click('#intro-read');
  await page.fill('#setup-byline', 'Marigold & Rye'); await page.click('#step-continue'); await pick(page, '#setup-logo', 'logo-white.png'); await settle(page, 400); await page.click('#step-continue');
  await page.fill('#setup-hex', '#C2553A'); await page.click('#step-continue'); await page.click('#setup-project li:nth-child(1) button');
  await pick(page, '#setup-photo', 'photo.jpg'); await page.fill('#setup-title', 'Five cups, one shelf'); await settle(page, 300); await page.click('#preview-my-week'); await page.waitForSelector('.ed-canvas'); await settle(page, 600);
}
(async () => {
  // keyboard on first screens
  let { browser, page, errors } = await open();
  const seq = []; for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); seq.push(await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return (e.id || e.textContent.trim().slice(0, 20)) + '|' + cs.outlineStyle + ' ' + cs.outlineWidth; })); }
  rec('kbd.name', seq.some((s) => s.startsWith('pref-name')) && seq.some((s) => s.startsWith('Continue')) && seq.some((s) => s.startsWith('Skip|')) && seq.filter((s) => /solid [2-9]px/.test(s)).length >= 3, 'tab order: ' + seq.join(' → '));
  await page.focus('#pref-name'); await page.keyboard.type('Mari'); await page.keyboard.press('Enter'); await page.waitForSelector('#intro-spoken');
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); const f2 = await page.evaluate(() => document.activeElement.id); await page.keyboard.press('Enter'); await page.waitForSelector('#setup-byline').catch(() => {});
  rec('kbd.welcome', !!(await page.$('#setup-byline')), `Enter on focused choice (#${f2}) starts setup`);
  await browser.close();
  for (const [w, hh] of [[390, 844], [360, 740]]) {
    ({ browser, page, errors } = await open({ ctx: { viewport: { width: w, height: hh }, isMobile: true, hasTouch: true } }));
    await studio(page); await page.evaluate(() => Folio.go('desk')); await page.waitForSelector('#desk-action'); await settle(page, 600);
    const m = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const tb = r('#tabbar'); return { piece: r('.feature canvas, .desk canvas').top, title: r('#desk-piece-title').bottom, remaining: r('#desk-remaining').bottom, action: r('#desk-action').bottom, tabTop: tb.top, minTarget: Math.min(...[...document.querySelectorAll('#tabbar a, #desk-action')].map((e) => e.getBoundingClientRect().height)) }; });
    rec(`mobile.first-viewport.${w}`, m.piece >= 0 && m.action <= m.tabTop && m.title <= m.tabTop && m.remaining <= m.tabTop, `piece top ${Math.round(m.piece)}, title/remaining/action bottoms ${Math.round(m.title)}/${Math.round(m.remaining)}/${Math.round(m.action)} above tab bar at ${Math.round(m.tabTop)}; smallest target ${Math.round(m.minTarget)}px`);
    // large text
    await page.evaluate(() => (document.documentElement.style.fontSize = '150%')); await settle(page, 500);
    for (const r of ['desk', 'week', 'brand', 'help']) { await page.evaluate((x) => Folio.go(x), r); await settle(page, 400); const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); rec(`largetext.${w}.${r}`, ov <= 0, `150% text: horizontal overflow ${ov}px`); if (r === 'desk') await page.screenshot({ path: SH + `lt-${w}-desk.png` }); }
    await page.evaluate(() => { const id = Folio.W().pieces[0].id; Folio.go('edit', { id }); }); await settle(page, 500);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); rec(`largetext.${w}.editor`, ov <= 0, `150% text in editor: overflow ${ov}px`);
    await page.screenshot({ path: SH + `lt-${w}-editor.png` });
    await browser.close();
  }
  // reduced motion + tablet
  ({ browser, page, errors } = await open({ ctx: { viewport: { width: 820, height: 1180 }, reducedMotion: 'reduce' } }));
  await studio(page);
  const dur = await page.evaluate(() => Math.max(...[...document.querySelectorAll('*')].map((e) => { const cs = getComputedStyle(e); return Math.max(parseFloat(cs.transitionDuration) || 0, parseFloat(cs.animationDuration) || 0); })));
  rec('motion.reduced', dur <= 0.01, `longest transition/animation with prefers-reduced-motion: ${dur}s`);
  await page.evaluate(() => Folio.go('desk')); await settle(page, 600); await page.screenshot({ path: SH + 'tablet-desk.png' });
  rec('tablet.overflow', (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'no overflow at 820px');
  // contrast of core tokens
  const c = await page.evaluate(() => { const R = FolioRender; return { muted: R.contrast('#5F5B53', '#F7F4EE'), ink: R.contrast('#191816', '#F7F4EE'), action: R.contrast('#2145D8', '#FFFFFF'), actionOnPaper: R.contrast('#2145D8', '#F7F4EE'), ok: R.contrast('#1E6A43', '#F7F4EE'), bad: R.contrast('#A3261D', '#F7F4EE') }; });
  rec('contrast.tokens', Object.values(c).every((v) => v >= 4.5), Object.entries(c).map(([k, v]) => `${k} ${v.toFixed(1)}:1`).join(', '));
  rec('a11y.errors', errors.length === 0, JSON.stringify(errors));
  await browser.close();
  require('fs').writeFileSync(__dirname + '/audit-a11y.json', JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FAIL', e.message.split('\n')[0]); process.exit(1); });
