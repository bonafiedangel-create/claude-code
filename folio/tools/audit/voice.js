// Recorded-narration checks: real <audio> playback of the shipped clips in headless Chromium.
const { open, settle } = require('./lib');
const out = []; const rec = (id, ok, note) => { out.push({ id, ok, note }); console.log((ok ? 'PASS ' : 'FAIL ') + id + ' — ' + note); };
const spy = () => {
  const log = (window.__au = { plays: [], els: new Set() });
  const P = HTMLMediaElement.prototype, play = P.play;
  P.play = function () { log.els.add(this); log.plays.push(this.src.split('/').pop()); return play.apply(this, arguments); };
  window.__auState = () => { const a = [...log.els]; return { els: a.length, playing: a.filter((x) => !x.paused && !x.ended).length, t: a[0] ? a[0].currentTime : 0, rate: a[0] ? a[0].playbackRate : 0, pitch: a[0] ? a[0].preservesPitch : null, src: a[0] ? a[0].src.split('/').pop() : '', plays: log.plays.slice(), dur: a[0] ? a[0].duration : 0 }; };
};
const au = (page) => page.evaluate(() => (window.__auState ? window.__auState() : null));
const sp = (page) => page.evaluate(() => (window.__speech ? window.__speech.calls.length : -1));
(async () => {
  let { browser, page, errors } = await open({ clips: true, init: spy });
  await page.addInitScript(spy); await page.reload(); await page.waitForSelector('#pref-name');
  await page.fill('#pref-name', 'Mari'); await page.click('button[type=submit]'); await page.waitForSelector('#intro-spoken');
  let a = await au(page); rec('clip.waits-for-choice', a.plays.length === 0 && (await sp(page)) === 0, 'nothing played before a choice');
  await page.click('#intro-spoken'); await page.waitForSelector('#setup-byline'); await settle(page, 700);
  a = await au(page); rec('clip.step1-plays', a.src === 'step-identity.mp3' && a.playing === 1 && a.t > 0.2, `${a.src} playing, ${a.t.toFixed(2)} s in, clip length ${a.dur.toFixed(2)} s`);
  rec('clip.rate', Math.abs(a.rate - 1.08) < 1e-6 && a.pitch === true, `playbackRate ${a.rate}, pitch preserved: ${a.pitch}`);
  rec('clip.no-live-voice', (await sp(page)) === 0, 'live voice stayed silent while the clip played');
  await page.waitForFunction(() => window.__auState().playing === 0, null, { timeout: 6000 });
  rec('clip.waits-after-line', await page.isVisible('#setup-byline') && (await au(page)).plays.length === 1, 'clip ended; guide stayed on step 1 waiting for the buyer');
  await page.click('#step-skip'); await settle(page, 500); // logo line, 4.4 s
  await page.click('#voice-pause'); await settle(page, 200); a = await au(page); const tp = a.t; await settle(page, 500); const a2 = await au(page);
  rec('clip.pause', a.src === 'step-logo.mp3' && a.playing === 0 && a2.t === tp, `paused at ${tp.toFixed(2)} s and held`);
  await page.click('#voice-resume'); await settle(page, 500); a = await au(page);
  rec('clip.resume', a.playing === 1 && a.t > tp, `resumed, now ${a.t.toFixed(2)} s`);
  await page.click('#voice-replay'); await settle(page, 300); a = await au(page);
  rec('clip.replay', a.playing === 1 && a.t < 0.6 && a.src === 'step-logo.mp3', `restarted at ${a.t.toFixed(2)} s`);
  await page.click('#step-skip'); await settle(page, 400); a = await au(page);
  rec('clip.one-at-a-time', a.els === 1 && a.playing === 1 && a.src === 'step-color.mp3', `one audio element, playing ${a.src}`);
  await page.click('#voice-off'); await settle(page, 200); a = await au(page);
  rec('clip.voice-off', a.playing === 0, 'Turn off voice stopped the clip');
  await page.click('#voice-on'); await settle(page, 400);
  await page.click('text=Finish later'); await settle(page, 300); a = await au(page);
  rec('clip.stop-on-exit', a.playing === 0, 'leaving setup stopped the clip');
  // Help: three recorded introductions, back to back
  await page.evaluate(() => Folio.go('help')); await settle(page, 300);
  const L = await page.$$('button:has-text("Listen")');
  const names = []; let maxPlaying = 0;
  for (const b of L.slice(-3)) { await b.click(); await settle(page, 450); a = await au(page); names.push(a.src); maxPlaying = Math.max(maxPlaying, a.playing); }
  rec('clip.help-intros', names.join(',') === 'intro-desk.mp3,intro-week.mp3,intro-brand.mp3' && maxPlaying === 1 && a.els === 1, `${names.join(', ')}; max simultaneous ${maxPlaying}`);
  await page.evaluate(() => Folio.go('desk')); await settle(page, 300); a = await au(page);
  rec('clip.help-exit', a.playing === 0, 'leaving Help stopped the introduction');
  rec('clip.no-errors', errors.length === 0, errors.join(' | ') || 'no page or console errors');
  await browser.close();
  // Missing clip files → live voice takes over
  ({ browser, page, errors } = await open({ clips: true }));
  await page.route('**/assets/voice/**', (r) => r.abort());
  await page.click('button:text-is("Skip")'); await page.click('#intro-spoken'); await page.waitForSelector('#setup-byline'); await settle(page, 800);
  const last = await page.evaluate(() => (window.__speech.calls.slice(-1)[0] || {}).text);
  rec('clip.fallback-live-voice', /What name would you like on your work/.test(last || ''), `clip blocked → live voice spoke: "${last}"`);
  await browser.close();
  // Edited wording → no stale recording
  ({ browser, page } = await open({ clips: true, init: spy }));
  const r = await page.evaluate(async () => { const p = FolioHost.Narrator.speak('What name would you like on your covers?'); await new Promise((x) => setTimeout(x, 200)); return { live: window.__speech.calls.length }; });
  rec('clip.edited-copy', r.live === 1, 'changed wording is read by the live voice, not the old recording');
  const v = await page.evaluate(() => { const U = window.SpeechSynthesisUtterance; return FOLIO_CONFIG.voice.rate; });
  rec('voice.live-rate', v === 1.08, `live voice rate ${v}`);
  await browser.close();
  const bad = out.filter((x) => !x.ok); console.log(`\n${out.length - bad.length}/${out.length} passed`); process.exit(bad.length ? 1 : 0);
})();
